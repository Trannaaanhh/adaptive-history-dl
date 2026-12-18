"""Bounded document parsing, source validation and Word export."""
from io import BytesIO
from pathlib import Path
from collections import Counter
import zipfile
import re
import hashlib
from types import SimpleNamespace
from fastapi import HTTPException
from pydantic import BaseModel, Field, model_validator
from typing import Literal
from uuid import UUID

from typing import Annotated
from pydantic import StringConstraints
Book = Annotated[str, StringConstraints(strip_whitespace=True,min_length=1,max_length=120)]
Level = Literal['RECALL', 'UNDERSTAND', 'APPLY', 'ADVANCED']
DIFFICULTY = {'RECALL':'EASY','UNDERSTAND':'MEDIUM','APPLY':'HARD','ADVANCED':'HARD'}
LEVEL_LABELS={'RECALL':'Tái hiện sự kiện','UNDERSTAND':'Giải thích bối cảnh','APPLY':'Phân tích & So sánh','ADVANCED':'Rút ra bài học & Liên hệ'}

def extract_document(filename, raw, *, ocr=False, progress=None, ocr_report=None):
    suffix = Path(filename).suffix.lower()
    if suffix not in ('.txt', '.docx', '.pdf'):
        raise HTTPException(422, 'Chỉ hỗ trợ PDF, Word (.docx) và TXT. Tệp .doc cần lưu lại thành .docx.')
    if not raw:
        raise HTTPException(422, 'Tệp đang trống. Hãy kiểm tra và chọn lại tệp.')
    try:
        if suffix == '.txt':
            text = raw.decode('utf-16' if raw.startswith((b'\xff\xfe', b'\xfe\xff')) else 'utf-8-sig')
        elif suffix == '.docx':
            from lxml import etree
            with zipfile.ZipFile(BytesIO(raw)) as archive:
                if sum(i.file_size for i in archive.infolist()) > 40_000_000:
                    raise HTTPException(413, 'Nội dung Word sau giải nén vượt 40 MB. Hãy chia nhỏ tài liệu.')
                # Walk the document XML in reading order, including content
                # controls, hyperlinks and text boxes missed by doc.paragraphs.
                root = etree.fromstring(archive.read('word/document.xml'),
                                        parser=etree.XMLParser(resolve_entities=False, no_network=True))
                ns = '{http://schemas.openxmlformats.org/wordprocessingml/2006/main}'
                parts = []
                def walk(node):
                    if node.tag == ns + 'del':
                        return
                    if node.tag == ns + 't':
                        parts.append(node.text or '')
                    elif node.tag == ns + 'tab':
                        parts.append('\t')
                    elif node.tag in (ns + 'br', ns + 'cr'):
                        parts.append('\n')
                    for child in node:
                        walk(child)
                    if node.tag == ns + 'p':
                        parts.append('\n')
                walk(root)
                text = ''.join(parts)
                if not text.strip() and not any(node.tag in (ns + 'drawing', ns + 'pict', ns + 'object', ns + 'altChunk') for node in root.iter()):
                    raise HTTPException(422, 'Tệp Word không có nội dung trong phần thân tài liệu. Hãy mở tệp để kiểm tra, lưu bản có nội dung rồi tải lại.')
        else:
            from pypdf import PdfReader
            reader = PdfReader(BytesIO(raw))
            if reader.is_encrypted and not reader.decrypt(''):
                raise HTTPException(422, 'PDF được khóa mật khẩu. Hãy tải bản PDF đã bỏ mật khẩu.')
            if len(reader.pages) > 300:
                raise HTTPException(413, 'PDF vượt 300 trang. Hãy chia tài liệu thành các phần nhỏ hơn.')
            pages = [page.extract_text() or '' for page in reader.pages]
            missing = [i for i, value in enumerate(pages) if len(value.strip()) < 30]
            extracted_chars = sum(len(value.strip()) for value in pages)
            # Chỉ yêu cầu OCR khi PDF thực sự là bản scan/ít chữ; bỏ qua vài trang bìa, bản đồ hoặc trang trống.
            mostly_text = len(pages) > 1 and len(missing) <= len(pages) * 0.5 and extracted_chars >= 200
            if missing and not mostly_text and not ocr:
                raise HTTPException(409, 'OCR_REQUIRED')
            if missing and not mostly_text:
                from src.services.document_ocr import recognize_pdf
                pages = recognize_pdf(raw, pages, missing, progress)
            if ocr_report is not None:
                ocr_report.update(pages=len(pages), empty_pages=[i+1 for i, value in enumerate(pages) if not value.strip()])
            text = '\n\n'.join(pages)
    except HTTPException:
        raise
    except Exception as exc:
        raise HTTPException(422, 'Không đọc được cấu trúc tệp. Hãy mở bằng Word hoặc trình đọc PDF, lưu một bản mới đúng định dạng rồi tải lại.') from exc
    text = re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f]', '', text).replace('\r\n', '\n').strip()
    if not text:
        if ocr:
            raise HTTPException(422, 'Đã nhận dạng nhưng chưa tìm thấy chữ đọc được. Hãy kiểm tra độ rõ của ảnh hoặc thử bản scan khác.')
        detail = ('PDF chưa trích xuất được chữ. Nếu các trang là ảnh scan, cần nhận dạng chữ (OCR) trước khi nhập.'
                  if suffix == '.pdf' else
                  'Word chưa có văn bản đọc được trong nội dung chính. Nếu chỉ chứa ảnh chụp, cần nhận dạng chữ (OCR) trước khi nhập.'
                  if suffix == '.docx' else 'Tệp TXT không có nội dung văn bản.')
        raise HTTPException(422, detail)
    chunks=[]
    offset=0
    while offset < len(text):
        end=min(offset+1800,len(text))
        if end < len(text):
            boundary=text.rfind('\n',offset+600,end)
            if boundary > offset: end=boundary+1
        chunks.append({'id':str(len(chunks)), 'start':offset, 'end':end, 'text':text[offset:end]})
        offset=end
    return text,chunks

