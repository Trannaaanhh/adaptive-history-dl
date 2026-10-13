from datetime import datetime, timedelta, timezone
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import or_, select, update
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.config import settings
from src.core.database import get_db
from src.core.security import create_access_token, create_refresh_token, decode_token, get_current_user, get_password_hash, hash_token, require_roles, verify_password
from src.models.entities import Classroom, ClassroomStudent, User, UserRefreshToken
from src.schemas.dtos import AdminUserCreate, AdminUserUpdate, ChangePasswordRequest, RefreshRequest, TokenResponse, UserCreate, UserLogin, UserResponse

router = APIRouter(prefix="/auth", tags=["Authentication & RBAC"])


async def issue_tokens(user: User, db: AsyncSession) -> dict:
    access = create_access_token(str(user.id))
    refresh = create_refresh_token(str(user.id))
    db.add(UserRefreshToken(user_id=user.id, token_hash=hash_token(refresh), expires_at=datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)))
    await db.commit()
    return {"access_token": access, "refresh_token": refresh, "token_type": "bearer", "user": user}


@router.post("/register", response_model=UserResponse, status_code=201)
async def register(payload: UserCreate, db: AsyncSession = Depends(get_db)):
    classroom = (await db.execute(select(Classroom).where(Classroom.class_code == payload.class_code))).scalar_one_or_none()
    if not classroom:
        raise HTTPException(400, "Mã lớp không hợp lệ")
    user = User(username=payload.username.strip(), email=payload.email.lower(), full_name=payload.full_name.strip(), password_hash=get_password_hash(payload.password), role="STUDENT", status="ACTIVE")
    db.add(user)
    try:
        await db.flush()
        db.add(ClassroomStudent(classroom_id=classroom.id, student_id=user.id))
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(409, "Tên đăng nhập hoặc email đã tồn tại")
    await db.refresh(user)
    return user


@router.post("/login", response_model=TokenResponse)
async def login(payload: UserLogin, db: AsyncSession = Depends(get_db)):
    identifier = payload.username.strip()
    user = (await db.execute(select(User).where(or_(User.username == identifier, User.email == identifier.lower())))).scalar_one_or_none()
    if not user or not verify_password(payload.password, user.password_hash):
        raise HTTPException(401, "Sai tài khoản hoặc mật khẩu")
    if not user.is_active or user.status != "ACTIVE":
        raise HTTPException(403, "Tài khoản đã bị khóa hoặc ngừng hoạt động")
    return await issue_tokens(user, db)


@router.post("/refresh", response_model=TokenResponse)
async def refresh(payload: RefreshRequest, db: AsyncSession = Depends(get_db)):
    claims = decode_token(payload.refresh_token)
    if not claims or claims.get("type") != "refresh":
        raise HTTPException(401, "Refresh token không hợp lệ")
    try:
        user_id = UUID(claims["sub"])
    except (KeyError, ValueError, TypeError):
        raise HTTPException(401, "Refresh token không hợp lệ")
    record = (await db.execute(select(UserRefreshToken).where(UserRefreshToken.token_hash == hash_token(payload.refresh_token), UserRefreshToken.user_id == user_id, UserRefreshToken.is_revoked.is_(False)).with_for_update())).scalar_one_or_none()
    if not record or record.expires_at < datetime.now(timezone.utc):
        raise HTTPException(401, "Refresh token đã hết hiệu lực")
    user = await db.get(User, user_id)
    if not user or not user.is_active or user.status != "ACTIVE":
        raise HTTPException(401, "Tài khoản không hoạt động")
    record.is_revoked = True
    await db.flush()
    return await issue_tokens(user, db)


@router.post("/logout", status_code=204)
async def logout(payload: RefreshRequest, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    record = (await db.execute(select(UserRefreshToken).where(UserRefreshToken.token_hash == hash_token(payload.refresh_token), UserRefreshToken.user_id == user.id))).scalar_one_or_none()
    if record:
        record.is_revoked = True
        await db.commit()


@router.get("/me", response_model=UserResponse)
async def me(user: User = Depends(get_current_user)):
    return user


@router.post("/change-password", status_code=204)
async def change_password(payload: ChangePasswordRequest, user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db)):
    if not verify_password(payload.current_password, user.password_hash):
        raise HTTPException(400, "Mật khẩu hiện tại không đúng")
    user.password_hash = get_password_hash(payload.new_password)
    await db.execute(update(UserRefreshToken).where(UserRefreshToken.user_id == user.id).values(is_revoked=True))
    await db.commit()


@router.get("/users", response_model=list[UserResponse])
async def list_users(_: User = Depends(require_roles("ADMIN")), db: AsyncSession = Depends(get_db)):
    return (await db.execute(select(User).order_by(User.created_at.desc()))).scalars().all()


@router.post("/users", response_model=UserResponse, status_code=201)
async def create_user(payload: AdminUserCreate, _: User = Depends(require_roles("ADMIN")), db: AsyncSession = Depends(get_db)):
    if payload.role not in {"STUDENT", "TEACHER", "ADMIN"}:
        raise HTTPException(422, "Vai trò không hợp lệ")
    user = User(username=payload.username.strip(), email=payload.email.lower(), full_name=payload.full_name.strip(), role=payload.role, password_hash=get_password_hash(payload.password), status="ACTIVE")
    db.add(user)
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(409, "Tên đăng nhập hoặc email đã tồn tại")
    await db.refresh(user)
    return user


@router.patch("/users/{user_id}", response_model=UserResponse)
async def update_user(user_id: UUID, payload: AdminUserUpdate, actor: User = Depends(require_roles("ADMIN")), db: AsyncSession = Depends(get_db)):
    user = await db.get(User, user_id)
    if not user:
        raise HTTPException(404, "Không tìm thấy tài khoản")
    if payload.role is not None:
        if payload.role not in {"STUDENT", "TEACHER", "ADMIN"}:
            raise HTTPException(422, "Vai trò không hợp lệ")
        user.role = payload.role
    if payload.status is not None:
        if payload.status not in {"ACTIVE", "LOCKED", "INACTIVE"}:
            raise HTTPException(422, "Trạng thái không hợp lệ")
        user.status = payload.status
        user.is_active = payload.status == "ACTIVE"
    if user.id == actor.id and (user.role != "ADMIN" or user.status != "ACTIVE"):
        raise HTTPException(400, "Không thể tự bỏ quyền hoặc khóa tài khoản quản trị")
    await db.commit()
    await db.refresh(user)
    return user
