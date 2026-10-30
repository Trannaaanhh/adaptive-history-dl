# KẾ HOẠCH TRIỂN KHAI CHI TIẾT ĐỒ ÁN TỐT NGHIỆP (12 TUẦN)

> **Cập nhật Đợt 2 (30/10/2026):** nghiệp vụ GVCN, tổ trưởng, phụ huynh đã triển khai và kiểm thử trên Docker local: 14 nhóm API, 6 nhóm hồi quy, 8 nhóm trình duyệt. Xem [biên bản Đợt 2](BIEN_BAN_NGHIEP_VU_TRUONG_LOP_DOT_2.md). Kết quả này không thay thế nghiệm thu chất lượng mô hình Tuần 6 hoặc học liệu lớp 6–12.

**HỌC VIỆN CÔNG NGHỆ BƯU CHÍNH VIỄN THÔNG (PTIT)**  
**Đề tài:** *Xây dựng hệ thống học tập thích ứng môn Lịch sử Việt Nam sử dụng mô hình học sâu và nguyên lý Microservices/Micro-frontends để đánh giá quá trình học*

---

## I. TỔNG QUAN DỰ ÁN & CÁC CỘT MỐC CHÍNH (MILESTONES)

```mermaid
gantt
    title Lộ trình 12 Tuần Triển Khai Đồ Án Tốt Nghiệp
    dateFormat  YYYY-MM-DD
    section Giai đoạn 1: Nền tảng
    Tuần 1 - Khảo sát, SRS & Use Case         :active, w1, 2026-10-06, 7d
    Tuần 2 - ERD CSDL & Knowledge Graph       :w2, after w1, 7d
    Tuần 3 - Monorepo, Infra & Dữ liệu Lịch sử:w3, after w2, 7d
    section Giai đoạn 2: Core LMS & CAT
    Tuần 4 - Module 1, 2, 3 (Auth, Graph, Map):w4, after w3, 7d
    Tuần 5 - Module 4, 5 (CAT Engine, Loggers):w5, after w4, 7d
    Tuần 6 - Module 6 (DL Engine GKT/SAKT)    :w6, after w5, 7d
    section Giai đoạn 3: Adaptive & Multimodal AI
    Tuần 7 - Module 7 (Recommendation Engine) :w7, after w6, 7d
    Tuần 8 - Module 8 (Visual RAG Qwen2-VL)   :w8, after w7, 7d
    Tuần 9 - Module 9 (AI History Tutor Text & Voice):w9, after w8, 7d
    section Giai đoạn 4: Hoàn thiện & Bảo vệ
    Tuần 10 - Tích hợp, Benchmark & Deploy Cloud  :w10, after w9, 7d
    Tuần 11 - Viết Báo cáo Đồ án Chuẩn PTIT   :w11, after w10, 7d
    Tuần 12 - Live Production Demo, Slide & Diễn tập:w12, after w11, 7d
```

### Bảng Phân Bổ 4 Giai Đoạn (Phases)
| Giai đoạn | Thời gian | Trọng tâm công việc | Kết quả bàn giao chính |
| :--- | :--- | :--- | :--- |
| **P1: Phân tích & Hạ tầng** | Tuần 1 – 3 | SRS, ERD, Monorepo Setup, Chuẩn bị Data | Tài liệu SRS, ERD schema, Repo Docker, Dataset 2–3 chương |
| **P2: Core LMS & DL Engine** | Tuần 4 – 6 | Auth, Content Graph, React Flow, CAT, GKT/SAKT | Hệ thống học & test thích ứng cơ bản, PyTorch GKT Service (:8001) |
| **P3: Thích ứng & Trải nghiệm AI**| Tuần 7 – 9 | Gợi ý học tập, Đổi màu Map, Visual RAG, Trợ lý AI Tutor | Portal thích ứng hoàn chỉnh, Nhận diện ảnh lịch sử, Trợ lý Gia sư AI Text & Voice |
| **P4: Đánh giá, Báo cáo & Demo**| Tuần 10 – 12 | Benchmark AI, Deploy Production, Báo cáo PTIT, Slide | Hệ thống Live trên Cloud, Báo cáo chuẩn PTIT, 1-Click Docker Demo, Slide bảo vệ |

---

## II. CHI TIẾT NHIỆM VỤ TỪNG TUẦN (WEEKS 1 – 12)

---

### GIAI ĐOẠN 1: KHẢO SÁT, THIẾT KẾ & THIẾT LẬP NỀN TẢNG (TUẦN 1 - 3)

