from src.services.workspace_grants import feature_user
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
    review_note:str=Field(default='',max_length=4000)

@router.post('/documents/{document_id}/review')
async def review(document_id:UUID,payload:Publication,user:User=Depends(admin),db:AsyncSession=Depends(get_db)):
    from src.services.content_review import decide_document
    doc,reused=await decide_document(db,document_id,user,payload.status,payload.review_note)
    await db.commit();return document_view(doc)


class QuestionReview(BaseModel):
    model_config={'str_strip_whitespace':True}
    approved:bool
    review_note:str=Field(default='',max_length=4000)


@router.post('/questions/{question_id}/review')
async def review_question(question_id:UUID,payload:QuestionReview,user:User=Depends(admin),db:AsyncSession=Depends(get_db)):
    from src.services.content_review import decide_question
    question,reused=await decide_question(db,question_id,user,payload.approved,payload.review_note)
    await db.commit();return {'question_id':str(question_id),'review_status':question.review_status,'review_note':payload.review_note,'reused':reused}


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
    code:str=Field(min_length=4,max_length=20,pattern=r'^[A-Za-z0-9-]+$')

@router.post('/classrooms')
async def create_class(payload:ClassInput,user:User=Depends(feature_user('classrooms')),db:AsyncSession=Depends(get_db)):
    code = payload.code.upper().strip()
    teacher=await db.get(User,payload.teacher_id)
    if not teacher or teacher.role!='TEACHER':raise HTTPException(422,'Cần chọn tài khoản giáo viên')
    if (await db.execute(select(Classroom.id).where((Classroom.code==code)|(Classroom.class_code==code)))).first():raise HTTPException(409,'Mã lớp đã tồn tại')
    room=Classroom(name=payload.name,grade=payload.grade,school_year=payload.school_year,teacher_id=teacher.id,code=code,class_code=code,textbook=payload.textbook)
    db.add(room);await db.flush()
    from src.services.school import assign_teacher
    await assign_teacher(db,room,teacher.id,user)
    await db.commit();await db.refresh(room);return room

@router.post('/classrooms/{class_id}/students/{student_id}')
async def enroll(class_id:UUID,student_id:UUID,user:User=Depends(feature_user('classrooms')),db:AsyncSession=Depends(get_db)):
    room=(await db.execute(select(Classroom).where(Classroom.id==class_id).with_for_update())).scalar_one_or_none()
    student=await db.get(User,student_id)
    if not room or not student or student.role!='STUDENT':raise HTTPException(404,'Không tìm thấy lớp hoặc học sinh')
    row=(await db.execute(select(ClassroomStudent).where(ClassroomStudent.classroom_id==class_id,ClassroomStudent.student_id==student_id))).scalar_one_or_none()
    newly_enrolled=row is None or not row.is_active
    if row:row.is_active=True
    else:db.add(ClassroomStudent(classroom_id=class_id,student_id=student_id))
    if newly_enrolled:
        from uuid import uuid4
        from src.services.notifications import student_enrolled
        await student_enrolled(db,room,student_id,uuid4())
    await db.commit();return {'enrolled':True}


@router.get('/classrooms/teachers')
async def class_teachers(user=Depends(feature_user('classrooms')),db=Depends(get_db)):
    # Picker data only; no account permissions, email or administrative accounts.
    result=await db.execute(select(User.id,User.full_name,User.role,User.is_verified,User.is_active).where(User.role=='TEACHER',User.is_verified.is_(True),User.is_active.is_(True),User.status=='ACTIVE').order_by(User.full_name,User.id))
    return [dict(row) for row in result.mappings().all()]
