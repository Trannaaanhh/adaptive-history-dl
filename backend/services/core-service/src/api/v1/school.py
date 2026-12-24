from src.services.workspace_grants import FeatureActor
from src.services.workspace_grants import feature_user
from src.services.workspace_grants import feature_user, feature_room, feature_class_query
from src.services.workspace_grants import picker_class_queries
from src.services.document_studio import Book
from datetime import datetime,timezone
from typing import Literal
from uuid import UUID, uuid4
from fastapi import APIRouter,Depends,HTTPException,Query,Header
from pydantic import BaseModel,Field,field_validator
from sqlalchemy import select,func,update
from src.core.database import get_db
from src.core.security import get_current_user,require_role
from src.models.user import User,Classroom,ClassroomStudent,UserRefreshToken
from src.models.school import TeacherRoleRequest,ClassJoinRequest,StaffAssignment
from src.models.assignment import LearningAssignment,AssignmentTarget
from src.models.workflows import AssignmentQuiz,AssignmentAnswer
from src.services.school import teaching_class_ids,owned_class,assign_teacher,audit

router=APIRouter(tags=['School onboarding'])
admin=require_role('ADMIN')
student=require_role('STUDENT')
staff=require_role(['TEACHER','ADMIN'])

class TeacherRequestInput(BaseModel):
    model_config={'str_strip_whitespace':True}
    school_name:str=Field(min_length=2,max_length=200)
    introduction:str=Field(default='',max_length=2000)

class Decision(BaseModel):
    model_config={'str_strip_whitespace':True}
    decision:Literal['APPROVED','REJECTED']
    note:str=Field(min_length=5,max_length=2000)

def request_view(row):
    return {k:getattr(row,k) for k in ('id','status','review_note','reviewed_at','created_at')}

@router.get('/auth/school-profile')
async def school_profile(user=Depends(get_current_user),db=Depends(get_db)):
    request=await db.scalar(select(TeacherRoleRequest).where(TeacherRoleRequest.user_id==user.id))
    return {'role':user.role,'full_name':user.full_name,'teacher_request':({**request_view(request),'school_name':request.school_name,'introduction':request.introduction} if request else None)}

@router.post('/auth/teacher-role-request')
async def request_teacher(payload:TeacherRequestInput,user=Depends(student),db=Depends(get_db)):
    if not user.is_verified:raise HTTPException(403,'Xác thực email trước khi gửi yêu cầu')
    await db.execute(select(User.id).where(User.id==user.id).with_for_update())
    row=await db.scalar(select(TeacherRoleRequest).where(TeacherRoleRequest.user_id==user.id).with_for_update())
    if row and row.status=='PENDING':return request_view(row)
    if row and row.status=='APPROVED':raise HTTPException(409,'Tài khoản đã được cấp quyền; hãy đăng nhập lại')
    if not payload.school_name.strip():raise HTTPException(422,'Khai báo trường công tác')
    if not row:row=TeacherRoleRequest(user_id=user.id);db.add(row)
    row.school_name=payload.school_name.strip();row.introduction=payload.introduction.strip();row.status='PENDING';row.review_note=None;row.reviewed_by=None;row.reviewed_at=None
    audit(db,user,'SCHOOL_REQUEST_TEACHER',user.id)
    from src.services.notifications import notify_admins
    await db.flush()
    await notify_admins(db,event_key=f'teacher-request:{row.id}:{uuid4()}',kind='ADMIN_REQUEST',
        title='Có yêu cầu cấp quyền giáo viên',body=user.full_name,entity_type='teacher_request',entity_id=row.id)
    await db.commit();await db.refresh(row);return request_view(row)

@router.get('/admin/teacher-role-requests')
async def teacher_requests(user=Depends(admin),db=Depends(get_db)):
    rows=(await db.execute(select(TeacherRoleRequest,User).join(User,User.id==TeacherRoleRequest.user_id).where(User.is_verified.is_(True)).order_by(TeacherRoleRequest.created_at.desc()))).all()
    return [{**request_view(r),'school_name':r.school_name,'introduction':r.introduction,'user_id':u.id,'full_name':u.full_name,'email':u.email} for r,u in rows]

