"""Local-only benchmark and parity fixtures. Never uses the application's DB directly.
Run inside Core: python /tmp/benchmark_library_lists.py baseline|optimized.
Authentication is substituted by fixture actors; SQL, routes and response serialization are real.
"""
import asyncio, contextvars, hashlib, json, math, statistics, sys, time
from pathlib import Path
from uuid import uuid5, NAMESPACE_URL
from datetime import datetime, timezone, timedelta
import httpx
from fastapi import FastAPI
from sqlalchemy import event, text
from sqlalchemy.engine import make_url
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
sys.path.insert(0,str(Path(__file__).resolve().parents[1]/'services/core-service'))
from src.core.config import settings
from src.core.database import get_db
from src.api.v1 import document_studio, library_workspace
from src.models.entities import User, HistoricalPeriod, HistoricalTopic, Classroom
from src.models.workflows import TeachingDocument

DB='history_perf_test_20261113'
def ident(name): return uuid5(NAMESPACE_URL,'history-performance-test:'+name)
phase=sys.argv[1] if len(sys.argv)>1 else 'optimized'
assert phase in ('baseline','optimized')
base=make_url(settings.DATABASE_URL)
assert base.host=='postgres', 'Refusing non-local PostgreSQL'
url=base.set(database=DB)
assert url.database.startswith('history_perf_test_')
engine=create_async_engine(url,pool_size=16,max_overflow=0)
sessions=async_sessionmaker(engine,expire_on_commit=False)
metrics=contextvars.ContextVar('request_metrics',default=None)
pool_usage={'active':0,'peak':0}
@event.listens_for(engine.sync_engine,'checkout')
def checkout(*args):
 pool_usage['active']+=1;pool_usage['peak']=max(pool_usage['peak'],pool_usage['active'])
@event.listens_for(engine.sync_engine,'checkin')
def checkin(*args):pool_usage['active']-=1
@event.listens_for(engine.sync_engine,'before_cursor_execute')
def before(conn,cursor,statement,parameters,context,many):
 context._perf_started=time.perf_counter()
 m=metrics.get()
 if m is not None:
  m['queries']+=1
  if any(x in statement for x in ('teaching_documents.file_bytes','teaching_documents.text,','teaching_documents.chunks')):m['heavy_select']=True
@event.listens_for(engine.sync_engine,'after_cursor_execute')
def after(conn,cursor,statement,parameters,context,many):
 m=metrics.get()
 if m is not None:m['sql_ms']+=(time.perf_counter()-context._perf_started)*1000
actors={}
app=FastAPI()
app.include_router(document_studio.router,prefix='/api/v1')
app.include_router(library_workspace.router,prefix='/api/v1')
async def db_dep():
 async with sessions() as db:yield db
app.dependency_overrides[get_db]=db_dep
async def teacher():return actors['bench-teacher']
async def student():return actors['student']
app.dependency_overrides[document_studio.teacher]=teacher
app.dependency_overrides[library_workspace.student]=student

# For an after-change comparison, explicitly supply the two saved baseline
# function bodies. Otherwise run baseline before editing the implementation.
if phase=='baseline' and len(sys.argv)>2:
 baseline_dir=Path(sys.argv[2])
 old_library=dict(library_workspace.__dict__)
 exec((baseline_dir/'history-resource-baseline.py').read_text(encoding='utf-8'),old_library)
 old_documents=dict(document_studio.__dict__)
 exec((baseline_dir/'history-documents-baseline.py').read_text(encoding='utf-8'),old_documents)
 app=FastAPI()
 app.add_api_route('/api/v1/library/resources',old_library['resources'],methods=['GET'])
 app.add_api_route('/api/v1/teacher/documents',old_documents['documents'],methods=['GET'])
 app.dependency_overrides[get_db]=db_dep
 app.dependency_overrides[document_studio.teacher]=teacher
 app.dependency_overrides[library_workspace.student]=student

