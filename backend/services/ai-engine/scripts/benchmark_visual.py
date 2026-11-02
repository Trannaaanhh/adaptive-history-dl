"""Measure real Core image retrieval. Does not create training/test images."""
import argparse,json,os,time,urllib.request,uuid
from pathlib import Path
import numpy as np
p=argparse.ArgumentParser();p.add_argument('--url',default='http://localhost:8000');p.add_argument('--image',required=True);p.add_argument('--requests',type=int,default=30);p.add_argument('--output',required=True);a=p.parse_args()
token=os.getenv('VISUAL_BENCHMARK_ACCESS_TOKEN')
if not token:raise SystemExit('Set VISUAL_BENCHMARK_ACCESS_TOKEN to a student access token locally; do not commit it')
raw=Path(a.image).read_bytes();boundary=uuid.uuid4().hex
body=('--'+boundary+'\r\nContent-Disposition: form-data; name="image"; filename="query.jpg"\r\nContent-Type: image/jpeg\r\n\r\n').encode()+raw+('\r\n--'+boundary+'--\r\n').encode();times=[];statuses=[]
for i in range(a.requests+3):
 start=time.perf_counter();request=urllib.request.Request(a.url.rstrip('/')+'/api/v1/rag/visual-query',data=body,headers={'Authorization':'Bearer '+token,'Content-Type':'multipart/form-data; boundary='+boundary})
 with urllib.request.urlopen(request,timeout=30) as response:result=json.load(response)
 if i>=3:times.append(1000*(time.perf_counter()-start));statuses.append(result['status'])
report={'requests':a.requests,'warmup':3,'model_version':result['model_version'],'index_version':result['index_version'],'p50_ms':float(np.percentile(times,50)),'p95_ms':float(np.percentile(times,95)),'max_ms':max(times),'states':{s:statuses.count(s) for s in set(statuses)},'meets_p95_2_seconds':float(np.percentile(times,95))<=2000}
Path(a.output).write_text(json.dumps(report,indent=2));print(json.dumps(report,indent=2))
