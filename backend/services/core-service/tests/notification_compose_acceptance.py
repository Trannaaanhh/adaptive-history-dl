"""Real HTTP acceptance in the isolated Compose Core; never resets any data."""
import asyncio,json,secrets
from uuid import uuid4
from pathlib import Path
from datetime import datetime,timezone,timedelta
import httpx
from sqlalchemy import create_engine,select,text
from sqlalchemy.orm import sessionmaker
from src.core.config import settings
from src.core.security import get_password_hash,create_access_token
from src.models import User,Classroom,ClassroomStudent,HistoricalPeriod,HistoricalTopic,Question,QuestionOption
from src.models.school import StaffAssignment,ParentLink
from src.models.workflows import TeachingDocument
from src.models.notification import Notification
from src.services.notifications import notify,DELIVER_SQL
from src.core.database import AsyncSessionLocal

assert settings.SYNC_DATABASE_URL.endswith('/notifications_test'), 'Only isolated notifications_test is allowed'
engine=create_engine(settings.SYNC_DATABASE_URL)
factory=sessionmaker(engine,expire_on_commit=False)
prefix='notify_'+uuid4().hex[:8];password=secrets.token_urlsafe(20)
with factory.begin() as db:
    actors={}
    for name,role in [('student','STUDENT'),('other','STUDENT'),('outsider','STUDENT'),('rejected','STUDENT'),('teacher','TEACHER'),('otherteacher','TEACHER'),('admin','ADMIN'),('guardian','PARENT'),('parent','PARENT')]:
        user=User(username=prefix+'_'+name,email=prefix+'_'+name+'@example.com',full_name=name,role=role,
                  password_hash=get_password_hash(password),is_verified=True,is_active=True,status='ACTIVE',profile_completed=True)
        db.add(user);actors[name]=user
    db.flush()
    room=Classroom(code=prefix,name='Notification acceptance',class_code=prefix[-8:].upper(),grade=12,school_year='2026-2027',teacher_id=actors['teacher'].id,textbook='EXTENDED')
    db.add(room);db.flush()
    for name in ('student','other'):db.add(ClassroomStudent(classroom_id=room.id,student_id=actors[name].id))
    for scope in ('SUBJECT_TEACHER','HOMEROOM_TEACHER'):db.add(StaffAssignment(user_id=actors['teacher'].id,classroom_id=room.id,role_scope=scope,academic_year=room.school_year))
    db.add(ParentLink(parent_id=actors['guardian'].id,student_id=actors['student'].id,classroom_id=room.id,status='APPROVED',relationship='GUARDIAN'))
    period=HistoricalPeriod(name=prefix,slug=prefix,start_year=1900,end_year=2000);db.add(period);db.flush()
    topic=HistoricalTopic(period_id=period.id,code=prefix,title='Notification fixture',summary='Isolated acceptance topic');db.add(topic);db.flush()
    question=Question(topic_id=topic.id,content='Acceptance question',created_by=actors['teacher'].id,review_status='APPROVED',usage_scope='LEGACY',is_active=True,explanation='Detailed acceptance explanation',source_reference='https://example.org/source')
    db.add(question);db.flush()
    for i in range(4):db.add(QuestionOption(question_id=question.id,option_key='ABCD'[i],content='Option '+str(i),is_correct=i==0,order_index=i+1))
    doc=TeachingDocument(owner_id=actors['teacher'].id,topic_id=topic.id,title='Test source',grade=12,textbook='EXTENDED',filename='fixture.txt',sha256=uuid4().hex*2,file_bytes=b'Test source text',text='Test source text',chunks=[{'id':'c1','text':'Test source text'}],status='PRIVATE',source_url='https://example.org/source',usage_rights='Isolated test fixture')
    db.add(doc);db.flush()
    ids={k:str(u.id) for k,u in actors.items()};ids.update(room=str(room.id),question=str(question.id),document=str(doc.id),topic=str(topic.id),code=room.class_code)
    usernames={k:u.username for k,u in actors.items()}


