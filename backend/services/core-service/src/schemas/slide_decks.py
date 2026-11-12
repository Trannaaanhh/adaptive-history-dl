import base64
import re
from datetime import datetime
from typing import Literal
from uuid import UUID
from xml.etree import ElementTree as ET
from pydantic import Field, HttpUrl, model_validator
from src.schemas.lesson_plans import Input, Title, Revision

class SlideSource(Input):
    title: str = Field(max_length=300)
    url: HttpUrl | None = None
    document_id: UUID | None = None
    lesson_plan_id: UUID | None = None

class TimelineItem(Input):
    label: str = Field(min_length=1,max_length=500)
    date: str = Field(default='',max_length=100)

class Slide(Input):
    id: str = Field(min_length=1,max_length=64,pattern=r'^[a-zA-Z0-9_-]+$')
    kind: Literal['text','image','comparison','timeline','map','question','activity','video']='text'
    title: Title
    body: str = Field(default='',max_length=12000)
    left: str = Field(default='',max_length=6000)
    right: str = Field(default='',max_length=6000)
    notes: str = Field(default='',max_length=12000)
    image_data: str = Field(default='',max_length=2800000)
    image_url: HttpUrl | None = None
    svg: str = Field(default='',max_length=120000)
    video_url: HttpUrl | None = None
    events: list[TimelineItem] = Field(default_factory=list,max_length=20)
    options: list[str] = Field(default_factory=list,max_length=8)
    correct_index: int | None = Field(default=None,ge=0,le=7)
    sources: list[SlideSource] = Field(default_factory=list,max_length=20)

    @model_validator(mode='after')
    def assets(self):
        if self.correct_index is not None and self.correct_index>=len(self.options): raise ValueError('Đáp án ngoài danh sách lựa chọn')
        if any(not x.strip() or len(x)>1000 for x in self.options): raise ValueError('Phương án không hợp lệ')
        if self.image_data:
            if not re.fullmatch(r'data:image/(png|jpeg);base64,[A-Za-z0-9+/=]+',self.image_data): raise ValueError('Ảnh phải là PNG/JPEG')
            raw=base64.b64decode(self.image_data.split(',',1)[1],validate=True)
            if len(raw)>2000000: raise ValueError('Ảnh tối đa2MB')
            from PIL import Image
            from io import BytesIO
            try:
                image=Image.open(BytesIO(raw))
                if image.format not in ('PNG','JPEG') or image.width*image.height>20000000:raise ValueError('Ảnh PNG/JPEG tối đa 20 triệu điểm ảnh')
                image.verify()
            except (OSError,SyntaxError,Image.DecompressionBombError) as exc:raise ValueError('Dữ liệu ảnh không hợp lệ') from exc
        if self.video_url and not youtube_id(str(self.video_url)): raise ValueError('Chỉ hỗ trợ liên kết video YouTube hợp lệ')
        if self.svg:
            if re.search(r'<\?(?!xml\s)',self.svg,re.I):raise ValueError('SVG không được dùng chỉ thị tải tài nguyên')
            if '<!DOCTYPE' in self.svg.upper() or '<!ENTITY' in self.svg.upper(): raise ValueError('SVG không được dùng entity')
            try: root=ET.fromstring(self.svg)
            except ET.ParseError as exc: raise ValueError('SVG không hợp lệ') from exc
            allowed={'svg','g','path','rect','circle','ellipse','polyline','polygon','line','text','tspan','defs','clipPath','linearGradient','radialGradient','stop','title','desc'}
            if root.tag.split('}')[-1]!='svg' or len(list(root.iter()))>2000: raise ValueError('SVG quá lớn hoặc không hợp lệ')
            for node in root.iter():
                if node.tag.split('}')[-1] not in allowed: raise ValueError('SVG chứa thành phần không được hỗ trợ')
                for key,value in node.attrib.items():
                    if key.split('}')[-1].lower().startswith('on') or key.split('}')[-1].lower() in ('href','style') or re.search(r'https?:|file:|data:|javascript:|@import',value,re.I): raise ValueError('SVG không được tải tài nguyên ngoài')
                    if '\\' in value or (re.search(r'url\s*\(',value,re.I) and not re.fullmatch(r'url\(\s*#[A-Za-z_][\w.-]*\s*\)',value)):
                        raise ValueError('SVG chỉ được tham chiếu tài nguyên nội bộ bằng #id')
        return self

def youtube_id(url):
    from urllib.parse import urlparse,parse_qs
    p=urlparse(url)
    if p.hostname in ('youtube.com','www.youtube.com','m.youtube.com'): value=parse_qs(p.query).get('v',[''])[0]
    elif p.hostname=='youtu.be': value=p.path.strip('/')
    else: return None
    return value if re.fullmatch(r'[A-Za-z0-9_-]{11}',value) else None

class DeckContent(Input):
    template_id: Literal['heritage','sources','chronology'] = 'heritage'
    canva_edit_url: HttpUrl | None = None
    canva_present_url: HttpUrl | None = None
    slides: list[Slide] = Field(default_factory=list,max_length=60)
    sources: list[SlideSource] = Field(default_factory=list,max_length=30)
    @model_validator(mode='after')
    def unique(self):
        from urllib.parse import urlparse
        for url in (self.canva_edit_url,self.canva_present_url):
            if url:
                parsed=urlparse(str(url))
                if parsed.scheme!='https' or parsed.hostname not in ('canva.com','www.canva.com') or parsed.username or parsed.password:
                    raise ValueError('Liên kết Canva phải dùng HTTPS trên canva.com hoặc www.canva.com')
        if len({s.id for s in self.slides})!=len(self.slides): raise ValueError('ID slide bị trùng')
        if len(self.model_dump_json())>12000000: raise ValueError('Bộ slide tối đa12MB')
        return self

class DeckGenerate(Input):
    classroom_id: UUID
    title: Title
    template_id: Literal['heritage','sources','chronology']='heritage'
    document_ids: list[UUID] = Field(default_factory=list,max_length=5)
    lesson_plan_id: UUID | None = None
    source_text: str = Field(default='',max_length=60000)
    guidance: str = Field(default='',max_length=2000)
    slide_count: int = Field(default=8,ge=3,le=30,strict=True)

class DeckCreate(Input):
    classroom_id: UUID
    lesson_plan_id: UUID | None = None
    title: Title
    content: DeckContent = Field(default_factory=DeckContent)

class DeckSave(Input):
    revision: Revision
    title: Title
    content: DeckContent

class DeckView(DeckCreate):
    id: UUID
    owner_id: UUID
    lesson_plan_id: UUID | None
    revision: int
    created_at: datetime
    updated_at: datetime

class DeckRestore(Input):
    revision: Revision