#### 🟢 TUẦN 1: Khảo sát, Xác định Yêu cầu & Thiết kế Use Case (Hiện tại)
- **Mục tiêu:** Hoàn thiện tài liệu Đặc tả Yêu cầu Phần mềm (SRS) và mô hình hóa Use Case toàn bộ hệ thống chia theo 3 nhóm người dùng.
- **Nhiệm vụ cụ thể:**
  1. **Nghiên cứu tài liệu:**
     - Đọc tài liệu PTTKHT, chương trình Lịch sử Việt Nam (THPT/Đại cương).
     - Khảo sát các giải pháp tương đương: Knewton (Adaptive Engine), ASSISTments (Knowledge Tracing benchmark), VietJack (LMS tĩnh truyền thống), nền tảng VNPT UAV Platform (kinh nghiệm triển khai Microservices/MFE phân tán).
  2. **Chuẩn hóa Tác nhân (Actors) theo chuẩn UML:**
     - Hệ thống chỉ có **DUY NHẤT 3 TÁC NHÂN CON NGƯỜI (Actors):** **Học sinh (Student)**, **Giáo viên (Teacher)** và **Quản trị viên (Admin)**.
     - **Tuyệt đối KHÔNG coi AI là Actor:** Toàn bộ các thuật toán Deep Learning (GKT, SAKT), CAT Engine, Vision RAG, Chatbot đóng vai trò là **dịch vụ xử lý nội tại bên trong hệ thống (Internal Services / System Boundary)**.
  3. **Đặc tả chức năng theo 3 Phân hệ Người dùng:**
     - *Phân hệ Học sinh:* Module S1 (Bản đồ tri thức đổi màu), S2 (Bài test thích ứng CAT), S3 (Ôn tập siêu tốc 3 phút), S4 (Mở Camera quét ảnh tư liệu & nghe thuyết minh), S5 (Chatbot Text & Voice + Nhập vai nhân vật).
     - *Phân hệ Giáo viên:* Module T1 (Cây sự kiện nhân quả DAG), T2 (Ngân hàng câu hỏi Dễ/Vừa/Khó), T3 (Dashboard báo cáo & Heatmap lớp), T4 (GenAI lập lộ trình & soạn đề thi phân hóa), T5 (1-Click giao bài & Công tắc Chatbot của lớp).
     - *Phân hệ Quản trị viên:* Module A1 (Quản lý tài khoản & RBAC), A2 (Giám sát hệ thống & Audit Logs), A3 (Cài đặt Hàng rào Guardrails chống bịa đặt & Cổng kết nối AI).
  4. **Thiết kế Use Case Diagrams:**
     - Sơ đồ Use Case tổng quát toàn hệ thống (chỉ 3 Actors).
     - Sơ đồ Use Case chi tiết từng phân hệ; chuẩn hóa đánh số thứ tự các bước diễn ra (Bước 1, Bước 2, Bước 3...).
- **Sản phẩm bàn giao (Deliverables):**
  - File `docs/TUAN_1_SRS_VA_THIET_KE_USE_CASE.md` (Phiên bản Ngôn ngữ Tự nhiên – Trực quan & Dễ hiểu).
  - File báo cáo Word chuẩn PTIT: `docs/TUAN_1_SRS_VA_THIET_KE_USE_CASE.docx`.
- **Tiêu chí hoàn thành (DoD):** Tài liệu SRS được duyệt đầy đủ các phân hệ chức năng (FR) và phi chức năng (NFR), chuẩn 3 nhóm người dùng, các bước use case đánh số mạch lạc.

---

#### 🔵 TUẦN 2: Phân tích Chi tiết & Thiết kế Cơ sở Dữ liệu (CSDL) & Knowledge Graph
- **Mục tiêu:** Thiết kế CSDL quan hệ PostgreSQL, Vector Database và cấu trúc Đồ thị tri thức (Knowledge Graph) môn Lịch sử.
- **Nhiệm vụ cụ thể:**
  1. **Thiết kế ERD PostgreSQL:**
     - Bảng `users`, `roles`, `permissions`.
     - Bảng `topics` (chủ đề/tiết học), `topic_relations` (cung đồ thị: prerequisite, part-of, chronological).
     - Bảng `questions` (nội dung, đáp án, giải thích, tham số IRT: độ khó $b$, độ phân biệt $a$, độ đoán mò $c$).
     - Bảng `user_interactions` (chuỗi làm bài: question_id, is_correct, time_spent, timestamp).
     - Bảng `mastery_scores` (user_id, topic_id, score $\in [0, 1]$, updated_at).
  2. **Định nghĩa Kiến trúc Knowledge Graph Lịch sử:**
     - Mô hình hóa đồ thị có hướng (DAG): Các giai đoạn lịch sử (ví dụ: *Kháng chiến chống Pháp 1946-1954* $\rightarrow$ *Chiến dịch Việt Bắc 1947* $\rightarrow$ *Chiến dịch Biên Giới 1950* $\rightarrow$ *Chiến dịch Điện Biên Phủ 1954*).
  3. **Vẽ Sequence Diagrams cho các luồng cốt lõi:**
     - *Luồng 1:* Học sinh làm bài kiểm tra CAT $\rightarrow$ Hệ thống chọn câu hỏi thích ứng $\rightarrow$ Nộp bài.
     - *Luồng 2:* Interaction Logger ghi log $\rightarrow$ Celery Worker gom batch $\rightarrow$ DL Engine tính Mastery Score $\rightarrow$ Cập nhật màu nút trên React Flow.
- **Sản phẩm bàn giao (Deliverables):**
  - File tài liệu `docs/DATABASE_DESIGN_ERD.md` kèm mã SQL schema / Mermaid ERD.
  - Sơ đồ Sequence Diagrams tương ứng.
- **Tiêu chí hoàn thành (DoD):** Schema quan hệ đạt chuẩn 3NF, quan hệ đồ thị hỗ trợ truy vấn đệ quy hoặc traversal nhanh, có cấu trúc lưu vector embedding.

---

