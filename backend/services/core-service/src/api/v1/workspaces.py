from src.services.workspace_grants import feature_user
from src.services.workspace_grants import feature_user, feature_room, feature_class_query
"""Phase two: scoped staff duties, family consent, notices and peer reviews."""
from datetime import datetime, timezone, timedelta
from typing import Literal
from uuid import UUID
import hashlib
import json
import secrets
import re
from fastapi import APIRouter, Depends, HTTPException, Header, Query
from pydantic import BaseModel, Field, ConfigDict
from sqlalchemy import select, func, or_, text
from src.core.database import get_db
from src.core.security import get_current_user, require_role, get_password_hash, verify_password
from src.models.user import User, Classroom, ClassroomStudent
from src.models.school import StaffAssignment, ParentLink, ParentLinkPin, LinkAttempt, SchoolNotice, PeerReview
from src.models.workflows import QuizDraft, TeachingDocument
from src.models.assessment import StudentTopicMastery, CATSession
from src.models.knowledge import HistoricalTopic
from src.models.assignment import LearningAssignment, AssignmentTarget
from src.services.workspaces import roles_for, validate_workspace, workspace, scoped_room, scoped_classes
from src.services.school import audit, assign_teacher
from src.services.document_studio import DraftQuestion, validate_sources

router=APIRouter(tags=['School workspaces'])
admin=require_role('ADMIN')
homeroom=workspace('HOMEROOM_TEACHER')
department=workspace('HEAD_OF_DEPARTMENT')
parent=feature_user('family')
subject=workspace('SUBJECT_TEACHER')
def now():return datetime.now(timezone.utc)
class Input(BaseModel):
    model_config=ConfigDict(str_strip_whitespace=True,extra='forbid')

@router.get('/auth/my-roles')
async def my_roles(user=Depends(get_current_user),db=Depends(get_db)):
    from src.services.feature_access import config,FEATURES,feature_enabled,feature_allowed
    from src.services.workspace_grants import grants_for,valid_scopes,DELEGATED_FEATURES
    policy=await config(db);roles=await roles_for(db,user)
    grants=await grants_for(db,user.id)
    # Validate academic year in one query, not once per matrix cell.
    class_ids={UUID(s['classroom_id']) for g in grants for s in g['scopes'] if s.get('kind')=='CLASS'}
    years=dict((await db.execute(select(Classroom.id,Classroom.school_year).where(Classroom.id.in_(class_ids)))).all()) if class_ids else {}
    result=[]
    for role in roles:
        scopes={g['feature']:[s for s in valid_scopes(g['scopes'],g['feature']) if s['kind']!='CLASS' or years.get(UUID(s['classroom_id']))==s['academic_year']]
                for g in grants if g['workspace']==role['code'] and g['feature'] in DELEGATED_FEATURES and feature_allowed(role['code'],g['feature'])}
        flags={key:feature_enabled(policy['rules'],role['code'],key) for key in FEATURES}
        result.append({**role,'feature_policy':flags,'scopes':scopes,
            'features':{**{key:bool(flags[key] and (role['code'] in FEATURES[key][1] or scopes.get(key))) for key in FEATURES},
                'assignments_manage':bool(flags.get('assignments') and (role['code'] in ('SUBJECT_TEACHER','ADMIN') or scopes.get('assignments')))}})
    return {'available_roles':result,'policy_version':policy['version'],'experimental_model':True}

class Switch(Input):
    role:str
@router.post('/auth/switch-role')
async def switch(payload:Switch,user=Depends(get_current_user),db=Depends(get_db)):
    await validate_workspace(db,user,payload.role)
    return {'active_role':payload.role,'available_roles':await roles_for(db,user)}

class Duty(Input):
    user_id:UUID
    classroom_id:UUID
    role_scope:Literal['SUBJECT_TEACHER','HOMEROOM_TEACHER','HEAD_OF_DEPARTMENT']
    academic_year:str=Field(min_length=4,max_length=20)

@router.get('/admin/staff-assignments')
async def duties(user=Depends(feature_user('classrooms')),db=Depends(get_db)):
    rows=(await db.execute(select(StaffAssignment,User.full_name,Classroom.name).join(User,User.id==StaffAssignment.user_id).join(Classroom,Classroom.id==StaffAssignment.classroom_id).order_by(StaffAssignment.created_at.desc()))).all()
    return [{**{k:getattr(a,k) for k in ('id','user_id','classroom_id','role_scope','academic_year','is_active')},'full_name':name,'classroom_name':room} for a,name,room in rows]

