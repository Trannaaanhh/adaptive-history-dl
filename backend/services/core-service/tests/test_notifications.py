"""Run only against the dedicated PostgreSQL notifications_test database.

NOTIFICATION_TEST_DATABASE_URL=postgresql+psycopg2://.../notifications_test
python -m pytest tests/test_notifications.py -q
"""
import asyncio
import importlib.util
import os
import json
from pathlib import Path
from uuid import uuid4
from datetime import datetime, timezone, timedelta

import pytest
from sqlalchemy import create_engine, select, text, func
from sqlalchemy.engine import make_url

URL = os.getenv('NOTIFICATION_TEST_DATABASE_URL')
if not URL:
    pytest.skip('Dedicated PostgreSQL URL required', allow_module_level=True)
parsed = make_url(URL)
if parsed.database != 'notifications_test' or parsed.host not in ('localhost', '127.0.0.1'):
    raise RuntimeError('Refusing to mutate a database outside the isolated notifications_test database')
os.environ['DATABASE_URL'] = URL.replace('postgresql+psycopg2', 'postgresql+asyncpg')
os.environ['SYNC_DATABASE_URL'] = URL

from fastapi import FastAPI
from httpx import ASGITransport, AsyncClient
from sqlalchemy.orm import sessionmaker
from sqlalchemy.ext.asyncio import create_async_engine, async_sessionmaker
from sqlalchemy.pool import NullPool
from alembic.migration import MigrationContext
from alembic.operations import Operations
from src.core.database import Base, get_db
from src.core.security import create_access_token
from src.models import User, Classroom, ClassroomStudent, HistoricalPeriod, HistoricalTopic, Question, QuestionOption
from src.models.school import StaffAssignment, ClassJoinRequest
from src.models.assignment import LearningAssignment, AssignmentTarget
from src.models.workflows import TeachingDocument, AssignmentQuiz, AssignmentAnswer, ContentReview
from src.models.notification import Notification
from src.api.v1.notifications import router
from src.api.v1.school import router as school_router
from src.api.v1.quiz_assignments import router as quiz_router
from src.api.v1.document_studio import router as document_router
from src.api.v1.workflow_admin import router as admin_router
from src.api.v1.workspaces import router as workspace_router
from src.api.v1.questions import router as questions_router
from src.api.v1.bulk_content_review import router as bulk_router
from src.api.v1.library_workspace import router as library_router
from src.api.v1.teacher import router as teacher_router
from src.services.notifications import notify, assignment_created
from src.workers.notification_tasks import remind_due_assignments

sync_engine = create_engine(URL)
sync_factory = sessionmaker(sync_engine, expire_on_commit=False)
async_engine = create_async_engine(os.environ['DATABASE_URL'], poolclass=NullPool)
factory = async_sessionmaker(async_engine, expire_on_commit=False, autoflush=False)
app = FastAPI()
for r in (router, school_router, quiz_router, document_router, admin_router, workspace_router, questions_router, bulk_router, library_router, teacher_router):
    app.include_router(r, prefix='/api/v1')


async def session_dependency():
    async with factory() as session:
        yield session


app.dependency_overrides[get_db] = session_dependency


def install_schema(schema_name=None):
    # Full ORM tables are confined to this disposable test database. Production
    # upgrades always use Alembic, never create_all.
    tables = [t for t in Base.metadata.sorted_tables if t.name not in ('notifications','notification_deliveries')]
    with sync_engine.begin() as connection:
        connection.execute(text('CREATE EXTENSION IF NOT EXISTS vector'))
        Base.metadata.create_all(connection.execution_options(schema_translate_map={None:schema_name}) if schema_name else connection, tables=tables)
        connection.execute(text("CREATE TABLE IF NOT EXISTS role_feature_policy (id integer PRIMARY KEY, version integer, rules jsonb NOT NULL DEFAULT '{}')"))
        connection.execute(text("CREATE TABLE IF NOT EXISTS library_metadata(document_id uuid PRIMARY KEY REFERENCES teaching_documents(id), version integer NOT NULL DEFAULT 1, metadata jsonb NOT NULL DEFAULT '{}', activities jsonb NOT NULL DEFAULT '[]')"))
        connection.execute(text("CREATE TABLE IF NOT EXISTS library_manifests(document_id uuid REFERENCES teaching_documents(id),source_sha varchar(64),pages jsonb NOT NULL,PRIMARY KEY(document_id,source_sha))"))
        connection.execute(text("CREATE TABLE IF NOT EXISTS library_attempts(id uuid PRIMARY KEY,student_id uuid REFERENCES users(id),document_id uuid REFERENCES teaching_documents(id),version varchar(100) NOT NULL,activity_id varchar(60) NOT NULL,classroom_id uuid REFERENCES classrooms(id),body jsonb NOT NULL DEFAULT '{}',result jsonb,status varchar(30) NOT NULL DEFAULT 'DRAFT',revision integer NOT NULL DEFAULT 0,updated_at timestamptz NOT NULL DEFAULT now(),UNIQUE(student_id,document_id,version,activity_id))"))
        for revision,table in [('0022_notifications','notifications'),('0023_notification_delivery','notification_deliveries')]:
            if connection.dialect.has_table(connection,table,schema=schema_name):continue
            path=Path(__file__).parents[1]/('alembic/versions/'+revision+'.py')
            spec=importlib.util.spec_from_file_location(revision,path)
            migration=importlib.util.module_from_spec(spec);spec.loader.exec_module(migration)
            with Operations.context(MigrationContext.configure(connection)):migration.upgrade()
        connection.execute(text("CREATE TABLE IF NOT EXISTS library_grade_audit(id bigserial PRIMARY KEY,attempt_id uuid REFERENCES library_attempts(id),teacher_id uuid REFERENCES users(id),result jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now())"))



