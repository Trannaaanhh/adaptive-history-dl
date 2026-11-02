"""Audit images/CSVs without modifying originals. Outputs canonical JSON + split."""
import argparse,csv,json,hashlib,uuid,random
from pathlib import Path
from collections import defaultdict,Counter
from PIL import Image,ImageOps,UnidentifiedImageError

def digest(p):return hashlib.sha256(p.read_bytes()).hexdigest()
def dhash(im):
    pixels=list(im.convert('L').resize((9,8)).getdata());bits=0
    for y in range(8):
        for x in range(8):bits=(bits<<1)|int(pixels[y*9+x]>pixels[y*9+x+1])
    return bits

def prepare(root,output,seed=2026,overrides=None):
    root=Path(root).resolve();output=Path(output);output.mkdir(parents=True,exist_ok=True)
    files=sorted(p for p in root.rglob('*') if p.suffix.lower() in ('.jpg','.jpeg','.png','.webp','.bmp') and p.is_file())
    byname=defaultdict(list)
    for p in files:byname[p.name].append(p)
    errors=[];records={};csv_rows=0
    for source in sorted(root.rglob('*.csv')):
        with source.open(encoding='utf-8-sig',newline='') as f:
            reader=csv.DictReader(f)
            if 'image_file' not in (reader.fieldnames or []):continue
            for line,row in enumerate(reader,2):
                csv_rows+=1;raw=Path(row['image_file'].replace('\\','/'))
                # Candidate paths are recorded; never pick the first ambiguous basename.
                possible={p.resolve() for p in (source.parent/raw,root/raw,root.parent/raw,root/'sgk'/raw,root/'images_common_history'/raw) if p.is_file() and p.resolve().is_relative_to(root)}
                if not possible:possible=set(byname.get(raw.name,[]))
                if not possible:errors.append({'csv':str(source.relative_to(root)),'line':line,'reason':'MISSING_IMAGE','path':str(raw)});continue
                hashes={digest(p) for p in possible}
                if len(hashes)>1:errors.append({'csv':str(source.relative_to(root)),'line':line,'reason':'AMBIGUOUS_PATH','path':str(raw)});continue
                path=sorted(possible)[0];sha=next(iter(hashes))
                if sha not in records:
                    try:
                        with Image.open(path) as im:
                            if min(im.size)<96 or im.width*im.height>12_000_000:raise ValueError('Image size unsupported')
                            im=ImageOps.exif_transpose(im);im.load()
                            ph=dhash(im)
                    except (OSError,ValueError,UnidentifiedImageError,Image.DecompressionBombError) as exc:
                        errors.append({'csv':str(source.relative_to(root)),'line':line,'reason':'INVALID_IMAGE','detail':str(exc)});continue
                    records[sha]={'asset_id':str(uuid.uuid5(uuid.NAMESPACE_URL,'visual:'+sha)),'image_path':str(path.relative_to(root)).replace('\\','/'),'sha256':sha,'perceptual_hash':f'{ph:016x}','title':(row.get('event_name') or '').strip(),'description':(row.get('description') or '').strip(),'source_url':'','usage_rights':'','metadata_verified':False,'curriculum':[],'provenance':[],'review_flags':[]}
                rec=records[sha];rec['provenance'].append({'csv':str(source.relative_to(root)).replace('\\','/'),'line':line,'original':row,'resolved_path':str(path.relative_to(root)).replace('\\','/')})
                if not rec['title'] and row.get('event_name'):rec['title']=row['event_name'].strip()
    overrides=json.loads(Path(overrides).read_text(encoding='utf-8')) if overrides else {}
    rows=sorted(records.values(),key=lambda r:r['sha256']);parent=list(range(len(rows)));buckets=defaultdict(list)
    def find(i):
        while parent[i]!=i:parent[i]=parent[parent[i]];i=parent[i]
        return i
    def union(a,b):
        a,b=find(a),find(b)
        if a!=b:parent[max(a,b)]=min(a,b)
    for i,row in enumerate(rows):
        h=int(row['perceptual_hash'],16);candidates=set()
        for band in range(8):candidates.update(buckets[(band,(h>>(band*8))&255)])
        for j in candidates:
            if (h^int(rows[j]['perceptual_hash'],16)).bit_count()<=4:union(i,j)
        for band in range(8):buckets[(band,(h>>(band*8))&255)].append(i)
    explicit_groups={}
    for i,row in enumerate(rows):
        override=overrides.get(row['image_path'],{})
        group=override.get('original_group')
        if group:
            if group in explicit_groups:union(i,explicit_groups[group])
            explicit_groups[group]=i
    groups=defaultdict(list)
    for i,row in enumerate(rows):groups[find(i)].append(row)
    order=sorted(groups);random.Random(seed).shuffle(order);n=len(order);ntrain=int(n*.7);nval=int(n*.15)
    for pos,key in enumerate(order):
        group='sha256:'+min(x['sha256'] for x in groups[key]);split='train' if pos<ntrain else 'validation' if pos<ntrain+nval else 'test'
        for row in groups[key]:
            row['group_id']=group;row['split']=split
            if not row['title']:row['review_flags'].append('MISSING_TITLE')
            row['review_flags'].append('SOURCE_AND_RIGHTS_UNVERIFIED')
            text=(row['title']+' '+row['description']).lower()
            row['excluded']=bool(overrides.get(row['image_path'],{}).get('exclude',False)) or any(x in text for x in ('bìa sách','book cover','logo'))
            if row['excluded']:row['review_flags'].append('COVER_OR_LOGO_REQUIRES_REVIEW')
    manifest={'schema_version':1,'seed':seed,'records':rows}
    content=json.dumps(manifest,ensure_ascii=False,sort_keys=True,indent=2);(output/'manifest.json').write_text(content,encoding='utf-8')
    with (output/'review_queue.csv').open('w',encoding='utf-8-sig',newline='') as f:
        writer=csv.DictWriter(f,fieldnames=['asset_id','image_path','title','group_id','split','excluded','review_flags']);writer.writeheader();writer.writerows({k:r[k] for k in writer.fieldnames} for r in rows)
    split={r['asset_id']:{'group_id':r['group_id'],'split':r['split']} for r in rows}
    split_text=json.dumps(split,sort_keys=True,indent=2);(output/'split.json').write_text(split_text,encoding='utf-8')
    report={'original_images':len(files),'csv_rows':csv_rows,'unique_resolved_images':len(rows),'groups':len(groups),'excluded':sum(r['excluded'] for r in rows),'split_images':dict(Counter(r['split'] for r in rows)),'missing_titles':sum(not r['title'] for r in rows),'errors':errors,'manifest_sha256':hashlib.sha256(content.encode()).hexdigest(),'split_sha256':hashlib.sha256(split_text.encode()).hexdigest(),'coverage':'UNVERIFIED; no grades inferred from filenames'}
    (output/'audit.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf-8');print(json.dumps({k:v for k,v in report.items() if k!='errors'},ensure_ascii=False));print('Quarantined rows:',len(errors));return report
if __name__=='__main__':
    p=argparse.ArgumentParser();p.add_argument('--root',required=True);p.add_argument('--output',required=True);p.add_argument('--seed',type=int,default=2026);p.add_argument('--strict',action='store_true');p.add_argument('--overrides',help='JSON keyed by relative path: original_group, exclude; review before freezing split');a=p.parse_args();report=prepare(a.root,a.output,a.seed,a.overrides)
    if a.strict and report['errors']:raise SystemExit(2)
