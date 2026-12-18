from src.services.workspace_grants import feature_user
from uuid import UUID
from pathlib import Path
import hashlib,json
import asyncio
import httpx
from urllib.parse import urlparse
from fastapi import APIRouter, Depends, HTTPException, UploadFile, File, Form, Response
from pydantic import BaseModel, Field, HttpUrl
from sqlalchemy import select, func, update, text as sql_text
from sqlalchemy.orm import defer
from sqlalchemy.ext.asyncio import AsyncSession
from src.core.database import get_db
from src.core.security import require_role
from src.core.config import settings
from src.models.entities import User, HistoricalTopic, Question, QuestionOption
from src.models.workflows import TeachingDocument, QuizDraft, QuestionProvenance
from src.services.document_studio import Book, DraftQuestion, GenerateRequest, DIFFICULTY, extract_document, validate_sources, export_docx, source_sections, generation_documents

router=APIRouter(prefix='/teacher/documents',tags=['Document-to-Quiz Studio'])
teacher=feature_user('documents')

async def owned_documents(db,user,ids,lock=False,allow_processing=False):
    statement=select(TeachingDocument).where(TeachingDocument.id.in_(ids),TeachingDocument.owner_id==user.id).options(defer(TeachingDocument.file_bytes))
    if lock:statement=statement.order_by(TeachingDocument.id).with_for_update()
    docs=(await db.execute(statement)).scalars().all()
    if len(docs)!=len(set(ids)):raise HTTPException(404,'Không tìm thấy tài liệu của bạn')
    if not allow_processing and any(d.status in ('OCR_PENDING','OCR_FAILED') for d in docs):
        raise HTTPException(409, 'Tài liệu chưa nhận dạng xong. Hãy chờ hoàn tất hoặc thử OCR lại.')
    return docs

def document_view(d,full=False):
    result={'id':str(d.id),'title':d.title,'grade':d.grade,'textbook':d.textbook,'topic_id':str(d.topic_id),
            'filename':d.filename,'sha256':d.sha256,'status':d.status,'review_note':d.review_note,
            'source_url':d.source_url,
            'characters':len(d.text),'created_at':d.created_at}
    if full:result.update(text=d.text,chunks=d.chunks)
    return result

async def enqueue_ocr(db,doc):
    from src.workers.celery_app import celery_app
    identifier,checksum=doc.id,doc.sha256
    await db.close()
    try:
        await asyncio.to_thread(celery_app.send_task,'tasks.document_ocr',args=[str(identifier)],retry=False)
    except Exception:
        # A lost broker response can follow successful delivery. Do not overwrite
        # a result already committed by the worker.
        await db.execute(update(TeachingDocument).where(
            TeachingDocument.id==identifier,TeachingDocument.sha256==checksum,
            TeachingDocument.status=='OCR_PENDING').values(status='OCR_FAILED',
                review_note='Chưa kết nối được bộ nhận dạng. Hãy thử lại từ danh sách tài liệu.'))
        await db.commit()
        raise HTTPException(503,'Tài liệu đã lưu nhưng chưa gửi được yêu cầu nhận dạng. Hãy thử lại từ danh sách tài liệu.') from None

