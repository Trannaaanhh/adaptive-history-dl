from datetime import date,timedelta
from uuid import uuid4
from fastapi import HTTPException
from sqlalchemy import select,or_,func,text
from src.models.teaching_schedule import TeachingSlot,ScheduleRequest,TeachingHoliday
from src.models.lesson_plans import LessonPlan,now
from src.models.slide_decks import SlideDeck
from src.models.teaching_rooms import TeachingRoom
from src.models.assignment import LearningAssignment
from src.models.user import Classroom,User
from src.models.school import StaffAssignment
from src.services.school import owned_class,teaching_class_ids
from src.services.workspaces import scoped_classes
from src.services.teaching_common import check_revision
from src.schemas.teaching_schedule import SlotInput

def dates(slot):
    current=slot.start_date+timedelta(days=(slot.weekday-slot.start_date.weekday())%7)
    out=set()
    while current<=slot.end_date:
        if current.isoformat() not in getattr(slot,'excluded_dates',[]):out.add(current)
        current+=timedelta(days=7)
    return out

class ScheduleService:
    def __init__(self,db,user,scope):self.db,self.user,self.scope=db,user,scope
    async def serialize(self):
        # One transaction lock covers conflicts involving different teachers/classes/rooms.
        await self.db.execute(text('SELECT pg_advisory_xact_lock(581104292)'))
    def class_scope(self):
        if self.scope=='ADMIN':return select(Classroom.id)
        return scoped_classes(self.user.id,self.scope)
    async def check_class(self,id,lock=False):
        if self.scope=='SUBJECT_TEACHER':return await owned_class(self.db,self.user,id,lock)
        q=select(Classroom).where(Classroom.id==id,Classroom.id.in_(self.class_scope()))
        if lock:q=q.with_for_update()
        c=await self.db.scalar(q)
        if c is None:raise HTTPException(404,'Lớp không thuộc phạm vi lịch dạy của bạn')
        return c
    async def links(self,p,owner_id):
        for key,model,owner in [('lesson_plan_id',LessonPlan,'owner_id'),('deck_id',SlideDeck,'owner_id'),('live_room_id',TeachingRoom,'owner_id'),('assignment_id',LearningAssignment,'teacher_id')]:
            id=getattr(p.links,key)
            if id:
                row=await self.db.get(model,id)
                if row is None or getattr(row,owner)!=owner_id or row.classroom_id!=p.classroom_id:raise HTTPException(422,'Liên kết bài giảng không thuộc giáo viên và lớp đã chọn')
        if p.links.deck_id and p.links.lesson_plan_id:
            deck=await self.db.get(SlideDeck,p.links.deck_id)
            if deck.lesson_plan_id and deck.lesson_plan_id!=p.links.lesson_plan_id:raise HTTPException(422,'Bộ slide thuộc giáo án khác')
    async def holidays(self,start,end):
        return (await self.db.scalars(select(TeachingHoliday).where(TeachingHoliday.active.is_(True),TeachingHoliday.start_date<=end,TeachingHoliday.end_date>=start))).all()
    def effective(self,p,holidays):
        return {d for d in dates(p) if not any((h.classroom_id is None or h.classroom_id==p.classroom_id) and h.start_date<=d<=h.end_date for h in holidays)}
    async def conflicts(self,p,teacher_id,exclude_source=None,exclude_date=None):
        holidays=await self.holidays(p.start_date,p.end_date)
        proposed=self.effective(p,holidays)
        if not proposed:raise HTTPException(422,'Lịch đề xuất chỉ rơi vào ngày nghỉ')
        rows=(await self.db.scalars(select(TeachingSlot).where(TeachingSlot.start_date<=p.end_date,TeachingSlot.end_date>=p.start_date,
            TeachingSlot.start_time<p.end_time,TeachingSlot.end_time>p.start_time,
            or_(TeachingSlot.teacher_id==teacher_id,TeachingSlot.classroom_id==p.classroom_id,TeachingSlot.room==p.room)))).all()
        for r in rows:
            active=self.effective(r,holidays)
            if r.id==exclude_source and exclude_date:active.discard(exclude_date)
            overlap=sorted(proposed&active)
            if overlap:
                resources=[]
                if r.teacher_id==teacher_id:resources.append('giáo viên')
                if r.classroom_id==p.classroom_id:resources.append('lớp')
                if r.room==p.room:resources.append('phòng')
                # Do not expose titles, identities, or IDs outside the caller's class scope.
                raise HTTPException(409,'Trùng '+', '.join(resources)+' vào '+overlap[0].isoformat())
    async def source(self,p,user_id):
        source=await self.db.get(TeachingSlot,p.source_slot_id)
        if source is None or source.teacher_id!=user_id:raise HTTPException(404,'Không tìm thấy tiết gốc của giáo viên')
        if p.kind=='MAKEUP':
            from types import SimpleNamespace
            original=SimpleNamespace(start_date=source.start_date,end_date=source.end_date,weekday=source.weekday,excluded_dates=[])
            consumed=await self.db.scalar(select(ScheduleRequest.id).where(ScheduleRequest.source_slot_id==source.id,ScheduleRequest.occurrence_date==p.occurrence_date,ScheduleRequest.kind.in_(['MAKEUP','MOVE']),ScheduleRequest.status=='APPROVED'))
            valid=p.occurrence_date in dates(original) and not consumed
        else:valid=p.occurrence_date in dates(source)
        if not valid:raise HTTPException(409,'Tiết gốc đã được điều chỉnh hoặc ngày không thuộc lịch lặp')
        return source
    async def create(self,p):
        await self.serialize()
        source=await self.source(p,self.user.id) if p.source_slot_id else None
        class_id=p.proposal.classroom_id if p.proposal else source.classroom_id
        await self.check_class(class_id,True);await self.check_class(class_id)
        if source and source.classroom_id!=class_id:raise HTTPException(422,'Lịch mới phải cùng lớp với tiết gốc')
        if p.proposal:
            await self.links(p.proposal,self.user.id)
            await self.conflicts(p.proposal,self.user.id,source.id if source and p.kind=='MOVE' else None,p.occurrence_date)
        r=ScheduleRequest(id=uuid4(),requester_id=self.user.id,classroom_id=class_id,kind=p.kind,source_slot_id=p.source_slot_id,occurrence_date=p.occurrence_date,source_revision=source.revision if source else None,proposal=p.proposal.model_dump(mode='json') if p.proposal else {},reason=p.reason,status='PENDING',revision=1)
        self.db.add(r);await self.db.commit();return await self.request_view(r)
    async def reviewers(self,class_id):
        return (await self.db.scalars(select(User.id).join(StaffAssignment,StaffAssignment.user_id==User.id).join(Classroom,Classroom.id==StaffAssignment.classroom_id).where(
            Classroom.id==class_id,StaffAssignment.role_scope=='HEAD_OF_DEPARTMENT',StaffAssignment.subject_code=='HISTORY',StaffAssignment.is_active.is_(True),StaffAssignment.academic_year==Classroom.school_year,
            User.role=='TEACHER',User.is_active.is_(True),User.is_verified.is_(True),User.status=='ACTIVE'))).all()
    async def request_view(self,r):
        hod=[id for id in await self.reviewers(r.classroom_id) if id!=r.requester_id]
        requester=await self.db.get(User,r.requester_id)
        return {**{k:getattr(r,k) for k in ['id','requester_id','classroom_id','kind','source_slot_id','occurrence_date','proposal','reason','status','revision','reviewed_by','review_note','reviewed_at','result_slot_id','created_at']},'requester_name':requester.full_name if requester else '', 'review_route':'HEAD_OF_DEPARTMENT' if hod else 'ADMIN','can_review':r.status=='PENDING' and ((self.scope=='HEAD_OF_DEPARTMENT' and self.user.id in hod) or (self.scope=='ADMIN' and not hod))}
    async def decision(self,id,p):
        await self.serialize()
        r=await self.db.get(ScheduleRequest,id)
        if r is None:raise HTTPException(404,'Không tìm thấy yêu cầu lịch')
        await self.check_class(r.classroom_id,True);await self.check_class(r.classroom_id)
        r=await self.db.scalar(select(ScheduleRequest).where(ScheduleRequest.id==id).with_for_update().execution_options(populate_existing=True))
        check_revision(r,p.revision)
        if not (await self.request_view(r))['can_review']:raise HTTPException(403,'Yêu cầu phải do tổ trưởng độc lập trong phạm vi duyệt; Admin chỉ xử lý khi không có người duyệt độc lập')
        owner=await self.db.get(User,r.requester_id)
        if p.decision=='APPROVED':
            if not owner or owner.role!='TEACHER' or not owner.is_active or not owner.is_verified or owner.status!='ACTIVE':raise HTTPException(409,'Giáo viên không còn quyền hoạt động')
            await owned_class(self.db,owner,r.classroom_id)
            source=await self.source(r,owner.id) if r.source_slot_id else None
            if source and source.revision!=r.source_revision:raise HTTPException(409,'Tiết gốc đã thay đổi; gửi lại yêu cầu theo lịch hiện tại')
            if r.kind!='CANCEL':
                proposal=SlotInput.model_validate(r.proposal)
                await self.links(proposal,owner.id)
                await self.conflicts(proposal,owner.id,source.id if source and r.kind=='MOVE' else None,r.occurrence_date)
                slot=TeachingSlot(id=uuid4(),teacher_id=owner.id,**proposal.model_dump(exclude={'links'}),links=proposal.links.model_dump(mode='json'),excluded_dates=[],revision=1)
                self.db.add(slot);await self.db.flush();r.result_slot_id=slot.id
            if source and r.kind in ('MOVE','CANCEL'):
                source.excluded_dates=sorted(set([*source.excluded_dates,r.occurrence_date.isoformat()]));source.revision+=1
            if source and r.kind=='MAKEUP':
                # A makeup marks the missed occurrence consumed, preventing duplicate makeup.
                source.excluded_dates=sorted(set([*source.excluded_dates,r.occurrence_date.isoformat()]));source.revision+=1
        r.status=p.decision;r.review_note=p.note;r.reviewed_by=self.user.id;r.reviewed_at=now();r.revision+=1
        await self.db.commit();return await self.request_view(r)
    async def slots(self,start,end):
        rows=(await self.db.scalars(select(TeachingSlot).where(TeachingSlot.classroom_id.in_(self.class_scope()),TeachingSlot.start_date<=end,TeachingSlot.end_date>=start).order_by(TeachingSlot.start_date,TeachingSlot.start_time))).all()
        holidays=await self.holidays(start,end);occurrences=[]
        for r in rows:
            for d in sorted(self.effective(r,holidays)):
                if start<=d<=end:occurrences.append({**self.slot_view(r),'date':d})
        return {'items':sorted(occurrences,key=lambda x:(x['date'],x['start_time'])),'series':[self.slot_view(r) for r in rows],'timezone':'Asia/Ho_Chi_Minh'}
    def slot_view(self,r):return {k:getattr(r,k) for k in ['id','teacher_id','classroom_id','title','room','start_date','end_date','weekday','start_time','end_time','links','excluded_dates','revision']}
