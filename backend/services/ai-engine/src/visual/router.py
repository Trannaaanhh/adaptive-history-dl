import io,os,secrets
from fastapi import APIRouter,Header,HTTPException,File,UploadFile,Depends
from PIL import Image,ImageOps,UnidentifiedImageError
from starlette.concurrency import run_in_threadpool
from .engine import visual_engine
router=APIRouter(prefix='/rag',tags=['Visual retrieval'])
def internal(x_studio_token:str=Header(default='')):
    secret=os.getenv('STUDIO_INTERNAL_TOKEN','')
    if not secret or not secrets.compare_digest(secret,x_studio_token):raise HTTPException(403,'Internal authentication required')
@router.get('/model-info',dependencies=[Depends(internal)])
async def info():
    from .gemini import provider_status
    return {**await run_in_threadpool(visual_engine.info),'gemini':provider_status()}
@router.post('/image-embedding',dependencies=[Depends(internal)])
async def embedding(image:UploadFile=File(...)):
    raw=await image.read(2*1024*1024+1)
    if len(raw)>2*1024*1024:raise HTTPException(413,'Ảnh vượt 2 MB')
    try:
        im=Image.open(io.BytesIO(raw))
        if im.format not in ('JPEG','PNG','WEBP') or im.width*im.height>12_000_000:raise ValueError('Ảnh không hỗ trợ')
        im=ImageOps.exif_transpose(im).convert('RGB');im.load()
    except (ValueError,UnidentifiedImageError,OSError,Image.DecompressionBombError):raise HTTPException(422,'Ảnh không hợp lệ')
    try:vector=await run_in_threadpool(visual_engine.encode,im)
    except RuntimeError:raise HTTPException(503,'Mô hình ảnh chưa sẵn sàng; không ảnh hưởng mô hình KT')
    return {'embedding':vector,**visual_engine.metadata}