class DraftQuestion(BaseModel):
    content: str = Field(min_length=3, max_length=4000)
    options: list[str] = Field(min_length=4, max_length=4)
    correct_index: int = Field(ge=0, le=3)
    explanation: str = Field(default='', max_length=6000)
    cognitive_level: Level
    document_id: UUID | None = None
    chunk_id: str = Field(default='', max_length=40)
    source_quote: str = Field(default='', max_length=4000)

    @model_validator(mode='before')
    @classmethod
    def coerce_empty_doc_id(cls, data):
        if isinstance(data, dict):
            raw_doc = data.get('document_id')
            if not raw_doc or (isinstance(raw_doc, str) and not raw_doc.strip()):
                data = {**data, 'document_id': None}
            else:
                try:
                    UUID(str(raw_doc))
                except ValueError:
                    data = {**data, 'document_id': None}
        return data

    @model_validator(mode='after')
    def unique_options(self):
        if any(not o.strip() or len(o)>2000 for o in self.options) or len({o.strip().casefold() for o in self.options}) != 4:
            raise ValueError('Cần bốn phương án khác nhau, không rỗng')
        return self

class SourceRange(BaseModel):
    document_id: UUID
    start: int = Field(ge=0)
    end: int = Field(gt=0)
    text_sha: str = Field(pattern=r'^[0-9a-f]{64}$')