#### 🔵 TUẦN 3: Thiết lập Monorepo, Infrastructure & Thu thập Dữ liệu Lịch sử
- **Mục tiêu:** Xây dựng khung Monorepo hoàn chỉnh chạy được Docker, chuẩn bị dataset lịch sử chuẩn hóa.
- **Nhiệm vụ cụ thể:**
  1. **Thiết lập Backend Infrastructure:**
     - Cấu trúc thư mục Monorepo (`services/api-gateway`, `services/ai-engine`, `shared/`).
     - Khởi tạo FastAPI Core với Async SQLAlchemy + Alembic migration.
     - Cấu hình Redis Cache & Celery Task Worker.
     - File `docker-compose.yml` tích hợp Postgres, Redis, Celery, API Core.
  2. **Thiết lập Frontend Micro-frontends (Vite + Module Federation):**
     - `apps/shell`: Host application chứa Layout chung, Topbar, Navbar, State chia sẻ.
     - `apps/mfe-portal`: Remote app cho Học sinh.
     - `apps/mfe-admin`: Remote app cho Giáo viên.
     - `apps/mfe-superadmin`: Remote app cho Quản trị viên.
     - Cấu hình module federation kết nối thông suốt giữa Shell và 3 MFEs.
  3. **Thu thập & Số hóa Dữ liệu Lịch sử (2 – 3 chương tiêu biểu):**
     - Biên soạn nội dung bài học, ảnh sự kiện lịch sử có bản quyền/tư liệu mở.
     - Ngân hàng câu hỏi trắc nghiệm (khoảng 100–150 câu) có nhãn độ khó và ánh xạ vào các Topics tương ứng trong đồ thị.
- **Sản phẩm bàn giao (Deliverables):**
  - Mã nguồn Monorepo build thành công (`pnpm run dev` hoặc `docker compose up`).
  - Thư mục `data/seed/` chứa file JSON/CSV dữ liệu Lịch sử mẫu.
- **Tiêu chí hoàn thành (DoD):** MFE Shell nạp được các micro-frontend; Backend API khởi động thành công và seed được dữ liệu mẫu vào PostgreSQL.

---

### GIAI ĐOẠN 2: CORE LMS, CAT TEST & DEEP LEARNING ENGINE (TUẦN 4 - 6)

#### 🟡 TUẦN 4: Phát triển Module 1, 2, 3 (Core Services & Interactive Knowledge Map)
- **Mục tiêu:** Người dùng đăng nhập được, xem được nội dung bài học và tương tác với Cây tri thức React Flow.
- **Nhiệm vụ cụ thể:**
  1. **Module 1 (Auth Service & RBAC):**
     - API Đăng ký, Đăng nhập sử dụng JWT (Access Token + Refresh Token).
     - Phân quyền theo 3 vai trò (Student, Teacher/Admin, Superadmin).
  2. **Module 2 (Content & Knowledge Graph API):**
     - CRUD Chủ đề, Chương, Bài học.
     - API truy vấn đồ thị: Lấy danh sách Nodes (chủ đề) và Edges (mối quan hệ tiên quyết).
  3. **Module 3 (Portal Frontend - React Flow Knowledge Map):**
     - Xây dựng giao diện học tập: Hiển thị lý thuyết, slide tóm tắt sự kiện.
     - Tích hợp thư viện **React Flow**: Render cây tri thức Lịch sử dạng node trực quan, hỗ trợ zoom, pan, click vào node để xem bài học hoặc làm bài kiểm tra.
- **Sản phẩm bàn giao (Deliverables):**
  - Bộ API Authentication và Graph Content hoàn chỉnh trong FastAPI Core.
  - Màn hình Sơ đồ cây tri thức tương tác trên `apps/mfe-portal`.
- **Tiêu chí hoàn thành (DoD):** Học sinh đăng nhập được vào hệ thống, thấy được sơ đồ cây tri thức môn Lịch sử được vẽ động từ CSDL.

---

#### 🟡 TUẦN 5: Phát triển Module 4 & 5 (CAT Test Engine & Interaction Data Pipeline)
- **Mục tiêu:** Xây dựng cơ chế kiểm tra thích ứng chủ động theo độ khó IRT và pipeline thu thập log học tập.
- **Nhiệm vụ cụ thể:**
  1. **Module 4 (Computerized Adaptive Testing - CAT):**
     - Lập trình thuật toán ước lượng năng lực tạm thời $\theta$ (Ability) của học sinh sau mỗi câu hỏi dựa trên hàm độ phản hồi câu hỏi (IRT 2PL/3PL model).
     - Thuật toán chọn câu hỏi kế tiếp có lượng thông tin Fisher lớn nhất gần với năng lực $\theta$ hiện tại.
     - Điều kiện dừng bài kiểm tra thích ứng (số câu hỏi tối thiểu/tối đa hoặc sai số chuẩn $SE(\theta)$ nhỏ hơn ngưỡng).
  2. **Module 5 (Interaction Logger & Batch Encoding):**
     - API nhận câu trả lời thời gian thực từ frontend, ghi log vào bảng `user_interactions`.
     - Tạo Celery background task: Gom chuỗi tương tác (interaction sequences) của từng học sinh, mã hóa thành dạng Tensor Batches (input: $(c_t, r_t)$ gồm concept id và kết quả đúng/sai) sẵn sàng cấp cho PyTorch.
- **Sản phẩm bàn giao (Deliverables):**
  - API `/cat/start`, `/cat/submit-answer`, `/cat/finish`.
  - Background worker Celery xử lý log thành tensor batches.
  - Giao diện làm bài thi thích ứng trên Portal.
- **Tiêu chí hoàn thành (DoD):** Học sinh trả lời đúng thì câu sau khó hơn, trả lời sai thì câu sau dễ hơn; bài thi dừng đúng thuật toán; logs được lưu trữ đầy đủ.

---

