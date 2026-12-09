from datetime import datetime, timezone
from uuid import UUID
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query, Response, Header
from sqlalchemy import select, update
from src.core.database import get_db
from src.core.security import get_current_user
from src.models.notification import Notification
from src.schemas.notification import NotificationPage, NotificationTarget, NotificationView
from src.services.notifications import resolve_target
from src.services.navigation_badges import summary, listing as inbox_listing, item_state, mark_related

router = APIRouter(prefix='/notifications', tags=['Notifications'])


async def notification_scope(user=Depends(get_current_user),db=Depends(get_db),active:str|None=Header(None,alias='X-Active-Role')):
    from src.services.workspaces import validate_workspace
    scope=active or ('SUBJECT_TEACHER' if user.role=='TEACHER' else user.role)
    await validate_workspace(db,user,scope)
    return scope

def inbox_workspaces(scope):
    return ('SUBJECT_TEACHER','HOMEROOM_TEACHER') if scope=='SUBJECT_TEACHER' else (scope,)


async def owned(db, user, id, scope):
    row = await db.scalar(select(Notification).where(Notification.inbox_visible.is_(True), Notification.id == id, Notification.recipient_id == user.id, Notification.workspace.in_(inbox_workspaces(scope))))
    if row is None: raise HTTPException(404, 'Không tìm thấy thông báo')
    return row


@router.get('', response_model=NotificationPage)
async def listing(response: Response, page: int = Query(1, ge=1, le=100000),
                  page_size: int = Query(20, ge=1, le=100), unread_only: bool = False,
                  state: Literal['all','read','unread','pending','completed'] = 'all',
                  active_only: bool = False,
                  user=Depends(get_current_user), db=Depends(get_db),scope=Depends(notification_scope)):
    response.headers['Cache-Control'] = 'no-store'
    return await inbox_listing(db,user,page=page,page_size=page_size,state=state,active_only=active_only,unread_only=unread_only,scope=scope)


@router.get('/unread-count')
async def unread_count(response: Response, user=Depends(get_current_user), db=Depends(get_db),scope=Depends(notification_scope)):
    response.headers['Cache-Control'] = 'no-store'
    return await summary(db,user,scope)


@router.post('/read-all')
async def read_all(user=Depends(get_current_user), db=Depends(get_db),scope=Depends(notification_scope)):
    result = await db.execute(update(Notification).where(Notification.inbox_visible.is_(True), Notification.recipient_id == user.id,
        Notification.workspace.in_(inbox_workspaces(scope)),Notification.read_at.is_(None)).values(read_at=datetime.now(timezone.utc)))
    await db.commit()
    return {'updated': result.rowcount}


@router.post('/{notification_id}/read')
async def read(notification_id: UUID, user=Depends(get_current_user), db=Depends(get_db),scope=Depends(notification_scope)):
    row=await owned(db,user,notification_id,scope)
    state=await mark_related(db,user,row,scope)
    await db.commit()
    return {'read':True,'task_pending':state['task_pending']}


@router.get('/{notification_id}', response_model=NotificationView)
async def detail(notification_id: UUID, response: Response, user=Depends(get_current_user), db=Depends(get_db),scope=Depends(notification_scope)):
    response.headers['Cache-Control']='no-store'
    row = await owned(db,user,notification_id,scope)
    state=await item_state(db,user,row.id,scope)
    return {**{key:getattr(row,key) for key in ('id','kind','title','body','read_at','created_at')},'is_task':state['is_task'],'task_pending':state['task_pending']}


@router.post('/{notification_id}/open', response_model=NotificationTarget)
async def open_notification(notification_id: UUID, user=Depends(get_current_user), db=Depends(get_db),scope=Depends(notification_scope)):
    row = await owned(db, user, notification_id,scope)
    target = await resolve_target(db, user, row)
    await mark_related(db,user,row,scope)
    await db.commit()
    return target
