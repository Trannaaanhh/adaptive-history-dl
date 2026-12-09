"""Self-service recovery never changes account activation or authorization."""
import asyncio,hashlib,hmac,json,secrets
from datetime import datetime,timedelta,timezone,date
from typing import Literal
from urllib.parse import urlsplit
from fastapi import APIRouter,Depends,HTTPException
from pydantic import BaseModel,Field,model_validator,ConfigDict
from sqlalchemy import select,text,update
from src.core.database import get_db
from src.core.security import get_current_user,get_password_hash,validate_new_password
from src.core.config import settings
from src.models.entities import User,UserRefreshToken
from src.services.otp_delivery import deliver
router=APIRouter(prefix='/auth',tags=['Account onboarding'])
class Input(BaseModel):
    model_config=ConfigDict(extra='forbid',str_strip_whitespace=True)
class Identifier(Input):
    identifier:str=Field(min_length=3,max_length=100)
class Reset(Identifier):
    model_config=ConfigDict(extra="forbid",str_strip_whitespace=False)
    otp_code:str=Field(pattern=r'^\d{6}$')
    new_password:str=Field(min_length=8,max_length=72)
    confirm_password:str
    @model_validator(mode='after')
    def passwords(self):
        if self.new_password!=self.confirm_password or len(self.new_password.encode())>72:raise ValueError('Mật khẩu không khớp hoặc vượt 72 byte')
        validate_new_password(self.new_password)
        return self
def digest(user_id,code):
    return hmac.new(settings.JWT_SECRET_KEY.encode(),(str(user_id)+':RESET_PASSWORD:'+code).encode(),hashlib.sha256).hexdigest()
async def lookup(db,value):
    return await db.scalar(select(User).where((User.username==value)|(User.email==value)|(User.phone_number==value)).with_for_update())
@router.post('/forgot-password')
async def forgot(payload:Identifier,db=Depends(get_db)):
    # Generic success prevents account enumeration. Never send OTP to caller-supplied destinations.
    message={'success':True,'message':'Nếu thông tin khớp tài khoản, mã OTP sẽ được gửi tới kênh đã đăng ký.','expires_in_minutes':15}
    user=await lookup(db,payload.identifier.strip())
    if not user:return message
    now=datetime.now(timezone.utc)
    old=(await db.execute(text("SELECT * FROM account_challenges WHERE user_id=:id AND purpose='RESET_PASSWORD'"),{'id':user.id})).mappings().first()
    if old and (now-old['issued_at']).total_seconds()<60:return message
    code=''.join(secrets.choice('0123456789') for _ in range(6))
    await db.execute(text("INSERT INTO account_challenges(user_id,purpose,digest,expires_at) VALUES(:id,'RESET_PASSWORD',:digest,:expiry) ON CONFLICT(user_id,purpose) DO UPDATE SET digest=EXCLUDED.digest,expires_at=EXCLUDED.expires_at,issued_at=now(),attempts=0,used=false"),{'id':user.id,'digest':digest(user.id,code),'expiry':now+timedelta(minutes=15)})
    # Commit only after delivery succeeds; failure does not invalidate the previously usable code.
    try:delivered=await deliver(user,code,'RESET_PASSWORD')
    except Exception:delivered=False
    if not delivered:
        await db.rollback();raise HTTPException(503,'Không gửi được OTP. Vui lòng thử lại sau.')
    await db.commit();return message
@router.post('/reset-password')
async def reset(payload:Reset,db=Depends(get_db)):
    user=await lookup(db,payload.identifier.strip())
    row=(await db.execute(text("SELECT * FROM account_challenges WHERE user_id=:id AND purpose='RESET_PASSWORD' FOR UPDATE"),{'id':user.id})).mappings().first() if user else None
    if not row or row['used'] or row['attempts']>=5 or row['expires_at']<=datetime.now(timezone.utc):raise HTTPException(400,'Mã OTP không đúng hoặc đã hết hạn')
    if not hmac.compare_digest(row['digest'],digest(user.id,payload.otp_code)):
        await db.execute(text("UPDATE account_challenges SET attempts=attempts+1 WHERE user_id=:id AND purpose='RESET_PASSWORD'"),{'id':user.id});await db.commit()
        raise HTTPException(400,'Mã OTP không đúng hoặc đã hết hạn')
    user.password_hash=get_password_hash(payload.new_password);user.token_version+=1
    await db.execute(update(UserRefreshToken).where(UserRefreshToken.user_id==user.id).values(is_revoked=True))
    await db.execute(text("UPDATE account_challenges SET used=true WHERE user_id=:id AND purpose='RESET_PASSWORD'"),{'id':user.id})
    await db.commit();return {'success':True,'message':'Đã đặt lại mật khẩu. Đăng nhập bằng mật khẩu mới.'}