#### 🔴 TUẦN 6: Phát triển Module 6 (Deep Learning Engine - GKT / SAKT)
- **Mục tiêu:** Xây dựng, huấn luyện mô hình Deep Knowledge Tracing và đóng gói thành microservice suy luận độc lập.
- **Nhiệm vụ cụ thể:**
  1. **Lập trình mô hình Knowledge Tracing:**
     - Xây dựng mô hình Self-Attentive Knowledge Tracing (SAKT) kết hợp Graph Embedding (GKT) trên PyTorch.
     - Mô hình học biểu diễn mối quan hệ giữa các khái niệm lịch sử dựa trên ma trận kề của Knowledge Graph.
  2. **Huấn luyện & Đánh giá mô hình (Training & Benchmark):**
     - Tiền huấn luyện (pre-train) trên tập dữ liệu chuẩn giáo dục (ASSISTments / EdNet) để mô hình học quy luật ghi nhớ tri thức.
     - Fine-tune trên tập dữ liệu tương tác Lịch sử Việt Nam (kết hợp dữ liệu mô phỏng từ IRT simulation).
     - Đo lường các chỉ số: AUC (Area Under Curve) $\ge 0.75$, Accuracy $\ge 72\%$.
  3. **Đóng gói AI Microservice (:8001):**
     - Xây dựng FastAPI service riêng cho AI Engine.
     - Endpoint nhận danh sách interaction tokens $\rightarrow$ Trả về vector dự đoán Mastery Score $p_t \in [0, 1]$ cho từng topic trong đồ thị.
- **Sản phẩm bàn giao (Deliverables):**
  - Thư mục `services/ai-engine/` chứa source code PyTorch, weights file đã train (`best_model.pt`).
  - Notebook ghi lại quá trình huấn luyện và biểu đồ loss/AUC.
  - API endpoint `/predict-mastery`.
- **Tiêu chí hoàn thành (DoD):** Service AI nhận chuỗi tương tác và trả kết quả Mastery Score cho toàn bộ Topics trong thời gian $< 200ms$.

---

### GIAI ĐOẠN 3: TÍNH NĂNG THÍCH ỨNG & MỞ RỘNG TRẢI NGHIỆM AI (TUẦN 7 - 9)

#### 🔴 TUẦN 7: Phát triển Module 7 (Recommendation & Adaptive Learning Engine)

**Cập nhật 30/10/2026:** đã kiểm chứng lại luồng CAT thật → Redis/Celery riêng → KT → 16 mastery → popup/bản đồ/heatmap/CSV, cùng cổng duyệt nguồn cho câu hỏi. Xem [biên bản luồng thật](BIEN_BAN_LUONG_THAT_2026_10_30.md). Database chính chưa có học liệu được duyệt; nội dung lớp 6–12 và tiêu chí AUC độc lập vẫn chưa được công nhận hoàn tất.
- **Mục tiêu:** Khép kín vòng phản hồi thích ứng: AI tính điểm $\rightarrow$ Cập nhật trạng thái màu nút đồ thị $\rightarrow$ Đề xuất lộ trình học bù đắp.
- **Nhiệm vụ cụ thể:**
  1. **Logic phát hiện lỗ hổng tri thức (Knowledge Gap Detection):**
     - Quét vector Mastery Score: Xác định các chủ đề có $Mastery < 60\%$.
     - Truy vết ngược trên Knowledge Graph: Nếu chủ đề hiện tại bị hổng, kiểm tra xem các chủ đề tiên quyết (prerequisites) có bị hổng hay không.
  2. **Thuật toán Đề xuất Lộ trình (Adaptive Learning Path):**
     - Sinh danh sách bài ôn tập cá nhân hóa dựa trên độ ưu tiên đồ thị.
  3. **Tương tác trực quan trên React Flow:**
     - Đồng bộ Mastery Score lên giao diện:
       - **Màu Xanh lá:** Đã thành thạo ($Mastery \ge 80\%$).
       - **Màu Vàng:** Cần ôn tập / Lỗ hổng ($60\% \le Mastery < 80\%$).
       - **Màu Đỏ/Cam:** Lỗ hổng kiến thức nghiêm trọng ($Mastery < 60\%$).
       - **Màu Xám:** Chủ đề bị khóa (chưa đạt điều kiện tiên quyết).
     - Hiển thị badge tiến độ trên từng node.
- **Sản phẩm bàn giao (Deliverables):**
  - API `/recommendation/path` và logic cập nhật Mastery Score trong Postgres.
  - Sơ đồ cây tri thức React Flow đổi màu động sau khi học sinh hoàn thành bài kiểm tra CAT.
- **Tiêu chí hoàn thành (DoD):** Ngay sau khi submit bài test, sơ đồ cây tri thức của học sinh lập tức đổi màu tương ứng với năng lực thực tế và hiển thị hộp thoại gợi ý bài học cần ôn.

  **Kiểm chứng chức năng ngày 28/10/2026:** đã triển khai vòng CAT → Celery → mastery → bản đồ/gợi ý trên 16 chủ đề và heatmap lớp học. 7 unit test, integration trên database riêng và 14 tình huống Playwright đạt; xem [biên bản Tuần 7](TUAN_7_GOI_Y_HOC_TAP_THICH_UNG.md). Điểm vẫn là dự đoán từ mô hình thử nghiệm, không phải bằng chứng năng lực thực tế đã được hiệu chỉnh. Các điều kiện AUC/nguồn dữ liệu còn thiếu của Tuần 6 được giữ riêng.

---

