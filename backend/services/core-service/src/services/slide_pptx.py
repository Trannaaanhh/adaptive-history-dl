"""Editable PowerPoint shapes; rasterize only uploaded images and safe map SVG."""
import base64
from io import BytesIO
from fastapi import HTTPException
from src.schemas.slide_decks import youtube_id

def export_pages(content):
    """Reflow long editable text rather than hiding it beyond PowerPoint boxes."""
    import textwrap
    from src.schemas.slide_decks import Slide
    def chunks(value,width=80,lines=13):
        rows=[]
        for paragraph in value.split('\n'):
            rows.extend(textwrap.wrap(paragraph,width=width,replace_whitespace=False,drop_whitespace=False) or [''])
        return ['\n'.join(rows[i:i+lines]) for i in range(0,len(rows),lines)] or ['']
    pages=[];references={}
    for s in content.slides:
        for source in [*content.sources,*s.sources]:references[(source.title,str(source.url or ''))]=source
        body=s.body;notes=s.notes;kind=s.kind
        if kind=='question':
            body+='\n'+'\n'.join(chr(65+i)+'. '+o for i,o in enumerate(s.options))
            if s.correct_index is not None:notes+='\nĐáp án: '+chr(65+s.correct_index)
            kind='text'
        if kind=='timeline':
            body+='\n'+'\n'.join(e.date+' — '+e.label for e in s.events)
            kind='text'
        media=bool(s.image_data or s.svg or s.video_url)
        bodies=chunks(body,90,3) if kind=='comparison' else chunks(body,32,13) if media else chunks(body)
        left=chunks(s.left,42,11);right=chunks(s.right,42,11)
        count=max(len(bodies),len(left),len(right)) if kind=='comparison' else len(bodies)
        for i in range(count):
            pages.append(s.model_copy(update={'title':s.title if count==1 else s.title[:180]+' · Phần '+str(i+1),'kind':kind,'body':bodies[i] if i<len(bodies) else '',
                'left':left[i] if i<len(left) else '', 'right':right[i] if i<len(right) else '', 'notes':notes,'options':[] if s.kind=='question' else s.options,'correct_index':None if s.kind=='question' else s.correct_index}))
    if references:
        bibliography='\n\n'.join(str(i+1)+'. '+s.title+(' · '+str(s.url) if s.url else '') for i,s in enumerate(references.values()))
        for i,body in enumerate(chunks(bibliography)):
            pages.append(Slide(id='references-'+str(i),title='Nguồn tham khảo · '+str(i+1),body=body))
    if len(pages)>300:raise HTTPException(422,'Bản xuất vượt 300 trang sau khi dàn văn bản. Chia bộ slide thành các phần nhỏ hơn.')
    return pages

