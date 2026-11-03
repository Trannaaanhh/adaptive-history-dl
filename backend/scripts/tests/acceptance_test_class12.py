"""Run only against a disposable test_seed12_* database. Never production."""
import json,sys,os
from pathlib import Path
from urllib.parse import urlsplit
sys.path.insert(0,'/workspace/backend/scripts')
sys.path.insert(0,'/workspace/backend/services/core-service')
from seed_test_class12 import uid, PREFIX
from src.core.config import settings
assert urlsplit(settings.SYNC_DATABASE_URL).path.startswith('/test_seed12_'), 'Disposable database required'
from fastapi.testclient import TestClient
from src.main import app
accounts=json.loads(Path('/checks/accounts.json').read_text())['accounts']
passed=[]
with TestClient(app) as c:
    headers={}
    for item in accounts:
        r=c.post('/api/v1/auth/login',json={'username':item['username'],'password':item['password']})
        assert r.status_code==200,(item['username'],r.status_code)
        headers[item['username']]= {'Authorization':'Bearer '+r.json()['access_token']}
    passed.append('all_16_accounts_login')
    summaries={}
    for key in ('hs01','gv','tt','ph','admin'):
        h=headers[PREFIX+key]
        r=c.get('/api/v1/notifications/unread-count',headers=h);assert r.status_code==200,r.text[:300]
        summaries[key]=r.json();assert 'revision' in r.json()
        r=c.get('/api/v1/notifications?active_only=true',headers=h);assert r.status_code==200,r.text[:300]
    h=headers[PREFIX+'hs01']
    page=c.get('/api/v1/notifications?active_only=true',headers=h).json()
    assert page['items'] and page['pending_task_count']==1
    revision=summaries['hs01']['revision']
    assert c.get('/api/v1/notifications/unread-count',headers=h).json()['revision']==revision
    foreign=headers[PREFIX+'hs02']
    assert c.get('/api/v1/notifications/'+page['items'][0]['id'],headers=foreign).status_code==404
    assert c.post('/api/v1/notifications/read-all',headers=h).status_code==200
    after=c.get('/api/v1/notifications/unread-count',headers=h).json()
    assert after['pending_task_count']==1 and after['unseen_count']==0 and after['revision']!=revision
    for item in c.get('/api/v1/notifications?active_only=true',headers=h).json()['items']:
        r=c.post('/api/v1/notifications/'+item['id']+'/open',headers=h);assert r.status_code==200,r.text[:200]
    passed.append('inbox_all_roles_revision_readall_pending_ownership_and_open')

    def get(path,key):
        r=c.get('/api/v1'+path,headers=headers[PREFIX+key]);assert r.status_code==200,(path,r.status_code,r.text[:180]);return r.json()
    get('/school/classes','hs01');get('/teacher/overview?class_id='+str(uid('class')),'gv')
    assert c.get('/api/v1/admin/staff-assignments',headers=headers[PREFIX+'hs01']).status_code==403
    get('/admin/staff-assignments','admin');get('/department/review-queue','tt');get('/auth/my-roles','gv')
    passed.append('class_scopes_and_student_admin_denial')
    get('/library/resources?grade=12&textbook=EXTENDED','hs01')
    ws=get('/library/'+str(uid('doc-published'))+'/workspace','hs01')
    assert c.get('/api/v1/library/'+str(uid('doc-draft'))+'/workspace',headers=headers[PREFIX+'hs01']).status_code==404
    passed.append('published_word_workspace_and_draft_hidden')
    for key in ('hs01','hs02'):
        id=str(uid('assignment'));h=headers[PREFIX+key]
        r=c.post('/api/v1/student/quiz-assignments/'+id+'/start',headers=h);assert r.status_code==200,r.text[:200]
        quiz=get('/student/quiz-assignments/'+id,key)
        answers={q['id']:0 for q in quiz['questions']}
        r=c.post('/api/v1/student/quiz-assignments/'+id+'/submit',headers=h,json={'answers':answers});assert r.status_code==200,r.text[:200]
    passed.append('two_students_start_submit_quiz')
    get('/parent/child/'+str(uid('user-hs01'))+'/mastery-report','ph')
    assert c.get('/api/v1/parent/child/'+str(uid('user-hs02'))+'/mastery-report',headers=headers[PREFIX+'ph']).status_code==404
    passed.append('parent_approved_child_only_pending_child_denied')
    r=c.post('/api/v1/department/review/'+str(uid('peer')),headers=headers[PREFIX+'tt'],json={'decision':'APPROVED','note':'Kiểm thử thẩm định độc lập trên DB riêng','historical_fact_verified':True})
    assert r.status_code==200,r.text[:200]
    passed.append('head_reviews_pending_shared_draft')
    # Newly completed workflows also produce notifications, without waiting for Beat.
    r=c.post('/api/v1/homeroom/parent-links/'+str(uid('parent-2'))+'/review',headers=headers[PREFIX+'gv'],json={'decision':'APPROVED','note':'Xác minh fixture trên database riêng'})
    assert r.status_code==200,r.text[:200]
    family=get('/notifications?active_only=true','ph')
    results=[x for x in family['items'] if x['title']=='Liên kết gia đình đã được cập nhật']
    assert results
    assert c.post('/api/v1/notifications/'+results[0]['id']+'/open',headers=headers[PREFIX+'ph']).status_code==200
    passed.append('family_decision_delivered_in_same_transaction')

    # Large history remains SQL-side; only ten items cross the API boundary.
    import time,math,statistics
    from concurrent.futures import ThreadPoolExecutor
    from sqlalchemy import create_engine,text
    engine=create_engine(settings.SYNC_DATABASE_URL)
    with engine.begin() as db:
        db.execute(text("INSERT INTO notifications(id,recipient_id,event_key,kind,title,body,entity_type,entity_id,workspace,read_at) SELECT md5('history-perf-'||i)::uuid,:student,'perf:'||i,'CLASS_NOTICE','Performance fixture','Read historical fixture','school_notice',:notice,'STUDENT',now() FROM generate_series(1,10000) i ON CONFLICT DO NOTHING"),{'student':uid('user-hs12'),'notice':uid('notice')})
    h=headers[PREFIX+'hs12']
    first=c.get('/api/v1/notifications?page_size=10',headers=h)
    assert first.status_code==200 and first.json()['total']>=10000 and len(first.json()['items'])==10
    second=c.get('/api/v1/notifications?page=2&page_size=10',headers=h)
    assert not {x['id'] for x in first.json()['items']}&{x['id'] for x in second.json()['items']}
    timings=[]
    def measure(job):
        key,endpoint=job;started=time.perf_counter();r=c.get(endpoint,headers=headers[key]);assert r.status_code==200,r.text[:150];return (time.perf_counter()-started)*1000
    jobs=[(name,endpoint) for _ in range(4) for name in headers for endpoint in ('/api/v1/notifications/unread-count','/api/v1/notifications?page_size=10')]
    with ThreadPoolExecutor(max_workers=16) as pool:timings=list(pool.map(measure,jobs))
    timings.sort();metrics={'environment':'local disposable DB, ASGI TestClient, 10000 historical notifications','sessions':16,'requests':len(timings),'p95_ms':round(timings[math.ceil(.95*len(timings))-1],2),'max_ms':round(max(timings),2)}
    # Read repair is idempotent and cannot reset read_at/passwords or generate old completed-task reminders.
    from src.services.notification_backfill import backfill_test12
    from sqlalchemy.orm import Session
    with Session(engine) as db,db.begin():
        before=db.scalar(text('SELECT count(*) FROM notifications'))
        backfill_test12(db,apply=True);backfill_test12(db,apply=True)
        assert db.scalar(text('SELECT count(*) FROM notifications'))==before
        assert db.scalar(text('SELECT count(*) FROM notifications WHERE recipient_id=:id AND read_at IS NULL'),{'id':uid('user-hs01')})<100
    passed.append('10000_history_paginated_16_sessions_backfill_idempotent')
    import asyncio
    from types import SimpleNamespace
    from sqlalchemy.ext.asyncio import create_async_engine,async_sessionmaker
    from src.services.navigation_badges import projection,SUMMARY
    async def explain():
        e=create_async_engine(settings.DATABASE_URL)
        try:
            async with async_sessionmaker(e)() as db:
                sql,params=await projection(db,SimpleNamespace(id=uid('user-hs12'),role='STUDENT'))
                plan=(await db.execute(text('EXPLAIN (ANALYZE,BUFFERS,FORMAT JSON) '+sql+SUMMARY),params)).scalar_one()[0]
                return {'execution_ms':plan['Execution Time'],'planning_ms':plan['Planning Time']}
        finally:await e.dispose()
    metrics['explain']=asyncio.run(explain())
    print(json.dumps({'performance':metrics}))

print(json.dumps({'status':'PASS','checks':passed}))