def seed():
    global sync_engine,sync_factory,async_engine,factory
    schema_name='notification_case_'+uuid4().hex
    admin=create_engine(URL)
    with admin.begin() as connection:connection.exec_driver_sql('CREATE SCHEMA '+schema_name)
    admin.dispose()
    sync_engine=create_engine(URL,connect_args={'options':'-csearch_path='+schema_name+',public'})
    sync_factory=sessionmaker(sync_engine,expire_on_commit=False)
    async_engine=create_async_engine(os.environ['DATABASE_URL'],poolclass=NullPool,
        connect_args={'server_settings':{'search_path':schema_name+',public'}})
    factory=async_sessionmaker(async_engine,expire_on_commit=False,autoflush=False)
    install_schema(schema_name)
    with sync_engine.begin() as connection:
        connection.execute(text("INSERT INTO role_feature_policy(id,version,rules) VALUES(1,1,'{}')"))
    with sync_factory.begin() as db:
        users = {}
        for name, role in [('student','STUDENT'), ('other','STUDENT'), ('outsider','STUDENT'), ('teacher','TEACHER'), ('otherteacher','TEACHER'), ('admin','ADMIN'), ('parent','PARENT')]:
            u = User(username=name, email=name+'@test.invalid', password_hash='unused', full_name=name,
                     role=role, is_verified=True, is_active=True, status='ACTIVE', token_version=0)
            db.add(u); users[name] = u
        db.flush()
        room = Classroom(code='N12', class_code='N12A1', name='Notification Test', grade=12,
                         school_year='2026-2027', teacher_id=users['teacher'].id, textbook='EXTENDED')
        db.add(room); db.flush()
        for name in ('student', 'other'):
            db.add(ClassroomStudent(classroom_id=room.id, student_id=users[name].id, is_active=True))
        duty = StaffAssignment(user_id=users['teacher'].id, classroom_id=room.id, academic_year=room.school_year, role_scope='SUBJECT_TEACHER')
        db.add(duty)
        period = HistoricalPeriod(name='Test', start_year=1900, end_year=2000)
        db.add(period); db.flush()
        topic = HistoricalTopic(period_id=period.id, code='NOTIFICATION_TEST', title='Test topic')
        db.add(topic); db.flush()
        q = Question(topic_id=topic.id, content='Test question', created_by=users['teacher'].id,
                     review_status='APPROVED', usage_scope='LEGACY', is_active=True,
                     explanation='Test explanation for reviewers', source_reference='https://example.org/source')
        db.add(q); db.flush()
        for i in range(4): db.add(QuestionOption(question_id=q.id, option_key='ABCD'[i], content=f'Option {i}', is_correct=i==0, order_index=i))
        doc = TeachingDocument(owner_id=users['teacher'].id, topic_id=topic.id, title='Test source', grade=12, textbook='EXTENDED',
                               filename='test.txt', sha256='a'*64, file_bytes=b'test', text='Test source text', chunks=[],
                               source_url='https://example.org/source', usage_rights='Test fixture only', status='PRIVATE')
        db.add(doc); db.flush()
        ids = {name: str(u.id) for name, u in users.items()}
        ids.update(room=str(room.id), question=str(q.id), topic=str(topic.id), document=str(doc.id), duty=str(duty.id))
        return ids


@pytest.fixture(scope='module', autouse=True)
def schema():
    pass


@pytest.fixture
def ids():
    return seed()


def headers(ids, name, **claims):
    return {'Authorization': 'Bearer '+create_access_token(ids[name], **claims)}


