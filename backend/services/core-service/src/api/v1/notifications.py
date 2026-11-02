from datetime import datetime, timezone
from uuid import UUID
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import select, func, update
from src.core.database import get_db
from src.core.security import get_current_user
from src.models.notification import Notification
from src.schemas.notification import NotificationPage, NotificationTarget, NotificationView
from src.services.notifications import resolve_target

router = APIRouter(prefix='/notifications', tags=['Notifications'])


async def owned(db, user, id):
    row = await db.scalar(select(Notification).where(Notification.id == id, Notification.recipient_id == user.id))
    if row is None: raise HTTPException(404, 'Không tìm thấy thông báo')
    return row


@router.get('', response_model=NotificationPage)
async def listing(response: Response, page: int = Query(1, ge=1, le=100000),
                  page_size: int = Query(20, ge=1, le=100), unread_only: bool = False,
                  state: Literal['all','read','unread'] = 'all',
                  user=Depends(get_current_user), db=Depends(get_db)):
    response.headers['Cache-Control'] = 'no-store'
    base = Notification.recipient_id == user.id
    filters = [base] + ([Notification.read_at.is_(None)] if unread_only or state=='unread' else [Notification.read_at.is_not(None)] if state=='read' else [])
    total = await db.scalar(select(func.count()).select_from(Notification).where(*filters))
    unread = await db.scalar(select(func.count()).select_from(Notification).where(base, Notification.read_at.is_(None)))
    rows = (await db.scalars(select(Notification).where(*filters).order_by(
        Notification.created_at.desc(), Notification.id.desc()).offset((page - 1) * page_size).limit(page_size))).all()
    return dict(items=rows, total=total, unread_count=unread, page=page, page_size=page_size)


@router.get('/unread-count')
async def unread_count(response: Response, user=Depends(get_current_user), db=Depends(get_db)):
    response.headers['Cache-Control'] = 'no-store'
    count = await db.scalar(select(func.count()).select_from(Notification).where(
        Notification.recipient_id == user.id, Notification.read_at.is_(None)))
    from src.services.navigation_badges import navigation_badges
    return {'unread_count': count, 'badges': await navigation_badges(db, user)}


@router.post('/read-all')
async def read_all(user=Depends(get_current_user), db=Depends(get_db)):
    result = await db.execute(update(Notification).where(Notification.recipient_id == user.id,
        Notification.read_at.is_(None)).values(read_at=datetime.now(timezone.utc)))
    await db.commit()
    return {'updated': result.rowcount}


@router.post('/{notification_id}/read')
async def read(notification_id: UUID, user=Depends(get_current_user), db=Depends(get_db)):
    await owned(db, user, notification_id)
    await db.execute(update(Notification).where(Notification.id == notification_id,
        Notification.recipient_id == user.id, Notification.read_at.is_(None)).values(read_at=datetime.now(timezone.utc)))
    await db.commit()
    return {'read': True}


@router.get('/{notification_id}', response_model=NotificationView)
async def detail(notification_id: UUID, response: Response, user=Depends(get_current_user), db=Depends(get_db)):
    response.headers['Cache-Control']='no-store'
    return await owned(db,user,notification_id)


@router.post('/{notification_id}/open', response_model=NotificationTarget)
async def open_notification(notification_id: UUID, user=Depends(get_current_user), db=Depends(get_db)):
    row = await owned(db, user, notification_id)
    target = await resolve_target(db, user, row)
    await db.execute(update(Notification).where(Notification.id == row.id, Notification.recipient_id == user.id,
        Notification.read_at.is_(None)).values(read_at=datetime.now(timezone.utc)))
    await db.commit()
    return target
