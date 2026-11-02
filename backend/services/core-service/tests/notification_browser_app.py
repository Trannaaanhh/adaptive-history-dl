"""Disposable browser-test API. Never import this module from production."""
import asyncio
import json
from pathlib import Path
from uuid import UUID
from fastapi.middleware.cors import CORSMiddleware
from test_notifications import app, install_schema, seed, factory, headers
from src.api.v1.student import router as student_router
from src.services.quiz_assignments import create_assignment
from src.api.v1.quiz_assignments import QuizAssignmentInput
from src.models import User
from src.services.notifications import notify, notify_admins

ids = seed()
from test_notifications import factory
app.include_router(student_router, prefix='/api/v1')
app.add_middleware(CORSMiddleware, allow_origins=[f'http://localhost:{p}' for p in range(3000,3004)],
                   allow_methods=['*'], allow_headers=['*'])


async def prepare():
    async with factory() as db:
        teacher = await db.get(User, UUID(ids['teacher']))
        result = await create_assignment(db, teacher, QuizAssignmentInput(
            classroom_id=ids['room'], title='Browser assignment', question_ids=[ids['question']], student_ids=[ids['student']]))
        ids['assignment'] = result['assignment_id']
        for i in range(11):
            await notify(db,[UUID(ids['student'])],event_key=f'browser:{i}',kind='CLASS_ENROLLED',
                title=f'Browser class event {i}',body='Isolated test fixture',entity_type='classroom',entity_id=UUID(ids['room']),workspace='STUDENT')
        await notify(db,[UUID(ids['teacher'])],event_key='browser:teacher',kind='ASSIGNMENT_SUBMITTED',
            title='Browser submission',body='Isolated test fixture',entity_type='assignment',entity_id=UUID(ids['assignment']),workspace='SUBJECT_TEACHER')
        await notify_admins(db,event_key='browser:admin',kind='REVIEW_REQUESTED',title='Browser review request',
            body='Isolated test fixture',entity_type='document',entity_id=UUID(ids['document']))
        await db.commit()
        users = {}
        for name in ('student','teacher','admin','parent'):
            user = await db.get(User, UUID(ids[name]))
            users[name] = {'access_token':headers(ids,name)['Authorization'].removeprefix('Bearer '),
                'user':{'id':str(user.id),'username':user.username,'full_name':user.full_name,
                        'role':user.role,'is_active':True,'is_verified':True,'profile_completed':True}}
    root = Path(__file__).resolve().parents[4]
    destination = root / 'temp/notifications-fixture.json'
    destination.parent.mkdir(exist_ok=True)
    destination.write_text(json.dumps({'ids':ids,'users':users}),encoding='utf-8')


asyncio.run(prepare())
