import asyncio
from uuid import UUID,uuid4
from fastapi import APIRouter,Depends,Query,Response,HTTPException
from sqlalchemy import select,func
from src.core.database import get_db
from src.api.v1.lesson_plans import teacher
from src.models.slide_decks import SlideDeck,SlideDeckVersion
from src.schemas.slide_decks import DeckCreate,DeckSave,DeckView,DeckRestore,DeckContent,Slide,DeckGenerate
from src.services.slide_decks import DeckService
from src.services.lesson_plans import LessonPlanService
from src.services.school import teaching_class_ids,owned_class
from src.services.teacher_ai import propose

router=APIRouter(prefix='/teacher/slide-decks',tags=['Teacher slide studio'])
def service(user=Depends(teacher),db=Depends(get_db)):return DeckService(db,user)

@router.get('')
async def listing(classroom_id:UUID|None=None,limit:int=Query(20,ge=1,le=100),offset:int=Query(0,ge=0),s=Depends(service)):
    if classroom_id:await owned_class(s.db,s.user,classroom_id)
    cond=[SlideDeck.owner_id==s.user.id,SlideDeck.classroom_id.in_(teaching_class_ids(s.user.id))]
    if classroom_id:cond.append(SlideDeck.classroom_id==classroom_id)
    total=await s.db.scalar(select(func.count()).select_from(SlideDeck).where(*cond))
    rows=(await s.db.scalars(select(SlideDeck).where(*cond).order_by(SlideDeck.updated_at.desc(),SlideDeck.id).limit(limit).offset(offset))).all()
    return {'items':[{'id':r.id,'title':r.title,'classroom_id':r.classroom_id,'revision':r.revision,'updated_at':r.updated_at} for r in rows],'total':total}

@router.post('',response_model=DeckView,status_code=201)
async def create(payload:DeckCreate,s=Depends(service)):return await s.create(payload)

@router.get('/templates')
async def templates(s=Depends(service)):
    from src.services.slide_decks import TEMPLATES
    return [{'id':key,**value} for key,value in TEMPLATES.items()]

@router.post('/generate-proposal',response_model=DeckContent)
async def generate_proposal(payload:DeckGenerate,s=Depends(service)):
    from src.services.slide_decks import generate
    return await generate(s.db,s.user,payload)

@router.post('/from-plan/{plan_id}',response_model=DeckView,status_code=201)
async def from_plan(plan_id:UUID,s=Depends(service)):
    plan=await LessonPlanService(s.db,s.user).get(plan_id)
    slides=[]
    def append(title,body,notes='',kind='text'):
        bodies=[body[i:i+12000] for i in range(0,len(body),12000)] or ['']
        private=[notes[i:i+12000] for i in range(0,len(notes),12000)] or ['']
        count=max(len(bodies),len(private))
        for i in range(count):
            heading=title if count==1 else title[:180]+' · Phần '+str(i+1)
            slides.append(Slide(id=uuid4().hex,kind=kind,title=heading,body=bodies[i] if i<len(bodies) else '',notes=private[i] if i<len(private) else ''))
    append(plan.title,'\n'.join(plan.objectives),plan.content.get('preparation',''))
    for a in plan.content['activities']:
        append(a['title'],a.get('student_activity',''),a.get('teacher_activity','')+'\nĐánh giá: '+a.get('assessment',''),'activity')
    append('Củng cố',plan.content.get('conclusion',''))
    if len(slides)>60:raise HTTPException(422,'Giáo án tạo quá 60 slide. Chia giáo án thành phần nhỏ hơn hoặc soạn các bộ slide riêng.')
    return await s.create(DeckCreate(classroom_id=plan.classroom_id,title=plan.title,content=DeckContent(slides=slides)),plan.id)

@router.get('/{id}',response_model=DeckView)
async def detail(id:UUID,s=Depends(service)):return await s.get(id)

@router.put('/{id}',response_model=DeckView)
async def save(id:UUID,payload:DeckSave,s=Depends(service)):return await s.save(id,payload)

@router.get('/{id}/versions')
async def versions(id:UUID,limit:int=Query(30,ge=1,le=100),offset:int=Query(0,ge=0),s=Depends(service)):
    await s.get(id)
    rows=(await s.db.scalars(select(SlideDeckVersion).where(SlideDeckVersion.deck_id==id).order_by(SlideDeckVersion.version.desc()).limit(limit).offset(offset))).all()
    total=await s.db.scalar(select(func.count()).select_from(SlideDeckVersion).where(SlideDeckVersion.deck_id==id))
    return {'items':rows,'total':total}

@router.post('/{id}/versions/{version}/restore',response_model=DeckView)
async def restore(id:UUID,version:int,payload:DeckRestore,s=Depends(service)):return await s.restore(id,version,payload.revision)

@router.post('/{id}/suggest',response_model=DeckContent)
async def suggest(id:UUID,payload:DeckContent,s=Depends(service)):
    await s.get(id)
    # Image bytes are not sent to the text model.
    source=payload.model_dump(mode='json')
    for slide in source['slides']:slide['image_data']=''
    import json
    if len(json.dumps(source,ensure_ascii=False))>150000:raise HTTPException(413,'Nội dung quá dài để AI đề xuất; chọn ít slide hoặc rút gọn nội dung')
    value,_=await propose(s.user,'Đề xuất bố cục/nội dung slide, giữ nguyên thông tin đã có và nguồn; không bịa dữ kiện.\n'+str(source),DeckContent)
    originals={slide.id:slide for slide in payload.slides}
    for slide in value.slides:
        if slide.id in originals:
            old=originals[slide.id]
            slide.image_data=old.image_data
            slide.svg=old.svg
            slide.video_url=old.video_url
            slide.image_url=old.image_url
            slide.notes=old.notes
            slide.sources=old.sources
    from pydantic import ValidationError
    try:value=DeckContent.model_validate(value.model_dump())
    except ValidationError as exc:raise HTTPException(502,'Đề xuất AI vượt giới hạn bộ slide; nội dung cũ vẫn được giữ') from exc
    # Provider cannot replace visual settings or inject an external Canva link.
    value.template_id=payload.template_id
    value.canva_edit_url=payload.canva_edit_url
    value.canva_present_url=payload.canva_present_url
    value.sources=payload.sources
    return value

@router.get('/{id}/export')
async def export(id:UUID,s=Depends(service)):
    row=await s.get(id)
    from src.services.slide_pptx import render
    raw=await asyncio.to_thread(render,row.title,DeckContent.model_validate(row.content))
    return Response(raw,media_type='application/vnd.openxmlformats-officedocument.presentationml.presentation',headers={'Content-Disposition':'attachment; filename="bai-giang.pptx"'})