@router.post('/upload')
async def upload(title:str=Form(min_length=1,max_length=200),grade:int=Form(ge=6,le=12),textbook:Book=Form(),
                 topic_id:UUID=Form(),source_url:str|None=Form(default=None,max_length=2000),
                 stage:str=Form(default='',max_length=120),kind:str=Form(default='',max_length=60),
                 file:UploadFile=File(),user:User=Depends(teacher),db:AsyncSession=Depends(get_db)):
    from src.services.library_workspace import validate_classification
    classification=validate_classification(stage,kind)
    if not title.strip():raise HTTPException(422,'Nhập tiêu đề tài liệu')
    if source_url:
        parsed=urlparse(source_url.strip())
        if parsed.scheme not in ('http','https') or not parsed.netloc:
            raise HTTPException(422,'URL nguồn phải dùng HTTP hoặc HTTPS')
    if not await db.get(HistoricalTopic,topic_id):raise HTTPException(404,'Chuyên đề không tồn tại')
    owner_id=user.id
    await db.close()
    from src.services.document_storage import configured,upload_file as store_original,StorageError,MAX_BYTES,READ_BYTES
    storage={};legacy_bytes=b'';size=0;digest=hashlib.sha256()
    filename=Path((file.filename or '').replace('\\','/')).name[:255]
    pending=False
    try:
        while True:
            chunk=await file.read(min(READ_BYTES,MAX_BYTES-size+1))
            if not chunk:break
            size+=len(chunk)
            if size>MAX_BYTES:raise HTTPException(413,'Tệp tối đa 100 MB')
            digest.update(chunk)
        checksum=digest.hexdigest()
        use_cloud=configured()
        if not use_cloud and (settings.ENVIRONMENT=='production' or size>30_000_000):
            raise HTTPException(503,'Cần cấu hình kho Cloudinary để lưu tài liệu lớn. Liên hệ quản trị viên.')
        await file.seek(0)
        raw=await file.read()
        try:
            text,chunks=await asyncio.to_thread(extract_document,filename,raw)
        except HTTPException as exc:
            if exc.detail!='OCR_REQUIRED':raise
            text,chunks,pending='',[],True
        finally:del raw
        if use_cloud:
            try:storage={'original':await asyncio.to_thread(store_original,file.file,filename,checksum,size)}
            except StorageError:raise HTTPException(503,'Chưa lưu được bản gốc lên kho riêng tư. Kiểm tra kết nối và dung lượng Cloudinary rồi thử lại.') from None
        else:
            await file.seek(0);legacy_bytes=await file.read()
    finally:
        await file.close()
    doc=TeachingDocument(owner_id=owner_id,topic_id=topic_id,title=title.strip(),grade=grade,textbook=textbook,
                         filename=filename,sha256=checksum,file_bytes=legacy_bytes,storage_metadata=storage,text=text,chunks=chunks,
                         source_url=(source_url or '').strip() or None)
    if pending:doc.status='OCR_PENDING';doc.review_note='Đang nhận dạng chữ từ PDF. Tài liệu dài có thể mất vài phút.'
    db.add(doc)
    await db.flush()
    # Save source and classification in the same transaction, including OCR drafts.
    await db.execute(sql_text('INSERT INTO library_metadata(document_id,metadata) VALUES(:id,CAST(:metadata AS jsonb))'),
                     {'id':doc.id,'metadata':json.dumps(classification)})
    await db.commit();await db.refresh(doc)
    if pending:await enqueue_ocr(db,doc)
    elif storage:
        from src.workers.celery_app import celery_app
        await db.close()
        try:await asyncio.to_thread(celery_app.send_task,'tasks.prepare_document_pages',args=[str(doc.id)],retry=False)
        except Exception:pass  # Source remains readable; derivative preparation can be retried.
    return document_view(doc,True)

# Explicit summary projection: list requests must not fetch binary sources/chunks.
DOCUMENT_SUMMARY=(TeachingDocument.id,TeachingDocument.owner_id,TeachingDocument.topic_id,
                  TeachingDocument.title,TeachingDocument.grade,TeachingDocument.textbook,
                  TeachingDocument.filename,TeachingDocument.sha256,TeachingDocument.status,
                  TeachingDocument.review_note,TeachingDocument.source_url,
                  TeachingDocument.created_at)

