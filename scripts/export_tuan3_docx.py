#!/usr/bin/env python3
# -*- coding: utf-8 -*-
"""
SCRIPT XUẤT FILE WORD CHI TIẾT ĐẦY ĐỦ CHO TÀI LIỆU TUẦN 3
=============================================================
Đề tài: Hệ thống học tập thích ứng môn Lịch sử Việt Nam (PTIT)
Tuần 3: Thiết lập Monorepo, Hạ tầng phân tán Docker & Số hóa dữ liệu Lịch sử
"""

import os
import sys
from docx import Document
from docx.shared import Pt, Inches, Cm, RGBColor
from docx.enum.text import WD_ALIGN_PARAGRAPH
from docx.enum.table import WD_TABLE_ALIGNMENT
from docx.oxml.ns import qn, nsdecls
from docx.oxml import parse_xml

if hasattr(sys.stdout, 'reconfigure'):
    sys.stdout.reconfigure(encoding='utf-8')

def set_cell_shading(cell, color_hex):
    shading = parse_xml(f'<w:shd {nsdecls("w")} w:fill="{color_hex}"/>')
    cell._tc.get_or_add_tcPr().append(shading)

def add_styled_table(doc, headers, rows, col_widths=None):
    table = doc.add_table(rows=1 + len(rows), cols=len(headers))
    table.style = 'Table Grid'
    table.alignment = WD_TABLE_ALIGNMENT.CENTER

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

    for r_idx, row_data in enumerate(rows):
        for c_idx, cell_text in enumerate(row_data):
            cell = table.rows[r_idx + 1].cells[c_idx]
            cell.text = str(cell_text)
            for p in cell.paragraphs:
                for run in p.runs:
                    run.font.size = Pt(9.5)
            if r_idx % 2 == 1:
                set_cell_shading(cell, "F2F2F2")

    if col_widths:
        for row in table.rows:
            for idx, width in enumerate(col_widths):
                row.cells[idx].width = width

    doc.add_paragraph()
    return table

def add_heading_with_spacing(doc, text, level):
    h = doc.add_heading(text, level=level)
    h.paragraph_format.space_before = Pt(12)
    h.paragraph_format.space_after = Pt(4)
    h.paragraph_format.keep_with_next = True
    return h

def add_code_block(doc, code_text):
    tbl = doc.add_table(rows=1, cols=1)
    tbl.style = 'Table Grid'
    tbl.alignment = WD_TABLE_ALIGNMENT.CENTER
    cell = tbl.rows[0].cells[0]
    set_cell_shading(cell, "F4F6F9")
    p = cell.paragraphs[0]
    p.paragraph_format.space_before = Pt(2)
    p.paragraph_format.space_after = Pt(2)
    run = p.add_run(code_text)
    run.font.name = 'Consolas'
    run.font.size = Pt(8.5)
    run.font.color.rgb = RGBColor(30, 41, 59)
    doc.add_paragraph()

