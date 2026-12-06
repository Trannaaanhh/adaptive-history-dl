from src.services.workspace_grants import feature_user, feature_room
from uuid import UUID
from datetime import datetime, timezone
import asyncio
from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession
from src.core.database import get_db
from src.core.security import require_role
from src.models.entities import User, Classroom, ClassroomStudent, Question, QuestionOption, LearningAssignment, AssignmentTarget, StudentTopicMastery, UserInteraction
from src.models.workflows import AssignmentQuiz, AssignmentAnswer, QuestionProvenance
from src.services.document_studio import Book, Level, export_docx, LEVEL_LABELS

router=APIRouter(tags=['Quiz assignments and analytics'])
teacher=require_role(['TEACHER','ADMIN']);student=require_role(['STUDENT'])

from src.services.school import owned_class

from src.services.quiz_assignments import assignable_question,snapshot_questions,create_assignment,start_attempt,expire_attempt,finish_attempt,validate_answers
class QuizAssignmentInput(BaseModel):
    model_config=ConfigDict(str_strip_whitespace=True)
    request_id:UUID|None=None
    classroom_id:UUID
    title:str=Field(min_length=1,max_length=200)
    question_ids:list[UUID]=Field(min_length=1,max_length=100)
    student_ids:list[UUID]|None=None
    duration_minutes:int|None=Field(default=None,ge=1,le=180)
    due_at:datetime|None=None

@router.post('/teacher/quiz-assignments')
async def assign(payload:QuizAssignmentInput,user:User=Depends(feature_user('assignments',('SUBJECT_TEACHER','ADMIN'))),db:AsyncSession=Depends(get_db)):
    return await create_assignment(db,user,payload)

async def assigned(db,user,id,lock=False):
    stmt=select(AssignmentTarget).where(AssignmentTarget.assignment_id==id,AssignmentTarget.student_id==user.id)
    if lock:stmt=stmt.with_for_update()
    target=(await db.execute(stmt)).scalar_one_or_none()
    quiz=await db.get(AssignmentQuiz,id)
    assignment=await db.get(LearningAssignment,id)
    member=await db.scalar(select(ClassroomStudent.id).where(ClassroomStudent.classroom_id==assignment.classroom_id,ClassroomStudent.student_id==user.id,ClassroomStudent.is_active.is_(True))) if assignment else None
    if not target or not quiz or not member:raise HTTPException(404,'Không tìm thấy đề được giao cho bạn')
    if target.status not in ('SUBMITTED','COMPLETED','GRADED'):
        ids=[UUID(q['id']) for q in quiz.questions]
        assignment=await db.get(LearningAssignment,id)
        count=await db.scalar(select(func.count()).select_from(Question).where(Question.id.in_(ids),available_question(assignment.teacher_id)))
        if count!=len(ids):raise HTTPException(409,'Bài tập có câu hỏi đã bị thu hồi; hãy liên hệ giáo viên để được giao lại')
    return target,quiz

@router.get('/student/quiz-assignments/{assignment_id}')
async def get_quiz(assignment_id:UUID,user:User=Depends(student),db:AsyncSession=Depends(get_db)):
    target,quiz=await assigned(db,user,assignment_id,True)
    if target.status in ('SUBMITTED','GRADED'):
        return {'status':'COMPLETED','score':target.score,'score_max':10,'answers':None,
            'duration_minutes':None,'started_at':target.started_at,'deadline_at':None,
            'server_time':datetime.now(timezone.utc),'question_count':0,'questions':[]}
    await expire_attempt(db,target,quiz);await db.commit()
    answer=await db.scalar(select(AssignmentAnswer).where(AssignmentAnswer.assignment_id==assignment_id,AssignmentAnswer.student_id==user.id)) if target.status=='COMPLETED' else None
    return {'status':target.status,'score':target.score,'answers':answer.answers if answer else target.saved_answers,
      'duration_minutes':quiz.duration_minutes,'started_at':target.started_at,'deadline_at':target.deadline_at,'server_time':datetime.now(timezone.utc),
      'question_count':len(quiz.questions),'questions':quiz.questions if target.status=='COMPLETED' else [] if quiz.duration_minutes and not target.started_at else [{k:q[k] for k in ('id','topic_id','content','options')} for q in quiz.questions]}

