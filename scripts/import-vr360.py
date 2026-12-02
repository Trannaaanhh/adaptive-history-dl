"""Collect public tour exports without changing their scene or plugin structure.

Run from the repository root with --slug NAME --tiles, or --all --tiles.
Re-running resumes existing files. Review import-report.json and browser requests
before setting a tour's catalogue status to ready.
"""
import argparse
from concurrent.futures import ThreadPoolExecutor
import hashlib
import html
import http.client
import threading
import json
import math
from pathlib import Path
import re
import time
from urllib.parse import urljoin, urlsplit, urlunsplit, unquote
from urllib.request import Request, urlopen

ROOT = Path(__file__).resolve().parents[1]
PUBLIC = ROOT / 'frontend/apps/shell/public/tours'
SOURCES = ROOT / 'scripts/vr360-sources.json'
EXTENSIONS = r'(?:xml|js|css|jpg|jpeg|png|webp|gif|svg|ico|mp3|wav|ogg|mp4|webm|json|woff2?|ttf)'
REFERENCE = re.compile(r'''["'(\s]([^"'<>\s()]+\.''' + EXTENSIONS + r'''(?:\?[^"'<>\s()]*)?)["')\s]''', re.I)
CONNECTIONS=threading.local()
ALLOWED = {'vr360.ai.vn','hiendaihoa.com','ditichthanhtri.hanoi.vn','unpkg.com'}

def clean(url):
    value = urlsplit(html.unescape(url))
    return urlunsplit((value.scheme,value.netloc,value.path,'',''))

def local_path(url):
    value=urlsplit(url)
    parts=[unquote(part) for part in value.path.split('/') if part]
    if any(part in {'.','..'} or '/' in part or '\\' in part for part in parts):
        raise ValueError('Unsafe path')
    if not parts or value.path.endswith('/'):
        parts.append('index.html')
    return PUBLIC / 'assets' / value.netloc / Path(*parts)

def local_url(url):
    return '/tours/' + local_path(url).relative_to(PUBLIC).as_posix()

def tile_urls(scene):
    for image in scene['images']:
        if image['kind']!='cube' or not image.get('multires'):
            continue
        levels=image['multires'].split(',')
        tile_size=int(levels[0])
        for level,size in enumerate(levels[1:],1):
            count=math.ceil(int(size)/tile_size)
            for face in 'lfrbud':
                for row in range(1,count+1):
                    for column in range(1,count+1):
                        value=image['resolved_url']
                        for token,replacement in [('%0v',f'{row:02}'),('%0h',f'{column:02}'),('%v',str(row)),('%h',str(column)),('%l',str(level)),('%s',face)]:
                            value=value.replace(token,replacement)
                        yield clean(value)

def download(url):
    path=local_path(url)
    if path.exists() and path.stat().st_size:
        return url,path,None
    for retry in range(3):
        try:
            remote=urlsplit(url)
            connections=getattr(CONNECTIONS,'hosts',None)
            if connections is None:
                connections={};CONNECTIONS.hosts=connections
            connection=connections.get(remote.netloc)
            if connection is None:
                connection=http.client.HTTPSConnection(remote.netloc,timeout=20)
                connections[remote.netloc]=connection
            try:
                connection.request('GET',remote.path,headers={'User-Agent':'Mozilla/5.0'})
                response=connection.getresponse()
                data=response.read()
                kind=response.getheader('Content-Type','')
                if response.status>=400:
                    return url,path,'HTTP '+str(response.status)
                if response.status in {301,302,307,308}:
                    with urlopen(Request(url,headers={'User-Agent':'Mozilla/5.0'}),timeout=20) as redirected:
                        data=redirected.read();kind=redirected.headers.get('Content-Type','')
            except Exception:
                connection.close();connections.pop(remote.netloc,None)
                raise
            if path.suffix.lower() in {'.jpg','.png','.jpeg','.webp'} and 'image/' not in kind:
                raise ValueError('Expected image response')
            path.parent.mkdir(parents=True,exist_ok=True)
            temporary=path.with_suffix(path.suffix+'.part')
            temporary.write_bytes(data)
            temporary.replace(path)
            return url,path,None
        except Exception as error:
            if retry==2:
                return url,path,str(error)
            time.sleep(retry+1)

def references(path,url,base):
    if path.suffix.lower() not in {'.xml','.html','.js','.css','.json'}:
        return []
    text=path.read_text(encoding='utf8',errors='replace')
    # Original exports use these krpano directory variables in nested includes.
    text=text.replace('%SWFPATH%/',base).replace('%FIRSTXML%/',base)
    result=[]
    for match in REFERENCE.finditer(text):
        reference=match.group(1)
        if reference.startswith('/tours/assets/'):
            reference='https://'+reference.removeprefix('/tours/assets/')
        if '%' in reference or reference.startswith(('data:','javascript:')):
            continue
        resolved=clean(urljoin(url,reference))
        if urlsplit(resolved).netloc in ALLOWED:
            result.append(resolved)
            if path.suffix.lower() in {'.js','.json'} and not reference.startswith(('http','/')):
                result.append(clean(urljoin(base,reference)))
    return result

def download_batches(pool, urls, workers):
    # Bound queued work so a source outage can stop after the current small batch.
    for start in range(0,len(urls),workers*4):
        yield from pool.map(download,urls[start:start+workers*4])