@router.post('/admin/staff-assignments')
async def assign(payload:Duty,user=Depends(feature_user('classrooms')),db=Depends(get_db)):
    room=await db.scalar(select(Classroom).where(Classroom.id==payload.classroom_id).with_for_update())
    target=await db.get(User,payload.user_id)
    if not room or not target:raise HTTPException(404,'Không tìm thấy giáo viên hoặc lớp')
    if target.role!='TEACHER' or not target.is_verified or not target.is_active or target.status=='LOCKED':raise HTTPException(422,'Chọn giáo viên đã xác thực đang hoạt động')
    if payload.academic_year!=room.school_year:raise HTTPException(422,'Năm học phải trùng với năm học của lớp')
    if payload.role_scope=='SUBJECT_TEACHER':await assign_teacher(db,room,target.id,user)
    else:
        old=(await db.execute(select(StaffAssignment).where(StaffAssignment.classroom_id==room.id,StaffAssignment.academic_year==room.school_year,StaffAssignment.role_scope==payload.role_scope,StaffAssignment.is_active.is_(True)).with_for_update())).scalars().all()
        if not any(a.user_id==target.id for a in old):
            for a in old:a.is_active=False
            await db.flush()
            item=StaffAssignment(user_id=target.id,classroom_id=room.id,academic_year=room.school_year,role_scope=payload.role_scope)
            db.add(item)
            from src.services.notifications import staff_assigned
            await staff_assigned(db,item,room)
    audit(db,user,'SCHOOL_ASSIGN_'+payload.role_scope,room.id);await db.commit()
    return {'status':'ASSIGNED'}

@router.delete('/admin/staff-assignments/{assignment_id}')
async def revoke_duty(assignment_id:UUID,user=Depends(feature_user('classrooms')),db=Depends(get_db)):
    item=await db.get(StaffAssignment,assignment_id)
    if not item:raise HTTPException(404,'Không tìm thấy phân công')
    # Serialize with assignments for this room.
    await db.scalar(select(Classroom).where(Classroom.id==item.classroom_id).with_for_update())
    if item.role_scope=='SUBJECT_TEACHER':raise HTTPException(409,'Đổi giáo viên bộ môn bằng thao tác phân công thay thế')
    changed=item.is_active
    item.is_active=False;audit(db,user,'SCHOOL_REVOKE_DUTY',item.id)
    if changed:
        from src.services.notifications import notify_admins
        from uuid import uuid4
        await notify_admins(db,event_key=f'staff-revoked:{item.id}:{uuid4()}',kind='STAFF_CHANGED',
            title='Đã thu hồi nhiệm vụ giáo viên',body=item.role_scope,entity_type='admin_staff',entity_id=item.id)
    await db.commit()
    return {'status':'REVOKED'}

async def member(db,student_id,classroom_id):
    student=await db.get(User,student_id)
    enrolled=await db.scalar(select(ClassroomStudent.id).where(ClassroomStudent.student_id==student_id,ClassroomStudent.classroom_id==classroom_id,ClassroomStudent.is_active.is_(True)))
    if not enrolled or not student or student.role!='STUDENT' or not student.is_active:raise HTTPException(404,'Học sinh không còn trong lớp')
    return student

async def learning_report(db,student_id,classroom_id):
    student=await member(db,student_id,classroom_id)
    rows=(await db.execute(select(HistoricalTopic,StudentTopicMastery).outerjoin(StudentTopicMastery,(StudentTopicMastery.topic_id==HistoricalTopic.id)&(StudentTopicMastery.student_id==student_id)).order_by(HistoricalTopic.code))).all()
    topics=[{'id':t.id,'code':t.code,'title':t.title,'score':m.mastery_score if m else None,'assessed_at':m.last_assessment_at if m else None} for t,m in rows]
    assignments=(await db.execute(select(LearningAssignment,AssignmentTarget).join(AssignmentTarget,AssignmentTarget.assignment_id==LearningAssignment.id).where(AssignmentTarget.student_id==student_id,LearningAssignment.classroom_id==classroom_id).order_by(LearningAssignment.created_at.desc()))).all()
    sessions=(await db.execute(select(CATSession).where(CATSession.student_id==student_id,CATSession.status=='COMPLETED').order_by(CATSession.completed_at.desc()).limit(10))).scalars().all()
    return {'student_id':student.id,'full_name':student.full_name,'topics':topics,'experimental_model':True,
        'assignments':[{'id':a.id,'title':a.title,'status':t.status,'score':t.score,'submitted_at':t.submitted_at,'due_date':a.due_date} for a,t in assignments],
        'recent_tests':[{'completed_at':s.completed_at,'questions':s.total_questions_answered} for s in sessions],
        'gaps':[t for t in topics if t['score'] is not None and t['score']<.6],
        'unavailable':['Chuyên cần','Điểm môn khác','Radar bốn mức nhận thức']}

@router.get('/homeroom/classes')
async def hr_classes(user=Depends(feature_user('homeroom')),db=Depends(get_db)):
    return (await db.execute(select(Classroom).where(Classroom.id.in_(feature_class_query(user))).order_by(Classroom.code))).scalars().all()

