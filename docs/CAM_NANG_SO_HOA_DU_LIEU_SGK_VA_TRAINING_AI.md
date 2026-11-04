# CẨM NANG TOÀN DIỆN: THU THẬP, SỐ HÓA DỮ LIỆU SGK LỊCH SỬ BỘ GIÁO DỤC (LỚP 1–12), CƠ SỞ DỮ LIỆU & HUẤN LUYỆN CÁC MÔ HÌNH AI

> **Đối chiếu 02/11/2026:** Cẩm nang là hướng dẫn chuẩn bị dữ liệu/huấn luyện, không chứng minh đã có SGK đầy đủ hoặc đã fine-tune bằng tương tác Lịch sử thật. Checkpoint live vẫn unverified và test AUC 0,695943; chỉ cập nhật kết luận khi có bằng chứng mới. [Hiện trạng và backlog](HIEN_TRANG_HE_THONG_2026_11_02.md).

*(Tài liệu Kỹ thuật Chuyên sâu dành cho Đồ án Tốt nghiệp Kỹ sư CNTT - PTIT)*

**HỌC VIỆN CÔNG NGHỆ BƯU CHÍNH VIỄN THÔNG**  
**ĐỀ TÀI:** *Xây dựng hệ thống học tập thích ứng môn Lịch sử Việt Nam sử dụng mô hình học sâu và kiến trúc phân tán Microservices/Micro-frontends để đánh giá quá trình học*

---

