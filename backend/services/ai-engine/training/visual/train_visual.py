"""Image-only contrastive fine tuning; test is never evaluated during training."""
import os,argparse,json,hashlib,random,time,io
from pathlib import Path
import numpy as np
import torch
import torch.nn.functional as F
from torch.utils.data import Dataset,DataLoader
from PIL import Image,ImageOps
from transformers import SiglipVisionModel,AutoProcessor
MODEL='google/siglip2-base-patch16-224'

def sha(p):return hashlib.sha256(Path(p).read_bytes()).hexdigest()
def features(model,pixels):
    f=model.get_image_features(pixel_values=pixels) if hasattr(model,'get_image_features') else model(pixel_values=pixels).pooler_output
    if not isinstance(f,torch.Tensor):f=f.pooler_output
    return F.normalize(f.float(),dim=-1)
class Images(Dataset):
    def __init__(self,root,rows,processor,augment=False):
        from torchvision import transforms as T
        self.root=Path(root);self.rows=rows;self.processor=processor;self.augment=augment
        self.transform=T.Compose([T.RandomPerspective(.15,p=.5),T.RandomRotation(8),T.ColorJitter(.2,.2,.1),T.RandomApply([T.GaussianBlur(3,sigma=(.1,.8))],p=.2)])
    def __len__(self):return len(self.rows)
    def __getitem__(self,i):
        r=self.rows[i];im=ImageOps.exif_transpose(Image.open(self.root/r['image_path'])).convert('RGB')
        def encode(view):return self.processor(images=view,return_tensors='pt')['pixel_values'][0]
        def view():
            result=self.transform(im)
            if random.random()<.3:
                buf=io.BytesIO();result.save(buf,format='JPEG',quality=random.randint(45,90));buf.seek(0);result=Image.open(buf).convert('RGB')
            return result
        if self.augment:return encode(view()),encode(view()),r['group_id']
        return encode(im),r['group_id']
def contrastive(a,b,groups,temperature=.07):
    # Autocast may convert matmul back to FP16 even when inputs were cast to float.
    # Keep similarity, masking and cross entropy in FP32; encoder stays mixed precision.
    with torch.autocast(device_type=a.device.type,enabled=False):
        z=torch.cat([a,b]).float();n=len(a);logits=z@z.T/temperature
        same=torch.tensor([[x==y for y in groups] for x in groups],device=z.device).repeat(2,2)
        valid=~same;positive=(torch.arange(2*n,device=z.device)+n)%(2*n);valid[torch.arange(2*n),positive]=True
        logits=logits.masked_fill(~valid,torch.finfo(logits.dtype).min)
        return F.cross_entropy(logits,positive)
@torch.no_grad()
def retrieval(model,root,rows,processor,device):
    if not rows:raise ValueError('Empty evaluation split')
    model.eval();gallery=[];queries=[];labels=[]
    # Fixed camera-like query transformation independent of RNG / training order.
    for row in rows:
        im=ImageOps.exif_transpose(Image.open(Path(root)/row['image_path'])).convert('RGB')
        query=im.rotate(4,resample=Image.Resampling.BICUBIC).filter(__import__('PIL.ImageFilter',fromlist=['GaussianBlur']).GaussianBlur(.35))
        batch=processor(images=[im,query],return_tensors='pt')['pixel_values'].to(device)
        f=features(model,batch).cpu().numpy();gallery.append(f[0]);queries.append(f[1]);labels.append(row['group_id'])
    g=np.asarray(gallery);q=np.asarray(queries);ranks=[]
    for i,scores in enumerate(q@g.T):
        order=np.argsort(-scores,kind='stable');ranks.append(next(j+1 for j,k in enumerate(order) if labels[k]==labels[i]))
    return {'recall_at_1':float(np.mean(np.asarray(ranks)<=1)),'recall_at_5':float(np.mean(np.asarray(ranks)<=5)),'mrr':float(np.mean(1/np.asarray(ranks))),'n':len(rows),'query_kind':'SYNTHETIC_FIXED; not real camera acceptance'}
