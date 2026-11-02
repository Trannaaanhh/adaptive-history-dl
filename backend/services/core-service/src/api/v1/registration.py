"""Progressive registration, preserving legacy email payloads."""
import hashlib,hmac,secrets
from datetime import datetime,timedelta,timezone
from typing import Literal
from fastapi import APIRouter,Depends,HTTPException
from pydantic import BaseModel,EmailStr,Field,model_validator
from sqlalchemy import select,text
from sqlalchemy.exc import IntegrityError
from src.core.database import get_db
from src.core.config import settings
from src.core.security import get_password_hash,create_access_token,create_refresh_token
from src.models.entities import User,UserRefreshToken
from src.services.otp_delivery import deliver,normalize_phone
router=APIRouter(prefix='/auth',tags=['Registration'])
class Register(BaseModel):
    username:str=Field(min_length=3,max_length=50,pattern=r'^[A-Za-z0-9_]+$')
    email:EmailStr|None=None
    phone_number:str|None=None
    full_name:str=Field(min_length=2,max_length=100)
    password:str=Field(min_length=8,max_length=72)
    confirm_password:str|None=None
    requested_role:Literal['STUDENT','TEACHER','PARENT']='STUDENT'
    school_name:str=Field(default='',max_length=200)
    introduction:str=Field(default='',max_length=2000)
    @model_validator(mode='after')
    def validate_input(self):
        if not self.email and not self.phone_number:raise ValueError('Cần email hoặc số điện thoại nhận OTP')
        if self.phone_number:self.phone_number=normalize_phone(self.phone_number)
        if len(self.password.encode())>72 or (self.confirm_password is not None and self.confirm_password!=self.password):raise ValueError('Mật khẩu không khớp hoặc vượt 72 byte')
        return self
class Identify(BaseModel):
    email:EmailStr|None=None
    identifier:str|None=Field(default=None,max_length=100)
    @model_validator(mode='after')
    def required(self):
        if not self.email and not self.identifier:raise ValueError('Nhập định danh')
        return self
class Verify(Identify):
    otp_code:str=Field(pattern=r'^\d{6}$')
def digest(uid,code):return hmac.new(settings.JWT_SECRET_KEY.encode(),(str(uid)+':REGISTER_OTP:'+code).encode(),hashlib.sha256).hexdigest()
async def find(db,req):
    value=str(req.email or req.identifier).strip()
    if value.startswith('+84') or (len(value)==10 and value.isdecimal()):
        try:value=normalize_phone(value)
        except ValueError:pass
    return await db.scalar(select(User).where((User.email==value)|(User.phone_number==value)|(User.username==value)).with_for_update())
async def issue(db,user):
    old=(await db.execute(text('SELECT * FROM registration_challenges WHERE user_id=:id'),{'id':user.id})).mappings().first()
    if old and (datetime.now(timezone.utc)-old['issued_at']).total_seconds()<60:raise HTTPException(429,'Chờ 60 giây trước khi gửi lại mã')
    code=''.join(secrets.choice('0123456789') for _ in range(6))
    try:sent=await deliver(user,code,'REGISTER_OTP')
    except Exception:sent=False
    if not sent:raise HTTPException(503,'Kênh OTP chưa sẵn sàng hoặc gửi thất bại. Vui lòng thử lại.')
    await db.execute(text('INSERT INTO registration_challenges(user_id,digest,expires_at) VALUES(:id,:hash,:expiry) ON CONFLICT(user_id) DO UPDATE SET digest=EXCLUDED.digest,expires_at=EXCLUDED.expires_at,issued_at=now(),attempts=0,used=false'),{'id':user.id,'hash':digest(user.id,code),'expiry':datetime.now(timezone.utc)+timedelta(minutes=15)})
    await db.execute(text("UPDATE user_verification_codes SET is_used=true WHERE user_id=:id AND type='REGISTER_OTP'"),{'id':user.id})
@router.post('/register')
async def register(req:Register,db=Depends(get_db)):
    user=User(username=req.username,email=str(req.email) if req.email else None,phone_number=req.phone_number,full_name=req.full_name,password_hash=get_password_hash(req.password),role='PARENT' if req.requested_role=='PARENT' else 'STUDENT',profile_completed=False,is_verified=False,is_active=True,status='ACTIVE',permissions={})
    try:
        db.add(user);await db.flush()
        if req.requested_role=='TEACHER':
            from src.models.school import TeacherRoleRequest
            db.add(TeacherRoleRequest(user_id=user.id,school_name=req.school_name.strip() or 'Chờ khai báo đơn vị công tác',introduction=req.introduction))
        await issue(db,user);await db.commit()
    except IntegrityError:
        await db.rollback();raise HTTPException(409,'Tên đăng nhập hoặc kênh liên hệ đã được sử dụng')
    return {'success':True,'identifier':user.email or user.phone_number,'email':user.email,'expires_in_minutes':15,'message':'Mã OTP đã được gửi tới kênh đăng ký.'}
@router.post('/resend-otp')
async def resend(req:Identify,db=Depends(get_db)):
    user=await find(db,req)
    if not user or user.is_verified: return {'success':True,'message':'Nếu tài khoản chưa xác thực, mã sẽ được gửi.'}
    await issue(db,user);await db.commit();return {'success':True,'message':'Đã gửi lại mã OTP'}
@router.post('/verify-email')
async def verify(req:Verify,db=Depends(get_db)):
    user=await find(db,req)
    if not user or not user.is_active or user.status!='ACTIVE':raise HTTPException(400,'Mã không hợp lệ hoặc tài khoản không khả dụng')
    row=(await db.execute(text('SELECT * FROM registration_challenges WHERE user_id=:id FOR UPDATE'),{'id':user.id})).mappings().first()
    if row:
        if row['used'] or row['attempts']>=5 or row['expires_at']<=datetime.now(timezone.utc):raise HTTPException(400,'Mã đã dùng, hết hạn hoặc hết lượt thử')
        if not hmac.compare_digest(row['digest'],digest(user.id,req.otp_code)):
            await db.execute(text('UPDATE registration_challenges SET attempts=attempts+1 WHERE user_id=:id'),{'id':user.id});await db.commit();raise HTTPException(400,'Mã không đúng')
        await db.execute(text('UPDATE registration_challenges SET used=true WHERE user_id=:id'),{'id':user.id})
    else:
        # Existing unexpired codes remain usable once; migrate users by resend for hashed challenges.
        from src.models.entities import UserVerificationCode
        legacy=await db.scalar(select(UserVerificationCode).where(UserVerificationCode.user_id==user.id,UserVerificationCode.type=='REGISTER_OTP',UserVerificationCode.is_used.is_(False),UserVerificationCode.expires_at>datetime.now(timezone.utc)).order_by(UserVerificationCode.created_at.desc()).with_for_update())
        if not legacy or not hmac.compare_digest(legacy.code,req.otp_code):raise HTTPException(400,'Mã không đúng hoặc hết hạn; yêu cầu gửi mã mới')
        legacy.is_used=True
    user.is_verified=True
    access=create_access_token(subject=str(user.id),token_version=user.token_version);refresh=create_refresh_token(subject=str(user.id))
    db.add(UserRefreshToken(user_id=user.id,token_hash=hashlib.sha256(refresh.encode()).hexdigest(),expires_at=datetime.now(timezone.utc)+timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),is_revoked=False))
    await db.commit()
    from src.api.v1.auth import user_view
    return {'access_token':access,'refresh_token':refresh,'token_type':'bearer','user':await user_view(db,user)}

