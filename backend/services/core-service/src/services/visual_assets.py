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
    if not source:return 'Cần nhập URL nguồn tư liệu'
    if source and (url.scheme not in ('http','https') or not url.netloc):return 'URL nguồn cần bắt đầu bằng http:// hoặc https://'
    if not row['metadata_verified']:return 'Cần xác nhận đã kiểm tra metadata'
    return None

async def view(db,row):
    links=(await db.execute(text('SELECT grade,textbook,label,topic_id FROM visual_asset_curriculum_links WHERE asset_id=:id ORDER BY grade,label'),{'id':row['id']})).mappings().all()
    documents=(await db.execute(text("SELECT DISTINCT d.id,d.title,d.grade,d.textbook FROM teaching_documents d JOIN visual_asset_curriculum_links l ON l.topic_id=d.topic_id AND l.grade=d.grade WHERE l.asset_id=:id AND d.status='PUBLISHED' AND (l.textbook='' OR l.textbook=d.textbook) ORDER BY d.title"),{'id':row['id']})).mappings().all()
    embeddings=(await db.execute(text('SELECT model_version,index_version FROM visual_asset_embeddings WHERE asset_id=:id ORDER BY created_at DESC'),{'id':row['id']})).mappings().all()
    return {k:row[k] for k in ('id','title','description','source_url','usage_rights','status','metadata_verified','review_note','sha256','group_id')}|{'linked_documents':[dict(x) for x in documents],'curriculum':[dict(x) for x in links],'indexed':bool(embeddings),'embedding_models':[f"{e['model_version']} ({e['index_version']})" for e in embeddings],'image_url':'/api/v1/rag/assets/'+str(row['id'])+'/image'}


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
    except cloudinary_storage.StorageError as exc:
        # Never forward signed URLs, provider response bodies or credentials.
        reasons = {
            'Cloudinary is not configured': 'Máy chủ chưa cấu hình đủ thông tin Cloudinary.',
            'Cloudinary environment mismatch': 'Kho Cloudinary trên máy chủ khác kho lưu ảnh.',
            'Cloudinary image unavailable (HTTP 401)': 'Cloudinary từ chối xác thực. Kiểm tra khóa API.',
            'Cloudinary image unavailable (HTTP 403)': 'Cloudinary từ chối quyền tải ảnh.',
            'Cloudinary image unavailable (HTTP 404)': 'Không tìm thấy ảnh trong kho Cloudinary.',
            'Cloudinary image unavailable (HTTP 429)': 'Kho ảnh đang giới hạn lượt tải.',
            'Remote original image checksum differs': 'Ảnh tải về khác tệp gốc đã đăng ký.',
            'Incomplete image reference': 'Thiếu thông tin tham chiếu ảnh trong cơ sở dữ liệu.',
            'Image reference outside protected visual storage': 'Ảnh nằm ngoài kho tư liệu được bảo vệ.',
        }
        detail = reasons.get(str(exc), 'Không tải được ảnh từ Cloudinary. Hãy thử lại sau.')
        raise HTTPException(503, detail) from None


async def index_asset(db,row):
    """Index with the existing internal SigLIP image-embedding service, not Gemini."""
    import httpx
    from src.core.config import settings
    if not settings.STUDIO_INTERNAL_TOKEN:
        raise HTTPException(503,'Chưa cấu hình mô hình ảnh; tư liệu vẫn chờ duyệt')
    raw=await image_bytes(row)
    try:
        async with httpx.AsyncClient(timeout=15) as client:
            response=await client.post(settings.AI_ENGINE_URL.rstrip('/')+'/rag/image-embedding',
                headers={'X-Studio-Token':settings.STUDIO_INTERNAL_TOKEN},
                files={'image':('reference.jpg',raw,'image/jpeg')})
            response.raise_for_status()
            payload=response.json()
        vector=[float(value) for value in payload['embedding']]
        model,index=payload['model_version'],payload['index_version']
        if len(vector)!=768 or not all(math.isfinite(value) for value in vector) or abs(sum(value**2 for value in vector)-1)>0.02:
            raise ValueError('Invalid embedding')
        if not isinstance(model,str) or not model or not isinstance(index,str) or not index:
            raise ValueError('Missing model version')
    except (httpx.HTTPError,ValueError,KeyError,TypeError):
        raise HTTPException(503,'Chưa tạo được chỉ mục ảnh. Tư liệu vẫn chờ duyệt; hãy thử lại.') from None
    await db.execute(text("""INSERT INTO visual_asset_embeddings(asset_id,model_version,index_version,embedding)
        VALUES(:id,:model,:index,CAST(:embedding AS vector))
        ON CONFLICT(asset_id,model_version,index_version) DO UPDATE SET embedding=EXCLUDED.embedding,created_at=now()"""),
        {'id':row['id'],'model':model,'index':index,'embedding':json.dumps(vector)})
