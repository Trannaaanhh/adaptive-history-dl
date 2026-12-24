from src.services.workspace_grants import feature_user, FeatureActor
"""Real image retrieval; PostgreSQL publication is checked on every query."""
import hashlib,io,json,math,time,uuid,base64,logging
import httpx
from typing import Literal
from src.services.crud import literal_search
from fastapi import APIRouter,Depends,HTTPException,File,UploadFile,Query,Form,Request
from fastapi.responses import FileResponse,Response
from pydantic import BaseModel,Field,ConfigDict,HttpUrl,field_validator
from sqlalchemy import text
from redis.exceptions import RedisError
from src.core.database import get_db
from src.core.security import require_role,get_current_user
from src.core.config import settings
from src.services.visual_assets import storage,asset_path,validate_image,review_reason,view,asset_available,image_bytes,index_asset
from src.models.workflows import ContentReview
router=APIRouter(prefix='/rag',tags=['Visual retrieval'])
student=require_role('STUDENT');editor=require_role(['TEACHER','ADMIN']);admin=require_role('ADMIN')

logger=logging.getLogger(__name__)

def analysis_redis(request=None):
    # Share the pool warmed by Core's lifespan; do not close it per image.
    shared=getattr(request.app.state,'readiness_redis',None) if request is not None else None
    if shared is not None:return shared,False
    from redis.asyncio import Redis
    return Redis.from_url(settings.REDIS_URL,socket_connect_timeout=5,socket_timeout=3),True


async def model_info():
    if not settings.STUDIO_INTERNAL_TOKEN:raise HTTPException(503,'Chưa cấu hình token nội bộ scanner')
    try:
        async with httpx.AsyncClient(timeout=15) as c:
            r=await c.get(settings.AI_ENGINE_URL.rstrip('/')+'/rag/model-info',headers={'X-Studio-Token':settings.STUDIO_INTERNAL_TOKEN});r.raise_for_status();return r.json()
    except (httpx.HTTPError,ValueError):raise HTTPException(503,'Dịch vụ mô hình ảnh chưa sẵn sàng')

@router.get('/capabilities')
async def capabilities(user=Depends(get_current_user),db=Depends(get_db)):
    try:info=await model_info()
    except HTTPException as exc:return {'ready':False,'reason':exc.detail,'max_bytes':2097152}
    meta=info.get('metadata') or {};count=0
    if info.get('ready'):
        from src.services.cloudinary_storage import configured
        count=await db.scalar(text("SELECT count(DISTINCT a.id) FROM visual_assets a JOIN visual_asset_embeddings e ON e.asset_id=a.id WHERE a.status='APPROVED' AND a.metadata_verified AND e.model_version=:m AND e.index_version=:v AND (a.storage_provider='LOCAL' OR :cloud_ready)"),{'m':meta['model_version'],'v':meta['index_version'],'cloud_ready':configured()})
    return {'ready':bool(info.get('ready') and count),'reason':info.get('error') or ('' if count else 'Chưa có tư liệu đã duyệt và index tương thích'),'model_version':meta.get('model_version'),'index_version':meta.get('index_version'),'indexed_assets':count,'max_bytes':2097152,'gemini_ready':bool(info.get('gemini',{}).get('ready')),'gemini_reason':info.get('gemini',{}).get('reason',''),'analysis_ready':bool(info.get('gemini',{}).get('ready'))}