@router.get('/homeroom/class-roster')
async def roster(classroom_id:UUID,user=Depends(feature_user('homeroom')),db=Depends(get_db)):
    await feature_room(db,user,classroom_id)
    students=(await db.execute(select(User).join(ClassroomStudent,ClassroomStudent.student_id==User.id).where(ClassroomStudent.classroom_id==classroom_id,ClassroomStudent.is_active.is_(True)).order_by(User.full_name))).scalars().all()
    result=[]
    for student in students:
        data=await learning_report(db,student.id,classroom_id)
        links=(await db.execute(select(ParentLink,User.full_name).join(User,User.id==ParentLink.parent_id).where(ParentLink.student_id==student.id,ParentLink.classroom_id==classroom_id))).all()
        data['parent_links']=[{'id':l.id,'parent_name':name,'relationship':l.relationship,'status':l.status} for l,name in links]
        result.append(data)
    return result

class PinInput(Input):
    student_id:UUID
    classroom_id:UUID
@router.post('/homeroom/generate-student-pin')
async def make_pin(payload:PinInput,user=Depends(feature_user('homeroom')),db=Depends(get_db)):
    await feature_room(db,user,payload.classroom_id,lock=True)
    await member(db,payload.student_id,payload.classroom_id)
    # Lock student to serialize issuance even when no PIN row exists.
    await db.scalar(select(User).where(User.id==payload.student_id).with_for_update())
    row=await db.get(ParentLinkPin,payload.student_id)
    if row is None:row=ParentLinkPin(student_id=payload.student_id);db.add(row)
    pin=secrets.token_urlsafe(12)
    row.code='HS-'+str(payload.student_id).replace('-','')[:16].upper()
    row.pin_hash=get_password_hash(pin);row.expires_at=now()+timedelta(hours=24);row.used_at=None
    audit(db,user,'SCHOOL_ISSUE_FAMILY_PIN',payload.student_id);await db.commit()
    return {'student_code':row.code,'classroom_id':payload.classroom_id,'link_pin':pin,'invitation':f'{row.code}.{payload.classroom_id}.{pin}','expires_at':row.expires_at,'note':'Chỉ hiển thị một lần. Gửi riêng cho phụ huynh; không đăng vào nhóm lớp.'}

class LinkInput(Input):
    student_code:str=Field(min_length=3,max_length=40)
    link_pin:str=Field(min_length=6,max_length=72)
    relationship:Literal['FATHER','MOTHER','GUARDIAN']
    classroom_id:UUID
@router.post('/parent/link-student')
async def request_link(payload:LinkInput,user=Depends(parent),db=Depends(get_db)):
    await db.scalar(select(User).where(User.id==user.id).with_for_update())
    attempts=await db.get(LinkAttempt,user.id)
    if attempts is None:attempts=LinkAttempt(user_id=user.id,failures=0,window_at=now());db.add(attempts)
    if now()-attempts.window_at>timedelta(minutes=15):attempts.window_at=now();attempts.failures=0
    if attempts.failures>=5:raise HTTPException(429,'Đã thử quá nhiều lần. Thử lại sau 15 phút.')
    pin=await db.scalar(select(ParentLinkPin).where(ParentLinkPin.code==payload.student_code.upper()).with_for_update())
    valid=pin and pin.student_id!=user.id and pin.expires_at>now() and pin.used_at is None and verify_password(payload.link_pin,pin.pin_hash)
    if valid:
        valid=bool(await db.scalar(select(ClassroomStudent.id).where(ClassroomStudent.student_id==pin.student_id,ClassroomStudent.classroom_id==payload.classroom_id,ClassroomStudent.is_active.is_(True))))
        valid=valid and bool(await db.scalar(select(StaffAssignment.id).join(Classroom,Classroom.id==StaffAssignment.classroom_id).where(StaffAssignment.classroom_id==payload.classroom_id,StaffAssignment.role_scope=='HOMEROOM_TEACHER',StaffAssignment.is_active.is_(True),StaffAssignment.academic_year==Classroom.school_year)))
    if not valid:
        attempts.failures+=1;await db.commit();raise HTTPException(400,'Mã liên kết không hợp lệ, đã dùng hoặc hết hạn. Liên hệ GVCN.')
    row=await db.scalar(select(ParentLink).where(ParentLink.parent_id==user.id,ParentLink.student_id==pin.student_id).with_for_update())
    if row and row.status=='APPROVED':raise HTTPException(409,'Đã liên kết học sinh này')
    if row is None:row=ParentLink(parent_id=user.id,student_id=pin.student_id);db.add(row)
    row.classroom_id=payload.classroom_id;row.relationship=payload.relationship;row.status='PENDING';row.review_note=None;row.reviewed_by=None
    pin.used_at=now();attempts.failures=0
    from src.services.notification_events import family_link_requested
    await family_link_requested(db,row)
    audit(db,user,'SCHOOL_REQUEST_FAMILY_LINK',pin.student_id);await db.commit()
    return {'status':'PENDING','message':'Đã gửi yêu cầu. Giáo viên được cấp quyền cần xác minh trước khi bạn xem báo cáo.'}

