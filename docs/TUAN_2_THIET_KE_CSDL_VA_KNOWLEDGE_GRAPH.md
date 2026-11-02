# TÀI LIỆU TUẦN 2: THIẾT KẾ CƠ SỞ DỮ LIỆU & KIẾN TRÚC KNOWLEDGE GRAPH

> **Đối chiếu 02/11/2026:** Thiết kế 26 bảng dưới đây là baseline Tuần 2, không phải schema hiện hành. Database đã tới 0019 với 61 bảng ứng dụng; xem [metadata và FK hiện hành](CSDL_HIEN_HANH_2026_11_02.md). Các mô tả Vision/voice trong baseline là mục tiêu thiết kế, không chứng minh đã triển khai. [Hiện trạng và backlog](HIEN_TRANG_HE_THONG_2026_11_02.md).

*(Phiên bản Đặc tả Nghiệp vụ Kỹ thuật & Chuẩn hóa CSDL Đồ án Tốt nghiệp)*

**HỌC VIỆN CÔNG NGHỆ BƯU CHÍNH VIỄN THÔNG (PTIT)**  
**ĐỀ TÀI:** *Xây dựng hệ thống học tập thích ứng môn Lịch sử Việt Nam sử dụng mô hình học sâu và kiến trúc phân tán Microservices/Micro-frontends để đánh giá quá trình học*

---