#### 🟣 TUẦN 8: Phát triển Module 8 (Quét Ảnh Lịch Sử Qua Camera & Thuyết Minh Âm Thanh)
- **Mục tiêu:** Cho phép học sinh sử dụng Camera thiết bị quét trực tiếp ảnh hiện vật/tư liệu lịch sử (trong sách giáo khoa, di tích, bảo tàng) để nhận diện, nghe thuyết minh âm thanh hào hùng và liên kết mở bài học trên Cây tri thức.
- **Nhiệm vụ cụ thể:**
  1. **Xây dựng Kho Tri thức Đa phương thức (Multimodal Knowledge Store):**
     - Chuẩn bị cơ sở dữ liệu ảnh tư liệu lịch sử Việt Nam (chiến dịch, di tích, vũ khí, chân dung nhân vật).
     - Trích xuất embedding hình ảnh và mô tả lịch sử sử dụng mô hình Multimodal (CLIP / Qwen2-VL) lưu vào Vector DB (Qdrant / Milvus / pgvector).
  2. **Camera Scanner & Image Processing Pipeline:**
     - Tích hợp Web Camera API (`getUserMedia`) hiển thị khung ngắm quét ảnh trực tiếp (Live Viewfinder) trên Portal học sinh.
     - Hỗ trợ công cụ cắt xén thông minh (Smart Crop / Bounding Box) và tiền xử lý ảnh (cân bằng sáng, khử nhiễu).
  3. **Visual RAG Pipeline, Thuyết minh Âm thanh & Mở Bài học:**
     - Hệ thống embed ảnh truy vấn $\rightarrow$ Tìm kiếm Top-K tư liệu lịch sử tương đồng nhất trong Vector Store.
     - Đưa ảnh + ngữ cảnh retrieved vào Multimodal LLM (Qwen2-VL) để sinh câu chuyện lịch sử chi tiết.
     - Tích hợp Text-to-Speech (TTS) phát đoạn băng thuyết minh hào hùng về sự kiện.
     - Gắn link điều hướng trực tiếp tới Node bài học tương ứng trên Cây tri thức React Flow.
- **Sản phẩm bàn giao (Deliverables):**
  - Giao diện Live Camera Scanner và công cụ cắt khung hình trên `apps/mfe-portal`.
  - Pipeline Vector Store lưu dữ liệu ảnh lịch sử.
  - Endpoint `/rag/visual-query` kết hợp mô hình Multimodal LLM và giọng đọc thuyết minh.
- **Tiêu chí hoàn thành (DoD):** Hướng camera quét ảnh Xe tăng 390 hoặc ảnh kéo pháo Điện Biên Phủ $\rightarrow$ Hệ thống nhận diện trong 1-2 giây, phát thuyết minh âm thanh và hiển thị nút mở bài học tương ứng trên Cây tri thức.

---

#### 🟣 TUẦN 9: Phát triển Module 9 (Trợ lý Gia sư AI Lịch sử Thông minh Text & Voice & Trợ lý Sư phạm Giáo viên)
- **Mục tiêu:** Cung cấp trải nghiệm trợ lý học tập đối thoại đa giác quan (Text & Voice) cho Học sinh bám sát SGK và trợ thủ đắc lực GenAI cho Giáo viên, đảm bảo an toàn dữ liệu lịch sử chuẩn mực.
- **Nhiệm vụ cụ thể:**
  1. **Tính năng dành cho Học sinh (Student):**
     - Hỗ trợ cả Nhắn tin gõ phím (Text Chat) và Nói chuyện trực tiếp bằng Micro tiếng Việt (Voice AI với Whisper STT + TTS giọng đọc truyền cảm).
     - **AI History Tutor Engine (Gia sư AI Lịch sử Cá nhân hóa):** Trợ lý AI đồng hành giải thích nguyên nhân, diễn biến, ý nghĩa lịch sử, gợi mở phương pháp ghi nhớ mốc thời gian, giải đáp thắc mắc bài học và đối chiếu chuẩn SGK Bộ GD&ĐT (thay thế việc mạo danh/nhập vai tướng lĩnh để đảm bảo tính chuẩn mực sư phạm và tuyệt đối an toàn lịch sử). Kết nối chẩn đoán từ mô hình Deep Learning DKT (`best_model.pt`) để nhận diện điểm yếu và gợi ý bài giảng trọng tâm.
     - Nút "Lưu vào Sổ tay học tập" để học sinh ôn lại trước kỳ thi.
  2. **Tính năng dành cho Giáo viên (Teacher):**
     - **Trợ lý Sư phạm GenAI:** Nhận lệnh bằng giọng nói/văn bản $\rightarrow$ Tự động lập lộ trình ôn tập và tự soạn Đề kiểm tra trắc nghiệm 10 câu phân hóa độ khó (Dễ/Vừa/Khó) có đáp án chuẩn.
     - **1-Click Giao bài:** Tự động gửi bài kiểm tra tới đúng nhóm học sinh bị điểm Đỏ/Vàng trên Cây tri thức.
     - **Công tắc Quản lý Quyền Chatbot:** Giáo viên Bật/Tắt quyền dùng Chatbot của lớp trong giờ kiểm tra để chống gian lận.
  3. **Tính năng dành cho Quản trị viên (Admin):**
     - **System Guardrails:** Bộ lọc an toàn dữ liệu chuẩn, bắt buộc AI đối chiếu với Sách giáo khoa Lịch sử của Bộ GD&ĐT, chống triệt để hiện tượng bịa đặt (hallucination).
     - Cấu hình Model Providers, API Keys và hạn mức token.
- **Sản phẩm bàn giao (Deliverables):**
  - Endpoint `/ai/voice-chat`, `/ai/tutor-chat`, `/ai/teacher-plan-exam`.
  - Giao diện Trợ lý AI Text & Voice trên Portal Học sinh.
  - Giao diện Trợ lý soạn đề & Công tắc Chatbot trên Admin Giáo viên.
