from src.services.workspace_grants import feature_user
import uuid
from fastapi import APIRouter,Depends,HTTPException
from pydantic import BaseModel,Field
from sqlalchemy import select,text,func
from sqlalchemy.exc import IntegrityError
from src.core.database import get_db
from src.core.security import get_current_user,require_role
from src.models.knowledge import HistoricalTopic,HistoricalPeriod
from src.services.library_workspace import DOCUMENT_STAGES,DOCUMENT_KINDS
from src.services.content_graph import get_graph_cache,invalidate_graph_cache
router=APIRouter(prefix='/catalog',tags=['Curriculum catalog'])
class NameInput(BaseModel):
 name:str=Field(min_length=1,max_length=120)
class TopicInput(BaseModel):
 title:str=Field(min_length=1,max_length=200)
 period_id:uuid.UUID
@router.get('')
async def catalog(user=Depends(get_current_user),db=Depends(get_db)):
 books=(await db.execute(text("SELECT value,label FROM textbook_catalog UNION SELECT textbook,textbook FROM teaching_documents WHERE textbook NOT IN (SELECT value FROM textbook_catalog) UNION SELECT textbook,textbook FROM classrooms WHERE textbook IS NOT NULL AND textbook NOT IN (SELECT value FROM textbook_catalog) ORDER BY label"))).mappings().all()
 topics=(await db.execute(select(HistoricalTopic).order_by(HistoricalTopic.title))).scalars().all()
 periods=(await db.execute(select(HistoricalPeriod).order_by(HistoricalPeriod.order_index))).scalars().all()
 return {'document_classification':{'stages':DOCUMENT_STAGES,'kinds':DOCUMENT_KINDS},'books':books,'topics':[{'id':str(t.id),'title':t.title,'period_id':str(t.period_id)} for t in topics],'periods':[{'id':str(p.id),'name':p.name} for p in periods]}
@router.post('/books')
async def book(payload:NameInput,user=Depends(feature_user('curriculum')),db=Depends(get_db)):
 name=' '.join(payload.name.split())
 if not name:raise HTTPException(422,'Nhập tên bộ sách')
 existing=(await db.execute(text('SELECT value,label FROM textbook_catalog WHERE lower(label)=lower(:name) OR lower(value)=lower(:name)'),{'name':name})).mappings().first()
 if existing:return existing
 await db.execute(text('INSERT INTO textbook_catalog(value,label) VALUES(:name,:name) ON CONFLICT DO NOTHING'),{'name':name})
 await db.commit()
 return {'value':name,'label':name}
@router.post('/topics')
async def topic(payload:TopicInput,user=Depends(feature_user('curriculum')),db=Depends(get_db),cache=Depends(get_graph_cache)):
 title=' '.join(payload.title.split())
 if not title:raise HTTPException(422,'Nhập tên chủ đề')
 if not await db.get(HistoricalPeriod,payload.period_id):raise HTTPException(404,'Thời kỳ không tồn tại')
 # Serialize same-name creation without merging unrelated periods.
 await db.execute(text("SELECT pg_advisory_xact_lock(hashtextextended(:key,0))"),{'key':str(payload.period_id)+title.casefold()})
 existing=await db.scalar(select(HistoricalTopic).where(HistoricalTopic.period_id==payload.period_id,func.lower(HistoricalTopic.title)==title.lower()))
 if existing:return {'id':str(existing.id),'title':existing.title}
 row=HistoricalTopic(title=title,period_id=payload.period_id,code='CUSTOM_'+uuid.uuid4().hex,summary='',created_by=user.id)
 db.add(row);await db.commit();await db.refresh(row)
 await invalidate_graph_cache(cache)
 return {'id':str(row.id),'title':row.title}
