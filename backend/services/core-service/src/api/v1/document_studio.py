from uuid import UUID
from pathlib import Path
import hashlib
import asyncio
import httpx
from urllib.parse import urlparse
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Response
from pydantic import BaseModel, Field, HttpUrl
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession
from src.core.database import get_db
from src.core.security import require_role
from src.core.config import settings
from src.models.entities import User, HistoricalTopic, Question, QuestionOption
from src.models.workflows import TeachingDocument, QuizDraft, QuestionProvenance
from src.services.document_studio import Book, DraftQuestion, GenerateRequest, DIFFICULTY, extract_document, validate_sources, export_docx

router=APIRouter(prefix='/teacher/documents',tags=['Document-to-Quiz Studio'])
teacher=require_role(['TEACHER','ADMIN'])

async def owned_documents(db,user,ids,lock=False):
    statement=select(TeachingDocument).where(TeachingDocument.id.in_(ids),TeachingDocument.owner_id==user.id)
    if lock:statement=statement.order_by(TeachingDocument.id).with_for_update()
    docs=(await db.execute(statement)).scalars().all()
    if len(docs)!=len(set(ids)):raise HTTPException(404,'Không tìm thấy tài liệu của bạn')
    return docs

def document_view(d,full=False):
    result={'id':str(d.id),'title':d.title,'grade':d.grade,'textbook':d.textbook,'topic_id':str(d.topic_id),
            'filename':d.filename,'sha256':d.sha256,'status':d.status,'review_note':d.review_note,
            'source_url':d.source_url,'usage_rights':d.usage_rights,
            'characters':len(d.text),'created_at':d.created_at}
    if full:result.update(text=d.text,chunks=d.chunks)
    return result

@router.post('/upload')
async def upload(title:str=Form(min_length=1,max_length=200),grade:int=Form(ge=6,le=12),textbook:Book=Form(),
                 topic_id:UUID=Form(),source_url:str|None=Form(default=None,max_length=2000),usage_rights:str|None=Form(default=None,max_length=200),
                 file:UploadFile=File(),user:User=Depends(teacher),db:AsyncSession=Depends(get_db)):
    if not title.strip():raise HTTPException(422,'Nhập tiêu đề tài liệu')
    if source_url:
        parsed=urlparse(source_url.strip())
        if parsed.scheme not in ('http','https') or not parsed.netloc:
            raise HTTPException(422,'URL nguồn phải dùng HTTP hoặc HTTPS')
    if not await db.get(HistoricalTopic,topic_id):raise HTTPException(404,'Chuyên đề không tồn tại')
    raw=await file.read(10_000_001)
    await file.close()
    if len(raw)>10_000_000:raise HTTPException(413,'Tệp tối đa 10 MB')
    filename=Path((file.filename or '').replace('\\','/')).name[:255]
    text,chunks=await asyncio.to_thread(extract_document,filename,raw)
    doc=TeachingDocument(owner_id=user.id,topic_id=topic_id,title=title.strip(),grade=grade,textbook=textbook,
                         filename=filename,sha256=hashlib.sha256(raw).hexdigest(),file_bytes=raw,text=text,chunks=chunks,
                         source_url=(source_url or '').strip() or None,usage_rights=(usage_rights or '').strip() or None)
    db.add(doc);await db.commit();await db.refresh(doc)
    return document_view(doc,True)

@router.get('')
async def documents(user:User=Depends(teacher),db:AsyncSession=Depends(get_db)):
    docs=(await db.execute(select(TeachingDocument).where(TeachingDocument.owner_id==user.id).order_by(TeachingDocument.created_at.desc()))).scalars().all()
    return [document_view(d) for d in docs]

@router.get('/drafts')
async def drafts(user:User=Depends(teacher),db:AsyncSession=Depends(get_db)):
    return (await db.execute(select(QuizDraft).where(QuizDraft.owner_id==user.id).order_by(QuizDraft.created_at.desc()))).scalars().all()

@router.get('/{document_id}')
async def document(document_id:UUID,user:User=Depends(teacher),db:AsyncSession=Depends(get_db)):
    return document_view((await owned_documents(db,user,[document_id]))[0],True)

@router.post('/{document_id}/request-publication')
async def request_publication(document_id:UUID,user:User=Depends(teacher),db:AsyncSession=Depends(get_db)):
    doc=(await owned_documents(db,user,[document_id],lock=True))[0]
    if len((doc.usage_rights or '').strip())<5 or not doc.source_url:
        raise HTTPException(422,'Cần ghi URL nguồn và quyền sử dụng trước khi gửi duyệt')
    if doc.status == 'PUBLISHED':
        raise HTTPException(409,'Tài liệu đã xuất bản')
    if doc.status=='PENDING':return {'status':doc.status}
    doc.status='PENDING';doc.review_note=None
    from uuid import uuid4
    from src.services.notifications import notify_admins
    await notify_admins(db,event_key=f'document-submitted:{doc.id}:{uuid4()}',kind='REVIEW_REQUESTED',
        title='Học liệu mới cần phê duyệt',body=doc.title,entity_type='document',entity_id=doc.id)
    await db.commit()
    return {'status':doc.status}


