"""Explicit, bounded storage backfill. Default is read-only preview."""
import argparse
import asyncio
import hashlib
import json
import sys
from pathlib import Path
from uuid import UUID

async def run(args):
    from sqlalchemy import select,update,func
    from src.core.database import AsyncSessionLocal,engine
    from src.core.config import settings
    from src.models.workflows import TeachingDocument
    from src.services.document_storage import upload,download,configured
    identifiers=list({UUID(value) for value in args.document_id})
    if not 1<=len(identifiers)<=10:raise ValueError('Choose 1 to 10 document IDs')
    if args.apply and str(settings.ENVIRONMENT)=='production' and not args.allow_production:
        raise ValueError('Production apply requires --allow-production after backup and review')
    if args.restore_db_bytes and args.clear_db_bytes:raise ValueError('Choose restore or clear, not both')
    if args.restore_db_bytes and not args.apply:raise ValueError('--restore-db-bytes requires --apply')
    if args.clear_db_bytes and not args.apply:raise ValueError('--clear-db-bytes requires --apply')
    if args.apply and not configured():raise ValueError('Configure Cloudinary on this runtime first')
    try:
        async with AsyncSessionLocal() as db:
            items=(await db.execute(select(TeachingDocument.id,TeachingDocument.sha256,TeachingDocument.filename,
                TeachingDocument.storage_metadata,func.octet_length(TeachingDocument.file_bytes).label('bytes')).where(TeachingDocument.id.in_(identifiers)))).mappings().all()
        if len(items)!=len(identifiers):raise ValueError('One or more document IDs do not exist')
        for item in items:
            print(json.dumps({'id':str(item['id']),'bytes_in_db':item['bytes'],'has_cloud_original':bool((item['storage_metadata'] or {}).get('original')),'action':'apply' if args.apply else 'preview'}),flush=True)
            if not args.apply:continue
            async with AsyncSessionLocal() as db:
                raw=await db.scalar(select(TeachingDocument.file_bytes).where(TeachingDocument.id==item['id'],TeachingDocument.sha256==item['sha256']))
            reference=(item['storage_metadata'] or {}).get('original')
            if not reference:
                if not raw or hashlib.sha256(raw).hexdigest()!=item['sha256']:raise ValueError('Missing or changed original')
                reference=await asyncio.to_thread(upload,raw,item['filename'],item['sha256'])
            verified=await asyncio.to_thread(download,reference,item['sha256'])
            if raw and verified!=raw:raise ValueError('Cloud copy differs; nothing cleared')
            async with AsyncSessionLocal() as db:
                from sqlalchemy import text
                byte_clause=",file_bytes=:original" if args.restore_db_bytes else ",file_bytes=decode('','hex')" if args.clear_db_bytes else ''
                result=await db.execute(text("UPDATE teaching_documents SET storage_metadata=storage_metadata||CAST(:ref AS jsonb)"+byte_clause+" WHERE id=:id AND sha256=:sha"),{'ref':json.dumps({'original':reference}),'id':item['id'],'sha':item['sha256'],**({'original':verified} if args.restore_db_bytes else {})})
                if result.rowcount!=1:raise ValueError('Document changed during backfill')
                await db.commit()
            if args.prepare_pages:
                from src.workers.celery_app import celery_app
                celery_app.send_task('tasks.prepare_document_pages',args=[str(item['id'])],retry=False)
            print('VERIFIED_AND_SAVED',str(item['id']),flush=True)
    finally:await engine.dispose()

if __name__=='__main__':
    parser=argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--document-id',action='append',required=True)
    parser.add_argument('--apply',action='store_true')
    parser.add_argument('--clear-db-bytes',action='store_true',help='Clear DB bytes ONLY after verified cloud download; requires backup and explicit approval')
    parser.add_argument('--restore-db-bytes',action='store_true',help='Restore verified cloud bytes to DB before rollback')
    parser.add_argument('--prepare-pages',action='store_true',help='Queue private cover/page preparation after successful apply')
    parser.add_argument('--allow-production',action='store_true')
    args=parser.parse_args()
    try:asyncio.run(run(args))
    except Exception as error:
        print('BACKFILL_FAILED',type(error).__name__,file=sys.stderr);sys.exit(1)
