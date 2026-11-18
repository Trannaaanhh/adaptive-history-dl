from src.services.workspace_grants import feature_user
from datetime import datetime, timezone, timedelta
from uuid import UUID
from typing import Literal
from fastapi import APIRouter, Depends, HTTPException, Query, Response, BackgroundTasks
from pydantic import BaseModel, Field
from sqlalchemy import select,func,text as sql_text
from sqlalchemy.orm import defer
from sqlalchemy.ext.asyncio import AsyncSession
from src.core.database import get_db
from src.core.security import require_role
from src.models.entities import User, StudentNotebookNote, HistoricalPeriod, HistoricalTopic, Question
from src.services.publication import available_question
from src.models.workflows import TeachingDocument, ReadingHighlight, Flashcard, FlashcardDeck
from src.api.v1.document_studio import document_view
from src.services.document_studio import Book

router=APIRouter(tags=['Reading and notebook'])
student=feature_user('student')


@router.get('/learning/catalog')
async def catalog(db:AsyncSession=Depends(get_db)):
    """Public metadata only; source text and private drafts remain authenticated."""
    periods=(await db.execute(select(HistoricalPeriod).order_by(HistoricalPeriod.order_index))).scalars().all()
    topics=(await db.execute(select(HistoricalTopic).order_by(HistoricalTopic.code))).scalars().all()
    docs=(await db.execute(select(TeachingDocument).options(defer(TeachingDocument.file_bytes)).where(TeachingDocument.status=='PUBLISHED',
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
    query=select(TeachingDocument).options(defer(TeachingDocument.file_bytes)).where(TeachingDocument.status=='PUBLISHED',TeachingDocument.source_url.is_not(None),TeachingDocument.usage_rights.is_not(None),TeachingDocument.grade==grade,TeachingDocument.textbook==textbook)
    if topic_id:query=query.where(TeachingDocument.topic_id==topic_id)
    docs=(await db.execute(query.order_by(TeachingDocument.title))).scalars().all()
    return [document_view(d) for d in docs]

async def published(db,document_id,summary=False,lock=False):
    statement=select(TeachingDocument).where(TeachingDocument.id==document_id).options(defer(TeachingDocument.file_bytes))
    if summary:statement=statement.options(defer(TeachingDocument.text),defer(TeachingDocument.chunks),defer(TeachingDocument.storage_metadata))
    if lock:statement=statement.with_for_update(read=True)
    doc=await db.scalar(statement)
    if not doc or doc.status!='PUBLISHED' or not doc.source_url or not doc.usage_rights:raise HTTPException(404,'Tài liệu chưa được duyệt nguồn và xuất bản')
    return doc

@router.get('/learning/library/{document_id}')
async def read(document_id:UUID,user:User=Depends(student),db:AsyncSession=Depends(get_db)):
    return document_view(await published(db,document_id),True)

async def source_preview(db,document_id,page,background_tasks=None):
    import asyncio
    from src.services.document_cover import cover,cached,store,document_lock
    row=(await db.execute(select(TeachingDocument.sha256,TeachingDocument.filename,TeachingDocument.storage_metadata).where(
        TeachingDocument.id==document_id,TeachingDocument.status=='PUBLISHED',
        TeachingDocument.source_url.is_not(None),TeachingDocument.usage_rights.is_not(None)))).first()
    if not row:raise HTTPException(404,'Tài liệu chưa được duyệt nguồn và xuất bản')
    checksum,filename,storage=row
    await db.close()  # Never retain a DB connection while waiting for another renderer.
    if page and not filename.lower().endswith('.pdf'):raise HTTPException(422,'Tài liệu không phải PDF')
    if page<0 or page>300:raise HTTPException(404,'Trang không tồn tại')
    def queue_copy(image):
        from src.services.cloudinary_storage import configured
        if background_tasks is not None and configured() and str(page) not in (storage or {}).get('pages',{}):
            import base64
            background_tasks.add_task(enqueue_page_copy,str(document_id),checksum,page,base64.b64encode(image).decode('ascii'))
        return image
    part=f'page-{page}.jpg'
    image=await asyncio.to_thread(cached,checksum,part)
    if image is not None:return queue_copy(image)
    async with document_lock(checksum):
        image=await asyncio.to_thread(cached,checksum,part)
        if image is not None:return queue_copy(image)
        from src.services import cloudinary_storage
        from src.services.document_storage import download as download_original
        reference=(storage or {}).get('pages',{}).get(str(page))
        if reference:
            try:
                image=await asyncio.to_thread(cloudinary_storage.download,reference)
                await asyncio.to_thread(store,checksum,part,image)
                return image
            except cloudinary_storage.StorageError:
                pass  # Rebuild from protected original if a derived asset is unavailable.
        raw=await asyncio.to_thread(cached,checksum,'source')
        if raw is None and (storage or {}).get('original'):
            try:raw=await asyncio.to_thread(download_original,storage['original'],checksum)
            except cloudinary_storage.StorageError:raise HTTPException(503,'Chưa tải được bản gốc từ Cloudinary. Hãy thử lại.') from None
            await asyncio.to_thread(store,checksum,'source',raw)
        if raw is None:
            raw=await db.scalar(select(TeachingDocument.file_bytes).where(
                TeachingDocument.id==document_id,TeachingDocument.sha256==checksum,
                TeachingDocument.status=='PUBLISHED',TeachingDocument.source_url.is_not(None),
                TeachingDocument.usage_rights.is_not(None)))
            await db.close()
            if raw is None:raise HTTPException(404,'Tài liệu đã thay đổi hoặc bị thu hồi')
            raw=bytes(raw)
            await asyncio.to_thread(store,checksum,'source',raw)
        # CPU work and disk I/O run without a checked-out DB connection.
        image=await asyncio.to_thread(cover,checksum,filename,raw,page)
        if image is None:raise HTTPException(404,'Chưa có ảnh cho trang tài liệu này')
        return queue_copy(image)



async def enqueue_page_copy(document_id,checksum,page,encoded):
    import asyncio
    from src.workers.celery_app import celery_app
    try:await asyncio.to_thread(celery_app.send_task,'tasks.persist_document_page',args=[document_id,checksum,page,encoded],retry=False)
    except Exception:pass  # Local cache still serves readers; next regeneration retries persistence.

@router.get('/learning/library/{document_id}/pages/{page}/image')
async def source_page_image(document_id:UUID,page:int,background_tasks:BackgroundTasks,user:User=Depends(student),db:AsyncSession=Depends(get_db)):
    if page<1:raise HTTPException(404,'Trang không tồn tại')
    image=await source_preview(db,document_id,page,background_tasks)
    return Response(image,media_type='image/jpeg',headers={'Cache-Control':'private, no-store'})

@router.get('/learning/library/{document_id}/cover')
async def original_cover(document_id:UUID,background_tasks:BackgroundTasks,user:User=Depends(student),db:AsyncSession=Depends(get_db)):
    image=await source_preview(db,document_id,0,background_tasks)
    return Response(image,media_type='image/jpeg',headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'})

@router.get('/learning/library/{document_id}/file')
async def original_file(document_id:UUID,user:User=Depends(student),db:AsyncSession=Depends(get_db)):
    from pathlib import Path
    from urllib.parse import quote
    doc=await published(db,document_id)
    filename=Path(doc.filename.replace('\\','/')).name
    extension=Path(filename).suffix.lower()
    media={'.pdf':'application/pdf','.docx':'application/vnd.openxmlformats-officedocument.wordprocessingml.document','.txt':'text/plain; charset=utf-8'}.get(extension,'application/octet-stream')
    from src.services.document_storage import source_bytes
    raw=await source_bytes(db,doc)
    await db.close()
    return Response(bytes(raw),media_type=media,headers={'Content-Disposition':"inline; filename*=UTF-8''"+quote(filename,safe=''),'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'})

class HighlightInput(BaseModel):
    document_id:UUID
    start_offset:int=Field(ge=0)
    end_offset:int=Field(gt=0)
    quote:str=Field(min_length=1,max_length=5000)
    color:Literal['yellow','green','pink']='yellow'
    note:str=Field(default='',max_length=5000)

class PersonalCopyInput(BaseModel):
    content:str=Field(max_length=500000)
    revision:int=Field(ge=0)
    source_sha256:str=Field(min_length=64,max_length=64)

async def private_copy(db,user,doc):
    return (await db.execute(sql_text('SELECT content,revision,source_sha256,updated_at FROM personal_documents WHERE student_id=:student AND document_id=:document'),{'student':user.id,'document':doc.id})).mappings().first()

@router.get('/learning/library/{document_id}/personal-copy')
async def get_copy(document_id:UUID,user:User=Depends(student),db:AsyncSession=Depends(get_db)):
    doc=await published(db,document_id)
    row=await private_copy(db,user,doc)
    return dict(row) if row else {'content':doc.text,'revision':0,'source_sha256':doc.sha256,'updated_at':None}

@router.put('/learning/library/{document_id}/personal-copy')
async def save_copy(document_id:UUID,payload:PersonalCopyInput,user:User=Depends(student),db:AsyncSession=Depends(get_db)):
    doc=await published(db,document_id)
    if payload.source_sha256!=doc.sha256:raise HTTPException(409,'Nguồn đã đổi phiên bản; tải lại trước khi chỉnh sửa.')
    args={'student':user.id,'document':doc.id,'content':payload.content,'sha':doc.sha256,'revision':payload.revision}
    if payload.revision==0:
        statement='INSERT INTO personal_documents(student_id,document_id,content,source_sha256) VALUES(:student,:document,:content,:sha) ON CONFLICT DO NOTHING RETURNING revision'
    else:
        statement='UPDATE personal_documents SET content=:content,revision=revision+1,updated_at=now() WHERE student_id=:student AND document_id=:document AND revision=:revision AND source_sha256=:sha RETURNING revision'
    revision=(await db.execute(sql_text(statement),args)).scalar_one_or_none()
    if revision is None:raise HTTPException(409,'Bản cá nhân đã được sửa ở phiên khác. Sao chép nội dung của bạn trước khi tải lại.')
    await db.commit()
    return {'revision':revision}

@router.get('/learning/library/{document_id}/personal-copy/export')
async def export_copy(document_id:UUID,user:User=Depends(student),db:AsyncSession=Depends(get_db)):
    from io import BytesIO
    from docx import Document
    source=await published(db,document_id)
    row=await private_copy(db,user,source)
    if not row:raise HTTPException(404,'Lưu bản cá nhân trước khi xuất Word.')
    document=Document();document.add_heading(source.title,0)
    document.add_paragraph('BẢN CÁ NHÂN — không phải tài liệu nguồn đã thẩm định')
    for paragraph in row['content'].split('\n'):document.add_paragraph(paragraph)
    output=BytesIO();document.save(output)
    return Response(output.getvalue(),media_type='application/vnd.openxmlformats-officedocument.wordprocessingml.document',headers={'Content-Disposition':'attachment; filename="ban-ca-nhan.docx"','Cache-Control':'private, no-store'})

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

class PersonalCardInput(BaseModel):
    deck_id: UUID | None = None
    front: str = Field(min_length=1, max_length=200)
    back: str = Field(min_length=1, max_length=10000)


@router.post('/student/flashcards', status_code=201)
async def create_personal_card(payload:PersonalCardInput,user=Depends(student),db:AsyncSession=Depends(get_db)):
    front,back=payload.front.strip(),payload.back.strip()
    if not front or not back:
        raise HTTPException(422,'Nhập nội dung cả hai mặt thẻ.')
    if payload.deck_id is not None:
        await owned_card_deck(db,user.id,payload.deck_id)
    note=StudentNotebookNote(student_id=user.id,title=front,note_content=back)
    db.add(note)
    await db.flush()
    item=Flashcard(student_id=user.id,note_id=note.id,deck_id=payload.deck_id,front=front,back=back)
    db.add(item)
    await db.commit()
    await db.refresh(item)
    return item


class CardDeckInput(BaseModel):
    title: str = Field(min_length=1, max_length=120)


async def owned_card_deck(db, student_id, deck_id):
    deck=await db.scalar(select(FlashcardDeck).where(FlashcardDeck.id==deck_id,FlashcardDeck.student_id==student_id).with_for_update())
    if deck is None:
        raise HTTPException(404,'Không tìm thấy bộ thẻ của bạn.')
    return deck


async def owned_card(db, student_id, card_id):
    item=await db.scalar(select(Flashcard).where(Flashcard.id==card_id,Flashcard.student_id==student_id).with_for_update())
    if item is None:
        raise HTTPException(404,'Không tìm thấy thẻ của bạn.')
    return item


def deck_title(payload):
    title=payload.title.strip()
    if not title:
        raise HTTPException(422,'Nhập tên bộ thẻ.')
    return title


@router.get('/student/flashcard-decks')
async def list_card_decks(user=Depends(student),db=Depends(get_db)):
    return (await db.scalars(select(FlashcardDeck).where(FlashcardDeck.student_id==user.id).order_by(FlashcardDeck.title,FlashcardDeck.id))).all()


@router.post('/student/flashcard-decks', status_code=201)
async def create_card_deck(payload:CardDeckInput,user=Depends(student),db=Depends(get_db)):
    deck=FlashcardDeck(student_id=user.id,title=deck_title(payload))
    db.add(deck)
    await db.commit()
    await db.refresh(deck)
    return deck


@router.put('/student/flashcard-decks/{deck_id}')
async def rename_card_deck(deck_id:UUID,payload:CardDeckInput,user=Depends(student),db=Depends(get_db)):
    deck=await owned_card_deck(db,user.id,deck_id)
    deck.title=deck_title(payload)
    await db.commit()
    return {'success':True}


@router.delete('/student/flashcard-decks/{deck_id}')
async def remove_card_deck(deck_id:UUID,user=Depends(student),db=Depends(get_db)):
    deck=await owned_card_deck(db,user.id,deck_id)
    await db.delete(deck)
    await db.commit()
    return {'success':True}


@router.put('/student/flashcards/{card_id}')
async def edit_personal_card(card_id:UUID,payload:PersonalCardInput,user=Depends(student),db=Depends(get_db)):
    front,back=payload.front.strip(),payload.back.strip()
    if not front or not back:
        raise HTTPException(422,'Nhập nội dung cả hai mặt thẻ.')
    if payload.deck_id is not None:
        await owned_card_deck(db,user.id,payload.deck_id)
    item=await owned_card(db,user.id,card_id)
    item.front,item.back,item.deck_id=front,back,payload.deck_id
    await db.commit()
    return {'success':True}


@router.delete('/student/flashcards/{card_id}')
async def remove_personal_card(card_id:UUID,user=Depends(student),db=Depends(get_db)):
    item=await owned_card(db,user.id,card_id)
    await db.delete(item)
    await db.commit()
    return {'success':True}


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
