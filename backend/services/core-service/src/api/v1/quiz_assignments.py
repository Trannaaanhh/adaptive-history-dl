from uuid import UUID
from datetime import datetime, timezone
import asyncio
from fastapi import APIRouter, Depends, HTTPException, Response
from pydantic import BaseModel, Field
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession
from src.core.database import get_db
from src.core.security import require_role
from src.models.entities import User, Classroom, ClassroomStudent, Question, QuestionOption, LearningAssignment, AssignmentTarget, StudentTopicMastery, UserInteraction
from src.models.workflows import AssignmentQuiz, AssignmentAnswer, QuestionProvenance
from src.services.document_studio import Book, Level, export_docx

router=APIRouter(tags=['Quiz assignments and analytics'])
teacher=require_role(['TEACHER','ADMIN']);student=require_role(['STUDENT'])

from src.services.school import owned_class

async def snapshot_questions(db,ids,owner_id=None):
    rows=(await db.execute(select(Question).options(selectinload(Question.options)).where(Question.id.in_(ids),available_question(owner_id)))).scalars().all()
    if len(rows)!=len(set(ids)):raise HTTPException(422,'Có câu hỏi không tồn tại hoặc đã ngừng sử dụng')
    by_id={q.id:q for q in rows};result=[]
    for id in ids:
        q=by_id[id];opts=sorted(q.options,key=lambda o:o.order_index)
        if len(opts)!=4 or sum(o.is_correct for o in opts)!=1:raise HTTPException(422,'Câu hỏi cần đúng bốn lựa chọn và một đáp án')
        provenance=await db.get(QuestionProvenance,q.id)
        result.append({'id':str(q.id),'topic_id':str(q.topic_id),'content':q.content,'options':[o.content for o in opts],
                       'correct_index':next(i for i,o in enumerate(opts) if o.is_correct),'explanation':q.explanation or '',
                       'cognitive_level':provenance.cognitive_level if provenance else {'EASY':'RECALL','MEDIUM':'UNDERSTAND','HARD':'APPLY'}.get(q.difficulty_level,'UNDERSTAND'),
                       'source_quote':provenance.source_quote if provenance else q.source_reference or ''})
    return result

class QuizAssignmentInput(BaseModel):
    classroom_id:UUID
    title:str=Field(min_length=1,max_length=200)
    question_ids:list[UUID]=Field(min_length=1,max_length=100)
    student_ids:list[UUID]|None=None

@router.post('/teacher/quiz-assignments')
async def assign(payload:QuizAssignmentInput,user:User=Depends(teacher),db:AsyncSession=Depends(get_db)):
    await owned_class(db,user,payload.classroom_id)
    members=set((await db.execute(select(ClassroomStudent.student_id).where(ClassroomStudent.classroom_id==payload.classroom_id,ClassroomStudent.is_active.is_(True)))).scalars())
    targets=set(payload.student_ids) if payload.student_ids is not None else members
    if not targets or not targets.issubset(members):raise HTTPException(422,'Chọn học sinh đang học trong lớp')
    if len(set(payload.question_ids))!=len(payload.question_ids):raise HTTPException(422,'Câu hỏi không được trùng')
    questions=await snapshot_questions(db,payload.question_ids,user.id)
    a=LearningAssignment(teacher_id=user.id,classroom_id=payload.classroom_id,title=payload.title,target_type='SELECTED' if payload.student_ids else 'ALL')
    db.add(a);await db.flush();db.add(AssignmentQuiz(assignment_id=a.id,questions=questions))
    for sid in targets:db.add(AssignmentTarget(assignment_id=a.id,student_id=sid))
    await db.commit();return {'assignment_id':str(a.id),'students':len(targets),'questions':len(questions)}

async def assigned(db,user,id,lock=False):
    stmt=select(AssignmentTarget).where(AssignmentTarget.assignment_id==id,AssignmentTarget.student_id==user.id)
    if lock:stmt=stmt.with_for_update()
    target=(await db.execute(stmt)).scalar_one_or_none()
    quiz=await db.get(AssignmentQuiz,id)
    if not target or not quiz:raise HTTPException(404,'Không tìm thấy đề được giao cho bạn')
    if target.status!='COMPLETED':
        ids=[UUID(q['id']) for q in quiz.questions]
        assignment=await db.get(LearningAssignment,id)
        count=await db.scalar(select(func.count()).select_from(Question).where(Question.id.in_(ids),available_question(assignment.teacher_id)))
        if count!=len(ids):raise HTTPException(409,'Bài tập có câu hỏi đã bị thu hồi; hãy liên hệ giáo viên để được giao lại')
    return target,quiz

@router.get('/student/quiz-assignments/{assignment_id}')
async def get_quiz(assignment_id:UUID,user:User=Depends(student),db:AsyncSession=Depends(get_db)):
    target,quiz=await assigned(db,user,assignment_id)
    answer=await db.scalar(select(AssignmentAnswer).where(AssignmentAnswer.assignment_id==assignment_id,AssignmentAnswer.student_id==user.id)) if target.status=='COMPLETED' else None
    return {'status':target.status,'score':target.score,'answers':answer.answers if answer else None,'questions':quiz.questions if target.status=='COMPLETED' else [
        {k:q[k] for k in ('id','topic_id','content','options')} for q in quiz.questions]}

class Answers(BaseModel):
    answers:dict[str,int]