@router.get('/parent/children')
async def children(user=Depends(parent),db=Depends(get_db)):
    rows=(await db.execute(select(ParentLink,User.full_name,Classroom.name).join(User,User.id==ParentLink.student_id).join(Classroom,Classroom.id==ParentLink.classroom_id).where(ParentLink.parent_id==user.id).order_by(ParentLink.created_at.desc()))).all()
    return [{'id':l.id,'student_id':l.student_id,'classroom_id':l.classroom_id,'classroom_name':room,'full_name':name,'status':l.status,'review_note':l.review_note} for l,name,room in rows]

class Decision(Input):
    decision:Literal['APPROVED','REJECTED','REVOKED']
    note:str=Field(min_length=5,max_length=2000)
async def decide_parent_link(db,user,link_id,payload,scope):
    from src.services.workspaces import parent_review_room
    row=await db.scalar(select(ParentLink).where(ParentLink.id==link_id).with_for_update())
    if not row:raise HTTPException(404,'Không tìm thấy yêu cầu')
    await parent_review_room(db,user,scope,row.classroom_id)
    await member(db,row.student_id,row.classroom_id)
    if payload.decision=='REVOKED' and row.status!='APPROVED':raise HTTPException(409,'Chỉ thu hồi liên kết đã duyệt')
    if payload.decision!='REVOKED' and row.status!='PENDING':raise HTTPException(409,'Yêu cầu đã được xử lý')
    row.status=payload.decision;row.review_note=payload.note;row.reviewed_by=user.id
    from src.services.notification_events import family_link_decided
    await family_link_decided(db,row)
    # Explicitly trace self-review, as authorized for a teacher who is also a parent.
    action='SCHOOL_FAMILY_LINK_'+payload.decision+('_SELF_REVIEW' if row.parent_id==user.id else '')
    audit(db,user,action,row.id);await db.commit();return {'status':row.status}

@router.get('/school/parent-link-reviews')
async def parent_link_reviews(classroom_id:UUID|None=None,status:Literal['ALL','PENDING','APPROVED','REJECTED','REVOKED']='PENDING',
        q:str=Query(default='',max_length=200),page:int=Query(default=1,ge=1,le=100000),page_size:int=Query(default=20,ge=1,le=100),
        user=Depends(get_current_user),db=Depends(get_db),active:str|None=Header(None,alias='X-Active-Role')):
    from sqlalchemy.orm import aliased
    from src.services.workspaces import parent_review_scope,parent_review_room
    scope=await parent_review_scope(db,user,active)
    if classroom_id:await parent_review_room(db,user,scope,classroom_id)
    rooms_stmt=select(Classroom).order_by(Classroom.name,Classroom.id)
    from src.services.workspace_grants import parent_review_classes
    rooms_stmt=rooms_stmt.where(Classroom.id.in_(await parent_review_classes(db,user,scope)))
    rooms=(await db.scalars(rooms_stmt)).all()
    guardian=aliased(User);student=aliased(User)
    filters=[ParentLink.classroom_id.in_([r.id for r in rooms]),ParentLink.student_id.in_(select(ClassroomStudent.student_id).where(ClassroomStudent.classroom_id==ParentLink.classroom_id,ClassroomStudent.is_active.is_(True)).correlate(ParentLink))]
    if classroom_id:filters.append(ParentLink.classroom_id==classroom_id)
    if status!='ALL':filters.append(ParentLink.status==status)
    if q.strip():filters.append(or_(guardian.full_name.ilike('%'+q.strip()+'%'),student.full_name.ilike('%'+q.strip()+'%')))
    query=select(ParentLink,guardian.full_name.label('parent_name'),student.full_name.label('student_name'),Classroom.name.label('classroom_name')).join(guardian,guardian.id==ParentLink.parent_id).join(student,student.id==ParentLink.student_id).join(Classroom,Classroom.id==ParentLink.classroom_id).where(*filters)
    total=await db.scalar(select(func.count()).select_from(query.subquery()))
    rows=(await db.execute(query.order_by(ParentLink.created_at.desc(),ParentLink.id).limit(page_size).offset((page-1)*page_size))).all()
    return {'workspace':scope,'classes':[{'id':r.id,'name':r.name} for r in rooms],'total':total,'page':page,'page_size':page_size,
        'items':[{'id':l.id,'student_id':l.student_id,'classroom_id':l.classroom_id,'parent_name':pn,'student_name':sn,'classroom_name':cn,'relationship':l.relationship,'status':l.status,'review_note':l.review_note,'created_at':l.created_at,'self_review':l.parent_id==user.id} for l,pn,sn,cn in rows]}