class Profile(Input):
    grade:int|None=Field(default=None,ge=1,le=12)
    school_name:str=Field(default='',max_length=255)
    province_city:str=Field(min_length=2,max_length=100)
    referral_class_code:str=Field(default='',max_length=20)
    date_of_birth:date|None=None
    gender:Literal['MALE','FEMALE','OTHER']|None=None
    parent_contact:str=Field(default='',max_length=100)
    honorific:str=Field(default='',max_length=20)
    school_organization:str=Field(default='',max_length=255)
    teaching_grades:str=Field(default='',max_length=100)
    teacher_id_code:str=Field(default='',max_length=100)
    bio:str=Field(default='',max_length=2000)
    social_links:dict[str,str]=Field(default_factory=dict,max_length=5)
    @model_validator(mode='after')
    def validate_links(self):
        if self.date_of_birth and not date(1900,1,1)<=self.date_of_birth<=date.today():
            raise ValueError('Ngày sinh phải từ năm 1900 đến ngày hiện tại')
        clean={}
        for key,value in self.social_links.items():
            value=value.strip()
            if not value:continue
            try:
                url=urlsplit(value)
                valid=url.scheme in ('http','https') and bool(url.hostname) and not url.username and not url.password
                _=url.port
            except ValueError:
                valid=False
            if len(key)>50 or len(value)>2000 or not valid:
                raise ValueError('Liên kết mạng xã hội phải là URL http:// hoặc https:// hợp lệ')
            clean[key]=value
        self.social_links=clean
        return self
@router.get('/onboarding')
async def get_profile(user=Depends(get_current_user),db=Depends(get_db)):
    data=await db.scalar(text('SELECT profile_data FROM users WHERE id=:id'),{'id':user.id})
    return {'profile_completed':user.profile_completed,'profile':data or {}}
@router.post('/onboarding')
async def onboarding(payload:Profile,user=Depends(get_current_user),db=Depends(get_db)):
    if not user.is_verified:raise HTTPException(403,'Xác thực tài khoản trước')
    pending=await db.scalar(text("SELECT id FROM teacher_role_requests WHERE user_id=:id AND status='PENDING'"),{'id':user.id})
    if user.role=='TEACHER' or pending:
        if len(payload.school_organization.strip())<2:raise HTTPException(422,'Nhập đơn vị công tác')
    elif user.role=='STUDENT' and (payload.grade is None or len(payload.school_name.strip())<2):raise HTTPException(422,'Nhập khối và trường học')
    if payload.date_of_birth and payload.date_of_birth>date.today():raise HTTPException(422,'Ngày sinh không hợp lệ')
    assigned=None
    await db.execute(select(User.id).where(User.id==user.id).with_for_update())
    if payload.referral_class_code:
        from src.models.entities import Classroom,ClassroomStudent
        from src.models.school import ClassJoinRequest
        if user.role!='STUDENT' or pending:raise HTTPException(403,'Mã lớp chỉ dùng cho học sinh')
        room=await db.scalar(select(Classroom).where(Classroom.class_code==payload.referral_class_code.strip().upper()))
        if not room or room.grade!=payload.grade:raise HTTPException(422,'Mã lớp không hợp lệ hoặc không cùng khối')
        member=await db.scalar(select(ClassroomStudent).where(ClassroomStudent.classroom_id==room.id,ClassroomStudent.student_id==user.id,ClassroomStudent.is_active.is_(True)))
        row=await db.scalar(select(ClassJoinRequest).where(ClassJoinRequest.classroom_id==room.id,ClassJoinRequest.student_id==user.id).with_for_update())
        if not member:
            if not row:db.add(ClassJoinRequest(student_id=user.id,classroom_id=room.id))
            else:row.status='PENDING'
        assigned=room.name
    if pending:
        await db.execute(text("UPDATE teacher_role_requests SET school_name=:school WHERE user_id=:id AND status='PENDING'"),{'school':payload.school_organization,'id':user.id})
    await db.execute(text('UPDATE users SET profile_data=CAST(:data AS jsonb),profile_updated_at=now() WHERE id=:id'),{'id':user.id,'data':json.dumps(payload.model_dump(mode='json'))})
    user.profile_completed=True;await db.commit()
    return {'success':True,'profile_completed':True,'message':'Đã hoàn tất hồ sơ','class_join_status':'PENDING' if assigned else None,'classroom':assigned}