## MỤC LỤC
1. [CHƯƠNG 1: TỔNG QUAN & BẢN ĐỒ CHƯƠNG TRÌNH LỊCH SỬ VIỆT NAM (LỚP 1 - 12)](#1-chương-1-tổng-quan--bản-đồ-chương-trình-lịch-sử-việt-nam-lớp-1---12)
2. [CHƯƠNG 2: NGUỒN TÀI LIỆU CHÍNH THỐNG & ĐỘ TIN CẬY HỌC THUẬT](#2-chương-2-nguồn-tài-liệu-chính-thống--độ-tin-cậy-học-thuật)
3. [CHƯƠNG 3: QUY TRÌNH KỸ THUẬT BÓC TÁCH & SỐ HÓA (DIGITIZATION PIPELINE)](#3-chương-3-quy-trình-kỹ-thuật-bóc-tách--số-hóa-digitization-pipeline)
4. [CHƯƠNG 4: ÁNH XẠ DỮ LIỆU VÀO CƠ SỞ DỮ LIỆU (POSTGRESQL + PGVECTOR + POSTGIS)](#4-chương-4-ánh-xạ-dữ-liệu-vào-cơ-sở-dữ-liệu-postgresql--pgvector--postgis)
5. [CHƯƠNG 5: CHIẾN LƯỢC SỬ DỤNG DỮ LIỆU HUẤN LUYỆN & TÍCH HỢP 4 MÔ HÌNH AI](#5-chương-5-chiến-lược-sử-dụng-dữ-liệu-huấn-luyện--tích-hợp-4-mô-hình-ai)
6. [CHƯƠNG 6: MÃ NGUỒN SCRIPT BÓC TÁCH & CHUNKING THỰC HÀNH](#6-chương-6-mã-nguồn-script-bóc-tách--chunking-thực-hành)

---

## 1. CHƯƠNG 1: TỔNG QUAN & BẢN ĐỒ CHƯƠNG TRÌNH LỊCH SỬ VIỆT NAM (LỚP 1 - 12)

Môn Lịch sử đòi hỏi tính chuẩn xác tuyệt đối về niên đại, nhân vật, bối cảnh và ý nghĩa lịch sử. Để tránh tình trạng AI bịa đặt (*hallucination*), việc sử dụng bộ Sách Giáo Khoa (SGK) do Bộ Giáo dục và Đào tạo (BGD&ĐT) ban hành là căn cứ pháp lý và học thuật cao nhất.

### 1.1. Bản đồ Phân bổ Môn học qua 3 Cấp học
Hệ thống giáo dục phổ thông Việt Nam (Chương trình GDPT 2018) phân chia nội dung Lịch sử như sau:

| Cấp học | Lớp | Tên Môn học Chính thức | Nội dung Lịch sử Trọng tâm | Mức độ Ưu tiên trong Đồ án |
| :--- | :---: | :--- | :--- | :---: |
| **Tiểu học** | 1 – 3 | *Tự nhiên và Xã hội* | Làm quen danh nhân, ngày lễ lớn, di tích quê hương đơn giản. | Thấp (Tham khảo ngữ cảnh) |
| **Tiểu học** | 4 – 5 | *Lịch sử và Địa lý* | Lược sử các triều đại (Ngô, Đinh, Tiền Lê, Lý, Trần, Lê sơ, Nguyễn) và thời kỳ kháng chiến tóm lược. | Trung bình (Tạo node sơ cấp) |
| **THCS** | 6 – 9 | *Lịch sử và Địa lý* | Lịch sử thế giới và Lịch sử Việt Nam từ nguồn gốc đến năm 1945. | Khá cao (Nền tảng kiến thức) |
| **THPT** | 10 – 12 | **Môn Lịch sử** | **Chuyên sâu toàn diện:** Lịch sử Việt Nam cận - hiện đại, 2 cuộc kháng chiến chống Pháp (1945-1954) và chống Mỹ (1954-1975). | **CAO NHẤT (80% khối lượng đề tài)** |

> [!IMPORTANT]
> **Khuyến nghị Trọng tâm cho Đồ án Tốt nghiệp:**
> - **Lớp 12:** Là trọng tâm cốt lõi nhất. Đây là khối lớp tập trung các chiến dịch quân sự lớn (Việt Bắc 1947, Biên Giới 1950, Điện Biên Phủ 1954, Ấp Bắc 1963, Mậu Thân 1968, Điện Biên Phủ trên không 1972, Chiến dịch Hồ Chí Minh 1975) và có ngân hàng đề thi tốt nghiệp THPT chuẩn hóa phân tầng nhận thức.
> - **Lớp 9:** Đóng vai trò kiểm chứng đối sánh giữa cấp THCS và THPT.

---

## 2. CHƯƠNG 2: NGUỒN TÀI LIỆU CHÍNH THỐNG & ĐỘ TIN CẬY HỌC THUẬT

Để bảo đảm tính hợp pháp, bản quyền học thuật và chất lượng dữ liệu, nhóm khai thác từ các nguồn chính thống sau:

### 2.1. Cổng Thông tin Sách Giáo khoa Số của Bộ GD&ĐT
1. **Hành Trang Số (NXB Giáo Dục Việt Nam):**
   - URL: [https://hanhtrangso.nxbgd.vn](https://hanhtrangso.nxbgd.vn)
   - Chứa bản đọc điện tử chính thức của 2 bộ sách lớn: *Kết nối tri thức với cuộc sống* và *Chân trời sáng tạo*.
2. **Trang Sách Cánh Diều (NXB ĐH Sư Phạm):**
   - URL: [https://hoc10.vn](https://hoc10.vn)
   - Cung cấp bản số hóa bộ SGK *Cánh diều*.
3. **Cổng Tập Huấn Giáo Viên (Bộ GD&ĐT):**
   - URL: [https://taphuan.csdl.edu.vn](https://taphuan.csdl.edu.vn)
   - Cung cấp tài liệu phân tích ma trận kiến thức, mục tiêu cần đạt của từng bài học (Learning Objectives).

### 2.2. Kho Đề thi Chính thức Tốt nghiệp THPT Quốc gia (2017 – 2025)
- Nguồn đề thi môn Lịch sử do Cục Quản lý Chất lượng - Bộ GD&ĐT phát hành.
- **Giá trị học thuật:** Toàn bộ câu hỏi đã qua hội đồng thẩm định chuẩn quốc gia, được chia sẵn 4 mức độ tư duy:
  - Mức 1: Nhận biết (Độ khó IRT $b \in [-2.0, -0.5]$)
  - Mức 2: Thông hiểu (Độ khó IRT $b \in [-0.4, +0.8]$)
  - Mức 3: Vận dụng (Độ khó IRT $b \in [+0.9, +1.8]$)
  - Mức 4: Vận dụng cao (Độ khó IRT $b \in [+1.9, +2.8]$)

---

## 3. CHƯƠNG 3: QUY TRÌNH KỸ THUẬT BÓC TÁCH & SỐ HÓA (DIGITIZATION PIPELINE)

```mermaid
graph TD
    A[PDF SGK & Đề thi Bộ GD&ĐT] --> B[PyMuPDF: Bóc tách Text & Ảnh]
    B --> C[Data Cleaning: Lọc Header, Footer, Số trang]
    C --> D{Phân loại Dữ liệu}
    D -->|Sự kiện & Niên biểu| E[Đồ thị DAG: Cây Tri Thức]
    D -->|Nội dung chi tiết| F[Chunking: 300-500 Tokens]
    D -->|Hình ảnh & Di tích| G[Visual Assets & PostGIS Tọa độ]
    D -->|Câu hỏi kiểm tra| H[Ngân hàng Đề IRT 3PL]
    E --> I[(PostgreSQL + pgvector + PostGIS)]
    F --> I
    G --> I
    H --> I
```

### 3.1. Kỹ thuật Phân đoạn Tri thức (Semantic Chunking)
Khác với văn bản thông thường (chia theo độ dài ký tự), văn bản Lịch sử **bắt buộc phải chia chunk theo ranh giới sự kiện hoàn chỉnh**. Một Chunk chuẩn trong đồ án phải có cấu trúc Metadata:

```json
{
  "chunk_id": "SGK12_KNTT_B8_C01",
  "source": "Lịch sử 12 - Kết nối tri thức với cuộc sống, NXBGDVN",
  "period": "Kháng chiến chống thực dân Pháp (1945 - 1954)",
  "topic_code": "TOPIC_FR_02",
  "title": "Lời kêu gọi Toàn quốc kháng chiến của Chủ tịch Hồ Chí Minh",
  "temporal_scope": "1946-12-19",
  "spatial_scope": {
    "location_name": "Vạn Phúc, Hà Đông, Hà Nội",
    "coordinates": [105.7725, 20.9789]
  },
  "key_figures": ["Hồ Chí Minh", "Võ Nguyên Giáp"],
  "content": "Đêm 19-12-1946, Chủ tịch Hồ Chí Minh ra Lời kêu gọi toàn quốc kháng chiến: 'Hỡi đồng bào toàn quốc! Chúng ta muốn hòa bình, chúng ta phải nhân nhượng. Nhưng chúng ta càng nhân nhượng, thực dân Pháp càng lấn tới, vì chúng quyết tâm cướp nước ta lần nữa! Không! Chúng ta thà hy sinh tất cả, chứ nhất định không chịu mất nước, nhất định không chịu làm nô lệ...'",
  "significance": "Mở đầu cuộc kháng chiến toàn quốc bảo vệ nền độc lập non trẻ."
}
```

---

## 4. CHƯƠNG 4: ÁNH XẠ DỮ LIỆU VÀO CƠ SỞ DỮ LIỆU (POSTGRESQL + PGVECTOR + POSTGIS)

Toàn bộ dữ liệu số hóa từ SGK được lưu trữ vào 26 bảng dữ liệu đã thiết kế:

### 4.1. Bảng `historical_topics` & Cột Tọa độ PostGIS
- Lưu trữ các bài học/chiến dịch trong SGK.
- **Cột mở rộng:** `location_geom GEOMETRY(Point, 4326)` lưu tọa độ GPS chính xác (Kinh độ, Vĩ độ) của địa danh/chiến trường giúp vẽ bản đồ lịch sử và tìm di tích gần người học.

### 4.2. Bảng `topic_relations` (Đồ thị có hướng DAG)
- Xây dựng quan hệ tiên quyết: Học sinh phải hoàn thành bài học trước mới mở khóa bài sau.
- Ví dụ: `Cách mạng Tháng Tám (1945)` $\xrightarrow{\text{PREREQUISITE}}$ `Toàn quốc kháng chiến (1946)` $\xrightarrow{\text{PREREQUISITE}}$ `Việt Bắc Thu - Đông (1947)`.

### 4.3. Bảng `questions` & `question_options` (Ngân hàng câu hỏi IRT)
- Lưu trữ câu hỏi từ đề thi của Bộ kèm 3 tham số:
  - $b$ (Độ khó): từ $-3.0$ đến $+3.0$.
  - $a$ (Độ phân biệt): từ $0.5$ đến $2.5$.
  - $c$ (Đoán mò): mặc định $0.25$ đối với trắc nghiệm 4 lựa chọn.

### 4.4. Bảng `artifact_embeddings` (pgvector 768 chiều)
- Lưu vector đặc trưng trích xuất từ hình ảnh tư liệu trong SGK (Xe tăng 390, Hầm Đờ Cát, Cột cờ Hà Nội...).
- Tạo chỉ mục HNSW: `CREATE INDEX idx_artifact_embeddings_hnsw ON artifact_embeddings USING hnsw (embedding vector_cosine_ops);` giúp so khớp ảnh camera siêu nhanh ($< 50ms$).

### 4.5. Bảng `content_safety_rules` (Hàng rào Chân lý Lịch sử - Guardrails)
- Lưu trữ các "Sự thật lịch sử bất biến" trích xuất trực tiếp từ SGK để kiểm duyệt đầu ra của Chatbot, ngăn chặn tuyệt đối tình trạng bịa đặt sai lệch niên đại.

---

## 5. CHƯƠNG 5: CHIẾN LƯỢC SỬ DỤNG DỮ LIỆU HUẤN LUYỆN & TÍCH HỢP 4 MÔ HÌNH AI

> [!WARNING]
> **Sai lầm phổ biến cần tránh:** Không nên huấn luyện lại từ đầu (*pretrain*) một LLM lớn vì chi phí GPU khổng lồ và mô hình vẫn có thể "ảo giác".
> Thay vào đó, áp dụng 4 phương pháp kỹ thuật học sâu chuẩn mực:

```
┌────────────────────────────────────────────────────────────────────────┐
│ BỐN TRỤ CỘT AI TRONG DỰ ÁN SỬ DỤNG DỮ LIỆU SGK                         │
├─────────────────────┬──────────────────┬───────────────────────────────┤
│ MÔ HÌNH AI          │ NGUỒN DỮ LIỆU    │ PHƯƠNG PHÁP TRIỂN KHAI        │
├─────────────────────┼──────────────────┼───────────────────────────────┤
│ 1. AI Gia sư /      │ Toàn văn các bài │ RAG (Retrieval-Augmented      │
│    Nhập vai Lịch sử │ học SGK Lớp 12   │ Generation) + pgvector.       │
│    (Chống bịa đặt)  │ chính thống      │ LLM CHỈ ĐƯỢC PHÉP trả lời dựa │
│                     │                  │ trên trích dẫn SGK tìm được!  │
├─────────────────────┼──────────────────┼───────────────────────────────┤
│ 2. Deep Knowledge   │ Mã Concept SGK + │ Huấn luyện mô hình PyTorch    │
│    Tracing (GKT)    │ Log làm bài thi  │ GKT/SAKT: Dự báo xác suất học │
│                     │ của học sinh     │ sinh nắm vững bài tiếp theo.  │
├─────────────────────┼──────────────────┼───────────────────────────────┤
│ 3. Visual RAG       │ Hình ảnh hiện vật│ Trích xuất vector đặc trưng   │
│    (Quét Camera)    │ và chú thích SGK │ qua CLIP / Qwen2-VL, so khớp  │
│                     │                  │ Cosine Similarity trong DB.   │
├─────────────────────┼──────────────────┼───────────────────────────────┤
│ 4. Động cơ CAT      │ Câu hỏi thi trắc │ Item Response Theory (IRT):   │
│    (Thích ứng IRT)  │ nghiệm chuẩn Bộ  │ Tối đa hóa hàm thông tin      │
│                     │ GD&ĐT            │ Fisher để co giãn độ khó đề.  │
└─────────────────────┴──────────────────┴───────────────────────────────┘
```

---

## 6. CHƯƠNG 6: MÃ NGUỒN SCRIPT BÓC TÁCH & CHUNKING THỰC HÀNH

Dưới đây là kịch bản Python mẫu được đặt tại [scripts/extract_textbook_data.py](file:///d:/HUNG/adaptive-history-dl/scripts/extract_textbook_data.py) giúp tự động bóc tách file PDF SGK thành các đơn vị tri thức lưu vào CSDL:

```python
import fitz  # PyMuPDF
import re
import json

def parse_textbook_pdf(pdf_path, output_json_path):
    doc = fitz.open(pdf_path)
    lessons = []
    current_lesson = None

    print(f"Đang bóc tách file SGK: {pdf_path} ({len(doc)} trang)...")

    for page_idx in range(len(doc)):
        page = doc[page_idx]
        text = page.get_text("text")

        # Nhận diện tiêu đề Bài học mới (Ví dụ: "BÀI 8: KHÁNG CHIẾN TOÀN QUỐC BÙNG NỔ")
        match_lesson = re.search(r"BÀI\s+(\d+)[:\.]\s+([^\n]+)", text, re.IGNORECASE)
        if match_lesson:
            if current_lesson:
                lessons.append(current_lesson)
            current_lesson = {
                "lesson_number": int(match_lesson.group(1)),
                "title": match_lesson.group(2).strip(),
                "pages": [page_idx + 1],
                "content": text
            }
        elif current_lesson:
            current_lesson["pages"].append(page_idx + 1)
            current_lesson["content"] += "\n" + text

    if current_lesson:
        lessons.append(current_lesson)

    with open(output_json_path, "w", encoding="utf-8") as f:
        json.dump(lessons, f, ensure_ascii=False, indent=2)

    print(f"Bóc tách thành công {len(lessons)} bài học -> Lưu tại: {output_json_path}")

if __name__ == "__main__":
    # parse_textbook_pdf("data/raw_pdf/SGK_Lich_Su_12.pdf", "data/seed/parsed_sgk12.json")
    pass
```
