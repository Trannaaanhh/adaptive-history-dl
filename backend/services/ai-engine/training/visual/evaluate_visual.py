"""Calibrate on validation only; independent real-camera test is an explicit action."""
import argparse,csv,json,hashlib,time
from pathlib import Path
import numpy as np
import torch
from PIL import Image,ImageOps
from transformers import SiglipVisionModel,AutoConfig,AutoProcessor
from train_visual import features,Images,sha
from torch.utils.data import DataLoader

def embed(model,processor,path,device):
    with Image.open(path) as im:p=processor(images=ImageOps.exif_transpose(im).convert('RGB'),return_tensors='pt')['pixel_values']
    with torch.inference_mode():return features(model,p.to(device))[0].cpu().numpy()
def load(folder,filename,device):
    model=SiglipVisionModel(AutoConfig.from_pretrained(folder,local_files_only=True));model.load_state_dict(torch.load(folder/filename,map_location='cpu',weights_only=True),strict=True);return model.to(device).eval()
def gallery(model,processor,root,rows,device):
    result=[]
    with torch.inference_mode():
        for pixels,groups in DataLoader(Images(root,rows,processor),batch_size=32,shuffle=False):result.append(features(model,pixels.to(device)).cpu().numpy())
    return np.concatenate(result)
def scores(model,processor,root,records,g,queries,query_root,device):
    answers=[];groups=[r['group_id'] for r in records];ids={r['asset_id']:r for r in records}
    for q in queries:
        p=(query_root/q['image_path']).resolve()
        if not p.is_relative_to(query_root):raise ValueError('Unsafe query path')
        started=time.perf_counter();v=embed(model,processor,p,device);s=g@v;order=np.argsort(-s,kind='stable');unique=[];seen=set()
        for j in order:
            if groups[j] not in seen:unique.append(j);seen.add(groups[j])
        expected=ids[q['asset_id']]['group_id'] if q['asset_id'] else None
        rank=next((i+1 for i,j in enumerate(unique) if groups[j]==expected),None)
        answers.append({'image_path':q['image_path'],'asset_id':q['asset_id'],'kind':q['kind'],'rank':rank,'top_correct':rank==1,'similarity':float(s[unique[0]]),'gap':float(s[unique[0]]-s[unique[1]]) if len(unique)>1 else 2.,'elapsed_ms':1000*(time.perf_counter()-started)})
    return answers
def metrics(rows,threshold,margin):
    known=[r for r in rows if r['asset_id']];ood=[r for r in rows if not r['asset_id']]
    accepts=lambda r:r['similarity']>=threshold and r['gap']>=margin
    accepted=[r for r in rows if accepts(r)];correct=sum(r['top_correct'] for r in accepted)
    return {'recall_at_1':sum(r['rank']==1 for r in known)/max(1,len(known)),'recall_at_5':sum(r['rank'] is not None and r['rank']<=5 for r in known)/max(1,len(known)),'mrr':sum(1/r['rank'] for r in known if r['rank'])/max(1,len(known)),'ood_false_accept_rate':sum(accepts(r) for r in ood)/max(1,len(ood)),'known_reject_rate':sum(not accepts(r) for r in known)/max(1,len(known)),'accepted_precision':correct/max(1,len(accepted)),'known_queries':len(known),'ood_queries':len(ood),'p95_embedding_retrieval_ms':float(np.percentile([r['elapsed_ms'] for r in rows],95))}