@router.post('/school/parent-link-reviews/{link_id}/review')
@router.post('/homeroom/parent-links/{link_id}/review')
async def review_link(link_id:UUID,payload:Decision,user=Depends(get_current_user),db=Depends(get_db),active:str|None=Header(None,alias='X-Active-Role')):
    from src.services.workspaces import parent_review_scope
    scope=await parent_review_scope(db,user,active)
    return await decide_parent_link(db,user,link_id,payload,scope)

@router.get('/admin/parent-links')
async def admin_links(user=Depends(admin),db=Depends(get_db)):
    from sqlalchemy.orm import aliased
    guardian=aliased(User);student=aliased(User)
    rows=(await db.execute(select(ParentLink,guardian.full_name,student.full_name,Classroom.name).join(guardian,guardian.id==ParentLink.parent_id).join(student,student.id==ParentLink.student_id).join(Classroom,Classroom.id==ParentLink.classroom_id).order_by(ParentLink.created_at.desc()))).all()
    return [{'id':l.id,'parent_name':p,'student_name':s,'classroom_name':c,'relationship':l.relationship,'status':l.status,'review_note':l.review_note} for l,p,s,c in rows]

@router.post('/admin/parent-links/{link_id}/review')
async def admin_review_link(link_id:UUID,payload:Decision,user=Depends(admin),db=Depends(get_db)):
    return await review_link(link_id,payload,user,db,'ADMIN')

async def child_link(db,user,student_id):
    row=await db.scalar(select(ParentLink).where(ParentLink.parent_id==user.id,ParentLink.student_id==student_id,ParentLink.status=='APPROVED'))
    if row is None:raise HTTPException(404,'Chưa có liên kết được xác minh với học sinh này')
    await member(db,student_id,row.classroom_id)
    return row

async def contact_teacher(user=Depends(get_current_user)):
    if user.role != 'TEACHER':
        raise HTTPException(403, 'Chỉ giáo viên được cập nhật số liên hệ của mình')
    return user


class TeacherContactInput(Input):
    contact_phone: str = Field(default='', max_length=30)

@router.get('/teacher/contact')
async def teacher_contact(user=Depends(contact_teacher), db=Depends(get_db)):
    phone = await db.scalar(text("SELECT NULLIF(data->>'contact_phone', '') FROM user_profiles WHERE user_id=:id"), {'id': user.id})
    return {'contact_phone': phone}

@router.put('/teacher/contact')
async def update_teacher_contact(payload:TeacherContactInput, user=Depends(contact_teacher), db=Depends(get_db)):
    phone = re.sub(r'[\s.\-]', '', payload.contact_phone)
    if phone and not re.fullmatch(r'\+?[0-9]{9,15}', phone):
        raise HTTPException(422, 'Số điện thoại liên hệ phải gồm 9–15 chữ số, có thể bắt đầu bằng dấu +')
    await db.execute(text("""
        INSERT INTO user_profiles(user_id, data) VALUES (:id, jsonb_build_object('contact_phone', CAST(:phone AS text)))
        ON CONFLICT(user_id) DO UPDATE SET
          data=user_profiles.data || jsonb_build_object('contact_phone', CAST(:phone AS text)), updated_at=now()
    """), {'id': user.id, 'phone': phone})
    await db.commit()
    return {'contact_phone': phone or None}

@router.get('/parent/child/{student_id}/teachers')
async def child_teachers(student_id:UUID, user=Depends(parent), db=Depends(get_db)):
    link = await child_link(db, user, student_id)
    room = await db.get(Classroom, link.classroom_id)
    if room is None:
        raise HTTPException(404, 'Không tìm thấy lớp học')
    rows = (await db.execute(
        select(StaffAssignment, User)
        .join(User, User.id == StaffAssignment.user_id)
        .where(
            StaffAssignment.classroom_id == room.id,
            StaffAssignment.academic_year == room.school_year,
            StaffAssignment.is_active.is_(True),
            StaffAssignment.role_scope.in_(['HOMEROOM_TEACHER', 'SUBJECT_TEACHER']),
            StaffAssignment.subject_code == 'HISTORY',
            User.role == 'TEACHER', User.is_active.is_(True),
        )
        .order_by(StaffAssignment.created_at.desc())
    )).all()
    teachers = {'HOMEROOM_TEACHER': None, 'SUBJECT_TEACHER': None}
    for assignment, teacher in rows:
        if teachers[assignment.role_scope] is not None:
            continue
        phone = await db.scalar(text("SELECT NULLIF(data->>'contact_phone', '') FROM user_profiles WHERE user_id=:id"), {'id': teacher.id})
        teachers[assignment.role_scope] = {'id': teacher.id, 'full_name': teacher.full_name, 'contact_phone': phone}
    return {
        'classroom': {'id': room.id, 'name': room.name, 'school_year': room.school_year},
        'homeroom_teacher': teachers['HOMEROOM_TEACHER'],
        'history_teacher': teachers['SUBJECT_TEACHER'],
    }

@router.get('/parent/child/{student_id}/mastery-report')
async def child_report(student_id:UUID,user=Depends(parent),db=Depends(get_db)):
    link=await child_link(db,user,student_id)
    return await learning_report(db,student_id,link.classroom_id)