async def seed(count):
 async with sessions() as db:
  assert await db.scalar(text('SELECT current_database()'))==DB
  for name,role in [('teacher','TEACHER'),('bench-teacher','TEACHER'),('other','TEACHER'),('student','STUDENT'),('admin','ADMIN'),('parent','PARENT'),('homeroom','TEACHER'),('head','TEACHER')]:
   row=await db.get(User,ident(name))
   if not row:
    row=User(id=ident(name),username='perf-'+name,full_name='TEST '+name,role=role,password_hash='not-a-real-login');db.add(row)
   actors[name]=row
  period=await db.get(HistoricalPeriod,ident('period'))
  if not period:db.add(HistoricalPeriod(id=ident('period'),name='TEST period',slug='perf-test',start_year=1900,end_year=2000))
  await db.flush()
  if not await db.get(HistoricalTopic,ident('topic')):db.add(HistoricalTopic(id=ident('topic'),period_id=ident('period'),code='PERF-TEST',title='TEST topic',summary='Synthetic'))
  for i in range(2):
   if not await db.get(Classroom,ident('class'+str(i))):db.add(Classroom(id=ident('class'+str(i)),name='TEST class '+str(i),grade=12,textbook='KNTT',school_year='2026-2027',class_code='PERF'+str(i),code='PERF'+str(i),teacher_id=ident('teacher')))
  await db.flush()
  for i in range(count):
   if await db.get(TeachingDocument,ident('doc'+str(i))):continue
   content=('TEST historical learning source. '*150)
   raw=content.encode()
   sha=hashlib.sha256(raw).hexdigest()
   d=TeachingDocument(id=ident('doc'+str(i)),owner_id=ident('other') if i%19==0 else ident('bench-teacher'),topic_id=ident('topic'),title=f'TEST source {i:04}',grade=11 if i%17==0 else 12,textbook='CD' if i%13==0 else 'KNTT',filename='source.txt',sha256=sha,file_bytes=raw,text=content,chunks=[{'id':'0','text':content}],status='PRIVATE' if i%23==0 else 'PUBLISHED',source_url='https://example.org/test',usage_rights='Synthetic fixture',created_at=datetime(2026,1,1,tzinfo=timezone.utc)+timedelta(seconds=i))
   db.add(d);await db.flush()
   activity=[{'id':'essay','kind':'essay','required':True},{'id':'cat','kind':'cat','required':True}]
   meta={'stage':'1945Ă¢â‚¬â€œ1954' if i%2 else '1954Ă¢â‚¬â€œ1975','kind':'document','levels':['RECALL'],'featured':i%7==0}
   await db.execute(text('INSERT INTO library_metadata(document_id,version,metadata,activities) VALUES(:d,1,CAST(:m AS jsonb),CAST(:a AS jsonb))'),dict(d=d.id,m=json.dumps(meta),a=json.dumps(activity)))
   await db.execute(text('INSERT INTO library_manifests(document_id,source_sha,pages) VALUES(:d,:sha,CAST(:p AS jsonb))'),dict(d=d.id,sha=sha,p=json.dumps([{'number':n,'text':content[:100],'width':794,'height':1123} for n in (1,2)])))
   if i%3==0:
    await db.execute(text("INSERT INTO library_progress(student_id,document_id,version,read_pages,last_page) VALUES(:s,:d,:v,CAST(:r AS jsonb),1)"),dict(s=ident('student'),d=d.id,v=sha+':1',r='[1,2]' if i%6==0 else '[1]'))
   if i%6==0:
    await db.execute(text("INSERT INTO library_attempts(id,student_id,document_id,version,activity_id,status) VALUES(:id,:s,:d,:v,'essay','SUBMITTED')"),dict(id=ident('attempt'+str(i)),s=ident('student'),d=d.id,v=sha+':1'))
  # Scale changes only visibility of synthetic rows, never deletes.
  await db.execute(text("UPDATE teaching_documents SET grade=CASE WHEN title >= :cut THEN 10 WHEN CAST(right(title,4) AS integer)%17=0 THEN 11 ELSE 12 END WHERE title LIKE 'TEST source %'"),dict(cut=f'TEST source {count:04}'))
  await db.execute(text("UPDATE teaching_documents SET owner_id=CASE WHEN title >= :cut OR CAST(right(title,4) AS integer)%19=0 THEN CAST(:other AS uuid) ELSE CAST(:owner AS uuid) END WHERE title LIKE 'TEST source %'"),dict(cut=f'TEST source {count:04}',other=ident('other'),owner=ident('bench-teacher')))
  await db.commit()