def source_sections(document):
    # Structural headings only. Repeated headings (including contents entries)
    # remain separate choices; never guess which occurrence is the real chapter.
    text = document.text or ''
    pattern = re.compile(r'(?im)^[ \t]*(?P<kind>chủ\s+đề|chu\s+de|chương|chuong)[ \t\n]+(?P<number>[0-9]{1,2}|[IVXLCDM]+)\b')
    matches = list(pattern.finditer(text))
    result = []
    for index, match in enumerate(matches):
        kind = 'subject' if match['kind'].casefold().startswith(('chủ', 'chu ')) else 'chapter'
        end = next((other.start() for other in matches[index+1:]
                    if ('subject' if other['kind'].casefold().startswith(('chủ', 'chu ')) else 'chapter') == kind), len(text))
        result.append({'start':match.start(), 'end':end, 'kind':kind, 'number':match['number'].upper(),
                       'title':' '.join(text[match.start():text.find('\n',match.end()) if text.find('\n',match.end())>=0 else len(text)].split())[:200],
                       'preview':text[match.end():end].strip()[:300], 'characters':end-match.start()})
    if not result and len(text)>20000:
        # Some PDFs/OCR have no structural headings. Expose honest text ranges,
        # never label arbitrary fragments as verified chapters.
        start=0
        while start<len(text):
            end=min(start+16000,len(text))
            if end<len(text):
                boundary=text.rfind('\n',start+8000,end)
                if boundary>start:end=boundary+1
            result.append({'start':start,'end':end,'kind':'segment','number':str(len(result)+1),
                           'title':f'Phần văn bản {len(result)+1}',
                           'preview':text[start:end].strip()[:300],'characters':end-start})
            start=end
    return {'text_sha':hashlib.sha256(text.encode()).hexdigest(), 'characters':len(text), 'sections':result}


def generation_documents(payload, documents):
    ranges_by_doc = {}
    for r in payload.source_ranges:
        ranges_by_doc.setdefault(str(r.document_id), []).append(r)
    hints = list(re.finditer(r'(?i)(chủ\s+đề|chu\s+de|chương|chuong)\s+([0-9]{1,2}|[IVXLCDM]+)\b',payload.guidance))
    if not ranges_by_doc and hints:
        targets = {('subject' if h[1].casefold().startswith(('chủ','chu ')) else 'chapter',h[2].upper()) for h in hints}
        if len(targets)!=1:raise HTTPException(422,'Yêu cầu có nhiều phạm vi. Hãy chọn rõ phần tài liệu dùng để soạn câu hỏi.')
        target = next(iter(targets))
        inferred = []
        for doc in documents:
            outline = source_sections(doc)
            matches = [item for item in outline['sections'] if (item['kind'],item['number'])==target]
            if len(matches)!=1:
                raise HTTPException(422,'Chưa xác định duy nhất chủ đề/chương trong văn bản (có thể trùng mục lục hoặc OCR). Hãy chọn phần nguồn và kiểm tra đoạn xem trước; không gửi toàn bộ sách.')
            item = matches[0]
            inferred.append(SourceRange(document_id=doc.id,start=item['start'],end=item['end'],text_sha=outline['text_sha']))
        payload.source_ranges = inferred
        for r in inferred:
            ranges_by_doc.setdefault(str(r.document_id), []).append(r)
    scoped=[]
    for doc in documents:
        selected_list = ranges_by_doc.get(str(doc.id))
        if not selected_list:
            scoped.append(doc)
            continue
        text=doc.text or ''
        expected_sha=hashlib.sha256(text.encode()).hexdigest()
        intervals=[]
        for selected in selected_list:
            if selected.text_sha!=expected_sha:
                raise HTTPException(409,'Nội dung nguồn đã thay đổi. Tải lại phạm vi tài liệu trước khi tạo câu hỏi.')
            if not 0<=selected.start<selected.end<=len(text):raise HTTPException(422,'Phạm vi nguồn không hợp lệ')
            intervals.append((selected.start,selected.end))
        merged=[]
        for s,e in sorted(intervals):
            if merged and s<=merged[-1][1]:merged[-1]=(merged[-1][0],max(merged[-1][1],e))
            else:merged.append((s,e))
        chunks=[]
        for chunk in doc.chunks:
            start,end=chunk.get('start'),chunk.get('end')
            if not isinstance(start,int) or not isinstance(end,int) or text[start:end]!=chunk['text']:
                raise HTTPException(409,'Nguồn cũ chưa có vị trí đoạn văn hợp lệ. Cần cập nhật lại tài liệu trước khi giới hạn phạm vi.')
            parts=[]
            first_left,last_right=None,None
            for sel_start,sel_end in merged:
                left,right=max(start,sel_start),min(end,sel_end)
                if left<right and text[left:right].strip():
                    parts.append(text[left:right])
                    if first_left is None:first_left=left
                    last_right=right
            if parts:
                chunks.append({**chunk,'start':first_left,'end':last_right,'text':'\n'.join(parts)})
        if not chunks:raise HTTPException(422,'Phần nguồn đã chọn chưa có văn bản đọc được')
        scoped.append(SimpleNamespace(id=doc.id,chunks=chunks))
    if sum(len(c['text']) for doc in scoped for c in doc.chunks)>100_000:
        raise HTTPException(413,'Phần nguồn vượt 100.000 ký tự. Hãy chọn ít chủ đề/chương hơn hoặc đoạn ngắn hơn trong Phạm vi soạn câu hỏi; nhập định hướng không thay thế việc chọn phạm vi.')
    return scoped