@router.post('/student/quiz-assignments/{assignment_id}/submit')
async def submit(assignment_id:UUID,payload:Answers,user:User=Depends(student),db:AsyncSession=Depends(get_db)):
    target,quiz=await assigned(db,user,assignment_id,True)
    previous=(await db.execute(select(AssignmentAnswer).where(AssignmentAnswer.assignment_id==assignment_id,AssignmentAnswer.student_id==user.id))).scalar_one_or_none()
    if previous:
        if previous.answers!=payload.answers:raise HTTPException(409,'Bài đã nộp; không thay đổi đáp án')
        return {'score':target.score,'reused':True}
    if set(payload.answers)!={q['id'] for q in quiz.questions} or any(v not in range(4) for v in payload.answers.values()):raise HTTPException(422,'Trả lời đúng phạm vi câu hỏi được giao')
    target.score=100*sum(payload.answers[q['id']]==q['correct_index'] for q in quiz.questions)/len(quiz.questions)
    target.status='COMPLETED';target.submitted_at=datetime.now(timezone.utc)
    db.add(AssignmentAnswer(assignment_id=assignment_id,student_id=user.id,answers=payload.answers));await db.commit()
    return {'score':target.score,'reused':False}

class MatrixInput(BaseModel):
    grade:int=Field(ge=6,le=12)
    textbook:Book
    matrix:dict[Level,int]
    title:str=Field(default='Đề kiểm tra',max_length=200)

@router.post('/teacher/exam-matrix/export')
async def matrix_export(payload:MatrixInput,user:User=Depends(teacher),db:AsyncSession=Depends(get_db)):
    if any(n<0 for n in payload.matrix.values()) or not 1<=sum(payload.matrix.values())<=100:raise HTTPException(422,'Tổng số câu cần từ 1 đến 100')
    ids=[]
    for level,count in payload.matrix.items():
        rows=(await db.execute(select(Question.id).join(QuestionProvenance).where(QuestionProvenance.grade==payload.grade,QuestionProvenance.textbook==payload.textbook,
            QuestionProvenance.cognitive_level==level,available_question(user.id)).order_by(func.random()).limit(count))).scalars().all()
        if len(rows)!=count:raise HTTPException(422,f'Ngân hàng thiếu câu ở mức {level}: cần {count}, có {len(rows)}')
        ids.extend(rows)
    questions=await snapshot_questions(db,ids,user.id)
    return Response(await asyncio.to_thread(export_docx,questions,payload.title),media_type='application/vnd.openxmlformats-officedocument.wordprocessingml.document',headers={'Content-Disposition':'attachment; filename="de-ma-tran.docx"'})

class RemedialInput(BaseModel):
    classroom_id:UUID

@router.post('/teacher/remedial-assignments')
async def remedial(payload:RemedialInput,user:User=Depends(teacher),db:AsyncSession=Depends(get_db)):
    await owned_class(db,user,payload.classroom_id)
    await db.execute(select(Classroom.id).where(Classroom.id==payload.classroom_id).with_for_update())
    members=select(ClassroomStudent.student_id).where(ClassroomStudent.classroom_id==payload.classroom_id,ClassroomStudent.is_active.is_(True))
    gaps=(await db.execute(select(StudentTopicMastery).where(StudentTopicMastery.student_id.in_(members),StudentTopicMastery.mastery_score<.6))).scalars().all()
    created=[];missing=[]
    for gap in gaps:
        title=f'Ôn tập củng cố {gap.topic_id}'
        existing=(await db.execute(select(AssignmentTarget.id).join(LearningAssignment).where(LearningAssignment.classroom_id==payload.classroom_id,LearningAssignment.title==title,
              AssignmentTarget.student_id==gap.student_id,AssignmentTarget.status=='PENDING'))).first()
        if existing:continue
        ids=(await db.execute(select(Question.id).where(Question.topic_id==gap.topic_id,available_question(user.id)).order_by(Question.irt_b).limit(3))).scalars().all()
        if not ids:missing.append(str(gap.topic_id));continue
        snapshots=await snapshot_questions(db,ids,user.id)
        a=LearningAssignment(teacher_id=user.id,classroom_id=payload.classroom_id,title=title,target_type='SELECTED',description=f'Ôn bài học topic_id={gap.topic_id}; củng cố nội dung dưới 60%.')
        db.add(a);await db.flush();db.add(AssignmentQuiz(assignment_id=a.id,questions=snapshots));db.add(AssignmentTarget(assignment_id=a.id,student_id=gap.student_id));created.append(str(a.id))
    await db.commit();return {'assignment_ids':created,'topics_without_questions':sorted(set(missing))}

@router.get('/teacher/question-diagnostics')
async def diagnostics(classroom_id:UUID,user:User=Depends(teacher),db:AsyncSession=Depends(get_db)):
    await owned_class(db,user,classroom_id)
    members=select(ClassroomStudent.student_id).where(ClassroomStudent.classroom_id==classroom_id,ClassroomStudent.is_active.is_(True))
    rows=(await db.execute(select(UserInteraction.question_id,UserInteraction.selected_option_id,func.count(),func.count().filter(UserInteraction.is_correct.is_(False))).where(UserInteraction.student_id.in_(members)).group_by(UserInteraction.question_id,UserInteraction.selected_option_id))).all()
    return [{'question_id':str(q),'option_id':str(o) if o else None,'attempts':n,'incorrect':wrong} for q,o,n,wrong in rows]
from src.services.publication import available_question
