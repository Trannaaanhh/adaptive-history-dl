import io,os,json,math
from pathlib import Path
from urllib.parse import urlparse
from fastapi import HTTPException
from PIL import Image,ImageOps,ImageFilter,ImageStat,UnidentifiedImageError
from sqlalchemy import text

def storage():return Path(os.getenv('VISUAL_ASSET_DIR','/workspace/visual-assets')).resolve()
def asset_path(relative):
    root=storage();p=(root/relative).resolve()
    if not p.is_relative_to(root):raise HTTPException(422,'Đường dẫn ảnh không hợp lệ')
    return p

def validate_image(raw,quality=False):
    if len(raw)>2*1024*1024:raise HTTPException(413,'Ảnh vượt 2 MB')
    try:
        im=Image.open(io.BytesIO(raw))
        if im.format not in ('JPEG','PNG','WEBP') or im.width*im.height>12_000_000 or min(im.size)<96:raise ValueError()
        im=ImageOps.exif_transpose(im).convert('RGB');im.load()
    except (ValueError,UnidentifiedImageError,OSError,Image.DecompressionBombError):raise HTTPException(422,'Ảnh không hợp lệ; cần JPEG/PNG/WebP, ít nhất 96px')
    if quality:
        small=im.resize((128,128)).convert('L');brightness=ImageStat.Stat(small).mean[0]
        edges=ImageStat.Stat(small.filter(ImageFilter.FIND_EDGES).crop((2,2,126,126))).mean[0]
        if brightness<18:raise HTTPException(422,'Ảnh quá tối; hãy tăng ánh sáng')
        if edges<1.2:raise HTTPException(422,'Ảnh thiếu chi tiết; giữ máy và đưa ảnh gần khung quét')
    return im

def review_reason(row):
    source=(row['source_url'] or '').strip()
    url=urlparse(source)
    if not row['title'].strip() or not row['description'].strip():return 'Cần tên và mô tả đã đối chiếu'
    if source and (url.scheme not in ('http','https') or not url.netloc):return 'URL nguồn cần bắt đầu bằng http:// hoặc https://'
    if not row['metadata_verified']:return 'Cần xác nhận đã kiểm tra metadata'
    return None

async def view(db,row):
    links=(await db.execute(text('SELECT grade,textbook,label,topic_id FROM visual_asset_curriculum_links WHERE asset_id=:id ORDER BY grade,label'),{'id':row['id']})).mappings().all()
    documents=(await db.execute(text("SELECT DISTINCT d.id,d.title,d.grade,d.textbook FROM teaching_documents d JOIN visual_asset_curriculum_links l ON l.topic_id=d.topic_id AND l.grade=d.grade WHERE l.asset_id=:id AND d.status='PUBLISHED' AND (l.textbook='' OR l.textbook=d.textbook) ORDER BY d.title"),{'id':row['id']})).mappings().all()
    return {k:row[k] for k in ('id','title','description','source_url','usage_rights','status','metadata_verified','review_note','sha256','group_id')}|{'linked_documents':[dict(x) for x in documents],'curriculum':[dict(x) for x in links],'image_url':'/api/v1/rag/assets/'+str(row['id'])+'/image'}


def asset_available(row):
    """Cheap reference check; remote bytes are verified when read, not on every frame."""
    if row.get('storage_provider', 'LOCAL') == 'LOCAL':
        return asset_path(row['relative_path']).is_file()
    if row.get('storage_provider') != 'CLOUDINARY':
        return False
    from src.services import cloudinary_storage
    try:
        cloudinary_storage.validate_reference(row.get('storage_metadata'), row['sha256'])
        return True
    except cloudinary_storage.StorageError:
        return False


async def image_bytes(row):
    import asyncio
    if row.get('storage_provider', 'LOCAL') == 'LOCAL':
        path=asset_path(row['relative_path'])
        if not path.is_file():raise HTTPException(404,'Chưa có file ảnh')
        return await asyncio.to_thread(path.read_bytes)
    if row.get('storage_provider') != 'CLOUDINARY':raise HTTPException(503,'Kho ảnh chưa được cấu hình')
    from src.services import cloudinary_storage
    try:
        return await asyncio.to_thread(cloudinary_storage.download,row.get('storage_metadata'),row['sha256'])
    except cloudinary_storage.StorageError:
        raise HTTPException(503,'Ảnh online tạm thời chưa truy cập được. Hãy thử lại sau.') from None