def test_navigation_student_task_survives_reading_and_clears_on_submission(ids):
    async def run():
        async with AsyncClient(transport=ASGITransport(app=app), base_url='http://test') as c:
            teacher, student = headers(ids, 'teacher'), headers(ids, 'student')
            response = await c.post('/api/v1/teacher/quiz-assignments', headers=teacher, json={
                'classroom_id':ids['room'], 'title':'Badge assignment', 'question_ids':[ids['question']],
                'student_ids':[ids['student']], 'due_at':(datetime.now(timezone.utc)+timedelta(days=2)).isoformat()})
            assert response.status_code == 200, response.text
            aid = response.json()['assignment_id']
            await insert_notice(ids, key='duplicate-assignment-reminder', kind='ASSIGNMENT_DUE',
                entity_type='assignment', entity_id=__import__('uuid').UUID(aid))
            async def badge():
                response = await c.get('/api/v1/notifications/unread-count', headers=student)
                assert response.status_code == 200, response.text
                return response.json()['badges']['STUDENT']['assignments']
            assert (await badge()) == {'tasks':1, 'unread':0, 'total':1}
            inbox = (await c.get('/api/v1/notifications', headers=student)).json()
            assert (await c.post('/api/v1/notifications/'+inbox['items'][0]['id']+'/open', headers=student)).status_code == 200
            await c.post('/api/v1/notifications/read-all', headers=student)
            assert (await badge())['tasks'] == 1
            # Overdue work still counts until the server finalizes or withdraws it.
            with sync_factory.begin() as db:
                db.execute(text("UPDATE learning_assignments SET due_date=now()-interval '1 day' WHERE id=:id"), {'id':aid})
            assert (await badge())['tasks'] == 1
            result = await c.post('/api/v1/student/quiz-assignments/'+aid+'/submit', headers=student,
                json={'answers':{ids['question']:0}})
            assert result.status_code == 200, result.text
            assert (await badge())['tasks'] == 0
            assert (await badge())['unread'] == 1  # New result remains information until read.
            await c.post('/api/v1/notifications/read-all', headers=student)
            assert (await badge())['total'] == 0
            with sync_factory.begin() as db:
                db.execute(text("UPDATE assignment_targets SET status='PENDING' WHERE assignment_id=:id"), {'id':aid})
                db.execute(text("UPDATE learning_assignments SET status='REVOKED' WHERE id=:id"), {'id':aid})
            assert (await badge())['tasks'] == 0
    asyncio.run(run())


def test_navigation_join_and_document_tasks_follow_real_decisions(ids):
    async def run():
        async with AsyncClient(transport=ASGITransport(app=app), base_url='http://test') as c:
            teacher, admin, outsider = (headers(ids, name) for name in ('teacher','admin','outsider'))
            async def counts(h, scope):
                response = await c.get('/api/v1/notifications/unread-count', headers=h)
                assert response.status_code == 200, response.text
                return response.json()['badges'][scope]
            request = await c.post('/api/v1/student/class-join-requests', headers=outsider, json={'code':'N12A1'})
            assert request.status_code == 200, request.text
            await c.post('/api/v1/notifications/read-all', headers=teacher)
            assert (await counts(teacher, 'SUBJECT_TEACHER'))['classes']['tasks'] == 1
            decision = await c.post('/api/v1/school/class-join-requests/'+request.json()['id']+'/review',
                headers=teacher, json={'decision':'APPROVED','note':'Verified by teacher'})
            assert decision.status_code == 200, decision.text
            assert (await counts(teacher, 'SUBJECT_TEACHER'))['classes']['tasks'] == 0
            doc = '/api/v1/teacher/documents/'+ids['document']
            assert (await c.post(doc+'/request-publication', headers=teacher)).status_code == 200
            await c.post('/api/v1/notifications/read-all', headers=admin)
            assert (await counts(admin, 'ADMIN'))['content-review']['tasks'] == 1
            decision = await c.post('/api/v1/admin/documents/'+ids['document']+'/review', headers=admin,
                json={'status':'REJECTED','review_note':'Please revise the source'})
            assert decision.status_code == 200, decision.text
            assert (await counts(admin, 'ADMIN'))['content-review']['tasks'] == 0
            await c.post('/api/v1/notifications/read-all', headers=teacher)
            assert (await counts(teacher, 'SUBJECT_TEACHER'))['ai-assistant']['tasks'] == 1
            assert (await c.post(doc+'/request-publication', headers=teacher)).status_code == 200
            assert (await counts(teacher, 'SUBJECT_TEACHER'))['ai-assistant']['total'] == 0
            assert (await counts(admin, 'ADMIN'))['content-review']['tasks'] == 1
    asyncio.run(run())