@router.post('/admin/teacher-role-requests/{request_id}/review')
async def review_teacher(request_id:UUID,payload:Decision,user=Depends(admin),db=Depends(get_db)):
    row=await db.get(TeacherRoleRequest,request_id)
    if not row:raise HTTPException(404,'Không tìm thấy yêu cầu')
    target=await db.scalar(select(User).where(User.id==row.user_id).with_for_update())
    row=await db.scalar(select(TeacherRoleRequest).where(TeacherRoleRequest.id==request_id).with_for_update().execution_options(populate_existing=True))
    if row.status!='PENDING':
        if row.status==payload.decision:return {**request_view(row),'reused':True}
        raise HTTPException(409,'Yêu cầu đã được xử lý; hãy tải lại')
    if not target.is_verified or not target.is_active or target.role!='STUDENT':raise HTTPException(409,'Tài khoản chưa xác thực, ngừng hoạt động hoặc đã đổi vai trò')
    row.status=payload.decision;row.review_note=payload.note;row.reviewed_by=user.id;row.reviewed_at=datetime.now(timezone.utc)
    if payload.decision=='APPROVED':
        target.role='TEACHER';target.token_version+=1
        await db.execute(update(UserRefreshToken).where(UserRefreshToken.user_id==target.id).values(is_revoked=True))
    audit(db,user,'SCHOOL_TEACHER_'+payload.decision,row.id)
    await db.commit();return request_view(row)

async def rooms_view(db,rooms,include_code=True):
    result=[]
    for room in rooms:
        teacher=await db.get(User,room.teacher_id)
        count=await db.scalar(select(func.count()).select_from(ClassroomStudent).where(ClassroomStudent.classroom_id==room.id,ClassroomStudent.is_active.is_(True)))
        result.append({'id':room.id,'name':room.name,'grade':room.grade,'textbook':room.textbook,'school_year':room.school_year,'teacher_id':room.teacher_id,'teacher_name':teacher.full_name if teacher else '', 'code':room.class_code if include_code else None,'students':count})
    return result

@router.get('/school/classes')
async def classes(user=Depends(get_current_user),db=Depends(get_db),active:str|None=Header(None,alias='X-Active-Role')):
    scope=active or ('SUBJECT_TEACHER' if user.role=='TEACHER' else user.role)
    native,visible=await picker_class_queries(db,user,scope)
    statement=select(Classroom,Classroom.id.in_(native).label('native_access')).where(Classroom.id.in_(visible)).order_by(Classroom.school_year.desc(),Classroom.name)
    result=[]
    for room,native_access in (await db.execute(statement)).all():
        # A delegated metadata view does not expose the class invitation code.
        batch=await rooms_view(db,[room],include_code=bool(native_access))
        if scope=='SUBJECT_TEACHER':batch[0]['teaching_access']=bool(native_access)
        result.extend(batch)
    return result

@router.get('/student/class-preview')
async def preview(code:str=Query(min_length=4,max_length=20),user=Depends(student),db=Depends(get_db)):
    room=await db.scalar(select(Classroom).where(Classroom.class_code==code.strip().upper()))
    if not room:raise HTTPException(404,'Không tìm thấy mã lớp. Hãy kiểm tra với giáo viên')
    result=(await rooms_view(db,[room],False))[0]
    return {k:result[k] for k in ('id','name','grade','textbook','school_year','teacher_name')}

class JoinInput(BaseModel):
    code:str=Field(min_length=4,max_length=20)

