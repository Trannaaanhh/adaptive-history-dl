from datetime import datetime, timezone, timedelta
from uuid import UUID
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import select,func
from sqlalchemy.ext.asyncio import AsyncSession
from src.core.database import get_db
from src.core.security import require_role
from src.models.entities import User, StudentNotebookNote, HistoricalPeriod, HistoricalTopic, Question
from src.services.publication import available_question
from src.models.workflows import TeachingDocument, ReadingHighlight, Flashcard
from src.api.v1.document_studio import document_view
from src.services.document_studio import Book

router=APIRouter(tags=['Reading and notebook'])
student=require_role(['STUDENT'])


@router.get('/learning/catalog')
async def catalog(db:AsyncSession=Depends(get_db)):
    """Public metadata only; source text and private drafts remain authenticated."""
    periods=(await db.execute(select(HistoricalPeriod).order_by(HistoricalPeriod.order_index))).scalars().all()
    topics=(await db.execute(select(HistoricalTopic).order_by(HistoricalTopic.code))).scalars().all()
    docs=(await db.execute(select(TeachingDocument).where(TeachingDocument.status=='PUBLISHED',
        TeachingDocument.source_url.is_not(None),TeachingDocument.usage_rights.is_not(None))
        .order_by(TeachingDocument.created_at.desc()))).scalars().all()
    count=await db.scalar(select(func.count()).select_from(Question).where(available_question()))
    return {'periods':[{'id':str(p.id),'name':p.name,'start_year':p.start_year,'end_year':p.end_year} for p in periods],
        'topics':[{'id':str(t.id),'period_id':str(t.period_id),'title':t.title} for t in topics],
        'documents':[{'id':str(d.id),'topic_id':str(d.topic_id),'title':d.title,'grade':d.grade,'textbook':d.textbook,
            'source_url':d.source_url,'usage_rights':d.usage_rights} for d in docs],
        'approved_questions':count,'experimental_model':True}

@router.get('/learning/library')
async def library(grade:int=Query(ge=6,le=12),textbook:Book=Query(),topic_id:UUID|None=None,user:User=Depends(student),db:AsyncSession=Depends(get_db)):
    query=select(TeachingDocument).where(TeachingDocument.status=='PUBLISHED',TeachingDocument.source_url.is_not(None),TeachingDocument.usage_rights.is_not(None),TeachingDocument.grade==grade,TeachingDocument.textbook==textbook)
    if topic_id:query=query.where(TeachingDocument.topic_id==topic_id)
    docs=(await db.execute(query.order_by(TeachingDocument.title))).scalars().all()
    return [document_view(d) for d in docs]

async def published(db,document_id):
    doc=await db.get(TeachingDocument,document_id)
    if not doc or doc.status!='PUBLISHED' or not doc.source_url or not doc.usage_rights:raise HTTPException(404,'Tài liệu chưa được duyệt nguồn và xuất bản')
    return doc

@router.get('/learning/library/{document_id}')
async def read(document_id:UUID,user:User=Depends(student),db:AsyncSession=Depends(get_db)):
    return document_view(await published(db,document_id),True)

class HighlightInput(BaseModel):
    document_id:UUID
    start_offset:int=Field(ge=0)
    end_offset:int=Field(gt=0)
    quote:str=Field(min_length=1,max_length=5000)
    color:Literal['yellow','green','pink']='yellow'
    note:str=Field(default='',max_length=5000)

@router.post('/student/highlights')
async def highlight(payload:HighlightInput,user:User=Depends(student),db:AsyncSession=Depends(get_db)):
    doc=await published(db,payload.document_id)
    if doc.text[payload.start_offset:payload.end_offset]!=payload.quote or payload.end_offset>len(doc.text):
        raise HTTPException(422,'Vị trí và trích dẫn không khớp bài đọc')
    note=StudentNotebookNote(student_id=user.id,topic_id=doc.topic_id,title=doc.title,note_content=payload.quote+('\n\n'+payload.note if payload.note else ''))
    db.add(note);await db.flush()
    item=ReadingHighlight(student_id=user.id,document_id=doc.id,note_id=note.id,start_offset=payload.start_offset,end_offset=payload.end_offset,quote=payload.quote,color=payload.color)
    db.add(item);await db.commit();await db.refresh(item);return item

@router.get('/student/highlights')
async def highlights(user:User=Depends(student),db:AsyncSession=Depends(get_db)):
    rows=(await db.execute(select(ReadingHighlight,TeachingDocument.title).join(TeachingDocument).where(ReadingHighlight.student_id==user.id).order_by(ReadingHighlight.created_at.desc()))).all()
    return [{'id':str(h.id),'document_id':str(h.document_id),'note_id':str(h.note_id),'title':title,'quote':h.quote,'color':h.color,
             'start_offset':h.start_offset,'end_offset':h.end_offset,'created_at':h.created_at} for h,title in rows]

@router.post('/student/flashcards/from-note/{note_id}')
async def card(note_id:UUID,user:User=Depends(student),db:AsyncSession=Depends(get_db)):
    await db.execute(select(User.id).where(User.id==user.id).with_for_update())
    note=await db.get(StudentNotebookNote,note_id)
    if not note or note.student_id!=user.id:raise HTTPException(404,'Không tìm thấy ghi chú của bạn')
    existing=(await db.execute(select(Flashcard).where(Flashcard.student_id==user.id,Flashcard.note_id==note_id))).scalar_one_or_none()
    if existing:return existing
    item=Flashcard(student_id=user.id,note_id=note.id,front=note.title,back=note.note_content)
    db.add(item);await db.commit();await db.refresh(item);return item

@router.get('/student/flashcards')
async def cards(user:User=Depends(student),db:AsyncSession=Depends(get_db)):
    return (await db.execute(select(Flashcard).where(Flashcard.student_id==user.id).order_by(Flashcard.due_at))).scalars().all()

class CardReview(BaseModel):
    remembered:bool
    expected_due_at:datetime

@router.post('/student/flashcards/{card_id}/review')
async def review(card_id:UUID,payload:CardReview,user:User=Depends(student),db:AsyncSession=Depends(get_db)):
    item=(await db.execute(select(Flashcard).where(Flashcard.id==card_id,Flashcard.student_id==user.id).with_for_update())).scalar_one_or_none()
    if not item:raise HTTPException(404,'Không tìm thấy thẻ')
    if item.due_at!=payload.expected_due_at:raise HTTPException(409,'Thẻ đã được ôn; hãy tải lại')
    if item.due_at>datetime.now(timezone.utc):raise HTTPException(409,'Thẻ chưa đến hạn ôn')
    step=item.step if payload.remembered else 0
    item.due_at=datetime.now(timezone.utc)+timedelta(days=[1,3,7,30][min(step,3)])
    item.step=min(step+1,3) if payload.remembered else 0
    await db.commit();return item
