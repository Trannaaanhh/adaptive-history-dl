"""Resolve only the published pages selected in the student reader."""
import asyncio
import re
import uuid

from fastapi import HTTPException
from pydantic import BaseModel, Field
from sqlalchemy import text

from src.api.v1.learning_library import published
from src.core.database import AsyncSessionLocal
from src.services.library_workspace import configuration, version

class ReaderContext(BaseModel):
    document_id: uuid.UUID
    version: str = Field(max_length=150)
    start: int = Field(ge=1)
    end: int = Field(ge=1)
    quote: str = Field(default='', max_length=6000)

async def resolve_reader(db, user, context):
    from src.services.workspace_grants import authorize_feature
    if user.role != 'STUDENT':
        raise HTTPException(403, 'Công cụ đọc dành cho học sinh.')
    await authorize_feature(db,getattr(user,'user',user),'STUDENT','student')
    doc=await published(db,context.document_id,summary=True)
    if version(doc,await configuration(db,doc)) != context.version:
        raise HTTPException(409,'Tài liệu đã thay đổi. Hãy mở lại sách.')
    if not 0 <= context.end-context.start < 5:
        raise HTTPException(422,'Chọn từ một đến năm trang liên tiếp.')
    record=(await db.execute(text("""
        SELECT jsonb_array_length(pages), ARRAY(
          SELECT pages->i->>'text' FROM generate_series(CAST(:first_page AS integer),CAST(:last_page AS integer)) AS i ORDER BY i
        ) FROM library_manifests WHERE document_id=:id AND source_sha=:sha
    """),dict(first_page=context.start-1,last_page=context.end-1,id=doc.id,sha=doc.sha256))).first()
    if not record or context.end>record[0]:
        raise HTTPException(422,'Phạm vi trang chưa có trong bản đang đọc. Hãy mở lại sách.')
    count, extracted=record
    pages=list(extracted)
    missing=[i for i,value in enumerate(pages) if len((value or '').strip())<30]
    if missing and doc.filename.lower().endswith('.pdf'):
        from src.services.document_ocr import recognize_pdf
        from src.services.document_storage import source_bytes
        from src.models.workflows import TeachingDocument
        from redis.asyncio import Redis
        from src.core.config import settings
        async with Redis.from_url(settings.REDIS_URL,decode_responses=True) as cache:
            def key(i):return f'reader:ocr:v1:{doc.sha256}:{context.start+i}'
            cached=await cache.mget([key(i) for i in missing])
            for i,value in zip(missing,cached):
                if value:pages[i]=value
            missing=[i for i,value in zip(missing,cached) if not value]
            if missing:
                # Storage may close its session after resolving a private asset.
                async with AsyncSessionLocal() as storage:
                    from sqlalchemy import select
                    from sqlalchemy.orm import load_only
                    source=await storage.scalar(select(TeachingDocument).options(load_only(TeachingDocument.id,TeachingDocument.sha256,TeachingDocument.storage_metadata)).where(TeachingDocument.id==doc.id))
                    raw=await source_bytes(storage,source)
                absolute=[context.start-1+i for i in missing]
                recognized=await asyncio.to_thread(recognize_pdf,raw,['']*count,absolute)
                for i,index in zip(missing,absolute):
                    if recognized[index]:
                        pages[i]=recognized[index]
                        await cache.set(key(i),pages[i],ex=86400)
    if any(not (value or '').strip() for value in pages):
        raise HTTPException(422,'Có trang chưa đọc được chữ. Chọn phạm vi khác hoặc hỏi kiến thức chung.')
    quote=context.quote.strip()
    if quote:
        compact=lambda value: re.sub(r'\s+','',value).casefold()
        if compact(quote) not in compact(' '.join(pages)):
            raise HTTPException(422,'Chưa đối chiếu được đoạn chọn với các trang này. Hãy chọn lại hoặc hỏi theo trang.')
    evidence=quote or '\n'.join(f'Trang {i}: {value}' for i,value in enumerate(pages,context.start))
    if len(evidence)>24000:
        raise HTTPException(422,'Đoạn đọc quá dài. Hãy thu hẹp phạm vi trang.')
    return {'title':doc.title,'from_page':context.start,'to_page':context.end,'excerpt':evidence}