class SourceInput(BaseModel):
    source_url:HttpUrl
    usage_rights:str=Field(min_length=5,max_length=200)


@router.put('/{document_id}/source')
async def update_source(document_id:UUID,payload:SourceInput,user:User=Depends(teacher),db:AsyncSession=Depends(get_db)):
    doc=(await owned_documents(db,user,[document_id],lock=True))[0]
    if len(payload.usage_rights.strip())<5:
        raise HTTPException(422,'Cần ghi rõ căn cứ quyền sử dụng')
    if doc.status in ('PUBLISHED','PENDING'):
        raise HTTPException(409,'Nguồn đang duyệt hoặc đã xuất bản; quản trị viên cần thu hồi trước khi sửa')
    doc.source_url=str(payload.source_url);doc.usage_rights=payload.usage_rights.strip()
    await db.commit()
    return document_view(doc)

async def generated_questions(payload,docs):
    if len({(d.grade,d.textbook) for d in docs})!=1:raise HTTPException(422,'Chọn tài liệu cùng khối và bộ sách')
    if not settings.STUDIO_INTERNAL_TOKEN:raise HTTPException(503,'Chưa cấu hình kết nối dịch vụ sinh câu hỏi')
    sources=[{'document_id':str(d.id),'chunk_id':c['id'],'text':c['text']} for d in docs for c in d.chunks]
    if sum(len(c['text']) for c in sources)>100_000:raise HTTPException(413,'Chọn ít tài liệu hơn; tối đa 100.000 ký tự mỗi lượt')
    try:
        async with httpx.AsyncClient(timeout=100) as client:
            response=await client.post(settings.AI_ENGINE_URL.rstrip('/')+'/documents/generate-questions',
                headers={'X-Studio-Token':settings.STUDIO_INTERNAL_TOKEN},json={'sources':sources,'matrix':payload.matrix,'guidance':payload.guidance})
        if response.status_code==503:raise HTTPException(503,'Dịch vụ sinh câu hỏi chưa được cấu hình/sẵn sàng')
        if response.status_code==429:raise HTTPException(429,'Dịch vụ sinh câu hỏi đang giới hạn yêu cầu; hãy thử lại sau')
        response.raise_for_status();result=response.json()
        questions=[DraftQuestion.model_validate(q) for q in result['questions']]
    except (httpx.HTTPError,ValueError,KeyError,TypeError) as exc:
        raise HTTPException(502,'Không sinh được bản thảo hợp lệ; chưa lưu câu hỏi nào') from exc
    validate_sources(questions,docs,payload.matrix)
    model=str(result.get('model_version','')).strip()
    if not model:raise HTTPException(502,'Dịch vụ sinh câu hỏi không ghi nhận model thực tế')
    return questions,model[:200]


async def reserve_generation(user):
    from redis.asyncio import Redis
    client=Redis.from_url(settings.REDIS_URL,socket_timeout=2,socket_connect_timeout=2)
    try:
        count=await client.eval("local n=redis.call('INCR',KEYS[1]); if n==1 then redis.call('EXPIRE',KEYS[1],60) end; return n",1,'studio:generation:'+str(user.id))
    except Exception as exc:
        raise HTTPException(503,'Chưa kiểm tra được hạn mức sinh câu hỏi; hãy thử lại sau') from exc
    finally:
        await client.aclose()
    if count>5:raise HTTPException(429,'Tối đa 5 lượt sinh câu hỏi mỗi phút; hãy thử lại sau')


@router.post('/generate-questions')
async def generate(payload:GenerateRequest,user:User=Depends(teacher),db:AsyncSession=Depends(get_db)):
    docs=await owned_documents(db,user,payload.document_ids)
    await reserve_generation(user)
    questions,model=await generated_questions(payload,docs)
    draft=QuizDraft(owner_id=user.id,document_ids=[str(d.id) for d in docs],questions=[q.model_dump(mode='json') for q in questions],
                    configuration=payload.model_dump(mode='json'),model_version=model)
    db.add(draft);await db.commit();await db.refresh(draft);return draft

class ReviewInput(BaseModel):
    questions:list[DraftQuestion]=Field(min_length=1,max_length=40)

async def owned_draft(db,user,draft_id):
    draft=(await db.execute(select(QuizDraft).where(QuizDraft.id==draft_id,QuizDraft.owner_id==user.id).with_for_update())).scalar_one_or_none()
    if not draft:raise HTTPException(404,'Không tìm thấy bản thảo của bạn')
    return draft


class RegenerateInput(BaseModel):
    index:int=Field(ge=0,le=39)
    guidance:str=Field(default='',max_length=2000)