## MỤC LỤC
1. [CHƯƠNG 1: TỔNG QUAN KIẾN TRÚC DỮ LIỆU & PHÂN LOẠI CÁC BẢNG](#1-chương-1-tổng-quan-kiến-trúc-dữ-liệu--phân-loại-các-bảng)
2. [CHƯƠNG 2: SƠ ĐỒ THỰC THỂ LIÊN KẾT TỔNG THỂ (ERD DIAGRAM)](#2-chương-2-sơ-đồ-thực-thể-liên-kết-tổng-thể-erd-diagram)
3. [CHƯƠNG 3: CHI TIẾT ĐẶC TẢ NGHIỆP VỤ 26 BẢNG DỮ LIỆU](#3-chương-3-chi-tiết-đặc-tả-nghiệp-vụ-26-bảng-dữ-liệu)
   - [3.1. Phân vùng 1: Người dùng, Lớp học & Phân quyền (Auth & RBAC)](#31-phân-vùng-1-người-dùng-lớp-học--phân-quyền-auth--rbac)
   - [3.2. Phân vùng 2: Cây Tri Thức & Nội dung Lịch sử (Knowledge Graph & Curriculum)](#32-phân-vùng-2-cây-tri-thức--nội-dung-lịch-sử-knowledge-graph--curriculum)
   - [3.3. Phân vùng 3: Ngân hàng Câu hỏi & Giao bài Phân hóa (Assessment Bank & Assignments)](#33-phân-vùng-3-ngân-hàng-câu-hỏi--giao-bài-phân-hóa-assessment-bank--assignments)
   - [3.4. Phân vùng 4: Kiểm tra Thích ứng (CAT), Tương tác & Điểm Hiểu bài (Mastery Tracing)](#34-phân-vùng-4-kiểm-tra-thích-ứng-cat-tương-tác--điểm-hiểu-bài-mastery-tracing)
   - [3.5. Phân vùng 5: Tư liệu Ảnh Lịch sử & Tìm kiếm Vector (Multimodal Visual RAG)](#35-phân-vùng-5-tư-liệu-ảnh-lịch-sử--tìm-kiếm-vector-multimodal-visual-rag)
   - [3.6. Phân vùng 6: Trợ lý Chatbot Đa năng, Nhập vai Nhân vật & Sổ tay Học tập](#36-phân-vùng-6-trợ-lý-chatbot-đa-năng-nhập-vai-nhân-vật--sổ-tay-học-tập)
   - [3.7. Phân vùng 7: Hàng rào An toàn Dữ liệu (Guardrails) & Quản trị Hệ thống](#37-phân-vùng-7-hàng-rào-an-toàn-dữ-liệu-guardrails--quản-trị-hệ-thống)
4. [CHƯƠNG 4: CÁC QUY TẮC RÀNG BUỘC NGHIỆP VỤ CỐT LÕI (CORE BUSINESS RULES)](#4-chương-4-các-quy-tắc-ràng-buộc-nghiệp-vụ-cốt-lõi-core-business-rules)
5. [CHƯƠNG 5: MÃ NGUỒN SQL DDL KHỞI TẠO CSDL (POSTGRESQL + PGVECTOR)](#5-chương-5-mã-nguồn-sql-ddl-khởi-tạo-csdl-postgresql--pgvector)
6. [CHƯƠNG 6: KẾT LUẬN & ĐỊNH HƯỚNG BƯỚC TIẾP THEO](#6-chương-6-kết-luận--định-hướng-bước-tiếp-theo)

---

## 1. CHƯƠNG 1: TỔNG QUAN KIẾN TRÚC DỮ LIỆU & PHÂN LOẠI CÁC BẢNG

### 1.1. Nguyên tắc Thiết kế
Kiến trúc cơ sở dữ liệu của hệ thống được xây dựng trên hệ quản trị **PostgreSQL 16** kết hợp tiện ích mở rộng **pgvector**, tuân thủ các nguyên tắc thiết kế khắt khe:
1. **Tuân thủ chuẩn 3NF (Third Normal Form):** Loại bỏ trùng lặp dữ liệu dư thừa, đảm bảo tính toàn vẹn quan hệ qua khóa ngoại và ràng buộc kiểm tra (*Check Constraints*).
2. **Khớp nối 100% với SRS Tuần 1:** Phục vụ đầy đủ 3 nhóm tác nhân con người (**Học sinh, Giáo viên, Quản trị viên**) và các phân hệ chức năng tương ứng (Bản đồ tri thức React Flow, Kiểm tra thích ứng CAT, Ôn tập 3 phút, Quét ảnh Camera và Chatbot Text/Voice nhập vai).
3. **Hiệu năng cao & Mở rộng linh hoạt:** Đánh chỉ mục (*B-Tree Index, HNSW Vector Index*) tại các cột truy vấn thường xuyên; lưu trữ lịch sử tương tác tối ưu cho việc đóng gói tensor cấp cho mô hình học sâu (GKT/SAKT).

---

### 1.2. Thống kê & Phân loại Bảng: 13 Bảng Chính & 13 Bảng Phụ (Tổng 26 Bảng)

Hệ thống bao gồm tổng cộng **26 bảng dữ liệu**, được phân chia cân đối thành **13 Bảng chính (Master / Core Entities)** và **13 Bảng phụ / Liên kết / Chi tiết (Junction / Detail / Supporting Entities)** qua 7 phân vùng nghiệp vụ:

| STT | Tên bảng | Phân loại | Phân vùng nghiệp vụ | Mục đích nghiệp vụ tóm tắt |
| :---: | :--- | :---: | :--- | :--- |
| **1** | `users` | **Bảng chính** | 1. Quản lý Người dùng & RBAC | Tài khoản định danh của Học sinh, Giáo viên và Quản trị viên. |
| **2** | `classrooms` | **Bảng chính** | 1. Quản lý Người dùng & RBAC | Lớp học môn Lịch sử do một giáo viên phụ trách sư phạm. |
| **3** | `classroom_students` | **Bảng phụ** | 1. Quản lý Người dùng & RBAC | Bảng liên kết (*Junction*) phân bổ học sinh vào từng lớp học cụ thể. |
| **4** | `user_refresh_tokens` | **Bảng phụ** | 1. Quản lý Người dùng & RBAC | Lưu trữ refresh token, thiết bị đăng nhập và thời hạn hiệu lực JWT. |
| **5** | `historical_periods` | **Bảng chính** | 2. Cây Tri Thức & Nội dung | Các thời kỳ lịch sử lớn (Chống Pháp 1945–1954, Chống Mỹ...). |
| **6** | `historical_topics` | **Bảng chính** | 2. Cây Tri Thức & Nội dung | Nút bài học / sự kiện / chiến dịch trên Cây Tri Thức React Flow. |
| **7** | `topic_relations` | **Bảng phụ** | 2. Cây Tri Thức & Nội dung | Cung đồ thị có hướng biểu diễn quan hệ nhân quả và tiên quyết (DAG). |
| **8** | `topic_multimedia` | **Bảng phụ** | 2. Cây Tri Thức & Nội dung | Kho tư liệu đa phương tiện đính kèm bài học (ảnh tư liệu, bản đồ, audio). |
| **9** | `questions` | **Bảng chính** | 3. Ngân hàng Đề & Giao bài | Ngân hàng câu hỏi trắc nghiệm kèm tham số IRT (Độ khó, độ phân biệt). |
| **10** | `question_options` | **Bảng phụ** | 3. Ngân hàng Đề & Giao bài | 4 phương án lựa chọn A, B, C, D của từng câu hỏi trắc nghiệm. |
| **11** | `learning_assignments` | **Bảng chính** | 3. Ngân hàng Đề & Giao bài | Đợt giao bài tập / đề thi thích ứng do giáo viên phát hành. |
| **12** | `assignment_targets` | **Bảng phụ** | 3. Ngân hàng Đề & Giao bài | Danh sách học sinh cụ thể nhận bài (toàn lớp hoặc nhóm điểm Vàng/Đỏ). |
| **13** | `assignment_questions` | **Bảng phụ** | 3. Ngân hàng Đề & Giao bài | Bảng liên kết câu hỏi được giáo viên tuyển chọn trong đề thi. |
| **14** | `cat_sessions` | **Bảng chính** | 4. Kiểm tra Thích ứng & Điểm bài | Phiên làm bài kiểm tra thích ứng tự co giãn độ khó theo năng lực. |
| **15** | `user_interactions` | **Bảng phụ** | 4. Kiểm tra Thích ứng & Điểm bài | Nhật ký chi tiết từng câu trả lời đúng/sai và số giây suy nghĩ. |
| **16** | `student_topic_mastery` | **Bảng chính** | 4. Kiểm tra Thích ứng & Điểm bài | Chỉ số hiểu bài ($0\% \rightarrow 100\%$) và màu sắc (Xanh, Vàng, Đỏ, Xám). |
| **17** | `remedial_packages` | **Bảng phụ** | 4. Kiểm tra Thích ứng & Điểm bài | Đơn thuốc ôn tập siêu tốc 3 phút tự động kích hoạt khi bị điểm đỏ. |
| **18** | `historical_artifacts` | **Bảng chính** | 5. Quét Ảnh & Visual RAG | Danh mục tư liệu hiện vật, di tích, vũ khí phục vụ quét Camera. |
| **19** | `artifact_embeddings` | **Bảng phụ** | 5. Quét Ảnh & Visual RAG | Vector embeddings chiều cao (512/1024d) phục vụ so khớp ảnh tương đồng. |
| **20** | `historical_characters` | **Bảng chính** | 6. Chatbot, Nhập vai & Sổ tay | Hồ sơ các danh nhân lịch sử để AI hóa thân trò chuyện nhập vai. |
| **21** | `chat_conversations` | **Bảng chính** | 6. Chatbot, Nhập vai & Sổ tay | Phiên hội thoại tương tác giữa học sinh / giáo viên với Chatbot AI. |
| **22** | `chat_messages` | **Bảng phụ** | 6. Chatbot, Nhập vai & Sổ tay | Từng lượt tin nhắn văn bản và đường dẫn file âm thanh giọng nói Micro. |
| **23** | `student_study_notes` | **Bảng phụ** | 6. Chatbot, Nhập vai & Sổ tay | Sổ tay học tập cá nhân lưu lại các trích đoạn đối thoại hoặc tóm tắt. |
| **24** | `guardrail_rules` | **Bảng chính** | 7. An toàn Lịch sử & Quản trị | Bộ quy tắc an toàn dữ liệu lịch sử chuẩn SGK chống AI bịa đặt. |
| **25** | `ai_model_configs` | **Bảng chính** | 7. An toàn Lịch sử & Quản trị | Cấu hình nhà cung cấp AI, API Keys, tham số Temperature và token. |
| **26** | `system_audit_logs` | **Bảng phụ** | 7. An toàn Lịch sử & Quản trị | Nhật ký vận hành hệ thống, đo độ trễ API và hiệu năng mô hình. |

---

## 2. CHƯƠNG 2: SƠ ĐỒ THỰC THỂ LIÊN KẾT TỔNG THỂ (ERD DIAGRAM)

Sơ đồ thể hiện trực quan mối quan hệ 1-Nhiều và Nhiều-Nhiều giữa các bảng:

```mermaid
erDiagram
    %% PHÂN VÙNG 1: AUTH & CLASSROOMS
    users ||--o{ classrooms : "giảng dạy (Teacher)"
    classrooms ||--|{ classroom_students : "chứa"
    users ||--o{ classroom_students : "thuộc về (Student)"
    users ||--o{ user_refresh_tokens : "sở hữu"

    %% PHÂN VÙNG 2: KNOWLEDGE GRAPH
    historical_periods ||--|{ historical_topics : "bao gồm"
    historical_topics ||--o{ topic_relations : "nguồn (Source)"
    historical_topics ||--o{ topic_relations : "đích (Target)"
    historical_topics ||--o{ topic_multimedia : "đính kèm"

    %% PHÂN VÙNG 3: QUESTIONS & ASSIGNMENTS
    historical_topics ||--o{ questions : "chứa câu hỏi"
    questions ||--|{ question_options : "có đáp án"
    users ||--o{ learning_assignments : "giao bởi (Teacher)"
    classrooms ||--o{ learning_assignments : "áp dụng cho"
    learning_assignments ||--|{ assignment_targets : "danh sách nhận"
    users ||--o{ assignment_targets : "học sinh nhận"
    learning_assignments ||--o{ assignment_questions : "chứa"
    questions ||--o{ assignment_questions : "được chọn vào"

    %% PHÂN VÙNG 4: CAT & MASTERY TRACING
    users ||--o{ cat_sessions : "thực hiện (Student)"
    historical_topics ||--o{ cat_sessions : "thuộc chủ đề"
    cat_sessions ||--|{ user_interactions : "sinh ra chi tiết"
    questions ||--o{ user_interactions : "hỏi câu"
    users ||--o{ student_topic_mastery : "năng lực của"
    historical_topics ||--o{ student_topic_mastery : "điểm cho chủ đề"
    users ||--o{ remedial_packages : "nhận gói ôn tập"
    historical_topics ||--o{ remedial_packages : "vá lỗ hổng cho"

    %% PHÂN VÙNG 5: VISUAL RAG
    historical_topics ||--o{ historical_artifacts : "liên kết bài"
    historical_artifacts ||--|| artifact_embeddings : "chứa vector"

    %% PHÂN VÙNG 6: CHATBOT & ROLEPLAY
    historical_characters ||--o{ chat_conversations : "nhập vai"
    users ||--o{ chat_conversations : "đối thoại"
    chat_conversations ||--|{ chat_messages : "chứa lời nhắn"
    users ||--o{ student_study_notes : "ghi chép"
    historical_topics ||--o{ student_study_notes : "ghi chú cho bài"

    %% PHÂN VÙNG 7: GUARDRAILS & AUDIT
    users ||--o{ system_audit_logs : "tác động bởi"
```

---

## 3. CHƯƠNG 3: CHI TIẾT ĐẶC TẢ NGHIỆP VỤ 26 BẢNG DỮ LIỆU

---

### 3.1. Phân vùng 1: Người dùng, Lớp học & Phân quyền (Auth & RBAC)

#### Bảng 1: `users` (Bảng chính)
- **Mục đích nghiệp vụ:** Định danh duy nhất tất cả tài khoản tham gia hệ thống, thuộc 1 trong 3 vai trò: Học sinh, Giáo viên hoặc Quản trị viên.
- **Cấu trúc trường:**
  - `id` (UUID, PK): Mã định danh duy nhất của người dùng.
  - `username` (VARCHAR(50), Unique, Not Null): Tên đăng nhập hệ thống.
  - `email` (VARCHAR(100), Unique, Not Null): Thư điện tử xác thực và nhận thông báo.
  - `password_hash` (VARCHAR(255), Not Null): Mật khẩu băm an toàn theo thuật toán Argon2/Bcrypt.
  - `full_name` (VARCHAR(100), Not Null): Họ và tên đầy đủ.
  - `role` (VARCHAR(20), Not Null): Phân quyền người dùng (`STUDENT`, `TEACHER`, `ADMIN`).
  - `avatar_url` (VARCHAR(255)): Đường dẫn ảnh đại diện.
  - `status` (VARCHAR(20), Default 'ACTIVE'): Trạng thái tài khoản (`ACTIVE`, `LOCKED`, `INACTIVE`).
  - `created_at` (TIMESTAMPTZ, Default NOW()): Thời điểm tạo tài khoản.
  - `updated_at` (TIMESTAMPTZ, Default NOW()): Thời điểm cập nhật thông tin gần nhất.
- **Chỉ mục (Indexes):** `idx_users_role` (hỗ trợ lọc phân quyền), `idx_users_status`.

#### Bảng 2: `classrooms` (Bảng chính)
- **Mục đích nghiệp vụ:** Đại diện cho lớp học Lịch sử do một thầy cô phụ trách giảng dạy và phân bổ bài tập.
- **Cấu trúc trường:**
  - `id` (UUID, PK): Mã định danh lớp học.
  - `code` (VARCHAR(20), Unique, Not Null): Mã lớp học (ví dụ: `HIST12A1_2026`).
  - `name` (VARCHAR(100), Not Null): Tên lớp (ví dụ: *Lớp 12A1 Lịch sử Chuyên sâu*).
  - `grade` (INTEGER, Not Null): Khối lớp (10, 11, 12).
  - `school_year` (VARCHAR(20), Not Null): Niên khóa (ví dụ: `2025-2026`).
  - `teacher_id` (UUID, FK -> users.id, Not Null): Mã giáo viên phụ trách lớp.
  - `chatbot_enabled` (BOOLEAN, Default TRUE): **Công tắc Bật/Tắt quyền dùng Chatbot của cả lớp** do giáo viên điều khiển.
  - `created_at` (TIMESTAMPTZ, Default NOW()).
- **Chỉ mục:** `idx_classrooms_teacher_id`.

#### Bảng 3: `classroom_students` (Bảng phụ - Junction)
- **Mục đích nghiệp vụ:** Bảng nối thể hiện danh sách học sinh thuộc về từng lớp học.
- **Cấu trúc trường:**
  - `id` (UUID, PK): Mã liên kết.
  - `classroom_id` (UUID, FK -> classrooms.id, Not Null): Mã lớp học.
  - `student_id` (UUID, FK -> users.id, Not Null): Mã học sinh.
  - `joined_at` (TIMESTAMPTZ, Default NOW()): Ngày tham gia lớp.
  - `is_active` (BOOLEAN, Default TRUE): Trạng thái còn học hay đã chuyển lớp.
- **Ràng buộc:** `UNIQUE(classroom_id, student_id)`.
- **Chỉ mục:** `idx_classroom_students_student`.

#### Bảng 4: `user_refresh_tokens` (Bảng phụ)
- **Mục đích nghiệp vụ:** Quản lý cơ chế duy trì đăng nhập an toàn bằng Refresh Token theo mô hình JWT OAuth2.
- **Cấu trúc trường:**
  - `id` (UUID, PK): Mã bản ghi token.
  - `user_id` (UUID, FK -> users.id, Not Null): Mã người dùng sở hữu token.
  - `token_hash` (VARCHAR(255), Unique, Not Null): Chuỗi băm token.
  - `device_info` (VARCHAR(255)): Thông tin trình duyệt và thiết bị truy cập.
  - `expires_at` (TIMESTAMPTZ, Not Null): Thời điểm hết hạn.
  - `is_revoked` (BOOLEAN, Default FALSE): Đã bị thu hồi/đăng xuất hay chưa.
  - `created_at` (TIMESTAMPTZ, Default NOW()).

---

### 3.2. Phân vùng 2: Cây Tri Thức & Nội dung Lịch sử (Knowledge Graph & Curriculum)

#### Bảng 5: `historical_periods` (Bảng chính)
- **Mục đích nghiệp vụ:** Phân loại kiến thức theo các giai đoạn / thời kỳ lịch sử lớn của dân tộc.
- **Cấu trúc trường:**
  - `id` (UUID, PK): Mã thời kỳ lịch sử.
  - `name` (VARCHAR(150), Not Null): Tên giai đoạn (ví dụ: *Thời kỳ Kháng chiến chống thực dân Pháp 1945 – 1954*).
  - `slug` (VARCHAR(150), Unique, Not Null): Đường dẫn thân thiện (ví dụ: `khang-chien-chong-phap-1945-1954`).
  - `start_year` (INTEGER, Not Null): Năm bắt đầu (ví dụ: 1945).
  - `end_year` (INTEGER, Not Null): Năm kết thúc (ví dụ: 1954).
  - `description` (TEXT): Tóm tắt bối cảnh tổng quát của thời kỳ.
  - `order_index` (INTEGER, Default 0): Thứ tự hiển thị trên danh mục.

#### Bảng 6: `historical_topics` (Bảng chính)
- **Mục đích nghiệp vụ:** Nút trọng tâm đại diện cho từng sự kiện, bài học hoặc chiến dịch trên Cây Tri Thức React Flow.
- **Cấu trúc trường:**
  - `id` (UUID, PK): Mã chủ đề bài học.
  - `period_id` (UUID, FK -> historical_periods.id, Not Null): Thuộc thời kỳ lịch sử nào.
  - `code` (VARCHAR(50), Unique, Not Null): Mã sự kiện (ví dụ: `TOPIC_DIEN_BIEN_PHU_1954`).
  - `title` (VARCHAR(200), Not Null): Tên bài học (ví dụ: *Chiến dịch Điện Biên Phủ 1954*).
  - `summary` (TEXT, Not Null): Tóm tắt 3-5 ý then chốt của sự kiện.
  - `content_markdown` (TEXT): Toàn văn nội dung bài học định dạng Markdown chuẩn.
  - `event_date` (VARCHAR(50)): Mốc thời gian diễn ra (ví dụ: *13/03/1954 – 07/05/1954*).
  - `location` (VARCHAR(150)): Địa danh lịch sử diễn ra sự kiện.
  - `coordinate_x` (FLOAT, Default 0.0): Tọa độ trục X trên bản đồ tương tác React Flow.
  - `coordinate_y` (FLOAT, Default 0.0): Tọa độ trục Y trên bản đồ tương tác React Flow.
  - `created_by` (UUID, FK -> users.id): Giáo viên biên soạn nội dung.
  - `created_at` (TIMESTAMPTZ, Default NOW()).
- **Chỉ mục:** `idx_topics_period_id`.

#### Bảng 7: `topic_relations` (Bảng phụ - Graph Edge)
- **Mục đích nghiệp vụ:** Lưu trữ các đường nối có hướng giữa 2 nút bài học, phản ánh quan hệ nhân quả và điều kiện tiên quyết (DAG).
- **Cấu trúc trường:**
  - `id` (UUID, PK): Mã liên kết đồ thị.
  - `source_topic_id` (UUID, FK -> historical_topics.id, Not Null): Bài học trước (Nguyên nhân / Tiên quyết).
  - `target_topic_id` (UUID, FK -> historical_topics.id, Not Null): Bài học sau (Kết quả / Bài học mở khóa).
  - `relation_type` (VARCHAR(30), Default 'PREREQUISITE'): Loại quan hệ (`PREREQUISITE`: Tiên quyết bắt buộc, `CAUSAL`: Nhân quả lịch sử, `CHRONOLOGICAL`: Nối tiếp thời gian).
  - `min_mastery_required` (FLOAT, Default 0.60): Điểm năng lực tối thiểu ở bài trước để mở khóa bài sau (mặc định $60\%$).
  - `description` (TEXT): Lời giải thích liên kết (ví dụ: *Thắng lợi ở Biên Giới 1950 mở đường vận chuyển vũ khí tạo tiền đề cho Điện Biên Phủ 1954*).
- **Ràng buộc:** `UNIQUE(source_topic_id, target_topic_id)`, `CHECK(source_topic_id <> target_topic_id)`.

#### Bảng 8: `topic_multimedia` (Bảng phụ)
- **Mục đích nghiệp vụ:** Lưu trữ kho ảnh tư liệu, video và băng thuyết minh âm thanh hào hùng gắn liền với từng bài học.
- **Cấu trúc trường:**
  - `id` (UUID, PK): Mã tài nguyên.
  - `topic_id` (UUID, FK -> historical_topics.id, Not Null): Thuộc bài học nào.
  - `media_type` (VARCHAR(20), Not Null): Phân loại (`IMAGE`, `AUDIO_NARRATION`, `VIDEO`).
  - `media_url` (VARCHAR(255), Not Null): Đường dẫn file lưu trữ trên máy chủ hoặc CDN.
  - `caption` (VARCHAR(255)): Chú thích ảnh hoặc nội dung audio.
  - `order_index` (INTEGER, Default 0): Thứ tự hiển thị.

---

### 3.3. Phân vùng 3: Ngân hàng Câu hỏi & Giao bài Phân hóa (Assessment Bank & Assignments)

#### Bảng 9: `questions` (Bảng chính)
- **Mục đích nghiệp vụ:** Ngân hàng câu hỏi trắc nghiệm bám sát sách giáo khoa, tích hợp các tham số năng lực Item Response Theory (IRT) phục vụ thuật toán thích ứng CAT.
- **Cấu trúc trường:**
  - `id` (UUID, PK): Mã câu hỏi.
  - `topic_id` (UUID, FK -> historical_topics.id, Not Null): Ánh xạ vào sự kiện lịch sử tương ứng.
  - `content` (TEXT, Not Null): Nội dung câu hỏi trắc nghiệm.
  - `difficulty_level` (VARCHAR(20), Not Null): Phân tầng năng lực sư phạm (`EASY`: Nhận biết, `MEDIUM`: Thông hiểu, `HARD`: Vận dụng cao).
  - `irt_difficulty_b` (FLOAT, Default 0.0): Tham số độ khó $b \in [-3.0, 3.0]$ của mô hình IRT.
  - `irt_discrimination_a` (FLOAT, Default 1.0): Tham số độ phân biệt $a \in [0.5, 2.5]$ đo khả năng phân loại học sinh giỏi/yếu.
  - `irt_guessing_c` (FLOAT, Default 0.25): Tham số xác suất đoán mò $c$ (thường là $0.25$ cho 4 đáp án).
  - `explanation` (TEXT): Lời giải thích nguồn cơn vì sao đáp án đó đúng.
  - `source_reference` (VARCHAR(200)): Trích dẫn số trang trong Sách giáo khoa Lịch sử chuẩn.
  - `created_by` (UUID, FK -> users.id): Giáo viên biên soạn.
  - `created_at` (TIMESTAMPTZ, Default NOW()).
- **Chỉ mục:** `idx_questions_topic_id`, `idx_questions_difficulty`.

#### Bảng 10: `question_options` (Bảng phụ)
- **Mục đích nghiệp vụ:** 4 phương án lựa chọn A, B, C, D của mỗi câu hỏi trắc nghiệm.
- **Cấu trúc trường:**
  - `id` (UUID, PK): Mã phương án.
  - `question_id` (UUID, FK -> questions.id, Not Null): Thuộc câu hỏi nào.
  - `option_key` (VARCHAR(2), Not Null): Ký tự lựa chọn (`A`, `B`, `C`, `D`).
  - `content` (TEXT, Not Null): Nội dung câu trả lời.
  - `is_correct` (BOOLEAN, Not Null): Cờ đánh dấu đáp án đúng (`TRUE` hoặc `FALSE`).
- **Ràng buộc:** `UNIQUE(question_id, option_key)`.

#### Bảng 11: `learning_assignments` (Bảng chính)
- **Mục đích nghiệp vụ:** Đợt giao bài kiểm tra hoặc lộ trình ôn tập bổ trợ do giáo viên phát hành (kết hợp tính năng 1-Click Giao bài).
- **Cấu trúc trường:**
  - `id` (UUID, PK): Mã đợt giao bài.
  - `teacher_id` (UUID, FK -> users.id, Not Null): Giáo viên ra lệnh giao bài.
  - `classroom_id` (UUID, FK -> classrooms.id, Not Null): Thuộc lớp học nào.
  - `title` (VARCHAR(200), Not Null): Tiêu đề bài tập (ví dụ: *Bài ôn củng cố Kế hoạch Nava & Chiến dịch 1953–1954*).
  - `description` (TEXT): Lời dặn dò của giáo viên.
  - `target_type` (VARCHAR(30), Default 'ALL'): Nhóm nhận bài (`ALL`: Cả lớp, `REMEDIAL_WEAK`: **Chỉ giao cho nhóm học sinh bị điểm Vàng/Đỏ**).
  - `due_date` (TIMESTAMPTZ): Thời hạn học sinh bắt buộc nộp bài.
  - `status` (VARCHAR(20), Default 'PUBLISHED'): Trạng thái (`DRAFT`, `PUBLISHED`, `CLOSED`).
  - `created_at` (TIMESTAMPTZ, Default NOW()).

#### Bảng 12: `assignment_targets` (Bảng phụ)
- **Mục đích nghiệp vụ:** Danh sách đích các học sinh nhận được bài tập và theo dõi tiến độ nộp bài của từng em.
- **Cấu trúc trường:**
  - `id` (UUID, PK): Mã phân bổ.
  - `assignment_id` (UUID, FK -> learning_assignments.id, Not Null): Thuộc đợt giao bài nào.
  - `student_id` (UUID, FK -> users.id, Not Null): Học sinh nhận bài.
  - `status` (VARCHAR(20), Default 'PENDING'): Tình trạng (`PENDING`: Chưa làm, `SUBMITTED`: Đã nộp, `OVERDUE`: Quá hạn).
  - `score` (FLOAT): Điểm số đạt được sau khi làm xong.
  - `submitted_at` (TIMESTAMPTZ): Thời điểm hoàn thành.
- **Ràng buộc:** `UNIQUE(assignment_id, student_id)`.

#### Bảng 13: `assignment_questions` (Bảng phụ - Junction)
- **Mục đích nghiệp vụ:** Tập hợp các câu hỏi do giáo viên chủ động chỉ định (hoặc được Trợ lý AI tự động sinh ra) cho đợt kiểm tra.
- **Cấu trúc trường:**
  - `id` (UUID, PK): Mã liên kết.
  - `assignment_id` (UUID, FK -> learning_assignments.id, Not Null): Thuộc đợt bài nào.
  - `question_id` (UUID, FK -> questions.id, Not Null): Câu hỏi được chọn.
  - `order_index` (INTEGER, Default 0): Thứ tự hiển thị trong đề.

---

### 3.4. Phân vùng 4: Kiểm tra Thích ứng (CAT), Tương tác & Điểm Hiểu bài (Mastery Tracing)

#### Bảng 14: `cat_sessions` (Bảng chính)
- **Mục đích nghiệp vụ:** Quản lý một phiên làm bài kiểm tra thích ứng của học sinh cho một sự kiện lịch sử; tự động dừng sau 5–7 câu khi năng lực hội tụ.
- **Cấu trúc trường:**
  - `id` (UUID, PK): Mã phiên làm bài kiểm tra.
  - `student_id` (UUID, FK -> users.id, Not Null): Học sinh làm bài.
  - `topic_id` (UUID, FK -> historical_topics.id, Not Null): Chủ đề sự kiện kiểm tra.
  - `assignment_id` (UUID, FK -> learning_assignments.id): Thuộc đợt giao bài cụ thể nào (hoặc NULL nếu học sinh tự luyện tập).
  - `start_time` (TIMESTAMPTZ, Default NOW()): Thời điểm bắt đầu làm bài.
  - `end_time` (TIMESTAMPTZ): Thời điểm hoàn thành nộp bài.
  - `initial_theta` (FLOAT, Default 0.0): Ước lượng năng lực ban đầu $\theta_0$.
  - `final_theta` (FLOAT): Năng lực cuối cùng ước lượng được $\theta \in [-3.0, 3.0]$.
  - `standard_error` (FLOAT): Sai số chuẩn $SE(\theta)$ đo độ tin cậy của thuật toán.
  - `total_questions_answered` (INTEGER, Default 0): Tổng số câu đã làm trước khi dừng thích ứng.
  - `status` (VARCHAR(20), Default 'IN_PROGRESS'): Trạng thái (`IN_PROGRESS`, `COMPLETED`, `ABANDONED`).

#### Bảng 15: `user_interactions` (Bảng phụ - Detail Log)
- **Mục đích nghiệp vụ:** Bảng "hộp đen" ghi nhận từng câu trả lời đúng/sai và số giây suy nghĩ của học sinh; đóng vai trò là dữ liệu đầu vào cốt lõi để huấn luyện mô hình học sâu Deep Knowledge Tracing (GKT/SAKT).
- **Cấu trúc trường:**
  - `id` (BIGSERIAL, PK): Mã dòng tương tác.
  - `session_id` (UUID, FK -> cat_sessions.id, Not Null): Thuộc phiên kiểm tra nào.
  - `student_id` (UUID, FK -> users.id, Not Null): Mã học sinh.
  - `question_id` (UUID, FK -> questions.id, Not Null): Câu hỏi đã tương tác.
  - `selected_option_id` (UUID, FK -> question_options.id): Phương án học sinh đã bấm chọn.
  - `is_correct` (BOOLEAN, Not Null): Kết quả trả lời đúng (`TRUE`) hay sai (`FALSE`).
  - `response_time_seconds` (INTEGER, Not Null): **Số giây học sinh dừng lại suy nghĩ trước khi nộp đáp án**.
  - `current_theta_estimate` (FLOAT): Năng lực ước lượng tạm thời tại thời điểm câu đó kết thúc.
  - `step_number` (INTEGER, Not Null): Câu số mấy trong chuỗi bài thi thích ứng (1, 2, 3...).
  - `created_at` (TIMESTAMPTZ, Default NOW()).
- **Chỉ mục:** `idx_interactions_student_topic`, `idx_interactions_session`.

#### Bảng 16: `student_topic_mastery` (Bảng chính)
- **Mục đích nghiệp vụ:** Lưu trữ chỉ số đo lường mức độ thông thạo kiến thức thực tế của từng học sinh đối với từng bài học; trực tiếp quyết định **màu sắc đổi màu của các nút trên Cây Tri Thức**.
- **Cấu trúc trường:**
  - `id` (UUID, PK): Mã bản ghi thông thạo.
  - `student_id` (UUID, FK -> users.id, Not Null): Mã học sinh.
  - `topic_id` (UUID, FK -> historical_topics.id, Not Null): Mã sự kiện lịch sử.
  - `mastery_score` (FLOAT, Not Null, Default 0.0): Điểm phần trăm hiểu bài từ $0.0$ ($0\%$) đến $1.0$ ($100\%$).
  - `mastery_level` (VARCHAR(15), Not Null, Default 'LOCKED'): Mã màu sắc tương ứng:
    - `GREEN`: Xanh lá ($\ge 0.80$ - Đã nắm vững).
    - `YELLOW`: Vàng ($0.60 \le Score < 0.80$ - Cần ôn lại).
    - `RED`: Đỏ ($< 0.60$ - Hổng kiến thức).
    - `LOCKED`: Xám mờ (Ổ khóa - Chưa đạt điều kiện bài trước).
  - `confidence_score` (FLOAT, Default 0.5): Độ tin cậy của thuật toán học sâu.
  - `last_assessed_at` (TIMESTAMPTZ, Default NOW()): Lần đánh giá điểm số gần nhất.
- **Ràng buộc:** `UNIQUE(student_id, topic_id)`.
- **Chỉ mục:** `idx_mastery_level`.

#### Bảng 17: `remedial_packages` (Bảng phụ)
- **Mục đích nghiệp vụ:** Lưu trữ các gói "Đơn thuốc ôn tập siêu tốc 3 phút" được hệ thống tự động kê đơn ngay khi học sinh bị điểm đỏ.
- **Cấu trúc trường:**
  - `id` (UUID, PK): Mã đơn ôn tập.
  - `student_id` (UUID, FK -> users.id, Not Null): Học sinh cần chữa trị lỗ hổng.
  - `topic_id` (UUID, FK -> historical_topics.id, Not Null): Bài học đang bị điểm đỏ.
  - `trigger_reason` (TEXT): Nguyên nhân hổng kiến thức do AI chẩn đoán (ví dụ: *Hay nhầm lẫn giữa viện trợ Mỹ và kế hoạch Nava*).
  - `summary_notes` (TEXT, Not Null): Bản tóm tắt cô đọng 5 gạch đầu dòng nhấn mạnh điểm sai.
  - `mini_quiz_question_ids` (JSONB, Not Null): Mảng danh sách 3 câu hỏi trắc nghiệm trọng tâm cần làm lại.
  - `status` (VARCHAR(20), Default 'PENDING'): Tình trạng (`PENDING`: Đang đợi học sinh bấm vào ôn, `COMPLETED`: Đã khắc phục thành công và đổi màu Xanh).
  - `created_at` (TIMESTAMPTZ, Default NOW()).
  - `completed_at` (TIMESTAMPTZ): Thời điểm học sinh hoàn thành bài ôn.

---

### 3.5. Phân vùng 5: Tư liệu Ảnh Lịch sử & Tìm kiếm Vector (Multimodal Visual RAG)

#### Bảng 18: `historical_artifacts` (Bảng chính)
- **Mục đích nghiệp vụ:** Kho lưu trữ tư liệu hình ảnh lịch sử (hiện vật bảo tàng, ảnh chụp tư liệu chiến trường, chân dung tướng lĩnh) phục vụ tính năng mở Camera quét ảnh.
- **Cấu trúc trường:**
  - `id` (UUID, PK): Mã tư liệu hiện vật.
  - `title` (VARCHAR(200), Not Null): Tên bức ảnh tư liệu (ví dụ: *Xe tăng 390 húc đổ cổng Dinh Độc Lập*).
  - `image_url` (VARCHAR(255), Not Null): Đường dẫn file ảnh phân giải cao.
  - `thumbnail_url` (VARCHAR(255)): Ảnh thu nhỏ phục vụ tải nhanh trên web/mobile.
  - `historical_context` (TEXT, Not Null): Ý nghĩa lịch sử và câu chuyện hào hùng đằng sau bức ảnh.
  - `event_year` (INTEGER): Năm diễn ra sự kiện trong ảnh (ví dụ: 1975).
  - `location` (VARCHAR(150)): Địa danh diễn ra.
  - `audio_narrative_url` (VARCHAR(255)): File âm thanh giọng đọc thuyết minh hào hùng phát khi quét trúng ảnh.
  - `linked_topic_id` (UUID, FK -> historical_topics.id): Nút bài học tương ứng trên Cây Tri Thức (để bấm nút mở ngay bài học).
  - `verified_by_teacher_id` (UUID, FK -> users.id): Giáo viên thẩm định độ chính xác tư liệu.
  - `created_at` (TIMESTAMPTZ, Default NOW()).
- **Chỉ mục:** `idx_artifacts_topic`.

#### Bảng 19: `artifact_embeddings` (Bảng phụ - Vector Store)
- **Mục đích nghiệp vụ:** Lưu trữ vector đặc trưng đa phương thức (Multimodal Embeddings) được tính toán bởi mô hình CLIP hoặc Qwen2-VL, cho phép tìm kiếm độ tương đồng ảnh siêu tốc từ camera trong vòng dưới 1 giây.
- **Cấu trúc trường:**
  - `id` (UUID, PK): Mã vector đặc trưng.
  - `artifact_id` (UUID, FK -> historical_artifacts.id, Not Null, Unique): Thuộc bức ảnh tư liệu nào.
  - `embedding` (VECTOR(768), Not Null): Vector nhúng không gian 768 chiều (sử dụng tiện ích mở rộng pgvector).
  - `model_name` (VARCHAR(100), Default 'clip-vit-base-patch32'): Tên mô hình thị giác máy tính đã trích xuất đặc trưng.
  - `bounding_box_tags` (JSONB): Tọa độ các đối tượng nổi bật trong ảnh (vũ khí, con người, phương tiện).
  - `created_at` (TIMESTAMPTZ, Default NOW()).
- **Chỉ mục:** `idx_artifact_embeddings_hnsw` (Chỉ mục vector HNSW cosine distance phục vụ tìm kiếm Top-K cực nhanh).

---

### 3.6. Phân vùng 6: Trợ lý Chatbot Đa năng, Nhập vai Nhân vật & Sổ tay Học tập

#### Bảng 20: `historical_characters` (Bảng chính)
- **Mục đích nghiệp vụ:** Hồ sơ nhân vật lịch sử tiêu biểu để mô hình ngôn ngữ lớn (LLM) hóa thân đối thoại chân thực với học sinh.
- **Cấu trúc trường:**
  - `id` (UUID, PK): Mã nhân vật.
  - `name` (VARCHAR(100), Not Null): Tên nhân vật (ví dụ: *Đại tướng Võ Nguyên Giáp*).
  - `title` (VARCHAR(150), Not Null): Danh xưng / Chức vụ (ví dụ: *Tổng tư lệnh Quân đội Nhân dân Việt Nam*).
  - `era` (VARCHAR(100), Not Null): Thời đại hoạt động.
  - `avatar_url` (VARCHAR(255)): Ảnh chân dung trang nghiêm.
  - `voice_id` (VARCHAR(50)): Mã giọng đọc Text-to-Speech mô phỏng phong thái (trầm ấm, hào sảng, uy nghiêm).
  - `system_prompt` (TEXT, Not Null): Chỉ dẫn hệ thống quy định phong thái xưng hô và chuẩn mực giao tiếp.
  - `knowledge_context_markdown` (TEXT, Not Null): Bối cảnh cuộc đời, các quyết định chiến lược chuẩn mực được phép trả lời.
  - `is_active` (BOOLEAN, Default TRUE): Bật/Tắt nhân vật trên giao diện.

#### Bảng 21: `chat_conversations` (Bảng chính)
- **Mục đích nghiệp vụ:** Quản lý từng phiên hội thoại giữa học sinh (hoặc giáo viên) với Trợ lý Chatbot AI.
- **Cấu trúc trường:**
  - `id` (UUID, PK): Mã cuộc trò chuyện.
  - `user_id` (UUID, FK -> users.id, Not Null): Người tham gia trò chuyện.
  - `character_id` (UUID, FK -> historical_characters.id): Nhân vật đang nhập vai (hoặc NULL nếu là Gia sư chung).
  - `conversation_type` (VARCHAR(30), Not Null): Phân loại (`ROLEPLAY`: Phỏng vấn nhân vật, `TUTOR_QA`: Hỏi bài gia sư, `TEACHER_ASSISTANT`: Thầy cô yêu cầu soạn đề/lập lộ trình).
  - `classroom_id` (UUID, FK -> classrooms.id): Ngữ cảnh lớp học tương ứng.
  - `title` (VARCHAR(200)): Tiêu đề cuộc hội thoại tự động tóm tắt.
  - `is_voice_enabled` (BOOLEAN, Default FALSE): Phiên trò chuyện có sử dụng Micro giọng nói hay không.
  - `created_at` (TIMESTAMPTZ, Default NOW()).

#### Bảng 22: `chat_messages` (Bảng phụ)
- **Mục đích nghiệp vụ:** Lưu trữ chi tiết từng lượt tin nhắn (văn bản và audio giọng nói), số lượng token tiêu thụ và kiểm tra an toàn dữ liệu lịch sử.
- **Cấu trúc trường:**
  - `id` (BIGSERIAL, PK): Mã tin nhắn.
  - `conversation_id` (UUID, FK -> chat_conversations.id, Not Null): Thuộc cuộc trò chuyện nào.
  - `sender_type` (VARCHAR(20), Not Null): Bên gửi (`USER`: Người dùng, `ASSISTANT`: Trí tuệ nhân tạo).
  - `content_text` (TEXT, Not Null): Nội dung tin nhắn văn bản.
  - `audio_url` (VARCHAR(255)): File ghi âm lời nói (từ Micro của học sinh hoặc giọng đọc sinh ra bởi AI).
  - `tokens_used` (INTEGER, Default 0): Số lượng token tiêu tốn của lượt đối thoại.
  - `latency_ms` (INTEGER): Thời gian máy chủ phản hồi (tính bằng mili-giây).
  - `guardrail_status` (VARCHAR(20), Default 'PASSED'): Kết quả đối chiếu với dữ liệu chuẩn (`PASSED`, `FLAGGED`, `FILTERED`).
  - `created_at` (TIMESTAMPTZ, Default NOW()).
- **Chỉ mục:** `idx_chat_messages_conv_id`.

#### Bảng 23: `student_study_notes` (Bảng phụ)
- **Mục đích nghiệp vụ:** Sổ tay học tập cá nhân nơi học sinh bấm nút "Lưu vào Sổ tay" để ghi chép lại các đoạn hỏi đáp ý nghĩa với nhân vật lịch sử phục vụ ôn thi.
- **Cấu trúc trường:**
  - `id` (UUID, PK): Mã dòng ghi chép.
  - `student_id` (UUID, FK -> users.id, Not Null): Học sinh sở hữu sổ tay.
  - `topic_id` (UUID, FK -> historical_topics.id): Gắn với bài học tương ứng.
  - `title` (VARCHAR(200), Not Null): Tiêu đề ghi chú.
  - `note_content` (TEXT, Not Null): Nội dung kiến thức đúc kết được.
  - `source_message_id` (BIGINT, FK -> chat_messages.id): Trích dẫn từ tin nhắn đối thoại nào (nếu có).
  - `created_at` (TIMESTAMPTZ, Default NOW()).

---

### 3.7. Phân vùng 7: Hàng rào An toàn Dữ liệu (Guardrails) & Quản trị Hệ thống

#### Bảng 24: `guardrail_rules` (Bảng chính)
- **Mục đích nghiệp vụ:** Bộ quy tắc an toàn dữ liệu lịch sử chuẩn mực, ngăn chặn triệt để hiện tượng mô hình AI bịa đặt các mốc năm, tên tướng lĩnh hoặc hư cấu sai lệch tính chất cuộc chiến tranh vệ quốc.
- **Cấu trúc trường:**
  - `id` (UUID, PK): Mã quy tắc an toàn.
  - `rule_name` (VARCHAR(150), Not Null): Tên quy tắc (ví dụ: *Quy tắc chống bịa đặt mốc thời gian Chiến dịch Điện Biên Phủ*).
  - `category` (VARCHAR(50), Not Null): Phân nhóm (`HISTORICAL_FACT`, `TONE_RESPECT`, `CURRICULUM_COMPLIANCE`).
  - `canonical_source` (TEXT, Not Null): Trích dẫn sự thật lịch sử chuẩn mực từ Sách giáo khoa Lịch sử của Bộ GD&ĐT.
  - `regex_pattern` (VARCHAR(255)): Mẫu biểu thức kiểm tra chuỗi truy vấn nhạy cảm.
  - `action_on_violation` (VARCHAR(30), Default 'BLOCK_AND_FALLBACK'): Hành vi khi vi phạm (`BLOCK_AND_FALLBACK`: Từ chối trả lời và trích dẫn chuẩn SGK, `LOG_WARNING`: Cảnh báo ghi log).
  - `is_active` (BOOLEAN, Default TRUE): Trạng thái kích hoạt.
  - `created_at` (TIMESTAMPTZ, Default NOW()).

#### Bảng 25: `ai_model_configs` (Bảng chính)
- **Mục đích nghiệp vụ:** Quản trị kỹ thuật các cổng kết nối dịch vụ trí tuệ nhân tạo (Model Providers, API Keys, tham số Temperature).
- **Cấu trúc trường:**
  - `id` (UUID, PK): Mã cấu hình.
  - `provider_name` (VARCHAR(50), Not Null): Đơn vị cung cấp (`OPENAI`, `GOOGLE_VERTEX`, `OLLAMA_LOCAL`, `HUGGINGFACE`).
  - `model_type` (VARCHAR(30), Not Null): Loại mô hình (`LLM_CHAT`, `VISION_MULTIMODAL`, `SPEECH_TO_TEXT`, `TEXT_TO_SPEECH`).
  - `model_identifier` (VARCHAR(100), Not Null): Tên mô hình chính xác (ví dụ: `qwen2-vl-7b-instruct`, `gpt-4o-mini`, `whisper-large-v3`).
  - `api_key_encrypted` (VARCHAR(255)): Khóa bảo mật API mã hóa an toàn.
  - `temperature` (FLOAT, Default 0.2): Nhiệt độ sáng tạo (đặt thấp $0.2 – 0.3$ để đảm bảo bám sát sự thật khách quan).
  - `max_tokens` (INTEGER, Default 1000): Số từ tối đa cho mỗi phản hồi.
  - `is_default` (BOOLEAN, Default FALSE): Mô hình mặc định hoạt động.
  - `updated_at` (TIMESTAMPTZ, Default NOW()).

#### Bảng 26: `system_audit_logs` (Bảng phụ)
- **Mục đích nghiệp vụ:** Giám sát toàn diện vận hành kỹ thuật, ghi chép nhật ký thao tác và đo lường thời gian đáp ứng (Latency) của từng API.
- **Cấu trúc trường:**
  - `id` (BIGSERIAL, PK): Mã nhật ký.
  - `user_id` (UUID, FK -> users.id): Người dùng thực hiện thao tác (nếu đã đăng nhập).
  - `action` (VARCHAR(100), Not Null): Tên hành động (ví dụ: `SUBMIT_CAT_ANSWER`, `SCAN_CAMERA_IMAGE`, `TEACHER_1CLICK_ASSIGN`).
  - `endpoint` (VARCHAR(200), Not Null): Đường dẫn API tiếp nhận xử lý.
  - `ip_address` (VARCHAR(50)): Địa chỉ IP máy trạm.
  - `response_time_ms` (INTEGER, Not Null): **Thời gian máy chủ hoàn tất xử lý (mili-giây)**.
  - `status_code` (INTEGER, Not Null): Mã trạng thái HTTP (200, 201, 400, 500...).
  - `error_message` (TEXT): Thông báo lỗi chi tiết (nếu có sự cố).
  - `created_at` (TIMESTAMPTZ, Default NOW()).
- **Chỉ mục:** `idx_audit_logs_action`, `idx_audit_logs_created_at`.

---

## 4. CHƯƠNG 4: CÁC QUY TẮC RÀNG BUỘC NGHIỆP VỤ CỐT LÕI (CORE BUSINESS RULES)

---

### 4.1. Quy tắc Kiểm tra Đồ thị Chu trình (DAG Validation Rule)
- **Bài toán nghiệp vụ:** Trong môn Lịch sử, một sự kiện diễn ra sau không bao giờ có thể là nguyên nhân dẫn đến một sự kiện đã diễn ra trước đó trong quá khứ.
- **Ràng buộc hệ thống:**
  1. Không cho phép nối một nút tới chính nó: `source_topic_id <> target_topic_id`.
  2. Mỗi khi giáo viên tạo hoặc sửa một cung nối trong bảng `topic_relations`, hệ thống tự động chạy thuật toán duyệt đồ thị theo chiều sâu (*Depth-First Search - DFS*):
     $$\text{Cycle}(G) = \text{True} \implies \text{Hệ thống từ chối lưu và báo lỗi đỏ cho giáo viên.}$$
  3. Chỉ những đồ thị thuần túy không chu trình (*Directed Acyclic Graph - DAG*) mới được chấp nhận xuất bản cho học sinh.

---

### 4.2. Quy tắc Tính Năng lực IRT & Điều kiện Dừng Thích ứng (CAT Stopping Rule)
- **Ước lượng năng lực:** Sau mỗi câu trả lời $u_k \in \{0, 1\}$, năng lực của học sinh $\theta_k$ được tính toán lại theo phương pháp hợp lý cực đại (*Maximum Likelihood Estimation - MLE*) hoặc xấp xỉ Bayes:
  $$P(u_k = 1 \mid \theta) = c + (1 - c) \frac{1}{1 + e^{-a( \theta - b )}}$$
- **Chọn câu tiếp theo:** Hệ thống truy vấn trong bảng `questions` chọn ra câu hỏi có lượng thông tin Fisher lớn nhất tại vị trí năng lực hiện tại:
  $$I(\theta) = \frac{a^2 (1 - P(\theta)) [P(\theta) - c]^2}{P(\theta) (1 - c)^2}$$
- **Điều kiện dừng thông minh:** Bài thi sẽ tự động dừng lại khi thỏa mãn 1 trong 2 điều kiện:
  1. Sai số chuẩn $SE(\theta) = \frac{1}{\sqrt{\sum I_k(\theta)}} < 0.32$ (tương đương độ tin cậy $> 90\%$).
  2. Đã làm tối thiểu 5 câu và tối đa không vượt quá 10 câu.

---

### 4.3. Quy tắc Đổi Màu Nút Tri Thức & Kích Hoạt Đơn Thuốc 3 Phút
Điểm năng lực $\theta \in [-3.0, 3.0]$ của học sinh sau khi làm bài kiểm tra sẽ được chuẩn hóa về thang điểm phần trăm Mastery Score $\in [0.0, 1.0]$:
$$\text{Mastery Score} = \frac{1}{1 + e^{-\theta}}$$

Hệ thống cập nhật bảng `student_topic_mastery` và tự động kích hoạt các hành động tương ứng:
1. **🟢 Màu Xanh ($Score \ge 0.80$):** Cập nhật trạng thái hoàn thành vững chắc; kiểm tra các bài học đích kết nối với bài này trên bảng `topic_relations`, nếu thỏa mãn điều kiện tiên quyết thì tự động mở khóa các bài tiếp theo từ màu Xám sang màu Vàng/Trắng.
2. **🟡 Màu Vàng ($0.60 \le Score < 0.80$):** Đạt yêu cầu cơ bản nhưng hiển thị lời nhắc gợi ý ôn tập củng cố.
3. **🔴 Màu Đỏ ($Score < 0.60$):** Khóa tạm thời các bài học tiếp theo sau nó; **hệ thống tự động sinh ngay 1 bản ghi vào bảng `remedial_packages`** (Đơn thuốc ôn tập 3 phút) và phát tín hiệu rung nhấp nháy trên nút bản đồ mời học sinh làm bài ôn ngay.

---

### 4.4. Quy tắc Hàng rào An toàn Dữ liệu (Guardrails Hallucination Filter)
- Mọi câu hỏi do học sinh gửi tới Chatbot nhập vai tại bảng `chat_messages` bắt buộc phải đi qua lớp kiểm duyệt:
  1. Nếu câu hỏi yêu cầu phân tích các sự kiện lịch sử không có trong dữ liệu nguồn chuẩn của bảng `guardrail_rules` (ví dụ: bịa đặt tình tiết không có thật), mô hình AI bị chặn lại và trả về câu trả lời mặc định: *"Sự kiện này không có căn cứ trong tài liệu Lịch sử chính thống của Việt Nam. Thầy/Bác chỉ có thể chia sẻ những chiến công hào hùng đã được lịch sử ghi nhận."*
  2. Tham số `temperature` của bảng `ai_model_configs` luôn được khóa cứng ở mức thấp ($0.2$) để AI tập trung vào sự thật khách quan.

---

## 5. CHƯƠNG 5: MÃ NGUỒN SQL DDL KHỞI TẠO CSDL (POSTGRESQL + PGVECTOR)

Toàn bộ kịch bản lệnh SQL DDL chuẩn mực dưới đây sẵn sàng được nạp trực tiếp vào PostgreSQL 16 hoặc sử dụng trong công cụ Alembic Migrations:

```sql
-- ============================================================================
-- ĐỒ ÁN TỐT NGHIỆP PTIT - HỆ THỐNG HỌC TẬP THÍCH ỨNG MÔN LỊCH SỬ VIỆT NAM
-- KỊCH BẢN TẠO CƠ SỞ DỮ LIỆU ĐẦY ĐỦ 26 BẢNG (13 BẢNG CHÍNH & 13 BẢNG PHỤ)
-- ============================================================================

-- 1. Kích hoạt các tiện ích mở rộng cần thiết
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";

-- ============================================================================
-- PHÂN VÙNG 1: NGƯỜI DÙNG, LỚP HỌC & PHÂN QUYỀN (AUTH & RBAC)
-- ============================================================================

-- Bảng 1 (Chính): users
CREATE TABLE users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('STUDENT', 'TEACHER', 'ADMIN')),
    avatar_url VARCHAR(255),
    status VARCHAR(20) DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'LOCKED', 'INACTIVE')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_users_role ON users(role);
CREATE INDEX idx_users_status ON users(status);

-- Bảng 2 (Chính): classrooms
CREATE TABLE classrooms (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code VARCHAR(20) UNIQUE NOT NULL,
    name VARCHAR(100) NOT NULL,
    grade INTEGER NOT NULL CHECK (grade IN (10, 11, 12)),
    school_year VARCHAR(20) NOT NULL,
    teacher_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    chatbot_enabled BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_classrooms_teacher ON classrooms(teacher_id);

-- Bảng 3 (Phụ): classroom_students
CREATE TABLE classroom_students (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    classroom_id UUID NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    joined_at TIMESTAMPTZ DEFAULT NOW(),
    is_active BOOLEAN DEFAULT TRUE,
    CONSTRAINT uq_classroom_student UNIQUE (classroom_id, student_id)
);
CREATE INDEX idx_classroom_students_student ON classroom_students(student_id);

-- Bảng 4 (Phụ): user_refresh_tokens
CREATE TABLE user_refresh_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) UNIQUE NOT NULL,
    device_info VARCHAR(255),
    expires_at TIMESTAMPTZ NOT NULL,
    is_revoked BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_refresh_tokens_user ON user_refresh_tokens(user_id);

-- ============================================================================
-- PHÂN VÙNG 2: CÂY TRI THỨC & NỘI DUNG LỊCH SỬ (KNOWLEDGE GRAPH)
-- ============================================================================

-- Bảng 5 (Chính): historical_periods
CREATE TABLE historical_periods (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(150) NOT NULL,
    slug VARCHAR(150) UNIQUE NOT NULL,
    start_year INTEGER NOT NULL,
    end_year INTEGER NOT NULL,
    description TEXT,
    order_index INTEGER DEFAULT 0
);

-- Bảng 6 (Chính): historical_topics
CREATE TABLE historical_topics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    period_id UUID NOT NULL REFERENCES historical_periods(id) ON DELETE CASCADE,
    code VARCHAR(50) UNIQUE NOT NULL,
    title VARCHAR(200) NOT NULL,
    summary TEXT NOT NULL,
    content_markdown TEXT,
    event_date VARCHAR(50),
    location VARCHAR(150),
    coordinate_x FLOAT DEFAULT 0.0,
    coordinate_y FLOAT DEFAULT 0.0,
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_topics_period ON historical_topics(period_id);

-- Bảng 7 (Phụ): topic_relations (DAG Edge)
CREATE TABLE topic_relations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    source_topic_id UUID NOT NULL REFERENCES historical_topics(id) ON DELETE CASCADE,
    target_topic_id UUID NOT NULL REFERENCES historical_topics(id) ON DELETE CASCADE,
    relation_type VARCHAR(30) DEFAULT 'PREREQUISITE' CHECK (relation_type IN ('PREREQUISITE', 'CAUSAL', 'CHRONOLOGICAL')),
    min_mastery_required FLOAT DEFAULT 0.60 CHECK (min_mastery_required >= 0.0 AND min_mastery_required <= 1.0),
    description TEXT,
    CONSTRAINT uq_topic_relation UNIQUE (source_topic_id, target_topic_id),
    CONSTRAINT chk_no_self_loop CHECK (source_topic_id <> target_topic_id)
);

-- Bảng 8 (Phụ): topic_multimedia
CREATE TABLE topic_multimedia (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    topic_id UUID NOT NULL REFERENCES historical_topics(id) ON DELETE CASCADE,
    media_type VARCHAR(20) NOT NULL CHECK (media_type IN ('IMAGE', 'AUDIO_NARRATION', 'VIDEO')),
    media_url VARCHAR(255) NOT NULL,
    caption VARCHAR(255),
    order_index INTEGER DEFAULT 0
);
CREATE INDEX idx_multimedia_topic ON topic_multimedia(topic_id);

-- ============================================================================
-- PHÂN VÙNG 3: NGÂN HÀNG CÂU HỎI & GIAO BÀI (ASSESSMENT & ASSIGNMENTS)
-- ============================================================================

-- Bảng 9 (Chính): questions
CREATE TABLE questions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    topic_id UUID NOT NULL REFERENCES historical_topics(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    difficulty_level VARCHAR(20) NOT NULL CHECK (difficulty_level IN ('EASY', 'MEDIUM', 'HARD')),
    irt_difficulty_b FLOAT DEFAULT 0.0,
    irt_discrimination_a FLOAT DEFAULT 1.0,
    irt_guessing_c FLOAT DEFAULT 0.25,
    explanation TEXT,
    source_reference VARCHAR(200),
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_questions_topic ON questions(topic_id);
CREATE INDEX idx_questions_diff ON questions(difficulty_level);

-- Bảng 10 (Phụ): question_options
CREATE TABLE question_options (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    option_key VARCHAR(2) NOT NULL CHECK (option_key IN ('A', 'B', 'C', 'D')),
    content TEXT NOT NULL,
    is_correct BOOLEAN NOT NULL DEFAULT FALSE,
    CONSTRAINT uq_question_option UNIQUE (question_id, option_key)
);

-- Bảng 11 (Chính): learning_assignments
CREATE TABLE learning_assignments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    teacher_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    classroom_id UUID NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    target_type VARCHAR(30) DEFAULT 'ALL' CHECK (target_type IN ('ALL', 'REMEDIAL_WEAK')),
    due_date TIMESTAMPTZ,
    status VARCHAR(20) DEFAULT 'PUBLISHED' CHECK (status IN ('DRAFT', 'PUBLISHED', 'CLOSED')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_assignments_classroom ON learning_assignments(classroom_id);

-- Bảng 12 (Phụ): assignment_targets
CREATE TABLE assignment_targets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    assignment_id UUID NOT NULL REFERENCES learning_assignments(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status VARCHAR(20) DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'SUBMITTED', 'OVERDUE')),
    score FLOAT,
    submitted_at TIMESTAMPTZ,
    CONSTRAINT uq_assignment_target UNIQUE (assignment_id, student_id)
);
CREATE INDEX idx_assignment_targets_student ON assignment_targets(student_id);

-- Bảng 13 (Phụ): assignment_questions
CREATE TABLE assignment_questions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    assignment_id UUID NOT NULL REFERENCES learning_assignments(id) ON DELETE CASCADE,
    question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    order_index INTEGER DEFAULT 0,
    CONSTRAINT uq_assignment_question UNIQUE (assignment_id, question_id)
);

-- ============================================================================
-- PHÂN VÙNG 4: KIỂM TRA THÍCH ỨNG & ĐIỂM BÀI (CAT & MASTERY TRACING)
-- ============================================================================

-- Bảng 14 (Chính): cat_sessions
CREATE TABLE cat_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    topic_id UUID NOT NULL REFERENCES historical_topics(id) ON DELETE CASCADE,
    assignment_id UUID REFERENCES learning_assignments(id) ON DELETE SET NULL,
    start_time TIMESTAMPTZ DEFAULT NOW(),
    end_time TIMESTAMPTZ,
    initial_theta FLOAT DEFAULT 0.0,
    final_theta FLOAT,
    standard_error FLOAT,
    total_questions_answered INTEGER DEFAULT 0,
    status VARCHAR(20) DEFAULT 'IN_PROGRESS' CHECK (status IN ('IN_PROGRESS', 'COMPLETED', 'ABANDONED'))
);
CREATE INDEX idx_cat_sessions_student ON cat_sessions(student_id);

-- Bảng 15 (Phụ): user_interactions (Hộp đen tương tác cho Deep Learning)
CREATE TABLE user_interactions (
    id BIGSERIAL PRIMARY KEY,
    session_id UUID NOT NULL REFERENCES cat_sessions(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    selected_option_id UUID REFERENCES question_options(id),
    is_correct BOOLEAN NOT NULL,
    response_time_seconds INTEGER NOT NULL CHECK (response_time_seconds >= 0),
    current_theta_estimate FLOAT,
    step_number INTEGER NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_interactions_student_topic ON user_interactions(student_id, question_id);
CREATE INDEX idx_interactions_session ON user_interactions(session_id);

-- Bảng 16 (Chính): student_topic_mastery (Quyết định màu nút bản đồ)
CREATE TABLE student_topic_mastery (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    topic_id UUID NOT NULL REFERENCES historical_topics(id) ON DELETE CASCADE,
    mastery_score FLOAT NOT NULL DEFAULT 0.0 CHECK (mastery_score >= 0.0 AND mastery_score <= 1.0),
    mastery_level VARCHAR(15) NOT NULL DEFAULT 'LOCKED' CHECK (mastery_level IN ('GREEN', 'YELLOW', 'RED', 'LOCKED')),
    confidence_score FLOAT DEFAULT 0.5,
    last_assessed_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT uq_student_topic_mastery UNIQUE (student_id, topic_id)
);
CREATE INDEX idx_mastery_level ON student_topic_mastery(mastery_level);

-- Bảng 17 (Phụ): remedial_packages (Đơn thuốc ôn tập 3 phút)
CREATE TABLE remedial_packages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    topic_id UUID NOT NULL REFERENCES historical_topics(id) ON DELETE CASCADE,
    trigger_reason TEXT,
    summary_notes TEXT NOT NULL,
    mini_quiz_question_ids JSONB NOT NULL,
    status VARCHAR(20) DEFAULT 'PENDING' CHECK (status IN ('PENDING', 'COMPLETED')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);
CREATE INDEX idx_remedial_student ON remedial_packages(student_id, status);

-- ============================================================================
-- PHÂN VÙNG 5: QUÉT ẢNH TƯ LIỆU & VECTOR (MULTIMODAL VISUAL RAG)
-- ============================================================================

-- Bảng 18 (Chính): historical_artifacts
CREATE TABLE historical_artifacts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    title VARCHAR(200) NOT NULL,
    image_url VARCHAR(255) NOT NULL,
    thumbnail_url VARCHAR(255),
    historical_context TEXT NOT NULL,
    event_year INTEGER,
    location VARCHAR(150),
    audio_narrative_url VARCHAR(255),
    linked_topic_id UUID REFERENCES historical_topics(id) ON DELETE SET NULL,
    verified_by_teacher_id UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_artifacts_topic ON historical_artifacts(linked_topic_id);

-- Bảng 19 (Phụ): artifact_embeddings (pgvector)
CREATE TABLE artifact_embeddings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    artifact_id UUID NOT NULL UNIQUE REFERENCES historical_artifacts(id) ON DELETE CASCADE,
    embedding VECTOR(768) NOT NULL,
    model_name VARCHAR(100) DEFAULT 'clip-vit-base-patch32',
    bounding_box_tags JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
-- Tạo chỉ mục HNSW vector search cosine distance
CREATE INDEX idx_artifact_embeddings_hnsw ON artifact_embeddings USING hnsw (embedding vector_cosine_ops);

-- ============================================================================
-- PHÂN VÙNG 6: CHATBOT, NHẬP VAI & SỔ TAY HỌC TẬP (GENAI & ROLEPLAY)
-- ============================================================================

-- Bảng 20 (Chính): historical_characters
CREATE TABLE historical_characters (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(100) NOT NULL,
    title VARCHAR(150) NOT NULL,
    era VARCHAR(100) NOT NULL,
    avatar_url VARCHAR(255),
    voice_id VARCHAR(50),
    system_prompt TEXT NOT NULL,
    knowledge_context_markdown TEXT NOT NULL,
    is_active BOOLEAN DEFAULT TRUE
);

-- Bảng 21 (Chính): chat_conversations
CREATE TABLE chat_conversations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    character_id UUID REFERENCES historical_characters(id) ON DELETE SET NULL,
    conversation_type VARCHAR(30) NOT NULL CHECK (conversation_type IN ('ROLEPLAY', 'TUTOR_QA', 'TEACHER_ASSISTANT')),
    classroom_id UUID REFERENCES classrooms(id) ON DELETE SET NULL,
    title VARCHAR(200),
    is_voice_enabled BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_chat_conv_user ON chat_conversations(user_id);

-- Bảng 22 (Phụ): chat_messages
CREATE TABLE chat_messages (
    id BIGSERIAL PRIMARY KEY,
    conversation_id UUID NOT NULL REFERENCES chat_conversations(id) ON DELETE CASCADE,
    sender_type VARCHAR(20) NOT NULL CHECK (sender_type IN ('USER', 'ASSISTANT')),
    content_text TEXT NOT NULL,
    audio_url VARCHAR(255),
    tokens_used INTEGER DEFAULT 0,
    latency_ms INTEGER,
    guardrail_status VARCHAR(20) DEFAULT 'PASSED' CHECK (guardrail_status IN ('PASSED', 'FLAGGED', 'FILTERED')),
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_chat_messages_conv ON chat_messages(conversation_id);

-- Bảng 23 (Phụ): student_study_notes
CREATE TABLE student_study_notes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    topic_id UUID REFERENCES historical_topics(id) ON DELETE SET NULL,
    title VARCHAR(200) NOT NULL,
    note_content TEXT NOT NULL,
    source_message_id BIGINT REFERENCES chat_messages(id) ON DELETE SET NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_study_notes_student ON student_study_notes(student_id);

-- ============================================================================
-- PHÂN VÙNG 7: AN TOÀN LỊCH SỬ & QUẢN TRỊ (GUARDRAILS & AUDIT)
-- ============================================================================

-- Bảng 24 (Chính): guardrail_rules
CREATE TABLE guardrail_rules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    rule_name VARCHAR(150) NOT NULL,
    category VARCHAR(50) NOT NULL CHECK (category IN ('HISTORICAL_FACT', 'TONE_RESPECT', 'CURRICULUM_COMPLIANCE')),
    canonical_source TEXT NOT NULL,
    regex_pattern VARCHAR(255),
    action_on_violation VARCHAR(30) DEFAULT 'BLOCK_AND_FALLBACK' CHECK (action_on_violation IN ('BLOCK_AND_FALLBACK', 'LOG_WARNING')),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Bảng 25 (Chính): ai_model_configs
CREATE TABLE ai_model_configs (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    provider_name VARCHAR(50) NOT NULL CHECK (provider_name IN ('OPENAI', 'GOOGLE_VERTEX', 'OLLAMA_LOCAL', 'HUGGINGFACE')),
    model_type VARCHAR(30) NOT NULL CHECK (model_type IN ('LLM_CHAT', 'VISION_MULTIMODAL', 'SPEECH_TO_TEXT', 'TEXT_TO_SPEECH')),
    model_identifier VARCHAR(100) NOT NULL,
    api_key_encrypted VARCHAR(255),
    temperature FLOAT DEFAULT 0.2 CHECK (temperature >= 0.0 AND temperature <= 1.0),
    max_tokens INTEGER DEFAULT 1000,
    is_default BOOLEAN DEFAULT FALSE,
    updated_at TIMESTAMPTZ DEFAULT NOW()
);

-- Bảng 26 (Phụ): system_audit_logs
CREATE TABLE system_audit_logs (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL,
    endpoint VARCHAR(200) NOT NULL,
    ip_address VARCHAR(50),
    response_time_ms INTEGER NOT NULL,
    status_code INTEGER NOT NULL,
    error_message TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX idx_audit_logs_action ON system_audit_logs(action);
CREATE INDEX idx_audit_logs_created_at ON system_audit_logs(created_at);
```

---

## 6. CHƯƠNG 6: KẾT LUẬN & ĐỊNH HƯỚNG BƯỚC TIẾP THEO

Tài liệu Thiết kế Cơ sở Dữ liệu và Kiến trúc Knowledge Graph Tuần 2 đã hoàn thành toàn diện:
1. **Rõ ràng cấu trúc 26 bảng:** Gồm **13 Bảng chính** và **13 Bảng phụ** phân chia theo 7 phân vùng nghiệp vụ trực quan, phục vụ chặt chẽ 3 nhóm tác nhân con người (**Học sinh, Giáo viên, Quản trị viên**) và các chức năng đã quy định tại SRS Tuần 1.
2. **Chuẩn hóa công nghệ hiện đại:** Tích hợp cả CSDL quan hệ chuẩn 3NF (PostgreSQL), mô hình đồ thị có hướng không chu trình (DAG cho Cây sự kiện) và chỉ mục vector đa phương thức (pgvector với thuật toán HNSW cho tính năng quét camera).
3. **Mã nguồn DDL thực thi sẵn:** Có đầy đủ khóa chính, khóa ngoại, ràng buộc CHECK, chỉ mục và chú thích rõ ràng.

Tài liệu này là nền tảng kỹ thuật vững chắc để bước sang **Tuần 3: Thiết lập Monorepo, Cấu hình Docker Infrastructure và Nạp Dữ liệu Mẫu (Seed Data)**.
