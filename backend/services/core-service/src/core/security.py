import bcrypt
from datetime import datetime, timedelta, timezone
from typing import Optional, Union, Any, List
from uuid import UUID, uuid4
from fastapi import Depends, HTTPException, status, Header, Request
from fastapi.security import HTTPBearer, HTTPAuthorizationCredentials
from jose import jwt, JWTError
from passlib.context import CryptContext
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from src.core.config import settings
from src.core.database import get_db
from src.models.entities import User

# Khởi tạo đối tượng mã hóa bcrypt
pwd_context = CryptContext(schemes=["bcrypt"], deprecated="auto")

# HTTP Bearer Token security scheme
security_bearer = HTTPBearer(auto_error=False)

def verify_password(plain_password: str, hashed_password: str) -> bool:
    """Kiểm tra mật khẩu nhập vào khớp với mật khẩu đã băm"""
    try:
        return bcrypt.checkpw(plain_password.encode("utf-8"), hashed_password.encode("utf-8"))
    except Exception:
        try:
            return pwd_context.verify(plain_password, hashed_password)
        except Exception:
            return False

def validate_new_password(password: str) -> str:
    if len(password)<8 or len(password.encode('utf-8'))>72:
        raise ValueError('Mật khẩu cần từ 8 ký tự và tối đa 72 byte UTF-8')
    if len(set(password.casefold()))<3 or password.casefold() in {
        '12345678','123456789','1234567890','abcdefgh','qwertyui','qwerty123','password','password123',
    }:
        raise ValueError('Mật khẩu quá dễ đoán; không dùng chuỗi lặp, dãy số hoặc mật khẩu phổ biến')
    return password


def get_password_hash(password: str) -> str:
    """Băm mật khẩu sử dụng bcrypt"""
    try:
        return bcrypt.hashpw(password.encode("utf-8"), bcrypt.gensalt(rounds=12)).decode("utf-8")
    except Exception:
        return pwd_context.hash(password)

def create_access_token(subject: Union[str, Any], expires_delta: Optional[timedelta] = None, token_version:int=0) -> str:
    """Tạo Access Token JWT ngắn hạn"""
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(minutes=settings.ACCESS_TOKEN_EXPIRE_MINUTES)
    
    to_encode = {"exp": expire, "sub": str(subject), "type": "access", "ver":token_version,"jti":str(uuid4())}
    encoded_jwt = jwt.encode(to_encode, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)
    return encoded_jwt

def create_refresh_token(subject: Union[str, Any], expires_delta: Optional[timedelta] = None) -> str:
    """Tạo Refresh Token JWT dài hạn"""
    if expires_delta:
        expire = datetime.now(timezone.utc) + expires_delta
    else:
        expire = datetime.now(timezone.utc) + timedelta(days=settings.REFRESH_TOKEN_EXPIRE_DAYS)
        
    to_encode = {"exp": expire, "sub": str(subject), "type": "refresh", "jti":str(uuid4())}
    encoded_jwt = jwt.encode(to_encode, settings.JWT_SECRET_KEY, algorithm=settings.JWT_ALGORITHM)
    return encoded_jwt

def decode_token(token: str) -> Optional[dict]:
    """Giải mã và kiểm tra tính hợp lệ của token"""
    try:
        payload = jwt.decode(token, settings.JWT_SECRET_KEY, algorithms=[settings.JWT_ALGORITHM])
        return payload
    except Exception:
        return None

async def get_current_user(
    request: Request,
    credentials: Optional[HTTPAuthorizationCredentials] = Depends(security_bearer),
    db: AsyncSession = Depends(get_db)
) -> User:
    """Dependency trích xuất và xác thực User từ Bearer Token."""
    credentials_exception = HTTPException(
        status_code=status.HTTP_401_UNAUTHORIZED,
        detail="Phiên đăng nhập không hợp lệ hoặc đã hết hạn",
        headers={"WWW-Authenticate": "Bearer"},
    )
    if not credentials:
        raise credentials_exception

    token = credentials.credentials
    payload = decode_token(token)
    if not payload or payload.get("type") != "access":
        raise credentials_exception

    user_id_str = payload.get("sub")
    if not user_id_str:
        raise credentials_exception

    try:
        user_uuid = UUID(user_id_str)
    except (ValueError, TypeError, AttributeError):
        raise credentials_exception

    result = await db.execute(select(User).where(User.id == user_uuid))
    user = result.scalars().first()

    if not user:
        raise credentials_exception
    if payload.get('ver',0) != user.token_version:
        raise credentials_exception
    if not user.is_active or user.status == "LOCKED":
        raise HTTPException(
            status_code=status.HTTP_403_FORBIDDEN,
            detail="Tài khoản này đã bị khóa hoặc ngừng hoạt động"
        )
    from src.services.feature_access import enforce
    await enforce(db,user,request)
    return user

def require_role(allowed_roles: Union[List[str], str, tuple]):
    if isinstance(allowed_roles, str):
        roles_list = [allowed_roles]
    else:
        roles_list = list(allowed_roles)
    """RBAC Guard: Chỉ cho phép các vai trò được chỉ định."""
    async def role_checker(current_user: User = Depends(get_current_user), db: AsyncSession = Depends(get_db), active: Optional[str] = Header(None,alias='X-Active-Role')) -> User:
        user_role = (current_user.role or "").upper()
        from src.services.workspaces import validate_workspace
        workspace=active or ('SUBJECT_TEACHER' if user_role=='TEACHER' else user_role)
        await validate_workspace(db,current_user,workspace)
        if active:
            user_role='TEACHER' if active=='SUBJECT_TEACHER' else active
        allowed = [r.upper() for r in roles_list]
        if user_role not in allowed:
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Bạn không có quyền thực hiện thao tác này. Yêu cầu một trong các quyền: {', '.join(roles_list)}"
            )
        return current_user
    return role_checker

def require_permission(permission_key: str):
    """Guard kiểm tra cờ quyền chi tiết trong permissions JSON."""
    async def permission_checker(current_user: User = Depends(get_current_user),db: AsyncSession=Depends(get_db),active: Optional[str]=Header(None,alias='X-Active-Role')) -> User:
        if active:
            from src.services.workspaces import validate_workspace
            await validate_workspace(db,current_user,active)
            expected='SUBJECT_TEACHER' if current_user.role=='TEACHER' else current_user.role
            if active!=expected:raise HTTPException(403,'Chuyển sang không gian được cấp quyền thao tác này')
        if (current_user.role or "").upper() == "ADMIN":
            return current_user
        perms = current_user.permissions or {}
        if not perms.get(permission_key, False):
            raise HTTPException(
                status_code=status.HTTP_403_FORBIDDEN,
                detail=f"Tài khoản của bạn chưa được cấp quyền: {permission_key}"
            )
        return current_user
    return permission_checker
