"""Database-authoritative workspaces; selecting a header never grants a role."""
from fastapi import Depends, Header, HTTPException
from sqlalchemy import select
from src.core.database import get_db
from src.core.security import get_current_user
from src.models.user import Classroom
from src.models.school import StaffAssignment

LABELS={'STUDENT':'Học sinh','SUBJECT_TEACHER':'Giáo viên','HOMEROOM_TEACHER':'Giáo viên',
        'PARENT':'Phụ huynh','ADMIN':'Quản trị viên'}

def scoped_classes(user_id,scope):
    duty = StaffAssignment.role_scope == scope if isinstance(scope,str) else StaffAssignment.role_scope.in_(scope)
    return select(StaffAssignment.classroom_id).join(Classroom,Classroom.id==StaffAssignment.classroom_id).where(
        StaffAssignment.user_id==user_id,duty,StaffAssignment.is_active.is_(True),
        StaffAssignment.academic_year==Classroom.school_year)

async def roles_for(db,user):
    base='SUBJECT_TEACHER' if user.role=='TEACHER' else user.role
    result=[{'code':base,'label':LABELS[base],'classrooms':[]}]
    if user.role=='TEACHER':
        rows=(await db.execute(select(StaffAssignment.role_scope,Classroom).join(Classroom,Classroom.id==StaffAssignment.classroom_id).where(
            StaffAssignment.user_id==user.id,StaffAssignment.role_scope.in_(('SUBJECT_TEACHER','HOMEROOM_TEACHER')),
            StaffAssignment.is_active.is_(True),StaffAssignment.academic_year==Classroom.school_year).order_by(Classroom.code))).all()
        classrooms = {}
        for duty,room in rows:
            item = classrooms.setdefault(room.id, {'id':str(room.id),'name':room.name,'duties':[]})
            if not item['duties']:item['duties'].append('SUBJECT_TEACHER')
        result[0]['classrooms'] = list(classrooms.values())
    # Any verified adult identity can link a child, without another login.
    if user.role in ('TEACHER','ADMIN'):result.append({'code':'PARENT','label':LABELS['PARENT'],'classrooms':[]})
    return result

async def validate_workspace(db,user,scope):
    if not user.is_verified:raise HTTPException(403,'Xác thực email trước khi mở không gian làm việc')
    if scope not in {r['code'] for r in await roles_for(db,user)}:
        raise HTTPException(403,'Nhiệm vụ đã thay đổi hoặc chưa được phân công. Chọn lại không gian làm việc.')

def workspace(scope):
    async def dependency(user=Depends(get_current_user),db=Depends(get_db),active:str|None=Header(None,alias='X-Active-Role')):
        await validate_workspace(db,user,scope)
        if active and active!=scope:raise HTTPException(403,'Chuyển sang đúng không gian trước khi thực hiện')
        return user
    return dependency

async def scoped_room(db,user,scope,classroom_id,lock=False):
    statement=select(Classroom).where(Classroom.id==classroom_id,Classroom.id.in_(scoped_classes(user.id,scope)))
    if lock:statement=statement.with_for_update()
    room=await db.scalar(statement)
    if room is None:raise HTTPException(404,'Lớp không thuộc nhiệm vụ hiện tại của bạn')
    return room


async def parent_review_scope(db,user,active=None):
    from src.services.feature_access import config,feature_enabled
    scope=active or ('SUBJECT_TEACHER' if user.role=='TEACHER' else user.role)
    await validate_workspace(db,user,scope)
    policy=await config(db)
    if not feature_enabled(policy['rules'],scope,'parent_link_review'):
        raise HTTPException(403,'Không gian hiện tại chưa được cấp quyền duyệt liên kết phụ huynh')
    # A newly enabled workspace needs an explicit per-account scope. A switch
    # cannot manufacture staff duties, membership, or a family link.
    if scope not in ('SUBJECT_TEACHER','HOMEROOM_TEACHER','ADMIN'):
        from src.services.workspace_grants import delegated_scopes
        if not await delegated_scopes(db,user,scope,'parent_link_review'):
            raise HTTPException(403,'Chưa được cấp phạm vi duyệt liên kết phụ huynh trong workspace này')
    return scope

async def parent_review_room(db,user,scope,classroom_id):
    from src.services.workspace_grants import parent_review_classes
    room=await db.scalar(select(Classroom).where(Classroom.id==classroom_id,
        Classroom.id.in_(await parent_review_classes(db,user,scope))))
    if room is None:raise HTTPException(404,'Lớp không thuộc phạm vi duyệt liên kết phụ huynh')
    return room
