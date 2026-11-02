"""Fault/recovery and real Redis/Celery acceptance, isolated Compose only."""
import asyncio,json,time
from pathlib import Path
from uuid import UUID,uuid4
from datetime import datetime,timezone,timedelta
import httpx
from sqlalchemy import create_engine,text,select,func
from sqlalchemy.orm import sessionmaker
from src.core.config import settings
from src.core.database import AsyncSessionLocal
from src.models.assignment import StudentNotebookNote
from src.models.notification import Notification,NotificationDelivery
from src.services.notifications import notify
from src.workers.celery_app import celery_app

assert settings.SYNC_DATABASE_URL.endswith('/notifications_test')
fixture=json.loads(Path('/tmp/notification-compose-fixture.json').read_text())
ids=fixture['ids'];factory=sessionmaker(create_engine(settings.SYNC_DATABASE_URL))
key='compose-recovery:'+uuid4().hex
with factory.begin() as db:
    db.execute(text("""CREATE OR REPLACE FUNCTION notification_acceptance_fault() RETURNS trigger LANGUAGE plpgsql AS $$
    BEGIN IF current_setting('notification_acceptance.fail',true)='on' THEN RAISE EXCEPTION 'Injected inbox failure'; END IF; RETURN NEW; END $$"""))
    exists=db.scalar(text("SELECT EXISTS(SELECT 1 FROM pg_trigger WHERE tgname='notification_acceptance_fault')"))
    if not exists:db.execute(text('CREATE TRIGGER notification_acceptance_fault BEFORE INSERT ON notifications FOR EACH ROW EXECUTE FUNCTION notification_acceptance_fault()'))


async def recover():
    async with AsyncSessionLocal() as db:
        note=StudentNotebookNote(student_id=UUID(ids['outsider']),topic_id=UUID(ids['topic']),title=key,note_content='Isolated business transaction')
        db.add(note)
        await db.execute(text("SELECT set_config('notification_acceptance.fail','on',true)"))
        await notify(db,[UUID(ids['outsider'])],event_key=key,kind='CLASS_ENROLLED',title='Recovery acceptance',body='Isolated test',entity_type='classroom',entity_id=UUID(ids['room']),workspace='STUDENT')
        await db.commit();note_id=note.id
    with factory() as db:assert db.get(StudentNotebookNote,note_id) is not None
    until=time.monotonic()+45
    while time.monotonic()<until:
        with factory() as db:
            count=db.scalar(select(func.count()).select_from(Notification).where(Notification.event_key==key))
            if count==1:
                assert db.scalar(select(NotificationDelivery.delivered_at).where(NotificationDelivery.event_key==key)) is not None
                return
        await asyncio.sleep(1)
    raise AssertionError('Beat/worker did not recover the committed outbox within 45 seconds')


asyncio.run(recover())
assert celery_app.send_task('tasks.deliver_pending_notifications').get(timeout=20)['delivered']==0
with httpx.Client(base_url='http://localhost:8000',timeout=20) as client:
    r=client.post('/api/v1/teacher/quiz-assignments',headers={'Authorization':'Bearer '+fixture['users']['teacher']['access_token']},json={
        'classroom_id':ids['room'],'title':'Reminder acceptance','question_ids':[ids['question']],'student_ids':[ids['outsider']],
        'due_at':(datetime.now(timezone.utc)+timedelta(hours=2)).isoformat()})
    assert r.status_code==200,r.text
    assignment_id=UUID(r.json()['assignment_id'])
celery_app.send_task('tasks.remind_due_assignments').get(timeout=20)
celery_app.send_task('tasks.remind_due_assignments').get(timeout=20)
with factory() as db:
    assert db.scalar(select(func.count()).select_from(Notification).where(Notification.kind=='ASSIGNMENT_DUE',Notification.entity_id==assignment_id))==1
print(json.dumps({'status':'PASS','business_preserved_on_inbox_failure':True,'beat_recovered_outbox':True,'celery_redelivery_deduplicated':True,'real_deadline_reminder':True}))