def test_navigation_grading_permissions_and_duty_revocation(ids):
    attempt = uuid4()
    with sync_factory.begin() as db:
        db.execute(text("INSERT INTO library_attempts(id,student_id,document_id,version,activity_id,classroom_id,body,status) VALUES(:id,:s,:d,'v1','essay',:c,CAST(:body AS jsonb),'SUBMITTED')"),
            {'id':attempt,'s':ids['student'],'d':ids['document'],'c':ids['room'],
             'body':json.dumps({'activity_snapshot':{'kind':'essay','rubric':[{'label':'Reasoning','max_score':100}]}})})
    async def run():
        async with AsyncClient(transport=ASGITransport(app=app), base_url='http://test') as c:
            teacher = headers(ids,'teacher')
            async def summary(h=teacher):
                return (await c.get('/api/v1/notifications/unread-count',headers=h)).json()
            assert (await summary())['badges']['SUBJECT_TEACHER']['ai-assistant']['tasks'] == 1
            assert (await summary(headers(ids,'otherteacher')))['badges']['SUBJECT_TEACHER']['ai-assistant']['tasks'] == 0
            assert 'ADMIN' not in (await summary(headers(ids,'student')))['badges']
            await c.post('/api/v1/notifications/read-all',headers=teacher)
            assert (await summary())['badges']['SUBJECT_TEACHER']['ai-assistant']['tasks'] == 1
            grade = await c.post('/api/v1/teacher/library/submissions/'+str(attempt)+'/grade',headers=teacher,
                json={'revision':0,'scores':[80],'feedback':'Reviewed by teacher'})
            assert grade.status_code == 200, grade.text
            assert (await summary())['badges']['SUBJECT_TEACHER']['ai-assistant']['tasks'] == 0
            with sync_factory.begin() as db:
                db.execute(text("UPDATE teaching_documents SET status='REJECTED' WHERE id=:id"),{'id':ids['document']})
                db.execute(text("UPDATE role_feature_policy SET rules=CAST(:r AS jsonb) WHERE id=1"),{'r':json.dumps({'SUBJECT_TEACHER':{'documents':False}})})
            assert 'ai-assistant' not in (await summary())['badges']['SUBJECT_TEACHER']
            with sync_factory.begin() as db:
                db.execute(text("UPDATE role_feature_policy SET rules='{}' WHERE id=1"))
                db.execute(text("UPDATE staff_assignments SET is_active=false WHERE id=:id"),{'id':ids['duty']})
                db.execute(text("UPDATE library_attempts SET status='SUBMITTED' WHERE id=:id"),{'id':attempt})
            # Owned revision work remains; classroom work disappears with the duty.
            assert (await summary())['badges']['SUBJECT_TEACHER']['ai-assistant']['tasks'] == 1
    asyncio.run(run())


async def insert_notice(ids, name='student', key='test', **overrides):
    from uuid import UUID
    values = dict(event_key=key, kind='TEST', title='Test notification', body='Test body',
                  entity_type='classroom', entity_id=UUID(ids['room']), workspace='STUDENT')
    values.update(overrides)
    async with factory() as db:
        await notify(db, [UUID(ids[name])], **values)
        await db.commit()


def test_owner_read_count_pagination_and_validation(ids):
    async def run():
        for i in range(23): await insert_notice(ids, key=f'page:{i}')
        await insert_notice(ids, 'other', 'other')
        async with AsyncClient(transport=ASGITransport(app=app), base_url='http://test') as c:
            assert (await c.get('/api/v1/notifications')).status_code == 401
            h = headers(ids, 'student')
            first = (await c.get('/api/v1/notifications?page_size=10', headers=h)).json()
            second = (await c.get('/api/v1/notifications?page_size=10&page=2', headers=h)).json()
            assert first['total'] == first['unread_count'] == 23
            assert len(first['items']) == len(second['items']) == 10
            assert not {n['id'] for n in first['items']} & {n['id'] for n in second['items']}
            assert [n['created_at'] for n in first['items']] == sorted([n['created_at'] for n in first['items']], reverse=True)
            id = first['items'][0]['id']
            for name in ('other','teacher','admin','parent'):
                assert (await c.post(f'/api/v1/notifications/{id}/read', headers=headers(ids,name))).status_code == 404
                assert (await c.post(f'/api/v1/notifications/{id}/open', headers=headers(ids,name))).status_code == 404
            for _ in range(2): assert (await c.post(f'/api/v1/notifications/{id}/read', headers=h)).status_code == 200
            assert (await c.get('/api/v1/notifications/unread-count',headers=h)).json()['unread_count'] == 22
            assert (await c.get('/api/v1/notifications?unread_only=true',headers=h)).json()['total'] == 22
            assert (await c.post('/api/v1/notifications/read-all',headers=h)).json()['updated'] == 22
            assert (await c.post('/api/v1/notifications/read-all',headers=h)).json()['updated'] == 0
            assert (await c.get('/api/v1/notifications/unread-count',headers=headers(ids,'other'))).json()['unread_count'] == 1
            for query in ('page=0','page_size=101','page_size=0'):
                assert (await c.get('/api/v1/notifications?'+query,headers=h)).status_code == 422
    asyncio.run(run())


def test_transaction_visibility_rollback_and_duplicate_redelivery(ids):
    async def run():
        from uuid import UUID
        async with factory() as writer, factory() as reader:
            args = dict(event_key='atomic',kind='TEST',title='Atomic',body='',entity_type='classroom',entity_id=UUID(ids['room']),workspace='STUDENT')
            await notify(writer,[UUID(ids['student'])],**args)
            assert await reader.scalar(select(func.count()).select_from(Notification)) == 0
            await writer.rollback()
            assert await reader.scalar(select(func.count()).select_from(Notification)) == 0
        await asyncio.gather(*(insert_notice(ids,key='same-event') for _ in range(8)))
        async with factory() as db:
            assert await db.scalar(select(func.count()).select_from(Notification)) == 1
    asyncio.run(run())