@router.post('/visual-query')
async def query(image:UploadFile=File(...),user=Depends(feature_user('scanner')),db=Depends(get_db)):
    start=time.perf_counter();raw=await image.read(2097153);im=validate_image(raw,quality=True)
    buffer=io.BytesIO();im.thumbnail((960,960));im.save(buffer,format='JPEG',quality=85)
    if not settings.STUDIO_INTERNAL_TOKEN:raise HTTPException(503,'Chưa cấu hình mô hình ảnh')
    try:
        async with httpx.AsyncClient(timeout=15) as c:
            r=await c.post(settings.AI_ENGINE_URL.rstrip('/')+'/rag/image-embedding',headers={'X-Studio-Token':settings.STUDIO_INTERNAL_TOKEN},files={'image':('frame.jpg',buffer.getvalue(),'image/jpeg')})
            if r.status_code==503:raise HTTPException(503,'Mô hình ảnh chưa được cài hoặc chưa sẵn sàng')
            r.raise_for_status();payload=r.json()
        vector=payload['embedding'];threshold=float(payload['threshold']);margin=float(payload['margin'])
        if len(vector)!=768 or not all(math.isfinite(float(x)) for x in vector) or abs(sum(float(x)**2 for x in vector)-1)>0.02:raise ValueError()
        if payload.get('calibration')!='VALIDATION_ONLY' or not 0<=threshold<=1 or not 0<=margin<=2:raise ValueError()
        model,index=payload['model_version'],payload['index_version']
    except HTTPException:raise
    except (httpx.HTTPError,ValueError,KeyError,TypeError):raise HTTPException(502,'Dịch vụ ảnh trả kết quả không hợp lệ hoặc mất kết nối')
    # Group near-duplicates before computing the top-1/top-2 margin.
    records=(await db.execute(text("""WITH ranked AS (
      SELECT a.*,1-(e.embedding <=> CAST(:vector AS vector)) similarity,
      row_number() OVER(PARTITION BY a.group_id ORDER BY e.embedding <=> CAST(:vector AS vector),a.id) rn
      FROM visual_assets a JOIN visual_asset_embeddings e ON e.asset_id=a.id
      WHERE a.status='APPROVED' AND a.metadata_verified AND e.model_version=:model AND e.index_version=:idx)
      SELECT * FROM ranked WHERE rn=1 ORDER BY similarity DESC,id LIMIT 5"""),{'vector':json.dumps(vector),'model':model,'idx':index})).mappings().all()
    matches=[]
    for row in records:
        if review_reason(row) is None and asset_available(row):matches.append({**await scanner_view(db,row),'similarity':float(row['similarity'])})
    if records and not matches:raise HTTPException(503,'Ảnh đối chiếu trong kho chưa sẵn sàng')
    state='NO_MATCH'
    if matches and matches[0]['similarity']>=threshold:
        gap=matches[0]['similarity']-matches[1]['similarity'] if len(matches)>1 else 2.0
        state='MATCHED' if gap>=margin and len(matches)==len(records) else 'UNCERTAIN'
    return {'status':state,'result':matches[0] if state=='MATCHED' else None,'candidates':matches if state=='UNCERTAIN' else [],'model_version':model,'index_version':index,'elapsed_ms':round((time.perf_counter()-start)*1000,2),'match_method':'IMAGE_RETRIEVAL'}

async def accessible(db,id,user,lock=False):
    row=(await db.execute(text('SELECT * FROM visual_assets WHERE id=:id'+(' FOR UPDATE' if lock else '')),{'id':id})).mappings().first()
    if not row:raise HTTPException(404,'Không tìm thấy tư liệu')
    if (isinstance(user,FeatureActor) and user.feature=='scanner') or user.role=='STUDENT':
        if row['status']!='APPROVED' or review_reason(row):raise HTTPException(404,'Tư liệu chưa được xuất bản')
    elif user.role!='ADMIN' and row['owner_id']!=user.id:raise HTTPException(404,'Không tìm thấy tư liệu thuộc bạn')
    return row

def thumbnail_bytes(source):
    from PIL import Image, ImageOps, UnidentifiedImageError
    try:
        with Image.open(source) as image:
            if image.width * image.height > 12_000_000:
                raise HTTPException(413, 'Ảnh quá lớn để tạo bản xem trước')
            image.thumbnail((204, 156))
            preview = ImageOps.exif_transpose(image).convert('RGB')
            output = io.BytesIO()
            preview.save(output, format='JPEG', quality=84)
            return output.getvalue()
    except (OSError, UnidentifiedImageError, Image.DecompressionBombError):
        raise HTTPException(422, 'Không đọc được tệp ảnh đối chiếu') from None


