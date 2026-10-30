from src.services.document_studio import Book
from uuid import UUID
from typing import Literal
from urllib.parse import urlparse
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import select, func
from sqlalchemy.orm import selectinload
from sqlalchemy.ext.asyncio import AsyncSession
from src.core.database import get_db
from src.core.security import require_role
from src.models.entities import User, Classroom, ClassroomStudent, StudentTopicMastery, ContentSafetyRule
from src.models.workflows import TeachingDocument, QuestionProvenance, ContentReview
from src.models.question import Question
from src.services.publication import cancel_withdrawn_battles
from src.api.v1.document_studio import document_view

router=APIRouter(prefix='/admin',tags=['School workflows'])
admin=require_role(['ADMIN'])


@router.get('/content-status')
async def content_status(user:User=Depends(admin),db:AsyncSession=Depends(get_db)):
    questions=(await db.execute(select(Question.review_status,func.count()).group_by(Question.review_status))).all()
    documents=(await db.execute(select(TeachingDocument.status,func.count()).group_by(TeachingDocument.status))).all()
    legacy=await db.scalar(select(func.count()).select_from(Question).where(Question.created_by.is_(None)))
    return {'questions_by_status':dict(questions),'documents_by_status':dict(documents),
            'questions_without_author':legacy,'model_status':'EXPERIMENTAL',
            'note':'Bản ghi trong PostgreSQL chưa đồng nghĩa với học liệu đã được kiểm chứng.'}

@router.get('/documents')
async def documents(user:User=Depends(admin),db:AsyncSession=Depends(get_db)):
    return [document_view(d,True) for d in (await db.execute(select(TeachingDocument).order_by(TeachingDocument.created_at.desc()))).scalars()]

class Publication(BaseModel):
    model_config={'str_strip_whitespace':True}
    status:Literal['PUBLISHED','REJECTED']
    review_note:str=Field(min_length=10,max_length=4000)

@router.post('/documents/{document_id}/review')
async def review(document_id:UUID,payload:Publication,user:User=Depends(admin),db:AsyncSession=Depends(get_db)):
    doc=(await db.execute(select(TeachingDocument).where(TeachingDocument.id==document_id).with_for_update())).scalar_one_or_none()
    if not doc:raise HTTPException(404,'Không tìm thấy tài liệu')
    if doc.status not in ('PENDING','PUBLISHED'):raise HTTPException(409,'Tài liệu chưa được gửi duyệt')
    if payload.status == 'PUBLISHED' and (not doc.source_url or len((doc.usage_rights or '').strip())<5):
        raise HTTPException(422,'Cần URL nguồn và quyền sử dụng trước khi xuất bản')
    doc.status=payload.status;doc.review_note=payload.review_note
    linked=(await db.execute(select(Question).join(QuestionProvenance,QuestionProvenance.question_id==Question.id)
        .where(QuestionProvenance.document_id==doc.id).with_for_update())).scalars().all()
    for question in linked:
        if payload.status == 'PUBLISHED' and question.review_status == 'TEACHER_APPROVED':
            question.review_status='APPROVED';question.is_active=True
        elif payload.status == 'REJECTED':
            if question.review_status=='APPROVED':question.review_status='TEACHER_APPROVED'
            question.is_active=False
    if payload.status=='REJECTED':await cancel_withdrawn_battles(db,[q.id for q in linked])
    db.add(ContentReview(entity_type='DOCUMENT',entity_id=doc.id,reviewer_id=user.id,
                         decision=payload.status,note=payload.review_note))
    await db.commit();return document_view(doc)


class QuestionReview(BaseModel):
    model_config={'str_strip_whitespace':True}
    approved:bool
    review_note:str=Field(min_length=10,max_length=4000)


