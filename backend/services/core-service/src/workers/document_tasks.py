"""OCR without holding a database connection during CPU work."""
import asyncio
from contextlib import suppress
from uuid import UUID
from sqlalchemy import select, update
from redis.exceptions import LockError
from src.workers.celery_app import celery_app


@celery_app.task(bind=True, name='tasks.document_ocr', soft_time_limit=3500, time_limit=3600)
def document_ocr(self, document_id):
    # Redis deliveries can repeat while a long task is running. A lease prevents
    # duplicate OCR across workers without a long PostgreSQL row lock.
    identifier = str(UUID(document_id))
    lease = celery_app.backend.client.lock('history:document-ocr:'+identifier, timeout=3700, blocking=False)
    if not lease.acquire(blocking=False):
        raise self.retry(countdown=30, max_retries=130)
    try:
        return asyncio.run(process(identifier))
    except Exception:
        # DB/network failure: pending data remains durable and can be retried.
        raise self.retry(countdown=30, max_retries=3) from None
    finally:
        with suppress(LockError):
            lease.release()


async def process(document_id):
    from src.core.database import AsyncSessionLocal, engine
    from src.models.workflows import TeachingDocument
    from src.services.document_studio import extract_document
    from fastapi import HTTPException
    identifier = UUID(document_id)
    try:
        async with AsyncSessionLocal() as db:
            snapshot = (await db.execute(select(
                TeachingDocument.sha256, TeachingDocument.filename, TeachingDocument.file_bytes, TeachingDocument.storage_metadata
            ).where(TeachingDocument.id == identifier, TeachingDocument.status == 'OCR_PENDING'))).first()
        if snapshot is None:
            return {'status': 'SKIPPED'}
        checksum, filename, raw, storage = snapshot
        try:
            if storage and storage.get('original'):
                from src.services.document_storage import download
                raw=await asyncio.to_thread(download,storage['original'],checksum)
            report = {}
            text, chunks = await asyncio.to_thread(extract_document, filename, raw, ocr=True, ocr_report=report)
            note = 'Đã nhận dạng chữ tự động. Giáo viên cần đối chiếu với PDF gốc trước khi sử dụng.'
            if report.get('empty_pages'):
                note += ' Trang chưa tìm thấy chữ (có thể là trang ảnh/trống): ' + ', '.join(map(str, report['empty_pages'])) + '.'
            values = dict(text=text, chunks=chunks, status='PRIVATE', review_note=note)
        except Exception as exc:
            values = dict(status='OCR_FAILED', review_note=str(exc.detail) if isinstance(exc, HTTPException)
                          else 'Nhận dạng chữ chưa hoàn tất. Hãy thử lại hoặc chia nhỏ PDF.')
        # A revoked/changed/completed document must not be overwritten by an old task.
        async with AsyncSessionLocal() as db:
            result = await db.execute(update(TeachingDocument).where(
                TeachingDocument.id == identifier, TeachingDocument.sha256 == checksum,
                TeachingDocument.status == 'OCR_PENDING').values(**values))
            await db.commit()
        if result.rowcount and values['status']=='PRIVATE' and storage and storage.get('original'):
            celery_app.send_task('tasks.prepare_document_pages',args=[document_id],retry=False)
        return {'status': values['status'] if result.rowcount else 'SKIPPED'}
    finally:
        await engine.dispose()


@celery_app.task(name='tasks.persist_document_page',autoretry_for=(Exception,),retry_backoff=True,max_retries=3,soft_time_limit=140,time_limit=150)
def persist_document_page(document_id,checksum,page,encoded):
    return asyncio.run(persist_page(document_id,checksum,page,encoded))

