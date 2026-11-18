from src.services.workspace_grants import feature_user, feature_room, feature_class_query
from uuid import UUID
from fastapi import APIRouter,Depends,Header,Query,Request,HTTPException
from sqlalchemy import select,func
from src.core.database import get_db
from src.core.config import settings
from src.core.security import get_current_user,security_bearer,require_role
from src.api.v1.lesson_plans import teacher
from src.models.teaching_rooms import TeachingRoom
from src.schemas.teaching_rooms import RoomCreate,RoomControl,GuestJoin,StudentJoin,ParticipantReview,LiveQuestion,GuestAnswer
from src.services.teaching_rooms import RoomService
from src.services.school import teaching_class_ids,owned_class
router=APIRouter(tags=['Teacher live rooms'])
def host(user=Depends(feature_user('live_classes')),db=Depends(get_db)):return RoomService(db,user)
def guest(db=Depends(get_db)):return RoomService(db)
async def optional_identity(request:Request,credentials=Depends(security_bearer),db=Depends(get_db)):
    return await get_current_user(request,credentials,db) if credentials else None
@router.get('/teacher/live-rooms')
async def listing(classroom_id:UUID|None=None,limit:int=Query(20,ge=1,le=100),offset:int=Query(0,ge=0),s=Depends(host)):
    cond=[TeachingRoom.owner_id==s.user.id,TeachingRoom.classroom_id.in_(feature_class_query(s.user))]
    if classroom_id:
        await feature_room(s.db,s.user,classroom_id)
        cond.append(TeachingRoom.classroom_id==classroom_id)
    total=await s.db.scalar(select(func.count()).select_from(TeachingRoom).where(*cond))
    rows=(await s.db.scalars(select(TeachingRoom).where(*cond).order_by(TeachingRoom.created_at.desc()).limit(limit).offset(offset))).all()
    return {'items':[s.public(r) for r in rows],'total':total}
@router.post('/teacher/live-rooms',status_code=201)
async def create(p:RoomCreate,s=Depends(host)):return await s.create(p)
@router.get('/teacher/live-rooms/{id}')
async def detail(id:UUID,s=Depends(host)):return await s.host_state(id)
@router.post('/teacher/live-rooms/{id}/control')
async def control(id:UUID,p:RoomControl,s=Depends(host)):return await s.control(id,p)
@router.post('/teacher/live-rooms/{id}/questions')
async def launch(id:UUID,p:LiveQuestion,s=Depends(host)):return await s.launch(id,p)
@router.post('/teacher/live-rooms/{id}/participants/{participant_id}')
async def review(id:UUID,participant_id:UUID,p:ParticipantReview,s=Depends(host)):return await s.review(id,participant_id,p)
async def reserve_join(request,code):
    from redis.asyncio import Redis
    from hashlib import sha256
    client=Redis.from_url(settings.REDIS_URL,socket_timeout=2,socket_connect_timeout=2)
    key=sha256(((request.client.host if request.client else 'unknown')+code).encode()).hexdigest()
    try:
        count=await client.eval("local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],60) end; return n",1,'live:join:'+key)
        if count>120:raise HTTPException(429,'Tham gia quá nhiều lần. Chờ một phút rồi thử lại.')
    except HTTPException:raise
    except Exception as exc:raise HTTPException(503,'Dịch vụ tham gia tạm thời chưa sẵn sàng') from exc
    finally:await client.aclose()
@router.post('/live-rooms/join',status_code=201)
async def join(p:GuestJoin,request:Request,s=Depends(guest)):
    await reserve_join(request,p.code)
    return await s.join(p)
@router.post('/live-rooms/join/student',status_code=201)
async def student_join(p:StudentJoin,request:Request,user=Depends(require_role('STUDENT')),s=Depends(guest)):
    await reserve_join(request,p.code)
    return await s.join(p,user)
@router.get('/live-rooms/{id}/state')
async def state(id:UUID,x_room_token:str|None=Header(None),user=Depends(optional_identity),s=Depends(guest)):return await s.guest_state(id,x_room_token,user)
@router.post('/live-rooms/{id}/answers')
async def answer(id:UUID,p:GuestAnswer,x_room_token:str|None=Header(None),user=Depends(optional_identity),s=Depends(guest)):return await s.answer(id,x_room_token,p,user)