def test_assignment_creation_submission_and_deadline_reminders(ids):
    async def run():
        async with AsyncClient(transport=ASGITransport(app=app),base_url='http://test') as c:
            due = datetime.now(timezone.utc)+timedelta(hours=2)
            payload = dict(classroom_id=ids['room'],title='Notification assignment',question_ids=[ids['question']],student_ids=[ids['student']],due_at=due.isoformat())
            r = await c.post('/api/v1/teacher/quiz-assignments',json=payload,headers=headers(ids,'teacher'))
            assert r.status_code == 200, r.text
            aid = r.json()['assignment_id']
            inbox = (await c.get('/api/v1/notifications',headers=headers(ids,'student'))).json()
            assert inbox['total'] == 1
            assert (await c.get('/api/v1/notifications',headers=headers(ids,'other'))).json()['total'] == 0
            opened = await c.post('/api/v1/notifications/'+inbox['items'][0]['id']+'/open',headers=headers(ids,'student'))
            assert opened.json()['params']['assignmentId'] == aid
            assert opened.json()['tab'] == 'assignments'
            assert remind_due_assignments(sync_factory)['created'] == 1
            assert remind_due_assignments(sync_factory)['created'] == 0
            answer = {'answers': {ids['question']: 0}}
            for _ in range(2):
                r = await c.post(f'/api/v1/student/quiz-assignments/{aid}/submit',json=answer,headers=headers(ids,'student'))
                assert r.status_code == 200, r.text
            teacher = (await c.get('/api/v1/notifications',headers=headers(ids,'teacher'))).json()
            assert [n['kind'] for n in teacher['items']] == ['ASSIGNMENT_SUBMITTED']
            opened = (await c.post('/api/v1/notifications/'+teacher['items'][0]['id']+'/open',headers=headers(ids,'teacher'))).json()
            assert opened['params']['assignmentId'] == aid
            assert remind_due_assignments(sync_factory)['created'] == 0
    asyncio.run(run())


def test_join_enrollment_and_staff_assignment_events(ids):
    async def run():
        async with AsyncClient(transport=ASGITransport(app=app),base_url='http://test') as c:
            for _ in range(2):
                r = await c.post('/api/v1/student/class-join-requests',json={'code':'N12A1'},headers=headers(ids,'outsider'))
                assert r.status_code == 200, r.text
            rid = r.json()['id']
            inbox = (await c.get('/api/v1/notifications',headers=headers(ids,'teacher'))).json()
            assert inbox['total'] == 1
            opened = (await c.post('/api/v1/notifications/'+inbox['items'][0]['id']+'/open',headers=headers(ids,'teacher'))).json()
            assert opened['params']['requestId'] == rid
            for _ in range(2):
                r = await c.post(f'/api/v1/school/class-join-requests/{rid}/review',json={'decision':'APPROVED','note':'Verified test member'},headers=headers(ids,'teacher'))
                assert r.status_code == 200, r.text
            inbox = (await c.get('/api/v1/notifications',headers=headers(ids,'outsider'))).json()
            assert inbox['total'] == 1 and inbox['items'][0]['kind'] == 'CLASS_ENROLLED'
            assert (await c.post('/api/v1/notifications/'+inbox['items'][0]['id']+'/open',headers=headers(ids,'outsider'))).json()['tab'] == 'my-classes'
            duty = dict(user_id=ids['otherteacher'],classroom_id=ids['room'],role_scope='SUBJECT_TEACHER',academic_year='2026-2027')
            for _ in range(2):
                r = await c.post('/api/v1/admin/staff-assignments',json=duty,headers=headers(ids,'admin'))
                assert r.status_code == 200, r.text
            inbox = (await c.get('/api/v1/notifications',headers=headers(ids,'otherteacher'))).json()
            assert inbox['total'] == 1 and inbox['items'][0]['kind'] == 'STAFF_ASSIGNED'
            assert (await c.post('/api/v1/notifications/'+inbox['items'][0]['id']+'/open',headers=headers(ids,'otherteacher'))).status_code == 200
    asyncio.run(run())


