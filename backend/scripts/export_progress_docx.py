"""Render the verified Week 3 and Week 6 Markdown reports into Word files."""
import re
from pathlib import Path

from docx import Document
from docx.enum.table import WD_CELL_VERTICAL_ALIGNMENT, WD_TABLE_ALIGNMENT
from docx.oxml import OxmlElement
from docx.oxml.ns import qn
from docx.shared import Inches, Pt, RGBColor


ROOT = Path(__file__).resolve().parents[2]
REPORTS = [
    'TUAN_3_THIET_LAP_MONOREPO_HA_TANG_VA_DU_LIEU',
    'TUAN_6_BAO_CAO_NGHIEM_THU_DEEP_LEARNING_DKT',
]


def plain(text):
    return re.sub(r'\*\*|`', '', text).strip()


def shade(cell, fill):
    tc_pr = cell._tc.get_or_add_tcPr()
    element = OxmlElement('w:shd')
    element.set(qn('w:fill'), fill)
    tc_pr.append(element)


def render(source, target):
    doc = Document()
    section = doc.sections[0]
    section.page_width = Inches(8.27)
    section.page_height = Inches(11.69)
    section.top_margin = Inches(.82)
    section.bottom_margin = Inches(.82)
    section.left_margin = Inches(.95)
    section.right_margin = Inches(.95)
    normal = doc.styles['Normal']
    normal.font.name = 'Times New Roman'
    normal.font.size = Pt(11)
    normal.paragraph_format.space_after = Pt(6)
    for name, size in [('Title', 17), ('Heading 1', 14), ('Heading 2', 12)]:
        style = doc.styles[name]
        style.font.name = 'Times New Roman'
        style.font.size = Pt(size)
        style.font.bold = True
        style.font.color.rgb = RGBColor(0, 0, 0)
        style.paragraph_format.space_before = Pt(12)
        style.paragraph_format.space_after = Pt(7)
    lines = source.read_text(encoding='utf-8').splitlines()
    index = 0
    in_code = False
    while index < len(lines):
        line = lines[index].strip()
        if line.startswith('```'):
            in_code = not in_code
            index += 1
            continue
        if not line or line == '---':
            index += 1
            continue
        if line.startswith('|'):
            rows = []
            while index < len(lines) and lines[index].strip().startswith('|'):
                cells = [plain(cell) for cell in lines[index].strip().strip('|').split('|')]
                if not all(re.fullmatch(r':?-+:?', cell) for cell in cells):
                    rows.append(cells)
                index += 1
            if rows:
                table = doc.add_table(rows=0, cols=len(rows[0]))
                table.alignment = WD_TABLE_ALIGNMENT.CENTER
                table.style = 'Table Grid'
                for row_number, values in enumerate(rows):
                    cells = table.add_row().cells
                    for cell, value in zip(cells, values):
                        cell.text = value
                        cell.vertical_alignment = WD_CELL_VERTICAL_ALIGNMENT.CENTER
                        if row_number == 0:
                            shade(cell, 'DDE7F0')
                            for run in cell.paragraphs[0].runs:
                                run.bold = True
                        elif row_number % 2 == 0:
                            shade(cell, 'F7F7F7')
                for row in table.rows:
                    for cell in row.cells:
                        for paragraph in cell.paragraphs:
                            for run in paragraph.runs:
                                run.font.size = Pt(9)
                doc.add_paragraph()
            continue
        if line.startswith('# '):
            doc.add_paragraph(plain(line[2:]), 'Title')
        elif line.startswith('## '):
            doc.add_paragraph(plain(line[3:]), 'Heading 1')
        elif line.startswith('### '):
            doc.add_paragraph(plain(line[4:]), 'Heading 2')
        elif re.match(r'^\d+\. ', line):
            doc.add_paragraph(plain(re.sub(r'^\d+\. ', '', line)), 'List Number')
        elif line.startswith('- '):
            doc.add_paragraph(plain(line[2:]), 'List Bullet')
        else:
            paragraph = doc.add_paragraph(plain(line))
            if in_code:
                for run in paragraph.runs:
                    run.font.name = 'Consolas'
                    run.font.size = Pt(8.5)
        index += 1
    doc.save(target)


if __name__ == '__main__':
    for name in REPORTS:
        source = ROOT / 'docs' / f'{name}.md'
        target = ROOT / 'docs' / f'{name}.docx'
        render(source, target)
        print(target)