- **Tiêu chí hoàn thành (DoD):** Học sinh nói chuyện/nhắn tin trôi chảy với Gia sư AI bằng tiếng Việt; AI giải thích chuẩn xác 100% theo tư liệu lịch sử chính thống và gợi ý đúng điểm yếu theo kết quả DKT; Thầy cô tạo xong đề thi phân hóa và giao bài chỉ bằng 1 click.

---

### GIAI ĐOẠN 4: TÍCH HỢP HỆ THỐNG, ĐÁNH GIÁ, VIẾT BÁO CÁO & BẢO VỆ (TUẦN 10 - 12)

#### ⚪ TUẦN 10: Tích hợp Toàn hệ thống, Đo lường Hiệu năng & Triển khai Cloud Staging/Production
- **Mục tiêu:** Kết nối hoàn chỉnh Shell MFE với 3 Remote MFEs và Backend Microservices; đo lường hiệu năng AI và triển khai hệ thống lên máy chủ Cloud phục vụ thử nghiệm công khai.
- **Nhiệm vụ cụ thể:**
  1. **Tích hợp End-to-End toàn diện theo 3 Phân hệ:**
     - *Phân hệ Học sinh:* Đăng nhập $\rightarrow$ Xem Cây tri thức đổi màu $\rightarrow$ Làm bài kiểm tra thích ứng CAT $\rightarrow$ Nhận bài ôn tập 3 phút $\rightarrow$ Quét ảnh Camera & nghe thuyết minh $\rightarrow$ Phỏng vấn nhân vật lịch sử bằng Micro.
     - *Phân hệ Giáo viên:* Nối Cây sự kiện DAG $\rightarrow$ Quản lý câu hỏi Dễ/Vừa/Khó $\rightarrow$ Xem Heatmap lớp $\rightarrow$ Yêu cầu AI soạn lộ trình/đề thi $\rightarrow$ 1-Click giao bài & gạt công tắc Chatbot.
     - *Phân hệ Quản trị viên:* Cấp tài khoản RBAC $\rightarrow$ Giám sát Audit Logs $\rightarrow$ Cấu hình Guardrails & API Keys.
  2. **Đo đạc & Đánh giá Hiệu năng AI:**
     - So sánh hiệu năng mô hình đề xuất (GKT/SAKT) với các baseline cổ điển (DKT tiêu chuẩn, BKT) trên các chỉ số: AUC, Accuracy, F1-Score, RMSE.
     - Đo lường độ trễ suy luận (Inference Latency) và tài nguyên tiêu thụ.
  3. **Tối ưu hóa hệ thống:** Caching Redis các truy vấn đồ thị, tối ưu bundle size các MFEs.
  4. **Triển khai Môi trường Live Production (Cloud VPS / PaaS Deployment):**
     - Đóng gói file cấu hình Production: `docker-compose.prod.yml` (bật gzip, tối ưu cache tĩnh Nginx).
     - Thiết lập máy chủ Cloud VPS (Ubuntu Linux: 4 vCPU, 8GB RAM) hoặc PaaS (Vercel cho Shell MFE + VPS cho Backend Core & PyTorch AI Engine).
     - Cấu hình Domain/Subdomain công khai, Nginx Reverse Proxy và chứng chỉ bảo mật SSL HTTPS tự động qua Let's Encrypt / Cloudflare.
     - Thiết lập pipeline CI/CD (GitHub Actions): Tự động test và build image deploy lên máy chủ khi đẩy mã nguồn vào nhánh `main`.
- **Sản phẩm bàn giao (Deliverables):**
  - Đường link truy cập Live Production công khai có HTTPS (ví dụ: `https://adaptive-history.ptit.edu.vn` hoặc subdomain Cloud).
  - Bộ số liệu thực nghiệm và bảng so sánh (Benchmark Results).
  - Bản ghi nhật ký kiểm thử (Integration Test Report).
- **Tiêu chí hoàn thành (DoD):** Toàn bộ các luồng nghiệp vụ chạy trơn tru, không lỗi console/500, độ trễ API trên Cloud $< 500ms$, truy cập được từ mạng ngoài thông qua HTTPS.

---

#### ⚪ TUẦN 11: Soạn thảo Quyển Báo cáo Đồ án Tốt nghiệp (Documentation)
- **Mục tiêu:** Hoàn thiện 100% bản thảo Báo cáo Đồ án theo đúng format chuẩn của Học viện Công nghệ Bưu chính Viễn thông.
- **Nhiệm vụ cụ thể:**
  1. **Soạn thảo Chương 1:** Tổng quan về đề tài, Đặt vấn đề môn Lịch sử, Khảo sát hệ thống Knewton, ASSISTments, VietJack, bài học từ kiến trúc nền tảng phân tán VNPT UAV Platform.
  2. **Soạn thảo Chương 2:** Cơ sở lý thuyết (Knowledge Tracing: DKT, SAKT, GKT; Item Response Theory IRT trong CAT; Multimodal LLM & RAG; Kiến trúc Microservices & Micro-frontends Module Federation).
  3. **Soạn thảo Chương 3:** Phân tích và thiết kế hệ thống (Đặc tả 3 phân hệ người dùng, sơ đồ Use Case chuẩn 3 Actors, thiết kế kiến trúc phân tầng, chi tiết ERD CSDL và Knowledge Graph).
  4. **Soạn thảo Chương 4:** Thực nghiệm, đánh giá kết quả (Môi trường Docker, kiến trúc Cloud Production, bảng đo lường AUC/Accuracy của mô hình AI, hình ảnh chụp thực tế giao diện của cả 3 Portals: Học sinh, Giáo viên, Quản trị viên).
  5. **Lời mở đầu, Kết luận và Hướng phát triển, Tài liệu tham khảo theo chuẩn IEEE.**
