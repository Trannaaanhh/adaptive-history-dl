import hashlib
from datetime import datetime, timedelta, timezone
from typing import Optional
from uuid import UUID
from pydantic import BaseModel, Field
from fastapi import APIRouter, Depends, HTTPException, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from src.core.config import settings
from src.core.database import get_db
from src.core.security import (
    verify_password, get_password_hash, create_access_token, 
    create_refresh_token, decode_token, get_current_user
)
from src.models.entities import User, UserVerificationCode, UserRefreshToken
from src.schemas.dtos import (
    RegisterRequest, VerifyEmailRequest, ResendOtpRequest, 
    UserLogin, RefreshTokenRequest, TokenResponse, UserResponse
)
from src.services.email_service import generate_otp, send_registration_otp

router = APIRouter(prefix="/auth", tags=["Authentication & RBAC"])

def _hash_token(token: str) -> str:
    """Hash token for storage in database."""
    return hashlib.sha256(token.encode("utf-8")).hexdigest()

async def user_view(db,user):
    from src.services.workspaces import roles_for
    result=UserResponse.model_validate(user).model_dump()
    result['available_roles']=await roles_for(db,user)
    result['active_role']='SUBJECT_TEACHER' if user.role=='TEACHER' else user.role
    return result

@router.post("/register")
async def register(req: RegisterRequest, db: AsyncSession = Depends(get_db)):
    """Đăng ký tài khoản học sinh mới và gửi mã OTP qua Brevo Email."""
    if not settings.BREVO_API_KEY and not (settings.ENVIRONMENT == "development" and settings.DEV_ALLOW_DEFAULT_OTP):
        raise HTTPException(status_code=503, detail="Dịch vụ xác thực email chưa được cấu hình")
    result = await db.execute(
        select(User).where((User.username == req.username) | (User.email == req.email))
    )
    existing_user = result.scalars().first()
    if existing_user:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Tên đăng nhập hoặc Email này đã tồn tại trong hệ thống"
        )

    if req.requested_role=="TEACHER" and len(req.school_name.strip())<2:
        raise HTTPException(422,"Khai báo trường công tác để xin quyền giáo viên")
    hashed_pw = get_password_hash(req.password)
    user = User(
        username=req.username,
        email=req.email,
        password_hash=hashed_pw,
        full_name=req.full_name,
        role="PARENT" if req.requested_role=="PARENT" else "STUDENT",
        is_active=True,
        is_verified=False,
        permissions={},
        status="ACTIVE"
    )
    db.add(user)
    await db.flush()
    if req.requested_role=="TEACHER":
        from src.models.school import TeacherRoleRequest
        db.add(TeacherRoleRequest(user_id=user.id,school_name=req.school_name.strip(),introduction=req.introduction))
    await db.commit()
    await db.refresh(user)

    # Sinh mã OTP 6 số và lưu vào DB
    otp_code = generate_otp(6)
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=settings.EMAIL_VERIFICATION_EXPIRY_MINUTES)
    
    code_record = UserVerificationCode(
        user_id=user.id,
        code=otp_code,
        type="REGISTER_OTP",
        expires_at=expires_at,
        is_used=False
    )
    db.add(code_record)
    await db.commit()

    # Gửi email qua Brevo API (hoặc in ra terminal trong dev mode)
    if not send_registration_otp(user.email, user.full_name, otp_code):
        raise HTTPException(status_code=503, detail="Không gửi được email xác thực; vui lòng thử gửi lại mã")

    return {
        "success": True,
        "message": f"Mã xác thực 6 chữ số đã được gửi tới hòm thư {user.email}. Vui lòng nhập mã để kích hoạt tài khoản.",
        "email": user.email,
        "expires_in_minutes": settings.EMAIL_VERIFICATION_EXPIRY_MINUTES
    }

@router.post("/verify-email", response_model=TokenResponse)
async def verify_email(req: VerifyEmailRequest, db: AsyncSession = Depends(get_db)):
    """Xác thực mã OTP gửi qua Brevo, kích hoạt tài khoản và cấp JWT Token."""
    result = await db.execute(select(User).where(User.email == req.email))
    user = result.scalars().first()
    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy tài khoản với email này")

    # Kiểm tra mã OTP từ DB
    now = datetime.now(timezone.utc)
    is_valid_otp = False

    code_result = await db.execute(
        select(UserVerificationCode)
        .where(
            UserVerificationCode.user_id == user.id,
            UserVerificationCode.type == "REGISTER_OTP",
            UserVerificationCode.is_used == False,
            UserVerificationCode.expires_at > now
        )
        .order_by(UserVerificationCode.created_at.desc())
    )
    valid_code_row = code_result.scalars().first()
    if valid_code_row and valid_code_row.code == req.otp_code:
        is_valid_otp = True
        valid_code_row.is_used = True

    if not is_valid_otp:
        raise HTTPException(
            status_code=status.HTTP_400_BAD_REQUEST,
            detail="Mã xác thực không đúng hoặc đã hết hạn. Vui lòng kiểm tra lại hoặc yêu cầu gửi mã mới."
        )

    # Kích hoạt tài khoản
    user.is_verified = True
    user.is_active = True
    user.status = "ACTIVE"
    await db.commit()
    await db.refresh(user)

    # Cấp phát Tokens
    access_token = create_access_token(subject=str(user.id),token_version=user.token_version)
    refresh_token = create_refresh_token(subject=str(user.id))

    # Lưu refresh token vào DB
    rt_record = UserRefreshToken(
        user_id=user.id,
        token_hash=_hash_token(refresh_token),
        expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        is_revoked=False
    )
    db.add(rt_record)
    await db.commit()

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "user": await user_view(db,user)
    }