async def persist_page(document_id,checksum,page,encoded):
    import base64,hashlib,json,re
    from sqlalchemy import text
    from src.core.database import AsyncSessionLocal,engine
    from src.models.workflows import TeachingDocument
    from src.services.cloudinary_storage import upload
    if not re.fullmatch('[a-f0-9]{64}',checksum) or not 0<=page<=300 or len(encoded)>2_000_000:raise ValueError('Invalid page payload')
    data=base64.b64decode(encoded,validate=True)
    digest=hashlib.sha256(data).hexdigest()
    try:
        async with AsyncSessionLocal() as db:
            meta=await db.scalar(select(TeachingDocument.storage_metadata).where(TeachingDocument.id==UUID(document_id),TeachingDocument.sha256==checksum,TeachingDocument.status.in_(['PRIVATE','PENDING','PUBLISHED','CLASS_PUBLISHED'])))
        if meta is None:return {'status':'SKIPPED'}
        if meta.get('pages',{}).get(str(page),{}).get('sha256')==digest:return {'status':'REUSED'}
        reference=await asyncio.to_thread(upload,data,digest)
        async with AsyncSessionLocal() as db:
            await db.execute(text("UPDATE teaching_documents SET storage_metadata=jsonb_set(storage_metadata,'{pages}',COALESCE(storage_metadata->'pages','{}'::jsonb)||CAST(:ref AS jsonb),true) WHERE id=:id AND sha256=:sha AND status IN ('PRIVATE','PENDING','PUBLISHED')"),{'id':UUID(document_id),'sha':checksum,'ref':json.dumps({str(page):reference})})
            await db.commit()
        return {'status':'STORED'}
    finally:await engine.dispose()


@celery_app.task(name='tasks.prepare_document_pages',autoretry_for=(Exception,),retry_backoff=True,max_retries=3,soft_time_limit=140,time_limit=150)
def prepare_document_pages(document_id,page=0):
    return asyncio.run(prepare_pages(document_id,page))

async def prepare_pages(document_id,page=0):
    import base64
    from io import BytesIO
    from pypdf import PdfReader
    from src.core.database import AsyncSessionLocal,engine
    from src.models.workflows import TeachingDocument
    from src.services.document_storage import download
    from src.services.document_cover import cached,store,cover
    try:
        async with AsyncSessionLocal() as db:
            row=(await db.execute(select(TeachingDocument.sha256,TeachingDocument.filename,TeachingDocument.storage_metadata).where(
                TeachingDocument.id==UUID(document_id),TeachingDocument.status.in_(['PRIVATE','PENDING','PUBLISHED','CLASS_PUBLISHED'])))).first()
        if not row:return {'status':'SKIPPED'}
        checksum,filename,meta=row
        if not meta.get('original'):return {'status':'SKIPPED'}
        raw=await asyncio.to_thread(cached,checksum,'source')
        if raw is None:
            raw=await asyncio.to_thread(download,meta['original'],checksum)
            await asyncio.to_thread(store,checksum,'source',raw)
        count=meta.get('page_count')
        if count is None:
            count=len(PdfReader(BytesIO(raw)).pages) if filename.lower().endswith('.pdf') else 0
            from sqlalchemy import text
            async with AsyncSessionLocal() as db:
                await db.execute(text("UPDATE teaching_documents SET storage_metadata=storage_metadata||CAST(:value AS jsonb) WHERE id=:id AND sha256=:sha"),{'id':UUID(document_id),'sha':checksum,'value':'{"page_count":'+str(count)+'}'})
                await db.commit()
        if type(count) is not int or count>300 or not 0<=page<=count:raise ValueError('Invalid page count')
        if str(page) not in meta.get('pages',{}):
            image=await asyncio.to_thread(cover,checksum,filename,raw,page)
            if image:
                result=await persist_page(document_id,checksum,page,base64.b64encode(image).decode('ascii'))
                if result['status']=='SKIPPED':return result
        if page<count:
            celery_app.send_task('tasks.prepare_document_pages',args=[document_id,page+1],retry=False)
        return {'status':'PREPARED','page':page,'pages':count}
    finally:await engine.dispose()
