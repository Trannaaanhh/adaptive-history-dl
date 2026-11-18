from src.services.workspace_grants import feature_user, native_admin
from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from src.core.database import get_db
from src.core.security import require_role
from src.models.entities import User
from src.schemas.dtos import UserResponse, UpdateUserRoleRequest

router = APIRouter(
    prefix="/admin",
    tags=["Admin User Management & RBAC"],
    dependencies=[Depends(require_role(["ADMIN"]))],
)

operations_router=APIRouter(prefix='/admin',tags=['Operations'])
users_router=APIRouter(prefix='/admin',tags=['Delegated account status'])

@users_router.get("/users", response_model=List[UserResponse])
async def list_users(
    skip: int = Query(0, ge=0),
    limit: int = Query(50, ge=1, le=100),
    search: Optional[str] = None,
    role: Optional[str] = None,
    user_status: Optional[str] = None,
    current_admin: User = Depends(feature_user('users')),
    db: AsyncSession = Depends(get_db)
):
    """Admin lấy danh sách người dùng trực tiếp từ CSDL PostgreSQL."""
    stmt = select(User).order_by(User.created_at.desc())
    if not native_admin(current_admin):stmt=stmt.where(User.role!='ADMIN')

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
    if user.id == current_admin.id and req.status and req.status!='ACTIVE':
        raise HTTPException(400,'Không thể tự khóa hoặc ngừng hoạt động tài khoản quản trị đang đăng nhập')

    before=(user.role,user.permissions,user.status,user.is_active)
    user.role = req.role.upper()
    if req.permissions is not None:
        user.permissions = req.permissions
    if req.status:
        user.status = req.status.upper()
        user.is_active = (user.status == "ACTIVE")

    if before!=(user.role,user.permissions,user.status,user.is_active):
        from src.services.notification_events import account_changed
        await account_changed(db,user,current_admin)
    await db.commit()
    await db.refresh(user)
    return user

@users_router.post("/users/{user_id}/toggle-status", response_model=UserResponse)
async def toggle_user_status(
    user_id: UUID,
    current_admin: User = Depends(feature_user('users')),
    db: AsyncSession = Depends(get_db)
):
    """Admin khóa hoặc mở khóa tài khoản người dùng."""
    result = await db.execute(select(User).where(User.id == user_id))
    user = result.scalars().first()
    if not user:
        raise HTTPException(status_code=404, detail="Không tìm thấy người dùng")

    if user.role=='ADMIN' and not native_admin(current_admin):
        raise HTTPException(403,'Chỉ ADMIN gốc được thay đổi tài khoản quản trị')

    if user.id == current_admin.id:
        raise HTTPException(status_code=400, detail="Không thể tự khóa tài khoản của chính mình")

    if user.status == "ACTIVE":
        user.status = "LOCKED"
        user.is_active = False
    else:
        user.status = "ACTIVE"
        user.is_active = True

    from src.services.notification_events import account_changed
    await account_changed(db,user,current_admin)
    await db.commit()
    await db.refresh(user)
    return user

@operations_router.get("/audit-logs")
async def list_audit_logs(
    limit: int = Query(50, ge=1, le=200),
    current_admin: User = Depends(feature_user('operations')),
    db: AsyncSession = Depends(get_db)
):
    """Lấy danh sách nhật ký kiểm toán hệ thống từ CSDL."""
    from src.models.entities import SystemAuditLog
    res = await db.execute(
        select(SystemAuditLog).order_by(SystemAuditLog.created_at.desc()).limit(limit)
    )
    logs = res.scalars().all()
    return [
        {
            "id": str(l.id),
            "action": l.action,
            "endpoint": l.endpoint,
            "ip_address": l.ip_address,
            "response_time_ms": l.response_time_ms,
            "status_code": l.status_code,
            "created_at": l.created_at.strftime("%Y-%m-%d %H:%M:%S") if l.created_at else ""
        }
        for l in logs
    ]

@operations_router.get("/guardrails")
async def list_guardrails(current_admin: User = Depends(feature_user('operations')), db: AsyncSession = Depends(get_db)):
    """Lấy danh sách các luật kiểm duyệt dữ liệu lịch sử từ CSDL."""
    from src.models.entities import ContentSafetyRule
    res = await db.execute(select(ContentSafetyRule))
    rules = res.scalars().all()
    return [
        {
            "id": str(r.id),
            "rule_name": r.rule_name,
            "category": r.category,
            "canonical_source": r.canonical_source,
            "is_active": r.is_active
        }
        for r in rules
    ]

@operations_router.get("/system-stats")
async def get_system_stats(current_admin: User = Depends(feature_user('operations')), db: AsyncSession = Depends(get_db)):
    """Lấy chỉ số hoạt động thời gian thực của hệ thống."""
    import time
    import httpx
    from redis.asyncio import Redis
    from src.core.config import settings
    from src.models.entities import User, Question, CATSession
    from sqlalchemy import func
    started = time.perf_counter()
    user_count = (await db.execute(select(func.count(User.id)))).scalar() or 0
    q_count = (await db.execute(select(func.count(Question.id)))).scalar() or 0
    cat_count = (await db.execute(select(func.count(CATSession.id)))).scalar() or 0
    redis_status = "UNAVAILABLE"
    try:
        async with Redis.from_url(settings.REDIS_URL, socket_connect_timeout=2, socket_timeout=2) as redis:
            redis_status = "CONNECTED" if await redis.ping() else "UNAVAILABLE"
    except Exception:
        pass
    ai_status = "UNAVAILABLE"
    model_metadata = None
    try:
        async with httpx.AsyncClient(timeout=3.0) as client:
            ready = await client.get(f"{settings.AI_ENGINE_URL.rstrip('/')}/ready", headers={'X-Studio-Token': settings.STUDIO_INTERNAL_TOKEN})
            if ready.status_code == 200:
                ai_status = "READY"
                info = await client.get(f"{settings.AI_ENGINE_URL.rstrip('/')}/kt/model-info", headers={'X-Studio-Token': settings.STUDIO_INTERNAL_TOKEN})
                if info.status_code == 200:
                    model_metadata = info.json().get("metadata")
    except Exception:
        pass

    return {
        "status": "HEALTHY" if redis_status == "CONNECTED" and ai_status == "READY" else "DEGRADED",
        "total_users": user_count,
        "total_questions": q_count,
        "total_cat_sessions": cat_count,
        "api_latency_ms": round((time.perf_counter() - started) * 1000, 2),
        "uptime_percent": None,
        "model_metadata": model_metadata,
        "active_services": {
            "postgres": "CONNECTED",
            "redis": redis_status,
            "ai_engine": ai_status
        }
    }

