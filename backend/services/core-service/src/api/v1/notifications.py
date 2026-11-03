from datetime import datetime, timezone
from uuid import UUID
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query, Response
from sqlalchemy import select, func, update, or_, and_
from src.core.database import get_db
from src.core.security import get_current_user
from src.models.notification import Notification
from src.schemas.notification import NotificationPage, NotificationTarget, NotificationView
from src.services.notifications import resolve_target
from src.services.navigation_badges import navigation_badges

router = APIRouter(prefix='/notifications', tags=['Notifications'])


async def inbox_state(db, user):
    badges, states = await navigation_badges(db, user, with_notifications=True)
    active, seen = [], set()
    for id, state in states.items():
        if state['task_pending'] and state['task_key'] not in seen:
            active.append(id)
            seen.add(state['task_key'])
    information_unread = await db.scalar(select(func.count()).select_from(Notification).where(
        Notification.recipient_id == user.id, Notification.read_at.is_(None), Notification.id.notin_(states)))
    return badges, states, active, information_unread


async def unseen_count(db, user, states, active):
    return await db.scalar(select(func.count()).select_from(Notification).where(
        Notification.recipient_id == user.id, Notification.read_at.is_(None),
        or_(Notification.id.notin_(states), Notification.id.in_(active))))


def related_ids(id, states):
    state = states.get(id)
    return [key for key,value in states.items() if value['task_key'] == state['task_key']] if state else [id]


def view(row, states):
    return {**{key:getattr(row,key) for key in ('id','kind','title','body','read_at','created_at')},
        **{key:states.get(row.id,{}).get(key,False) for key in ('is_task','task_pending')}}


async def owned(db, user, id):
    row = await db.scalar(select(Notification).where(Notification.id == id, Notification.recipient_id == user.id))
    if row is None: raise HTTPException(404, 'Không tìm thấy thông báo')
    return row


@router.get('', response_model=NotificationPage)
async def listing(response: Response, page: int = Query(1, ge=1, le=100000),
                  page_size: int = Query(20, ge=1, le=100), unread_only: bool = False,
                  state: Literal['all','read','unread','pending','completed'] = 'all',
                  active_only: bool = False,
                  user=Depends(get_current_user), db=Depends(get_db)):
    response.headers['Cache-Control'] = 'no-store'
    base = Notification.recipient_id == user.id
    _, states, active, information_unread = await inbox_state(db,user)
    filters = [base]
    if active_only:
        filters.append(or_(and_(Notification.id.notin_(states), Notification.read_at.is_(None)),
            Notification.id.in_(active)))
    if unread_only or state == 'unread': filters.append(Notification.read_at.is_(None))
    elif state == 'read': filters.append(Notification.read_at.is_not(None))
    elif state == 'pending': filters.append(Notification.id.in_(active))
    elif state == 'completed': filters.append(Notification.id.in_([id for id,value in states.items() if not value['task_pending']]))
    total = await db.scalar(select(func.count()).select_from(Notification).where(*filters))
    rows = (await db.scalars(select(Notification).where(*filters).order_by(
        Notification.created_at.desc(), Notification.id.desc()).offset((page - 1) * page_size).limit(page_size))).all()
    return dict(items=[view(row,states) for row in rows], total=total,
        unread_count=information_unread+len(active), information_unread_count=information_unread,
        pending_task_count=len(active), unseen_count=await unseen_count(db,user,states,active), page=page, page_size=page_size)


@router.get('/unread-count')
async def unread_count(response: Response, user=Depends(get_current_user), db=Depends(get_db)):
    response.headers['Cache-Control'] = 'no-store'
    badges, states, active, information_unread = await inbox_state(db,user)
    return {'unread_count': information_unread+len(active), 'information_unread_count':information_unread,
        'pending_task_count':len(active), 'unseen_count':await unseen_count(db,user,states,active), 'badges':badges}


@router.post('/read-all')
async def read_all(user=Depends(get_current_user), db=Depends(get_db)):
    result = await db.execute(update(Notification).where(Notification.recipient_id == user.id,
        Notification.read_at.is_(None)).values(read_at=datetime.now(timezone.utc)))
    await db.commit()
    return {'updated': result.rowcount}


@router.post('/{notification_id}/read')
async def read(notification_id: UUID, user=Depends(get_current_user), db=Depends(get_db)):
    await owned(db, user, notification_id)
    _, states, _, _ = await inbox_state(db,user)
    await db.execute(update(Notification).where(Notification.id.in_(related_ids(notification_id,states)),
        Notification.recipient_id == user.id, Notification.read_at.is_(None)).values(read_at=datetime.now(timezone.utc)))
    await db.commit()
    return {'read': True, **({'task_pending':states[notification_id]['task_pending']} if notification_id in states else {})}


@router.get('/{notification_id}', response_model=NotificationView)
async def detail(notification_id: UUID, response: Response, user=Depends(get_current_user), db=Depends(get_db)):
    response.headers['Cache-Control']='no-store'
    row = await owned(db,user,notification_id)
    _, states, _, _ = await inbox_state(db,user)
    return view(row,states)


@router.post('/{notification_id}/open', response_model=NotificationTarget)
async def open_notification(notification_id: UUID, user=Depends(get_current_user), db=Depends(get_db)):
    row = await owned(db, user, notification_id)
    target = await resolve_target(db, user, row)
    _, states, _, _ = await inbox_state(db,user)
    await db.execute(update(Notification).where(Notification.id.in_(related_ids(row.id,states)), Notification.recipient_id == user.id,
        Notification.read_at.is_(None)).values(read_at=datetime.now(timezone.utc)))
    await db.commit()
    return target