@router.post('/student/class-join-requests')
async def request_join(payload:JoinInput,user=Depends(student),db=Depends(get_db)):
    if not user.is_verified:raise HTTPException(403,'Xác thực email trước khi xin vào lớp')
    await db.execute(select(User.id).where(User.id==user.id).with_for_update())
    room=await db.scalar(select(Classroom).where(Classroom.class_code==payload.code.strip().upper()))
    if not room:raise HTTPException(404,'Không tìm thấy mã lớp')
    member=await db.scalar(select(ClassroomStudent).where(ClassroomStudent.classroom_id==room.id,ClassroomStudent.student_id==user.id,ClassroomStudent.is_active.is_(True)))
    if member:raise HTTPException(409,'Bạn đã là thành viên của lớp')
    row=await db.scalar(select(ClassJoinRequest).where(ClassJoinRequest.classroom_id==room.id,ClassJoinRequest.student_id==user.id).with_for_update())
    if row and row.status=='PENDING':return request_view(row)
    if not row:row=ClassJoinRequest(student_id=user.id,classroom_id=room.id);db.add(row)
    row.status='PENDING';row.review_note=None;row.reviewed_by=None;row.reviewed_at=None
    audit(db,user,'SCHOOL_REQUEST_JOIN',room.id)
    from src.services.notifications import notify,class_teachers
    await db.flush()
    await notify(db,await class_teachers(db,room.id),event_key=f'join-request:{row.id}:{uuid4()}',
        kind='CLASS_JOIN_REQUESTED',title='Có yêu cầu tham gia lớp',body=f'{user.full_name} · {room.name}',
        entity_type='join_request',entity_id=row.id,workspace='SUBJECT_TEACHER')
    await db.commit();await db.refresh(row);return request_view(row)

@router.get('/school/class-join-requests')
async def joins(user=Depends(require_role(['STUDENT','TEACHER','ADMIN'])),db=Depends(get_db)):
    statement=select(ClassJoinRequest,Classroom,User).join(Classroom,Classroom.id==ClassJoinRequest.classroom_id).join(User,User.id==ClassJoinRequest.student_id)
    if isinstance(user,FeatureActor) and user.feature=='classrooms':pass
    elif user.role=='STUDENT':statement=statement.where(ClassJoinRequest.student_id==user.id)
    elif user.role=='TEACHER':statement=statement.where(Classroom.id.in_(teaching_class_ids(user.id)))
    elif user.role!='ADMIN':raise HTTPException(403,'Không có quyền')
    rows=(await db.execute(statement.order_by(ClassJoinRequest.created_at.desc()))).all()
    return [{**request_view(r),'classroom_id':c.id,'class_name':c.name,'student_id':u.id,'student_name':u.full_name,'email':u.email} for r,c,u in rows]

@router.post('/school/class-join-requests/{request_id}/review')
async def review_join(request_id:UUID,payload:Decision,user=Depends(staff),db=Depends(get_db)):
    row=await db.get(ClassJoinRequest,request_id)
    if not row:raise HTTPException(404,'Không tìm thấy yêu cầu')
    room=await db.scalar(select(Classroom).where(Classroom.id==row.classroom_id).with_for_update())
    if isinstance(user,FeatureActor) and user.feature=='classrooms':pass
    elif user.role=='TEACHER':await owned_class(db,user,room.id)
    row=await db.scalar(select(ClassJoinRequest).where(ClassJoinRequest.id==request_id).with_for_update().execution_options(populate_existing=True))
    if row.status!='PENDING':
        if row.status==payload.decision:return {**request_view(row),'reused':True}
        raise HTTPException(409,'Yêu cầu đã được xử lý')
    target=await db.get(User,row.student_id)
    if target.role!='STUDENT' or not target.is_active or not target.is_verified:raise HTTPException(409,'Học sinh không còn đủ điều kiện tham gia lớp')
    row.status=payload.decision;row.review_note=payload.note;row.reviewed_by=user.id;row.reviewed_at=datetime.now(timezone.utc)
    if payload.decision=='APPROVED':
        member=await db.scalar(select(ClassroomStudent).where(ClassroomStudent.classroom_id==room.id,ClassroomStudent.student_id==row.student_id))
        if member:member.is_active=True
        else:db.add(ClassroomStudent(classroom_id=room.id,student_id=row.student_id))
        from src.services.notifications import student_enrolled
        await student_enrolled(db,room,row.student_id,uuid4())
    audit(db,user,'SCHOOL_JOIN_'+payload.decision,row.id)
    if payload.decision=='REJECTED':
        from src.services.notifications import notify
        await notify(db,[row.student_id],event_key=f'join-rejected:{row.id}:{row.reviewed_at.isoformat()}',
            kind='CLASS_JOIN_REJECTED',title='Yêu cầu tham gia lớp bị từ chối',body=f'{room.name} · {payload.note}',
            entity_type='join_request',entity_id=row.id,workspace='STUDENT')
    await db.commit();return request_view(row)

