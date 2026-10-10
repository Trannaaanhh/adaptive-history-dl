#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SCRIPT XUẤT FILE WORD CHI TIẾT ĐẦY ĐỦ CHO TÀI LIỆU TUẦN 2
=============================================================
Chuyển đổi toàn bộ nội dung file Markdown Tuần 2 sang định dạng Word (.docx)
chuẩn PTIT — KHÔNG tóm tắt, KHÔNG lược bớt bất kỳ nội dung nào.

Bao gồm:
  - Chương 1: Tổng quan kiến trúc dữ liệu & Phân loại 26 bảng
  - Chương 2: Sơ đồ ERD (mô tả dạng văn bản)
  - Chương 3: Chi tiết đặc tả nghiệp vụ 26 bảng (đầy đủ cột, kiểu dữ liệu, FK, index)
  - Chương 4: Các quy tắc ràng buộc nghiệp vụ cốt lõi (DAG, IRT, Mastery Color, Guardrails)
  - Chương 5: Toàn bộ mã nguồn SQL DDL
  - Chương 6: Kết luận & Định hướng
"""

import os
from docx import Document
from docx.shared import Pt, Inches, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.enum.section import WD_ORIENT
from docx.oxml.ns import qn, nsdecls
from docx.oxml import parse_xml

# ====================================================================
# HELPER FUNCTIONS
# ====================================================================

def set_cell_shading(cell, color_hex):
    """Set background color for a table cell."""
    shading = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{color_hex}"/>')
    cell._tc.get_or_add_tcPr().append(shading)


def add_styled_table(doc, headers, rows, col_widths=None):
    """Add a professional table with header row shading."""
    table = doc.add_table(rows=1 + len(rows), cols=len(headers))
    table.style = 'Table Grid'
    table.alignment = WD_TABLE_ALIGNMENT.CENTER

    # Header row
    for i, header in enumerate(headers):
        cell = table.rows[0].cells[i]
        cell.text = header
        for p in cell.paragraphs:
            p.alignment = WD_ALIGN_PARAGRAPH.CENTER
            for run in p.runs:
                run.bold = True
                run.font.size = Pt(10)
                run.font.color.rgb = RGBColor(255, 255, 255)
        set_cell_shading(cell, "1F4E79")

    # Data rows
    for r_idx, row_data in enumerate(rows):
        for c_idx, cell_text in enumerate(row_data):
            cell = table.rows[r_idx + 1].cells[c_idx]
            cell.text = str(cell_text)
            for p in cell.paragraphs:
                for run in p.runs:
                    run.font.size = Pt(9.5)
            if r_idx % 2 == 0:
                set_cell_shading(cell, "D6E4F0")

    if col_widths:
        for i, w in enumerate(col_widths):
            for row in table.rows:
                row.cells[i].width = Cm(w)

    return table


def add_code_block(doc, code_text, language="sql"):
    """Add a formatted code block (monospace, gray background)."""
    p = doc.add_paragraph()
    p.paragraph_format.space_before = Pt(6)
    p.paragraph_format.space_after = Pt(6)

    # Add each line as a run with monospace font
    lines = code_text.strip().split('\n')
    for i, line in enumerate(lines):
        run = p.add_run(line)
        run.font.name = 'Consolas'
        run.font.size = Pt(8.5)
        run.font.color.rgb = RGBColor(30, 30, 30)
        if i < len(lines) - 1:
            p.add_run('\n').font.size = Pt(8.5)

    # Gray background shading for the paragraph
    pPr = p._p.get_or_add_pPr()
    shading = parse_xml(f'<w:shd {nsdecls("w")} w:val="clear" w:fill="F2F2F2"/>')
    pPr.append(shading)


def add_field_spec(doc, field_name, field_type, description):
    """Add a formatted field specification line."""
    p = doc.add_paragraph(style='List Bullet')
    run_name = p.add_run(field_name)
    run_name.bold = True
    run_name.font.name = 'Consolas'
    run_name.font.size = Pt(9.5)
    run_type = p.add_run(f' ({field_type})')
    run_type.font.color.rgb = RGBColor(0, 102, 153)
    run_type.font.size = Pt(9.5)
    run_desc = p.add_run(f': {description}')
    run_desc.font.size = Pt(9.5)


def add_table_heading(doc, table_number, table_name, table_type):
    """Add a table specification heading (e.g., Bảng 1: users)."""
    p = doc.add_heading(f'Bảng {table_number}: {table_name} ({table_type})', level=3)
    return p


# ====================================================================
# MAIN DOCUMENT GENERATION
# ====================================================================

def create_document():
    doc = Document()

    # ── Page setup ──
    for section in doc.sections:
        section.page_width = Cm(21.0)
        section.page_height = Cm(29.7)
        section.top_margin = Cm(2.5)
        section.bottom_margin = Cm(2.5)
        section.left_margin = Cm(3.0)
        section.right_margin = Cm(2.0)

    # ── Default font ──
    style = doc.styles['Normal']
    font = style.font
    font.name = 'Times New Roman'
    font.size = Pt(13)
    style.paragraph_format.line_spacing = 1.5

    # ── Heading styles ──
    for level in range(1, 5):
        hs = doc.styles[f'Heading {level}']
        hs.font.name = 'Times New Roman'
        hs.font.bold = True
        hs.font.color.rgb = RGBColor(0x1F, 0x4E, 0x79)
        if level == 1:
            hs.font.size = Pt(18)
        elif level == 2:
            hs.font.size = Pt(15)
        elif level == 3:
            hs.font.size = Pt(13)
        else:
            hs.font.size = Pt(12)

    # ================================================================
    # TRANG BÌA
    # ================================================================
    doc.add_paragraph()
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run('HỌC VIỆN CÔNG NGHỆ BƯU CHÍNH VIỄN THÔNG')
    run.bold = True
    run.font.size = Pt(16)
    run.font.color.rgb = RGBColor(0xB2, 0x22, 0x22)

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run('KHOA CÔNG NGHỆ THÔNG TIN')
    run.bold = True
    run.font.size = Pt(14)
    run.font.color.rgb = RGBColor(0xB2, 0x22, 0x22)

    doc.add_paragraph()
    doc.add_paragraph()

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run('ĐỒ ÁN TỐT NGHIỆP KỸ SƯ')
    run.bold = True
    run.font.size = Pt(20)
    run.font.color.rgb = RGBColor(0x1F, 0x4E, 0x79)

    doc.add_paragraph()

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run(
        'TUẦN 2: THIẾT KẾ CƠ SỞ DỮ LIỆU\n'
        '& KIẾN TRÚC KNOWLEDGE GRAPH\n'
        '(Phiên bản Đặc tả Nghiệp vụ Kỹ thuật & Chuẩn hóa CSDL)'
    )
    run.bold = True
    run.font.size = Pt(16)
    run.font.color.rgb = RGBColor(0x1F, 0x4E, 0x79)

    doc.add_paragraph()
    doc.add_paragraph()

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run(
        'Đề tài: Xây dựng hệ thống học tập thích ứng môn Lịch sử Việt Nam\n'
        'sử dụng mô hình học sâu và kiến trúc phân tán\n'
        'Microservices/Micro-frontends để đánh giá quá trình học'
    )
    run.italic = True
    run.font.size = Pt(13)

    doc.add_paragraph()
    doc.add_paragraph()
    doc.add_paragraph()

    info_lines = [
        ('Hệ quản trị CSDL:', 'PostgreSQL 16 + pgvector'),
        ('Tổng số bảng:', '26 bảng (13 Bảng chính + 13 Bảng phụ)'),
        ('Chuẩn hóa:', 'Third Normal Form (3NF)'),
        ('Phiên bản tài liệu:', 'v2.0 — Chi tiết Đầy đủ'),
    ]
    for label, value in info_lines:
        p = doc.add_paragraph()
        p.alignment = WD_ALIGN_PARAGRAPH.CENTER
        run_l = p.add_run(label + ' ')
        run_l.bold = True
        run_l.font.size = Pt(12)
        run_v = p.add_run(value)
        run_v.font.size = Pt(12)

    doc.add_page_break()

    # ================================================================
    # MỤC LỤC
    # ================================================================
    doc.add_heading('MỤC LỤC', level=1)
    toc_items = [
        'CHƯƠNG 1: TỔNG QUAN KIẾN TRÚC DỮ LIỆU & PHÂN LOẠI CÁC BẢNG',
        '   1.1. Nguyên tắc Thiết kế',
        '   1.2. Thống kê & Phân loại Bảng: 13 Bảng Chính & 13 Bảng Phụ (Tổng 26 Bảng)',
        'CHƯƠNG 2: SƠ ĐỒ THỰC THỂ LIÊN KẾT TỔNG THỂ (ERD DIAGRAM)',
        'CHƯƠNG 3: CHI TIẾT ĐẶC TẢ NGHIỆP VỤ 26 BẢNG DỮ LIỆU',
        '   3.1. Phân vùng 1: Người dùng, Lớp học & Phân quyền (Auth & RBAC)',
        '      Bảng 1: users — Bảng 2: classrooms — Bảng 3: classroom_students — Bảng 4: user_refresh_tokens',
        '   3.2. Phân vùng 2: Cây Tri Thức & Nội dung Lịch sử',
        '      Bảng 5: historical_periods — Bảng 6: historical_topics — Bảng 7: topic_relations — Bảng 8: topic_multimedia',
        '   3.3. Phân vùng 3: Ngân hàng Câu hỏi & Giao bài Phân hóa',
        '      Bảng 9: questions — Bảng 10: question_options — Bảng 11: learning_assignments — Bảng 12: assignment_targets — Bảng 13: assignment_questions',
        '   3.4. Phân vùng 4: Kiểm tra Thích ứng (CAT) & Điểm Hiểu bài',
        '      Bảng 14: cat_sessions — Bảng 15: user_interactions — Bảng 16: student_topic_mastery — Bảng 17: remedial_packages',
        '   3.5. Phân vùng 5: Tư liệu Ảnh Lịch sử & Tìm kiếm Vector (Visual RAG)',
        '      Bảng 18: historical_artifacts — Bảng 19: artifact_embeddings',
        '   3.6. Phân vùng 6: Chatbot Đa năng, Nhập vai & Sổ tay Học tập',
        '      Bảng 20: historical_characters — Bảng 21: chat_conversations — Bảng 22: chat_messages — Bảng 23: student_study_notes',
        '   3.7. Phân vùng 7: Hàng rào An toàn Dữ liệu (Guardrails) & Quản trị Hệ thống',
        '      Bảng 24: guardrail_rules — Bảng 25: ai_model_configs — Bảng 26: system_audit_logs',
        'CHƯƠNG 4: CÁC QUY TẮC RÀNG BUỘC NGHIỆP VỤ CỐT LÕI',
        '   4.1. Quy tắc Kiểm tra Đồ thị Chu trình (DAG Validation)',
        '   4.2. Quy tắc Tính Năng lực IRT & Điều kiện Dừng Thích ứng (CAT Stopping Rule)',
        '   4.3. Quy tắc Đổi Màu Nút Tri Thức & Kích Hoạt Đơn Thuốc 3 Phút',
        '   4.4. Quy tắc Hàng rào An toàn Dữ liệu (Guardrails Hallucination Filter)',
        'CHƯƠNG 5: MÃ NGUỒN SQL DDL KHỞI TẠO CSDL (POSTGRESQL + PGVECTOR)',
        'CHƯƠNG 6: KẾT LUẬN & ĐỊNH HƯỚNG BƯỚC TIẾP THEO',
    ]
    for item in toc_items:
        p = doc.add_paragraph(item)
        p.paragraph_format.space_after = Pt(2)
        for run in p.runs:
            run.font.size = Pt(11)

    doc.add_page_break()

    # ================================================================
    # CHƯƠNG 1: TỔNG QUAN KIẾN TRÚC DỮ LIỆU
    # ================================================================
    doc.add_heading('CHƯƠNG 1: TỔNG QUAN KIẾN TRÚC DỮ LIỆU & PHÂN LOẠI CÁC BẢNG', level=1)

    doc.add_heading('1.1. Nguyên tắc Thiết kế', level=2)
    p = doc.add_paragraph(
        'Kiến trúc cơ sở dữ liệu của hệ thống được xây dựng trên hệ quản trị PostgreSQL 16 '
        'kết hợp tiện ích mở rộng pgvector, tuân thủ các nguyên tắc thiết kế khắt khe:'
    )
    design_principles = [
        ('Tuân thủ chuẩn 3NF (Third Normal Form):', 
         'Loại bỏ trùng lặp dữ liệu dư thừa, đảm bảo tính toàn vẹn quan hệ qua khóa ngoại và ràng buộc kiểm tra (Check Constraints).'),
        ('Khớp nối 100% với SRS Tuần 1:', 
         'Phục vụ đầy đủ 3 nhóm tác nhân con người (Học sinh, Giáo viên, Quản trị viên) và các phân hệ chức năng tương ứng (Bản đồ tri thức React Flow, Kiểm tra thích ứng CAT, Ôn tập 3 phút, Quét ảnh Camera và Chatbot Text/Voice nhập vai).'),
        ('Hiệu năng cao & Mở rộng linh hoạt:', 
         'Đánh chỉ mục (B-Tree Index, HNSW Vector Index) tại các cột truy vấn thường xuyên; lưu trữ lịch sử tương tác tối ưu cho việc đóng gói tensor cấp cho mô hình học sâu (GKT/SAKT).'),
    ]
    for i, (title, desc) in enumerate(design_principles, 1):
        p = doc.add_paragraph(style='List Number')
        run_t = p.add_run(title + ' ')
        run_t.bold = True
        run_t.font.size = Pt(13)
        run_d = p.add_run(desc)
        run_d.font.size = Pt(13)

    # ── Bảng thống kê 26 bảng ──
    doc.add_heading('1.2. Thống kê & Phân loại Bảng: 13 Bảng Chính & 13 Bảng Phụ (Tổng 26 Bảng)', level=2)
    p = doc.add_paragraph(
        'Hệ thống bao gồm tổng cộng 26 bảng dữ liệu, được phân chia cân đối thành '
        '13 Bảng chính (Master / Core Entities) và 13 Bảng phụ / Liên kết / Chi tiết '
        '(Junction / Detail / Supporting Entities) qua 7 phân vùng nghiệp vụ:'
    )

    summary_headers = ['STT', 'Tên bảng', 'Phân loại', 'Phân vùng nghiệp vụ', 'Mục đích nghiệp vụ tóm tắt']
    summary_rows = [
        ['1', 'users', 'Bảng chính', '1. Quản lý Người dùng & RBAC', 'Tài khoản định danh của Học sinh, Giáo viên và Quản trị viên.'],
        ['2', 'classrooms', 'Bảng chính', '1. Quản lý Người dùng & RBAC', 'Lớp học môn Lịch sử do một giáo viên phụ trách sư phạm.'],
        ['3', 'classroom_students', 'Bảng phụ', '1. Quản lý Người dùng & RBAC', 'Bảng liên kết (Junction) phân bổ học sinh vào từng lớp học cụ thể.'],
        ['4', 'user_refresh_tokens', 'Bảng phụ', '1. Quản lý Người dùng & RBAC', 'Lưu trữ refresh token, thiết bị đăng nhập và thời hạn hiệu lực JWT.'],
        ['5', 'historical_periods', 'Bảng chính', '2. Cây Tri Thức & Nội dung', 'Các thời kỳ lịch sử lớn (Chống Pháp 1945–1954, Chống Mỹ...).'],
        ['6', 'historical_topics', 'Bảng chính', '2. Cây Tri Thức & Nội dung', 'Nút bài học / sự kiện / chiến dịch trên Cây Tri Thức React Flow.'],
        ['7', 'topic_relations', 'Bảng phụ', '2. Cây Tri Thức & Nội dung', 'Cung đồ thị có hướng biểu diễn quan hệ nhân quả và tiên quyết (DAG).'],
        ['8', 'topic_multimedia', 'Bảng phụ', '2. Cây Tri Thức & Nội dung', 'Kho tư liệu đa phương tiện đính kèm bài học (ảnh tư liệu, bản đồ, audio).'],
        ['9', 'questions', 'Bảng chính', '3. Ngân hàng Đề & Giao bài', 'Ngân hàng câu hỏi trắc nghiệm kèm tham số IRT (Độ khó, độ phân biệt).'],
        ['10', 'question_options', 'Bảng phụ', '3. Ngân hàng Đề & Giao bài', '4 phương án lựa chọn A, B, C, D của từng câu hỏi trắc nghiệm.'],
        ['11', 'learning_assignments', 'Bảng chính', '3. Ngân hàng Đề & Giao bài', 'Đợt giao bài tập / đề thi thích ứng do giáo viên phát hành.'],
        ['12', 'assignment_targets', 'Bảng phụ', '3. Ngân hàng Đề & Giao bài', 'Danh sách học sinh cụ thể nhận bài (toàn lớp hoặc nhóm điểm Vàng/Đỏ).'],
        ['13', 'assignment_questions', 'Bảng phụ', '3. Ngân hàng Đề & Giao bài', 'Bảng liên kết câu hỏi được giáo viên tuyển chọn trong đề thi.'],
        ['14', 'cat_sessions', 'Bảng chính', '4. Kiểm tra Thích ứng & Điểm bài', 'Phiên làm bài kiểm tra thích ứng tự co giãn độ khó theo năng lực.'],
        ['15', 'user_interactions', 'Bảng phụ', '4. Kiểm tra Thích ứng & Điểm bài', 'Nhật ký chi tiết từng câu trả lời đúng/sai và số giây suy nghĩ.'],
        ['16', 'student_topic_mastery', 'Bảng chính', '4. Kiểm tra Thích ứng & Điểm bài', 'Chỉ số hiểu bài (0%→100%) và màu sắc (Xanh, Vàng, Đỏ, Xám).'],
        ['17', 'remedial_packages', 'Bảng phụ', '4. Kiểm tra Thích ứng & Điểm bài', 'Đơn thuốc ôn tập siêu tốc 3 phút tự động kích hoạt khi bị điểm đỏ.'],
        ['18', 'historical_artifacts', 'Bảng chính', '5. Quét Ảnh & Visual RAG', 'Danh mục tư liệu hiện vật, di tích, vũ khí phục vụ quét Camera.'],
        ['19', 'artifact_embeddings', 'Bảng phụ', '5. Quét Ảnh & Visual RAG', 'Vector embeddings chiều cao (768d) phục vụ so khớp ảnh tương đồng.'],
        ['20', 'historical_characters', 'Bảng chính', '6. Chatbot, Nhập vai & Sổ tay', 'Hồ sơ các danh nhân lịch sử để AI hóa thân trò chuyện nhập vai.'],
        ['21', 'chat_conversations', 'Bảng chính', '6. Chatbot, Nhập vai & Sổ tay', 'Phiên hội thoại tương tác giữa học sinh / giáo viên với Chatbot AI.'],
        ['22', 'chat_messages', 'Bảng phụ', '6. Chatbot, Nhập vai & Sổ tay', 'Từng lượt tin nhắn văn bản và đường dẫn file âm thanh giọng nói Micro.'],
        ['23', 'student_study_notes', 'Bảng phụ', '6. Chatbot, Nhập vai & Sổ tay', 'Sổ tay học tập cá nhân lưu lại các trích đoạn đối thoại hoặc tóm tắt.'],
        ['24', 'guardrail_rules', 'Bảng chính', '7. An toàn Lịch sử & Quản trị', 'Bộ quy tắc an toàn dữ liệu lịch sử chuẩn SGK chống AI bịa đặt.'],
        ['25', 'ai_model_configs', 'Bảng chính', '7. An toàn Lịch sử & Quản trị', 'Cấu hình nhà cung cấp AI, API Keys, tham số Temperature và token.'],
        ['26', 'system_audit_logs', 'Bảng phụ', '7. An toàn Lịch sử & Quản trị', 'Nhật ký vận hành hệ thống, đo độ trễ API và hiệu năng mô hình.'],
    ]
    add_styled_table(doc, summary_headers, summary_rows)

    doc.add_page_break()

    # ================================================================
    # CHƯƠNG 2: SƠ ĐỒ ERD
    # ================================================================
    doc.add_heading('CHƯƠNG 2: SƠ ĐỒ THỰC THỂ LIÊN KẾT TỔNG THỂ (ERD DIAGRAM)', level=1)

    p = doc.add_paragraph(
        'Sơ đồ thể hiện trực quan mối quan hệ 1-Nhiều và Nhiều-Nhiều giữa các bảng. '
        'Do file Word không hiển thị được Mermaid, dưới đây mô tả chi tiết tất cả các mối quan hệ '
        'theo từng phân vùng nghiệp vụ.'
    )

    erd_data = [
        ('PHÂN VÙNG 1: AUTH & CLASSROOMS', [
            ('users', '1 — N', 'classrooms', 'Một giáo viên giảng dạy nhiều lớp'),
            ('classrooms', '1 — N', 'classroom_students', 'Một lớp chứa nhiều học sinh'),
            ('users', '1 — N', 'classroom_students', 'Một học sinh thuộc nhiều lớp'),
            ('users', '1 — N', 'user_refresh_tokens', 'Một người dùng sở hữu nhiều token'),
        ]),
        ('PHÂN VÙNG 2: KNOWLEDGE GRAPH', [
            ('historical_periods', '1 — N', 'historical_topics', 'Một thời kỳ bao gồm nhiều sự kiện'),
            ('historical_topics', '1 — N', 'topic_relations (Source)', 'Một bài học là nguồn nhiều liên kết'),
            ('historical_topics', '1 — N', 'topic_relations (Target)', 'Một bài học là đích nhiều liên kết'),
            ('historical_topics', '1 — N', 'topic_multimedia', 'Một bài học đính kèm nhiều tư liệu'),
        ]),
        ('PHÂN VÙNG 3: QUESTIONS & ASSIGNMENTS', [
            ('historical_topics', '1 — N', 'questions', 'Một sự kiện chứa nhiều câu hỏi'),
            ('questions', '1 — N', 'question_options', 'Một câu hỏi có 4 đáp án A/B/C/D'),
            ('users (Teacher)', '1 — N', 'learning_assignments', 'Giáo viên giao nhiều đợt bài'),
            ('classrooms', '1 — N', 'learning_assignments', 'Một lớp có nhiều đợt bài tập'),
            ('learning_assignments', '1 — N', 'assignment_targets', 'Một đợt bài phân phối nhiều học sinh'),
            ('users (Student)', '1 — N', 'assignment_targets', 'Một học sinh nhận nhiều bài'),
            ('learning_assignments', '1 — N', 'assignment_questions', 'Một đợt chứa nhiều câu hỏi'),
            ('questions', '1 — N', 'assignment_questions', 'Một câu hỏi xuất hiện trong nhiều đề'),
        ]),
        ('PHÂN VÙNG 4: CAT & MASTERY TRACING', [
            ('users (Student)', '1 — N', 'cat_sessions', 'Học sinh thực hiện nhiều phiên CAT'),
            ('historical_topics', '1 — N', 'cat_sessions', 'Mỗi sự kiện có nhiều phiên kiểm tra'),
            ('cat_sessions', '1 — N', 'user_interactions', 'Mỗi phiên sinh nhiều dòng tương tác'),
            ('questions', '1 — N', 'user_interactions', 'Mỗi câu hỏi được tương tác nhiều lần'),
            ('users (Student)', '1 — N', 'student_topic_mastery', 'Học sinh có điểm cho nhiều bài'),
            ('historical_topics', '1 — N', 'student_topic_mastery', 'Mỗi bài có điểm cho nhiều học sinh'),
            ('users (Student)', '1 — N', 'remedial_packages', 'Học sinh nhận nhiều gói ôn tập'),
            ('historical_topics', '1 — N', 'remedial_packages', 'Mỗi bài có nhiều gói bù đắp'),
        ]),
        ('PHÂN VÙNG 5: VISUAL RAG', [
            ('historical_topics', '1 — N', 'historical_artifacts', 'Mỗi bài liên kết nhiều hiện vật'),
            ('historical_artifacts', '1 — 1', 'artifact_embeddings', 'Mỗi hiện vật có đúng 1 vector'),
        ]),
        ('PHÂN VÙNG 6: CHATBOT & ROLEPLAY', [
            ('historical_characters', '1 — N', 'chat_conversations', 'Nhân vật nhập vai nhiều cuộc thoại'),
            ('users', '1 — N', 'chat_conversations', 'Người dùng tham gia nhiều cuộc thoại'),
            ('chat_conversations', '1 — N', 'chat_messages', 'Mỗi cuộc thoại chứa nhiều tin nhắn'),
            ('users (Student)', '1 — N', 'student_study_notes', 'Học sinh ghi chép nhiều trang sổ'),
            ('historical_topics', '1 — N', 'student_study_notes', 'Mỗi bài có nhiều ghi chú'),
        ]),
        ('PHÂN VÙNG 7: GUARDRAILS & AUDIT', [
            ('users', '1 — N', 'system_audit_logs', 'Mọi hành động được ghi nhật ký'),
        ]),
    ]

    for section_title, relations in erd_data:
        doc.add_heading(section_title, level=2)
        erd_headers = ['Bảng Nguồn', 'Quan hệ', 'Bảng Đích', 'Ý nghĩa nghiệp vụ']
        add_styled_table(doc, erd_headers, relations)
        doc.add_paragraph()

    doc.add_page_break()

    # ================================================================
    # CHƯƠNG 3: CHI TIẾT ĐẶC TẢ 26 BẢNG
    # ================================================================
    doc.add_heading('CHƯƠNG 3: CHI TIẾT ĐẶC TẢ NGHIỆP VỤ 26 BẢNG DỮ LIỆU', level=1)

    # ── PHÂN VÙNG 1 ──
    doc.add_heading('3.1. Phân vùng 1: Người dùng, Lớp học & Phân quyền (Auth & RBAC)', level=2)

    # Bảng 1: users
    add_table_heading(doc, 1, 'users', 'Bảng chính')
    p = doc.add_paragraph()
    run = p.add_run('Mục đích nghiệp vụ: ')
    run.bold = True
    p.add_run('Định danh duy nhất tất cả tài khoản tham gia hệ thống, thuộc 1 trong 3 vai trò: Học sinh, Giáo viên hoặc Quản trị viên.')
    
    p = doc.add_paragraph()
    run = p.add_run('Cấu trúc trường:')
    run.bold = True

    users_fields = [
        ('id', 'UUID, PK', 'Mã định danh duy nhất của người dùng.'),
        ('username', 'VARCHAR(50), Unique, Not Null', 'Tên đăng nhập hệ thống.'),
        ('email', 'VARCHAR(100), Unique, Not Null', 'Thư điện tử xác thực và nhận thông báo.'),
        ('password_hash', 'VARCHAR(255), Not Null', 'Mật khẩu băm an toàn theo thuật toán Argon2/Bcrypt.'),
        ('full_name', 'VARCHAR(100), Not Null', 'Họ và tên đầy đủ.'),
        ('role', 'VARCHAR(20), Not Null', "Phân quyền người dùng ('STUDENT', 'TEACHER', 'ADMIN')."),
        ('avatar_url', 'VARCHAR(255)', 'Đường dẫn ảnh đại diện.'),
        ('status', "VARCHAR(20), Default 'ACTIVE'", "Trạng thái tài khoản ('ACTIVE', 'LOCKED', 'INACTIVE')."),
        ('created_at', 'TIMESTAMPTZ, Default NOW()', 'Thời điểm tạo tài khoản.'),
        ('updated_at', 'TIMESTAMPTZ, Default NOW()', 'Thời điểm cập nhật thông tin gần nhất.'),
    ]
    t_headers = ['Tên cột', 'Kiểu dữ liệu & Ràng buộc', 'Mô tả nghiệp vụ']
    add_styled_table(doc, t_headers, users_fields, col_widths=[3.5, 5.5, 6.5])
    p = doc.add_paragraph()
    run = p.add_run('Chỉ mục (Indexes): ')
    run.bold = True
    p.add_run('idx_users_role (hỗ trợ lọc phân quyền), idx_users_status.')

    # Bảng 2: classrooms
    add_table_heading(doc, 2, 'classrooms', 'Bảng chính')
    p = doc.add_paragraph()
    run = p.add_run('Mục đích nghiệp vụ: ')
    run.bold = True
    p.add_run('Đại diện cho lớp học Lịch sử do một thầy cô phụ trách giảng dạy và phân bổ bài tập.')

    p = doc.add_paragraph()
    run = p.add_run('Cấu trúc trường:')
    run.bold = True

    classrooms_fields = [
        ('id', 'UUID, PK', 'Mã định danh lớp học.'),
        ('code', 'VARCHAR(20), Unique, Not Null', 'Mã lớp học (ví dụ: HIST12A1_2026).'),
        ('name', 'VARCHAR(100), Not Null', 'Tên lớp (ví dụ: Lớp 12A1 Lịch sử Chuyên sâu).'),
        ('grade', 'INTEGER, Not Null', 'Khối lớp (10, 11, 12).'),
        ('school_year', 'VARCHAR(20), Not Null', 'Niên khóa (ví dụ: 2025-2026).'),
        ('teacher_id', 'UUID, FK -> users.id, Not Null', 'Mã giáo viên phụ trách lớp.'),
        ('chatbot_enabled', 'BOOLEAN, Default TRUE', 'Công tắc Bật/Tắt quyền dùng Chatbot của cả lớp do giáo viên điều khiển.'),
        ('created_at', 'TIMESTAMPTZ, Default NOW()', 'Thời điểm tạo lớp.'),
    ]
    add_styled_table(doc, t_headers, classrooms_fields, col_widths=[3.5, 5.5, 6.5])
    p = doc.add_paragraph()
    run = p.add_run('Chỉ mục: ')
    run.bold = True
    p.add_run('idx_classrooms_teacher_id.')

    # Bảng 3: classroom_students
    add_table_heading(doc, 3, 'classroom_students', 'Bảng phụ — Junction')
    p = doc.add_paragraph()
    run = p.add_run('Mục đích nghiệp vụ: ')
    run.bold = True
    p.add_run('Bảng nối thể hiện danh sách học sinh thuộc về từng lớp học.')

    p = doc.add_paragraph()
    run = p.add_run('Cấu trúc trường:')
    run.bold = True

    cs_fields = [
        ('id', 'UUID, PK', 'Mã liên kết.'),
        ('classroom_id', 'UUID, FK -> classrooms.id, Not Null', 'Mã lớp học.'),
        ('student_id', 'UUID, FK -> users.id, Not Null', 'Mã học sinh.'),
        ('joined_at', 'TIMESTAMPTZ, Default NOW()', 'Ngày tham gia lớp.'),
        ('is_active', 'BOOLEAN, Default TRUE', 'Trạng thái còn học hay đã chuyển lớp.'),
    ]
    add_styled_table(doc, t_headers, cs_fields, col_widths=[3.5, 5.5, 6.5])
    p = doc.add_paragraph()
    run = p.add_run('Ràng buộc: ')
    run.bold = True
    p.add_run('UNIQUE(classroom_id, student_id). ')
    run = p.add_run('Chỉ mục: ')
    run.bold = True
    p.add_run('idx_classroom_students_student.')

    # Bảng 4: user_refresh_tokens
    add_table_heading(doc, 4, 'user_refresh_tokens', 'Bảng phụ')
    p = doc.add_paragraph()
    run = p.add_run('Mục đích nghiệp vụ: ')
    run.bold = True
    p.add_run('Quản lý cơ chế duy trì đăng nhập an toàn bằng Refresh Token theo mô hình JWT OAuth2.')

    p = doc.add_paragraph()
    run = p.add_run('Cấu trúc trường:')
    run.bold = True

    urt_fields = [
        ('id', 'UUID, PK', 'Mã bản ghi token.'),
        ('user_id', 'UUID, FK -> users.id, Not Null', 'Mã người dùng sở hữu token.'),
        ('token_hash', 'VARCHAR(255), Unique, Not Null', 'Chuỗi băm token.'),
        ('device_info', 'VARCHAR(255)', 'Thông tin trình duyệt và thiết bị truy cập.'),
        ('expires_at', 'TIMESTAMPTZ, Not Null', 'Thời điểm hết hạn.'),
        ('is_revoked', 'BOOLEAN, Default FALSE', 'Đã bị thu hồi/đăng xuất hay chưa.'),
        ('created_at', 'TIMESTAMPTZ, Default NOW()', 'Thời điểm tạo token.'),
    ]
    add_styled_table(doc, t_headers, urt_fields, col_widths=[3.5, 5.5, 6.5])

    doc.add_page_break()

    # ── PHÂN VÙNG 2 ──
    doc.add_heading('3.2. Phân vùng 2: Cây Tri Thức & Nội dung Lịch sử (Knowledge Graph & Curriculum)', level=2)

    # Bảng 5: historical_periods
    add_table_heading(doc, 5, 'historical_periods', 'Bảng chính')
    p = doc.add_paragraph()
    run = p.add_run('Mục đích nghiệp vụ: ')
    run.bold = True
    p.add_run('Phân loại kiến thức theo các giai đoạn / thời kỳ lịch sử lớn của dân tộc.')

    hp_fields = [
        ('id', 'UUID, PK', 'Mã thời kỳ lịch sử.'),
        ('name', 'VARCHAR(150), Not Null', 'Tên giai đoạn (ví dụ: Thời kỳ Kháng chiến chống thực dân Pháp 1945–1954).'),
        ('slug', 'VARCHAR(150), Unique, Not Null', 'Đường dẫn thân thiện (ví dụ: khang-chien-chong-phap-1945-1954).'),
        ('start_year', 'INTEGER, Not Null', 'Năm bắt đầu (ví dụ: 1945).'),
        ('end_year', 'INTEGER, Not Null', 'Năm kết thúc (ví dụ: 1954).'),
        ('description', 'TEXT', 'Tóm tắt bối cảnh tổng quát của thời kỳ.'),
        ('order_index', 'INTEGER, Default 0', 'Thứ tự hiển thị trên danh mục.'),
    ]
    add_styled_table(doc, t_headers, hp_fields, col_widths=[3.5, 5.5, 6.5])

    # Bảng 6: historical_topics
    add_table_heading(doc, 6, 'historical_topics', 'Bảng chính')
    p = doc.add_paragraph()
    run = p.add_run('Mục đích nghiệp vụ: ')
    run.bold = True
    p.add_run('Nút trọng tâm đại diện cho từng sự kiện, bài học hoặc chiến dịch trên Cây Tri Thức React Flow.')

    ht_fields = [
        ('id', 'UUID, PK', 'Mã chủ đề bài học.'),
        ('period_id', 'UUID, FK -> historical_periods.id, Not Null', 'Thuộc thời kỳ lịch sử nào.'),
        ('code', 'VARCHAR(50), Unique, Not Null', 'Mã sự kiện (ví dụ: TOPIC_DIEN_BIEN_PHU_1954).'),
        ('title', 'VARCHAR(200), Not Null', 'Tên bài học (ví dụ: Chiến dịch Điện Biên Phủ 1954).'),
        ('summary', 'TEXT, Not Null', 'Tóm tắt 3-5 ý then chốt của sự kiện.'),
        ('content_markdown', 'TEXT', 'Toàn văn nội dung bài học định dạng Markdown chuẩn.'),
        ('event_date', 'VARCHAR(50)', 'Mốc thời gian diễn ra (ví dụ: 13/03/1954 – 07/05/1954).'),
        ('location', 'VARCHAR(150)', 'Địa danh lịch sử diễn ra sự kiện.'),
        ('coordinate_x', 'FLOAT, Default 0.0', 'Tọa độ trục X trên bản đồ tương tác React Flow.'),
        ('coordinate_y', 'FLOAT, Default 0.0', 'Tọa độ trục Y trên bản đồ tương tác React Flow.'),
        ('created_by', 'UUID, FK -> users.id', 'Giáo viên biên soạn nội dung.'),
        ('created_at', 'TIMESTAMPTZ, Default NOW()', 'Thời điểm tạo.'),
    ]
    add_styled_table(doc, t_headers, ht_fields, col_widths=[3.5, 5.5, 6.5])
    p = doc.add_paragraph()
    run = p.add_run('Chỉ mục: ')
    run.bold = True
    p.add_run('idx_topics_period_id.')

    # Bảng 7: topic_relations
    add_table_heading(doc, 7, 'topic_relations', 'Bảng phụ — Graph Edge')
    p = doc.add_paragraph()
    run = p.add_run('Mục đích nghiệp vụ: ')
    run.bold = True
    p.add_run('Lưu trữ các đường nối có hướng giữa 2 nút bài học, phản ánh quan hệ nhân quả và điều kiện tiên quyết (DAG).')

    tr_fields = [
        ('id', 'UUID, PK', 'Mã liên kết đồ thị.'),
        ('source_topic_id', 'UUID, FK -> historical_topics.id, Not Null', 'Bài học trước (Nguyên nhân / Tiên quyết).'),
        ('target_topic_id', 'UUID, FK -> historical_topics.id, Not Null', 'Bài học sau (Kết quả / Bài học mở khóa).'),
        ('relation_type', "VARCHAR(30), Default 'PREREQUISITE'", "Loại quan hệ: 'PREREQUISITE' (Tiên quyết bắt buộc), 'CAUSAL' (Nhân quả lịch sử), 'CHRONOLOGICAL' (Nối tiếp thời gian)."),
        ('min_mastery_required', 'FLOAT, Default 0.60', 'Điểm năng lực tối thiểu ở bài trước để mở khóa bài sau (mặc định 60%).'),
        ('description', 'TEXT', 'Lời giải thích liên kết (ví dụ: Thắng lợi ở Biên Giới 1950 mở đường vận chuyển vũ khí tạo tiền đề cho Điện Biên Phủ 1954).'),
    ]
    add_styled_table(doc, t_headers, tr_fields, col_widths=[3.5, 5.5, 6.5])
    p = doc.add_paragraph()
    run = p.add_run('Ràng buộc: ')
    run.bold = True
    p.add_run('UNIQUE(source_topic_id, target_topic_id), CHECK(source_topic_id <> target_topic_id).')

    # Bảng 8: topic_multimedia
    add_table_heading(doc, 8, 'topic_multimedia', 'Bảng phụ')
    p = doc.add_paragraph()
    run = p.add_run('Mục đích nghiệp vụ: ')
    run.bold = True
    p.add_run('Lưu trữ kho ảnh tư liệu, video và băng thuyết minh âm thanh hào hùng gắn liền với từng bài học.')

    tm_fields = [
        ('id', 'UUID, PK', 'Mã tài nguyên.'),
        ('topic_id', 'UUID, FK -> historical_topics.id, Not Null', 'Thuộc bài học nào.'),
        ('media_type', 'VARCHAR(20), Not Null', "Phân loại: 'IMAGE', 'AUDIO_NARRATION', 'VIDEO'."),
        ('media_url', 'VARCHAR(255), Not Null', 'Đường dẫn file lưu trữ trên máy chủ hoặc CDN.'),
        ('caption', 'VARCHAR(255)', 'Chú thích ảnh hoặc nội dung audio.'),
        ('order_index', 'INTEGER, Default 0', 'Thứ tự hiển thị.'),
    ]
    add_styled_table(doc, t_headers, tm_fields, col_widths=[3.5, 5.5, 6.5])

    doc.add_page_break()

    # ── PHÂN VÙNG 3 ──
    doc.add_heading('3.3. Phân vùng 3: Ngân hàng Câu hỏi & Giao bài Phân hóa (Assessment Bank & Assignments)', level=2)

    # Bảng 9: questions
    add_table_heading(doc, 9, 'questions', 'Bảng chính')
    p = doc.add_paragraph()
    run = p.add_run('Mục đích nghiệp vụ: ')
    run.bold = True
    p.add_run('Ngân hàng câu hỏi trắc nghiệm bám sát sách giáo khoa, tích hợp các tham số năng lực Item Response Theory (IRT) phục vụ thuật toán thích ứng CAT.')

    q_fields = [
        ('id', 'UUID, PK', 'Mã câu hỏi.'),
        ('topic_id', 'UUID, FK -> historical_topics.id, Not Null', 'Ánh xạ vào sự kiện lịch sử tương ứng.'),
        ('content', 'TEXT, Not Null', 'Nội dung câu hỏi trắc nghiệm.'),
        ('difficulty_level', 'VARCHAR(20), Not Null', "Phân tầng năng lực sư phạm: 'EASY' (Nhận biết), 'MEDIUM' (Thông hiểu), 'HARD' (Vận dụng cao)."),
        ('irt_difficulty_b', 'FLOAT, Default 0.0', 'Tham số độ khó b ∈ [-3.0, 3.0] của mô hình IRT.'),
        ('irt_discrimination_a', 'FLOAT, Default 1.0', 'Tham số độ phân biệt a ∈ [0.5, 2.5] đo khả năng phân loại học sinh giỏi/yếu.'),
        ('irt_guessing_c', 'FLOAT, Default 0.25', 'Tham số xác suất đoán mò c (thường là 0.25 cho 4 đáp án).'),
        ('explanation', 'TEXT', 'Lời giải thích nguồn cơn vì sao đáp án đó đúng.'),
        ('source_reference', 'VARCHAR(200)', 'Trích dẫn số trang trong Sách giáo khoa Lịch sử chuẩn.'),
        ('created_by', 'UUID, FK -> users.id', 'Giáo viên biên soạn.'),
        ('created_at', 'TIMESTAMPTZ, Default NOW()', 'Thời điểm tạo.'),
    ]
    add_styled_table(doc, t_headers, q_fields, col_widths=[3.5, 5.5, 6.5])
    p = doc.add_paragraph()
    run = p.add_run('Chỉ mục: ')
    run.bold = True
    p.add_run('idx_questions_topic_id, idx_questions_difficulty.')

    # Bảng 10: question_options
    add_table_heading(doc, 10, 'question_options', 'Bảng phụ')
    p = doc.add_paragraph()
    run = p.add_run('Mục đích nghiệp vụ: ')
    run.bold = True
    p.add_run('4 phương án lựa chọn A, B, C, D của mỗi câu hỏi trắc nghiệm.')

    qo_fields = [
        ('id', 'UUID, PK', 'Mã phương án.'),
        ('question_id', 'UUID, FK -> questions.id, Not Null', 'Thuộc câu hỏi nào.'),
        ('option_key', 'VARCHAR(2), Not Null', "Ký tự lựa chọn ('A', 'B', 'C', 'D')."),
        ('content', 'TEXT, Not Null', 'Nội dung câu trả lời.'),
        ('is_correct', 'BOOLEAN, Not Null', "Cờ đánh dấu đáp án đúng ('TRUE' hoặc 'FALSE')."),
    ]
    add_styled_table(doc, t_headers, qo_fields, col_widths=[3.5, 5.5, 6.5])
    p = doc.add_paragraph()
    run = p.add_run('Ràng buộc: ')
    run.bold = True
    p.add_run('UNIQUE(question_id, option_key).')

    # Bảng 11: learning_assignments
    add_table_heading(doc, 11, 'learning_assignments', 'Bảng chính')
    p = doc.add_paragraph()
    run = p.add_run('Mục đích nghiệp vụ: ')
    run.bold = True
    p.add_run('Đợt giao bài kiểm tra hoặc lộ trình ôn tập bổ trợ do giáo viên phát hành (kết hợp tính năng 1-Click Giao bài).')

    la_fields = [
        ('id', 'UUID, PK', 'Mã đợt giao bài.'),
        ('teacher_id', 'UUID, FK -> users.id, Not Null', 'Giáo viên ra lệnh giao bài.'),
        ('classroom_id', 'UUID, FK -> classrooms.id, Not Null', 'Thuộc lớp học nào.'),
        ('title', 'VARCHAR(200), Not Null', 'Tiêu đề bài tập (ví dụ: Bài ôn củng cố Kế hoạch Nava & Chiến dịch 1953–1954).'),
        ('description', 'TEXT', 'Lời dặn dò của giáo viên.'),
        ('target_type', "VARCHAR(30), Default 'ALL'", "Nhóm nhận bài: 'ALL' (Cả lớp), 'REMEDIAL_WEAK' (Chỉ giao cho nhóm học sinh bị điểm Vàng/Đỏ)."),
        ('due_date', 'TIMESTAMPTZ', 'Thời hạn học sinh bắt buộc nộp bài.'),
        ('status', "VARCHAR(20), Default 'PUBLISHED'", "Trạng thái: 'DRAFT', 'PUBLISHED', 'CLOSED'."),
        ('created_at', 'TIMESTAMPTZ, Default NOW()', 'Thời điểm tạo.'),
    ]
    add_styled_table(doc, t_headers, la_fields, col_widths=[3.5, 5.5, 6.5])

    # Bảng 12: assignment_targets
    add_table_heading(doc, 12, 'assignment_targets', 'Bảng phụ')
    p = doc.add_paragraph()
    run = p.add_run('Mục đích nghiệp vụ: ')
    run.bold = True
    p.add_run('Danh sách đích các học sinh nhận được bài tập và theo dõi tiến độ nộp bài của từng em.')

    at_fields = [
        ('id', 'UUID, PK', 'Mã phân bổ.'),
        ('assignment_id', 'UUID, FK -> learning_assignments.id, Not Null', 'Thuộc đợt giao bài nào.'),
        ('student_id', 'UUID, FK -> users.id, Not Null', 'Học sinh nhận bài.'),
        ('status', "VARCHAR(20), Default 'PENDING'", "Tình trạng: 'PENDING' (Chưa làm), 'SUBMITTED' (Đã nộp), 'OVERDUE' (Quá hạn)."),
        ('score', 'FLOAT', 'Điểm số đạt được sau khi làm xong.'),
        ('submitted_at', 'TIMESTAMPTZ', 'Thời điểm hoàn thành.'),
    ]
    add_styled_table(doc, t_headers, at_fields, col_widths=[3.5, 5.5, 6.5])
    p = doc.add_paragraph()
    run = p.add_run('Ràng buộc: ')
    run.bold = True
    p.add_run('UNIQUE(assignment_id, student_id).')

    # Bảng 13: assignment_questions
    add_table_heading(doc, 13, 'assignment_questions', 'Bảng phụ — Junction')
    p = doc.add_paragraph()
    run = p.add_run('Mục đích nghiệp vụ: ')
    run.bold = True
    p.add_run('Tập hợp các câu hỏi do giáo viên chủ động chỉ định (hoặc được Trợ lý AI tự động sinh ra) cho đợt kiểm tra.')

    aq_fields = [
        ('id', 'UUID, PK', 'Mã liên kết.'),
        ('assignment_id', 'UUID, FK -> learning_assignments.id, Not Null', 'Thuộc đợt bài nào.'),
        ('question_id', 'UUID, FK -> questions.id, Not Null', 'Câu hỏi được chọn.'),
        ('order_index', 'INTEGER, Default 0', 'Thứ tự hiển thị trong đề.'),
    ]
    add_styled_table(doc, t_headers, aq_fields, col_widths=[3.5, 5.5, 6.5])

    doc.add_page_break()

    # ── PHÂN VÙNG 4 ──
    doc.add_heading('3.4. Phân vùng 4: Kiểm tra Thích ứng (CAT), Tương tác & Điểm Hiểu bài (Mastery Tracing)', level=2)

    # Bảng 14: cat_sessions
    add_table_heading(doc, 14, 'cat_sessions', 'Bảng chính')
    p = doc.add_paragraph()
    run = p.add_run('Mục đích nghiệp vụ: ')
    run.bold = True
    p.add_run('Quản lý một phiên làm bài kiểm tra thích ứng của học sinh cho một sự kiện lịch sử; tự động dừng sau 5–7 câu khi năng lực hội tụ.')

    cat_fields = [
        ('id', 'UUID, PK', 'Mã phiên làm bài kiểm tra.'),
        ('student_id', 'UUID, FK -> users.id, Not Null', 'Học sinh làm bài.'),
        ('topic_id', 'UUID, FK -> historical_topics.id, Not Null', 'Chủ đề sự kiện kiểm tra.'),
        ('assignment_id', 'UUID, FK -> learning_assignments.id', 'Thuộc đợt giao bài cụ thể nào (hoặc NULL nếu học sinh tự luyện tập).'),
        ('start_time', 'TIMESTAMPTZ, Default NOW()', 'Thời điểm bắt đầu làm bài.'),
        ('end_time', 'TIMESTAMPTZ', 'Thời điểm hoàn thành nộp bài.'),
        ('initial_theta', 'FLOAT, Default 0.0', 'Ước lượng năng lực ban đầu θ₀.'),
        ('final_theta', 'FLOAT', 'Năng lực cuối cùng ước lượng được θ ∈ [-3.0, 3.0].'),
        ('standard_error', 'FLOAT', 'Sai số chuẩn SE(θ) đo độ tin cậy của thuật toán.'),
        ('total_questions_answered', 'INTEGER, Default 0', 'Tổng số câu đã làm trước khi dừng thích ứng.'),
        ('status', "VARCHAR(20), Default 'IN_PROGRESS'", "Trạng thái: 'IN_PROGRESS', 'COMPLETED', 'ABANDONED'."),
    ]
    add_styled_table(doc, t_headers, cat_fields, col_widths=[3.5, 5.5, 6.5])

    # Bảng 15: user_interactions
    add_table_heading(doc, 15, 'user_interactions', 'Bảng phụ — Detail Log')
    p = doc.add_paragraph()
    run = p.add_run('Mục đích nghiệp vụ: ')
    run.bold = True
    p.add_run('Bảng "hộp đen" ghi nhận từng câu trả lời đúng/sai và số giây suy nghĩ của học sinh; đóng vai trò là dữ liệu đầu vào cốt lõi để huấn luyện mô hình học sâu Deep Knowledge Tracing (GKT/SAKT).')

    ui_fields = [
        ('id', 'BIGSERIAL, PK', 'Mã dòng tương tác.'),
        ('session_id', 'UUID, FK -> cat_sessions.id, Not Null', 'Thuộc phiên kiểm tra nào.'),
        ('student_id', 'UUID, FK -> users.id, Not Null', 'Mã học sinh.'),
        ('question_id', 'UUID, FK -> questions.id, Not Null', 'Câu hỏi đã tương tác.'),
        ('selected_option_id', 'UUID, FK -> question_options.id', 'Phương án học sinh đã bấm chọn.'),
        ('is_correct', 'BOOLEAN, Not Null', "Kết quả trả lời đúng ('TRUE') hay sai ('FALSE')."),
        ('response_time_seconds', 'INTEGER, Not Null', 'Số giây học sinh dừng lại suy nghĩ trước khi nộp đáp án.'),
        ('current_theta_estimate', 'FLOAT', 'Năng lực ước lượng tạm thời tại thời điểm câu đó kết thúc.'),
        ('step_number', 'INTEGER, Not Null', 'Câu số mấy trong chuỗi bài thi thích ứng (1, 2, 3...).'),
        ('created_at', 'TIMESTAMPTZ, Default NOW()', 'Thời điểm ghi nhận.'),
    ]
    add_styled_table(doc, t_headers, ui_fields, col_widths=[3.5, 5.5, 6.5])
    p = doc.add_paragraph()
    run = p.add_run('Chỉ mục: ')
    run.bold = True
    p.add_run('idx_interactions_student_topic, idx_interactions_session.')

    # Bảng 16: student_topic_mastery
    add_table_heading(doc, 16, 'student_topic_mastery', 'Bảng chính')
    p = doc.add_paragraph()
    run = p.add_run('Mục đích nghiệp vụ: ')
    run.bold = True
    p.add_run('Lưu trữ chỉ số đo lường mức độ thông thạo kiến thức thực tế của từng học sinh đối với từng bài học; trực tiếp quyết định màu sắc đổi màu của các nút trên Cây Tri Thức.')

    stm_fields = [
        ('id', 'UUID, PK', 'Mã bản ghi thông thạo.'),
        ('student_id', 'UUID, FK -> users.id, Not Null', 'Mã học sinh.'),
        ('topic_id', 'UUID, FK -> historical_topics.id, Not Null', 'Mã sự kiện lịch sử.'),
        ('mastery_score', 'FLOAT, Not Null, Default 0.0', 'Điểm phần trăm hiểu bài từ 0.0 (0%) đến 1.0 (100%).'),
        ('mastery_level', "VARCHAR(15), Not Null, Default 'LOCKED'", "Mã màu sắc tương ứng: 'GREEN' (≥0.80 — Đã nắm vững), 'YELLOW' (0.60≤Score<0.80 — Cần ôn lại), 'RED' (<0.60 — Hổng kiến thức), 'LOCKED' (Ổ khóa — Chưa đạt điều kiện bài trước)."),
        ('confidence_score', 'FLOAT, Default 0.5', 'Độ tin cậy của thuật toán học sâu.'),
        ('last_assessed_at', 'TIMESTAMPTZ, Default NOW()', 'Lần đánh giá điểm số gần nhất.'),
    ]
    add_styled_table(doc, t_headers, stm_fields, col_widths=[3.5, 5.5, 6.5])
    p = doc.add_paragraph()
    run = p.add_run('Ràng buộc: ')
    run.bold = True
    p.add_run('UNIQUE(student_id, topic_id). ')
    run = p.add_run('Chỉ mục: ')
    run.bold = True
    p.add_run('idx_mastery_level.')

    # Bảng 17: remedial_packages
    add_table_heading(doc, 17, 'remedial_packages', 'Bảng phụ')
    p = doc.add_paragraph()
    run = p.add_run('Mục đích nghiệp vụ: ')
    run.bold = True
    p.add_run('Lưu trữ các gói "Đơn thuốc ôn tập siêu tốc 3 phút" được hệ thống tự động kê đơn ngay khi học sinh bị điểm đỏ.')

    rp_fields = [
        ('id', 'UUID, PK', 'Mã đơn ôn tập.'),
        ('student_id', 'UUID, FK -> users.id, Not Null', 'Học sinh cần chữa trị lỗ hổng.'),
        ('topic_id', 'UUID, FK -> historical_topics.id, Not Null', 'Bài học đang bị điểm đỏ.'),
        ('trigger_reason', 'TEXT', 'Nguyên nhân hổng kiến thức do AI chẩn đoán (ví dụ: Hay nhầm lẫn giữa viện trợ Mỹ và kế hoạch Nava).'),
        ('summary_notes', 'TEXT, Not Null', 'Bản tóm tắt cô đọng 5 gạch đầu dòng nhấn mạnh điểm sai.'),
        ('mini_quiz_question_ids', 'JSONB, Not Null', 'Mảng danh sách 3 câu hỏi trắc nghiệm trọng tâm cần làm lại.'),
        ('status', "VARCHAR(20), Default 'PENDING'", "Tình trạng: 'PENDING' (Đang đợi học sinh bấm vào ôn), 'COMPLETED' (Đã khắc phục thành công và đổi màu Xanh)."),
        ('created_at', 'TIMESTAMPTZ, Default NOW()', 'Thời điểm kê đơn.'),
        ('completed_at', 'TIMESTAMPTZ', 'Thời điểm học sinh hoàn thành bài ôn.'),
    ]
    add_styled_table(doc, t_headers, rp_fields, col_widths=[3.5, 5.5, 6.5])

    doc.add_page_break()

    # ── PHÂN VÙNG 5 ──
    doc.add_heading('3.5. Phân vùng 5: Tư liệu Ảnh Lịch sử & Tìm kiếm Vector (Multimodal Visual RAG)', level=2)

    # Bảng 18: historical_artifacts
    add_table_heading(doc, 18, 'historical_artifacts', 'Bảng chính')
    p = doc.add_paragraph()
    run = p.add_run('Mục đích nghiệp vụ: ')
    run.bold = True
    p.add_run('Kho lưu trữ tư liệu hình ảnh lịch sử (hiện vật bảo tàng, ảnh chụp tư liệu chiến trường, chân dung tướng lĩnh) phục vụ tính năng mở Camera quét ảnh.')

    ha_fields = [
        ('id', 'UUID, PK', 'Mã tư liệu hiện vật.'),
        ('title', 'VARCHAR(200), Not Null', 'Tên bức ảnh tư liệu (ví dụ: Xe tăng 390 húc đổ cổng Dinh Độc Lập).'),
        ('image_url', 'VARCHAR(255), Not Null', 'Đường dẫn file ảnh phân giải cao.'),
        ('thumbnail_url', 'VARCHAR(255)', 'Ảnh thu nhỏ phục vụ tải nhanh trên web/mobile.'),
        ('historical_context', 'TEXT, Not Null', 'Ý nghĩa lịch sử và câu chuyện hào hùng đằng sau bức ảnh.'),
        ('event_year', 'INTEGER', 'Năm diễn ra sự kiện trong ảnh (ví dụ: 1975).'),
        ('location', 'VARCHAR(150)', 'Địa danh diễn ra.'),
        ('audio_narrative_url', 'VARCHAR(255)', 'File âm thanh giọng đọc thuyết minh hào hùng phát khi quét trúng ảnh.'),
        ('linked_topic_id', 'UUID, FK -> historical_topics.id', 'Nút bài học tương ứng trên Cây Tri Thức (để bấm nút mở ngay bài học).'),
        ('verified_by_teacher_id', 'UUID, FK -> users.id', 'Giáo viên thẩm định độ chính xác tư liệu.'),
        ('created_at', 'TIMESTAMPTZ, Default NOW()', 'Thời điểm tạo.'),
    ]
    add_styled_table(doc, t_headers, ha_fields, col_widths=[3.5, 5.5, 6.5])
    p = doc.add_paragraph()
    run = p.add_run('Chỉ mục: ')
    run.bold = True
    p.add_run('idx_artifacts_topic.')

    # Bảng 19: artifact_embeddings
    add_table_heading(doc, 19, 'artifact_embeddings', 'Bảng phụ — Vector Store')
    p = doc.add_paragraph()
    run = p.add_run('Mục đích nghiệp vụ: ')
    run.bold = True
    p.add_run('Lưu trữ vector đặc trưng đa phương thức (Multimodal Embeddings) được tính toán bởi mô hình CLIP hoặc Qwen2-VL, cho phép tìm kiếm độ tương đồng ảnh siêu tốc từ camera trong vòng dưới 1 giây.')

    ae_fields = [
        ('id', 'UUID, PK', 'Mã vector đặc trưng.'),
        ('artifact_id', 'UUID, FK -> historical_artifacts.id, Not Null, Unique', 'Thuộc bức ảnh tư liệu nào.'),
        ('embedding', 'VECTOR(768), Not Null', 'Vector nhúng không gian 768 chiều (sử dụng tiện ích mở rộng pgvector).'),
        ('model_name', "VARCHAR(100), Default 'clip-vit-base-patch32'", 'Tên mô hình thị giác máy tính đã trích xuất đặc trưng.'),
        ('bounding_box_tags', 'JSONB', 'Tọa độ các đối tượng nổi bật trong ảnh (vũ khí, con người, phương tiện).'),
        ('created_at', 'TIMESTAMPTZ, Default NOW()', 'Thời điểm tạo.'),
    ]
    add_styled_table(doc, t_headers, ae_fields, col_widths=[3.5, 5.5, 6.5])
    p = doc.add_paragraph()
    run = p.add_run('Chỉ mục: ')
    run.bold = True
    p.add_run('idx_artifact_embeddings_hnsw (Chỉ mục vector HNSW cosine distance phục vụ tìm kiếm Top-K cực nhanh).')

    doc.add_page_break()

    # ── PHÂN VÙNG 6 ──
    doc.add_heading('3.6. Phân vùng 6: Trợ lý Chatbot Đa năng, Nhập vai Nhân vật & Sổ tay Học tập', level=2)

    # Bảng 20: historical_characters
    add_table_heading(doc, 20, 'historical_characters', 'Bảng chính')
    p = doc.add_paragraph()
    run = p.add_run('Mục đích nghiệp vụ: ')
    run.bold = True
    p.add_run('Hồ sơ nhân vật lịch sử tiêu biểu để mô hình ngôn ngữ lớn (LLM) hóa thân đối thoại chân thực với học sinh.')

    hc_fields = [
        ('id', 'UUID, PK', 'Mã nhân vật.'),
        ('name', 'VARCHAR(100), Not Null', 'Tên nhân vật (ví dụ: Đại tướng Võ Nguyên Giáp).'),
        ('title', 'VARCHAR(150), Not Null', 'Danh xưng / Chức vụ (ví dụ: Tổng tư lệnh Quân đội Nhân dân Việt Nam).'),
        ('era', 'VARCHAR(100), Not Null', 'Thời đại hoạt động.'),
        ('avatar_url', 'VARCHAR(255)', 'Ảnh chân dung trang nghiêm.'),
        ('voice_id', 'VARCHAR(50)', 'Mã giọng đọc Text-to-Speech mô phỏng phong thái (trầm ấm, hào sảng, uy nghiêm).'),
        ('system_prompt', 'TEXT, Not Null', 'Chỉ dẫn hệ thống quy định phong thái xưng hô và chuẩn mực giao tiếp.'),
        ('knowledge_context_markdown', 'TEXT, Not Null', 'Bối cảnh cuộc đời, các quyết định chiến lược chuẩn mực được phép trả lời.'),
        ('is_active', 'BOOLEAN, Default TRUE', 'Bật/Tắt nhân vật trên giao diện.'),
    ]
    add_styled_table(doc, t_headers, hc_fields, col_widths=[3.5, 5.5, 6.5])

    # Bảng 21: chat_conversations
    add_table_heading(doc, 21, 'chat_conversations', 'Bảng chính')
    p = doc.add_paragraph()
    run = p.add_run('Mục đích nghiệp vụ: ')
    run.bold = True
    p.add_run('Quản lý từng phiên hội thoại giữa học sinh (hoặc giáo viên) với Trợ lý Chatbot AI.')

    cc_fields = [
        ('id', 'UUID, PK', 'Mã cuộc trò chuyện.'),
        ('user_id', 'UUID, FK -> users.id, Not Null', 'Người tham gia trò chuyện.'),
        ('character_id', 'UUID, FK -> historical_characters.id', 'Nhân vật đang nhập vai (hoặc NULL nếu là Gia sư chung).'),
        ('conversation_type', 'VARCHAR(30), Not Null', "Phân loại: 'ROLEPLAY' (Phỏng vấn nhân vật), 'TUTOR_QA' (Hỏi bài gia sư), 'TEACHER_ASSISTANT' (Thầy cô yêu cầu soạn đề/lập lộ trình)."),
        ('classroom_id', 'UUID, FK -> classrooms.id', 'Ngữ cảnh lớp học tương ứng.'),
        ('title', 'VARCHAR(200)', 'Tiêu đề cuộc hội thoại tự động tóm tắt.'),
        ('is_voice_enabled', 'BOOLEAN, Default FALSE', 'Phiên trò chuyện có sử dụng Micro giọng nói hay không.'),
        ('created_at', 'TIMESTAMPTZ, Default NOW()', 'Thời điểm tạo.'),
    ]
    add_styled_table(doc, t_headers, cc_fields, col_widths=[3.5, 5.5, 6.5])

    # Bảng 22: chat_messages
    add_table_heading(doc, 22, 'chat_messages', 'Bảng phụ')
    p = doc.add_paragraph()
    run = p.add_run('Mục đích nghiệp vụ: ')
    run.bold = True
    p.add_run('Lưu trữ chi tiết từng lượt tin nhắn (văn bản và audio giọng nói), số lượng token tiêu thụ và kiểm tra an toàn dữ liệu lịch sử.')

    cm_fields = [
        ('id', 'BIGSERIAL, PK', 'Mã tin nhắn.'),
        ('conversation_id', 'UUID, FK -> chat_conversations.id, Not Null', 'Thuộc cuộc trò chuyện nào.'),
        ('sender_type', 'VARCHAR(20), Not Null', "Bên gửi: 'USER' (Người dùng), 'ASSISTANT' (Trí tuệ nhân tạo)."),
        ('content_text', 'TEXT, Not Null', 'Nội dung tin nhắn văn bản.'),
        ('audio_url', 'VARCHAR(255)', 'File ghi âm lời nói (từ Micro của học sinh hoặc giọng đọc sinh ra bởi AI).'),
        ('tokens_used', 'INTEGER, Default 0', 'Số lượng token tiêu tốn của lượt đối thoại.'),
        ('latency_ms', 'INTEGER', 'Thời gian máy chủ phản hồi (tính bằng mili-giây).'),
        ('guardrail_status', "VARCHAR(20), Default 'PASSED'", "Kết quả đối chiếu với dữ liệu chuẩn: 'PASSED', 'FLAGGED', 'FILTERED'."),
        ('created_at', 'TIMESTAMPTZ, Default NOW()', 'Thời điểm gửi.'),
    ]
    add_styled_table(doc, t_headers, cm_fields, col_widths=[3.5, 5.5, 6.5])
    p = doc.add_paragraph()
    run = p.add_run('Chỉ mục: ')
    run.bold = True
    p.add_run('idx_chat_messages_conv_id.')

    # Bảng 23: student_study_notes
    add_table_heading(doc, 23, 'student_study_notes', 'Bảng phụ')
    p = doc.add_paragraph()
    run = p.add_run('Mục đích nghiệp vụ: ')
    run.bold = True
    p.add_run('Sổ tay học tập cá nhân nơi học sinh bấm nút "Lưu vào Sổ tay" để ghi chép lại các đoạn hỏi đáp ý nghĩa với nhân vật lịch sử phục vụ ôn thi.')

    ssn_fields = [
        ('id', 'UUID, PK', 'Mã dòng ghi chép.'),
        ('student_id', 'UUID, FK -> users.id, Not Null', 'Học sinh sở hữu sổ tay.'),
        ('topic_id', 'UUID, FK -> historical_topics.id', 'Gắn với bài học tương ứng.'),
        ('title', 'VARCHAR(200), Not Null', 'Tiêu đề ghi chú.'),
        ('note_content', 'TEXT, Not Null', 'Nội dung kiến thức đúc kết được.'),
        ('source_message_id', 'BIGINT, FK -> chat_messages.id', 'Trích dẫn từ tin nhắn đối thoại nào (nếu có).'),
        ('created_at', 'TIMESTAMPTZ, Default NOW()', 'Thời điểm tạo.'),
    ]
    add_styled_table(doc, t_headers, ssn_fields, col_widths=[3.5, 5.5, 6.5])

    doc.add_page_break()

    # ── PHÂN VÙNG 7 ──
    doc.add_heading('3.7. Phân vùng 7: Hàng rào An toàn Dữ liệu (Guardrails) & Quản trị Hệ thống', level=2)

    # Bảng 24: guardrail_rules
    add_table_heading(doc, 24, 'guardrail_rules', 'Bảng chính')
    p = doc.add_paragraph()
    run = p.add_run('Mục đích nghiệp vụ: ')
    run.bold = True
    p.add_run('Bộ quy tắc an toàn dữ liệu lịch sử chuẩn mực, ngăn chặn triệt để hiện tượng mô hình AI bịa đặt các mốc năm, tên tướng lĩnh hoặc hư cấu sai lệch tính chất cuộc chiến tranh vệ quốc.')

    gr_fields = [
        ('id', 'UUID, PK', 'Mã quy tắc an toàn.'),
        ('rule_name', 'VARCHAR(150), Not Null', 'Tên quy tắc (ví dụ: Quy tắc chống bịa đặt mốc thời gian Chiến dịch Điện Biên Phủ).'),
        ('category', 'VARCHAR(50), Not Null', "Phân nhóm: 'HISTORICAL_FACT', 'TONE_RESPECT', 'CURRICULUM_COMPLIANCE'."),
        ('canonical_source', 'TEXT, Not Null', 'Trích dẫn sự thật lịch sử chuẩn mực từ Sách giáo khoa Lịch sử của Bộ GD&ĐT.'),
        ('regex_pattern', 'VARCHAR(255)', 'Mẫu biểu thức kiểm tra chuỗi truy vấn nhạy cảm.'),
        ('action_on_violation', "VARCHAR(30), Default 'BLOCK_AND_FALLBACK'", "Hành vi khi vi phạm: 'BLOCK_AND_FALLBACK' (Từ chối trả lời và trích dẫn chuẩn SGK), 'LOG_WARNING' (Cảnh báo ghi log)."),
        ('is_active', 'BOOLEAN, Default TRUE', 'Trạng thái kích hoạt.'),
        ('created_at', 'TIMESTAMPTZ, Default NOW()', 'Thời điểm tạo.'),
    ]
    add_styled_table(doc, t_headers, gr_fields, col_widths=[3.5, 5.5, 6.5])

    # Bảng 25: ai_model_configs
    add_table_heading(doc, 25, 'ai_model_configs', 'Bảng chính')
    p = doc.add_paragraph()
    run = p.add_run('Mục đích nghiệp vụ: ')
    run.bold = True
    p.add_run('Quản trị kỹ thuật các cổng kết nối dịch vụ trí tuệ nhân tạo (Model Providers, API Keys, tham số Temperature).')

    amc_fields = [
        ('id', 'UUID, PK', 'Mã cấu hình.'),
        ('provider_name', 'VARCHAR(50), Not Null', "Đơn vị cung cấp: 'OPENAI', 'GOOGLE_VERTEX', 'OLLAMA_LOCAL', 'HUGGINGFACE'."),
        ('model_type', 'VARCHAR(30), Not Null', "Loại mô hình: 'LLM_CHAT', 'VISION_MULTIMODAL', 'SPEECH_TO_TEXT', 'TEXT_TO_SPEECH'."),
        ('model_identifier', 'VARCHAR(100), Not Null', 'Tên mô hình chính xác (ví dụ: qwen2-vl-7b-instruct, gpt-4o-mini, whisper-large-v3).'),
        ('api_key_encrypted', 'VARCHAR(255)', 'Khóa bảo mật API mã hóa an toàn.'),
        ('temperature', 'FLOAT, Default 0.2', 'Nhiệt độ sáng tạo (đặt thấp 0.2–0.3 để đảm bảo bám sát sự thật khách quan).'),
        ('max_tokens', 'INTEGER, Default 1000', 'Số từ tối đa cho mỗi phản hồi.'),
        ('is_default', 'BOOLEAN, Default FALSE', 'Mô hình mặc định hoạt động.'),
        ('updated_at', 'TIMESTAMPTZ, Default NOW()', 'Thời điểm cập nhật cấu hình.'),
    ]
    add_styled_table(doc, t_headers, amc_fields, col_widths=[3.5, 5.5, 6.5])

    # Bảng 26: system_audit_logs
    add_table_heading(doc, 26, 'system_audit_logs', 'Bảng phụ')
    p = doc.add_paragraph()
    run = p.add_run('Mục đích nghiệp vụ: ')
    run.bold = True
    p.add_run('Giám sát toàn diện vận hành kỹ thuật, ghi chép nhật ký thao tác và đo lường thời gian đáp ứng (Latency) của từng API.')

    sal_fields = [
        ('id', 'BIGSERIAL, PK', 'Mã nhật ký.'),
        ('user_id', 'UUID, FK -> users.id', 'Người dùng thực hiện thao tác (nếu đã đăng nhập).'),
        ('action', 'VARCHAR(100), Not Null', "Tên hành động (ví dụ: 'SUBMIT_CAT_ANSWER', 'SCAN_CAMERA_IMAGE', 'TEACHER_1CLICK_ASSIGN')."),
        ('endpoint', 'VARCHAR(200), Not Null', 'Đường dẫn API tiếp nhận xử lý.'),
        ('ip_address', 'VARCHAR(50)', 'Địa chỉ IP máy trạm.'),
        ('response_time_ms', 'INTEGER, Not Null', 'Thời gian máy chủ hoàn tất xử lý (mili-giây).'),
        ('status_code', 'INTEGER, Not Null', 'Mã trạng thái HTTP (200, 201, 400, 500...).'),
        ('error_message', 'TEXT', 'Thông báo lỗi chi tiết (nếu có sự cố).'),
        ('created_at', 'TIMESTAMPTZ, Default NOW()', 'Thời điểm ghi nhận.'),
    ]
    add_styled_table(doc, t_headers, sal_fields, col_widths=[3.5, 5.5, 6.5])
    p = doc.add_paragraph()
    run = p.add_run('Chỉ mục: ')
    run.bold = True
    p.add_run('idx_audit_logs_action, idx_audit_logs_created_at.')

    doc.add_page_break()

    # ================================================================
    # CHƯƠNG 4: QUY TẮC NGHIỆP VỤ CỐT LÕI
    # ================================================================
    doc.add_heading('CHƯƠNG 4: CÁC QUY TẮC RÀNG BUỘC NGHIỆP VỤ CỐT LÕI (CORE BUSINESS RULES)', level=1)

    # 4.1. DAG Validation
    doc.add_heading('4.1. Quy tắc Kiểm tra Đồ thị Chu trình (DAG Validation Rule)', level=2)
    p = doc.add_paragraph()
    run = p.add_run('Bài toán nghiệp vụ: ')
    run.bold = True
    p.add_run('Trong môn Lịch sử, một sự kiện diễn ra sau không bao giờ có thể là nguyên nhân dẫn đến một sự kiện đã diễn ra trước đó trong quá khứ.')

    p = doc.add_paragraph()
    run = p.add_run('Ràng buộc hệ thống:')
    run.bold = True

    dag_rules = [
        'Không cho phép nối một nút tới chính nó: source_topic_id <> target_topic_id.',
        'Mỗi khi giáo viên tạo hoặc sửa một cung nối trong bảng topic_relations, hệ thống tự động chạy thuật toán duyệt đồ thị theo chiều sâu (Depth-First Search — DFS): Nếu phát hiện đường đi từ V_target quay ngược lại V_source đã tồn tại → Hệ thống từ chối lưu và báo lỗi đỏ cho giáo viên.',
        'Chỉ những đồ thị thuần túy không chu trình (Directed Acyclic Graph — DAG) mới được chấp nhận xuất bản cho học sinh.',
    ]
    for i, rule in enumerate(dag_rules, 1):
        p = doc.add_paragraph(style='List Number')
        p.text = rule
        for run in p.runs:
            run.font.size = Pt(13)

    # 4.2. IRT & CAT Stopping Rule
    doc.add_heading('4.2. Quy tắc Tính Năng lực IRT & Điều kiện Dừng Thích ứng (CAT Stopping Rule)', level=2)

    p = doc.add_paragraph()
    run = p.add_run('Ước lượng năng lực: ')
    run.bold = True
    p.add_run('Sau mỗi câu trả lời u_k ∈ {0, 1}, năng lực của học sinh θ_k được tính toán lại theo phương pháp hợp lý cực đại (Maximum Likelihood Estimation — MLE) hoặc xấp xỉ Bayes.')

    p = doc.add_paragraph()
    run = p.add_run('Công thức xác suất trả lời đúng (Mô hình IRT 3 tham số):')
    run.bold = True

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run('P(u_k = 1 | θ) = c + (1 − c) × 1 / (1 + e^(−a(θ − b)))')
    run.font.name = 'Consolas'
    run.font.size = Pt(12)
    run.italic = True

    p = doc.add_paragraph()
    p.add_run('Trong đó:')
    irt_params = [
        'a: Tham số độ phân biệt (Discrimination) — khả năng phân loại học sinh giỏi/yếu.',
        'b: Tham số độ khó (Difficulty) — mức năng lực cần để có 50% cơ hội trả lời đúng.',
        'c: Tham số đoán mò (Guessing) — xác suất trả lời đúng khi hoàn toàn không biết (thường 0.25 cho 4 đáp án).',
        'θ: Năng lực tiềm ẩn (Latent Ability) của học sinh ∈ [-3.0, 3.0].',
    ]
    for param in irt_params:
        p = doc.add_paragraph(style='List Bullet')
        p.text = param

    p = doc.add_paragraph()
    run = p.add_run('Chọn câu tiếp theo: ')
    run.bold = True
    p.add_run('Hệ thống truy vấn trong bảng questions chọn ra câu hỏi có lượng thông tin Fisher lớn nhất tại vị trí năng lực hiện tại:')

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run('I(θ) = a² × (1 − P(θ)) × [P(θ) − c]² / (P(θ) × (1 − c)²)')
    run.font.name = 'Consolas'
    run.font.size = Pt(12)
    run.italic = True

    p = doc.add_paragraph()
    run = p.add_run('Điều kiện dừng thông minh: ')
    run.bold = True
    p.add_run('Bài thi sẽ tự động dừng lại khi thỏa mãn 1 trong 2 điều kiện:')

    stop_rules = [
        'Sai số chuẩn năng lực SE(θ) = 1 / √(∑ I_k(θ)) < 0.32 (tương đương độ tin cậy > 90%).',
        'Đã làm tối thiểu 5 câu và tối đa không vượt quá 10 câu.',
    ]
    for i, rule in enumerate(stop_rules, 1):
        p = doc.add_paragraph(style='List Number')
        p.text = rule

    # 4.3. Color Transition
    doc.add_heading('4.3. Quy tắc Đổi Màu Nút Tri Thức & Kích Hoạt Đơn Thuốc 3 Phút', level=2)

    p = doc.add_paragraph()
    p.add_run('Điểm năng lực θ ∈ [-3.0, 3.0] của học sinh sau khi làm bài kiểm tra sẽ được chuẩn hóa về thang điểm phần trăm Mastery Score ∈ [0.0, 1.0]:')

    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    run = p.add_run('Mastery Score = 1 / (1 + e^(−θ))')
    run.font.name = 'Consolas'
    run.font.size = Pt(12)
    run.italic = True

    p = doc.add_paragraph()
    p.add_run('Hệ thống cập nhật bảng student_topic_mastery và tự động kích hoạt các hành động tương ứng:')

    color_rules = [
        ('🟢 Màu Xanh (Score ≥ 0.80):', 'Cập nhật trạng thái hoàn thành vững chắc; kiểm tra các bài học đích kết nối với bài này trên bảng topic_relations, nếu thỏa mãn điều kiện tiên quyết thì tự động mở khóa các bài tiếp theo từ màu Xám sang màu Vàng/Trắng.'),
        ('🟡 Màu Vàng (0.60 ≤ Score < 0.80):', 'Đạt yêu cầu cơ bản nhưng hiển thị lời nhắc gợi ý ôn tập củng cố.'),
        ('🔴 Màu Đỏ (Score < 0.60):', 'Khóa tạm thời các bài học tiếp theo sau nó; hệ thống tự động sinh ngay 1 bản ghi vào bảng remedial_packages (Đơn thuốc ôn tập 3 phút) và phát tín hiệu rung nhấp nháy trên nút bản đồ mời học sinh làm bài ôn ngay.'),
    ]
    for title, desc in color_rules:
        p = doc.add_paragraph(style='List Number')
        run = p.add_run(title + ' ')
        run.bold = True
        run.font.size = Pt(13)
        run_d = p.add_run(desc)
        run_d.font.size = Pt(13)

    # 4.4. Guardrails
    doc.add_heading('4.4. Quy tắc Hàng rào An toàn Dữ liệu (Guardrails Hallucination Filter)', level=2)

    p = doc.add_paragraph()
    p.add_run('Mọi câu hỏi do học sinh gửi tới Chatbot nhập vai tại bảng chat_messages bắt buộc phải đi qua lớp kiểm duyệt:')

    guardrail_steps = [
        'Nếu câu hỏi yêu cầu phân tích các sự kiện lịch sử không có trong dữ liệu nguồn chuẩn của bảng guardrail_rules (ví dụ: bịa đặt tình tiết không có thật), mô hình AI bị chặn lại và trả về câu trả lời mặc định: "Sự kiện này không có căn cứ trong tài liệu Lịch sử chính thống của Việt Nam. Thầy/Bác chỉ có thể chia sẻ những chiến công hào hùng đã được lịch sử ghi nhận."',
        'Tham số temperature của bảng ai_model_configs luôn được khóa cứng ở mức thấp (0.2) để AI tập trung vào sự thật khách quan.',
    ]
    for i, step in enumerate(guardrail_steps, 1):
        p = doc.add_paragraph(style='List Number')
        p.text = step

    doc.add_page_break()

    # ================================================================
    # CHƯƠNG 5: SQL DDL
    # ================================================================
    doc.add_heading('CHƯƠNG 5: MÃ NGUỒN SQL DDL KHỞI TẠO CSDL (POSTGRESQL + PGVECTOR)', level=1)

    p = doc.add_paragraph(
        'Toàn bộ kịch bản lệnh SQL DDL chuẩn mực dưới đây sẵn sàng được nạp trực tiếp '
        'vào PostgreSQL 16 hoặc sử dụng trong công cụ Alembic Migrations:'
    )

    # Read the SQL from the markdown file
    md_path = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'docs', 'TUAN_2_THIET_KE_CSDL_VA_KNOWLEDGE_GRAPH.md')
    sql_content = ""
    try:
        with open(md_path, 'r', encoding='utf-8') as f:
            content = f.read()
        # Extract SQL block
        sql_start = content.find('```sql')
        sql_end = content.find('```', sql_start + 6)
        if sql_start != -1 and sql_end != -1:
            sql_content = content[sql_start + 6:sql_end].strip()
    except Exception:
        sql_content = "-- [Lỗi: Không đọc được file Markdown nguồn]"

    # Split SQL into logical sections for readability
    sql_sections = sql_content.split('-- ============================================================================')
    
    for section in sql_sections:
        section = section.strip()
        if not section:
            continue
        add_code_block(doc, section)

    doc.add_page_break()

    # ================================================================
    # CHƯƠNG 6: KẾT LUẬN
    # ================================================================
    doc.add_heading('CHƯƠNG 6: KẾT LUẬN & ĐỊNH HƯỚNG BƯỚC TIẾP THEO', level=1)

    p = doc.add_paragraph(
        'Tài liệu Thiết kế Cơ sở Dữ liệu và Kiến trúc Knowledge Graph Tuần 2 đã hoàn thành toàn diện:'
    )

    conclusions = [
        ('Rõ ràng cấu trúc 26 bảng:', 'Gồm 13 Bảng chính và 13 Bảng phụ phân chia theo 7 phân vùng nghiệp vụ trực quan, phục vụ chặt chẽ 3 nhóm tác nhân con người (Học sinh, Giáo viên, Quản trị viên) và các chức năng đã quy định tại SRS Tuần 1.'),
        ('Chuẩn hóa công nghệ hiện đại:', 'Tích hợp cả CSDL quan hệ chuẩn 3NF (PostgreSQL), mô hình đồ thị có hướng không chu trình (DAG cho Cây sự kiện) và chỉ mục vector đa phương thức (pgvector với thuật toán HNSW cho tính năng quét camera).'),
        ('Mã nguồn DDL thực thi sẵn:', 'Có đầy đủ khóa chính, khóa ngoại, ràng buộc CHECK, chỉ mục và chú thích rõ ràng.'),
    ]
    for i, (title, desc) in enumerate(conclusions, 1):
        p = doc.add_paragraph(style='List Number')
        run = p.add_run(title + ' ')
        run.bold = True
        run_d = p.add_run(desc)

    doc.add_paragraph()
    p = doc.add_paragraph()
    run = p.add_run('Tài liệu này là nền tảng kỹ thuật vững chắc để bước sang ')
    run_next = p.add_run('Tuần 3: Thiết lập Monorepo, Cấu hình Docker Infrastructure và Nạp Dữ liệu Mẫu (Seed Data).')
    run_next.bold = True
    run_next.italic = True

    return doc


# ====================================================================
# MAIN
# ====================================================================

if __name__ == '__main__':
    output_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'docs')
    os.makedirs(output_dir, exist_ok=True)
    output_path = os.path.join(output_dir, 'TUAN_2_THIET_KE_CSDL_FULL_DETAIL.docx')

    print("Đang tạo file Word chi tiết đầy đủ...")
    document = create_document()
    document.save(output_path)
    print(f"SUCCESS: Đã xuất file Word chi tiết tại:\n  {output_path}")
    print(f"  Tổng: 26 bảng (13 Chính + 13 Phụ) | 7 phân vùng nghiệp vụ | Full SQL DDL")