@router.get('')
async def documents(user:User=Depends(teacher),db:AsyncSession=Depends(get_db),
                    page:int|None=None,page_size:int=6,q:str='',status:str='',grade:int|None=None,textbook:str='',ids:str=''):
    if (page is not None and page<1) or not 1<=page_size<=50 or len(q)>200 or len(textbook)>120 or (grade is not None and grade not in range(6,13)):
        raise HTTPException(422,'Bộ lọc không hợp lệ')
    if status and status not in ('PRIVATE','PENDING','PUBLISHED','CLASS_PUBLISHED','REJECTED','OCR_PENDING','OCR_FAILED'):raise HTTPException(422,'Trạng thái không hợp lệ')
    criteria=[TeachingDocument.owner_id==user.id]
    if q.strip():
        import re
        term=re.sub(r'[-_\s]+',' ',q.strip()).lower()
        title=func.regexp_replace(func.lower(TeachingDocument.title),r'[-_\s]+',' ','g')
        criteria.append(func.strpos(title,term)>0)
    if status:criteria.append(TeachingDocument.status==status)
    if grade is not None:criteria.append(TeachingDocument.grade==grade)
    if textbook:criteria.append(TeachingDocument.textbook==textbook)
    if ids:
        try:
            values=[UUID(value) for value in ids.split(',')]
            if len(values)>50:raise ValueError()
        except ValueError:raise HTTPException(422,'Danh sách tài liệu không hợp lệ') from None
        criteria.append(TeachingDocument.id.in_(values))
    statement=select(*DOCUMENT_SUMMARY,func.length(TeachingDocument.text).label('characters')).where(*criteria).order_by(TeachingDocument.created_at.desc(),TeachingDocument.id)
    total=await db.scalar(select(func.count()).select_from(TeachingDocument).where(*criteria)) if page is not None else None
    if page is not None:statement=statement.limit(page_size).offset((page-1)*page_size)
    items=[{**dict(row),'id':str(row['id']),'topic_id':str(row['topic_id'])} for row in (await db.execute(statement)).mappings()]
    # owner_id is used only in SQL scope, never added to the existing response.
    for item in items:item.pop('owner_id',None)
    return items if page is None else {'items':items,'total':total,'page':page,'page_size':page_size}

@router.get('/drafts')
async def drafts(user:User=Depends(teacher),db:AsyncSession=Depends(get_db)):
    return (await db.execute(select(QuizDraft).where(QuizDraft.owner_id==user.id).order_by(QuizDraft.created_at.desc()))).scalars().all()

@router.get('/{document_id}')
async def document(document_id:UUID,user:User=Depends(teacher),db:AsyncSession=Depends(get_db)):
    return document_view((await owned_documents(db,user,[document_id],allow_processing=True))[0],True)

@router.get('/{document_id}/question-sections')
async def question_sections(document_id:UUID,user:User=Depends(teacher),db:AsyncSession=Depends(get_db)):
    doc=(await owned_documents(db,user,[document_id]))[0]
    return {'document_id':str(doc.id),'title':doc.title,**source_sections(doc)}


@router.post('/{document_id}/retry-ocr')
async def retry_ocr(document_id:UUID,user:User=Depends(teacher),db:AsyncSession=Depends(get_db)):
    doc=(await owned_documents(db,user,[document_id],allow_processing=True))[0]
    if doc.status not in ('OCR_FAILED','OCR_PENDING'):raise HTTPException(409,'Tài liệu không cần nhận dạng lại')
    if doc.status=='OCR_FAILED':
        doc.status='OCR_PENDING';doc.review_note='Đang nhận dạng chữ từ PDF.';await db.commit()
    await enqueue_ocr(db,doc)
    return document_view(doc)

@router.post('/{document_id}/request-publication')
async def request_publication(document_id:UUID,user:User=Depends(teacher),db:AsyncSession=Depends(get_db)):
    doc=(await owned_documents(db,user,[document_id],lock=True))[0]
    if not doc.source_url:
        raise HTTPException(422,'Cần ghi URL nguồn trước khi gửi duyệt')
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