class NoticeSelection(Input):
    classroom_id:UUID
    student_id:UUID|None=None  # Legacy clients may still send one/all.
    student_ids:list[UUID]|None=Field(default=None,min_length=1,max_length=500)

class NoticeInput(NoticeSelection):
    title:str=Field(min_length=3,max_length=200)
    body:str=Field(min_length=5,max_length=5000)
    email_requested:bool=False
    request_id:UUID|None=None

async def selected_notice_students(db,user,payload,active=None):
    from src.services.workspace_grants import notice_room
    scope=active or ('SUBJECT_TEACHER' if user.role=='TEACHER' else user.role)
    await notice_room(db,user,scope,payload.classroom_id)
    if payload.student_ids is not None and payload.student_id is not None:
        raise HTTPException(422,'Chỉ dùng một cách chọn người nhận')
    students=(await db.scalars(select(ClassroomStudent.student_id).where(
        ClassroomStudent.classroom_id==payload.classroom_id,ClassroomStudent.is_active.is_(True)))).all()
    selected=set(payload.student_ids) if payload.student_ids is not None else ({payload.student_id} if payload.student_id else set(students))
    if not selected:raise HTTPException(422,'Chọn ít nhất một học sinh đang thuộc lớp')
    if not selected.issubset(set(students)):raise HTTPException(422,'Có học sinh không còn thuộc lớp đang chọn')
    return sorted(selected,key=str)

@router.get('/homeroom/notices/recipients')
async def notice_recipients(user=Depends(get_current_user),db=Depends(get_db),active:str|None=Header(None,alias='X-Active-Role')):
    from src.services.workspace_grants import notice_classes
    scope=active or ('SUBJECT_TEACHER' if user.role=='TEACHER' else user.role)
    rooms=(await db.scalars(select(Classroom).where(Classroom.id.in_(await notice_classes(db,user,scope))).order_by(Classroom.code))).all()
    members=(await db.execute(select(ClassroomStudent.classroom_id,User.id,User.full_name).join(User,User.id==ClassroomStudent.student_id)
        .where(ClassroomStudent.classroom_id.in_([room.id for room in rooms]),ClassroomStudent.is_active.is_(True))
        .order_by(User.full_name,User.id))).all()
    from src.services.family_mail import recipient_links
    links=await recipient_links(db,[room.id for room in rooms],[id for _,id,_ in members]) if members else []
    parents={}
    for link,parent_user in links:
        parents.setdefault((link.classroom_id,link.student_id),[]).append({
            'id':str(parent_user.id),'full_name':parent_user.full_name,'relationship':link.relationship,
            'email':parent_user.email,'phone_number':parent_user.phone_number})
    return [{'id':str(room.id),'name':room.name,'school_year':room.school_year,'students':[
        {'id':str(id),'full_name':name,'parents':parents.get((classroom_id,id),[])}
        for classroom_id,id,name in members if classroom_id==room.id]} for room in rooms]

@router.post('/homeroom/notices/preview')
async def preview_notice(payload:NoticeSelection,user=Depends(get_current_user),db=Depends(get_db),active:str|None=Header(None,alias='X-Active-Role')):
    students=await selected_notice_students(db,user,payload,active)
    from src.services.family_mail import recipient_links,distinct_emails,email_ready
    links=await recipient_links(db,payload.classroom_id,students)
    return {'students':len(students),'parents':len({link.parent_id for link,_ in links}),
        'email_recipients':len(distinct_emails(links)), 'email_ready':email_ready(),
        'without_email':len({u.id for _,u in links if not u.email})}

@router.post('/homeroom/broadcast-notice')
async def notice(payload:NoticeInput,user=Depends(get_current_user),db=Depends(get_db),active:str|None=Header(None,alias='X-Active-Role')):
    students=await selected_notice_students(db,user,payload,active)
    if payload.request_id:
        # Serialize concurrent retry requests before creating inbox/email intents.
        await db.execute(text('SELECT pg_advisory_xact_lock(hashtextextended(:key,0))'),{'key':f'notice:{user.id}:{payload.request_id}'})
        old=await db.scalar(select(SchoolNotice).where(SchoolNotice.author_id==user.id,SchoolNotice.request_id==payload.request_id))
        if old:
            same=(old.classroom_id==payload.classroom_id and old.title==payload.title and old.body==payload.body
                and old.email_requested==payload.email_requested and set(old.target_student_ids or [])=={str(id) for id in students})
            if not same:raise HTTPException(409,'Mã gửi đã được dùng cho nội dung khác. Hãy tạo thông báo mới.')
            return {'id':str(old.id),'status':'SAVED','channel':'IN_APP','already_saved':True,'email_requested':old.email_requested}
    row=SchoolNotice(author_id=user.id,classroom_id=payload.classroom_id,title=payload.title,body=payload.body,
        target_student_ids=[str(id) for id in students],request_id=payload.request_id,email_requested=payload.email_requested)
    db.add(row)
    from src.services.notification_events import classroom_notice
    recipients=await classroom_notice(db,row)
    audit(db,user,'SCHOOL_NOTICE',payload.classroom_id);await db.commit()
    return {'id':str(row.id),'status':'SAVED','channel':'IN_APP','email_requested':payload.email_requested,**recipients}

