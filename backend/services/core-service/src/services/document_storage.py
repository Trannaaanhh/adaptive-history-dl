"""Authenticated Cloudinary originals; never expose provider URLs to clients."""
import hashlib
import io
import re
import time
import urllib.request
from pathlib import Path
from fastapi import HTTPException
from src.services.cloudinary_storage import credentials,configured,StorageError,_TrustedRedirect
PREFIX='adaptive-history/documents/'
MAX_BYTES=100_000_000
PART_BYTES=5_000_000
READ_BYTES=1_000_000
MAX_PARTS=(MAX_BYTES+PART_BYTES-1)//PART_BYTES

def validate(reference,checksum):
    suffix=reference.get('suffix','') if isinstance(reference,dict) else ''
    if suffix not in ('.pdf','.docx','.txt') or not re.fullmatch('[a-f0-9]{64}',checksum):raise StorageError('Invalid document reference')
    if reference.get('public_id')!=PREFIX+checksum+suffix or reference.get('sha256')!=checksum or reference.get('resource_type')!='raw' or reference.get('delivery_type')!='authenticated' or reference.get('cloud_name')!=credentials()['cloud_name']:
        raise StorageError('Invalid protected document reference')
    return reference

def download_into(reference,checksum,output=None):
    """Verify incrementally, optionally writing to a caller-owned binary stream."""
    import cloudinary.utils
    try:
        multipart=isinstance(reference,dict) and 'parts' in reference
        parts=reference['parts'] if multipart else [reference]
        if multipart and (reference.get('sha256')!=checksum or not isinstance(parts,list) or not 1<=len(parts)<=MAX_PARTS):
            raise StorageError('Invalid multipart original')
        total=0;full=hashlib.sha256()
        for part in parts:
            if not isinstance(part,dict) or 'parts' in part:raise StorageError('Invalid nested original')
            part_checksum=part.get('sha256') if multipart else checksum
            validate(part,part_checksum)
            url=cloudinary.utils.private_download_url(part['public_id'],'',resource_type='raw',type='authenticated',expires_at=int(time.time())+90,attachment=True,secure=True,**credentials())
            digest=hashlib.sha256();length=0;limit=PART_BYTES if multipart else MAX_BYTES
            with urllib.request.build_opener(_TrustedRedirect()).open(url,timeout=40) as response:
                while True:
                    chunk=response.read(min(READ_BYTES,limit-length+1))
                    if not chunk:break
                    length+=len(chunk);total+=len(chunk)
                    if length>limit or total>MAX_BYTES:raise StorageError('Original too large')
                    digest.update(chunk);full.update(chunk)
                    if output is not None:output.write(chunk)
            if not length or digest.hexdigest()!=part_checksum:raise StorageError('Part checksum differs')
        if full.hexdigest()!=checksum:raise StorageError('Document checksum differs')
        return total
    except Exception:
        raise StorageError('Protected original unavailable; check Cloudinary connection and quota') from None


def download(reference,checksum):
    with io.BytesIO() as output:
        download_into(reference,checksum,output)
        return output.getvalue()


def _upload_part(data,suffix):
    import cloudinary.uploader
    checksum=hashlib.sha256(data).hexdigest()
    result=cloudinary.uploader.upload(io.BytesIO(data),resource_type='raw',type='authenticated',public_id=PREFIX+checksum+suffix,overwrite=False,unique_filename=False,timeout=60,**credentials())
    reference={'cloud_name':credentials()['cloud_name'],'public_id':result['public_id'],'asset_id':result['asset_id'],'resource_type':'raw','delivery_type':result['type'],'suffix':suffix,'sha256':checksum}
    download_into(reference,checksum)
    return reference


def upload_file(source,filename,checksum,size):
    """Use the existing UploadFile spool; never assemble multipart originals in RAM."""
    suffix=Path(filename).suffix.lower()
    if not 0<size<=MAX_BYTES or suffix not in ('.pdf','.docx','.txt') or not re.fullmatch('[a-f0-9]{64}',checksum):
        raise StorageError('Invalid original')
    try:
        source.seek(0);digest=hashlib.sha256();length=0
        while True:
            chunk=source.read(min(READ_BYTES,MAX_BYTES-length+1))
            if not chunk:break
            length+=len(chunk)
            if length>MAX_BYTES:raise StorageError('Original too large')
            digest.update(chunk)
        if length!=size or digest.hexdigest()!=checksum:raise StorageError('Invalid original checksum')
        source.seek(0)
        if size<=PART_BYTES:return _upload_part(source.read(PART_BYTES),suffix)
        parts=[];transferred=hashlib.sha256()
        while True:
            piece=source.read(PART_BYTES)
            if not piece:break
            transferred.update(piece);parts.append(_upload_part(piece,'.txt'))
        if len(parts)>MAX_PARTS or transferred.hexdigest()!=checksum:raise StorageError('Multipart checksum differs')
        return {'sha256':checksum,'suffix':suffix,'parts':parts,'cloud_name':credentials()['cloud_name'],'resource_type':'raw','delivery_type':'authenticated'}
    except StorageError:raise
    except Exception:
        raise StorageError('Cannot store protected original; check provider file limit/quota') from None


def upload(data,filename,checksum):
    with io.BytesIO(data) as source:return upload_file(source,filename,checksum,len(data))


async def source_bytes(db,doc):
    import asyncio
    from sqlalchemy import select
    from src.models.workflows import TeachingDocument
    checksum = doc.sha256
    reference = (doc.storage_metadata or {}).get('original')
    raw = await db.scalar(select(TeachingDocument.file_bytes).where(
        TeachingDocument.id == doc.id, TeachingDocument.sha256 == checksum))
    await db.close()
    if raw and hashlib.sha256(raw).hexdigest() == checksum:
        return bytes(raw)
    if reference:
        try:
            return await asyncio.to_thread(download, reference, checksum)
        except StorageError:
            raise HTTPException(503, 'Chưa tải được bản gốc từ kho lưu trữ. Hãy thử lại.') from None
    raise HTTPException(503, 'Thiếu bản gốc hợp lệ của tài liệu.')