@router.post('/{document_id}/fast-track-publish')
async def fast_track_publish(document_id:UUID,user:User=Depends(teacher),db:AsyncSession=Depends(get_db)):
    """Cơ chế Hậu kiểm (Fast-Track): GV tự xuất bản tài liệu nội bộ để giao bài ngay cho lớp mình."""
    doc=(await owned_documents(db,user,[document_id],lock=True))[0]
    if doc.status=='PUBLISHED':
        raise HTTPException(409,'Tài liệu đã được xuất bản chính thức')
    if doc.status=='CLASS_PUBLISHED':
        return {'status':doc.status,'reused':True,'activated_questions':0}
    from src.services.content_review import source_valid
    if doc.status != 'PRIVATE':
        raise HTTPException(409,'Chỉ tài liệu riêng tư mới có thể chuyển sang dùng cho lớp.')
    if not (doc.text or '').strip() or not doc.chunks:
        raise HTTPException(422,'Tài liệu chưa có nội dung đọc được.')
    if not source_valid(doc.source_url):
        raise HTTPException(422,'Bổ sung đường dẫn nguồn trước khi dùng cho lớp.')
    doc.status='CLASS_PUBLISHED'
    doc.review_note='Tài liệu lớp học nội bộ (Tự xuất bản - Chờ hậu kiểm)'
    linked=(await db.execute(select(Question).join(QuestionProvenance,QuestionProvenance.question_id==Question.id).where(
        QuestionProvenance.document_id==doc.id,Question.usage_scope=='CLASS_PRIVATE',Question.created_by==user.id,
        Question.review_status=='TEACHER_APPROVED').with_for_update())).scalars().all()
    for q in linked:
        q.review_status='APPROVED';q.is_active=True
    from uuid import uuid4
    from src.services.school import audit
    from src.services.notifications import notify_admins
    audit(db,user,'TEACHER_FAST_TRACK_PUBLISH',doc.id)
    await notify_admins(db,event_key=f'document-fast-track:{doc.id}:{uuid4()}',kind='REVIEW_REQUESTED',
        title='Tài liệu lớp học nội bộ mới (Hậu kiểm)',body=f'{doc.title} · GV tự xuất bản để giao bài',
        entity_type='document',entity_id=doc.id)
    await db.commit()
    return {'status':doc.status,'reused':False,'activated_questions':len(linked)}


@router.delete('/{document_id}')
async def delete_document(document_id:UUID,user:User=Depends(teacher),db:AsyncSession=Depends(get_db)):
    from sqlalchemy.exc import IntegrityError
    doc=(await owned_documents(db,user,[document_id],lock=True,allow_processing=True))[0]
    if doc.status not in ('PRIVATE','REJECTED','OCR_FAILED'):
        raise HTTPException(409,'Chỉ xóa được tài liệu bản nháp, bị từ chối hoặc lỗi nhận dạng.')
    checks=[
        select(QuizDraft.id).where(QuizDraft.document_ids.contains([str(document_id)])),
        select(QuestionProvenance.question_id).where(QuestionProvenance.document_id==document_id),
        select(Question.id).where(Question.source_reference.like(f'document:{document_id}#%')),
    ]
    for check in checks:
        if await db.scalar(check.limit(1)) is not None:
            raise HTTPException(409,'Tài liệu đang có bản thảo hoặc câu hỏi liên kết; hãy xóa bản thảo trước.')
    params={'id':document_id}
    if await db.scalar(sql_text('SELECT 1 FROM personal_documents WHERE document_id=:id LIMIT 1'),params):
        raise HTTPException(409,'Học sinh đã lưu bản cá nhân nên không thể xóa tài liệu.')
    try:
        await db.execute(sql_text('DELETE FROM library_manifests WHERE document_id=:id'),params)
        await db.execute(sql_text('DELETE FROM library_metadata WHERE document_id=:id'),params)
        await db.delete(doc)
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(409,'Tài liệu còn dữ liệu liên quan nên không thể xóa.') from exc
    return {'deleted':True}


