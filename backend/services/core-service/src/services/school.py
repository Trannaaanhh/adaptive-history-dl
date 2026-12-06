from fastapi import HTTPException
from sqlalchemy import select,exists,and_
from src.models.user import Classroom,User
from src.models.school import StaffAssignment
from src.models.safety import SystemAuditLog

def teaching_class_ids(user_id):
    return select(StaffAssignment.classroom_id).join(Classroom,Classroom.id==StaffAssignment.classroom_id).where(
        StaffAssignment.user_id==user_id,StaffAssignment.is_active.is_(True),
        StaffAssignment.role_scope.in_(('SUBJECT_TEACHER','HOMEROOM_TEACHER')),StaffAssignment.academic_year==Classroom.school_year)

async def owned_class(db,user,classroom_id,lock=False):
    statement=select(Classroom).where(Classroom.id==classroom_id,Classroom.id.in_(teaching_class_ids(user.id)))
    if lock:statement=statement.with_for_update()
    room=(await db.execute(statement)).scalar_one_or_none()
    if not room:raise HTTPException(404,'Không tìm thấy lớp được phân công cho bạn')
    return room

def audit(db,user,action,entity_id):
    db.add(SystemAuditLog(user_id=user.id,action=action,endpoint='/school/'+str(entity_id),status_code=200,response_time_ms=0))

async def assign_teacher(db,room,user_id,actor):
    teacher=await db.get(User,user_id)
    if not teacher or teacher.role!='TEACHER' or not teacher.is_active or not teacher.is_verified:
        raise HTTPException(422,'Chọn giáo viên đã xác thực và được cấp quyền, đang hoạt động')
    old=(await db.execute(select(StaffAssignment).where(StaffAssignment.classroom_id==room.id,StaffAssignment.role_scope.in_(('SUBJECT_TEACHER','HOMEROOM_TEACHER')),StaffAssignment.is_active.is_(True)).with_for_update())).scalars().all()
    same=next((a for a in old if a.user_id==user_id and a.academic_year==room.school_year and a.role_scope=='SUBJECT_TEACHER'),None)
    for item in old:
        if item is not same:item.is_active=False
    await db.flush()
    if same is None:
        item=StaffAssignment(user_id=user_id,classroom_id=room.id,academic_year=room.school_year)
        db.add(item)
        from src.services.notifications import staff_assigned
        await staff_assigned(db,item,room)
    room.teacher_id=user_id
    audit(db,actor,'SCHOOL_ASSIGN_TEACHER',room.id)
