from uuid import uuid4
from fastapi import HTTPException
from sqlalchemy import select,func
from src.models.slide_decks import SlideDeck,SlideDeckVersion
from src.models.lesson_plans import now
from src.services.school import owned_class,teaching_class_ids
from src.services.teaching_common import check_revision
from src.schemas.slide_decks import DeckContent

# Returned by the API and consumed by both web preview and PPTX export.
TEMPLATES={
    'heritage':{'name':'Lịch sử truyền thống','description':'Nền giấy ấm, tiêu đề đỏ và dấu nhấn niên đại.', 'background':'FFF9ED','ink':'302B24','accent':'C3423F','font':'Arial','layout':'heritage'},
    'sources':{'name':'Tư liệu và phân tích','description':'Nền sáng, khung dẫn chứng và hai cột phân tích.', 'background':'F3F5F2','ink':'25372F','accent':'32634B','font':'Arial','layout':'sources'},
    'chronology':{'name':'Niên biểu và so sánh','description':'Nền xanh đậm, nhấn vàng và đường mốc sự kiện.', 'background':'172B3A','ink':'F5F1E7','accent':'E9BA68','font':'Arial','layout':'chronology'},
}

async def generate(db,user,payload):
    import json
    from src.models.workflows import TeachingDocument
    from src.services.lesson_plans import LessonPlanService
    from src.services.teacher_ai import propose
    from src.schemas.slide_decks import SlideSource
    await owned_class(db,user,payload.classroom_id)
    ids=set(payload.document_ids)
    docs=(await db.scalars(select(TeachingDocument).where(TeachingDocument.id.in_(ids),TeachingDocument.owner_id==user.id))).all() if ids else []
    if len(docs)!=len(ids):raise HTTPException(404,'Không tìm thấy tài liệu nguồn của bạn')
    sources=[];refs=[]
    for doc in docs:
        if not doc.text.strip():raise HTTPException(422,'Tài liệu chưa trích xuất được chữ. Chọn Word/PDF có lớp văn bản hoặc nhập nội dung.')
        sources.append({'title':doc.title,'text':doc.text})
        refs.append(SlideSource(title=doc.title,url=doc.source_url or None,document_id=doc.id))
    if payload.lesson_plan_id:
        plan=await LessonPlanService(db,user).get(payload.lesson_plan_id)
        if plan.classroom_id!=payload.classroom_id:raise HTTPException(422,'Giáo án phải thuộc lớp đang chọn')
        sources.append({'title':plan.title,'text':json.dumps({'objectives':plan.objectives,'content':plan.content},ensure_ascii=False)})
        refs.append(SlideSource(title=plan.title,lesson_plan_id=plan.id))
    if payload.source_text.strip():
        sources.append({'title':'Nội dung giáo viên nhập','text':payload.source_text.strip()})
        refs.append(SlideSource(title='Nội dung giáo viên nhập'))
    if not sources:raise HTTPException(422,'Chọn tài liệu, giáo án hoặc nhập nội dung trước khi tạo slide')
    if sum(len(s['text']) for s in sources)>90000:raise HTTPException(413,'Nguồn vượt 90.000 ký tự. Chọn tài liệu ngắn hơn hoặc nhập đoạn cần dùng; hệ thống không tự cắt nguồn.')
    prompt='Tạo đúng '+str(payload.slide_count)+' slide bằng tiếng Việt có dấu, chỉ dựa trên nguồn. '
    prompt+='Phân bổ nội dung ngắn gọn, có ghi chú giáo viên. Không thêm ảnh, SVG, video, URL hoặc liên kết Canva. '
    prompt+='Trả nội dung có cấu trúc, không HTML/CSS. Chọn loại text/comparison/timeline/question/activity phù hợp; không bịa đáp án hoặc niên đại. '
    prompt+=json.dumps({'title':payload.title,'template':TEMPLATES[payload.template_id]['description'],'guidance':payload.guidance,'sources':sources},ensure_ascii=False)
    value,_=await propose(user,prompt,DeckContent)
    if len(value.slides)!=payload.slide_count:raise HTTPException(502,'AI chưa tạo đúng số slide yêu cầu. Nội dung đang soạn được giữ nguyên.')
    for slide in value.slides:
        slide.id=uuid4().hex
        slide.image_data='';slide.image_url=None;slide.svg='';slide.video_url=None
        slide.sources=[]
    value.template_id=payload.template_id
    value.canva_edit_url=None;value.canva_present_url=None;value.sources=refs
    # Generation is a proposal only: no DB write or commit.
    return DeckContent.model_validate(value.model_dump())

class DeckService:
    def __init__(self,db,user): self.db,self.user=db,user
    async def get(self,id,lock=False):
        query=select(SlideDeck).where(SlideDeck.id==id,SlideDeck.owner_id==self.user.id)
        row=await self.db.scalar(query)
        if row is None: raise HTTPException(404,'Không tìm thấy bộ slide của bạn')
        await owned_class(self.db,self.user,row.classroom_id,lock=lock)
        if lock:
            await owned_class(self.db,self.user,row.classroom_id)
            row=await self.db.scalar(query.with_for_update().execution_options(populate_existing=True))
        return row
    def snapshot(self,row):
        self.db.add(SlideDeckVersion(id=uuid4(),deck_id=row.id,version=row.revision,created_by=self.user.id,snapshot={'title':row.title,'content':row.content}))
    async def create(self,payload,plan_id=None):
        await owned_class(self.db,self.user,payload.classroom_id,lock=True)
        await owned_class(self.db,self.user,payload.classroom_id)
        plan_id=plan_id or payload.lesson_plan_id
        if plan_id:
            from src.services.lesson_plans import LessonPlanService
            plan=await LessonPlanService(self.db,self.user).get(plan_id)
            if plan.classroom_id!=payload.classroom_id:raise HTTPException(422,'Giáo án phải thuộc lớp của bộ slide')
        row=SlideDeck(id=uuid4(),owner_id=self.user.id,classroom_id=payload.classroom_id,lesson_plan_id=plan_id,title=payload.title,content=payload.content.model_dump(mode='json'),revision=1)
        self.db.add(row); self.snapshot(row); await self.db.commit(); return row
    async def save(self,id,payload):
        row=await self.get(id,True); check_revision(row,payload.revision)
        row.title=payload.title;row.content=payload.content.model_dump(mode='json');row.revision+=1;row.updated_at=now()
        self.snapshot(row);await self.db.commit();return row
    async def restore(self,id,version,revision):
        row=await self.get(id,True);check_revision(row,revision)
        old=await self.db.scalar(select(SlideDeckVersion).where(SlideDeckVersion.deck_id==id,SlideDeckVersion.version==version))
        if old is None:raise HTTPException(404,'Không tìm thấy phiên bản slide')
        row.title=old.snapshot['title'];row.content=DeckContent.model_validate(old.snapshot['content']).model_dump(mode='json');row.revision+=1;row.updated_at=now()
        self.snapshot(row);await self.db.commit();return row