class SourceInput(BaseModel):
    source_url:HttpUrl


@router.put('/{document_id}/source')
async def update_source(document_id:UUID,payload:SourceInput,user:User=Depends(teacher),db:AsyncSession=Depends(get_db)):
    doc=(await owned_documents(db,user,[document_id],lock=True))[0]
    if doc.status in ('PUBLISHED','PENDING'):
        raise HTTPException(409,'Nguồn đang duyệt hoặc đã xuất bản; quản trị viên cần thu hồi trước khi sửa')
    doc.source_url=str(payload.source_url)
    await db.commit()
    return document_view(doc)

async def generated_questions(payload,docs):
    if docs and len({(d.grade,d.textbook) for d in docs})!=1:raise HTTPException(422,'Chọn tài liệu cùng khối và bộ sách')
    scoped=generation_documents(payload,docs) if docs else []
    if not settings.STUDIO_INTERNAL_TOKEN:raise HTTPException(503,'Chưa cấu hình kết nối dịch vụ sinh câu hỏi')
    sources=[{'document_id':str(d.id),'chunk_id':c['id'],'text':c['text']} for d in scoped for c in d.chunks]
    try:
        async with httpx.AsyncClient(timeout=100) as client:
            response=await client.post(settings.AI_ENGINE_URL.rstrip('/')+'/documents/generate-questions',
                headers={'X-Studio-Token':settings.STUDIO_INTERNAL_TOKEN},json={'sources':sources,'matrix':payload.matrix,'guidance':payload.guidance})
        if response.status_code==503:raise HTTPException(503,'Dịch vụ sinh câu hỏi chưa được cấu hình/sẵn sàng')
        if response.status_code==429:raise HTTPException(429,'Dịch vụ sinh câu hỏi đang giới hạn yêu cầu; hãy thử lại sau')
        if response.status_code>=400:
            detail=''
            try:detail=str(response.json().get('detail','')).strip()
            except Exception:pass
            raise HTTPException(502,detail or 'Không sinh được bản thảo hợp lệ; chưa lưu câu hỏi nào')
        result=response.json()
        questions=[DraftQuestion.model_validate(q) for q in result['questions']]
    except HTTPException:
        raise
    except (httpx.HTTPError,ValueError,KeyError,TypeError) as exc:
        raise HTTPException(502,'Không sinh được bản thảo hợp lệ; chưa lưu câu hỏi nào') from exc
    validate_sources(questions,scoped,payload.matrix)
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
    if count>5:raise HTTPException(429,'Tài khoản đã đạt giới hạn 5 lượt yêu cầu AI trong một phút. Hạn mức này dùng chung cho các tác vụ AI; vui lòng chờ rồi thử lại.')


@router.post('/generate-questions')
async def generate(payload:GenerateRequest,user:User=Depends(teacher),db:AsyncSession=Depends(get_db)):
    docs=await owned_documents(db,user,payload.document_ids) if payload.document_ids else []
    if docs:generation_documents(payload,docs)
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
    doc_ids=[original.document_id] if original.document_id else [UUID(x) for x in draft.document_ids]
    docs=await owned_documents(db,user,doc_ids) if doc_ids else []
    request=GenerateRequest(document_ids=doc_ids,matrix={original.cognitive_level:1},guidance=payload.guidance,
        source_ranges=[r for r in draft.configuration.get('source_ranges',[]) if str(r.get('document_id')) in {str(d.id) for d in docs}])
    if docs:generation_documents(request,docs)
    await reserve_generation(user)
    questions,model=await generated_questions(request,docs)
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
    docs=await owned_documents(db,user,[UUID(x) for x in draft.document_ids]) if draft.document_ids else []
    validate_sources(payload.questions,docs)
    draft.questions=[q.model_dump(mode='json') for q in payload.questions]
    await db.commit();return draft