def test_document_review_events_and_exact_target(ids):
    async def run():
        async with AsyncClient(transport=ASGITransport(app=app),base_url='http://test') as c:
            for _ in range(2):
                r = await c.post(f"/api/v1/teacher/documents/{ids['document']}/request-publication",headers=headers(ids,'teacher'))
                assert r.status_code == 200, r.text
            inbox = (await c.get('/api/v1/notifications',headers=headers(ids,'admin'))).json()
            assert inbox['total'] == 1
            target = (await c.post('/api/v1/notifications/'+inbox['items'][0]['id']+'/open',headers=headers(ids,'admin'))).json()
            assert target['params']['documentId'] == ids['document']
            filtered = await c.get('/api/v1/admin/content-review/documents?entity_id='+ids['document'],headers=headers(ids,'admin'))
            assert filtered.json()['total'] == 1
            for _ in range(2):
                r = await c.post(f"/api/v1/admin/documents/{ids['document']}/review",json={'status':'PUBLISHED','review_note':''},headers=headers(ids,'admin'))
                assert r.status_code == 200, r.text
            inbox = (await c.get('/api/v1/notifications',headers=headers(ids,'teacher'))).json()
            assert inbox['total'] == 1 and inbox['items'][0]['kind'] == 'DOCUMENT_REVIEWED'
            assert (await c.post('/api/v1/notifications/'+inbox['items'][0]['id']+'/open',headers=headers(ids,'teacher'))).json()['tab'] == 'ai-assistant'
    asyncio.run(run())


def test_admin_enrollment_and_question_submission(ids):
    async def run():
        async with AsyncClient(transport=ASGITransport(app=app),base_url='http://test') as c:
            for _ in range(2):
                r=await c.post(f"/api/v1/admin/classrooms/{ids['room']}/students/{ids['outsider']}",headers=headers(ids,'admin'))
                assert r.status_code==200, r.text
            inbox=(await c.get('/api/v1/notifications',headers=headers(ids,'outsider'))).json()
            assert inbox['total']==1 and inbox['items'][0]['kind']=='CLASS_ENROLLED'
            payload={'topic_id':ids['topic'],'content':'New review question','explanation':'Detailed test explanation',
                'source_reference':'https://example.org/test','options':[{'option_key':'ABCD'[i],'content':str(i),'is_correct':i==0} for i in range(4)]}
            r=await c.post('/api/v1/questions',json=payload,headers=headers(ids,'teacher'))
            assert r.status_code==200,r.text
            inbox=(await c.get('/api/v1/notifications',headers=headers(ids,'admin'))).json()
            assert inbox['total']==1 and inbox['items'][0]['kind']=='REVIEW_REQUESTED'
            target=(await c.post('/api/v1/notifications/'+inbox['items'][0]['id']+'/open',headers=headers(ids,'admin'))).json()
            assert target['params']['questionId']==r.json()['id']
    asyncio.run(run())


def test_essay_submission_notifies_current_class_teacher(ids):
    activity={'id':'essay','kind':'essay','title':'Essay test','prompt':'Test prompt','quote':'Test source text','rubric':[{'label':'Test','max_score':100}]}
    with sync_engine.begin() as db:
        db.execute(text("UPDATE teaching_documents SET status='PUBLISHED' WHERE id=:id"),{'id':ids['document']})
        db.execute(text('INSERT INTO library_metadata(document_id,activities) VALUES(:id,CAST(:activities AS jsonb))'),
            {'id':ids['document'],'activities':json.dumps([activity])})
    async def run():
        async with AsyncClient(transport=ASGITransport(app=app),base_url='http://test') as c:
            payload={'version':'a'*64+':1','revision':0,'answer':'My test answer','submit':True,'classroom_id':ids['room']}
            url=f"/api/v1/library/{ids['document']}/activities/essay/attempt"
            r=await c.put(url,json=payload,headers=headers(ids,'student'))
            assert r.status_code==200,r.text
            assert (await c.put(url,json=payload,headers=headers(ids,'student'))).status_code==409
            inbox=(await c.get('/api/v1/notifications',headers=headers(ids,'teacher'))).json()
            assert inbox['total']==1 and inbox['items'][0]['kind']=='ESSAY_SUBMITTED'
            assert (await c.get('/api/v1/notifications',headers=headers(ids,'otherteacher'))).json()['total']==0
            target=(await c.post('/api/v1/notifications/'+inbox['items'][0]['id']+'/open',headers=headers(ids,'teacher'))).json()
            assert target['params']['attemptId']==r.json()['id']
    asyncio.run(run())


def test_failed_business_operation_does_not_create_notification(ids):
    async def run():
        async with AsyncClient(transport=ASGITransport(app=app),base_url='http://test') as c:
            r=await c.post('/api/v1/teacher/quiz-assignments',json={'classroom_id':ids['room'],'title':'Invalid',
                'question_ids':[ids['question']],'student_ids':[ids['outsider']]},headers=headers(ids,'teacher'))
            assert r.status_code==422
            r=await c.post('/api/v1/teacher/quiz-assignments',json={'classroom_id':ids['room'],'title':'Unauthorized',
                'question_ids':[ids['question']]},headers=headers(ids,'otherteacher'))
            assert r.status_code==404
        with sync_factory() as db: assert db.scalar(select(func.count()).select_from(Notification))==0
    asyncio.run(run())