async def asset_image(id:uuid.UUID,user,db,thumbnail=False):
    row=await accessible(db,id,user)
    headers={'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}
    if row.get('storage_provider','LOCAL')=='LOCAL':
        path=asset_path(row['relative_path'])
        if not path.is_file():raise HTTPException(404,'Thiếu tệp ảnh gốc trên máy chủ.')
        if not thumbnail:
            return FileResponse(path,headers=headers)
        source=path
    else:
        # Release the read connection while waiting for protected storage.
        await db.close()
        raw=await image_bytes(row)
        current=await accessible(db,id,user)
        if current['sha256']!=row['sha256']:
            raise HTTPException(409,'Ảnh đã thay đổi. Hãy tải lại.')
        source=io.BytesIO(raw)
    if thumbnail:
        import asyncio
        preview=await asyncio.to_thread(thumbnail_bytes,source)
        return Response(preview,media_type='image/jpeg',headers=headers)
    from PIL import Image
    with Image.open(io.BytesIO(raw)) as image:
        mime={'JPEG':'image/jpeg','MPO':'image/jpeg','PNG':'image/png','WEBP':'image/webp'}.get(image.format)
    if not mime:raise HTTPException(502,'Định dạng ảnh lưu trữ không hợp lệ')
    return Response(raw,media_type=mime,headers=headers)

@router.get('/assets/{id}/image')
async def image_file(id:uuid.UUID,user=Depends(require_role(['STUDENT','TEACHER','ADMIN'])),db=Depends(get_db),thumbnail:bool=False):
    return await asset_image(id,user,db,thumbnail)

@router.get('/scanner/assets/{id}/image')
async def scanner_image(id:uuid.UUID,user=Depends(feature_user('scanner')),db=Depends(get_db)):
    # This route can never serve drafts, even to an actual admin/asset owner.
    return await asset_image(id,user,db)

async def scanner_view(db,row):
    result=await view(db,row)
    return {**result,'image_url':'/api/v1/rag/scanner/assets/'+str(row['id'])+'/image'}

@router.get('/manage/assets')
async def listing(q:str=Query(default='',max_length=200),status:Literal['ALL','PRIVATE','PENDING','APPROVED','REVOKED']='ALL',page:int=Query(default=1,ge=1),page_size:int=Query(default=10,ge=1,le=50),user=Depends(editor),db=Depends(get_db)):
    clause="WHERE (:admin OR owner_id=:owner) AND (:status='ALL' OR status=:status) AND (title ILIKE :q OR description ILIKE :q)"
    params={'admin':user.role=='ADMIN','owner':user.id,'status':status,'q':literal_search(q),'limit':page_size,'offset':(page-1)*page_size}
    total=await db.scalar(text('SELECT count(*) FROM visual_assets '+clause),params)
    rows=(await db.execute(text('SELECT * FROM visual_assets '+clause+' ORDER BY created_at DESC,id LIMIT :limit OFFSET :offset'),params)).mappings().all()
    return {'items':[await view(db,r) for r in rows],'total':total,'page':page,'page_size':page_size}

@router.get('/admin/assets')
async def admin_listing(q:str=Query(default='',max_length=200),status:Literal['ALL','PRIVATE','PENDING','APPROVED','REVOKED']='ALL',page:int=Query(default=1,ge=1),page_size:int=Query(default=10,ge=1,le=50),user=Depends(admin),db=Depends(get_db)):
    return await listing(q,status,page,page_size,user,db)

async def _store_visual_image(raw:bytes):
    im=validate_image(raw);buf=io.BytesIO();im.save(buf,format='JPEG',quality=95);raw=buf.getvalue();sha=hashlib.sha256(raw).hexdigest()
    import os,asyncio
    provider=os.getenv('VISUAL_STORAGE_PROVIDER','local').lower()
    relative=sha+'.jpg';reference={}
    if provider=='cloudinary':
        from src.services import cloudinary_storage
        try:reference=await asyncio.to_thread(cloudinary_storage.upload,raw,sha)
        except cloudinary_storage.StorageError:raise HTTPException(503,'Chưa tải được ảnh lên kho online. Hãy thử lại sau.') from None
        relative=''
    elif provider=='local':
        root=storage();root.mkdir(parents=True,exist_ok=True);target=asset_path(relative)
        if not target.exists():target.write_bytes(raw)
    else:raise HTTPException(503,'Cấu hình kho ảnh không hợp lệ')
    return sha,provider,relative,reference

@router.post('/manage/assets/upload')
async def upload(image:UploadFile=File(...),user=Depends(editor),db=Depends(get_db)):
    raw=await image.read(2097153)
    sha,provider,relative,reference=await _store_visual_image(raw)
    if await db.scalar(text('SELECT id FROM visual_assets WHERE sha256=:s'),{'s':sha}):raise HTTPException(409,'Ảnh đã có trong kho')
    id=uuid.uuid4()
    await db.execute(text('INSERT INTO visual_assets(id,owner_id,relative_path,sha256,group_id,storage_provider,storage_metadata) VALUES(:id,:owner,:path,:sha,:group,:provider,CAST(:metadata AS jsonb))'),{'id':id,'owner':user.id,'path':relative,'sha':sha,'group':'sha256:'+sha,'provider':provider.upper(),'metadata':json.dumps(reference)});await db.commit()
    return await view(db,await accessible(db,id,user))

@router.post('/scanner/suggest')
async def suggest_asset(image:UploadFile=File(...),title:str=Form(default='',max_length=300),description:str=Form(default='',max_length=10000),user=Depends(feature_user('scanner')),db=Depends(get_db)):
    """Explicit student action: submit an unrecognized scanned artifact for Admin review (status=PENDING)."""
    raw=await image.read(2097153)
    sha,provider,relative,reference=await _store_visual_image(raw)
    if await db.scalar(text('SELECT id FROM visual_assets WHERE sha256=:s'),{'s':sha}):
        raise HTTPException(409,'Ảnh này đã có trong kho hoặc đang chờ quản trị viên duyệt')
    clean_title=(title or '').strip()[:300] or 'Tư liệu đề xuất từ học sinh'
    clean_desc=(description or '').strip()[:10000]
    id=uuid.uuid4()
    await db.execute(
        text("INSERT INTO visual_assets(id,owner_id,title,description,relative_path,sha256,group_id,status,metadata_verified,storage_provider,storage_metadata) VALUES(:id,:owner,:title,:desc,:path,:sha,:group,'PENDING',false,:provider,CAST(:metadata AS jsonb))"),
        {'id':id,'owner':user.id,'title':clean_title,'desc':clean_desc,'path':relative,'sha':sha,'group':'sha256:'+sha,'provider':provider.upper(),'metadata':json.dumps(reference)},
    )
    await db.commit()
    return {'id':str(id),'status':'PENDING','title':clean_title}

@router.post('/admin/assets/upload')
async def admin_upload(image:UploadFile=File(...),user=Depends(admin),db=Depends(get_db)):
    return await upload(image,user,db)

class Link(BaseModel):
    grade:int=Field(ge=6,le=12);textbook:str=Field(default='',max_length=200);label:str=Field(min_length=1,max_length=300);topic_id:uuid.UUID|None=None
class Metadata(BaseModel):
    model_config=ConfigDict(extra='forbid',str_strip_whitespace=True)
    title:str=Field(max_length=300);description:str=Field(max_length=10000);source_url:str=Field(default='',max_length=2000);usage_rights:str=Field(default='',max_length=4000);metadata_verified:bool=False;curriculum:list[Link]=Field(default_factory=list,max_length=30)
    @field_validator('source_url')
    @classmethod
    def valid_source(cls,value):
        if value:
            try:HttpUrl(value)
            except ValueError:raise ValueError('URL nguồn cần là đường dẫn đầy đủ bắt đầu bằng https:// hoặc http://') from None
        return value
@router.put('/manage/assets/{id}')
async def update(id:uuid.UUID,p:Metadata,user=Depends(editor),db=Depends(get_db)):
    row=await accessible(db,id,user,True)
    if row['status'] not in ('PRIVATE','REVOKED') and not (user.role=='ADMIN' and row['status']=='PENDING'):
        raise HTTPException(409,'Thu hồi tư liệu trước khi sửa')
    for link in p.curriculum:
        if link.topic_id and not await db.scalar(text('SELECT id FROM historical_topics WHERE id=:id'),{'id':link.topic_id}):raise HTTPException(422,'Chủ đề không tồn tại')
    next_status='PENDING' if (user.role=='ADMIN' and row['status']=='PENDING') else 'PRIVATE'
    await db.execute(text("UPDATE visual_assets SET title=:title,description=:description,source_url=:source_url,usage_rights=:usage_rights,metadata_verified=:metadata_verified,status=:next_status,updated_at=now() WHERE id=:id"),{**p.model_dump(exclude={'curriculum'}),'next_status':next_status,'id':id})
    await db.execute(text('DELETE FROM visual_asset_curriculum_links WHERE asset_id=:id'),{'id':id})
    for link in p.curriculum:await db.execute(text('INSERT INTO visual_asset_curriculum_links(id,asset_id,grade,textbook,label,topic_id) VALUES(:id,:asset,:grade,:textbook,:label,:topic_id)'),{'id':uuid.uuid4(),'asset':id,**link.model_dump()})
    await db.commit();return await view(db,await accessible(db,id,user))

@router.post('/manage/assets/{id}/submit')
async def submit(id:uuid.UUID,user=Depends(editor),db=Depends(get_db)):
    row=await accessible(db,id,user,True)
    if row['status']=='PENDING':return {'status':'PENDING'}
    if row['status']!='PRIVATE':raise HTTPException(409,'Tư liệu chưa ở trạng thái bản nháp')
    reason=review_reason(row)
    if reason:raise HTTPException(422,reason)
    await db.execute(text("UPDATE visual_assets SET status='PENDING',updated_at=now() WHERE id=:id"),{'id':id});await db.commit();return {'status':'PENDING'}
class Review(BaseModel):
    decision:str=Field(pattern='^(APPROVED|REVOKED)$');note:str=Field(default='',max_length=4000)

@router.put('/admin/assets/{id}')
async def admin_update(id:uuid.UUID,p:Metadata,user=Depends(admin),db=Depends(get_db)):
    return await update(id,p,user,db)

@router.post('/admin/assets/{id}/submit')
async def admin_submit(id:uuid.UUID,user=Depends(admin),db=Depends(get_db)):
    return await submit(id,user,db)

@router.post('/admin/assets/{id}/review')
async def review(id:uuid.UUID,p:Review,user=Depends(admin),db=Depends(get_db)):
    row=await accessible(db,id,user,True)
    if row['status']==p.decision:
        if p.decision=='APPROVED':await index_asset(db,row);await db.commit()
        return {'status':p.decision,'reused':True}
    if p.decision=='APPROVED':
        if row['status']!='PENDING' and not (row['status'] in ('PRIVATE','REVOKED') and row['owner_id']==user.id):
            raise HTTPException(409,'Giáo viên chưa gửi duyệt')
        reason=review_reason(row)
        if reason:raise HTTPException(422,reason)
        await index_asset(db,row)
    await db.execute(text('UPDATE visual_assets SET status=:s,review_note=:n,updated_at=now() WHERE id=:id'),{'id':id,'s':p.decision,'n':p.note})
    db.add(ContentReview(entity_type='VISUAL_ASSET',entity_id=id,reviewer_id=user.id,decision=p.decision,note=p.note));await db.commit();return {'status':p.decision,'reused':False}


async def refresh_native(db,native,user):
    # Provider response may take seconds: never return a source revoked while waiting.
    if native.get('result'):
        old=native['result']
        try:native['result']={**await scanner_view(db,await accessible(db,uuid.UUID(str(old['id'])),user)),'similarity':old['similarity']}
        except HTTPException:native['result']=None;native['status']='NO_MATCH'
    current=[]
    for old in native.get('candidates',[]):
        try:current.append({**await scanner_view(db,await accessible(db,uuid.UUID(str(old['id'])),user)),'similarity':old['similarity']})
        except HTTPException:pass
    native['candidates']=current
    if native['status']=='UNCERTAIN' and not current:native['status']='NO_MATCH'
    return native

async def _assist(image,allow_external,user,db,request=None):
    if not allow_external:raise HTTPException(422,'Cần đồng ý gửi ảnh truy vấn và ảnh đối chiếu tới Google trước khi dùng Gemini')
    raw=await image.read(2097153);im=validate_image(raw,quality=True);await image.seek(0)
    native=await query(image,user,db)
    candidates=[native['result']] if native.get('result') else native.get('candidates',[])
    if not candidates:return {**native,'assistant':{'status':'SKIPPED','message':'Kho chưa tìm được ứng viên; Gemini không tự tạo danh tính tư liệu'}}
    try:info=await model_info()
    except HTTPException:return {**await refresh_native(db,native,user),'assistant':{'status':'UNAVAILABLE','message':'Gemini chưa sẵn sàng; giữ kết quả truy xuất'}}
    if not info.get('gemini',{}).get('ready'):return {**await refresh_native(db,native,user),'assistant':{'status':'DISABLED','message':info.get('gemini',{}).get('reason','Gemini ảnh chưa bật')}}
    redis,owns_redis=analysis_redis(request)
    key='visual-assist:'+str(user.id);token=uuid.uuid4().hex;locked=False
    try:
        locked=bool(await redis.set(key,token,nx=True,ex=40))
        if not locked:return {**await refresh_native(db,native,user),'assistant':{'status':'RATE_LIMIT','message':'Đang có yêu cầu Gemini hoặc cần chờ vài giây; không gửi thêm khung hình'}}
        parts=[]
        for candidate in candidates:
            row=await accessible(db,uuid.UUID(str(candidate['id'])),user)
            reference_raw=await image_bytes(row)
            with __import__('PIL.Image',fromlist=['Image']).open(io.BytesIO(reference_raw)) as reference:
                from PIL import ImageOps
                reference=ImageOps.exif_transpose(reference).convert('RGB');reference.thumbnail((512,512));buf=io.BytesIO();reference.save(buf,'JPEG',quality=80)
            parts.append({'asset_id':str(row['id']),'title':row['title'],'description':row['description'],'source_url':row['source_url'],'reference_image_b64':base64.b64encode(buf.getvalue()).decode()})
        im.thumbnail((960,960));buf=io.BytesIO();im.save(buf,'JPEG',quality=85)
        async with httpx.AsyncClient(timeout=30,follow_redirects=False) as client:
            response=await client.post(settings.AI_ENGINE_URL.rstrip('/')+'/rag/compare',headers={'X-Studio-Token':settings.STUDIO_INTERNAL_TOKEN},json={'image_b64':base64.b64encode(buf.getvalue()).decode(),'candidates':parts})
        native=await refresh_native(db,native,user)
        if response.status_code!=200:
            status='RATE_LIMIT' if response.status_code==429 else 'UNAVAILABLE'
            return {**native,'assistant':{'status':status,'message':'Gemini hết hạn mức hoặc chưa trả kết quả hợp lệ; kết quả model truy xuất vẫn được giữ'}}
        result=response.json();selected=result.get('selected_asset_id');quotes=result.get('source_quotes',[])
        if selected is None:return {**native,'assistant':{'status':'DECLINED','message':'Gemini chưa đủ căn cứ đối chiếu; không tự xác nhận danh tính'}}
        if selected not in {x['asset_id'] for x in parts}:raise ValueError('Out-of-candidate identity')
        row=await accessible(db,uuid.UUID(selected),user)
        if not isinstance(quotes,list) or not 1<=len(quotes)<=3 or any(not isinstance(q,str) or not 8<=len(q)<=700 or (q not in row['title'] and q not in row['description']) for q in quotes):raise ValueError('Unsupported source')
        suggestion=await scanner_view(db,row)
        agrees=native.get('result') and str(native['result']['id'])==selected
        return {**native,'assistant':{'status':'SUPPORTED' if agrees else 'SUGGESTED','message':'Gemini chọn đoạn nguồn phù hợp; không thay kết luận model hoặc xác nhận của giáo viên','selected_asset_id':selected,'suggested_asset':None if agrees else suggestion,'source_quotes':quotes,'explanation':'\n'.join(quotes),'source_url':row['source_url'],'model_version':str(result.get('model_version',''))[:200],'cached':bool(result.get('cached')),'output_kind':'EXTRACTIVE_APPROVED_SOURCE'}}
    except RedisError as exc:
        logger.warning('Visual comparison unavailable: dependency=redis error_type=%s',type(exc).__name__)
        return {**await refresh_native(db,native,user),'assistant':{'status':'UNAVAILABLE','message':'Chưa kết nối được dịch vụ điều phối phân tích ảnh. Vui lòng thử lại sau.'}}
    except (httpx.HTTPError,HTTPException,ValueError,KeyError,TypeError,OSError):
        return {**await refresh_native(db,native,user),'assistant':{'status':'UNAVAILABLE','message':'Đối chiếu Gemini bị lỗi hoặc nguồn đã thay đổi; không sinh thông tin thay thế'}}
    except Exception:
        return {**await refresh_native(db,native,user),'assistant':{'status':'UNAVAILABLE','message':'Tạm thời không đối chiếu Gemini được; hãy thử lại sau'}}
    finally:
        if locked:
            try:await redis.eval("if redis.call('get',KEYS[1])==ARGV[1] then return redis.call('expire',KEYS[1],5) else return 0 end",1,key,token)
            except Exception:pass
        if owns_redis:
            try:await redis.aclose()
            except Exception:pass


@router.post('/visual-assist')
async def assist(image:UploadFile=File(...),allow_external:bool=Form(False),user=Depends(feature_user('scanner')),db=Depends(get_db),request:Request=None):
    started=time.perf_counter()
    result=await _assist(image,allow_external,user,db,request)
    result['assistant']['elapsed_ms']=round((time.perf_counter()-started)*1000,2)
    return result


class UnverifiedAnalysis(BaseModel):
    model_config=ConfigDict(extra='forbid',str_strip_whitespace=True)
    assessment:str=Field(pattern='^(POSSIBLE|UNKNOWN)$')
    observations:list[str]=Field(min_length=1,max_length=6)
    possible_identification:str=Field(max_length=500)
    historical_context:str=Field(max_length=1800)
    uncertainties:list[str]=Field(min_length=1,max_length=6)
    verification_steps:list[str]=Field(min_length=1,max_length=5)


@router.post('/visual-explain')
async def explain_unknown(image:UploadFile=File(...),allow_external:bool=Form(False),user=Depends(feature_user('scanner')),db=Depends(get_db),request:Request=None):
    """Explicit user action only. Never persist the frame, explanation or mastery."""
    if not allow_external:raise HTTPException(422,'Cần đồng ý gửi ảnh tới dịch vụ AI để phân tích')
    started=time.perf_counter();raw=await image.read(2097153);im=validate_image(raw,quality=True);await image.seek(0)
    try:
        native=await query(image,user,db)
    except HTTPException as error:
        if error.status_code not in (502,503):raise
        native={'status':'UNAVAILABLE','result':None,'candidates':[],'model_version':None,'index_version':None,
                'elapsed_ms':0,'match_method':'IMAGE_RETRIEVAL','reason':'Kho nhận diện chưa sẵn sàng; không phải kết quả không khớp.'}
    if native.get('status')=='MATCHED':
        return {**native,'assistant':{'status':'SKIPPED','message':'Đã tìm được tư liệu trong kho. Ưu tiên nguồn đã duyệt.'}}
    if not settings.STUDIO_INTERNAL_TOKEN:raise HTTPException(503,'Chưa cấu hình dịch vụ AI nội bộ')
    info=await model_info()
    if not info.get('gemini',{}).get('ready'):raise HTTPException(503,'Phân tích AI chưa sẵn sàng. Bạn vẫn có thể tra cứu kho khi mô hình đã được cài.')
    redis,owns_redis=analysis_redis(request)
    key='visual-assist:'+str(user.id);token=uuid.uuid4().hex;locked=False
    try:
        locked=bool(await redis.set(key,token,nx=True,ex=40))
        if not locked:raise HTTPException(429,'Đang xử lý ảnh hoặc cần chờ vài giây. Không gửi thêm khung hình.')
        im.thumbnail((960,960));buffer=io.BytesIO();im.save(buffer,'JPEG',quality=85)
        async with httpx.AsyncClient(timeout=30,follow_redirects=False) as client:
            response=await client.post(settings.AI_ENGINE_URL.rstrip('/')+'/rag/explain',
                headers={'X-Studio-Token':settings.STUDIO_INTERNAL_TOKEN},
                json={'image_b64':base64.b64encode(buffer.getvalue()).decode()})
        if response.status_code==429:raise HTTPException(429,'AI đang giới hạn tần suất hoặc hết hạn mức. Hãy thử lại sau.')
        if response.status_code!=200:
            logger.warning('Visual analysis upstream failed: status=%s',response.status_code)
            if response.status_code in (401,403):raise HTTPException(503,'Kết nối dịch vụ AI chưa được xác thực. Vui lòng báo quản trị viên.')
            if response.status_code==502:raise HTTPException(502,'AI chưa trả được phân tích hợp lệ. Bạn có thể đổi ảnh hoặc thử lại.')
            raise HTTPException(503,'Chưa phân tích được ảnh. Hãy thử lại sau; không có thông tin thay thế.')
        if len(response.content)>100000:raise ValueError('Analysis response too large')
        payload=response.json()
        if (payload.get('output_kind')!='UNVERIFIED_VISUAL_ANALYSIS' or payload.get('status')!='UNVERIFIED'
            or payload.get('review_status')!='UNREVIEWED' or payload.get('source_status')!='NOT_VERIFIED' or payload.get('sources')!=[]):
            raise ValueError('Incorrect explanation provenance')
        analysis=UnverifiedAnalysis.model_validate(payload['analysis']).model_dump()
        strings=analysis['observations']+analysis['uncertainties']+analysis['verification_steps']
        if any(not text.strip() or len(text)>700 for text in strings):raise ValueError('Invalid analysis')
        import re
        if re.search(r'https?://|www\.',json.dumps(analysis,ensure_ascii=False),re.I):raise ValueError('Unsupported sources')
        if analysis['assessment']=='UNKNOWN':analysis['possible_identification']='';analysis['historical_context']=''
        # Re-check approved candidates after the provider call; never revive revoked data.
        native=await refresh_native(db,native,user)
        return {**native,'assistant':{'status':'UNVERIFIED','analysis':analysis,'output_kind':'UNVERIFIED_VISUAL_ANALYSIS',
            'review_status':'UNREVIEWED','source_status':'NOT_VERIFIED','sources':[],
            'message':'AI phân tích — chưa được thẩm định. Cần đối chiếu nguồn trước khi sử dụng.',
            'model_version':str(payload.get('model_version',''))[:200],
            'elapsed_ms':round((time.perf_counter()-started)*1000,2)}}
    except HTTPException:raise
    except RedisError as exc:
        logger.warning('Visual analysis unavailable: dependency=redis error_type=%s',type(exc).__name__)
        raise HTTPException(503,'Chưa kết nối được dịch vụ điều phối phân tích ảnh. Vui lòng thử lại sau.',headers={'Retry-After':'5'}) from None
    except (httpx.HTTPError,ValueError,KeyError,TypeError):raise HTTPException(502,'AI chưa trả được phân tích hợp lệ. Hãy thử lại sau.') from None
    except Exception:raise HTTPException(503,'Dịch vụ phân tích ảnh tạm thời chưa sẵn sàng.') from None
    finally:
        if locked:
            try:await redis.eval("if redis.call('get',KEYS[1])==ARGV[1] then return redis.call('expire',KEYS[1],5) else return 0 end",1,key,token)
            except Exception:pass
        if owns_redis:
            try:await redis.aclose()
            except Exception:pass