@router.post('/student/quiz-assignments/{assignment_id}/start')
async def start_quiz(assignment_id:UUID,user:User=Depends(student),db:AsyncSession=Depends(get_db)):
    target,quiz=await assigned(db,user,assignment_id,True)
    if target.status in ('SUBMITTED','GRADED'):
        raise HTTPException(409,'Bài đã nộp theo dữ liệu cũ; không thể làm lại')
    await start_attempt(db,target,quiz);await db.commit()
    return {'status':target.status,'started_at':target.started_at,'deadline_at':target.deadline_at,'server_time':datetime.now(timezone.utc)}

class Answers(BaseModel):
    answers:dict[str,int]

@router.put('/student/quiz-assignments/{assignment_id}/answers')
async def save_answers(assignment_id:UUID,payload:Answers,user:User=Depends(student),db:AsyncSession=Depends(get_db)):
    target,quiz=await assigned(db,user,assignment_id,True)
    if target.status in ('SUBMITTED','GRADED'):
        raise HTTPException(409,'Bài đã nộp theo dữ liệu cũ; không thể đổi đáp án')
    await expire_attempt(db,target,quiz)
    if target.status=='COMPLETED':
        await db.commit();raise HTTPException(409,'Bài đã chốt hoặc hết thời gian')
    if quiz.duration_minutes and not target.started_at:raise HTTPException(409,'Bắt đầu bài trước khi lưu đáp án')
    validate_answers(quiz.questions,payload.answers)
    first_progress=not target.saved_answers and bool(payload.answers)
    target.saved_answers=dict(payload.answers)
    if first_progress:
        from src.services.notifications import notify,class_teachers
        assignment=await db.get(LearningAssignment,assignment_id)
        await notify(db,await class_teachers(db,assignment.classroom_id),event_key=f'progress:{assignment_id}:{user.id}',
            kind='ASSIGNMENT_PROGRESS',title='Học sinh đang làm bài tập',body=assignment.title,
            entity_type='assignment',entity_id=assignment_id,workspace='SUBJECT_TEACHER')
    await db.commit()
    return {'saved':True,'server_time':datetime.now(timezone.utc)}

@router.post('/student/quiz-assignments/{assignment_id}/submit')
async def submit(assignment_id:UUID,payload:Answers,user:User=Depends(student),db:AsyncSession=Depends(get_db)):
    target,quiz=await assigned(db,user,assignment_id,True)
    if target.status in ('SUBMITTED','GRADED'):
        return {'score':target.score,'score_max':10,'reused':True}
    expired=await expire_attempt(db,target,quiz)
    previous=await db.scalar(select(AssignmentAnswer).where(AssignmentAnswer.assignment_id==assignment_id,AssignmentAnswer.student_id==user.id))
    if target.status=='COMPLETED':
        await db.commit()
        if previous and previous.answers!=payload.answers and not expired:raise HTTPException(409,'Bài đã nộp; không thay đổi đáp án')
        return {'score':target.score,'reused':True,'expired':expired}
    if quiz.duration_minutes and not target.started_at:raise HTTPException(409,'Bắt đầu bài trước khi nộp')
    validate_answers(quiz.questions,payload.answers,complete=True)
    await finish_attempt(db,target,quiz,payload.answers);await db.commit()
    return {'score':target.score,'reused':False}

class MatrixInput(BaseModel):
    model_config=ConfigDict(str_strip_whitespace=True)
    grade:int=Field(ge=6,le=12)
    textbook:Book
    matrix:dict[Level,int]
    title:str=Field(default='Đề kiểm tra',min_length=1,max_length=200)