@router.post('/drafts/{draft_id}/regenerate')
async def regenerate(draft_id:UUID,payload:RegenerateInput,user:User=Depends(teacher),db:AsyncSession=Depends(get_db)):
    from datetime import datetime,timezone
    draft=await owned_draft(db,user,draft_id)
    if draft.saved_question_ids:raise HTTPException(409,'Bản thảo đã lưu vào ngân hàng; không sinh lại câu đã giao')
    if payload.index>=len(draft.questions):raise HTTPException(422,'Vị trí câu hỏi không tồn tại')
    original=DraftQuestion.model_validate(draft.questions[payload.index])
    docs=await owned_documents(db,user,[original.document_id])
    await reserve_generation(user)
    questions,model=await generated_questions(GenerateRequest(document_ids=[original.document_id],
        matrix={original.cognitive_level:1},guidance=payload.guidance),docs)
    changed=list(draft.questions);changed[payload.index]=questions[0].model_dump(mode='json');draft.questions=changed
    config=dict(draft.configuration)
    config['regenerations']=[*config.get('regenerations',[]),{'index':payload.index,'model_version':model,'generated_at':datetime.now(timezone.utc).isoformat()}]
    draft.configuration=config
    if draft.model_version!=model:draft.model_version='MULTIPLE_MODELS: see configuration.regenerations'
    await db.commit();await db.refresh(draft)
    return draft

@router.put('/drafts/{draft_id}')
async def edit_draft(draft_id:UUID,payload:ReviewInput,user:User=Depends(teacher),db:AsyncSession=Depends(get_db)):
    draft=await owned_draft(db,user,draft_id)
    if draft.saved_question_ids:raise HTTPException(409,'Bản thảo đã lưu; không thay đổi câu hỏi đã được giao')
    docs=await owned_documents(db,user,[UUID(x) for x in draft.document_ids]);validate_sources(payload.questions,docs)
    draft.questions=[q.model_dump(mode='json') for q in payload.questions]
    await db.commit();return draft

@router.post('/drafts/{draft_id}/save')
async def save_draft(draft_id:UUID,user:User=Depends(teacher),db:AsyncSession=Depends(get_db)):
    draft=await owned_draft(db,user,draft_id)
    if draft.saved_question_ids:return {'question_ids':draft.saved_question_ids,'reused':True}
    shared_review_id=None
    if draft.configuration.get('sharing_scope')=='DEPARTMENT':
        from src.api.v1.workspaces import fingerprint
        from src.models.school import PeerReview
        shared_review_id=await db.scalar(select(PeerReview.id).where(PeerReview.draft_id==draft.id,
            PeerReview.classroom_id==UUID(draft.configuration['review_classroom_id']),PeerReview.fingerprint==fingerprint(draft),PeerReview.status=='APPROVED'))
        if shared_review_id is None:raise HTTPException(409,'Đề dùng chung cần được tổ trưởng duyệt đúng phiên bản trước khi lưu ngân hàng')
    docs=await owned_documents(db,user,[UUID(x) for x in draft.document_ids]);by_id={str(d.id):d for d in docs}
    questions=[DraftQuestion.model_validate(q) for q in draft.questions];validate_sources(questions,docs)
    ids=[]
    for item in questions:
        doc=by_id[str(item.document_id)]
        approved=doc.status=='PUBLISHED' and bool(doc.source_url and doc.usage_rights)
        q=Question(usage_scope='DEPARTMENT' if shared_review_id else 'CLASS_PRIVATE',topic_id=doc.topic_id,content=item.content,difficulty_level=DIFFICULTY[item.cognitive_level],explanation=item.explanation,
                   source_reference=f'document:{doc.id}#chunk={item.chunk_id}',irt_parameter_status='ASSUMED',
                   created_by=user.id,review_status='APPROVED' if approved else 'TEACHER_APPROVED',is_active=approved)
        db.add(q);await db.flush();ids.append(str(q.id))
        for i,content in enumerate(item.options):db.add(QuestionOption(question_id=q.id,option_key='ABCD'[i],content=content,is_correct=i==item.correct_index,order_index=i+1))
        db.add(QuestionProvenance(question_id=q.id,shared_review_id=shared_review_id,document_id=doc.id,owner_id=user.id,grade=doc.grade,textbook=doc.textbook,
                                  cognitive_level=item.cognitive_level,source_quote=item.source_quote,chunk_id=item.chunk_id))
    draft.saved_question_ids=ids;await db.commit();return {'question_ids':ids,'reused':False}

@router.get('/drafts/{draft_id}/export')
async def export(draft_id:UUID,user:User=Depends(teacher),db:AsyncSession=Depends(get_db)):
    draft=await owned_draft(db,user,draft_id)
    return Response(await asyncio.to_thread(export_docx,draft.questions),media_type='application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                    headers={'Content-Disposition':'attachment; filename="de-kiem-tra.docx"'})