- **Sản phẩm bàn giao (Deliverables):**
  - File Word/LaTeX Báo cáo Đồ án tốt nghiệp hoàn chỉnh (khoảng 70–90 trang).
- **Tiêu chí hoàn thành (DoD):** Báo cáo đúng thể thức quy định của PTIT, đầy đủ trích dẫn, sơ đồ sắc nét và không sai chính tả.

---

#### 🔴 TUẦN 12: Đóng gói 1-Click Demo, Thiết kế Slide & Diễn tập Bảo vệ (Live Production + Local Backup)
- **Mục tiêu:** Đóng gói hoàn chỉnh giải pháp bảo vệ kết hợp Song hành Live Production Cloud và Offline Local Docker; chuẩn bị slide ấn tượng và bảo vệ thử trước hội đồng giả định.
- **Nhiệm vụ cụ thể:**
  1. **Thiết lập Chiến lược Song hành (Dual-Strategy: Live Production + Local Backup):**
     - **Kịch bản chính (Live Cloud Production):** Hệ thống đang chạy 24/7 trên Internet có HTTPS. Tạo sẵn mã **QR Code trên Slide** để Thầy Cô trong Hội đồng có thể quét bằng điện thoại/laptop cá nhân truy cập và trực tiếp trải nghiệm ngay tại chỗ.
     - **Kịch bản dự phòng (Offline Local Docker):** Bộ Docker Compose local được cấu hình sẵn trên máy tính thuyết trình; sẵn sàng chuyển đổi sang `localhost` trong vòng 5 giây nếu phòng chấm thi của Học viện gặp sự cố mất mạng hoặc wifi chập chờn.
     - Tạo sẵn các tài khoản demo đầy đủ dữ liệu (Học sinh có sẵn chuỗi học tập, Giáo viên có đồ thị sự kiện và đề thi mẫu).
  2. **Xây dựng Kịch bản Demo 5 phút gây ấn tượng mạnh (Golden Demo Flow):**
     - Phút 1: Mở Live URL hoặc quét QR, giới thiệu Sơ đồ cây tri thức Lịch sử trực quan đổi màu theo sức học (React Flow).
     - Phút 2: Làm bài test thích ứng CAT (chứng minh câu hỏi tự động co giãn độ khó theo năng lực).
     - Phút 3: Cây tri thức lập tức đổi màu, hiện bài ôn tập 3 phút bù đắp lỗ hổng kiến thức.
     - Phút 4: Demo Camera quét ảnh lịch sử thực tế, nghe thuyết minh và mở bài học.
     - Phút 5: Phỏng vấn Bác Giáp bằng giọng nói Micro tiếng Việt, lướt nhanh giao diện Giáo viên (1-Click giao bài, công tắc Chatbot) và Admin (Guardrails) chứng minh kiến trúc Microservices/MFE.
  3. **Thiết kế Slide Báo cáo (22 – 25 slides):**
     - Đẹp mắt, làm nổi bật hàm lượng công nghệ: AI Thích ứng (GKT/SAKT + IRT CAT) + Kiến trúc Microservices/MFE + Triển khai Production Cloud thực tế.
  4. **Diễn tập bảo vệ (Dry-run Defense):** Chuẩn bị sẵn câu trả lời cho các câu hỏi chất vấn phổ biến từ Hội đồng (về IRT, GKT, Cold-start problem, Micro-frontends state sharing, Guardrails chống bịa đặt, phương án mở rộng chịu tải Production).
- **Sản phẩm bàn giao (Deliverables):**
  - Đường link Live Production có SSL HTTPS hoạt động ổn định.
  - Mã QR Code trải nghiệm trực tiếp cho Hội đồng in trên Slide.
  - Slide thuyết trình chuẩn PTIT (PowerPoint/PDF).
  - Video backup kịch bản demo (phòng rủi ro mạng/máy chiếu).
  - Kho mã nguồn GitHub sạch sẽ, README hướng dẫn setup chi tiết.
- **Tiêu chí hoàn thành (DoD):** Diễn tập thuyết trình trôi chảy trong 15 phút, demo chạy mượt mà trên cả máy tính lẫn thiết bị di động, tự tin trả lời chất vấn từ Hội đồng.

---

## III. MA TRẬN PHÂN BỔ 3 PHÂN HỆ NGƯỜI DÙNG & CÔNG NGHỆ HỆ THỐNG

