from datetime import date
from uuid import UUID
from typing import Literal
from fastapi import APIRouter,Depends,HTTPException,Query
from pydantic import BaseModel,Field,HttpUrl,model_validator
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from src.core.database import get_db
from src.core.security import require_role,get_current_user
from src.models.entities import User,HistoricalTopic
from src.models.workflows import CampaignEvent, ContentReview

router=APIRouter(tags=['Campaign timeline'])
class CurriculumSelection(BaseModel):
    model_config={'str_strip_whitespace':True,'extra':'forbid'}
    grade:int=Field(ge=6,le=12)
    textbook:str=Field(min_length=1,max_length=120)
    chapter:str=Field(min_length=1,max_length=200)
    lesson:str=Field(min_length=1,max_length=200)

class EventInput(BaseModel):
    topic_id:UUID
    title:str=Field(min_length=1,max_length=200)
    date:date
    description:str=Field(min_length=10,max_length=10000)
    source_url:HttpUrl
    points:list[tuple[float,float]]=Field(default_factory=list,max_length=50)
    curriculum:CurriculumSelection|None=None
    @model_validator(mode='after')
    def coordinates(self):
        if any(not(-180<=x<=180 and -90<=y<=90) for x,y in self.points):raise ValueError('Kinh độ/vĩ độ không hợp lệ')
        return self

@router.post('/teacher/campaign-events')
async def create(payload:EventInput,user:User=Depends(require_role(['TEACHER','ADMIN'])),db:AsyncSession=Depends(get_db)):
    if not await db.get(HistoricalTopic,payload.topic_id):raise HTTPException(404,'Chủ đề không tồn tại')
    if len(payload.points)>1:
        geometry={'type':'LineString','coordinates':payload.points}
    elif payload.points:
        geometry={'type':'Point','coordinates':payload.points[0]}
    else:
        geometry={'type':'GeometryCollection','geometries':[]}
    if payload.curriculum:
        geometry['curriculum']=payload.curriculum.model_dump()
    event=CampaignEvent(owner_id=user.id,topic_id=payload.topic_id,title=payload.title,date=payload.date.isoformat(),description=payload.description,
                        source_url=str(payload.source_url),geometry=geometry)
    db.add(event);await db.commit();await db.refresh(event);return event

@router.patch('/teacher/campaign-events/{event_id}/curriculum')
async def classify(event_id:UUID,payload:CurriculumSelection,user:User=Depends(require_role(['TEACHER','ADMIN'])),db:AsyncSession=Depends(get_db)):
    stmt=select(CampaignEvent).where(CampaignEvent.id==event_id).with_for_update()
    if user.role!='ADMIN':stmt=stmt.where(CampaignEvent.owner_id==user.id)
    event=(await db.execute(stmt)).scalar_one_or_none()
    if not event:raise HTTPException(404,'Không tìm thấy mốc sự kiện thuộc quyền biên soạn')
    geometry=dict(event.geometry or {})
    if geometry.get('curriculum')==payload.model_dump():return event
    event.geometry={**geometry,'curriculum':payload.model_dump()}
    event.status='PENDING'
    from src.models.safety import SystemAuditLog
    db.add(SystemAuditLog(user_id=user.id,action='CAMPAIGN_CLASSIFY',endpoint=f'/teacher/campaign-events/{event_id}/curriculum',status_code=200,response_time_ms=0))
    await db.commit();await db.refresh(event)
    return event


def visible_events(user):
    stmt=select(CampaignEvent)
    if user.role=='STUDENT':
        return stmt.where(CampaignEvent.status=='PUBLISHED')
    if user.role!='ADMIN':
        return stmt.where(CampaignEvent.owner_id==user.id)
    return stmt

@router.get('/learning/campaign-curriculum')
async def curriculum_options(user:User=Depends(get_current_user),db:AsyncSession=Depends(get_db)):
    # Only classifications on visible records; never infer textbook/chapter from titles.
    stmt=visible_events(user).with_only_columns(CampaignEvent.geometry)
    geometries=(await db.scalars(stmt)).all()
    selections={}
    for geometry in geometries:
        raw=(geometry or {}).get('curriculum')
        if not raw:continue
        try:row=CurriculumSelection.model_validate(raw).model_dump()
        except ValueError:continue
        selections[tuple(row.values())]=row
    return sorted(selections.values(),key=lambda x:(x['grade'],x['textbook'],x['chapter'],x['lesson']))

@router.get('/learning/campaign-events')
async def events(topic_id:UUID|None=None,grade:int|None=Query(None,ge=6,le=12),
                 textbook:str|None=Query(None,max_length=120),chapter:str|None=Query(None,max_length=200),
                 lesson:str|None=Query(None,max_length=200),user:User=Depends(get_current_user),db:AsyncSession=Depends(get_db)):
    stmt=visible_events(user)
    if topic_id:stmt=stmt.where(CampaignEvent.topic_id==topic_id)
    for field,value in [('grade',str(grade) if grade is not None else None),('textbook',textbook),('chapter',chapter),('lesson',lesson)]:
        if value is not None:stmt=stmt.where(CampaignEvent.geometry['curriculum'][field].astext==value)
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