@router.get('/homeroom/notices')
async def hr_notices(classroom_id:UUID,user=Depends(get_current_user),db=Depends(get_db),active:str|None=Header(None,alias='X-Active-Role')):
    from src.services.workspace_grants import notice_room
    scope=active or ('SUBJECT_TEACHER' if user.role=='TEACHER' else user.role)
    await notice_room(db,user,scope,classroom_id)
    notices=(await db.scalars(select(SchoolNotice).where(SchoolNotice.classroom_id==classroom_id).order_by(SchoolNotice.created_at.desc()).limit(100))).all()
    from src.models.notification import FamilyEmailDelivery
    counts=(await db.execute(select(FamilyEmailDelivery.entity_id,FamilyEmailDelivery.status,func.count())
        .where(FamilyEmailDelivery.entity_type=='school_notice',FamilyEmailDelivery.entity_id.in_([n.id for n in notices]))
        .group_by(FamilyEmailDelivery.entity_id,FamilyEmailDelivery.status))).all()
    return [{'id':n.id,'title':n.title,'body':n.body,'created_at':n.created_at,'email_requested':n.email_requested,
        'target_student_ids':n.target_student_ids,'email_status':{status:count for id,status,count in counts if id==n.id}} for n in notices]

@router.get('/parent/child/{student_id}/notices')
async def child_notices(student_id:UUID,user=Depends(parent),db=Depends(get_db)):
    link=await child_link(db,user,student_id)
    rows=(await db.scalars(select(SchoolNotice).where(SchoolNotice.classroom_id==link.classroom_id,
        or_(SchoolNotice.target_student_ids.contains([str(student_id)]),
            (SchoolNotice.target_student_ids.is_(None) & or_(SchoolNotice.student_id.is_(None),SchoolNotice.student_id==student_id))))
        .order_by(SchoolNotice.created_at.desc()).limit(100))).all()
    return [{'id':n.id,'title':n.title,'body':n.body,'created_at':n.created_at} for n in rows]

def fingerprint(draft):
    return hashlib.sha256(json.dumps({'questions':draft.questions,'document_ids':draft.document_ids},sort_keys=True,ensure_ascii=False).encode()).hexdigest()

class SubmitReview(Input):
    classroom_id:UUID
@router.post('/teacher/shared-drafts/{draft_id}/submit')
async def submit_shared(draft_id:UUID,payload:SubmitReview,user=Depends(feature_user('shared_drafts')),db=Depends(get_db)):
    room=await feature_room(db,user,payload.classroom_id)
    draft=await db.scalar(select(QuizDraft).where(QuizDraft.id==draft_id,QuizDraft.owner_id==user.id).with_for_update())
    if not draft:raise HTTPException(404,'Không tìm thấy bản thảo của bạn')
    if draft.saved_question_ids:raise HTTPException(409,'Bản đã lưu riêng không chuyển thành đề dùng chung. Tạo bản thảo mới để gửi thẩm định.')
    if draft.configuration.get('review_classroom_id') not in (None,str(room.id)):
        raise HTTPException(409,'Bản thảo đã chọn phạm vi thẩm định khác. Tạo bản mới để đổi phạm vi.')
    docs=(await db.execute(select(TeachingDocument).where(TeachingDocument.id.in_([UUID(x) for x in draft.document_ids]),TeachingDocument.owner_id==user.id))).scalars().all()
    if len(docs)!=len(set(draft.document_ids)) or not docs or any(d.grade!=room.grade or d.textbook!=room.textbook for d in docs):raise HTTPException(422,'Nguồn phải thuộc bạn và cùng khối, bộ sách với lớp thẩm định')
    validate_sources([DraftQuestion.model_validate(q) for q in draft.questions],docs)
    head=await db.scalar(select(StaffAssignment.id).where(StaffAssignment.classroom_id==room.id,StaffAssignment.role_scope=='HEAD_OF_DEPARTMENT',StaffAssignment.is_active.is_(True),StaffAssignment.academic_year==room.school_year,StaffAssignment.user_id!=user.id))
    if not head:raise HTTPException(409,'Chưa có tổ trưởng khác người soạn được phân công cho lớp này')
    digest=fingerprint(draft)
    row=await db.scalar(select(PeerReview).where(PeerReview.draft_id==draft.id,PeerReview.classroom_id==room.id,PeerReview.fingerprint==digest))
    if row:return {'id':row.id,'status':row.status,'reused':True}
    previous=(await db.execute(select(PeerReview).where(PeerReview.draft_id==draft.id,PeerReview.classroom_id==room.id,PeerReview.status=='PENDING'))).scalars().all()
    for old in previous:
        old.status='NEEDS_REVISION';old.review_note='Hệ thống: phiên bản mới đã được gửi; xem bản mới.'
    row=PeerReview(draft_id=draft.id,classroom_id=room.id,owner_id=user.id,snapshot={'questions':draft.questions,'sources':[{'title':d.title,'source_url':d.source_url,'usage_rights':d.usage_rights} for d in docs]},fingerprint=digest)
    db.add(row);draft.configuration={**draft.configuration,'sharing_scope':'DEPARTMENT','review_classroom_id':str(room.id)}
    await db.flush()
    from src.services.notification_events import peer_requested
    await peer_requested(db,row)
    audit(db,user,'SCHOOL_SUBMIT_SHARED_DRAFT',draft.id);await db.commit();await db.refresh(row)
    return {'id':row.id,'status':row.status}