@router.post("/resend-otp")
async def resend_otp(req: ResendOtpRequest, db: AsyncSession = Depends(get_db)):
    """Gửi lại mã xác thực OTP mới qua Brevo."""
    if not settings.BREVO_API_KEY and not (settings.ENVIRONMENT == "development" and settings.DEV_ALLOW_DEFAULT_OTP):
        raise HTTPException(status_code=503, detail="Dịch vụ xác thực email chưa được cấu hình")
    result = await db.execute(select(User).where(User.email == req.email))
    user = result.scalars().first()
    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy tài khoản với email này")
    if user.is_verified:
        return {"success": True, "message": "Tài khoản của bạn đã được xác thực trước đó, vui lòng đăng nhập."}

    # Hủy các mã OTP cũ chưa dùng
    old_codes = await db.execute(
        select(UserVerificationCode).where(
            UserVerificationCode.user_id == user.id,
            UserVerificationCode.is_used == False
        )
    )
    for code_row in old_codes.scalars().all():
        code_row.is_used = True

    # Tạo mã mới
    new_otp = generate_otp(6)
    expires_at = datetime.now(timezone.utc) + timedelta(minutes=settings.EMAIL_VERIFICATION_EXPIRY_MINUTES)
    
    code_record = UserVerificationCode(
        user_id=user.id,
        code=new_otp,
        type="REGISTER_OTP",
        expires_at=expires_at,
        is_used=False
    )
    db.add(code_record)
    await db.commit()

    if not send_registration_otp(user.email, user.full_name, new_otp):
        raise HTTPException(status_code=503, detail="Không gửi được email xác thực; vui lòng thử lại")

    return {
        "success": True,
        "message": f"Mã xác thực mới đã được gửi tới {user.email}.",
        "expires_in_minutes": settings.EMAIL_VERIFICATION_EXPIRY_MINUTES
    }

@router.post("/login", response_model=TokenResponse)
async def login(credentials: UserLogin, db: AsyncSession = Depends(get_db)):
    """Đăng nhập bằng username hoặc email, trả về JWT Token và thông tin User."""
    result = await db.execute(
        select(User).where(
            (User.username == credentials.username) | (User.email == credentials.username)
        )
    )
    user = result.scalars().first()
    if not user or not verify_password(credentials.password, user.password_hash):
        raise HTTPException(
            status_code=status.HTTP_401_UNAUTHORIZED,
            detail="Tên đăng nhập hoặc mật khẩu không chính xác"
        )

    if not user.is_verified:
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tài khoản chưa được xác thực email. Vui lòng xác thực mã OTP gửi tới email của bạn."
        )

    if not user.is_active or user.status == "LOCKED":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tài khoản này hiện đang bị tạm khóa hoặc ngừng hoạt động. Vui lòng liên hệ quản trị viên."
        )

    access_token = create_access_token(subject=str(user.id),token_version=user.token_version)
    refresh_token = create_refresh_token(subject=str(user.id))

    # Lưu Refresh Token vào DB
    rt_record = UserRefreshToken(
        user_id=user.id,
        token_hash=_hash_token(refresh_token),
        expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        is_revoked=False
    )
    db.add(rt_record)
    await db.commit()

    return {
        "access_token": access_token,
        "refresh_token": refresh_token,
        "token_type": "bearer",
        "user": await user_view(db,user)
    }