def main(a):
    random.seed(a.seed);np.random.seed(a.seed);torch.manual_seed(a.seed);torch.cuda.manual_seed_all(a.seed)
    torch.backends.cudnn.benchmark=False;torch.backends.cudnn.deterministic=True
    output=Path(a.output);output.mkdir(parents=True,exist_ok=True)
    if (output/'training_log.json').exists():raise ValueError('Choose a fresh output directory; do not overwrite experiment')
    manifest=json.loads(Path(a.manifest).read_text(encoding='utf-8'));rows=[r for r in manifest['records'] if not r.get('excluded')]
    groups={s:{r['group_id'] for r in rows if r['split']==s} for s in ('train','validation','test')}
    if any(groups[x]&groups[y] for x,y in [('train','validation'),('train','test'),('validation','test')]):raise ValueError('Split leakage')
    train=[r for r in rows if r['split']=='train'];val=[r for r in rows if r['split']=='validation'];device='cuda' if torch.cuda.is_available() else 'cpu'
    processor=AutoProcessor.from_pretrained(MODEL);model=SiglipVisionModel.from_pretrained(MODEL).to(device);processor.save_pretrained(output);model.config.save_pretrained(output)
    baseline=retrieval(model,a.root,val,processor,device);(output/'baseline_validation.json').write_text(json.dumps(baseline,indent=2))
    # Keep baseline for same-protocol final comparison, not just its reported metric.
    torch.save(model.state_dict(),output/'baseline_visual_model.pt')
    for p in model.parameters():p.requires_grad=False
    for layer in model.vision_model.encoder.layers[-2:]:
        for p in layer.parameters():p.requires_grad=True
    for p in model.vision_model.post_layernorm.parameters():p.requires_grad=True
    if hasattr(model.vision_model,'head'):
        for p in model.vision_model.head.parameters():p.requires_grad=True
    optimizer=torch.optim.AdamW([p for p in model.parameters() if p.requires_grad],lr=1e-5,weight_decay=1e-4)
    history=[];best=-1.;stale=0;best_epoch=0
    batch=a.batch_size
    while True:
        try:
            loader=DataLoader(Images(a.root,train,processor,True),batch_size=batch,shuffle=True,num_workers=0,drop_last=True)
            if not len(loader):raise ValueError('Not enough training images')
            # First-batch forward probe, before any optimization, handles VRAM fallback safely.
            probe=next(iter(loader));features(model,probe[0].to(device));break
        except torch.cuda.OutOfMemoryError:
            if batch<=16:raise
            batch=16;torch.cuda.empty_cache()
    accumulation=64//batch
    scaler=torch.amp.GradScaler('cuda',enabled=device=='cuda')
    for epoch in range(1,a.epochs+1):
        model.eval()
        for layer in model.vision_model.encoder.layers[-2:]:layer.train()
        optimizer.zero_grad();losses=[];t=time.time()
        for step,(left,right,group) in enumerate(loader):
            with torch.autocast(device_type=device,dtype=torch.float16,enabled=device=='cuda'):
                loss=contrastive(features(model,left.to(device)),features(model,right.to(device)),group)
            scaler.scale(loss/accumulation).backward();losses.append(float(loss.detach()))
            if (step+1)%accumulation==0 or step+1==len(loader):
                scaler.unscale_(optimizer);torch.nn.utils.clip_grad_norm_([p for p in model.parameters() if p.requires_grad],1.);scaler.step(optimizer);scaler.update();optimizer.zero_grad()
        metric=retrieval(model,a.root,val,processor,device)
        # Deterministic validation contrastive loss uses independent fixed seeds.
        model.eval();val_losses=[]
        with torch.no_grad(),torch.random.fork_rng():
            random_state=random.getstate();random.seed(a.seed);torch.manual_seed(a.seed)
            vloader=DataLoader(Images(a.root,val,processor,True),batch_size=batch,shuffle=False,num_workers=0)
            for l,r,g in vloader:
                if len(l)>1:val_losses.append(float(contrastive(features(model,l.to(device)),features(model,r.to(device)),g)))
            random.setstate(random_state)
        entry={'epoch':epoch,'train_loss':float(np.mean(losses)),'validation_loss':float(np.mean(val_losses)),'validation':metric,'seconds':time.time()-t};history.append(entry);print(json.dumps(entry),flush=True)
        (output/'training_log.json').write_text(json.dumps(history,indent=2))
        if metric['recall_at_1']>best:
            best=metric['recall_at_1'];best_epoch=epoch;stale=0;torch.save(model.cpu().state_dict(),output/'best_visual_model.pt');model.to(device)
        else:stale+=1
        if stale>=3:break
    meta={'encoder_format':'SIGLIP_VISION_ONLY_V1','architecture':MODEL,'embedding_dim':768,'model_version':'visual-'+sha(output/'best_visual_model.pt')[:12],'index_version':'gallery-'+sha(a.manifest)[:12],'weights_sha256':sha(output/'best_visual_model.pt'),'dataset_sha256':sha(a.manifest),'split_sha256':hashlib.sha256(json.dumps({r['asset_id']:[r['group_id'],r['split']] for r in rows},sort_keys=True).encode()).hexdigest(),'code_sha256':hashlib.sha256(Path(__file__).read_bytes()).hexdigest(),'torch_version':torch.__version__,'seed':a.seed,'best_epoch':best_epoch,'validation_recall_at_1':best,'calibration':'NOT_CALIBRATED','training_config':{'batch_size':batch,'effective_batch':64,'lr':1e-5,'weight_decay':1e-4,'epochs':a.epochs},'note':'Test not opened; calibrate on separate validation queries before serving'}
    (output/'metadata.json').write_text(json.dumps(meta,indent=2));(output/'manifest.json').write_text(Path(a.manifest).read_text(encoding='utf-8'),encoding='utf-8')
    import matplotlib;matplotlib.use('Agg');import matplotlib.pyplot as plt
    for name,keys in [('loss_curve',[('train_loss','train'),('validation_loss','validation')]),('recall_curve',[])]:
        fig,ax=plt.subplots()
        if keys:
            for key,label in keys:ax.plot([r['epoch'] for r in history],[r[key] for r in history],label=label)
        else:
            for key in ('recall_at_1','recall_at_5','mrr'):ax.plot([r['epoch'] for r in history],[r['validation'][key] for r in history],label=key)
        ax.set_xlabel('Epoch');ax.legend();ax.grid(alpha=.3);fig.savefig(output/(name+'.png'),bbox_inches='tight');plt.close(fig)
    print('Training complete. Model is NOT deployment-ready until validation calibration and independent evaluation.')
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--root',required=True);p.add_argument('--manifest',required=True);p.add_argument('--output',required=True);p.add_argument('--epochs',type=int,default=15);p.add_argument('--batch-size',type=int,choices=[16,32],default=32);p.add_argument('--seed',type=int,default=2026);main(p.parse_args())
