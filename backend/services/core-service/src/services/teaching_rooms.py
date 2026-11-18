from src.services.workspace_grants import FeatureActor, authorize_feature, feature_room
import hashlib,secrets,string
from uuid import uuid4
from fastapi import HTTPException
from sqlalchemy import select,func
from src.models.teaching_rooms import TeachingRoom,RoomParticipant,RoomAnswer
from src.models.user import User,ClassroomStudent
from src.services.school import owned_class
from src.services.slide_decks import DeckService
from src.services.teaching_common import check_revision

def digest(token):return hashlib.sha256(token.encode()).hexdigest()
class RoomService:
    def __init__(self,db,user=None):self.db,self.user=db,user
    async def room(self,id,lock=False,guest=False):
        r=await self.db.get(TeachingRoom,id)
        if r is None or (not guest and (self.user is None or r.owner_id!=self.user.id)):raise HTTPException(404,'Không tìm thấy phòng của bạn')
        owner=await self.db.get(User,r.owner_id)
        if not owner or not owner.is_verified or not owner.is_active or owner.status!='ACTIVE':raise HTTPException(403,'Chủ phòng không còn quyền vận hành')
        if not guest and isinstance(self.user,FeatureActor):
            # The host request uses its exact active workspace, never another role.
            await feature_room(self.db,self.user,r.classroom_id,lock=lock)
        else:
            # Guests may use an invitation only while the real owner remains
            # authorized for this class in an actually assigned workspace.
            from src.services.workspaces import roles_for
            authorized=False
            for workspace in await roles_for(self.db,owner):
                try:
                    actor=await authorize_feature(self.db,owner,workspace['code'],'live_classes')
                    await feature_room(self.db,actor,r.classroom_id,lock=lock)
                    authorized=True;break
                except HTTPException as exc:
                    if exc.status_code not in (403,404):raise
            if not authorized:raise HTTPException(403,'Chủ phòng không còn phạm vi vận hành lớp này')
        if lock:
            r=await self.db.scalar(select(TeachingRoom).where(TeachingRoom.id==id).with_for_update().execution_options(populate_existing=True))
        return r
    async def create(self,p):
        await feature_room(self.db,self.user,p.classroom_id,lock=True)
        await feature_room(self.db,self.user,p.classroom_id)
        if p.deck_id:
            d=await DeckService(self.db,self.user).get(p.deck_id)
            if d.classroom_id!=p.classroom_id:raise HTTPException(422,'Bộ slide không thuộc lớp đã chọn')
        for _ in range(10):
            code=''.join(secrets.choice(string.ascii_uppercase+string.digits) for _ in range(8))
            if not await self.db.scalar(select(TeachingRoom.id).where(TeachingRoom.code==code)):break
        else:raise HTTPException(503,'Chưa cấp được mã phòng, hãy thử lại')
        r=TeachingRoom(id=uuid4(),owner_id=self.user.id,classroom_id=p.classroom_id,deck_id=p.deck_id,code=code,title=p.title,questions=[],revision=1,status='OPEN',join_locked=False,accepting_answers=False,results_visible=False)
        self.db.add(r);await self.db.commit();return await self.host_state(r.id)
    async def host_state(self,id):
        r=await self.room(id)
        participants=(await self.db.scalars(select(RoomParticipant).where(RoomParticipant.room_id==id).order_by(RoomParticipant.created_at))).all()
        answers=(await self.db.scalars(select(RoomAnswer).join(RoomParticipant,RoomParticipant.id==RoomAnswer.participant_id).where(RoomParticipant.room_id==id))).all()
        identities={p.id:('STUDENT' if p.user_id else 'GUEST') for p in participants}
        return {**self.public(r),'questions':r.questions,'participants':[{'id':p.id,'display_name':p.display_name,'status':p.status,'identity':identities[p.id],'user_id':p.user_id} for p in participants],
                'answers':[{'participant_id':a.participant_id,'question_id':a.question_id,'answer':a.answer,'created_at':a.created_at,'identity':identities[a.participant_id]} for a in answers],
                'statistics':self.statistics(r,answers),'guest_statistics':self.statistics(r,[a for a in answers if identities[a.participant_id]=='GUEST']),
                'student_statistics':self.statistics(r,[a for a in answers if identities[a.participant_id]=='STUDENT']),'deck_id':r.deck_id}
    def public(self,r):return {k:getattr(r,k) for k in ['id','classroom_id','title','code','status','join_locked','revision','current_question_id','accepting_answers','results_visible']}
    def statistics(self,r,answers):
        question=next((q for q in r.questions if q['id']==r.current_question_id),None)
        rows=[a for a in answers if a.question_id==r.current_question_id]
        counts={}
        for a in rows:counts[a.answer]=counts.get(a.answer,0)+1
        return {'total':len(rows),'counts':counts,'correct_index':question.get('correct_index') if question else None}
    async def control(self,id,p):
        r=await self.room(id,True);check_revision(r,p.revision)
        if p.action in ('LOCK','UNLOCK'):r.join_locked=p.action=='LOCK'
        elif p.action=='CLOSE':r.status='CLOSED';r.accepting_answers=False
        elif p.action=='REOPEN':r.status='OPEN'
        elif p.action=='STOP':r.accepting_answers=False
        elif p.action=='RESULTS':r.accepting_answers=False;r.results_visible=True
        elif p.action=='HIDE_RESULTS':r.results_visible=False
        r.revision+=1;await self.db.commit();return await self.host_state(id)
    async def launch(self,id,p):
        r=await self.room(id,True);check_revision(r,p.revision)
        if r.status!='OPEN':raise HTTPException(409,'Mở lại phòng trước khi gửi câu hỏi')
        if len(r.questions)>=100:raise HTTPException(422,'Mỗi phiên tối đa 100 câu hỏi; tạo phiên mới để tiếp tục')
        q=p.model_dump(exclude={'revision'});q['id']=uuid4().hex
        r.questions=[*r.questions,q];r.current_question_id=q['id'];r.accepting_answers=True;r.results_visible=False;r.revision+=1
        await self.db.commit();return await self.host_state(id)
    async def review(self,id,participant_id,p):
        r=await self.room(id,True)
        guest=await self.db.scalar(select(RoomParticipant).where(RoomParticipant.room_id==id,RoomParticipant.id==participant_id))
        if not guest:raise HTTPException(404,'Không tìm thấy người tham gia')
        if r.status!='OPEN':raise HTTPException(409,'Phòng đã đóng')
        guest.status=p.status;await self.db.commit();return await self.host_state(id)
    async def student_membership(self,user,classroom_id):
        if not user or user.role!='STUDENT' or not user.is_active or not user.is_verified or user.status!='ACTIVE':raise HTTPException(403,'Cần tài khoản học sinh đã xác thực và còn hoạt động')
        member=await self.db.scalar(select(ClassroomStudent.id).where(ClassroomStudent.classroom_id==classroom_id,ClassroomStudent.student_id==user.id,ClassroomStudent.is_active.is_(True)))
        if not member:raise HTTPException(403,'Tài khoản học sinh chưa là thành viên hoạt động của lớp này')
    async def join(self,p,student=None):
        id=await self.db.scalar(select(TeachingRoom.id).where(TeachingRoom.code==p.code))
        if not id:raise HTTPException(404,'Mã phòng không hợp lệ')
        r=await self.room(id,True,True)
        if r.status!='OPEN' or r.join_locked:raise HTTPException(409,'Phòng đang khóa tiếp nhận hoặc đã đóng')
        existing=None
        if student:
            await self.student_membership(student,r.classroom_id)
            existing=await self.db.scalar(select(RoomParticipant).where(RoomParticipant.room_id==id,RoomParticipant.user_id==student.id))
            if existing and existing.status=='REJECTED':raise HTTPException(403,'Giáo viên đã từ chối tài khoản tham gia phiên này')
        token=secrets.token_urlsafe(32)
        if existing:
            existing.token_hash=digest(token);await self.db.commit()
            return {'room_id':id,'participant_id':existing.id,'token':token,'status':existing.status,'identity':'STUDENT'}
        if await self.db.scalar(select(func.count()).select_from(RoomParticipant).where(RoomParticipant.room_id==id))>=500:raise HTTPException(409,'Phòng đã đủ người tham gia')
        part=RoomParticipant(id=uuid4(),room_id=id,display_name=student.full_name if student else p.display_name,user_id=student.id if student else None,token_hash=digest(token),status='PENDING')
        self.db.add(part);await self.db.commit();return {'room_id':id,'participant_id':part.id,'token':token,'status':'PENDING','identity':'STUDENT' if student else 'GUEST'}
    async def guest(self,id,token,lock=False,authenticated_user=None):
        if not token or len(token)>200:raise HTTPException(401,'Thiếu vé tham gia phòng')
        r=await self.room(id,lock,True)
        p=await self.db.scalar(select(RoomParticipant).where(RoomParticipant.room_id==id,RoomParticipant.token_hash==digest(token)))
        if not p:raise HTTPException(401,'Vé tham gia không hợp lệ cho phòng này')
        if p.user_id:
            if not authenticated_user or authenticated_user.id!=p.user_id:raise HTTPException(401,'Đăng nhập đúng tài khoản học sinh đã nhận vé')
            await self.student_membership(authenticated_user,r.classroom_id)
        return r,p
    async def guest_state(self,id,token,authenticated_user=None):
        r,p=await self.guest(id,token,authenticated_user=authenticated_user)
        result={**self.public(r),'participant':{'id':p.id,'display_name':p.display_name,'status':p.status,'identity':'STUDENT' if p.user_id else 'GUEST'}}
        if p.status!='APPROVED':return result
        question=next((q for q in r.questions if q['id']==r.current_question_id),None)
        if question:result['question']={k:v for k,v in question.items() if k!='correct_index'}
        own=(await self.db.scalars(select(RoomAnswer).where(RoomAnswer.participant_id==p.id))).all()
        result['my_answers']=[{'question_id':a.question_id,'answer':a.answer} for a in own]
        if r.results_visible:
            answers=(await self.db.scalars(select(RoomAnswer).join(RoomParticipant,RoomParticipant.id==RoomAnswer.participant_id).where(RoomParticipant.room_id==id))).all()
            # Short-answer aggregate contains no display names or account identities.
            result['statistics']=self.statistics(r,answers)
        return result
    async def answer(self,id,token,payload,authenticated_user=None):
        r,p=await self.guest(id,token,True,authenticated_user)
        if p.status!='APPROVED':raise HTTPException(403,'Chờ giáo viên duyệt tham gia')
        if r.status!='OPEN' or not r.accepting_answers or r.current_question_id!=payload.question_id:raise HTTPException(409,'Câu hỏi đã ngừng nhận đáp án')
        q=next(q for q in r.questions if q['id']==payload.question_id)
        value=payload.answer.strip()
        if not value or (q['kind']=='MCQ' and value not in [str(i) for i in range(len(q['options']))]):raise HTTPException(422,'Đáp án không hợp lệ')
        if await self.db.scalar(select(RoomAnswer.id).where(RoomAnswer.participant_id==p.id,RoomAnswer.question_id==payload.question_id)):raise HTTPException(409,'Đã gửi đáp án cho câu hỏi này')
        self.db.add(RoomAnswer(id=uuid4(),participant_id=p.id,question_id=payload.question_id,answer=value));await self.db.commit();return {'submitted':True}