def create_document():
    doc = Document()

    for section in doc.sections:
        section.top_margin = Cm(2.0)
        section.bottom_margin = Cm(2.0)
        section.left_margin = Cm(2.5)
        section.right_margin = Cm(2.0)

    # Style
    style_normal = doc.styles['Normal']
    font = style_normal.font
    font.name = 'Times New Roman'
    font.size = Pt(11)
    font.color.rgb = RGBColor(0, 0, 0)
    style_normal.paragraph_format.line_spacing = 1.15
    style_normal.paragraph_format.space_after = Pt(4)

    # ==================== COVER PAGE ====================
    p = doc.add_paragraph()
    p.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r = p.add_run("BỘ GIÁO DỤC VÀ ĐÀO TẠO\nHỌC VIỆN CÔNG NGHỆ BƯU CHÍNH VIỄN THÔNG\nKHOA CÔNG NGHỆ THÔNG TIN\n-----------------------")
    r.bold = True
    r.font.size = Pt(12)
    p.paragraph_format.space_after = Pt(40)

    p_title = doc.add_paragraph()
    p_title.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_title = p_title.add_run("BÁO CÁO TIẾN ĐỘ ĐỒ ÁN TỐT NGHIỆP\nTUẦN 3: THIẾT LẬP MONOREPO, HẠ TẦNG PHÂN TÁN (DOCKER) & SỐ HÓA DỮ LIỆU LỊCH SỬ VIỆT NAM\n")
    r_title.bold = True
    r_title.font.size = Pt(16)
    r_title.font.color.rgb = RGBColor(31, 78, 121)

    p_sub = doc.add_paragraph()
    p_sub.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_sub = p_sub.add_run("Đề tài: Xây dựng hệ thống học tập thích ứng môn Lịch sử Việt Nam sử dụng mô hình học sâu và kiến trúc phân tán Microservices/Micro-frontends để đánh giá quá trình học\n")
    r_sub.italic = True
    r_sub.font.size = Pt(12)
    p_sub.paragraph_format.space_after = Pt(60)

    p_meta = doc.add_paragraph()
    p_meta.alignment = WD_ALIGN_PARAGRAPH.RIGHT
    r_meta = p_meta.add_run("Sinh viên thực hiện: Nguyễn Văn Hùng\nChuyên ngành: Kỹ thuật Phần mềm\nKhóa: 2021 - 2026\nGiáo viên hướng dẫn: Bộ môn Khoa học Máy tính\n")
    r_meta.font.size = Pt(11)
    p_meta.paragraph_format.space_after = Pt(80)

    p_date = doc.add_paragraph()
    p_date.alignment = WD_ALIGN_PARAGRAPH.CENTER
    r_date = p_date.add_run("Hà Nội, Tháng 10 Năm 2026")
    r_date.bold = True
    r_date.font.size = Pt(11)

    doc.add_page_break()

    # ==================== NỘI DUNG CHÍNH ====================
    add_heading_with_spacing(doc, "CHƯƠNG 1: TỔNG QUAN MỤC TIÊU & NHIỆM VỤ TUẦN 3", level=1)
    
    doc.add_paragraph(
        "Tiếp nối tài liệu Đặc tả Yêu cầu SRS Tuần 1 và Hồ sơ Thiết kế Cơ sở Dữ liệu 26 bảng chuẩn 3NF tại Tuần 2, "
        "Tuần 3 đóng vai trò then chốt trong việc hiện thực hóa hạ tầng phần mềm (System Scaffolding). Mục tiêu trọng tâm là "
        "chuyển hóa toàn bộ các mô hình thiết kế trên giấy tờ thành khung mã nguồn Monorepo có khả năng triển khai, vận hành "
        "tự động hóa và cung cấp bộ dữ liệu lịch sử chuẩn mực cho các thuật toán học sâu."
    )

    doc.add_paragraph(
        "Bốn nhiệm vụ cốt lõi đã được hoàn thành 100% trong tuần 3 bao gồm:"
    )
    doc.add_paragraph("1. Thiết lập kiến trúc Monorepo thống nhất quản lý cả Backend Microservices và Frontend Micro-frontends.")
    doc.add_paragraph("2. Đóng gói toàn bộ hạ tầng bằng Docker Compose với 6 container độc lập (Postgres 16 pgvector, Redis 7, Celery Worker, Core API Service, AI Engine, Shell Frontend).")
    doc.add_paragraph("3. Cài đặt khung ứng dụng Micro-frontends (Vite Module Federation) chia tách theo đúng 3 nhóm tác nhân (Học sinh, Giáo viên, Quản trị viên).")
    doc.add_paragraph("4. Biên soạn, số hóa và tự động hóa nạp bộ dữ liệu hạt giống (Seed Dataset) gồm 16 chiến dịch lịch sử DAG, 120 câu hỏi trắc nghiệm có tham số IRT, tư liệu ảnh Visual RAG và danh mục nhân vật nhập vai.")

    add_heading_with_spacing(doc, "CHƯƠNG 2: THIẾT KẾ KIẾN TRÚC MONOREPO & HẠ TẦNG DOCKER COMPOSE", level=1)
    doc.add_paragraph(
        "Dự án áp dụng mô hình phân tách Microservices ở tầng Backend kết hợp Micro-frontends ở tầng Frontend trong cùng một kho chứa mã nguồn Monorepo:"
    )

    headers_services = ["Tên Dịch vụ", "Công nghệ / Base Image", "Cổng Port", "Vai trò và Nhiệm vụ Nghiệp vụ"]
    rows_services = [
        ["postgres", "pgvector/pgvector:pg16", "5432", "CSDL quan hệ lưu trữ 26 bảng dữ liệu, hỗ trợ HNSW index vector 512/1024d."],
        ["redis", "redis:7-alpine", "6379", "In-memory cache lưu đồ thị DAG và Message Broker cho hàng đợi Celery."],
        ["core-service", "Python 3.11 / FastAPI", "8000", "Dịch vụ nghiệp vụ chính: Auth RBAC, API Cây bài học, CAT test, Giao bài."],
        ["celery-worker", "Python 3.11 / Celery", "Nội bộ", "Worker xử lý nền: Gom chuỗi tương tác học sinh thành batch tensor cấp cho PyTorch."],
        ["ai-engine", "Python 3.11 / PyTorch", "8001", "Dịch vụ AI: Động cơ IRT 3PL chọn câu hỏi Fisher, Deep Knowledge Tracing, Guardrails."],
        ["frontend-shell", "Node 20 / Vite React", "3000", "Ứng dụng Shell Host chứa Topbar, Navbar, Auth State và nạp động 3 MFEs."]
    ]
    add_styled_table(doc, headers_services, rows_services, [Inches(1.2), Inches(1.8), Inches(0.8), Inches(2.7)])

    add_heading_with_spacing(doc, "CHƯƠNG 3: CHI TIẾT CÁC BACKEND SERVICES & MÔ HÌNH TOÁN HỌC", level=1)
    
    add_heading_with_spacing(doc, "3.1. Dịch vụ Nghiệp vụ Lõi (Core Service - FastAPI :8000)", level=2)
    doc.add_paragraph(
        "Dịch vụ lõi được xây dựng trên nền tảng FastAPI bất đồng bộ (Async SQLAlchemy + asyncpg). "
        "Hệ thống cung cấp các endpoint API chuẩn RESTful:"
    )
    doc.add_paragraph("• /api/v1/auth: Đăng ký, đăng nhập JWT kép (Access Token 15 phút + Refresh Token 7 ngày).")
    doc.add_paragraph("• /api/v1/topics/graph: Truy vấn toàn bộ nút sự kiện và cung quan hệ DAG, tích hợp điểm số hiểu bài để trả về màu sắc nút.")
    doc.add_paragraph("• /api/v1/cat/start & /api/v1/cat/submit: Quản lý phiên làm bài kiểm tra thích ứng, cập nhật năng lực theta học sinh.")
    doc.add_paragraph("• /api/v1/personas: Trả về danh sách nhân vật lịch sử kèm system prompt và cấu hình giọng nói AI.")
    doc.add_paragraph("• /api/v1/artifacts: Trả về danh mục tư liệu ảnh hiện vật phục vụ quét camera Visual RAG.")

    add_heading_with_spacing(doc, "3.2. Dịch vụ AI Engine (:8001) & Động cơ Toán học Item Response Theory", level=2)
    doc.add_paragraph(
        "AI Engine cài đặt mô hình Logistic 3 tham số (3PL IRT) để đo lường xác suất học sinh có năng lực θ làm đúng câu hỏi:"
    )
    add_code_block(doc, "P(theta) = c + (1 - c) / (1 + exp(-1.7 * a * (theta - b)))")
    doc.add_paragraph(
        "Trong đó: a là độ phân biệt (0.5 đến 2.5), b là độ khó (-3.0 đến +3.0), c là xác suất đoán mò ngẫu nhiên (0.25). "
        "Thuật toán lựa chọn câu hỏi tối đa hóa hàm thông tin Fisher I(θ):"
    )
    add_code_block(doc, "I(theta) = (1.7 * a)^2 * ((1 - P(theta)) / P(theta)) * ((P(theta) - c) / (1 - c))^2")
    doc.add_paragraph(
        "Sau mỗi câu trả lời, năng lực θ được cập nhật thông qua phương pháp Bayes EAP (Expected A Posteriori) trên lưới tích phân Gaussian."
    )

    add_heading_with_spacing(doc, "CHƯƠNG 4: THIẾT KẾ KIẾN TRÚC FRONTEND MICRO-FRONTENDS", level=1)
    doc.add_paragraph(
        "Frontend được xây dựng bằng kiến trúc Micro-frontends (Vite Module Federation) nhằm phân tách tuyệt đối mã nguồn theo 3 nhóm tác nhân:"
    )
    doc.add_paragraph("1. apps/shell (Port 3000): Host Container quản lý layout chung, định tuyến và chuyển đổi vai trò.")
    doc.add_paragraph("2. apps/mfe-portal (Port 3001): Phân hệ Học sinh (Bản đồ tri thức đổi màu React Flow, Phòng thi CAT, Quét ảnh Camera, Chatbot).")
    doc.add_paragraph("3. apps/mfe-teacher (Port 3002): Phân hệ Giáo viên (Trình dựng cây DAG, Ngân hàng câu hỏi, Bản đồ nhiệt Heatmap của lớp, Giao bài 1-click).")
    doc.add_paragraph("4. apps/mfe-admin (Port 3003): Phân hệ Quản trị viên (Bảng phân quyền RBAC, Giám sát Audit Logs, Thiết lập hàng rào Guardrails).")

    add_heading_with_spacing(doc, "CHƯƠNG 5: BỘ DỮ LIỆU SỐ HÓA LỊCH SỬ VIỆT NAM (SEED DATASET)", level=1)
    doc.add_paragraph(
        "Bộ dữ liệu số hóa hoàn chỉnh được lưu trữ dưới định dạng JSON và đã được biên dịch thành file Master SQL Seed Data (162 dòng lệnh insert):"
    )

    headers_topics = ["Mã Chủ Đề", "Tên Sự Kiện / Chiến Dịch Lịch Sử", "Thời Kỳ", "Ngày Lịch Sử", "Quan Hệ DAG"]
    rows_topics = [
        ["TOPIC_FR_01", "Cách mạng Tháng Tám", "Chống Pháp (1945-1954)", "19/08/1945", "Nút gốc (Giai đoạn 1)"],
        ["TOPIC_FR_02", "Kháng chiến toàn quốc bùng nổ", "Chống Pháp (1945-1954)", "19/12/1946", "Tiên quyết từ FR_01"],
        ["TOPIC_FR_03", "Chiến dịch Việt Bắc Thu - Đông", "Chống Pháp (1945-1954)", "07/10/1947", "Tiên quyết từ FR_02"],
        ["TOPIC_FR_04", "Chiến dịch Biên giới Thu - Đông", "Chống Pháp (1945-1954)", "16/09/1950", "Tiên quyết từ FR_03"],
        ["TOPIC_FR_05", "Chiến dịch Tây Bắc", "Chống Pháp (1945-1954)", "14/10/1952", "Tiên quyết từ FR_04"],
        ["TOPIC_FR_06", "Kế hoạch quân sự Nava của Pháp", "Chống Pháp (1945-1954)", "07/05/1953", "Hệ quả từ FR_04"],
        ["TOPIC_FR_07", "Chiến dịch Điện Biên Phủ", "Chống Pháp (1945-1954)", "07/05/1954", "Tiên quyết từ FR_05, FR_06"],
        ["TOPIC_FR_08", "Hiệp định Genève về Đông Dương", "Chống Pháp (1945-1954)", "21/07/1954", "Hệ quả từ FR_07"],
        ["TOPIC_US_01", "Phong trào Đồng Khởi Bến Tre", "Chống Mỹ (1954-1975)", "17/01/1960", "Nút gốc (Giai đoạn 2)"],
        ["TOPIC_US_02", "Chiến thắng Ấp Bắc", "Chống Mỹ (1954-1975)", "02/01/1963", "Tiên quyết từ US_01"],
        ["TOPIC_US_03", "Đánh bại Chiến tranh Đặc biệt", "Chống Mỹ (1954-1975)", "01/06/1965", "Tiên quyết từ US_02"],
        ["TOPIC_US_04", "Tổng tiến công Tết Mậu Thân", "Chống Mỹ (1954-1975)", "30/01/1968", "Tiên quyết từ US_03"],
        ["TOPIC_US_05", "Điện Biên Phủ trên không", "Chống Mỹ (1954-1975)", "18/12/1972", "Tiên quyết từ US_04"],
        ["TOPIC_US_06", "Hiệp định Paris về Việt Nam", "Chống Mỹ (1954-1975)", "27/01/1973", "Hệ quả từ US_05"],
        ["TOPIC_US_07", "Chiến dịch Tây Nguyên", "Chống Mỹ (1954-1975)", "04/03/1975", "Tiên quyết từ US_06"],
        ["TOPIC_US_08", "Chiến dịch Hồ Chí Minh lịch sử", "Chống Mỹ (1954-1975)", "30/04/1975", "Đỉnh cao toàn thắng"]
    ]
    add_styled_table(doc, headers_topics, rows_topics, [Inches(1.1), Inches(2.1), Inches(1.4), Inches(0.9), Inches(1.3)])

    add_heading_with_spacing(doc, "CHƯƠNG 6: HƯỚNG DẪN VẬN HÀNH & KẾ HOẠCH TUẦN TIẾP THEO", level=1)
    doc.add_paragraph(
        "Toàn bộ hệ thống có thể được khởi chạy dễ dàng thông qua lệnh Docker Compose:"
    )
    add_code_block(doc, "docker compose up -d --build\npython scripts/seed_database.py")
    doc.add_paragraph(
        "Kế hoạch Tuần 4: Triển khai chi tiết Module 1 (Auth & RBAC), Module 2 (API Content & Graph) "
        "và Module 3 (Bản đồ tri thức tương tác bằng thư viện React Flow trên Portal học sinh)."
    )

    return doc

if __name__ == '__main__':
    output_dir = os.path.join(os.path.dirname(os.path.dirname(os.path.abspath(__file__))), 'docs')
    os.makedirs(output_dir, exist_ok=True)
    output_path = os.path.join(output_dir, 'TUAN_3_THIET_LAP_MONOREPO_HA_TANG_VA_DU_LIEU.docx')

    print("Đang tạo file Word báo cáo Tuần 3...")
    document = create_document()
    document.save(output_path)
    print(f"SUCCESS: Đã xuất file Word báo cáo Tuần 3 tại:\n  {output_path}")