async def run():
    users={};checks=[]
    async with httpx.AsyncClient(base_url='http://localhost:8000',timeout=30) as client:
        async def call(name,method,path,body=None,scope=None,expected=200):
            headers={'Authorization':'Bearer '+users[name]['access_token']} if name else {}
            if scope:headers['X-Active-Role']=scope
            r=await client.request(method,'/api/v1'+path,json=body,headers=headers)
            assert r.status_code==expected,(path,r.status_code,r.text[:500])
            return r.json()
        for name in actors:
            users[name]=await call(None,'POST','/auth/login',{'username':usernames[name],'password':password})
        async def inbox(name):return await call(name,'GET','/notifications?page_size=100')
        async def find(name,kind):
            rows=(await inbox(name))['items'];found=next((r for r in rows if r['kind']==kind),None)
            assert found,(name,kind,[r['kind'] for r in rows]);return found
        async def open_as(name,row):return await call(name,'POST','/notifications/'+row['id']+'/open')
        assignment=await call('teacher','POST','/teacher/quiz-assignments',{'classroom_id':ids['room'],'title':'Browser assignment','question_ids':[ids['question']],'student_ids':[ids['student']],'duration_minutes':10,'due_at':(datetime.now(timezone.utc)+timedelta(hours=2)).isoformat()})
        aid=assignment['assignment_id'];ids['assignment']=aid
        row=await find('student','ASSIGNMENT_CREATED');assert (await open_as('student',row))['params']['assignmentId']==aid
        await find('guardian','FAMILY_UPDATE');assert (await inbox('other'))['total']==0
        for _ in range(2):await call('student','POST',f'/student/quiz-assignments/{aid}/start')
        for _ in range(3):await call('student','PUT',f'/student/quiz-assignments/{aid}/answers',{'answers':{ids['question']:0}})
        assert sum(r['kind']=='ASSIGNMENT_PROGRESS' for r in (await inbox('teacher'))['items'])==1
        await find('teacher','ASSIGNMENT_STARTED')
        for _ in range(2):await call('student','POST',f'/student/quiz-assignments/{aid}/submit',{'answers':{ids['question']:0}})
        await find('teacher','ASSIGNMENT_SUBMITTED');await find('student','ASSIGNMENT_GRADED');checks.append('assignment/start/progress/submit/results/family/dedup')
        for name,decision in [('outsider','APPROVED'),('rejected','REJECTED')]:
            request=await call(name,'POST','/student/class-join-requests',{'code':ids['code']})
            await call(name,'POST','/student/class-join-requests',{'code':ids['code']})
            await find('teacher','CLASS_JOIN_REQUESTED')
            for _ in range(2):await call('teacher','POST','/school/class-join-requests/'+request['id']+'/review',{'decision':decision,'note':'Verified acceptance decision'})
            row=await find(name,'CLASS_ENROLLED' if decision=='APPROVED' else 'CLASS_JOIN_REJECTED');assert (await open_as(name,row))['tab']=='my-classes'
        checks.append('join/accept/reject/ownership')
        await call('teacher','POST',f"/teacher/documents/{ids['document']}/request-publication")
        await find('admin','REVIEW_REQUESTED')
        for _ in range(2):await call('admin','POST',f"/admin/documents/{ids['document']}/review",{'status':'PUBLISHED','review_note':'Approved in isolated acceptance'})
        await find('teacher','DOCUMENT_REVIEWED');await find('student','DOCUMENT_PUBLISHED')
        activity={'id':'essay','kind':'essay','title':'Essay acceptance','prompt':'Test prompt','quote':'Test source text','rubric':[{'label':'Reasoning','max_score':100}]}
        with factory.begin() as db:db.execute(text('INSERT INTO library_metadata(document_id,activities) VALUES(:id,CAST(:a AS jsonb))'),{'id':ids['document'],'a':json.dumps([activity])})
        attempt=await call('student','PUT',f"/library/{ids['document']}/activities/essay/attempt",{'version':doc.sha256+':1','revision':0,'answer':'A real isolated test answer','submit':True,'classroom_id':ids['room']})
        await find('teacher','ESSAY_SUBMITTED')
        await call('teacher','POST','/teacher/library/submissions/'+attempt['id']+'/grade',{'revision':1,'scores':[80],'feedback':'Acceptance feedback'})
        row=await find('student','ESSAY_GRADED');assert (await open_as('student',row))['tab']=='library';checks.append('publication/new-resource/essay/grading')
        await call('teacher','POST','/homeroom/broadcast-notice',{'classroom_id':ids['room'],'student_id':ids['student'],'title':'Important class update','body':'An actual class notice in the isolated test database'},scope='HOMEROOM_TEACHER')
        await find('student','CLASS_NOTICE');await find('guardian','FAMILY_UPDATE');assert not any(r['kind']=='CLASS_NOTICE' for r in (await inbox('other'))['items'])
        await call('outsider','POST','/auth/teacher-role-request',{'school_name':'Acceptance school','introduction':'Acceptance'})
        await find('admin','ADMIN_REQUEST')
        q=await call('teacher','POST','/questions',{'topic_id':ids['topic'],'content':'New question to review','explanation':'Detailed acceptance explanation','source_reference':'https://example.org/source','options':[{'option_key':'ABCD'[i],'content':str(i),'is_correct':i==0} for i in range(4)]})
        await call('admin','POST','/admin/staff-assignments',{'user_id':ids['otherteacher'],'classroom_id':ids['room'],'role_scope':'HEAD_OF_DEPARTMENT','academic_year':'2026-2027'})
        await find('otherteacher','STAFF_ASSIGNED');await find('admin','STAFF_CHANGED')
        await call('admin','POST',f"/admin/users/{ids['other']}/toggle-status");await find('admin','ACCOUNT_CHANGED');checks.append('class-notice/admin-request/question/staff/account')
        foreign=(await inbox('student'))['items'][0]
        await call('otherteacher','GET','/notifications/'+foreign['id'],expected=404)
        await call('otherteacher','POST','/notifications/'+foreign['id']+'/read',expected=404)
        await call('otherteacher','POST','/notifications/'+foreign['id']+'/open',expected=404)
        for _ in range(2):await call('student','POST','/notifications/'+foreign['id']+'/read')
        assert not (await call('student','GET','/notifications?state=read'))['unread_count']<0
        parent=(await inbox('guardian'))['items'][0]
        with factory.begin() as db:db.execute(text("UPDATE parent_student_links SET status='REVOKED' WHERE parent_id=:id"),{'id':ids['guardian']})
        await call('guardian','POST','/notifications/'+parent['id']+'/open',expected=404)
        with factory.begin() as db:db.execute(text("UPDATE parent_student_links SET status='APPROVED' WHERE parent_id=:id"),{'id':ids['guardian']})
        checks.append('cross-account/read/filter/revoked-parent')
    # UI-only fixture entries are confined to the guarded test DB.
    from uuid import UUID
    async with AsyncSessionLocal() as session:
        before=await session.scalar(select(Notification.id).where(Notification.event_key=='rollback-check'))
        await notify(session,[UUID(ids['student'])],event_key='rollback-check',kind='CLASS_ENROLLED',title='Rollback fixture',body='Test only',entity_type='classroom',entity_id=UUID(ids['room']),workspace='STUDENT')
        await session.rollback()
        assert await session.scalar(select(Notification.id).where(Notification.event_key=='rollback-check'))==before
        total=await session.scalar(select(__import__('sqlalchemy').func.count()).select_from(Notification).where(Notification.recipient_id==UUID(ids['student'])))
        for i in range(max(0,12-total)):
            await notify(session,[UUID(ids['student'])],event_key=f'{prefix}:ui:{i}',kind='CLASS_ENROLLED',title=f'Browser class event {i}',body='Isolated UI fixture',entity_type='classroom',entity_id=UUID(ids['room']),workspace='STUDENT')
        await notify(session,[UUID(ids['teacher'])],event_key=prefix+':ui:teacher',kind='ASSIGNMENT_SUBMITTED',title='Browser submission',body='UI fixture',entity_type='assignment',entity_id=UUID(aid),workspace='SUBJECT_TEACHER')
        await notify(session,[UUID(ids['admin'])],event_key=prefix+':ui:admin',kind='REVIEW_REQUESTED',title='Browser review request',body='UI fixture',entity_type='document',entity_id=UUID(ids['document']),workspace='ADMIN')
        await session.commit()
    for count in (0,1,99,100):
        with factory.begin() as db:
            name=prefix+'_badge'+str(count)
            badge=User(username=name,email=name+'@example.com',full_name='Badge test '+str(count),password_hash=get_password_hash(password),role='STUDENT',is_verified=True,is_active=True,status='ACTIVE',profile_completed=True)
            db.add(badge);db.flush();db.add(ClassroomStudent(classroom_id=UUID(ids['room']),student_id=badge.id));bid=badge.id
        async with AsyncSessionLocal() as session:
            for n in range(count):await notify(session,[bid],event_key=name+':'+str(n),kind='CLASS_ENROLLED',title='Badge acceptance fixture',body='Isolated test data',entity_type='classroom',entity_id=UUID(ids['room']),workspace='STUDENT')
            await session.commit()
        users['badge'+str(count)]={'access_token':create_access_token(str(bid)),'user':{'id':str(bid),'role':'STUDENT','full_name':name,'is_active':True,'is_verified':True,'profile_completed':True}}
    Path('/tmp/notification-compose-fixture.json').write_text(json.dumps({'ids':ids,'users':users,'checks':checks}),encoding='utf-8')
    print(json.dumps({'status':'PASS','real_http_groups':checks,'database':'notifications_test','fixture':'/tmp/notification-compose-fixture.json'}))


asyncio.run(run())