def collect(item,tiles,workers=4):
    slug=item['page'].rstrip('/').split('/')[-1]
    base=item['tour'].rsplit('/',1)[0]+'/' if item['tour'].endswith('.html') else item['tour']
    pending={clean(item['tour'])}
    pending.update(clean(url) for url in item['resources'] if urlsplit(url).netloc in ALLOWED)
    pending.update(clean(config['url']) for config in item['configs'])
    pending.update(clean(asset['url']) for asset in item['assets'] if '%' not in asset['url'] and urlsplit(asset['url']).netloc in ALLOWED)
    pending.update(clean(asset['url']) for asset in item.get('runtime_images',[]) if urlsplit(asset['url']).netloc in ALLOWED)
    if tiles:
        for scene in item['scenes']:
            pending.update(tile_urls(scene))
    for extra in ['plugins/webvr.xml','skin/vtourskin.png','vtb-menu/menu.json','vtb-language/language-config.json','vtb-language/module-manifests.json','vtb-language/translations.json','vtb-audio/audio-config.json','vtb-welcome/welcome-config.json','vtb-flipbook/flipbooks.json']:
        pending.add(clean(urljoin(base,extra)))
    seen=set(); downloaded=[]; errors=[]
    network_failures=0
    with ThreadPoolExecutor(max_workers=workers) as pool:
        while pending:
            batch=sorted(pending-seen)
            pending=set()
            if not batch: break
            seen.update(batch)
            for index,(url,path,error) in enumerate(download_batches(pool,batch,workers)):
                if error:
                    errors.append({'url':url,'error':error})
                    if not error.startswith('HTTP '):
                        network_failures+=1
                    if network_failures>=workers*2:
                        raise ConnectionError('Source server is unavailable. Downloaded files are retained; rerun to resume.')
                else:
                    network_failures=0
                    downloaded.append((url,path))
                    pending.update(references(path,url,base))
                if index%250==0: print(slug,len(downloaded),'files',len(errors),'errors',flush=True)
    # Keep remote absolute paths local while preserving relative paths inside exports.
    prefixes={f'https://{host}/':f'/tours/assets/{host}/' for host in ALLOWED}
    prefixes.update({f'http://{host}/':f'/tours/assets/{host}/' for host in ALLOWED})
    bridge='''<script>
    const readyTimer=setInterval(()=>{
      const viewer=document.getElementById('krpanoSWFObject');
      if(viewer&&typeof viewer.get==='function'&&viewer.get('scene.count')>0&&viewer.get('xml.scene')){
        parent.postMessage({type:'history-tour-ready'},location.origin);clearInterval(readyTimer);
      }
    },250);
    </script>'''
    for url,path in downloaded:
        if path.suffix.lower() in {'.xml','.html','.js','.css','.json'}:
            text=path.read_text(encoding='utf8',errors='replace')
            for source,target in prefixes.items(): text=text.replace(source,target)
            if path.suffix=='.html':
                text=re.sub(r'<script src="vtb-seo/seo-runtime\.js[^"]*"></script>', '', text)
            if path.suffix=='.html' and 'history-tour-ready' not in text:
                text=text.replace('</body>',bridge+'</body>')
            path.write_text(text,encoding='utf8')
    folder=PUBLIC/slug
    folder.mkdir(parents=True,exist_ok=True)
    entry=local_url(clean(item['tour']))
    (folder/'index.html').write_text('<!doctype html><html lang="vi"><meta charset="utf-8"><title>Tham quan 360°</title><style>html,body,iframe{width:100%;height:100%;margin:0;border:0;overflow:hidden}</style><iframe title="Không gian tham quan" src="'+entry+'" allow="fullscreen; accelerometer; gyroscope; xr-spatial-tracking" allowfullscreen></iframe><script>addEventListener("message",e=>{if(e.origin===location.origin&&e.source===document.querySelector("iframe").contentWindow&&e.data?.type==="history-tour-ready")parent.postMessage(e.data,location.origin);});</script></html>',encoding='utf8')
    preview=next((asset['url'] for asset in item['assets'] if asset['kind']=='preview' and '%' not in asset['url']),None)
    if preview and local_path(clean(preview)).exists():
        (folder/'cover.jpg').write_bytes(local_path(clean(preview)).read_bytes())
    report={'slug':slug,'sceneCount':len(item['scenes']),'encrypted':item.get('xml_encrypted',False),'tilesCollected':tiles,'files':len(downloaded),'bytes':sum(path.stat().st_size for _,path in downloaded),'errors':errors,'browserVerification':'pending','licenseVerification':'pending','sha256':{str(path.relative_to(PUBLIC)):hashlib.sha256(path.read_bytes()).hexdigest() for _,path in downloaded}}
    (folder/'import-report.json').write_text(json.dumps(report,ensure_ascii=False,indent=2),encoding='utf8')
    print(slug,report['files'],report['bytes'],'bytes',len(errors),'errors',flush=True)

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    target=parser.add_mutually_exclusive_group(required=True)
    target.add_argument('--slug')
    target.add_argument('--all',action='store_true')
    parser.add_argument('--tiles',action='store_true')
    parser.add_argument('--workers',type=int,choices=range(1,9),default=4)
    args=parser.parse_args()
    items=json.loads(SOURCES.read_text(encoding='utf8'))
    chosen=[item for item in items if args.all or item['page'].rstrip('/').split('/')[-1]==args.slug]
    if not chosen: parser.error('Unknown tour slug')
    for item in chosen: collect(item,args.tiles,args.workers)
