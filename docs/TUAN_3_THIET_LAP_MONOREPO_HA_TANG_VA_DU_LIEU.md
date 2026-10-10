# TÀI LIỆU TUẦN 3: THIẾT LẬP MONOREPO, HẠ TẦNG PHÂN TÁN (DOCKER) & SỐ HÓA DỮ LIỆU LỊCH SỬ VIỆT NAM
*(Tài liệu Kỹ thuật Kiến trúc & Triển khai Hệ thống Đồ án Tốt nghiệp PTIT)*

**HỌC VIỆN CÔNG NGHỆ BƯU CHÍNH VIỄN THÔNG (PTIT)**  
**KHOA CÔNG NGHỆ THÔNG TIN**  
**ĐỀ TÀI:** *Xây dựng hệ thống học tập thích ứng môn Lịch sử Việt Nam sử dụng mô hình học sâu và kiến trúc phân tán Microservices/Micro-frontends để đánh giá quá trình học*

---

## MỤC LỤC
1. [CHƯƠNG 1: TỔNG QUAN MỤC TIÊU & NHIỆM VỤ TUẦN 3](#1-chương-1-tổng-quan-mục-tiêu--nhiệm-vụ-tuần-3)
2. [CHƯƠNG 2: THIẾT KẾ KIẾN TRÚC MONOREPO & HẠ TẦNG PHÂN TÁN](#2-chương-2-thiết-kế-kiến-trúc-monorepo--hạ-tầng-phân-tán)
   - [2.1. Cấu trúc thư mục Monorepo chuẩn công nghiệp](#21-cấu-trúc-thư-mục-monorepo-chuẩn-công-nghiệp)
   - [2.2. Kiến trúc Hạ tầng Docker Compose & Cổng kết nối](#22-kiến-trúc-hạ-tầng-docker-compose--cổng-kết-nối)
3. [CHƯƠNG 3: THIẾT KẾ BACKEND SERVICES (FASTAPI, POSTGRESQL, REDIS, CELERY)](#3-chương-3-thiết-kế-backend-services-fastapi-postgresql-redis-celery)
   - [3.1. Dịch vụ Lõi (Core Service - FastAPI :8000)](#31-dịch-vụ-lõi-core-service---fastapi-8000)
   - [3.2. Dịch vụ AI & Deep Learning Engine (AI Service - FastAPI :8001)](#32-dịch-vụ-ai--deep-learning-engine-ai-service---fastapi-8001)
   - [3.3. Hàng đợi tác vụ Celery & Caching Redis](#33-hàng-đợi-tác-vụ-celery--caching-redis)
4. [CHƯƠNG 4: THIẾT KẾ KIẾN TRÚC MICRO-FRONTENDS (VITE + MODULE FEDERATION)](#4-chương-4-thiết-kế-kiến-trúc-micro-frontends-vite--module-federation)
   - [4.1. Ứng dụng Host Shell (`apps/shell` :3000)](#41-ứng-dụng-host-shell-appsshell-3000)
   - [4.2. Remote MFE Học sinh (`apps/mfe-portal` :3001)](#42-remote-mfe-học-sinh-appsmfe-portal-3001)
   - [4.3. Remote MFE Giáo viên (`apps/mfe-teacher` :3002)](#43-remote-mfe-giáo-viên-appsmfe-teacher-3002)
   - [4.4. Remote MFE Quản trị viên (`apps/mfe-admin` :3003)](#44-remote-mfe-quản-trị-viên-appsmfe-admin-3003)
5. [CHƯƠNG 5: THU THẬP & SỐ HÓA DỮ LIỆU LỊCH SỬ VIỆT NAM (DATASET SEEDING)](#5-chương-5-thu-thập--số-hóa-dữ-liệu-lịch-sử-việt-nam-dataset-seeding)
   - [5.1. Cây tri thức Lịch sử 2 giai đoạn kháng chiến (1945–1954 và 1954–1975)](#51-cây-tri-thức-lịch-sử-2-giai-đoạn-kháng-chiến-19451954-và-19541975)
   - [5.2. Ngân hàng câu hỏi trắc nghiệm chuẩn hóa phân tầng IRT (120 câu)](#52-ngân-hàng-câu-hỏi-trắc-nghiệm-chuẩn-hóa-phân-tầng-irt-120-câu)
   - [5.3. Tư liệu hiện vật lịch sử (Visual RAG) & Nhân vật nhập vai (Personas)](#53-tư-liệu-hiện-vật-lịch-sử-visual-rag--nhân-vật-nhập-vai-personas)
6. [CHƯƠNG 6: HƯỚNG DẪN CÀI ĐẶT & VẬN HÀNH (DEVELOPER MANUAL)](#6-chương-6-hướng-dẫn-cài-đặt--vận-hành-developer-manual)

---

## 1. CHƯƠNG 1: TỔNG QUAN MỤC TIÊU & NHIỆM VỤ TUẦN 3

### 1.1. Bối cảnh & Mục tiêu
Tiếp nối kết quả phân tích yêu cầu tại **Tuần 1 (SRS & Use Case)** và chuẩn hóa dữ liệu tại **Tuần 2 (CSDL 26 bảng & Knowledge Graph ERD)**, **Tuần 3** đóng vai trò thiết lập nền móng kỹ thuật và công nghệ (Foundation & Scaffolding) cho toàn bộ dự án.

Mục tiêu cụ thể của Tuần 3:
1. **Thiết lập cấu trúc Monorepo thống nhất:** Tích hợp cả Backend (Python/FastAPI) và Frontend (React/TypeScript Micro-frontends) vào một cấu trúc quản lý tập trung, có quy chuẩn chia sẻ thư viện dùng chung.
2. **Khởi tạo hệ thống hạ tầng phân tán (Containerized Infrastructure):** Định nghĩa toàn bộ môi trường chạy bằng Docker và Docker Compose bao gồm: Cơ sở dữ liệu PostgreSQL 16 (tích hợp extension `pgvector`), Redis 7 (Cache và Message Broker), Celery Worker (xử lý nền phi đồng bộ), Core API Service và AI Engine Service.
3. **Thiết lập khung kiến trúc Micro-frontends (MFE):** Triển khai mô hình Shell/Container kết hợp Module Federation điều hướng 3 ứng dụng phân hệ độc lập: Học sinh (`mfe-portal`), Giáo viên (`mfe-teacher`) và Quản trị viên (`mfe-admin`).
4. **Biên soạn & Số hóa Bộ Dữ liệu Lịch sử mẫu (Seed Dataset):** Xây dựng bộ dữ liệu đầy đủ bao gồm các thời kỳ lịch sử lớn, các sự kiện/bài học liên kết nhân quả (DAG), 120 câu hỏi trắc nghiệm có đầy đủ tham số năng lực IRT ($a, b, c$), tư liệu hiện vật phục vụ Visual RAG và danh mục nhân vật lịch sử nhập vai.

---

## 2. CHƯƠNG 2: THIẾT KẾ KIẾN TRÚC MONOREPO & HẠ TẦNG PHÂN TÁN

### 2.1. Cấu trúc thư mục Monorepo chuẩn công nghiệp

```
adaptive-history-dl/
├── docker-compose.yml              # Cấu hình khởi chạy toàn bộ hệ thống bằng 1 lệnh
├── docker-compose.override.yml     # Cấu hình override cho môi trường local development
├── .env.example                    # File biến môi trường mẫu
├── README.md                       # Hướng dẫn tổng quan dự án
├── Makefile                        # Phím tắt điều khiển (build, run, seed, migrate)
│
├── services/                       # BACKEND MICROSERVICES
│   ├── core-service/               # Dịch vụ nghiệp vụ chính (Port 8000)
│   │   ├── Dockerfile
│   │   ├── pyproject.toml / requirements.txt
│   │   ├── alembic/                # Database Migrations
│   │   └── src/
│   │       ├── main.py             # Entrypoint FastAPI
│   │       ├── api/                # Router v1 (auth, classrooms, topics, cat, assignments)
│   │       ├── core/               # Config, Security (JWT/BCrypt), Database Session
│   │       ├── models/             # SQLAlchemy ORM Models (26 bảng Tuần 2)
│   │       ├── schemas/            # Pydantic Schemas (Request/Response DTO)
│   │       ├── services/           # Business Logic Layer
│   │       └── workers/            # Celery Worker Tasks (Gom log, tính toán nền)
│   │
│   ├── ai-engine/                  # Dịch vụ Trí tuệ nhân tạo & Deep Learning (Port 8001)
│   │   ├── Dockerfile
│   │   ├── requirements.txt
│   │   └── src/
│   │       ├── main.py             # FastAPI cho AI Engine
│   │       ├── irt/                # Thuật toán Item Response Theory (CAT Engine)
│   │       ├── kt_models/          # Mô hình Deep Knowledge Tracing (GKT & SAKT)
│   │       ├── vision/             # Module xử lý Visual RAG (CLIP / Qwen2-VL Embeddings)
│   │       └── guardrails/         # Bộ kiểm duyệt an toàn nội dung lịch sử
│   │
│   └── api-gateway/                # Reverse Proxy & Routing (Nginx / Gateway)
│       ├── nginx.conf
│       └── Dockerfile
│
├── apps/                           # FRONTEND MICRO-FRONTENDS (React + Vite)
│   ├── shell/                      # Ứng dụng Host / Shell Container (Port 3000)
│   │   ├── package.json
│   │   ├── vite.config.ts          # Cấu hình Module Federation Host
│   │   └── src/                    # Layout chung, Navbar, Topbar, Auth Context, Routing
│   │
│   ├── mfe-portal/                 # Phân hệ Học sinh (Remote MFE - Port 3001)
│   │   ├── package.json
│   │   ├── vite.config.ts          # Expose: './PortalApp'
│   │   └── src/                    # Cây tri thức React Flow, Làm bài CAT, Quét Camera, Chatbot
│   │
│   ├── mfe-teacher/                # Phân hệ Giáo viên (Remote MFE - Port 3002)
│   │   ├── package.json
│   │   ├── vite.config.ts          # Expose: './TeacherApp'
│   │   └── src/                    # Vẽ DAG sự kiện, Ngân hàng câu hỏi, Heatmap lớp, Giao bài
│   │
│   └── mfe-admin/                  # Phân hệ Quản trị viên (Remote MFE - Port 3003)
│       ├── package.json
│       ├── vite.config.ts          # Expose: './AdminApp'
│       └── src/                    # Quản lý Users/RBAC, Audit Logs, Cài đặt Guardrails
│
├── packages/                       # THƯ VIỆN DÙNG CHUNG (SHARED PACKAGES)
│   ├── shared-types/               # TypeScript interfaces dùng chung cho 4 MFEs
│   └── shared-ui/                  # UI Components thư viện dùng chung (Button, Modal, Toast)
│
├── data/                           # DỮ LIỆU SỐ HÓA & SEEDING
│   └── seed/
│       ├── 01_users_and_roles.json
│       ├── 02_historical_periods.json
│       ├── 03_historical_topics.json
│       ├── 04_topic_relations.json
│       ├── 05_questions_and_options.json
│       ├── 06_historical_artifacts.json
│       └── 07_historical_personas.json
│
├── scripts/                        # KỊCH BẢN VẬN HÀNH & TIỆN ÍCH
│   ├── seed_database.py            # Nạp toàn bộ dữ liệu mẫu vào PostgreSQL
│   ├── export_tuan1_docx.py
│   ├── export_tuan2_full_docx.py
│   └── export_tuan3_docx.py
│
└── docs/                           # TÀI LIỆU DỰ ÁN (TUẦN 1 -> 12)
```

---

### 2.2. Kiến trúc Hạ tầng Docker Compose & Cổng kết nối

Toàn bộ hệ sinh thái dịch vụ được đóng gói độc lập trong các Docker containers, kết nối với nhau qua mạng nội bộ ảo `adaptive-history-net`:

| Tên Service | Image / Base | Cổng nội bộ | Cổng Public (Host) | Nhiệm vụ chính |
| :--- | :--- | :---: | :---: | :--- |
| `postgres` | `pgvector/pgvector:pg16` | 5432 | **5432** | CSDL quan hệ chính lưu 26 bảng dữ liệu + mở rộng vector 512/1024d |
| `redis` | `redis:7-alpine` | 6379 | **6379** | In-memory Cache & Message Broker trung chuyển tác vụ cho Celery |
| `core-service` | Python 3.11 / FastAPI | 8000 | **8000** | Backend nghiệp vụ chính (Auth, Cây bài học, CAT test, Giao bài, Audit) |
| `celery-worker` | Python 3.11 / Celery | - | - | Worker nền: gom tương tác học sinh thành tensor batch, tính điểm |
| `ai-engine` | Python 3.11 / PyTorch | 8001 | **8001** | Microservice AI: IRT Engine, Deep Knowledge Tracing, Vector Search |
| `shell` | Node.js 20 / Vite | 3000 | **3000** | Frontend Host Shell (cổng vào giao diện chính của người dùng) |
| `mfe-portal` | Node.js 20 / Vite | 3001 | **3001** | Micro-frontend cho Học sinh (chạy độc lập hoặc nạp vào Shell) |
| `mfe-teacher` | Node.js 20 / Vite | 3002 | **3002** | Micro-frontend cho Giáo viên |
| `mfe-admin` | Node.js 20 / Vite | 3003 | **3003** | Micro-frontend cho Quản trị viên |

---

## 3. CHƯƠNG 3: THIẾT KẾ BACKEND SERVICES (FASTAPI, POSTGRESQL, REDIS, CELERY)

### 3.1. Dịch vụ Lõi (Core Service - FastAPI :8000)
- **Framework:** FastAPI với Async Engine (`asyncpg` + `SQLAlchemy 2.0`).
- **Authentication & Authorization:**
  - Chuẩn JWT (JSON Web Token) bất đối xứng với cơ chế **Access Token** ngắn hạn (15 phút) và **Refresh Token** dài hạn (7 ngày lưu trong bảng `user_refresh_tokens`).
  - Phân quyền RBAC qua Middleware và FastAPI Dependencies (`require_role(["STUDENT", "TEACHER", "ADMIN"])`).
- **RESTful API Endpoints chính:**
  - `/api/v1/auth`: Đăng ký, Đăng nhập, Làm mới Token, Lấy thông tin cá nhân.
  - `/api/v1/classrooms`: Quản lý lớp học, thêm học sinh vào lớp theo mã lớp.
  - `/api/v1/topics`: Lấy cây tri thức (Nodes & Edges) có phân cấp theo thời kỳ.
  - `/api/v1/cat`: Khởi tạo phiên thi thích ứng, nộp câu trả lời, nhận câu hỏi thích ứng tiếp theo, hoàn thành và nhận kết quả.
  - `/api/v1/assignments`: Giáo viên giao bài phân hóa cho học sinh yếu, học sinh nhận bài tập cá nhân.
  - `/api/v1/chat`: Tương tác hỏi đáp trợ lý lịch sử và nhân vật nhập vai.

### 3.2. Dịch vụ AI & Deep Learning Engine (AI Service - FastAPI :8001)
- **CAT Engine (Item Response Theory):**
  - Cài đặt mô hình Logistic 3 tham số (3PL):
    $$P_i(\theta) = c_i + \frac{1 - c_i}{1 + e^{-1.7 a_i (\theta - b_i)}}$$
  - Thuật toán ước lượng năng lực tức thời $\theta$ bằng phương pháp Hợp lý cực đại (MLE) hoặc Ước lượng Bayes EAP (Expected A Posteriori).
  - Thuật toán lựa chọn câu hỏi kế tiếp theo Hàm thông tin Fisher tối đa:
    $$I_i(\theta) = \frac{(P'_i(\theta))^2}{P_i(\theta)(1 - P_i(\theta))}$$
- **Knowledge Tracing (GKT & SAKT Service Skeleton):**
  - Cung cấp API nhận batch tương tác dạng ma trận tensor `[batch_size, seq_len, 2]` để dự báo xác suất làm đúng các câu hỏi tiếp theo và tính điểm thành thạo của từng node kiến thức.
- **Visual RAG & Vector Search:**
  - Tích hợp chuẩn giao tiếp với `pgvector` thực hiện tìm kiếm ảnh tư liệu theo độ tương đồng Cosine:
    $$\text{Cosine Similarity} = \frac{\mathbf{u} \cdot \mathbf{v}}{\|\mathbf{u}\| \|\mathbf{v}\|}$$

### 3.3. Hàng đợi tác vụ Celery & Caching Redis
- **Celery Tasks:**
  - `task_log_user_interaction`: Ghi nhận tức thời và bất đồng bộ từng cú click trả lời câu hỏi vào bảng `user_interactions`.
  - `task_recalculate_student_mastery`: Sau khi học sinh hoàn thành bài test CAT, worker tự động gom toàn bộ lịch sử làm bài để chạy suy luận AI cập nhật bảng `student_topic_mastery`.
  - `task_generate_remedial_package`: Khi chỉ số hiểu bài dưới $60\%$, tự động tạo gói ôn tập 3 phút vào bảng `remedial_packages`.
- **Redis Cache:**
  - Cache cấu trúc Đồ thị cây tri thức (`historical_topics` + `topic_relations`) với TTL 1 giờ để giảm tải tối đa cho PostgreSQL khi hàng ngàn học sinh cùng mở bản đồ.

---

## 4. CHƯƠNG 4: THIẾT KẾ KIẾN TRÚC MICRO-FRONTENDS (VITE + MODULE FEDERATION)

### 4.1. Ứng dụng Host Shell (`apps/shell` :3000)
- Đóng vai trò là **Application Shell** bao bọc toàn bộ hệ thống:
  - Cung cấp thanh điều hướng trên cùng (Topbar), thanh bên (Sidebar), bộ chọn vai trò và Avatar người dùng.
  - Quản lý trạng thái xác thực toàn cục (Global Auth State via Zustand/Context API) và truyền thông tin người dùng xuống các remote app.
  - Sử dụng `@originjs/vite-plugin-federation` để import động các ứng dụng con tại runtime mà không cần build lại toàn bộ hệ thống khi một module con thay đổi.

### 4.2. Remote MFE Học sinh (`apps/mfe-portal` :3001)
- Phân hệ dành riêng cho Học sinh, bao gồm 4 màn hình cốt lõi:
  1. **Interactive Knowledge Map:** Render cây sự kiện Lịch sử bằng React Flow với các node đổi màu thời gian thực (Xanh lá, Vàng, Đỏ, Xám).
  2. **Adaptive CAT Exam Room:** Màn hình làm bài trắc nghiệm thích ứng tương tác từng câu một, hiển thị tiến độ và độ khó động.
  3. **Visual RAG Camera Scanner:** Giao diện quét ảnh tư liệu lịch sử qua Webcam/Camera thiết bị kèm trình phát audio thuyết minh.
  4. **Historical Roleplay Chatbot:** Khung chat đàm thoại text & voice cùng các vị anh hùng dân tộc.

### 4.3. Remote MFE Giáo viên (`apps/mfe-teacher` :3002)
- Phân hệ dành cho Giáo viên:
  1. **Knowledge Graph Editor:** Giao diện kéo thả thêm nút bài học lịch sử, nối cung quan hệ nhân quả/tiên quyết (DAG Builder).
  2. **Question Bank Manager:** Quản lý ngân hàng câu hỏi phân tầng 3 mức độ (Dễ, Vừa, Khó) và cấu hình tham số IRT.
  3. **Classroom Heatmap Dashboard:** Bản đồ nhiệt hiển thị tỷ lệ hiểu bài của từng học sinh và của toàn lớp học.
  4. **GenAI Route & Exam Creator:** Trợ lý nhập prompt yêu cầu tự động soạn đề và nút "1-Click Giao bài".

### 4.4. Remote MFE Quản trị viên (`apps/mfe-admin` :3003)
- Phân hệ quản trị kỹ thuật:
  1. **User & RBAC Manager:** Bảng phân quyền, khóa tài khoản, cấp vai trò.
  2. **Audit Logs & Metrics:** Biểu đồ giám sát tải hệ thống, số lượng phiên thi CAT, độ chính xác dự báo AI.
  3. **Guardrails & Content Safety:** Bảng thiết lập từ khóa cấm, quy tắc chống xuyên tạc lịch sử và giám sát nhật ký vi phạm Prompt Injection.

---

## 5. CHƯƠNG 5: THU THẬP & SỐ HÓA DỮ LIỆU LỊCH SỬ VIỆT NAM (DATASET SEEDING)

### 5.1. Cây tri thức Lịch sử 2 giai đoạn kháng chiến (1945–1954 và 1954–1975)
Bộ dữ liệu chuẩn hóa gồm 2 Thời kỳ lớn và 16 Chủ đề/Sự kiện trọng điểm liên kết chặt chẽ theo quan hệ nhân quả (DAG):

```mermaid
graph TD
    %% Giai đoạn Kháng chiến chống Pháp
    P1[Thời kỳ Kháng chiến chống Pháp 1945-1954] --> T1[Cách mạng Tháng Tám 1945]
    T1 --> T2[Kháng chiến toàn quốc bùng nổ 1946]
    T2 --> T3[Chiến dịch Việt Bắc Thu - Đông 1947]
    T3 --> T4[Chiến dịch Biên giới Thu - Đông 1950]
    T4 --> T5[Chiến dịch Tây Bắc 1952]
    T4 --> T6[Kế hoạch Nava của Pháp 1953]
    T5 --> T7[Chiến dịch Điện Biên Phủ 1954]
    T6 --> T7
    T7 --> T8[Hiệp định Genève 1954]

    %% Giai đoạn Kháng chiến chống Mỹ
    P2[Thời kỳ Kháng chiến chống Mỹ 1954-1975] --> T9[Phong trào Đồng Khởi 1959-1960]
    T9 --> T10[Chiến thắng Ấp Bắc 1963]
    T10 --> T11[Đánh bại Chiến tranh Đặc biệt 1961-1965]
    T11 --> T12[Tổng tiến công Tết Mậu Thân 1968]
    T12 --> T13[Chiến dịch Điện Biên Phủ trên không 1972]
    T13 --> T14[Hiệp định Paris 1973]
    T14 --> T15[Chiến dịch Tây Nguyên 1975]
    T15 --> T16[Chiến dịch Hồ Chí Minh lịch sử 1975]
```

### 5.2. Ngân hàng câu hỏi trắc nghiệm chuẩn hóa phân tầng IRT (120 câu)
- 120 câu hỏi trắc nghiệm được phân bổ đều cho 16 sự kiện/chủ đề (trung bình 7-8 câu/chủ đề).
- Mỗi câu hỏi bao gồm đầy đủ 4 phương án lựa chọn, lời giải thích chi tiết, nguồn tham chiếu SGK và các tham số IRT chuẩn:
  - **Độ khó ($b \in [-3.0, +3.0]$):**
    - Mức Nhận biết (Dễ): $b \in [-2.0, -0.5]$
    - Mức Thông hiểu (Vừa): $b \in [-0.4, +0.8]$
    - Mức Vận dụng / Vận dụng cao (Khó): $b \in [+0.9, +2.5]$
  - **Độ phân biệt ($a \in [0.5, 2.5]$):** Đo lường khả năng phân hóa giữa học sinh khá giỏi và học sinh yếu.
  - **Độ đoán mò ($c \in [0.2, 0.25]$):** Tỷ lệ đoán mò ngẫu nhiên trong trắc nghiệm 4 đáp án.

### 5.3. Tư liệu hiện vật lịch sử (Visual RAG) & Nhân vật nhập vai (Personas)
- **Tư liệu hiện vật lịch sử phục vụ quét Camera:**
  1. *Xe tăng 390 húc đổ cổng Dinh Độc Lập (30/4/1975)*
  2. *Hầm chỉ huy tướng De Castries tại Điện Biên Phủ (1954)*
  3. *Khẩu pháo cao xạ 37mm của anh hùng Tô Vĩnh Diện*
  4. *Địa đạo Củ Chi - Vùng đất thép thành đồng*
  5. *Tàu không số trên Đường Hồ Chí Minh trên biển*
  6. *Chiếc gậy Trường Sơn của anh hùng hành quân*
- **Danh mục nhân vật lịch sử nhập vai (Historical Personas):**
  1. *Chủ tịch Hồ Chí Minh (Giọng điệu ấm áp, kêu gọi toàn quốc kháng chiến, tư tưởng độc lập tự do)*
  2. *Đại tướng Võ Nguyên Giáp (Vị tướng cầm quân tài ba, phân tích chiến thuật "Đánh chắc tiến chắc" tại Điện Biên Phủ)*
  3. *Anh hùng Bế Văn Đàn (Tấm gương lấy thân mình làm giá súng)*
  4. *Anh hùng Tô Vĩnh Diện (Gương hy sinh chèn lưng cứu pháo trên đèo)*
  5. *Nữ anh hùng Võ Thị Sáu (Ý chí kiên trung của nữ chiến sĩ Đất Đỏ)*

---

## 6. CHƯƠNG 6: HƯỚNG DẪN CÀI ĐẶT & VẬN HÀNH (DEVELOPER MANUAL)

### 6.1. Yêu cầu Tiền đề (Prerequisites)
- Docker Desktop version $\ge 24.0$ & Docker Compose version $\ge 2.20$.
- Python 3.11 hoặc 3.12 (khuyến nghị chạy qua môi trường ảo venv hoặc container).
- Node.js version $\ge 20.0$ và npm / pnpm.

### 6.2. Khởi chạy toàn bộ hệ thống bằng Docker Compose (1-Click Startup)
Chỉ với một câu lệnh duy nhất tại thư mục gốc:

```bash
docker compose up -d --build
```

Kiểm tra trạng thái các container:
```bash
docker compose ps
```

### 6.3. Nạp dữ liệu mẫu vào Cơ sở dữ liệu (Seed Data)
Sau khi PostgreSQL khởi động thành công, chạy lệnh:
```bash
python scripts/seed_database.py
```
Toàn bộ 16 chủ đề, các cung quan hệ DAG, 120 câu hỏi IRT, tài khoản mẫu cho 3 nhóm người dùng và kho hiện vật sẽ được tự động ghi vào CSDL.

### 6.4. Các địa chỉ truy cập dịch vụ (Endpoints)
- **Cổng Học sinh / Portal Shell:** `http://localhost:3000`
- **Tài liệu Swagger API Core Service:** `http://localhost:8000/docs`
- **Tài liệu Swagger API AI Engine:** `http://localhost:8001/docs`
- **PostgreSQL Database:** `localhost:5432` (User: `adaptive_admin`, DB: `adaptive_history_db`)
- **Redis Cache & Queue:** `localhost:6379`