def main(a):
    folder=Path(a.model_dir);root=Path(a.root);query_root=Path(a.query_root).resolve();meta=json.loads((folder/'metadata.json').read_text());manifest=json.loads((folder/'manifest.json').read_text());records=[r for r in manifest['records'] if not r.get('excluded')];ids={r['asset_id']:r for r in records}
    with open(a.queries,encoding='utf-8-sig',newline='') as f:queries=list(csv.DictReader(f))
    required_split='validation' if a.stage=='calibrate' else 'test'
    if not queries or any(not {'image_path','asset_id','kind'}<=q.keys() for q in queries):raise ValueError('Query CSV needs image_path,asset_id,kind (REAL_CAMERA or SYNTHETIC); empty asset_id means OOD')
    for q in queries:
        if q['kind'] not in ('REAL_CAMERA','SYNTHETIC'):raise ValueError('Invalid query kind')
        if q['asset_id'] and (q['asset_id'] not in ids or ids[q['asset_id']]['split']!=required_split):raise ValueError('Query references wrong split')
    for q in queries:
        if not (query_root/q['image_path']).resolve().is_relative_to(query_root):raise ValueError('Unsafe query path')
    query_hashes=[sha(query_root/q['image_path']) for q in queries]
    gallery_hashes={r['sha256'] for r in records}
    if any(h in gallery_hashes and (not q['asset_id'] or q['kind']=='REAL_CAMERA') for h,q in zip(query_hashes,queries)):raise ValueError('OOD/REAL_CAMERA query reuses original gallery bytes')
    if len(set(query_hashes))!=len(query_hashes):raise ValueError('Duplicate query images; each capture must be independent')
    if a.stage=='test' and set(query_hashes)&set(meta.get('calibration_query_image_hashes',[])):raise ValueError('Test query overlaps calibration')
    if len({q['asset_id'] for q in queries if q['asset_id']})<10 or sum(not q['asset_id'] for q in queries)<20:raise ValueError('Need >=10 known assets and >=20 OOD queries for meaningful calibration/evaluation')
    if sha(folder/'best_visual_model.pt')!=meta['weights_sha256']:raise ValueError('Checkpoint checksum mismatch')
    if a.stage=='calibrate' and (folder/'test_opened.json').exists():raise ValueError('Test already opened: calibration for this experiment is frozen')
    if a.stage=='test':
        if meta.get('calibration')!='VALIDATION_ONLY':raise ValueError('Calibrate first')
        lock=folder/'test_opened.json'
        with lock.open('x') as f:json.dump({'metadata_sha256':sha(folder/'metadata.json'),'query_sha256':sha(a.queries),'weights_sha256':meta['weights_sha256'],'note':'Test opened; do not tune this experiment using these results'},f)
    device='cuda' if torch.cuda.is_available() else 'cpu';processor=AutoProcessor.from_pretrained(folder,local_files_only=True);model=load(folder,'best_visual_model.pt',device);g=gallery(model,processor,root,records,device);results=scores(model,processor,root,records,g,queries,query_root,device)
    if a.stage=='calibrate':
        best=None
        thresholds=sorted(set([0.,1.]+[round(r['similarity'],5) for r in results]))
        for threshold in thresholds:
            for margin in np.linspace(0,.2,21):
                m=metrics(results,threshold,float(margin))
                if metrics(results,threshold,0.)['ood_false_accept_rate']>.05:continue
                if m['ood_false_accept_rate']<=.05 and m['accepted_precision']>=.9:
                    key=(1-m['known_reject_rate'],m['accepted_precision'],-threshold,-margin)
                    if best is None or key>best[0]:best=(key,threshold,float(margin),m)
        if best is None:raise ValueError('No validation threshold satisfies precision/FPR; do not deploy or tune on test')
        meta.update(calibration_query_image_hashes=query_hashes,threshold=best[1],margin=best[2],calibration='VALIDATION_ONLY',calibration_query_sha256=sha(a.queries),validation_calibration=best[3]);(folder/'metadata.json').write_text(json.dumps(meta,indent=2))
    metric=metrics(results,float(meta['threshold']),float(meta['margin']))
    report={'stage':a.stage,'query_sha256':sha(a.queries),'metrics':metric,'results':results,'model_version':meta['model_version']}
    if a.stage=='test':
        del model
        if device=='cuda':torch.cuda.empty_cache()
        baseline=load(folder,'baseline_visual_model.pt',device);bg=gallery(baseline,processor,root,records,device);br=scores(baseline,processor,root,records,bg,queries,query_root,device);report['baseline_retrieval']={k:v for k,v in metrics(br,2.,2.).items() if k in ('recall_at_1','recall_at_5','mrr','known_queries')}
        real=[r for r in results if r['kind']=='REAL_CAMERA'];real_metric=metrics(real,float(meta['threshold']),float(meta['margin'])) if real else None
        report['real_camera_metrics']=real_metric
        report['meets_week8_retrieval']=bool(real_metric and real_metric['known_queries']>=120 and len({r['asset_id'] for r in real if r['asset_id']})>=60 and real_metric['ood_queries']>=60 and real_metric['recall_at_1']>=.85 and real_metric['recall_at_5']>=.95 and real_metric['ood_false_accept_rate']<=.05 and real_metric['known_reject_rate']<=.3 and metric['recall_at_1']>=report['baseline_retrieval']['recall_at_1'])
        # Runtime gallery indexes are exported only with their exact identity/hash.
        np.savez_compressed(folder/'gallery_embeddings.npz',asset_ids=np.array([r['asset_id'] for r in records]),sha256=np.array([r['sha256'] for r in records]),vectors=g,model_version=np.array(meta['model_version']),index_version=np.array(meta['index_version']))
        meta['gallery_sha256']=sha(folder/'gallery_embeddings.npz');(folder/'metadata.json').write_text(json.dumps(meta,indent=2))
    (folder/(a.stage+'_metrics.json')).write_text(json.dumps(report,indent=2));print(json.dumps({k:v for k,v in report.items() if k!='results'},indent=2))
    import matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
    fig,ax=plt.subplots();keys=['recall_at_1','recall_at_5','mrr','ood_false_accept_rate','known_reject_rate'];ax.bar(keys,[metric[k] for k in keys]);ax.tick_params(axis='x',rotation=25);ax.set_ylim(0,1);fig.savefig(folder/(a.stage+'_metrics.png'),bbox_inches='tight');plt.close(fig)
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--model-dir',required=True);p.add_argument('--root',required=True);p.add_argument('--queries',required=True);p.add_argument('--query-root',required=True);p.add_argument('--stage',choices=['calibrate','test'],required=True);main(p.parse_args())