class ClassSettings(BaseModel):
    teacher_id:UUID
    textbook:Book
    name:str|None=Field(default=None,min_length=1,max_length=100)
    code:str|None=Field(default=None,min_length=4,max_length=20,pattern=r'^[A-Za-z0-9-]+$')
    school_year:str|None=Field(default=None,min_length=4,max_length=20)
    grade:int|None=Field(default=None,ge=6,le=12)

    @field_validator('name','code','school_year',mode='before')
    @classmethod
    def trim_text(cls,value):
        return value.strip() if isinstance(value,str) else value

@router.put('/admin/classrooms/{classroom_id}/settings')
async def class_settings(classroom_id:UUID,payload:ClassSettings,user=Depends(feature_user('classrooms')),db=Depends(get_db)):
    room=await db.scalar(select(Classroom).where(Classroom.id==classroom_id).with_for_update())
    if not room:raise HTTPException(404,'Không tìm thấy lớp')
    code=payload.code.upper() if payload.code is not None else None
    if code is not None:
        duplicate=await db.scalar(select(Classroom.id).where(
            Classroom.id!=room.id,
            (func.upper(Classroom.code)==code)|(func.upper(Classroom.class_code)==code)))
        if duplicate:raise HTTPException(409,'Mã lớp đã tồn tại')
    from sqlalchemy.exc import IntegrityError
    try:
        if payload.name is not None:room.name=payload.name
        if code is not None:room.code=code;room.class_code=code
        if payload.grade is not None:room.grade=payload.grade
        if payload.school_year is not None:room.school_year=payload.school_year
        room.textbook=payload.textbook
        # Reuse assignment handling after the year changes so old-year access ends.
        await assign_teacher(db,room,payload.teacher_id,user)
        audit(db,user,'SCHOOL_UPDATE_CLASS',room.id)
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(409,'Không lưu được lớp do dữ liệu trùng hoặc vừa thay đổi. Hãy tải lại.') from None
    return (await rooms_view(db,[room]))[0]

@router.get('/teacher/quiz-assignments/{assignment_id}')
async def assignment_detail(assignment_id:UUID,user=Depends(feature_user('assignments',('SUBJECT_TEACHER','ADMIN'))),db=Depends(get_db)):
    assignment=await db.get(LearningAssignment,assignment_id)
    if not assignment:raise HTTPException(404,'Không tìm thấy bài tập')
    await feature_room(db,user,assignment.classroom_id)
    quiz=await db.get(AssignmentQuiz,assignment_id)
    if not quiz:raise HTTPException(404,'Bài này chưa có đề trực tuyến')
    rows=(await db.execute(select(AssignmentTarget,User,AssignmentAnswer).join(User,User.id==AssignmentTarget.student_id).outerjoin(AssignmentAnswer,(AssignmentAnswer.student_id==AssignmentTarget.student_id)&(AssignmentAnswer.assignment_id==assignment_id)).where(AssignmentTarget.assignment_id==assignment_id).order_by(User.full_name))).all()
    return {'id':assignment.id,'title':assignment.title,'classroom_id':assignment.classroom_id,'question_count':len(quiz.questions),'recipients':len(rows),'submitted':sum(t.status in ('SUBMITTED','COMPLETED','GRADED') for t,u,a in rows),
        'questions':quiz.questions,'students':[{'id':u.id,'name':u.full_name,
            'status':'COMPLETED' if t.status in ('SUBMITTED','COMPLETED','GRADED') else t.status,
            'score':t.score,'score_max':10 if t.status in ('SUBMITTED','GRADED') else 100,
            'submitted_at':t.submitted_at,'answers':a.answers if a else None} for t,u,a in rows]}


@router.get('/admin/classrooms/join-requests')
async def school_join_requests(user=Depends(feature_user('classrooms')),db=Depends(get_db)):
    return await joins(user,db)

@router.post('/admin/classrooms/join-requests/{request_id}/review')
async def school_join_decision(request_id:UUID,payload:Decision,user=Depends(feature_user('classrooms')),db=Depends(get_db)):
    return await review_join(request_id,payload,user,db)