@router.post('/teacher/exam-matrix/export')
async def matrix_export(payload:MatrixInput,user:User=Depends(feature_user('assignments',('SUBJECT_TEACHER','ADMIN'))),db:AsyncSession=Depends(get_db)):
    if any(n<0 for n in payload.matrix.values()) or not 1<=sum(payload.matrix.values())<=100:raise HTTPException(422,'Tổng số câu cần từ 1 đến 100')
    ids=[]
    for level,count in payload.matrix.items():
        rows=(await db.execute(select(Question.id).join(QuestionProvenance).where(QuestionProvenance.grade==payload.grade,QuestionProvenance.textbook==payload.textbook,
            QuestionProvenance.cognitive_level==level,assignable_question(user.id)).order_by(func.random()).limit(count))).scalars().all()
        if len(rows)!=count:raise HTTPException(422,f'Ngân hàng thiếu câu ở nhóm {LEVEL_LABELS[level]}: cần {count}, có {len(rows)}')
        ids.extend(rows)
    questions=await snapshot_questions(db,ids,user.id)
    return Response(await asyncio.to_thread(export_docx,questions,payload.title),media_type='application/vnd.openxmlformats-officedocument.wordprocessingml.document',headers={'Content-Disposition':'attachment; filename="de-ma-tran.docx"'})

class RemedialInput(BaseModel):
    classroom_id:UUID

@router.post('/teacher/remedial-assignments')
async def remedial(payload:RemedialInput,user:User=Depends(feature_user('assignments',('SUBJECT_TEACHER','ADMIN'))),db:AsyncSession=Depends(get_db)):
    await feature_room(db,user,payload.classroom_id)
    await db.execute(select(Classroom.id).where(Classroom.id==payload.classroom_id).with_for_update())
    members=select(ClassroomStudent.student_id).where(ClassroomStudent.classroom_id==payload.classroom_id,ClassroomStudent.is_active.is_(True))
    gaps=(await db.execute(select(StudentTopicMastery).where(StudentTopicMastery.student_id.in_(members),StudentTopicMastery.mastery_score<.6))).scalars().all()
    created=[];missing=[]
    for gap in gaps:
        title=f'Ôn tập củng cố {gap.topic_id}'
        existing=(await db.execute(select(AssignmentTarget.id).join(LearningAssignment).where(LearningAssignment.classroom_id==payload.classroom_id,LearningAssignment.title==title,
              AssignmentTarget.student_id==gap.student_id,AssignmentTarget.status=='PENDING'))).first()
        if existing:continue
        ids=(await db.execute(select(Question.id).where(Question.topic_id==gap.topic_id,assignable_question(user.id)).order_by(Question.irt_b).limit(3))).scalars().all()
        if not ids:missing.append(str(gap.topic_id));continue
        snapshots=await snapshot_questions(db,ids,user.id)
        a=LearningAssignment(teacher_id=user.id,classroom_id=payload.classroom_id,title=title,target_type='SELECTED',description=f'Ôn bài học topic_id={gap.topic_id}; củng cố nội dung dưới 60%.')
        db.add(a);await db.flush();db.add(AssignmentQuiz(assignment_id=a.id,questions=snapshots));db.add(AssignmentTarget(assignment_id=a.id,student_id=gap.student_id));created.append(str(a.id))
        from src.services.notifications import assignment_created
        await assignment_created(db,a,[gap.student_id])
    await db.commit();return {'assignment_ids':created,'topics_without_questions':sorted(set(missing))}

@router.get('/teacher/question-diagnostics')
async def diagnostics(classroom_id:UUID,user:User=Depends(feature_user('assignments',('SUBJECT_TEACHER','ADMIN'))),db:AsyncSession=Depends(get_db)):
    await feature_room(db,user,classroom_id)
    members=select(ClassroomStudent.student_id).where(ClassroomStudent.classroom_id==classroom_id,ClassroomStudent.is_active.is_(True))
    rows=(await db.execute(select(UserInteraction.question_id,UserInteraction.selected_option_id,func.count(),func.count().filter(UserInteraction.is_correct.is_(False))).where(UserInteraction.student_id.in_(members)).group_by(UserInteraction.question_id,UserInteraction.selected_option_id))).all()
    return [{'question_id':str(q),'option_id':str(o) if o else None,'attempts':n,'incorrect':wrong} for q,o,n,wrong in rows]
from src.services.publication import available_question