@router.get('/teacher/shared-drafts')
async def own_reviews(user=Depends(feature_user('shared_drafts')),db=Depends(get_db)):
    return (await db.execute(select(PeerReview).where(PeerReview.owner_id==user.id).order_by(PeerReview.created_at.desc()))).scalars().all()

@router.get('/department/review-queue')
async def queue(user=Depends(feature_user('peer_review')),db=Depends(get_db)):
    return (await db.execute(select(PeerReview).where(PeerReview.classroom_id.in_(feature_class_query(user))).order_by(PeerReview.created_at.desc()))).scalars().all()

class PeerDecision(Input):
    decision:Literal['APPROVED','NEEDS_REVISION','REJECTED']
    note:str=Field(min_length=5,max_length=2000)
    historical_fact_verified:bool=False
@router.post('/department/review/{review_id}')
async def peer_decision(review_id:UUID,payload:PeerDecision,user=Depends(feature_user('peer_review')),db=Depends(get_db)):
    # Lock draft first: same order as submit/save/edit to serialize approval and edits.
    existing=await db.get(PeerReview,review_id)
    if not existing:raise HTTPException(404,'Không tìm thấy đề thẩm định')
    draft=await db.scalar(select(QuizDraft).where(QuizDraft.id==existing.draft_id).with_for_update())
    row=await db.scalar(select(PeerReview).where(PeerReview.id==review_id).with_for_update().execution_options(populate_existing=True))
    await feature_room(db,user,row.classroom_id)
    if row.owner_id==user.id:raise HTTPException(403,'Người soạn không được tự thẩm định')
    if row.status!='PENDING':raise HTTPException(409,'Phiên bản này đã có kết luận')
    if fingerprint(draft)!=row.fingerprint:raise HTTPException(409,'Bản thảo đã sửa. Yêu cầu người soạn gửi phiên bản mới.')
    if payload.decision=='APPROVED' and not payload.historical_fact_verified:raise HTTPException(422,'Xác nhận đã đối chiếu sự kiện với nguồn trước khi phê duyệt')
    row.status=payload.decision;row.review_note=payload.note;row.reviewer_id=user.id;row.reviewed_at=now()
    from src.services.notification_events import peer_decided
    await peer_decided(db,row)
    audit(db,user,'SCHOOL_PEER_'+payload.decision,row.id);await db.commit()
    return {'status':row.status,'note':'Thẩm định chuyên môn không thay thế duyệt xuất bản nguồn.'}

@router.get('/department/cross-class-benchmark')
async def benchmark(user=Depends(feature_user('peer_review')),db=Depends(get_db)):
    rooms=(await db.execute(select(Classroom).where(Classroom.id.in_(feature_class_query(user))).order_by(Classroom.code))).scalars().all()
    result=[]
    for room in rooms:
        ids=select(ClassroomStudent.student_id).where(ClassroomStudent.classroom_id==room.id,ClassroomStudent.is_active.is_(True))
        rows=(await db.execute(select(HistoricalTopic.id,HistoricalTopic.title,func.avg(StudentTopicMastery.mastery_score),func.count(StudentTopicMastery.id)).outerjoin(StudentTopicMastery,(StudentTopicMastery.topic_id==HistoricalTopic.id)&StudentTopicMastery.student_id.in_(ids)).group_by(HistoricalTopic.id).order_by(HistoricalTopic.code))).all()
        total=await db.scalar(select(func.count()).select_from(ClassroomStudent).where(ClassroomStudent.classroom_id==room.id,ClassroomStudent.is_active.is_(True)))
        result.append({'classroom_id':room.id,'name':room.name,'students':total,'topics':[{'id':id,'title':title,'mean_score':score,'assessed_students':count} for id,title,score,count in rows]})
    return {'classes':result,'experimental_model':True,'note':'Trung bình chỉ tính học sinh có điểm. Các lớp có mẫu khác nhau; không dùng làm xếp hạng.'}
