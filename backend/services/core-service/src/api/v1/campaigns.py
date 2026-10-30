from datetime import date
from uuid import UUID
from typing import Literal
from fastapi import APIRouter,Depends,HTTPException
from pydantic import BaseModel,Field,HttpUrl,model_validator
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from src.core.database import get_db
from src.core.security import require_role,get_current_user
from src.models.entities import User,HistoricalTopic
from src.models.workflows import CampaignEvent, ContentReview

router=APIRouter(tags=['Campaign timeline'])
class EventInput(BaseModel):
    topic_id:UUID
    title:str=Field(min_length=1,max_length=200)
    date:date
    description:str=Field(min_length=10,max_length=10000)
    source_url:HttpUrl
    points:list[tuple[float,float]]=Field(min_length=1,max_length=50)
    @model_validator(mode='after')
    def coordinates(self):
        if any(not(-180<=x<=180 and -90<=y<=90) for x,y in self.points):raise ValueError('Kinh độ/vĩ độ không hợp lệ')
        return self

@router.post('/teacher/campaign-events')
async def create(payload:EventInput,user:User=Depends(require_role(['TEACHER','ADMIN'])),db:AsyncSession=Depends(get_db)):
    if not await db.get(HistoricalTopic,payload.topic_id):raise HTTPException(404,'Chủ đề không tồn tại')
    event=CampaignEvent(owner_id=user.id,topic_id=payload.topic_id,title=payload.title,date=payload.date.isoformat(),description=payload.description,
                        source_url=str(payload.source_url),geometry={'type':'LineString' if len(payload.points)>1 else 'Point','coordinates':payload.points})
    db.add(event);await db.commit();await db.refresh(event);return event

@router.get('/learning/campaign-events')
async def events(topic_id:UUID|None=None,user:User=Depends(get_current_user),db:AsyncSession=Depends(get_db)):
    stmt=select(CampaignEvent)
    if user.role=='STUDENT':stmt=stmt.where(CampaignEvent.status=='PUBLISHED')
    elif user.role!='ADMIN':stmt=stmt.where(CampaignEvent.owner_id==user.id)
    if topic_id:stmt=stmt.where(CampaignEvent.topic_id==topic_id)
    return (await db.execute(stmt.order_by(CampaignEvent.date,CampaignEvent.id))).scalars().all()

class EventReview(BaseModel):
    model_config={'str_strip_whitespace':True}
    status:Literal['PUBLISHED','REJECTED']
    review_note:str=Field(min_length=10,max_length=4000)

@router.post('/admin/campaign-events/{event_id}/publish',deprecated=True)
@router.post('/admin/campaign-events/{event_id}/review')
async def publish(event_id:UUID,payload:EventReview,user:User=Depends(require_role(['ADMIN'])),db:AsyncSession=Depends(get_db)):
    event=(await db.execute(select(CampaignEvent).where(CampaignEvent.id==event_id).with_for_update())).scalar_one_or_none()
    if not event:raise HTTPException(404,'Không tìm thấy mốc diễn biến')
    event.status=payload.status
    db.add(ContentReview(entity_type='CAMPAIGN',entity_id=event.id,reviewer_id=user.id,decision=payload.status,note=payload.review_note))
    await db.commit();return event
