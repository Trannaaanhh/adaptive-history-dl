import logging
from types import SimpleNamespace
from uuid import UUID
from typing import Literal
from fastapi import APIRouter,Depends,HTTPException,Query
from pydantic import BaseModel,Field,field_validator
from sqlalchemy import select
from sqlalchemy.orm import selectinload
from src.core.database import get_db
from src.core.security import require_role
from src.models.workflows import TeachingDocument,QuestionProvenance
from src.models.question import Question
from src.services.content_review import document_reason,question_reason,decide_document,decide_question
router=APIRouter(prefix='/admin',tags=['Bulk content review']);admin=require_role('ADMIN')
@router.get('/content-review/{kind}')
async def listing(kind:Literal['documents','questions'],q:str=Query(default='',max_length=200),status:str='ALL',page:int=Query(default=1,ge=1),page_size:int=Query(default=6,ge=1,le=100),entity_id:UUID|None=None,user=Depends(admin),db=Depends(get_db)):
    docs=(await db.execute(select(TeachingDocument).order_by(TeachingDocument.created_at.desc(),TeachingDocument.id))).scalars().all();parents={d.id:d for d in docs};items=[]
    if kind=='documents':
        for d in docs:items.append({'id':d.id,'title':d.title,'status':d.status,'source_url':d.source_url,'usage_rights':d.usage_rights,'text':d.text,'review_note':d.review_note,'reason':document_reason(d)})
    else:
        provenance=(await db.execute(select(QuestionProvenance))).scalars().all()
        prov={p.question_id:p.document_id for p in provenance}
        levels={p.question_id:p.cognitive_level for p in provenance}
        questions=(await db.execute(select(Question).options(selectinload(Question.options)).order_by(Question.created_at.desc(),Question.id))).scalars().all()
        for x in questions:items.append({'id':x.id,'title':x.content,'status':x.review_status,'explanation':x.explanation,'source_reference':x.source_reference,'options':[{'id':o.id,'option_key':o.option_key,'content':o.content,'is_correct':o.is_correct} for o in sorted(x.options,key=lambda o:o.order_index)],'reason':question_reason(x,parents.get(prov.get(x.id)),bool(prov.get(x.id)))})
    if kind=='questions':
        for item in items:item['cognitive_level']=levels.get(item['id'])
    states=sorted({i['status'] for i in items});items=[i for i in items if q.casefold() in i['title'].casefold() and (status=='ALL' or i['status']==status)]
    if entity_id is not None:items=[i for i in items if i['id']==entity_id]
    for i in items:i['can_review']=i['reason'] is None
    return {'items':items[(page-1)*page_size:page*page_size],'total':len(items),'page':page,'page_size':page_size,'statuses':states,'matching_reviewable_ids':[i['id'] for i in items if i['can_review']]}
class Bulk(BaseModel):
    model_config={'str_strip_whitespace':True}
    ids:list[UUID]=Field(min_length=1,max_length=200)
    review_note:str=Field(default='',max_length=4000)
    @field_validator('ids')
    @classmethod
    def unique(cls,v):
        if len(set(v))!=len(v):raise ValueError('ID bị trùng')
        return v
async def process(kind,payload,user,db):
    results=[]
    # Rollback expires ORM entities; preserve the authenticated identity across items.
    reviewer=SimpleNamespace(id=user.id)
    for id in sorted(payload.ids,key=str):
        try:
            if kind=='documents':obj,reused=await decide_document(db,id,reviewer,'PUBLISHED',payload.review_note)
            else:obj,reused=await decide_question(db,id,reviewer,True,payload.review_note)
            await db.commit();results.append({'id':id,'outcome':'ALREADY_REVIEWED' if reused else 'APPROVED'})
        except HTTPException as exc:
            await db.rollback();results.append({'id':id,'outcome':'NOT_ELIGIBLE','reason':exc.detail})
        except Exception:
            logging.getLogger(__name__).exception("Bulk review failed for %s %s", kind, id)
            await db.rollback();results.append({'id':id,'outcome':'ERROR','reason':'Không lưu được quyết định; hãy thử lại'})
    return {'results':results}
@router.post('/documents/bulk-review')
async def documents(payload:Bulk,user=Depends(admin),db=Depends(get_db)):return await process('documents',payload,user,db)
@router.post('/questions/bulk-review')
async def questions(payload:Bulk,user=Depends(admin),db=Depends(get_db)):return await process('questions',payload,user,db)