@router.post("/refresh", response_model=TokenResponse)
async def refresh_tokens(req: RefreshTokenRequest, db: AsyncSession = Depends(get_db)):
    """Refresh Token Rotation: Đổi Refresh Token lấy cặp Token mới."""
    payload = decode_token(req.refresh_token)
    if not payload or payload.get("type") != "refresh":
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token không hợp lệ hoặc đã hết hạn")

    user_id = payload.get("sub")
    try:user_uuid=UUID(user_id)
    except (ValueError,TypeError,AttributeError):raise HTTPException(401,'Refresh token không hợp lệ')
    await db.execute(select(User.id).where(User.id==user_uuid).with_for_update())
    token_hash = _hash_token(req.refresh_token)

    # Kiểm tra token trong database
    rt_result = await db.execute(
        select(UserRefreshToken).where(
            UserRefreshToken.token_hash == token_hash,
            UserRefreshToken.user_id == user_uuid,
            UserRefreshToken.is_revoked == False
        ).with_for_update()
    )
    rt_record = rt_result.scalars().first()
    if not rt_record or rt_record.expires_at < datetime.now(timezone.utc):
        raise HTTPException(status_code=status.HTTP_401_UNAUTHORIZED, detail="Refresh token đã bị thu hồi hoặc hết hạn")

    # Thu hồi token cũ (Rotation)
    rt_record.is_revoked = True

    # Lấy thông tin user
    user_result = await db.execute(select(User).where(User.id == UUID(user_id)))
    user = user_result.scalars().first()
    if not user or not user.is_active or user.status == "LOCKED":
        raise HTTPException(status_code=status.HTTP_403_FORBIDDEN, detail="Tài khoản không hoạt động")

    # Tạo cặp token mới
    new_access_token = create_access_token(subject=str(user.id),token_version=user.token_version)
    new_refresh_token = create_refresh_token(subject=str(user.id))

    new_rt = UserRefreshToken(
        user_id=user.id,
        token_hash=_hash_token(new_refresh_token),
        expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS),
        is_revoked=False
    )
    db.add(new_rt)
    await db.commit()

    return {
        "access_token": new_access_token,
        "refresh_token": new_refresh_token,
        "token_type": "bearer",
        "user": await user_view(db,user)
    }

@router.get("/me", response_model=UserResponse)
async def get_me(current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    """Lấy thông tin người dùng hiện tại đang đăng nhập."""
    return await user_view(db,current_user)

@router.post("/logout")
async def logout(
    current_user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db)
):
    """Đăng xuất và thu hồi các refresh token đang hoạt động của người dùng."""
    user=(await db.execute(select(User).where(User.id==current_user.id).with_for_update())).scalar_one()
    user.token_version+=1
    records = await db.execute(
        select(UserRefreshToken).where(
            UserRefreshToken.user_id == current_user.id,
            UserRefreshToken.is_revoked == False
        )
    )
    for rt in records.scalars().all():
        rt.is_revoked = True
    await db.commit()
    return {"success": True, "message": "Đăng xuất thành công"}


class ProfileInput(BaseModel):
    full_name:str=Field(min_length=1,max_length=100)


@router.put('/profile',response_model=UserResponse)
async def update_profile(payload:ProfileInput,user:User=Depends(get_current_user),db:AsyncSession=Depends(get_db)):
    if not payload.full_name.strip():raise HTTPException(422,'Họ tên không được trống')
    user.full_name=payload.full_name.strip()
    await db.commit();await db.refresh(user)
    return user


class PasswordInput(BaseModel):
    current_password:str=Field(min_length=1,max_length=200)
    new_password:str=Field(min_length=8,max_length=72)


@router.post('/change-password')
async def change_password(payload:PasswordInput,user:User=Depends(get_current_user),db:AsyncSession=Depends(get_db)):
    user=(await db.execute(select(User).where(User.id==user.id).with_for_update())).scalar_one()
    if not verify_password(payload.current_password,user.password_hash):raise HTTPException(400,'Mật khẩu hiện tại chưa đúng')
    if len(payload.new_password.encode('utf-8'))>72:raise HTTPException(422,'Mật khẩu mới tối đa 72 byte UTF-8')
    if verify_password(payload.new_password,user.password_hash):raise HTTPException(422,'Mật khẩu mới phải khác mật khẩu hiện tại')
    user.password_hash=get_password_hash(payload.new_password);user.token_version+=1
    records=(await db.execute(select(UserRefreshToken).where(UserRefreshToken.user_id==user.id,UserRefreshToken.is_revoked.is_(False)))).scalars().all()
    for record in records:record.is_revoked=True
    await db.commit()
    return {'success':True,'reauthentication_required':True}


@router.get('/sessions')
async def sessions(user:User=Depends(get_current_user),db:AsyncSession=Depends(get_db)):
    rows=(await db.execute(select(UserRefreshToken).where(UserRefreshToken.user_id==user.id,
        UserRefreshToken.is_revoked.is_(False),UserRefreshToken.expires_at>datetime.now(timezone.utc))
        .order_by(UserRefreshToken.created_at.desc()))).scalars().all()
    return [{'id':str(r.id),'device_info':r.device_info,'created_at':r.created_at,'expires_at':r.expires_at} for r in rows]