| Phân hệ / Module | Tên chức năng chuẩn SRS | Đối tượng sử dụng | Công nghệ chủ đạo | Frontend MFE | Backend / AI Service | Tuần |
| :--- | :--- | :---: | :--- | :--- | :--- | :---: |
| **Module S1** | Cổng đăng nhập & Bản đồ Tri thức đổi màu | Học sinh | React Flow, Zustand, CSS | `apps/mfe-portal` | `services/api-gateway/graph` | Tuần 4 |
| **Module S2** | Bài kiểm tra thích ứng co giãn độ khó (CAT) | Học sinh | Item Response Theory (IRT), SciPy | `apps/mfe-portal` | `services/api-gateway/cat` | Tuần 5 |
| **Module S3** | Đơn thuốc ôn tập siêu tốc 3 phút | Học sinh | Knowledge Gap Detection, DAG | `frontend/apps/mfe-portal` | Core `/api/v1/recommendation/path` | Tuần 7 |
| **Module S4** | Quét ảnh qua Camera & Nghe thuyết minh | Học sinh | Web Camera API, Qwen2-VL, CLIP, TTS | `apps/mfe-portal` | `services/ai-engine/visual_rag` | Tuần 8 |
| **Module S5** | Trợ lý Gia sư AI Text & Voice | Học sinh | Web Speech API, TTS, Gemini 2.0 Flash | `apps/mfe-portal` | `services/ai-engine/tutor` | Tuần 9 |
| **Module T1** | Xây dựng Cây sự kiện nhân quả (DAG) | Giáo viên | NetworkX, DAG Validation, Postgres | `apps/mfe-admin` | `services/api-gateway/content` | Tuần 4 |
| **Module T2** | Ngân hàng câu hỏi phân tầng (Dễ/Vừa/Khó) | Giáo viên | SQLAlchemy, Excel Importer | `apps/mfe-admin` | `services/api-gateway/questions`| Tuần 4 |
| **Module T3** | Dashboard báo cáo & Heatmap lớp học | Giáo viên | Mastery Aggregator, bảng heatmap | `frontend/apps/mfe-teacher` | Core `/api/v1/teacher/overview` | Tuần 7 |
| **Module T4** | Trợ lý GenAI: Lập lộ trình & Tự soạn đề thi | Giáo viên | GenAI Assistant, Prompt Engineering | `apps/mfe-admin` | `services/ai-engine/assistant` | Tuần 9 |
| **Module T5** | 1-Click Giao bài & Công tắc Chatbot lớp | Giáo viên | Notification Dispatcher, RBAC Toggle | `apps/mfe-admin` | `services/api-gateway/exam_mgr` | Tuần 9 |
| **Module A1** | Quản lý tài khoản & Phân quyền RBAC | Quản trị viên | OAuth2 JWT, FastAPI Security | `apps/mfe-superadmin`| `services/api-gateway/auth` | Tuần 4 |
| **Module A2** | Giám sát hệ thống, Audit Logs & DL Engine | Quản trị viên | Celery, Redis, PyTorch (SAKT/GKT) | `apps/mfe-superadmin`| `services/ai-engine/gkt` | Tuần 5, 6|
| **Module A3** | Hàng rào Guardrails & Cấu hình Cổng AI | Quản trị viên | Guardrails AI, Model Gateway | `apps/mfe-superadmin`| `services/ai-engine/config` | Tuần 9 |

---

## IV. BẢNG QUẢN LÝ RỦI RO & PHƯƠNG ÁN DỰ PHÒNG (RISK MANAGEMENT)

| STT | Rủi ro tiềm ẩn | Mức độ | Phương án phòng ngừa & Xử lý |
| :---: | :--- | :---: | :--- |
| 1 | **Thiếu dữ liệu tương tác thực tế để train GKT/SAKT** | Cao | Sử dụng kỹ thuật Transfer Learning: Pre-train trên tập ASSISTments/EdNet công khai, sau đó dùng thuật toán sinh mô phỏng học sinh (Student Simulation via IRT) để tạo 10.000+ interaction sequences Lịch sử phục vụ fine-tuning. |
| 2 | **Cấu hình Module Federation phức tạp giữa các MFEs** | Trung bình | Sử dụng chung một Vite plugin (`@originjs/vite-plugin-federation`), thiết lập thư viện dùng chung `shared: ['react', 'react-dom']` phiên bản đồng nhất, kiểm tra routing và shared context ngay từ Tuần 3. |
| 3 | **Độ trễ suy luận của Multimodal LLM (Visual RAG) quá lâu** | Trung bình | Dùng CLIP model nhỏ trích xuất feature cục bộ để search Top-K ảnh tương tự trong Vector DB trước, chỉ gọi LLM sinh text khi đã có context hẹp; hiển thị skeleton loading mượt mà trên UI. |
| 4 | **Trễ tiến độ viết báo cáo do dồn vào cuối kỳ** | Cao | Viết báo cáo song song (kết thúc mỗi giai đoạn thì chốt luôn chương lý thuyết và phân tích thiết kế tương ứng trong tuần đó). |

---

## V. HÀNH ĐỘNG CỤ THỂ BẮT ĐẦU NGAY (TUẦN 1)

1. Tạo thư mục tài liệu `docs/` trong repository.
2. Soạn thảo khung tài liệu **SRS (Software Requirements Specification)** chuẩn đặc tả 9 modules.
3. Thiết kế bảng Use Case và vẽ sơ đồ Use Case tổng quan bằng Mermaid để nhúng trực tiếp vào báo cáo.


## Bổ sung nghiệp vụ trường lớp — Đợt 1, 30/10/2026

Đợt này hoàn thiện trải nghiệm ba vai trò và nền tảng phân công trong trường: giáo viên đăng ký xin quyền, học sinh xin vào lớp bằng mã, giao/nộp bài theo lớp, báo cáo và hướng dẫn công việc tiếp theo. Migration hiện tại là `0011_school_workflows`.

Kiểm thử tự động và Docker local đã đạt theo [biên bản Đợt 1](BIEN_BAN_NGHIEP_VU_TRUONG_LOP_DOT_1.md); nghiệm thu người dùng mới và email thực tế còn riêng. Kết quả này không thay thế tiêu chí AUC của Tuần 6, không công nhận đã đủ nội dung lớp 6–12 và không kích hoạt GVCN/TTCM/phụ huynh.

Đọc [hướng dẫn theo vai trò](HUONG_DAN_SU_DUNG_TRUONG_LOP.md) để chạy thử quy trình.