@router.delete('/drafts/{draft_id}')
async def delete_draft(draft_id:UUID,user:User=Depends(teacher),db:AsyncSession=Depends(get_db)):
    from sqlalchemy.exc import IntegrityError
    from src.models.school import PeerReview

    draft=await owned_draft(db,user,draft_id)
    if draft.saved_question_ids:
        raise HTTPException(409,'Bản thảo đã lưu câu hỏi vào ngân hàng nên không thể xóa.')
    if await db.scalar(select(PeerReview.id).where(PeerReview.draft_id==draft_id).limit(1)):
        raise HTTPException(409,'Bản thảo đã có hồ sơ thẩm định nên không thể xóa.')
    await db.delete(draft)
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(409,'Bản thảo đang được sử dụng nên không thể xóa.') from exc
    return {'deleted':True}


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
        if shared_review_id is None:raise HTTPException(409,'Đề dùng chung cần được quản trị viên duyệt đúng phiên bản trước khi lưu ngân hàng')
    docs=await owned_documents(db,user,[UUID(x) for x in draft.document_ids]) if draft.document_ids else []
    by_id={str(d.id):d for d in docs}
    default_topic_id=docs[0].topic_id if docs else await db.scalar(select(HistoricalTopic.id).limit(1))
    questions=[DraftQuestion.model_validate(q) for q in draft.questions];validate_sources(questions,docs)
    ids=[]
    for item in questions:
        doc=by_id.get(str(item.document_id)) if item.document_id else (docs[0] if docs else None)
        if doc is not None:
            officially_published=doc.status=='PUBLISHED' and bool(doc.source_url)
            approved=officially_published or (shared_review_id is None and doc.status=='CLASS_PUBLISHED')
            q=Question(usage_scope='DEPARTMENT' if shared_review_id else 'CLASS_PRIVATE',topic_id=doc.topic_id,content=item.content,difficulty_level=DIFFICULTY[item.cognitive_level],explanation=item.explanation,
                       source_reference=f'document:{doc.id}#chunk={item.chunk_id or "0"}',irt_parameter_status='ASSUMED',
                       created_by=user.id,review_status='APPROVED' if approved else 'TEACHER_APPROVED',is_active=approved)
            db.add(q);await db.flush();ids.append(str(q.id))
            for i,content in enumerate(item.options):db.add(QuestionOption(question_id=q.id,option_key='ABCD'[i],content=content,is_correct=i==item.correct_index,order_index=i+1))
            db.add(QuestionProvenance(question_id=q.id,shared_review_id=shared_review_id,document_id=doc.id,owner_id=user.id,grade=doc.grade,textbook=doc.textbook,
                                      cognitive_level=item.cognitive_level,source_quote=item.source_quote or item.content[:200],chunk_id=item.chunk_id or '0'))
        else:
            q=Question(usage_scope='CLASS_PRIVATE',topic_id=default_topic_id,content=item.content,difficulty_level=DIFFICULTY[item.cognitive_level],explanation=item.explanation,
                       source_reference='custom-matrix',irt_parameter_status='ASSUMED',
                       created_by=user.id,review_status='APPROVED',is_active=True)
            db.add(q);await db.flush();ids.append(str(q.id))
            for i,content in enumerate(item.options):db.add(QuestionOption(question_id=q.id,option_key='ABCD'[i],content=content,is_correct=i==item.correct_index,order_index=i+1))
    draft.saved_question_ids=ids;await db.commit();return {'question_ids':ids,'reused':False}

@router.get('/drafts/{draft_id}/export')
async def export(draft_id:UUID,user:User=Depends(teacher),db:AsyncSession=Depends(get_db)):
    draft=await owned_draft(db,user,draft_id)
    return Response(await asyncio.to_thread(export_docx,draft.questions),media_type='application/vnd.openxmlformats-officedocument.wordprocessingml.document',
                    headers={'Content-Disposition':'attachment; filename="de-kiem-tra.docx"'})
