from datetime import date
from uuid import UUID,uuid4
from fastapi import APIRouter,Depends,HTTPException,Query
from sqlalchemy import select,func,or_
from src.core.database import get_db
from src.services.workspaces import workspace
from src.services.teaching_schedule import ScheduleService
from src.services.teaching_common import check_revision
from src.models.teaching_schedule import ScheduleRequest,TeachingHoliday
from src.models.user import Classroom,User
from src.schemas.teaching_schedule import ScheduleCreate,ScheduleDecision,HolidayInput,HolidayToggle
router=APIRouter(tags=['Teaching timetable'])
def dependency(scope):
    async def service(user=Depends(workspace(scope)),db=Depends(get_db)):return ScheduleService(db,user,scope)
    return service
teacher=dependency('SUBJECT_TEACHER')
department=dependency('HEAD_OF_DEPARTMENT')
admin=dependency('ADMIN')
def register_reads(prefix,dep):
    @router.get(prefix+'/classes')
    async def classes(s=Depends(dep)):
        rows=(await s.db.scalars(select(Classroom).where(Classroom.id.in_(s.class_scope())).order_by(Classroom.name))).all()
        return [{'id':r.id,'name':r.name} for r in rows]
    @router.get(prefix+'/slots')
    async def slots(start:date,end:date,s=Depends(dep)):
        if end<start or (end-start).days>62:raise HTTPException(422,'Chọn tối đa 62 ngày')
        return await s.slots(start,end)
    @router.get(prefix+'/requests')
    async def requests(limit:int=Query(20,ge=1,le=100),offset:int=Query(0,ge=0),status:str=Query('',pattern='^(PENDING|APPROVED|REJECTED|WITHDRAWN)?$'),s=Depends(dep)):
        cond=[ScheduleRequest.classroom_id.in_(s.class_scope())]
        if s.scope=='SUBJECT_TEACHER':cond.append(ScheduleRequest.requester_id==s.user.id)
        if status:cond.append(ScheduleRequest.status==status)
        rows=(await s.db.scalars(select(ScheduleRequest).where(*cond).order_by(ScheduleRequest.created_at.desc()).limit(limit).offset(offset))).all()
        total=await s.db.scalar(select(func.count()).select_from(ScheduleRequest).where(*cond))
        return {'items':[await s.request_view(r) for r in rows],'total':total}
    @router.get(prefix+'/holidays')
    async def holidays(start:date,end:date,s=Depends(dep)):
        if end<start or (end-start).days>366:raise HTTPException(422,'Khoảng ngày không hợp lệ')
        rows=(await s.db.scalars(select(TeachingHoliday).where(TeachingHoliday.start_date<=end,TeachingHoliday.end_date>=start,or_(TeachingHoliday.classroom_id.is_(None),TeachingHoliday.classroom_id.in_(s.class_scope()))).order_by(TeachingHoliday.start_date))).all()
        return rows
for prefix,dep in [('/teacher/timetable',teacher),('/department/timetable',department),('/admin/timetable',admin)]:register_reads(prefix,dep)
@router.post('/teacher/timetable/requests',status_code=201)
async def create(p:ScheduleCreate,s=Depends(teacher)):return await s.create(p)
@router.post('/teacher/timetable/requests/{id}/withdraw')
async def withdraw(id:UUID,s=Depends(teacher)):
    await s.serialize()
    r=await s.db.get(ScheduleRequest,id)
    if not r or r.requester_id!=s.user.id:raise HTTPException(404,'Không tìm thấy yêu cầu của bạn')
    await s.check_class(r.classroom_id,True)
    if r.status!='PENDING':raise HTTPException(409,'Yêu cầu đã được xử lý')
    r.status='WITHDRAWN';r.revision+=1;await s.db.commit();return await s.request_view(r)
@router.post('/department/timetable/requests/{id}/review')
async def department_review(id:UUID,p:ScheduleDecision,s=Depends(department)):return await s.decision(id,p)
@router.post('/admin/timetable/requests/{id}/review')
async def admin_review(id:UUID,p:ScheduleDecision,s=Depends(admin)):return await s.decision(id,p)
@router.post('/admin/timetable/holidays',status_code=201)
async def holiday(p:HolidayInput,s=Depends(admin)):
    await s.serialize()
    if p.classroom_id:await s.check_class(p.classroom_id,True)
    r=TeachingHoliday(id=uuid4(),**p.model_dump(),active=True,revision=1,created_by=s.user.id)
    s.db.add(r);await s.db.commit();return r
@router.post('/admin/timetable/holidays/{id}/active')
async def holiday_active(id:UUID,p:HolidayToggle,s=Depends(admin)):
    await s.serialize();r=await s.db.get(TeachingHoliday,id)
    if r is None:raise HTTPException(404,'Không tìm thấy ngày nghỉ')
    check_revision(r,p.revision)
    # Removing a holiday can reactivate overlapping occurrences: validate first.
    if not p.active and r.active:
        r.active=False;await s.db.flush()
        from src.models.teaching_schedule import TeachingSlot
        from src.schemas.teaching_schedule import SlotInput
        rows=(await s.db.scalars(select(TeachingSlot).where(TeachingSlot.start_date<=r.end_date,TeachingSlot.end_date>=r.start_date))).all()
        for slot in rows:
            pslot=SlotInput(**{k:getattr(slot,k) for k in ['classroom_id','title','room','start_date','end_date','weekday','start_time','end_time','links']})
            # Conflict helper needs the series exclusions as well as all other rows.
            from types import SimpleNamespace
            check=SimpleNamespace(**pslot.model_dump(),excluded_dates=slot.excluded_dates)
            other=(await s.db.scalars(select(TeachingSlot).where(TeachingSlot.id!=slot.id,TeachingSlot.start_date<=slot.end_date,TeachingSlot.end_date>=slot.start_date,TeachingSlot.start_time<slot.end_time,TeachingSlot.end_time>slot.start_time,or_(TeachingSlot.teacher_id==slot.teacher_id,TeachingSlot.classroom_id==slot.classroom_id,TeachingSlot.room==slot.room)))).all()
            days=await s.holidays(slot.start_date,slot.end_date)
            if any(s.effective(check,days)&s.effective(o,days) for o in other):raise HTTPException(409,'Bỏ ngày nghỉ sẽ làm trùng lịch; điều chỉnh các tiết trước')
    r.active=p.active;r.revision+=1;await s.db.commit();return r