def test_revoked_staff_assignment_target(ids):
    async def run():
        from uuid import UUID
        await insert_notice(ids,'teacher',entity_type='staff_assignment',entity_id=UUID(ids['duty']),workspace='SUBJECT_TEACHER')
        with sync_factory.begin() as db:
            id=str(db.scalar(select(Notification.id)))
            db.execute(text('UPDATE staff_assignments SET is_active=false WHERE id=:id'),{'id':ids['duty']})
        async with AsyncClient(transport=ASGITransport(app=app),base_url='http://test') as c:
            assert (await c.post('/api/v1/notifications/'+id+'/open',headers=headers(ids,'teacher'))).status_code==404
    asyncio.run(run())


def test_assignment_without_online_quiz_has_a_valid_destination(ids):
    async def run():
        async with AsyncClient(transport=ASGITransport(app=app),base_url='http://test') as c:
            r=await c.post('/api/v1/teacher/assignments',json={'classroom_id':ids['room'],'title':'Reading assignment'},headers=headers(ids,'teacher'))
            assert r.status_code==200,r.text
            aid=r.json()['id']
            for name in ('student','other'):
                inbox=(await c.get('/api/v1/notifications',headers=headers(ids,name))).json()
                assert inbox['total']==1
                target=(await c.post('/api/v1/notifications/'+inbox['items'][0]['id']+'/open',headers=headers(ids,name))).json()
                assert target['params']['assignmentInfoId']==aid and 'assignmentId' not in target['params']
    asyncio.run(run())


@pytest.mark.parametrize('scope',['HOMEROOM_TEACHER','HEAD_OF_DEPARTMENT'])
def test_staff_duty_workspace_destination(ids,scope):
    async def run():
        async with AsyncClient(transport=ASGITransport(app=app),base_url='http://test') as c:
            for _ in range(2):
                r=await c.post('/api/v1/admin/staff-assignments',json={'user_id':ids['otherteacher'],
                    'classroom_id':ids['room'],'academic_year':'2026-2027','role_scope':scope},headers=headers(ids,'admin'))
                assert r.status_code==200,r.text
            inbox=(await c.get('/api/v1/notifications',headers=headers(ids,'otherteacher'))).json()
            assert inbox['total']==1
            target=(await c.post('/api/v1/notifications/'+inbox['items'][0]['id']+'/open',headers=headers(ids,'otherteacher'))).json()
            assert target['workspace']==scope and target['tab']=='dashboard'
    asyncio.run(run())


def test_delivery_error_preserves_business_and_recovers_from_outbox(ids):
    from src.models.notification import NotificationDelivery
    from src.services.notifications import DELIVER_SQL
    with sync_engine.begin() as db:
        db.execute(text("""CREATE FUNCTION fail_notification_for_test() RETURNS trigger LANGUAGE plpgsql AS $$
        BEGIN IF current_setting('notification_test.fail',true)='on' THEN RAISE EXCEPTION 'Injected inbox failure'; END IF; RETURN NEW; END $$"""))
        db.execute(text('CREATE TRIGGER injected_failure BEFORE INSERT ON notifications FOR EACH ROW EXECUTE FUNCTION fail_notification_for_test()'))
    async def run():
        from uuid import UUID
        async with factory() as db:
            user=await db.get(User,UUID(ids['student']));user.full_name='Business transaction succeeded'
            await db.execute(text("SELECT set_config('notification_test.fail','on',true)"))
            await notify(db,[user.id],event_key='recoverable',kind='TEST',title='Recovery',body='',entity_type='classroom',entity_id=UUID(ids['room']),workspace='STUDENT')
            await db.commit()
        with sync_factory.begin() as db:
            assert db.get(User,UUID(ids['student'])).full_name=='Business transaction succeeded'
            assert db.scalar(select(func.count()).select_from(Notification))==0
            assert db.scalar(select(func.count()).select_from(NotificationDelivery).where(NotificationDelivery.delivered_at.is_(None)))==1
            assert db.execute(text(DELIVER_SQL),{'event_key':None}).rowcount==1
            assert db.execute(text(DELIVER_SQL),{'event_key':None}).rowcount==0
            assert db.scalar(select(func.count()).select_from(Notification))==1
    asyncio.run(run())


def test_parent_receives_only_verified_link_updates(ids):
    from uuid import UUID
    from src.models.school import ParentLink
    with sync_factory.begin() as db:
        link=ParentLink(parent_id=UUID(ids['parent']),student_id=UUID(ids['student']),classroom_id=UUID(ids['room']),relationship='GUARDIAN',status='APPROVED');db.add(link)
    async def run():
        async with AsyncClient(transport=ASGITransport(app=app),base_url='http://test') as c:
            r=await c.post('/api/v1/teacher/quiz-assignments',json={'classroom_id':ids['room'],'title':'Parent event',
                'question_ids':[ids['question']],'student_ids':[ids['student']]},headers=headers(ids,'teacher'))
            assert r.status_code==200,r.text
            inbox=(await c.get('/api/v1/notifications',headers=headers(ids,'parent'))).json()
            assert inbox['total']==1 and inbox['items'][0]['kind']=='FAMILY_UPDATE'
            id=inbox['items'][0]['id']
            assert (await c.post('/api/v1/notifications/'+id+'/open',headers=headers(ids,'parent'))).json()['params']['studentId']==ids['student']
            with sync_factory.begin() as db:db.execute(text("UPDATE parent_student_links SET status='REVOKED' WHERE parent_id=:id"),{'id':ids['parent']})
            assert (await c.post('/api/v1/notifications/'+id+'/open',headers=headers(ids,'parent'))).status_code==404
    asyncio.run(run())


