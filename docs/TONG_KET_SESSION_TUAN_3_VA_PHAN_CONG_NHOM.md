# BẢN TỔNG KẾT TRIỂN KHAI TUẦN 3, MA TRẬN INPUT/OUTPUT & KẾ HOẠCH PHÂN CÔNG NHÓM 3 NGƯỜI
*(Mô hình Phân công Full-Stack End-to-End & Checklist Tự thực hiện dành cho Nhóm Sinh viên Đồ án PTIT)*

**HỌC VIỆN CÔNG NGHỆ BƯU CHÍNH VIỄN THÔNG (PTIT)**  
**KHOA CÔNG NGHỆ THÔNG TIN**  
**ĐỀ TÀI:** *Xây dựng hệ thống học tập thích ứng môn Lịch sử Việt Nam sử dụng mô hình học sâu và kiến trúc phân tán Microservices/Micro-frontends để đánh giá quá trình học*

---

## MỤC LỤC
1. [PHẦN 1: TỔNG HỢP TOÀN DIỆN CÔNG VIỆC ĐÃ HOÀN THÀNH CHO TUẦN 3](#phần-1-tổng-hợp-toàn-diện-công-việc-đã-hoàn-thành-cho-tuần-3)
2. [PHẦN 2: BẢNG ĐẶC TẢ INPUT VÀ OUTPUT CỦA TUẦN 3](#phần-2-bảng-đặc-tả-input-và-output-của-tuần-3)
3. [PHẦN 3: PHƯƠNG ÁN PHÂN CHIA CÔNG VIỆC CHO NHÓM 3 NGƯỜI (FULL-STACK END-TO-END)](#phần-3-phương-án-phân-chia-công-việc-cho-nhóm-3-người-full-stack-end-to-end)
4. [PHẦN 4: CHECKLIST NHỮNG VIỆC NHÓM PHẢI TỰ THỰC HIỆN NGAY TRONG TUẦN 3](#phần-4-checklist-những-việc-nhóm-phải-tự-thực-hiện-ngay-trong-tuần-3)
5. [PHẦN 5: QUY CHUẨN GIT FLOW & KẾ HOẠCH BƯỚC SANG TUẦN 4](#phần-5-quy-chuẩn-git-flow--kế-hoạch-bước-sang-tuần-4)

---

## PHẦN 1: TỔNG HỢP TOÀN DIỆN CÔNG VIỆC ĐÃ HOÀN THÀNH CHO TUẦN 3

Trong session làm việc này, toàn bộ khối lượng nền móng hạ tầng (System Foundation & Scaffolding) của Tuần 3 đã được xây dựng hoàn thiện:

### 1.1. Hồ sơ Tài liệu Kỹ thuật Tuần 3
- 📄 [TUAN_3_THIET_LAP_MONOREPO_HA_TANG_VA_DU_LIEU.docx](file:///d:/HUNG/adaptive-history-dl/docs/TUAN_3_THIET_LAP_MONOREPO_HA_TANG_VA_DU_LIEU.docx): Báo cáo Word chuẩn thể thức đồ án PTIT (~60KB), đầy đủ trang bìa, mục lục, bảng biểu kiến trúc phân tán và hướng dẫn vận hành.
- 📘 [TUAN_3_THIET_LAP_MONOREPO_HA_TANG_VA_DU_LIEU.md](file:///d:/HUNG/adaptive-history-dl/docs/TUAN_3_THIET_LAP_MONOREPO_HA_TANG_VA_DU_LIEU.md): Bản đặc tả Markdown chi tiết lưu trữ trong repository.
- 📅 Cập nhật [KE_HOACH_TIEN_DO_12_TUAN.md](file:///d:/HUNG/adaptive-history-dl/docs/KE_HOACH_TIEN_DO_12_TUAN.md): Bổ sung chiến lược **Triển khai Production Cloud VPS & CI/CD** tại Tuần 10 và **Bảo vệ Song hành (Live Production URL + Offline Local Backup)** tại Tuần 12.
- 📚 [CAM_NANG_SO_HOA_DU_LIEU_SGK_VA_TRAINING_AI.md](file:///d:/HUNG/adaptive-history-dl/docs/CAM_NANG_SO_HOA_DU_LIEU_SGK_VA_TRAINING_AI.md): Hướng dẫn trích xuất SGK Lịch sử 12 BGD&ĐT, tạo semantic chunks và đưa vào 4 mô hình AI.

### 1.2. Hạ tầng Docker & CSDL Phân tán
- [docker-compose.yml](file:///d:/HUNG/adaptive-history-dl/docker-compose.yml) & [.env.example](file:///d:/HUNG/adaptive-history-dl/.env.example): Tích hợp 6 dịch vụ đồng bộ:
  1. `postgres`: PostgreSQL 16 + PostGIS 3.4 + pgvector v0.7.0 (Port 5432).
  2. `redis`: Redis 7 alpine làm Cache và Message Broker (Port 6379).
  3. `core-service`: FastAPI Core Backend (Port 8000).
  4. `celery-worker`: Worker gom batch tương tác học tập ngầm.
  5. `ai-engine`: Microservice PyTorch + IRT + Guardrails (Port 8001).
  6. `frontend-shell`: Vite React Container (Port 3000).
- [services/database/Dockerfile](file:///d:/HUNG/adaptive-history-dl/services/database/Dockerfile): Image CSDL đa năng kết hợp cả **PostGIS (Bản đồ địa lý)** và **pgvector (AI Vector)**.
- [data/init-scripts/](file:///d:/HUNG/adaptive-history-dl/data/init-scripts/): Kịch bản tự động kích hoạt extension, tạo 26 bảng dữ liệu và nạp 162 bản ghi hạt giống ngay khi container khởi động lần đầu.
- [backup_db.ps1](file:///d:/HUNG/adaptive-history-dl/scripts/backup_db.ps1) & [backup_db.sh](file:///d:/HUNG/adaptive-history-dl/scripts/backup_db.sh): Script sao lưu dữ liệu tự động cho Windows và Linux VPS.

### 1.3. Backend Microservices
- `services/core-service/`: Đầy đủ 26 ORM entities models ([entities.py](file:///d:/HUNG/adaptive-history-dl/services/core-service/src/models/entities.py)), Pydantic DTOs, API Auth JWT, API Cây bài học Graph, API CAT Engine, Celery App background task.
- `services/ai-engine/`: Động cơ toán học IRT 3PL ([cat_engine.py](file:///d:/HUNG/adaptive-history-dl/services/ai-engine/src/irt/cat_engine.py)) chọn câu hỏi có Fisher Information lớn nhất, ước lượng năng lực Bayes EAP và bộ lọc Guardrails an toàn ([safety_checker.py](file:///d:/HUNG/adaptive-history-dl/services/ai-engine/src/guardrails/safety_checker.py)).

### 1.4. Frontend Micro-frontends (Vite + Module Federation)
- Cấu trúc Monorepo workspaces tại [package.json](file:///d:/HUNG/adaptive-history-dl/package.json) và thư viện dùng chung [shared-types/index.ts](file:///d:/HUNG/adaptive-history-dl/packages/shared-types/index.ts).
- [apps/shell/](file:///d:/HUNG/adaptive-history-dl/apps/shell): Host Container có giao diện trực quan hỗ trợ chuyển đổi tức thì 3 vai trò (Học sinh, Giáo viên, Admin) với đầy đủ màn hình preview demo.

### 1.5. Số hóa Dữ liệu Lịch sử (Seed Dataset)
- Thư mục [data/seed/](file:///d:/HUNG/adaptive-history-dl/data/seed/): 7 file JSON chuẩn hóa gồm tài khoản mẫu, 2 thời kỳ lịch sử, 16 chiến dịch DAG, ngân hàng câu hỏi IRT, tư liệu hiện vật và nhân vật nhập vai.
- [seed_database.py](file:///d:/HUNG/adaptive-history-dl/scripts/seed_database.py): Kịch bản biên dịch JSON sang [seed_data.sql](file:///d:/HUNG/adaptive-history-dl/data/seed/seed_data.sql) (162 lệnh SQL chuẩn).

---

## PHẦN 2: BẢNG ĐẶC TẢ INPUT VÀ OUTPUT CỦA TUẦN 3

```
┌───────────────────────────────────────┐
│              INPUT TUẦN 3             │
│ • SRS & Use Case 3 Actors (Tuần 1)    │
│ • Schema CSDL 26 bảng ERD (Tuần 2)    │
│ • Kiến thức SGK Lịch sử 12 (Pháp/Mỹ)  │
└──────────────────┬────────────────────┘
                   │
                   ▼  (Thực hiện Tuần 3)
┌───────────────────────────────────────┐
│             OUTPUT TUẦN 3             │
│ • Monorepo chạy được Docker Compose   │
│ • CSDL Postgres 16 (PostGIS+pgvector) │
│ • 2 Backend Microservices (:8000,:8001│
│ • Frontend Shell MFE 3 Actors (:3000) │
│ • Bộ dữ liệu hạt giống 16 sự kiện DAG │
│ • Báo cáo Word chuẩn PTIT Tuần 3      │
└───────────────────────────────────────┘
```

| Hạng mục | Đầu vào (INPUT) | Đầu ra Bàn giao (OUTPUT) |
| :--- | :--- | :--- |
| **Kiến trúc & Nghiệp vụ** | Tài liệu SRS Tuần 1 (3 Actors: Học sinh, Giáo viên, Admin) và Thiết kế ERD 26 bảng dữ liệu Tuần 2. | Khung Monorepo chia theo 3 nhóm tác nhân ở cả Backend và Micro-frontends. |
| **Môi trường & Hạ tầng** | Máy trạm cài Docker Desktop, Python 3.11+, Node.js 20+. | File `docker-compose.yml` 6 containers, volume `postgres_data`, mạng ảo `adaptive_net`. |
| **Cơ sở Dữ liệu** | Bản vẽ quan hệ đồ thị DAG và danh mục thực thể Tuần 2. | CSDL PostgreSQL 16 tích hợp **PostGIS 3.4** và **pgvector v0.7.0**, tự động tạo 26 bảng và nạp 162 bản ghi ngay khi bật. |
| **Dữ liệu Lịch sử** | Chương trình Lịch sử Việt Nam (Chống Pháp 1945–1954, Chống Mỹ 1954–1975). | Thư mục `data/seed/` và `data/init-scripts/` chứa 16 sự kiện DAG, ngân hàng câu hỏi IRT, hiện vật, nhân vật nhập vai. |
| **Tài liệu bàn giao** | Kế hoạch tiến độ 12 tuần của đồ án. | File báo cáo kỹ thuật `TUAN_3_THIET_LAP_MONOREPO_HA_TANG_VA_DU_LIEU.docx`. |

---

## PHẦN 3: PHƯƠNG ÁN PHÂN CHIA CÔNG VIỆC CHO NHÓM 3 NGƯỜI (FULL-STACK END-TO-END)

Để bảo đảm khối lượng công việc **cân bằng tuyệt đối 1:1:1** và **không để bất kỳ ai chỉ làm riêng một phần Frontend**, nhóm chia theo **3 Nhánh Tính năng Dọc (Vertical Slices / Feature Ownership)**:

```
┌────────────────────────────────────────────────────────────────────────┐
│ PHÂN CHIA FULL-STACK THEO PHÂN HỆ NGƯỜI DÙNG (CÂN BẰNG KHỐI LƯỢNG)     │
├───────────────────┬────────────────────────────┬───────────────────────┤
│ BẠN (HÙNG)        │ THÀNH VIÊN 2               │ THÀNH VIÊN 3          │
│ Full-stack S1, S2 │ Full-stack T1, T2, T3      │ Full-stack A1-A3, S4-5│
│ (Học sinh Core &  │ (Giáo viên Sư phạm &       │ (Quản trị, AI Vision, │
│  Thuật toán CAT)  │  Cây DAG, Heatmap)         │  Chatbot & Guardrails)│
└───────────────────┴────────────────────────────┴───────────────────────┘
```

### 👤 1. Bạn (Nguyễn Văn Hùng) – Full-stack Phân hệ Học sinh Core & Động cơ CAT
- **Nghiệp vụ phụ trách:** Module S1 (Bản đồ tri thức đổi màu React Flow); Module S2 (Phòng thi thích ứng CAT).
- **Trách nhiệm Backend & Thuật toán:**
  - Quản trị hạ tầng Docker Compose, CSDL PostgreSQL, Redis, biến môi trường `.env`.
  - Viết và hoàn thiện các API `/api/v1/cat/start`, `/api/v1/cat/submit` tại `services/core-service/`.
  - Làm chủ và kiểm thử thuật toán IRT 3PL tại `services/ai-engine/src/irt/cat_engine.py` (Fisher Information, Bayes EAP).
- **Trách nhiệm Frontend:**
  - Lập trình giao diện phòng thi thích ứng CAT trên `apps/mfe-portal`: Hiển thị từng câu hỏi theo độ khó động $\theta$, thanh tiến độ năng lực, nộp bài.
  - Xử lý nhận kết quả để đổi màu nút bản đồ sang 🟢 Xanh / 🟡 Vàng / 🔴 Đỏ.
- **Tỷ trọng công việc:** 35% Backend & Thuật toán IRT | 35% Frontend Portal | 30% DevOps & DB.

### 👤 2. Thành viên 2 – Full-stack Phân hệ Giáo viên (Cây DAG, Ngân hàng Đề & Heatmap)
- **Nghiệp vụ phụ trách:** Module T1 (Dựng cây sự kiện DAG); Module T2 (Ngân hàng câu hỏi IRT); Module T3 (Dashboard Heatmap lớp học).
- **Trách nhiệm Backend & Dữ liệu:**
  - Viết API CRUD chủ đề bài học, API nối cung sự kiện DAG (thuật toán Cycle Detection chống tạo vòng lặp vô tận trong đồ thị).
  - Viết API tổng hợp điểm số cả lớp thành ma trận độ hiểu bài (Heatmap Aggregator).
  - Quản lý và làm giàu ngân hàng câu hỏi SGK trong file `05_questions_and_options.json` (gán nhãn độ khó Dễ/Vừa/Khó, tham số IRT $a, b, c$).
- **Trách nhiệm Frontend:**
  - Lập trình giao diện kéo thả dựng cây sự kiện Lịch sử trên `apps/mfe-teacher`.
  - Xây dựng màn hình Dashboard Heatmap của lớp (hiển thị tỷ lệ hiểu bài Xanh/Vàng/Đỏ của từng học sinh).
- **Tỷ trọng công việc:** 40% Backend & Logic Đồ thị DAG | 35% Frontend Teacher | 25% Data Engineering.

### 👤 3. Thành viên 3 – Full-stack Quản trị, AI Đa phương tiện & An toàn (Vision, Voice, Guardrails)
- **Nghiệp vụ phụ trách:** Module A1/A2/A3 (Auth RBAC, Audit Log, Guardrails) + Module S4/S5 (Quét ảnh Camera Visual RAG, Chatbot Voice/Text nhập vai).
- **Trách nhiệm Backend & AI Engine:**
  - Quản lý microservice `services/ai-engine/`: Tích hợp bộ lọc [safety_checker.py](file:///d:/HUNG/adaptive-history-dl/services/ai-engine/src/guardrails/safety_checker.py) chống Prompt Injection và chống xuyên tạc lịch sử.
  - Viết API ghi nhận và truy vấn nhật ký kiểm toán hệ thống `system_audit_logs`.
  - Cấu hình mô hình trích xuất vector ảnh tư liệu hiện vật qua `pgvector` và tọa độ di tích qua `postgis`.
- **Trách nhiệm Frontend:**
  - Xây dựng giao diện Quản trị viên trên `apps/mfe-admin` (Bảng phân quyền người dùng, xem biểu đồ Audit log, cấu hình Guardrails).
  - Xây dựng giao diện mở Camera quét ảnh hiện vật và khung chat đàm thoại Voice/Text cùng nhân vật lịch sử.
- **Tỷ trọng công việc:** 40% AI Multimodal & Guardrails | 35% Frontend Admin & Scanner | 25% Backend API.

---

## PHẦN 4: CHECKLIST NHỮNG VIỆC NHÓM PHẢI TỰ THỰC HIỆN NGAY TRONG TUẦN 3

Dưới đây là 4 đầu việc cụ thể mà các thành viên trong nhóm cần trực tiếp bắt tay vào thực hiện:

### Checklist 1: Khởi động và Kiểm tra Môi trường trên Máy (Cả 3 người)
- [ ] Cài đặt **Docker Desktop** (bật WSL2 trên Windows).
- [ ] Chạy lệnh khởi động CSDL:
  ```powershell
  docker compose up -d postgres redis
  ```
- [ ] Dùng phần mềm **DBeaver** (hoặc tiện ích Database) kết nối vào `localhost:5432` kiểm tra:
  - Có đầy đủ 26 bảng dữ liệu chưa?
  - Bảng `historical_topics` có cột `location_geom` (PostGIS) không?
  - Bảng `artifact_embeddings` có cột `embedding` (pgvector) không?
  - Đã có sẵn tài khoản mẫu (`hocsinh1`, `giaovien1`, `admin`) chưa?

### Checklist 2: Đọc hiểu Thuật toán & Bản chất Kỹ thuật (Chuẩn bị kiến thức bảo vệ)
- [ ] **Bạn (Hùng):** Đọc kỹ [cat_engine.py](file:///d:/HUNG/adaptive-history-dl/services/ai-engine/src/irt/cat_engine.py), nắm chắc công thức 3PL IRT $P(\theta)$, hàm thông tin Fisher $I(\theta)$ và phương pháp Bayes EAP.
- [ ] **Thành viên 2:** Đọc kỹ [04_topic_relations.json](file:///d:/HUNG/adaptive-history-dl/data/seed/04_topic_relations.json), hiểu nguyên lý đồ thị có hướng DAG trong môn Lịch sử.
- [ ] **Thành viên 3:** Đọc kỹ [safety_checker.py](file:///d:/HUNG/adaptive-history-dl/services/ai-engine/src/guardrails/safety_checker.py), hiểu cơ chế chặn Prompt Injection và từ khóa cấm.

### Checklist 3: Thu thập & Bổ sung Câu hỏi từ SGK Lịch sử 12 (Data Enrichment)
- [ ] Tải bản PDF **SGK Lịch sử Lớp 12** từ cổng [hanhtrangso.nxbgd.vn](https://hanhtrangso.nxbgd.vn).
- [ ] Tải bộ **Đề thi Tốt nghiệp THPT Quốc gia môn Lịch sử** có đáp án chính thức của Bộ GD&ĐT.
- [ ] Thảo luận nhóm, biên soạn bổ sung thêm **30 – 50 câu hỏi trắc nghiệm** vào file [05_questions_and_options.json](file:///d:/HUNG/adaptive-history-dl/data/seed/05_questions_and_options.json).
- [ ] Chạy lệnh nạp dữ liệu cập nhật:
  ```powershell
  python scripts/seed_database.py
  ```

### Checklist 4: Thiết lập Git Repository & Báo cáo Tiến độ
- [ ] Đẩy toàn bộ mã nguồn hiện tại lên GitHub repository của nhóm trên nhánh `main`.
- [ ] Gửi file báo cáo [TUAN_3_THIET_LAP_MONOREPO_HA_TANG_VA_DU_LIEU.docx](file:///d:/HUNG/adaptive-history-dl/docs/TUAN_3_THIET_LAP_MONOREPO_HA_TANG_VA_DU_LIEU.docx) cho Giảng viên hướng dẫn để nghiệm thu Tuần 3.

---

## PHẦN 5: QUY CHUẨN GIT FLOW & KẾ HOẠCH BƯỚC SANG TUẦN 4

### 5.1. Quy chuẩn Nhánh Git (Git Branching Model)
Để tránh xung đột code (*conflict*), nhóm làm việc trên 3 nhánh riêng biệt:
1. `feature/student-cat-flow` (Bạn - Hùng phụ trách).
2. `feature/teacher-dag-bank` (Thành viên 2 phụ trách).
3. `feature/admin-ai-multimodal` (Thành viên 3 phụ trách).
- Khi hoàn thành một tính năng, tạo Pull Request (PR) để 2 bạn còn lại review trước khi merge vào `main`.

### 5.2. Kế hoạch Tiến độ Tuần 4
- **Mục tiêu:** Bắt đầu code chuyên sâu **Module 1 (Auth Service & RBAC)**, **Module 2 (Content & Knowledge Graph API)** và **Module 3 (Cây tri thức tương tác React Flow trên Portal Học sinh)**.