@router.post('/questions/{question_id}/review')
async def review_question(question_id:UUID,payload:QuestionReview,user:User=Depends(admin),db:AsyncSession=Depends(get_db)):
    question=(await db.execute(select(Question).options(selectinload(Question.options)).where(Question.id==question_id).with_for_update())).scalar_one_or_none()
    if question is None:raise HTTPException(404,'Không tìm thấy câu hỏi')
    provenance=await db.get(QuestionProvenance,question_id)
    if payload.approved:
        if len((question.explanation or '').strip())<10 or not question.source_reference or len(question.options)!=4 or sum(bool(o.is_correct) for o in question.options)!=1:
            raise HTTPException(422,'Cần lời giải và nguồn kiểm chứng được')
        if provenance and provenance.document_id:
            document=await db.get(TeachingDocument,provenance.document_id)
            if not document or document.status!='PUBLISHED' or not document.source_url or len((document.usage_rights or '').strip())<5:
                raise HTTPException(409,'Tài liệu nguồn chưa xuất bản')
        else:
            source=urlparse(question.source_reference)
            if source.scheme not in ('http','https') or not source.netloc:
                raise HTTPException(422,'Câu hỏi nhập tay cần URL nguồn có thể truy xuất')
    question.review_status='APPROVED' if payload.approved else 'REJECTED'
    question.is_active=payload.approved
    if not payload.approved:await cancel_withdrawn_battles(db,[question.id])
    db.add(ContentReview(entity_type='QUESTION',entity_id=question.id,reviewer_id=user.id,
                         decision=question.review_status,note=payload.review_note))
    await db.commit()
    return {'question_id':str(question_id),'review_status':question.review_status,'review_note':payload.review_note}


@router.get('/content-reviews')
async def content_reviews(user:User=Depends(admin),db:AsyncSession=Depends(get_db)):
    return (await db.execute(select(ContentReview).order_by(ContentReview.created_at.desc()).limit(200))).scalars().all()

@router.get('/class-comparison')
async def comparison(grade:int|None=Query(default=None,ge=6,le=12),user:User=Depends(admin),db:AsyncSession=Depends(get_db)):
    rooms=(await db.execute(select(Classroom).where(Classroom.grade==grade) if grade else select(Classroom))).scalars().all()
    result=[]
    for room in rooms:
        students=select(ClassroomStudent.student_id).where(ClassroomStudent.classroom_id==room.id,ClassroomStudent.is_active.is_(True))
        scores=(await db.execute(select(StudentTopicMastery).where(StudentTopicMastery.student_id.in_(students)))).scalars().all()
        count=(await db.execute(select(func.count()).select_from(students.subquery()))).scalar()
        result.append({'id':str(room.id),'name':room.name,'grade':room.grade,'students':count,'measured_students':len({s.student_id for s in scores}),
                       'measured_topic_scores':len(scores),'mean_mastery':sum(s.mastery_score for s in scores)/len(scores) if scores else None,
                       'below_60':sum(s.mastery_score<.6 for s in scores),'experimental':True})
    return result

class ClassInput(BaseModel):
    textbook: Book | None = None
    name:str=Field(min_length=1,max_length=100)
    grade:int=Field(ge=6,le=12)
    school_year:str=Field(min_length=4,max_length=20)
    teacher_id:UUID
    code:str=Field(min_length=4,max_length=10,pattern=r'^[A-Z0-9-]+$')

@router.post('/classrooms')
async def create_class(payload:ClassInput,user:User=Depends(admin),db:AsyncSession=Depends(get_db)):
    teacher=await db.get(User,payload.teacher_id)
    if not teacher or teacher.role!='TEACHER':raise HTTPException(422,'Cần chọn tài khoản giáo viên')
    if (await db.execute(select(Classroom.id).where(Classroom.code==payload.code))).first():raise HTTPException(409,'Mã lớp đã tồn tại')
    room=Classroom(name=payload.name,grade=payload.grade,school_year=payload.school_year,teacher_id=teacher.id,code=payload.code,class_code=payload.code,textbook=payload.textbook)
    db.add(room);await db.flush()
    from src.services.school import assign_teacher
    await assign_teacher(db,room,teacher.id,user)
    await db.commit();await db.refresh(room);return room

@router.post('/classrooms/{class_id}/students/{student_id}')
async def enroll(class_id:UUID,student_id:UUID,user:User=Depends(admin),db:AsyncSession=Depends(get_db)):
    room=(await db.execute(select(Classroom).where(Classroom.id==class_id).with_for_update())).scalar_one_or_none()
    student=await db.get(User,student_id)
    if not room or not student or student.role!='STUDENT':raise HTTPException(404,'Không tìm thấy lớp hoặc học sinh')
    row=(await db.execute(select(ClassroomStudent).where(ClassroomStudent.classroom_id==class_id,ClassroomStudent.student_id==student_id))).scalar_one_or_none()
    if row:row.is_active=True
    else:db.add(ClassroomStudent(classroom_id=class_id,student_id=student_id))
    await db.commit();return {'enrolled':True}
