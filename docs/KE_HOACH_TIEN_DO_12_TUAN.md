# KẾ HOẠCH TRIỂN KHAI CHI TIẾT ĐỒ ÁN TỐT NGHIỆP (12 TUẦN)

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
    Tuần 9 - Module 9 (AI Tutor & Roleplay)   :w9, after w8, 7d
    section Giai đoạn 4: Hoàn thiện & Bảo vệ
    Tuần 10 - Tích hợp Toàn hệ thống & Test   :w10, after w9, 7d
    Tuần 11 - Viết Báo cáo Đồ án Chuẩn PTIT   :w11, after w10, 7d
    Tuần 12 - Đóng gói Docker, Slide & Diễn tập:w12, after w11, 7d
```

### Bảng Phân Bổ 4 Giai Đoạn (Phases)
| Giai đoạn | Thời gian | Trọng tâm công việc | Kết quả bàn giao chính |
| :--- | :--- | :--- | :--- |
| **P1: Phân tích & Hạ tầng** | Tuần 1 – 3 | SRS, ERD, Monorepo Setup, Chuẩn bị Data | Tài liệu SRS, ERD schema, Repo Docker, Dataset 2–3 chương |
| **P2: Core LMS & DL Engine** | Tuần 4 – 6 | Auth, Content Graph, React Flow, CAT, GKT/SAKT | Hệ thống học & test thích ứng cơ bản, PyTorch GKT Service (:8001) |
| **P3: Thích ứng & Trải nghiệm AI**| Tuần 7 – 9 | Gợi ý học tập, Đổi màu Map, Visual RAG, Roleplay | Portal thích ứng hoàn chỉnh, Nhận diện ảnh lịch sử, Chatbot nhập vai |
| **P4: Đánh giá, Báo cáo & Demo**| Tuần 10 – 12 | Benchmark mô hình, Báo cáo 4 chương, Slide, Demo | Báo cáo hoàn chỉnh chuẩn PTIT, 1-Click Docker Demo, Slide bảo vệ |

---

## II. CHI TIẾT NHIỆM VỤ TỪNG TUẦN (WEEKS 1 – 12)

---

### GIAI ĐOẠN 1: KHẢO SÁT, THIẾT KẾ & THIẾT LẬP NỀN TẢNG (TUẦN 1 - 3)

#### 🟢 TUẦN 1: Khảo sát, Xác định Yêu cầu & Thiết kế Use Case (Hiện tại)
- **Mục tiêu:** Hoàn thiện tài liệu Đặc tả Yêu cầu Phần mềm (SRS) và mô hình hóa Use Case toàn bộ 9 Modules.
- **Nhiệm vụ cụ thể:**
  1. **Nghiên cứu tài liệu:**
     - Đọc tài liệu PTTKHT, chương trình Lịch sử Việt Nam (THPT/Đại cương).
     - Khảo sát các giải pháp tương đương: Knewton (Adaptive Engine), ASSISTments (Knowledge Tracing benchmark), VietJack (LMS tĩnh truyền thống), nền tảng VNPT UAV Platform (kinh nghiệm triển khai Microservices/MFE phân tán).
  2. **Đặc tả 9 Module chức năng:** Phân định rõ chức năng cho 3 nhóm đối tượng: Học sinh (Student), Giáo viên (Teacher/Admin), Quản trị viên (Superadmin).
  3. **Thiết kế Use Case Diagrams:**
     - Sơ đồ Use Case tổng quát toàn hệ thống.
     - Sơ đồ Use Case chi tiết từng phân hệ: Auth, Content Graph, Test CAT, AI RAG & Roleplay.
- **Sản phẩm bàn giao (Deliverables):**
  - File `docs/SRS_Software_Requirements_Specification.md`.
  - File sơ đồ `docs/usecases/` (Mermaid code và xuất ảnh diagram).
- **Tiêu chí hoàn thành (DoD):** Tài liệu SRS được duyệt đầy đủ 9 module với danh mục yêu cầu chức năng (FR) và phi chức năng (NFR).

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

---

#### 🟣 TUẦN 8: Phát triển Module 8 (Visual RAG & Quét Ảnh Lịch Sử Qua Camera)
- **Mục tiêu:** Cho phép học sinh sử dụng Camera thiết bị quét trực tiếp ảnh hiện vật/tư liệu lịch sử (trong sách giáo khoa, di tích, bảo tàng) hoặc tải ảnh lên để nhận diện và hỏi đáp bối cảnh chuyên sâu.
- **Nhiệm vụ cụ thể:**
  1. **Xây dựng Kho Tri thức Đa phương thức (Multimodal Knowledge Store):**
     - Chuẩn bị cơ sở dữ liệu ảnh tư liệu lịch sử Việt Nam (chiến dịch, di tích, vũ khí, chân dung nhân vật).
     - Trích xuất embedding hình ảnh và mô tả lịch sử sử dụng mô hình Multimodal (CLIP / Qwen2-VL) lưu vào Vector DB (Qdrant / Milvus / pgvector).
  2. **Camera Scanner & Image Processing Pipeline:**
     - Tích hợp Web Camera API (`getUserMedia`) hiển thị khung ngắm quét ảnh trực tiếp (Live Viewfinder) trên Portal.
     - Hỗ trợ công cụ cắt xén thông minh (Smart Crop / Bounding Box) và tiền xử lý ảnh (cân bằng sáng, khử nhiễu).
  3. **Visual RAG Pipeline & Tích hợp Cây Tri thức:**
     - Hệ thống embed ảnh truy vấn $\rightarrow$ Tìm kiếm Top-K tư liệu lịch sử tương đồng nhất trong Vector Store.
     - Đưa ảnh + ngữ cảnh retrieved vào Multimodal LLM (Qwen2-VL) để sinh câu trả lời giải thích chi tiết bối cảnh, sự kiện, nhân vật.
     - Gắn link điều hướng trực tiếp tới Node bài học tương ứng trên Cây tri thức React Flow.
- **Sản phẩm bàn giao (Deliverables):**
  - Giao diện Live Camera Scanner và công cụ cắt khung hình trên `apps/mfe-portal`.
  - Pipeline Vector Store lưu dữ liệu ảnh lịch sử.
  - Endpoint `/rag/visual-query` kết hợp mô hình Multimodal LLM.
- **Tiêu chí hoàn thành (DoD):** Hướng camera quét ảnh Chiến dịch Điện Biên Phủ hoặc chân dung Đại tướng Võ Nguyên Giáp $\rightarrow$ Hệ thống nhận diện chính xác và trả về thông tin lịch sử chuẩn xác kèm link đến bài học tương ứng trên Cây tri thức.

---

#### 🟣 TUẦN 9: Phát triển Module 9 (AI Tutor & Roleplay Agent)
- **Mục tiêu:** Cung cấp trợ lý học tập giải thích năng lực bằng ngôn ngữ tự nhiên và chatbot hóa thân nhân vật lịch sử.
- **Nhiệm vụ cụ thể:**
  1. **AI Explanation Service:**
     - Prompt Engineering chuyển đổi các chỉ số khô khan (Mastery vector, IRT score) thành nhận xét sư phạm trực quan, khích lệ người học: *"Em đã nắm rất chắc diễn biến trận đánh nhưng cần chú ý hơn về nguyên nhân dẫn đến chiến dịch..."*
  2. **Roleplay Agent Engine (Nhập vai Nhân vật Lịch sử):**
     - Xây dựng System Prompt kèm dữ liệu bối cảnh lịch sử nghiêm ngặt (System Guardrails) để AI hóa thân vào các nhân vật tiêu biểu: Đại tướng Võ Nguyên Giáp, Hưng Đạo Đại Vương Trần Hưng Đạo, v.v.
     - Đảm bảo AI chỉ trả lời dựa trên sự kiện lịch sử chân thực, không bịa đặt (hallucination) và giữ đúng văn phong, khí chất của nhân vật.
  3. **Giao diện Trò chuyện (Chat Interface) trên Portal:**
     - Khung chat thời gian thực, có gợi ý câu hỏi mẫu cho học sinh phỏng vấn nhân vật.
- **Sản phẩm bàn giao (Deliverables):**
  - Endpoint `/ai/tutor-advice` và `/ai/roleplay-chat`.
  - Khung chat tương tác tích hợp trong Portal MFE.
- **Tiêu chí hoàn thành (DoD):** Học sinh trò chuyện tự nhiên với nhân vật lịch sử về các sự kiện, nhận được phản hồi chuẩn xác theo tư liệu chính thống.

---

### GIAI ĐOẠN 4: TÍCH HỢP HỆ THỐNG, ĐÁNH GIÁ, VIẾT BÁO CÁO & BẢO VỆ (TUẦN 10 - 12)

#### ⚪ TUẦN 10: Tích hợp Toàn hệ thống (System Integration) & Đo lường Hiệu năng
- **Mục tiêu:** Kết nối hoàn chỉnh Shell MFE với 3 Remote MFEs và Backend Microservices; kiểm thử toàn diện luồng khép kín.
- **Nhiệm vụ cụ thể:**
  1. **Tích hợp End-to-End toàn diện:**
     - Test luồng học sinh: *Đăng nhập $\rightarrow$ Xem Cây tri thức $\rightarrow$ Đọc bài $\rightarrow$ Làm bài kiểm tra CAT $\rightarrow$ DL Engine tính Mastery $\rightarrow$ Cây đổi màu $\rightarrow$ Nhận gợi ý $\rightarrow$ Tra cứu ảnh Visual RAG $\rightarrow$ Phỏng vấn Roleplay AI*.
     - Test luồng giáo viên (Admin MFE): *Quản lý ngân hàng câu hỏi, cập nhật node/edge đồ thị, xem báo cáo năng lực lớp học*.
     - Test luồng Superadmin: *Cấu hình ngưỡng AI, quản lý người dùng*.
  2. **Đo đạc & Đánh giá Hiệu năng AI:**
     - So sánh hiệu năng mô hình đề xuất (GKT/SAKT) với các baseline cổ điển (DKT tiêu chuẩn, BKT) trên các chỉ số: AUC, Accuracy, F1-Score, RMSE.
     - Đo lường độ trễ suy luận (Inference Latency) và tài nguyên tiêu thụ.
  3. **Tối ưu hóa hệ thống:** Caching Redis các truy vấn đồ thị, tối ưu bundle size các MFEs.
- **Sản phẩm bàn giao (Deliverables):**
  - Bộ số liệu thực nghiệm và bảng so sánh (Benchmark Results).
  - Bản ghi nhật ký kiểm thử (Integration Test Report).
- **Tiêu chí hoàn thành (DoD):** Toàn bộ các luồng nghiệp vụ chạy trơn tru, không lỗi console/500, độ trễ API $< 300ms$.

---

#### ⚪ TUẦN 11: Soạn thảo Quyển Báo cáo Đồ án Tốt nghiệp (Documentation)
- **Mục tiêu:** Hoàn thiện 100% bản thảo Báo cáo Đồ án theo đúng format chuẩn của Học viện Công nghệ Bưu chính Viễn thông.
- **Nhiệm vụ cụ thể:**
  1. **Soạn thảo Chương 1:** Tổng quan về đề tài, Đặt vấn đề môn Lịch sử, Khảo sát hệ thống Knewton, ASSISTments, VietJack, bài học từ kiến trúc nền tảng phân tán VNPT UAV Platform.
  2. **Soạn thảo Chương 2:** Cơ sở lý thuyết (Knowledge Tracing: DKT, SAKT, GKT; Item Response Theory IRT trong CAT; Multimodal LLM & RAG; Kiến trúc Microservices & Micro-frontends Module Federation).
  3. **Soạn thảo Chương 3:** Phân tích và thiết kế hệ thống (Đặc tả 9 modules, sơ đồ Use Case, thiết kế kiến trúc phân tầng, chi tiết ERD CSDL và Knowledge Graph).
  4. **Soạn thảo Chương 4:** Thực nghiệm, đánh giá kết quả (Môi trường Docker, bảng đo lường AUC/Accuracy của mô hình AI, hình ảnh chụp thực tế giao diện của cả 3 Portals: Học sinh, Admin, Superadmin).
  5. **Lời mở đầu, Kết luận và Hướng phát triển, Tài liệu tham khảo theo chuẩn IEEE.**
- **Sản phẩm bàn giao (Deliverables):**
  - File Word/LaTeX Báo cáo Đồ án tốt nghiệp hoàn chỉnh (khoảng 70–90 trang).
- **Tiêu chí hoàn thành (DoD):** Báo cáo đúng thể thức quy định của PTIT, đầy đủ trích dẫn, sơ đồ sắc nét và không sai chính tả.

---

#### 🔴 TUẦN 12: Đóng gói 1-Click Demo, Thiết kế Slide & Diễn tập Bảo vệ
- **Mục tiêu:** Đóng gói toàn bộ sản phẩm chạy mượt mà trên môi trường triển khai, chuẩn bị slide ấn tượng và bảo vệ thử trước hội đồng giả định.
- **Nhiệm vụ cụ thể:**
  1. **Đóng gói Docker Compose hoàn thiện:**
     - Tối ưu hóa file `docker-compose.yml` để chạy 1 lệnh `docker compose up -d` là toàn bộ Shell, 3 MFEs, FastAPI Core, PyTorch AI Service, Postgres, Redis, Celery khởi động đồng bộ.
     - Tạo sẵn tài khoản demo có đầy đủ dữ liệu (Student có sẵn lịch sử học, Teacher có đồ thị bài giảng mẫu).
  2. **Xây dựng Kịch bản Demo 5 phút gây ấn tượng mạnh (Golden Demo Flow):**
     - Phút 1: Đăng nhập Portal, giới thiệu Sơ đồ cây tri thức Lịch sử trực quan (React Flow).
     - Phút 2: Làm bài test thích ứng CAT (chứng minh độ khó thay đổi thông minh).
     - Phút 3: Hệ thống Deep Learning tính điểm, Cây tri thức lập tức đổi màu (Xanh/Vàng/Xám) và hiện bài học đề xuất thích ứng.
     - Phút 4: Demo Visual RAG (upload ảnh di tích/nhân vật ra ngay kiến thức lịch sử).
     - Phút 5: Phỏng vấn AI Roleplay và lướt nhanh giao diện Admin/Superadmin chứng minh kiến trúc Microservices/MFE.
  3. **Thiết kế Slide Báo cáo (22 – 25 slides):**
     - Đẹp mắt, làm nổi bật hàm lượng công nghệ: AI Thích ứng + Kiến trúc Microservices/MFE chuẩn doanh nghiệp.
  4. **Diễn tập bảo vệ (Dry-run Defense):** Chuẩn bị sẵn câu trả lời cho các câu hỏi chất vấn phổ biến từ Hội đồng (về IRT, GKT, Cold-start problem, Micro-frontends state sharing, v.v.).
- **Sản phẩm bàn giao (Deliverables):**
  - Slide thuyết trình (PowerPoint/PDF).
  - Video backup kịch bản demo (phòng rủi ro mạng/máy chiếu).
  - Kho mã nguồn GitHub sạch sẽ, README hướng dẫn setup chi tiết.
- **Tiêu chí hoàn thành (DoD):** Diễn tập thuyết trình trôi chảy trong 15 phút, demo chạy mượt mà không lỗi phát sinh.

---

## III. MA TRẬN PHÂN BỔ TRÁCH NHIỆM & CÔNG NGHỆ THEO 9 MODULES

| Module | Công nghệ chính | Frontend MFE | Backend / AI Service | Tuần thực hiện |
| :--- | :--- | :--- | :--- | :--- |
| **M1: Auth & RBAC** | JWT OAuth2, FastAPI Security, PostgreSQL | `apps/shell` & Login Modal | `services/api-gateway/auth` | Tuần 4 |
| **M2: Content & Graph** | SQLAlchemy, NetworkX, PostgreSQL | `apps/mfe-admin` | `services/api-gateway/content` | Tuần 4 |
| **M3: Knowledge Map** | React Flow, Zustand/Redux, Tailwind/CSS | `apps/mfe-portal` | `services/api-gateway/graph` | Tuần 4 |
| **M4: CAT Engine** | Item Response Theory (IRT 2PL/3PL), SciPy | `apps/mfe-portal` | `services/api-gateway/cat` | Tuần 5 |
| **M5: Data Logging** | Celery, Redis Queue, PyTorch DataLoader | `apps/mfe-portal` | `services/api-gateway/logger` | Tuần 5 |
| **M6: DL Engine** | PyTorch (SAKT + GKT), FastAPI (:8001) | — (gọi qua Gateway) | `services/ai-engine/gkt` | Tuần 6 |
| **M7: Recommendation** | Adaptive Algorithm, WebSocket/Polling | `apps/mfe-portal` | `services/api-gateway/recommend`| Tuần 7 |
| **M8: Visual RAG** | CLIP/Qwen2-VL, Vector DB (pgvector/Qdrant) | `apps/mfe-portal` | `services/ai-engine/visual_rag` | Tuần 8 |
| **M9: AI Tutor & Roleplay** | LLM API, LangChain/Prompt Engineering | `apps/mfe-portal` | `services/ai-engine/roleplay` | Tuần 9 |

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
