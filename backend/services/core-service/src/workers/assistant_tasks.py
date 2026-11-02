"""Background draft generation, deadlines and transcript retention."""
import asyncio,uuid
from datetime import timedelta
from sqlalchemy import select,delete,or_,and_
from src.workers.celery_app import celery_app

@celery_app.task(name='tasks.assistant_generate',soft_time_limit=140,time_limit=150)
def assistant_generate(task_id):return asyncio.run(generate(task_id))

async def generate(task_id):
    from src.core.database import AsyncSessionLocal,engine
    from src.models.assistant import AssistantTask
    from src.models.entities import User
    from src.models.workflows import QuizDraft
    from src.services.assistant import valid_session,now,policy
    from src.api.v1.assistant import eligible
    from src.api.v1.document_studio import owned_documents,generated_questions
    from src.services.document_studio import GenerateRequest
    try:
        async with AsyncSessionLocal() as db:
            task=await db.scalar(select(AssistantTask).where(AssistantTask.id==uuid.UUID(task_id)).with_for_update())
            if not task or task.status!='QUEUED':return {'reused':True}
            user=await db.get(User,task.user_id);s=await valid_session(db,user,task.session_id);await eligible(db,user,s.workspace);await policy(db,user,s,'/teacher/documents','POST')
            payload=GenerateRequest.model_validate(task.payload);docs=await owned_documents(db,user,payload.document_ids)
            task.status='PROCESSING';task.updated_at=now();await db.commit()
            questions,model=await generated_questions(payload,docs)
            await db.rollback();task=await db.scalar(select(AssistantTask).where(AssistantTask.id==uuid.UUID(task_id)).with_for_update())
            user=await db.get(User,task.user_id);s=await valid_session(db,user,task.session_id);await eligible(db,user,s.workspace);await policy(db,user,s,'/teacher/documents','POST');await owned_documents(db,user,payload.document_ids)
            draft=QuizDraft(owner_id=user.id,document_ids=[str(x) for x in payload.document_ids],questions=[q.model_dump(mode='json') for q in questions],configuration=payload.model_dump(mode='json'),model_version=model)
            db.add(draft);await db.flush();task.status='DRAFT';task.updated_at=now();task.result={'draft_id':str(draft.id),'questions':len(questions),'message':'Bản nháp cần giáo viên rà soát rồi gửi admin duyệt; chưa giao'};await db.commit()
            return task.result
    except Exception:
        async with AsyncSessionLocal() as db:
            t=await db.get(AssistantTask,uuid.UUID(task_id))
            if t:t.status='ERROR';t.error='Không tạo được nháp hợp lệ hoặc quyền/nguồn đã thay đổi';await db.commit()
        return {'status':'ERROR'}
    finally:await engine.dispose()

@celery_app.task(name='tasks.assistant_maintenance')
def maintenance():return asyncio.run(sweep())
async def sweep():
    from src.core.database import AsyncSessionLocal,engine
    from src.models.assistant import AssistantTask,AssistantSession
    from src.models.entities import AssignmentTarget,LearningAssignment
    from src.models.workflows import AssignmentQuiz
    from src.services.assistant import now
    from src.services.quiz_assignments import expire_attempt
    try:
        async with AsyncSessionLocal() as db:
            rows=(await db.execute(select(AssignmentTarget,AssignmentQuiz).join(AssignmentQuiz,AssignmentQuiz.assignment_id==AssignmentTarget.assignment_id).join(LearningAssignment,LearningAssignment.id==AssignmentTarget.assignment_id).where(AssignmentTarget.status!='COMPLETED',or_(AssignmentTarget.deadline_at<=now(),and_(AssignmentTarget.deadline_at.is_(None),LearningAssignment.due_date<=now()))).with_for_update(of=AssignmentTarget,skip_locked=True).limit(100))).all()
            n=0
            for target,quiz in rows:n+=int(await expire_attempt(db,target,quiz))
            tasks=(await db.scalars(select(AssistantTask).where(AssistantTask.status.in_(['QUEUED','PROCESSING']),AssistantTask.updated_at<now()-timedelta(minutes=5)))).all()
            for t in tasks:t.status='ERROR';t.error='Worker không hoàn thành trong thời hạn; kiểm tra rồi tạo yêu cầu mới'
            await db.execute(delete(AssistantSession).where(AssistantSession.created_at<now()-timedelta(days=30)))
            await db.commit();return {'expired_quizzes':n,'stale_tasks':len(tasks)}
    finally:await engine.dispose()
