from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from src.core.database import get_db
from src.core.security import require_role
from src.models.entities import User
from src.schemas.dtos import UserResponse, UpdateUserRoleRequest

router = APIRouter(prefix="/admin", tags=["Admin User Management & RBAC"])

@router.get("/users", response_model=List[UserResponse])
async def list_users(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    search: Optional[str] = None,
    role: Optional[str] = None,
    user_status: Optional[str] = None,
    current_admin: User = Depends(require_role(["ADMIN"])),
    db: AsyncSession = Depends(get_db)
):
    """Admin lấy danh sách người dùng, lọc theo role, trạng thái hoặc từ khóa tìm kiếm."""
    stmt = select(User).order_by(User.created_at.desc())

    if role and role.upper() != "ALL":
        stmt = stmt.where(User.role == role.upper())

    if user_status and user_status.upper() != "ALL":
        stmt = stmt.where(User.status == user_status.upper())

    if search:
        search_pattern = f"%{search.strip()}%"
        stmt = stmt.where(
            (User.username.ilike(search_pattern)) | 
            (User.email.ilike(search_pattern)) | 
            (User.full_name.ilike(search_pattern))
        )

    stmt = stmt.offset(skip).limit(limit)
    result = await db.execute(stmt)
    return result.scalars().all()

@router.put("/users/{user_id}/role", response_model=UserResponse)
async def update_user_role_and_permissions(
    user_id: UUID,
    req: UpdateUserRoleRequest,
    current_admin: User = Depends(require_role(["ADMIN"])),
    db: AsyncSession = Depends(get_db)
):
    """Admin phân quyền: Đổi role, cập nhật cờ permissions và trạng thái hoạt động."""
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalars().first()
    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng này")

    # Không cho phép tự hạ quyền của chính mình nếu là admin duy nhất
    if user.id == current_admin.id and req.role != "ADMIN":
        raise HTTPException(status_code=400, detail="Không thể tự hạ quyền của tài khoản Admin đang đăng nhập")

    user.role = req.role.upper()
    if req.permissions is not None:
        user.permissions = req.permissions
    if req.status:
        user.status = req.status.upper()
        user.is_active = (user.status == "ACTIVE")

    await db.commit()
    await db.refresh(user)
    return user

@router.post("/users/{user_id}/toggle-status", response_model=UserResponse)
async def toggle_user_status(
    user_id: UUID,
    current_admin: User = Depends(require_role(["ADMIN"])),
    db: AsyncSession = Depends(get_db)
):
    """Admin khóa hoặc mở khóa tài khoản người dùng."""
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalars().first()
    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng")

    if user.id == current_admin.id:
        raise HTTPException(status_code=400, detail="Không thể tự khóa tài khoản của chính mình")

    if user.status == "ACTIVE":
        user.status = "LOCKED"
        user.is_active = False
    else:
        user.status = "ACTIVE"
        user.is_active = True

    await db.commit()
    await db.refresh(user)
    return user
