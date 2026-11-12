"""Bounded document parsing, source validation and Word export."""
from io import BytesIO
from pathlib import Path
from collections import Counter
import zipfile
import re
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

def extract_document(filename, raw):
    suffix = Path(filename).suffix.lower()
    try:
        if suffix == '.txt':
            text = raw.decode('utf-8-sig')
        elif suffix == '.docx':
            from docx import Document
            with zipfile.ZipFile(BytesIO(raw)) as archive:
                if sum(i.file_size for i in archive.infolist()) > 40_000_000:
                    raise ValueError('Tệp giải nén quá lớn')
            doc = Document(BytesIO(raw))
            text = '\n\n'.join([p.text for p in doc.paragraphs] +
                              [' | '.join(c.text for c in row.cells) for table in doc.tables for row in table.rows])
        elif suffix == '.pdf':
            from pypdf import PdfReader
            reader = PdfReader(BytesIO(raw))
            if reader.is_encrypted or len(reader.pages) > 300:
                raise ValueError('PDF mã hóa hoặc quá 300 trang')
            text = '\n\n'.join(page.extract_text() or '' for page in reader.pages)
        else:
            raise ValueError('Chỉ hỗ trợ PDF, DOCX, TXT')
    except Exception as exc:
        raise HTTPException(422, 'Không đọc được tài liệu. Dùng PDF có lớp văn bản, DOCX hoặc TXT UTF-8.') from exc
    text = re.sub(r'[\x00-\x08\x0b\x0c\x0e-\x1f]', '', text).replace('\r\n', '\n').strip()
    if len(text) < 30:
        raise HTTPException(422, 'Tài liệu chưa có đủ văn bản; PDF ảnh cần OCR trước khi nạp.')
    if len(text) > 500_000:
        raise HTTPException(413, 'Văn bản vượt 500.000 ký tự; hãy chia tài liệu.')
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
    content: str = Field(min_length=10, max_length=4000)
    options: list[str] = Field(min_length=4, max_length=4)
    correct_index: int = Field(ge=0, le=3)
    explanation: str = Field(min_length=10, max_length=6000)
    cognitive_level: Level
    document_id: UUID
    chunk_id: str = Field(max_length=40)
    source_quote: str = Field(min_length=10, max_length=4000)

    @model_validator(mode='after')
    def unique_options(self):
        if any(not o.strip() or len(o)>2000 for o in self.options) or len({o.strip().casefold() for o in self.options}) != 4:
            raise ValueError('Cần bốn phương án khác nhau, không rỗng')
        return self

class GenerateRequest(BaseModel):
    document_ids: list[UUID] = Field(min_length=1,max_length=8)
    matrix: dict[Level,int]
    guidance: str = Field(default='',max_length=2000)
    @model_validator(mode='after')
    def valid_matrix(self):
        if any(n<0 for n in self.matrix.values()) or not 1<=sum(self.matrix.values())<=40:
            raise ValueError('Ma trận cần tổng số câu từ 1 đến 40')
        if len(set(self.document_ids))!=len(self.document_ids): raise ValueError('Tài liệu bị trùng')
        return self

def validate_sources(questions, documents, matrix=None):
    by_id={str(d.id):d for d in documents}
    seen=set()
    for q in questions:
        doc=by_id.get(str(q.document_id))
        chunk=next((c for c in doc.chunks if c['id']==q.chunk_id),None) if doc else None
        if not chunk or q.source_quote not in chunk['text']:
            raise HTTPException(422,'Trích dẫn không khớp nguyên văn đoạn tài liệu đã chọn')
        normalized=' '.join(q.content.casefold().split())
        if normalized in seen: raise HTTPException(422,'Câu hỏi bị trùng')
        seen.add(normalized)
    if matrix is not None and Counter(q.cognitive_level for q in questions) != Counter({k:v for k,v in matrix.items() if v}):
        raise HTTPException(422,'Số câu hoặc ma trận không khớp yêu cầu')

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