def test_progress_is_one_event_not_one_per_autosave(ids):
    async def run():
        async with AsyncClient(transport=ASGITransport(app=app),base_url='http://test') as c:
            r=await c.post('/api/v1/teacher/quiz-assignments',json={'classroom_id':ids['room'],'title':'Progress',
                'question_ids':[ids['question']],'student_ids':[ids['student']],'duration_minutes':10},headers=headers(ids,'teacher'))
            aid=r.json()['assignment_id']
            for _ in range(2):assert (await c.post(f'/api/v1/student/quiz-assignments/{aid}/start',headers=headers(ids,'student'))).status_code==200
            for _ in range(5):assert (await c.put(f'/api/v1/student/quiz-assignments/{aid}/answers',json={'answers':{ids['question']:0}},headers=headers(ids,'student'))).status_code==200
            kinds=[n['kind'] for n in (await c.get('/api/v1/notifications',headers=headers(ids,'teacher'))).json()['items']]
            assert kinds.count('ASSIGNMENT_STARTED')==kinds.count('ASSIGNMENT_PROGRESS')==1
    asyncio.run(run())


def test_overdue_and_security_digests_are_bounded_and_idempotent(ids,monkeypatch):
    from uuid import UUID
    from src.models.safety import SystemAuditLog
    from src.workers import notification_tasks
    with sync_factory.begin() as db:
        a=LearningAssignment(teacher_id=UUID(ids['teacher']),classroom_id=UUID(ids['room']),title='Overdue',due_date=datetime.now(timezone.utc)-timedelta(hours=1));db.add(a);db.flush()
        db.add(AssignmentTarget(assignment_id=a.id,student_id=UUID(ids['student'])))
        db.add(SystemAuditLog(action='SECURITY_TEST',status_code=500,endpoint='/test'))
    monkeypatch.setattr(notification_tasks,'session_factory',lambda:sync_factory)
    assert notification_tasks.digests.run()=={'overdue':1,'alerts':1}
    assert notification_tasks.digests.run()=={'overdue':0,'alerts':0}


def test_recipient_role_is_rechecked_even_when_membership_is_stale(ids):
    with sync_factory.begin() as db:db.execute(text("UPDATE users SET role='TEACHER' WHERE id=:id"),{'id':ids['student']})
    asyncio.run(insert_notice(ids))
    with sync_factory() as db:assert db.scalar(select(func.count()).select_from(Notification))==0


@pytest.mark.parametrize('reason', ['membership', 'role', 'feature', 'deleted', 'locked', 'revoked_token'])
def test_open_rechecks_current_access(ids, reason):
    async def run():
        await insert_notice(ids)
        h = headers(ids,'student')
        with sync_factory.begin() as db:
            id = str(db.scalar(select(Notification.id)))
            if reason == 'membership': db.execute(text('UPDATE classroom_students SET is_active=false WHERE student_id=:s'),{'s':ids['student']})
            if reason == 'role': db.execute(text("UPDATE users SET role='PARENT' WHERE id=:s"),{'s':ids['student']})
            if reason == 'deleted': db.execute(text('UPDATE notifications SET entity_id=:missing'),{'missing':str(uuid4())})
            if reason == 'locked': db.execute(text("UPDATE users SET status='LOCKED' WHERE id=:s"),{'s':ids['student']})
            if reason == 'revoked_token': db.execute(text('UPDATE users SET token_version=1 WHERE id=:s'),{'s':ids['student']})
            if reason == 'feature':
                db.execute(text("UPDATE notifications SET workspace='SUBJECT_TEACHER',recipient_id=:s,entity_type='staff_assignment',entity_id=:d"),{'s':ids['teacher'],'d':ids['duty']})
                db.execute(text('UPDATE role_feature_policy SET rules=CAST(:rules AS jsonb)'), {'rules':json.dumps({'SUBJECT_TEACHER':{'reports':False}})})
                h = headers(ids,'teacher')
        async with AsyncClient(transport=ASGITransport(app=app),base_url='http://test') as c:
            response = await c.post('/api/v1/notifications/'+id+'/open',headers=h)
            assert response.status_code in (401,403,404), response.text
        with sync_factory() as db: assert db.scalar(select(Notification.read_at)) is None
    asyncio.run(run())