def render(title,content):
    try:
        from pptx import Presentation
        from pptx.util import Inches,Pt
        from pptx.dml.color import RGBColor
        from PIL import Image
    except (ImportError,OSError) as exc:
        raise HTTPException(503,'Chưa sẵn sàng bộ xuất PowerPoint; kiểm tra python-pptx/CairoSVG và thư viện Cairo trên server') from exc
    if not content.slides: raise HTTPException(422,'Thêm slide trước khi xuất')
    if sum(bool(s.video_url) for s in content.slides)>10: raise HTTPException(422,'Mỗi lần xuất tối đa10 video')
    pages=export_pages(content)
    from src.services.slide_decks import TEMPLATES
    theme=TEMPLATES[content.template_id]
    prs=Presentation();prs.slide_width=Inches(13.333);prs.slide_height=Inches(7.5)
    def text(slide,value,x,y,w,h,size=22,bold=False,color=None,url=None):
        box=slide.shapes.add_textbox(Inches(x),Inches(y),Inches(w),Inches(h));frame=box.text_frame;frame.word_wrap=True
        frame.text=value
        for p in frame.paragraphs:
            for r in p.runs:
                r.font.name=theme['font'];r.font.size=Pt(size);r.font.bold=bold;r.font.color.rgb=RGBColor.from_string(color or theme['ink'])
                if url:r.hyperlink.address=url
        return box
    def svg_png(value):
        try:
            import cairosvg
            return cairosvg.svg2png(bytestring=value.encode('utf-8'),output_width=1200,output_height=650)
        except (ImportError,OSError) as exc:
            raise HTTPException(503,'Xuất SVG cần CairoSVG/Cairo; có thể dùng ảnh PNG/JPEG thay thế') from exc
    try:
        for i,s in enumerate(pages):
            slide=prs.slides.add_slide(prs.slide_layouts[6]);slide.background.fill.solid();slide.background.fill.fore_color.rgb=RGBColor.from_string(theme['background'])
            from pptx.enum.shapes import MSO_SHAPE
            band=slide.shapes.add_shape(MSO_SHAPE.RECTANGLE,Inches(.2 if content.template_id=='sources' else .5),Inches(.25 if content.template_id=='sources' else 1.08),Inches(.08 if content.template_id=='sources' else 12.3),Inches(6.9 if content.template_id=='sources' else .04))
            band.fill.solid();band.fill.fore_color.rgb=RGBColor.from_string(theme['accent']);band.line.fill.background()
            text(slide,s.title,.5,.25,12.3,.8,30 if len(s.title)<70 else 22 if len(s.title)<120 else 16,True,theme['accent'])
            size=20
            media=None
            if s.kind=='map' and s.svg:media=svg_png(s.svg)
            elif s.image_data:media=base64.b64decode(s.image_data.split(',',1)[1],validate=True)
            elif s.svg:media=svg_png(s.svg)
            elif s.video_url:
                import httpx
                r=httpx.get('https://i.ytimg.com/vi/'+youtube_id(str(s.video_url))+'/hqdefault.jpg',timeout=4,follow_redirects=False)
                if r.status_code!=200:raise HTTPException(502,'Không tải được ảnh xem trước video; tải ảnh PNG/JPEG vào slide rồi thử lại')
                media=r.content
            elif s.kind=='image' and s.image_url:
                raise HTTPException(422,'Ảnh URL chưa có bản xuất. Hãy tải ảnh PNG/JPEG lên slide trước khi xuất PowerPoint.')
            if media:
                image=Image.open(BytesIO(media))
                if image.width*image.height>20000000:raise HTTPException(422,'Kích thước ảnh vượt giới hạn')
                image.verify()
                scale=min(7.6/image.width,4.8/image.height)
                width,height=image.width*scale,image.height*scale
                pic=slide.shapes.add_picture(BytesIO(media),Inches(.6+(7.6-width)/2),Inches(1.3+(4.8-height)/2),width=Inches(width),height=Inches(height))
                text(slide,s.body,8.5,1.3,4.2,4.8,18)
                if s.video_url:pic.click_action.hyperlink.address=str(s.video_url)
            elif s.kind=='comparison':
                text(slide,s.left,.7,2.4,5.8,3.7,18);text(slide,s.right,6.9,2.4,5.7,3.7,18)
                text(slide,s.body,.7,1.2,11.8,1.1,14)
            elif s.kind=='timeline':
                for j,event in enumerate(s.events):
                    x=.7+(j//10)*6.1;y=1.3+(j%10)*.49
                    text(slide,event.date+' — '+event.label,x,y,5.8,.48,14)
            elif s.kind=='question':
                text(slide,s.body,.7,1.4,11.8,1.5,size)
                for j,option in enumerate(s.options):text(slide,chr(65+j)+'. '+option,.9,3+j*.4,11.5,.4,18)
            else:text(slide,s.body,.7,1.4,11.8,4.8,size)
            if s.video_url:text(slide,'Mở video YouTube',.7,6.25,5,.35,14,url=str(s.video_url))
            sources=[*content.sources,*s.sources]
            text(slide,'Nguồn: '+'; '.join(x.title[:65] for x in sources[:4])+(' · Xem nguồn tham khảo cuối bộ' if sources else ''),.6,6.8,11.8,.4,10)
            text(slide,str(i+1),12.5,6.8,.4,.3,10)
            slide.notes_slide.notes_text_frame.text=s.notes+(('\nĐáp án: '+chr(65+s.correct_index)) if s.correct_index is not None else '')
        stream=BytesIO();prs.save(stream);return stream.getvalue()
    except HTTPException:raise
    except Exception as exc:raise HTTPException(422,'Không xuất được PowerPoint. Kiểm tra ảnh/SVG và nội dung slide; bản nháp vẫn được giữ.') from exc