class GenerateRequest(BaseModel):
    document_ids: list[UUID] = Field(default_factory=list,max_length=8)
    matrix: dict[Level,int]
    guidance: str = Field(default='',max_length=2000)
    source_ranges: list[SourceRange] = Field(default_factory=list,max_length=30)
    @model_validator(mode='after')
    def valid_matrix(self):
        if any(n<0 for n in self.matrix.values()) or not 1<=sum(self.matrix.values())<=40:
            raise ValueError('Ma trận cần tổng số câu từ 1 đến 40')
        if len(set(self.document_ids))!=len(self.document_ids): raise ValueError('Tài liệu bị trùng')
        keys=[(r.document_id,r.start,r.end) for r in self.source_ranges]
        if len(keys)!=len(set(keys)) or any(r.document_id not in self.document_ids for r in self.source_ranges):
            raise ValueError('Phạm vi nguồn phải thuộc tài liệu đã chọn và không trùng')
        return self

def validate_sources(questions, documents, matrix=None):
    if not questions:
        raise HTTPException(502, 'AI chưa sinh được câu hỏi nào; hãy thử lại.')
    seen=set()
    for q in questions:
        normalized=' '.join(q.content.casefold().split())
        if normalized in seen: raise HTTPException(422,'Câu hỏi bị trùng')
        seen.add(normalized)

def export_docx(questions, title='Đề kiểm tra', include_answers=True):
    from docx import Document
    from docx.shared import Pt
    doc=Document()
    doc.styles['Normal'].font.name='Times New Roman'
    doc.styles['Normal'].font.size=Pt(12)
    doc.add_heading(title,0)
    doc.add_heading('Ma trận đề kiểm tra Lịch sử',1)
    doc.add_paragraph('Các nhóm là quy ước trình bày của hệ thống; cần đối chiếu yêu cầu kiểm tra của nhà trường, không phải bốn mức chính thức của GDPT 2018.')
    counts=Counter(q['cognitive_level'] for q in questions)
    table=doc.add_table(rows=1,cols=4)
    for cell,value in zip(table.rows[0].cells,['Nhóm đánh giá','Số câu','Điểm (thang 10)','Tỷ lệ']):cell.text=value
    total=len(questions)
    for level,label in LEVEL_LABELS.items():
        count=counts[level]
        cells=table.add_row().cells
        for cell,value in zip(cells,[label,str(count),f'{10*count/total:.2f}' if total else '0',f'{100*count/total:.1f}%' if total else '0%']):cell.text=value
    unknown=sum(count for level,count in counts.items() if level not in LEVEL_LABELS)
    if unknown:
        for cell,value in zip(table.add_row().cells,['Chưa phân loại',str(unknown),f'{10*unknown/total:.2f}',f'{100*unknown/total:.1f}%']):cell.text=value
    doc.add_paragraph(f'Tổng: {total} câu · {10 if total else 0} điểm. Các câu có trọng số bằng nhau trong bản đề này.')
    for i,q in enumerate(questions,1):
        doc.add_paragraph(f'Câu {i}. {q["content"]}')
        for key,option in zip('ABCD',q['options']):doc.add_paragraph(f'{key}. {option}')
    if include_answers:
        doc.add_page_break();doc.add_heading('Đáp án và căn cứ',1)
        for i,q in enumerate(questions,1):
            doc.add_paragraph(f'{i}. {"ABCD"[q["correct_index"]]} — {q["explanation"]}')
            doc.add_paragraph(q.get('source_quote',''))
    out=BytesIO();doc.save(out);return out.getvalue()