async def call(client,path,headers=None):
 m={'queries':0,'sql_ms':0.,'heavy_select':False};token=metrics.set(m);start=time.perf_counter()
 try:
  response=await client.get(path,headers=headers)
  assert response.status_code==200,(path,response.status_code,response.text[:200])
  m.update(ms=(time.perf_counter()-start)*1000,bytes=len(response.content))
  return m,response.json()
 finally:metrics.reset(token)
def summary(ms):
 return {'samples':len(ms),'p50_ms':round(statistics.median(x['ms'] for x in ms),2),'p95_ms':round(sorted(x['ms'] for x in ms)[math.ceil(.95*len(ms))-1],2),'queries':sorted(set(x['queries'] for x in ms)),'sql_p95_ms':round(sorted(x['sql_ms'] for x in ms)[math.ceil(.95*len(ms))-1],2),'response_bytes':sorted(set(x['bytes'] for x in ms)),'heavy_select':any(x['heavy_select'] for x in ms)}
async def main():
 results={'phase':phase,'environment':'ASGI in-process + real isolated PostgreSQL, fixture auth; no network/provider','runs':[]}
 transport=httpx.ASGITransport(app=app)
 async with httpx.AsyncClient(transport=transport,base_url='http://test',timeout=180) as client:
  for count in (100,1000):
   await seed(count)
   for endpoint,path in [('student','/api/v1/library/resources?grade=12&textbook=KNTT'),('teacher','/api/v1/teacher/documents'+('?page=1&page_size=6' if phase=='optimized' else ''))]:
    warm,data=await call(client,path)
    seq=[(await call(client,path))[0] for _ in range(5)]
    parallel=[v[0] for v in await asyncio.gather(*(call(client,path) for _ in range(16)))]
    run={'documents':count,'endpoint':endpoint,'first':warm,'sequential':summary(seq),'sessions16':summary(parallel)}
    results['runs'].append(run);print(json.dumps(run),flush=True)
   snapshots={}
   for suffix in ('','&page=2','&q=001','&stage=1945%E2%80%931954','&level=RECALL','&kind=document','&state=IN_PROGRESS','&state=COMPLETED','&state=NOT_STARTED','&sort=continue','&sort=newest','&page=999'):
    _,snapshots[suffix]=await call(client,'/api/v1/library/resources?grade=12&textbook=KNTT'+suffix)
   file=Path('/tmp/history-perf-'+str(count)+'-baseline.json')
   if phase=='baseline':file.write_text(json.dumps(snapshots,default=str))
   else:
    baseline=json.loads(file.read_text());assert snapshots==baseline,'Student response parity failed'
   results['runs'][-1]['response_parity']='saved' if phase=='baseline' else 'PASS'
  if phase=='optimized':
   from src.core.security import create_access_token
   app.dependency_overrides.pop(document_studio.teacher,None)
   app.dependency_overrides.pop(library_workspace.student,None)
   results['authenticated']=[]
   for endpoint,path,actor in [('student','/api/v1/library/resources?grade=12&textbook=KNTT','student'),('teacher','/api/v1/teacher/documents?page=1&page_size=6','bench-teacher')]:
    headers={'Authorization':'Bearer '+create_access_token(str(ident(actor)))}
    await call(client,path,headers)
    seq=[(await call(client,path,headers))[0] for _ in range(30)]
    parallel=[]
    for _ in range(3):parallel.extend(v[0] for v in await asyncio.gather(*(call(client,path,headers) for _ in range(16))))
    result={'endpoint':endpoint,'documents':1000,'sequential':summary(seq),'sessions16':summary(parallel)}
    results['authenticated'].append(result);print('JWT '+json.dumps(result),flush=True)
  results['pool_peak']=pool_usage['peak']
  Path('/tmp/history-perf-'+phase+'.json').write_text(json.dumps(results,indent=2,default=str))
 await engine.dispose()
asyncio.run(main())
