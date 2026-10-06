# TÀI LIỆU TUẦN 1: ĐẶC TẢ YÊU CẦU PHẦN MỀM (SRS) & THIẾT KẾ USE CASE CHI TIẾT

**HỌC VIỆN CÔNG NGHỆ BƯU CHÍNH VIỄN THÔNG (PTIT)**  
**ĐỀ TÀI:** *Xây dựng hệ thống học tập thích ứng môn Lịch sử Việt Nam sử dụng mô hình học sâu và nguyên lý Microservices/Micro-frontends để đánh giá quá trình học*

---

## MỤC LỤC
1. [CHƯƠNG 1: KHẢO SÁT HỆ THỐNG & ĐẶT VẤN ĐỀ](#1-chương-1-khảo-sát-hệ-thống--đặt-vấn-đề)
2. [CHƯƠNG 2: DANH MỤC YÊU CẦU HỆ THỐNG (FR & NFR)](#2-chương-2-danh-mục-yêu-cầu-hệ-thống-fr--nfr)
3. [CHƯƠNG 3: SƠ ĐỒ USE CASE TỔNG QUÁT TOÀN HỆ THỐNG](#3-chương-3-sơ-đồ-use-case-tổng-quát-toàn-hệ-thống)
4. [CHƯƠNG 4: SƠ ĐỒ VÀ ĐẶC TẢ USE CASE CHI TIẾT TỪNG MODULE (9 MODULES)](#4-chương-4-sơ-đồ-và-đặc-tả-use-case-chi-tiết-từng-module-9-modules)
   - [4.1. Module 1: Quản lý Người dùng & Phân quyền (Auth & RBAC)](#41-module-1-quản-lý-người-dùng--phân-quyền-auth--rbac)
   - [4.2. Module 2: Quản lý Nội dung & Đồ thị Kiến thức (Knowledge Graph)](#42-module-2-quản-lý-nội-dung--đồ-thị-kiến-thức-knowledge-graph)
   - [4.3. Module 3: Học tập & Sơ đồ Cây Tri thức Tương tác (React Flow Map)](#43-module-3-học-tập--sơ-đồ-cây-tri-thức-tương-tác-react-flow-map)
   - [4.4. Module 4: Kiểm tra Thích ứng Máy tính (CAT Assessment - IRT)](#44-module-4-kiểm-tra-thích-ứng-máy-tính-cat-assessment---irt)
   - [4.5. Module 5: Thu thập & Mã hóa Dữ liệu Học tập (Interaction Pipeline)](#45-module-5-thu-thập--mã-hóa-dữ-liệu-học-tập-interaction-pipeline)
   - [4.6. Module 6: Đánh giá Năng lực Tri thức bằng Học sâu (DL Engine - GKT/SAKT)](#46-module-6-đánh-giá-năng-lực-tri-thức-bằng-học-sâu-dl-engine---gktsakt)
   - [4.7. Module 7: Đề xuất Lộ trình Thích ứng & Khắc phục Lỗ hổng (Adaptive Engine)](#47-module-7-đề-xuất-lộ-trình-thích-ứng--khắc-phục-lỗ-hổng-adaptive-engine)
   - [4.8. Module 8: Tra cứu Bối cảnh Hình ảnh Lịch sử Đa phương thức (Visual RAG)](#48-module-8-tra-cứu-bối-cảnh-hình-ảnh-lịch-sử-đa-phương-thức-visual-rag)
   - [4.9. Module 9: Trợ lý Sư phạm AI & Nhập vai Nhân vật Lịch sử (Roleplay Agent)](#49-module-9-trợ-lý-sư-phạm-ai--nhập-vai-nhân-vật-lịch-sử-roleplay-agent)
5. [CHƯƠNG 5: MA TRẬN PHÂN QUYỀN VAI TRÒ (RBAC MATRIX)](#5-chương-5-ma-trận-phân-quyền-vai-trò-rbac-matrix)

---

## 1. CHƯƠNG 1: KHẢO SÁT HỆ THỐNG & ĐẶT VẤN ĐỀ

### 1.1. Đặt vấn đề môn Lịch sử Việt Nam
Môn Lịch sử tại Việt Nam thường bị học sinh đánh giá là khô khan, khó ghi nhớ do khối lượng sự kiện, mốc thời gian, chiến dịch dày đặc. Hầu hết các hệ thống LMS hiện nay (như Moodle, Google Classroom, VietJack) chỉ đóng vai trò là "kho chứa tài liệu tĩnh" và "trang kiểm tra trắc nghiệm cố định":
- Đánh giá bằng **điểm số tổng kết cuối bài** (ví dụ: $7/10$), không phản ánh được người học thực sự hổng ở khâu nào (nguyên nhân, diễn biến hay ý nghĩa lịch sử).
- Tất cả học sinh phải làm chung một đề kiểm tra tuyến tính, gây nhàm chán cho học sinh khá giỏi và quá tải đối với học sinh trung bình.
- Thiếu tính liên kết đồ thị: Kiến thức lịch sử có quan hệ nhân quả và niên đại chặt chẽ (Ví dụ: Không nắm vững *Chiến dịch Biên giới Thu Đông 1950* thì không thể hiểu được bước ngoặt dẫn đến *Chiến dịch Điện Biên Phủ 1954*).

### 1.2. Khảo sát các hệ thống tương tự & Bài học kinh nghiệm

| Hệ thống | Ưu điểm | Nhược điểm / Hạn chế | Bài học áp dụng cho Đề tài |
| :--- | :--- | :--- | :--- |
| **Knewton** | Công nghệ gợi ý thích ứng mạnh, cá nhân hóa lộ trình tốt. | Đóng mã nguồn, chi phí cao, không có trực quan hóa đồ thị tri thức tương tác. | Ứng dụng nguyên lý Continuous Adaptive Loop vào môn Lịch sử. |
| **ASSISTments** | Chuẩn hóa nghiên cứu Knowledge Tracing (DKT, SAKT). | Giao diện cũ, trải nghiệm người dùng đơn điệu, không hỗ trợ AI đa phương thức. | Kế thừa mô hình toán học và benchmark Knowledge Tracing (AUC, ACC). |
| **VietJack / Tuyensinh247** | Dữ liệu câu hỏi phong phú, bám sát SGK Việt Nam. | Web nguyên khối tĩnh, bài kiểm tra cố định, không có AI phân tích quá trình. | Số hóa câu hỏi bám sát chuẩn kiến thức nhưng gắn nhãn tham số IRT. |
| **VNPT UAV Platform** | Kiến trúc phân tán chuẩn doanh nghiệp, xử lý luồng lớn. | Hệ thống chuyên biệt cho thiết bị bay, không thuộc lĩnh vực EdTech. | Áp dụng triết lý phân rã **Microservices (FastAPI, Redis, Celery)** và **Micro-frontends (Module Federation)** giúp mở rộng đa portal. |

---

## 2. CHƯƠNG 2: DANH MỤC YÊU CẦU HỆ THỐNG (FR & NFR)

### 2.1. Yêu cầu chức năng (Functional Requirements - FR)
- **FR01 (Quản lý định danh):** Đăng ký, đăng nhập, bảo vệ API bằng JWT Token, phân quyền theo 3 vai trò: Học sinh, Giáo viên/Admin, Superadmin.
- **FR02 (Đồ thị tri thức Lịch sử):** Quản lý cấu trúc Node (Khái niệm/Chiến dịch/Nhân vật) và Edge (Quan hệ tiên quyết/Nhân quả).
- **FR03 (Cây tri thức trực quan):** Học sinh tương tác sơ đồ mạng lưới bằng React Flow; đổi màu theo trạng thái làm chủ kiến thức ($Mastery$).
- **FR04 (Kiểm tra thích ứng CAT):** Tự động chọn câu hỏi thích hợp kế tiếp dựa trên năng lực tức thời $\theta$ của học sinh theo Item Response Theory (IRT).
- **FR05 (Thu thập nhật ký học tập):** Lưu chuỗi tương tác thời gian thực, Celery gom batch mã hóa thành dữ liệu Tensor.
- **FR06 (Deep Knowledge Tracing):** Mô hình GKT/SAKT suy luận vector điểm thành thạo $Mastery\_Score \in [0, 1]$ cho từng chủ đề.
- **FR07 (Gợi ý thích ứng):** Phát hiện lỗ hổng ($Mastery < 60\%$), tự động sinh bài ôn tập và đề xuất lộ trình khắc phục.
- **FR08 (Visual RAG & Quét ảnh Camera):** Quét ảnh trực tiếp từ Camera/Webcam thiết bị hoặc tải ảnh tư liệu; nhận diện ảnh qua mô hình đa phương thức (CLIP/Qwen2-VL), tra cứu Vector DB và trả về bối cảnh lịch sử chi tiết.
- **FR09 (AI Roleplay Agent):** Chatbot đóng vai các nhân vật lịch sử, phản hồi lịch sự, đúng chuẩn sử liệu chính thống.

### 2.2. Yêu cầu phi chức năng (Non-Functional Requirements - NFR)
- **NFR01 (Hiệu năng API):** Thời gian phản hồi API trung bình $< 250ms$; thời gian suy luận AI Mastery Score $< 500ms$.
- **NFR02 (Độ chính xác AI):** Mô hình GKT/SAKT đạt chỉ số $AUC \ge 0.75$, $Accuracy \ge 72\%$.
- **NFR03 (Kiến trúc phân rã):** Frontend tách biệt 3 Micro-frontends độc lập qua Module Federation; Backend dùng Microservices độc lập (API Gateway, Core Service, AI Engine).
- **NFR04 (Bảo mật):** Mật khẩu mã hóa Argon2/Bcrypt, phân quyền truy cập nghiêm ngặt tại Gateway.
- **NFR05 (Khả năng tương thích):** Giao diện chạy mượt mà trên Chrome, Edge, Safari; hỗ trợ responsive layout.

---

## 3. CHƯƠNG 3: SƠ ĐỒ USE CASE TỔNG QUÁT TOÀN HỆ THỐNG

### 3.1. Các Tác nhân Hệ thống (Actors)
1. **Học sinh (Student):** Người học chính của hệ thống, tương tác trực tiếp với cây tri thức, làm bài kiểm tra thích ứng, tra cứu ảnh và trò chuyện với AI.
2. **Giáo viên / Quản trị Nội dung (Teacher / Content Admin):** Quản lý bài giảng, biên soạn câu hỏi, thiết lập liên kết đồ thị tri thức, theo dõi báo cáo năng lực học sinh.
3. **Quản trị viên Hệ thống (Superadmin):** Quản lý tài khoản, phân quyền, giám sát tài nguyên, cấu hình mô hình AI và các tham số thuật toán.
4. **Hệ thống AI / Background Worker (AI Engine & Celery - Secondary Actor):** Thực hiện tính toán thích ứng ngầm (CAT, GKT, Vector Search, LLM Generation).

### 3.2. Sơ đồ Use Case Tổng quát (Overall Use Case Diagram)

```mermaid
flowchart TD
    %% Định nghĩa Actors
    Student(["👤 Học sinh (Student)"])
    Teacher(["👨‍🏫 Giáo viên (Teacher)"])
    Superadmin(["🛡️ Quản trị viên (Superadmin)"])
    AIEngine(["🤖 AI Engine / Celery Services"])

    %% Subsystem Boundaries
    subgraph System ["HỆ THỐNG HỌC TẬP THÍCH ỨNG LỊCH SỬ VIỆT NAM"]
        subgraph Sub_Auth ["Xác thực & Người dùng"]
            UC_Auth["UC01: Đăng nhập / Đăng ký"]
            UC_Profile["UC02: Quản lý Hồ sơ cá nhân"]
            UC_UserMgmt["UC03: Quản lý Tài khoản & Phân quyền"]
        end

        subgraph Sub_Content ["Nội dung & Đồ thị Tri thức"]
            UC_ViewMap["UC04: Xem & Tương tác Cây tri thức (React Flow)"]
            UC_StudyLesson["UC05: Học bài giảng đa phương tiện"]
            UC_ManageGraph["UC06: Quản lý Chủ đề & Cung Đồ thị (Node/Edge)"]
            UC_ManageQuestions["UC07: Quản lý Ngân hàng câu hỏi (Gán tham số IRT)"]
        end

        subgraph Sub_Adaptive ["Kiểm tra Thích ứng & Đánh giá Tri thức"]
            UC_TakeCAT["UC08: Làm bài kiểm tra thích ứng (CAT)"]
            UC_LogInteraction["UC09: Ghi nhận & Mã hóa chuỗi tương tác"]
            UC_CalcMastery["UC10: Dự đoán Mastery Score (GKT/SAKT)"]
            UC_Recommend["UC11: Nhận lộ trình thích ứng & Khắc phục lỗ hổng"]
            UC_ViewReport["UC12: Xem Báo cáo & Phân tích Năng lực Lớp học"]
        end

        subgraph Sub_AI ["Trợ lý AI & Visual RAG"]
            UC_VisualRAG["UC13: Quét ảnh từ Camera & Tra cứu Lịch sử (Visual RAG)"]
            UC_Roleplay["UC14: Trò chuyện nhập vai Nhân vật Lịch sử"]
            UC_ConfigAI["UC15: Cấu hình Mô hình & Tham số AI"]
        end
    end

    %% Tương tác của Học sinh
    Student --> UC_Auth
    Student --> UC_Profile
    Student --> UC_ViewMap
    Student --> UC_StudyLesson
    Student --> UC_TakeCAT
    Student --> UC_Recommend
    Student --> UC_VisualRAG
    Student --> UC_Roleplay

    %% Tương tác của Giáo viên
    Teacher --> UC_Auth
    Teacher --> UC_Profile
    Teacher --> UC_ManageGraph
    Teacher --> UC_ManageQuestions
    Teacher --> UC_ViewReport

    %% Tương tác của Superadmin
    Superadmin --> UC_Auth
    Superadmin --> UC_UserMgmt
    Superadmin --> UC_ConfigAI

    %% Quan hệ giữa các Use Cases
    UC_TakeCAT -.->|<<include>>| UC_LogInteraction
    UC_LogInteraction -.->|Kích hoạt| AIEngine
    AIEngine -.->|Thực thi| UC_CalcMastery
    UC_CalcMastery -.->|Cập nhật màu sắc| UC_ViewMap
    UC_CalcMastery -.->|Đề xuất ôn tập| UC_Recommend
    AIEngine -.->|Phục vụ| UC_VisualRAG
    AIEngine -.->|Phục vụ| UC_Roleplay
```

---

## 4. CHƯƠNG 4: SƠ ĐỒ VÀ ĐẶC TẢ USE CASE CHI TIẾT TỪNG MODULE (9 MODULES)

---

### 4.1. Module 1: Quản lý Người dùng & Phân quyền (Auth & RBAC)

#### A. Sơ đồ Use Case Chi tiết

```mermaid
flowchart LR
    User(["👤 Người dùng (Chung)"])
    Admin(["🛡️ Superadmin"])

    subgraph Module1 ["Module 1: Quản lý Người dùng & Phân quyền"]
        UC1_1["Đăng ký tài khoản"]
        UC1_2["Đăng nhập hệ thống (OAuth2 JWT)"]
        UC1_3["Đổi mật khẩu / Quên mật khẩu"]
        UC1_4["Cập nhật thông tin cá nhân"]
        UC1_5["Quản lý danh sách tài khoản"]
        UC1_6["Gán vai trò & Phân quyền (RBAC)"]
        UC1_7["Khóa / Mở khóa tài khoản"]
    end

    User --> UC1_1
    User --> UC1_2
    User --> UC1_3
    User --> UC1_4

    Admin --> UC1_5
    Admin --> UC1_6
    Admin --> UC1_7

    UC1_2 -.->|<<include>>| UC1_VerifyToken["Xác thực JWT Token"]
```

#### B. Bảng Đặc tả Use Case: `Đăng nhập hệ thống (UC1_2)`
- **Mã Use Case:** `UC-AUTH-02`
- **Tác nhân chính:** Người dùng (Học sinh, Giáo viên, Quản trị viên).
- **Mục đích:** Cấp quyền truy cập hệ thống và định tuyến đến đúng Micro-frontend tương ứng.
- **Tiền điều kiện:** Người dùng đã có tài khoản tồn tại trong hệ thống.
- **Luồng sự kiện chính (Basic Flow):**
  1. Người dùng nhập Email/Tên đăng nhập và Mật khẩu trên Shell App.
  2. Frontend gửi yêu cầu `POST /api/v1/auth/login` tới API Gateway.
  3. Hệ thống kiểm tra thông tin và kiểm tra trạng thái kích hoạt tài khoản.
  4. Hệ thống cấp cặp mã: `access_token` (ngắn hạn) và `refresh_token` (dài hạn) chứa payload phân vai trò (role: `student` | `teacher` | `superadmin`).
  5. Shell App lưu token bảo mật (HttpOnly cookie hoặc memory), dựa vào role để chuyển hướng đến `mfe-portal`, `mfe-admin` hoặc `mfe-superadmin`.
- **Hậu điều kiện:** Người dùng đăng nhập thành công và truy cập đúng phân hệ.

---

### 4.2. Module 2: Quản lý Nội dung & Đồ thị Kiến thức (Knowledge Graph)

#### A. Sơ đồ Use Case Chi tiết

```mermaid
flowchart LR
    Teacher(["👨‍🏫 Giáo viên / Admin"])

    subgraph Module2 ["Module 2: Quản lý Nội dung & Đồ thị Kiến thức"]
        UC2_1["Quản lý Chương / Thời kỳ Lịch sử"]
        UC2_2["Quản lý Chủ đề / Tiết học (Node)"]
        UC2_3["Thiết lập Quan hệ Tiên quyết (Prerequisite Edge)"]
        UC2_4["Thiết lập Quan hệ Niên đại & Nhân quả"]
        UC2_5["Xem trước (Preview) Đồ thị Kiến thức"]
        UC2_6["Soạn thảo Nội dung Bài giảng Đa phương tiện"]
    end

    Teacher --> UC2_1
    Teacher --> UC2_2
    Teacher --> UC2_3
    Teacher --> UC2_4
    Teacher --> UC2_5
    Teacher --> UC2_6

    UC2_3 -.->|<<include>>| UC2_CheckCycle["Kiểm tra chu trình (DAG Validation)"]
```

#### B. Bảng Đặc tả Use Case: `Thiết lập Quan hệ Tiên quyết (UC2_3)`
- **Mã Use Case:** `UC-GRAPH-03`
- **Tác nhân chính:** Giáo viên.
- **Mục đích:** Ràng buộc thứ tự logic giữa các bài học lịch sử để phục vụ mô hình GKT và thuật toán khóa bài.
- **Tiền điều kiện:** Các Chủ đề (Node) liên quan đã được tạo trước.
- **Luồng sự kiện chính (Basic Flow):**
  1. Giáo viên chọn Chủ đề nguồn ($Topic_A$) và Chủ đề đích ($Topic_B$).
  2. Chọn kiểu quan hệ: `PREREQUISITE` (tiên quyết - phải hiểu A mới học được B) hoặc `CHRONOLOGICAL` (trước sau theo niên đại).
  3. Hệ thống kích hoạt thuật toán phát hiện chu trình (Cycle Detection bằng NetworkX/DFS).
  4. Nếu hợp lệ (đồ thị vẫn là Directed Acyclic Graph - DAG), hệ thống ghi quan hệ vào bảng `topic_relations`.
  5. Đồ thị xem trước tự động cập nhật liên kết.
- **Ngoại lệ (Alternative Flow):** Nếu tạo mối quan hệ tạo ra chu trình khép kín (ví dụ: $A \rightarrow B \rightarrow C \rightarrow A$), hệ thống cảnh báo lỗi: *"Quan hệ đồ thị bị xung đột logic lặp"* và hủy thao tác.

---

### 4.3. Module 3: Học tập & Sơ đồ Cây Tri thức Tương tác (React Flow Map)

#### A. Sơ đồ Use Case Chi tiết

```mermaid
flowchart LR
    Student(["👤 Học sinh"])

    subgraph Module3 ["Module 3: Học tập & Sơ đồ Cây Tri thức (React Flow)"]
        UC3_1["Xem Bản đồ Tri thức Lịch sử (Interactive Map)"]
        UC3_2["Phóng to, Thu nhỏ, Kéo di chuyển bản đồ (Pan/Zoom)"]
        UC3_3["Xem Chi tiết Trạng thái Nút (Mastery, Điểm, Khóa)"]
        UC3_4["Mở Nội dung Bài học từ Nút (Slide, Video, Text)"]
        UC3_5["Lọc Bản đồ theo Thời kỳ Lịch sử"]
        UC3_6["Chuyển nhanh sang Làm bài Kiểm tra từ Nút"]
    end

    Student --> UC3_1
    Student --> UC3_2
    Student --> UC3_3
    Student --> UC3_4
    Student --> UC3_5
    Student --> UC3_6

    UC3_1 -.->|<<include>>| UC3_RenderColor["Render màu sắc động (Xanh/Vàng/Xám)"]
```

#### B. Bảng Đặc tả Use Case: `Xem Bản đồ Tri thức Lịch sử (UC3_1)`
- **Mã Use Case:** `UC-MAP-01`
- **Tác nhân chính:** Học sinh.
- **Mục đích:** Trực quan hóa toàn bộ lộ trình môn Lịch sử Việt Nam dưới dạng cây tri thức tương tác bằng React Flow.
- **Luồng sự kiện chính (Basic Flow):**
  1. Học sinh truy cập trang chủ Portal Học sinh.
  2. Frontend gửi request lấy cấu trúc đồ thị và điểm Mastery cá nhân của học sinh: `GET /api/v1/graph/my-tree`.
  3. Hệ thống tính toán màu sắc cho từng node:
     - $Mastery \ge 80\% \rightarrow$ **Màu Xanh** (Đã thành thạo).
     - $60\% \le Mastery < 80\% \rightarrow$ **Màu Vàng** (Cần củng cố).
     - $Mastery < 60\% \rightarrow$ **Màu Đỏ/Cam** (Lỗ hổng kiến thức).
     - Nút chưa đủ điều kiện tiên quyết $\rightarrow$ **Màu Xám** (Khóa).
  4. Thư viện React Flow render mạng lưới các nút bài học với hiệu ứng mượt mà.
  5. Học sinh có thể nhấn vào bất kỳ nút nào mở được để bắt đầu học hoặc làm bài test.

---

### 4.4. Module 4: Kiểm tra Thích ứng Máy tính (CAT Assessment - IRT)

#### A. Sơ đồ Use Case Chi tiết

```mermaid
flowchart LR
    Student(["👤 Học sinh"])
    Teacher(["👨‍🏫 Giáo viên"])
    CATEngine(["⚙️ CAT Engine"])

    subgraph Module4 ["Module 4: Kiểm tra Thích ứng Máy tính (CAT)"]
        UC4_1["Bắt đầu Bài kiểm tra Thích ứng (Chọn Chủ đề)"]
        UC4_2["Nhận câu hỏi thích ứng theo năng lực"]
        UC4_3["Trả lời câu hỏi & Nộp câu"]
        UC4_4["Theo dõi Tiến trình & Đồng hồ đếm ngược"]
        UC4_5["Kết thúc bài kiểm tra & Xem tóm tắt kết quả"]
        UC4_6["Ngân hàng câu hỏi gán tham số IRT (a, b, c)"]
    end

    Student --> UC4_1
    Student --> UC4_2
    Student --> UC4_3
    Student --> UC4_4
    Student --> UC4_5

    Teacher --> UC4_6

    UC4_3 -.->|<<include>>| UC4_CalcAbility["Ước lượng năng lực tức thời θ"]
    UC4_CalcAbility -.-> CATEngine
    CATEngine -.->|<<include>>| UC4_SelectNext["Chọn câu hỏi tiếp theo theo Fisher Information"]
```

#### B. Bảng Đặc tả Use Case: `Làm bài kiểm tra thích ứng (UC4_1 -> UC4_3)`
- **Mã Use Case:** `UC-CAT-01`
- **Tác nhân chính:** Học sinh.
- **Tác nhân hỗ trợ:** CAT Engine (Thuật toán Item Response Theory - IRT).
- **Mục đích:** Đánh giá chính xác trình độ học sinh trong số lượng câu hỏi tối thiểu bằng cách tự động điều chỉnh độ khó theo từng câu.
- **Luồng sự kiện chính (Basic Flow):**
  1. Học sinh bấm "Bắt đầu làm bài kiểm tra thích ứng" cho một chiến dịch lịch sử.
  2. Năng lực khởi tạo ban đầu $\theta_0 = 0.0$ (trung bình).
  3. CAT Engine chọn câu hỏi đầu tiên có độ khó $b \approx 0.0$.
  4. Học sinh chọn đáp án và nộp câu trả lời:
     - Nếu trả lời **ĐÚNG**: Ước lượng năng lực tăng $\theta_t > \theta_{t-1}$. Câu tiếp theo được chọn có độ khó cao hơn.
     - Nếu trả lời **SAI**: Ước lượng năng lực giảm $\theta_t < \theta_{t-1}$. Câu tiếp theo được chọn có độ khó dễ hơn.
  5. Sau mỗi câu hỏi, kiểm tra điều kiện dừng:
     - Sai số chuẩn năng lực $SE(\theta) \le 0.3$, HOẶC
     - Số câu hỏi đạt ngưỡng tối đa (ví dụ: 10 câu).
  6. Hệ thống kết thúc bài kiểm tra, hiển thị năng lực ước lượng và chuyển chuỗi tương tác sang Module 5.

---

### 4.5. Module 5: Thu thập & Mã hóa Dữ liệu Học tập (Interaction Pipeline)

#### A. Sơ đồ Use Case Chi tiết

```mermaid
flowchart LR
    Student(["👤 Học sinh"])
    CeleryWorker(["⚡ Celery Worker"])

    subgraph Module5 ["Module 5: Thu thập & Mã hóa Dữ liệu Học tập"]
        UC5_1["Gửi sự kiện tương tác (Answer Event)"]
        UC5_2["Ghi nhận log vào bảng user_interactions"]
        UC5_3["Ghi nhận thời gian suy nghĩ (Response Time)"]
        UC5_4["Đẩy Task đóng gói vào Redis Queue"]
        UC5_5["Mã hóa Chuỗi tương tác thành Tensor Batches"]
        UC5_6["Kiểm tra & Làm sạch dữ liệu chuỗi (Data Validation)"]
    end

    Student --> UC5_1
    UC5_1 -.->|<<include>>| UC5_2
    UC5_1 -.->|<<include>>| UC5_3
    UC5_2 -.-> UC5_4
    UC5_4 -.-> CeleryWorker
    CeleryWorker --> UC5_5
    CeleryWorker --> UC5_6
```

#### B. Bảng Đặc tả Use Case: `Mã hóa Chuỗi tương tác thành Tensor Batches (UC5_5)`
- **Mã Use Case:** `UC-PIPE-02`
- **Tác nhân chính:** Celery Worker (Background Process).
- **Mục đích:** Chuyển đổi dữ liệu tương tác thô của học sinh từ CSDL quan hệ thành dạng ma trận số học (Tensor) để cung cấp cho mô hình Deep Learning PyTorch.
- **Luồng sự kiện chính (Basic Flow):**
  1. Khi một bài kiểm tra hoàn thành, API Gateway phát sự kiện `process_student_interactions(user_id, topic_id)`.
  2. Celery Worker lấy chuỗi tương tác gần nhất của học sinh gồm các cặp $(concept\_id_t, is\_correct_t, time\_spent_t)$ xếp theo thứ tự thời gian $t = 1 \dots T$.
  3. Mã hóa token đầu vào: $x_t = concept\_id_t + is\_correct_t \times N_{concepts}$.
  4. Ghép batch và đệm (padding) chuỗi về độ dài cố định $L = 50$.
  5. Đẩy tensor này qua HTTP call nội bộ tới AI Service (:8001).

---

### 4.6. Module 6: Đánh giá Năng lực Tri thức bằng Học sâu (DL Engine - GKT/SAKT)

#### A. Sơ đồ Use Case Chi tiết

```mermaid
flowchart LR
    SystemGateway(["🖥️ Backend Core"])
    AIEngineService(["🧠 PyTorch AI Service (:8001)"])
    Superadmin(["🛡️ Superadmin"])

    subgraph Module6 ["Module 6: Đánh giá Năng lực Tri thức bằng Học sâu"]
        UC6_1["Tiếp nhận Tensor chuỗi học tập"]
        UC6_2["Nhúng Biểu diễn Đồ thị Kiến thức (Graph Embedding)"]
        UC6_3["Self-Attention trên Chuỗi Tương tác (SAKT Layer)"]
        UC6_4["Suy luận Trạng thái Tri thức (Mastery State Prediction)"]
        UC6_5["Lưu trữ Mastery Score vào PostgreSQL"]
        UC6_6["Benchmark & Giám sát Hiệu năng Mô hình (AUC / Loss)"]
    end

    SystemGateway --> UC6_1
    UC6_1 --> UC6_2
    UC6_2 --> UC6_3
    UC6_3 --> UC6_4
    UC6_4 --> UC6_5
    Superadmin --> UC6_6

    UC6_2 -.-> AIEngineService
    UC6_3 -.-> AIEngineService
    UC6_4 -.-> AIEngineService
```

#### B. Bảng Đặc tả Use Case: `Suy luận Trạng thái Tri thức (UC6_4)`
- **Mã Use Case:** `UC-DL-03`
- **Tác nhân chính:** PyTorch AI Service.
- **Mục đích:** Tính toán xác suất thành thạo của học sinh trên tất cả các khái niệm trong Đồ thị Lịch sử tại thời điểm hiện tại.
- **Đầu vào:** Tensor biểu diễn lịch sử làm bài + Ma trận kề của Knowledge Graph.
- **Đầu ra:** Vector Mastery Score $\mathbf{M} \in \mathbb{R}^K$ với $K$ là tổng số chủ đề, mỗi phần tử $M_k \in [0.0, 1.0]$.
- **Luồng sự kiện chính (Basic Flow):**
  1. AI Service nhận request từ API Gateway: `POST /api/v1/ai/predict-mastery`.
  2. Mô hình nạp trọng số đã huấn luyện (SAKT + GKT) thực hiện forward pass.
  3. Tầng Graph Embedding truyền lan ảnh hưởng: Nếu học sinh làm sai câu về *Chiến dịch Biên giới 1950*, độ hiểu biết của nút liên quan như *Kế hoạch Rơ-ve* cũng bị điều chỉnh giảm tương ứng.
  4. Trả kết quả vector dự đoán về Core Backend trong thời gian $< 150ms$.
  5. Cập nhật bảng `mastery_scores` trong CSDL.

---

### 4.7. Module 7: Đề xuất Lộ trình Thích ứng & Khắc phục Lỗ hổng (Adaptive Engine)

#### A. Sơ đồ Use Case Chi tiết

```mermaid
flowchart LR
    Student(["👤 Học sinh"])
    RecommendEngine(["🎯 Recommendation Engine"])

    subgraph Module7 ["Module 7: Đề xuất Lộ trình Thích ứng & Khắc phục Lỗ hổng"]
        UC7_1["Phát hiện Lỗ hổng Kiến thức (Mastery < 60%)"]
        UC7_2["Truy vết Nguyên nhân Tiên quyết (Prerequisite Backtracking)"]
        UC7_3["Sinh Danh sách Bài ôn tập Cá nhân hóa"]
        UC7_4["Nhận Thông báo Đề xuất trên Cây Tri thức"]
        UC7_5["Thực hiện Bài học Bù đắp Lỗ hổng"]
        UC7_6["Cập nhật Trạng thái Nút sau khi Hoàn thành Ôn tập"]
    end

    RecommendEngine --> UC7_1
    UC7_1 --> UC7_2
    UC7_2 --> UC7_3
    UC7_3 --> UC7_4
    Student --> UC7_4
    Student --> UC7_5
    UC7_5 --> UC7_6
```

#### B. Bảng Đặc tả Use Case: `Sinh Danh sách Bài ôn tập Cá nhân hóa (UC7_3)`
- **Mã Use Case:** `UC-REC-02`
- **Tác nhân chính:** Recommendation Engine.
- **Mục đích:** Tự động điều hướng học sinh quay lại lấp lỗ hổng trước khi cho phép học tiếp các sự kiện lịch sử phức tạp hơn.
- **Luồng sự kiện chính (Basic Flow):**
  1. Quét kết quả Mastery Score từ Module 6.
  2. Xác định tập các nút có điểm $M_k < 0.6$.
  3. Với mỗi nút bị hổng, duyệt ngược trên cây tri thức: Nếu nút cha (tiên quyết) cũng bị hổng, xếp nút cha lên ưu tiên cao hơn.
  4. Sinh ra "Gói khắc phục nhanh" (Micro-Remediation Pack): Gồm 1 tóm tắt sự kiện 3 phút + 3 câu hỏi kiểm tra lại.
  5. Gửi socket/cập nhật UI hiển thị nút cảnh báo trên Cây tri thức React Flow.

---

### 4.8. Module 8: Quét & Tra cứu Hình ảnh Lịch sử qua Camera (Visual RAG)

#### A. Sơ đồ Use Case Chi tiết

```mermaid
flowchart LR
    Student(["👤 Học sinh"])
    CameraDevice(["📷 Camera / Webcam Thiết bị"])
    VectorDB[("🗄️ Vector DB (pgvector)")]
    VLM(["🖼️ Multimodal LLM (Qwen2-VL)"])

    subgraph Module8 ["Module 8: Quét & Tra cứu Hình ảnh Lịch sử (Visual RAG)"]
        UC8_1["Quét ảnh / Chụp ảnh trực tiếp từ Camera"]
        UC8_2["Tải ảnh tư liệu từ Thư viện (Dự phòng)"]
        UC8_3["Căn chỉnh khung ngắm & Cắt vùng ảnh (Crop / Bounding Box)"]
        UC8_4["Tiền xử lý ảnh (Khử nhiễu, Tăng sáng)"]
        UC8_5["Trích xuất Vector Đặc trưng Hình ảnh (CLIP Embeddings)"]
        UC8_6["Tìm kiếm Top-K Hiện vật / Sự kiện tương đồng trong Vector DB"]
        UC8_7["Tổng hợp Ngữ cảnh Tư liệu Lịch sử chính thống"]
        UC8_8["Sinh Câu trả lời Giải thích Bối cảnh Lịch sử chi tiết"]
        UC8_9["Liên kết Hiện vật tới Nút bài học trên Cây tri thức"]
    end

    Student --> UC8_1
    Student --> UC8_2
    UC8_1 -.->|Kích hoạt Web Camera API| CameraDevice
    UC8_1 --> UC8_3
    UC8_2 --> UC8_3
    UC8_3 --> UC8_4
    UC8_4 --> UC8_5
    UC8_5 --> UC8_6
    UC8_6 -.-> VectorDB
    UC8_6 --> UC8_7
    UC8_7 --> UC8_8
    UC8_8 -.-> VLM
    UC8_8 --> Student
    UC8_8 --> UC8_9
```

#### B. Bảng Đặc tả Use Case: `Quét ảnh trực tiếp từ Camera & Tra cứu Tư liệu (UC8_1 -> UC8_8)`
- **Mã Use Case:** `UC-VRAG-01`
- **Tác nhân chính:** Học sinh.
- **Tác nhân hỗ trợ:** Camera/Webcam thiết bị, Vector DB, Multimodal LLM (Qwen2-VL / CLIP).
- **Mục đích:** Cho phép học sinh sử dụng Camera trên điện thoại thông minh, máy tính bảng hoặc webcam laptop để **quét trực tiếp các bức ảnh tư liệu lịch sử** (trong sách giáo khoa, phòng truyền thống, di tích lịch sử hoặc bảo tàng) để nhận diện và tra cứu thông tin chuyên sâu ngay tức thì.
- **Tiền điều kiện:** 
  1. Thiết bị có camera/webcam hoạt động.
  2. Trình duyệt được cấp quyền truy cập Camera thông qua HTML5 MediaDevices API (`getUserMedia`).
- **Luồng sự kiện chính (Basic Flow):**
  1. Học sinh nhấn nút **"Quét ảnh Lịch sử" (Camera Scanner)** trên Portal (`apps/mfe-portal`).
  2. Hệ thống kích hoạt camera và hiển thị màn hình khung ngắm trực tiếp (Live Camera Viewfinder) với đường viền hướng dẫn căn khung tài liệu.
  3. Học sinh hướng camera vào bức ảnh lịch sử cần tìm hiểu. Hệ thống hỗ trợ 2 chế độ:
     - **Chế độ Tự động quét (Auto-scan):** Tự phát hiện biên ảnh tài liệu và tự động chụp khi ảnh ổn định, không rung lắc.
     - **Chế độ Chụp thủ công (Manual Capture):** Học sinh bấm nút chụp khi đã căn góc ưng ý.
  4. Sau khi chụp, giao diện cung cấp công cụ tương tác:
     - **Cắt xén thông minh (Smart Crop / Bounding Box):** Giúp khoanh vùng đúng nhân vật hoặc hiện vật chính, loại bỏ phần thừa xung quanh.
     - **Xoay ảnh & Tăng cường chất lượng:** Tự động cân bằng sáng và tăng độ tương phản cho ảnh chụp tư liệu cũ.
  5. Học sinh xác nhận quét $\rightarrow$ Ảnh được nén và gửi tới AI Engine:
     - Trích xuất vector đặc trưng đa phương thức (CLIP Image Embedding).
     - Truy vấn Vector DB tìm ra Top-3 tư liệu lịch sử có độ tương đồng cao nhất ($\ge 80\%$).
  6. AI Engine chuyển ảnh và các đoạn sử liệu trích xuất vào Multimodal LLM (Qwen2-VL) để tổng hợp câu trả lời:
     - **Tên sự kiện / Hiện vật:** (Ví dụ: *Xe tăng 390 húc đổ cổng Dinh Độc Lập*).
     - **Thời gian & Địa điểm:** (Ví dụ: *Trưa ngày 30/4/1975, Sài Gòn*).
     - **Nhân vật & Bối cảnh lịch sử:** Phân tích ý nghĩa bước ngoặt của hình ảnh trong toàn bộ chiến dịch.
  7. Hệ thống gắn kèm nút tương tác: **"Xem vị trí bài học trên Cây tri thức"** để học sinh nhấn vào và chuyển thẳng đến node bài học liên quan trên React Flow.
- **Luồng ngoại lệ (Alternative Flows):**
  - **A1 - Người dùng từ chối cấp quyền Camera:** Hệ thống hiển thị thông báo hướng dẫn bật quyền trong cài đặt trình duyệt, đồng thời gợi ý chuyển sang chế độ dự phòng: **"Tải ảnh từ thư viện máy"** (`UC8_2`).
  - **A2 - Ảnh chụp quá mờ hoặc thiếu sáng:** Hệ thống đưa ra cảnh báo: *"Ảnh chụp bị mờ hoặc không đủ độ sáng. Vui lòng giữ chắc tay và chụp lại, hoặc dùng tính năng tăng sáng"*.

---

### 4.9. Module 9: Trợ lý Sư phạm AI & Nhập vai Nhân vật Lịch sử (Roleplay Agent)

#### A. Sơ đồ Use Case Chi tiết

```mermaid
flowchart LR
    Student(["👤 Học sinh"])
    Teacher(["👨‍🏫 Giáo viên"])
    LLMService(["💬 LLM Service (Roleplay Agent)"])

    subgraph Module9 ["Module 9: Trợ lý Sư phạm AI & Nhập vai Nhân vật Lịch sử"]
        UC9_1["Xem Lời khuyên Học tập Tự nhiên từ AI Tutor"]
        UC9_2["Chọn Nhân vật Lịch sử muốn Phỏng vấn"]
        UC9_3["Gửi Câu hỏi / Trò chuyện với Nhân vật Lịch sử"]
        UC9_4["Nhận Phản hồi Nhập vai (Giữ đúng khẩu khí, sự thật sử)"]
        UC9_5["Cấu hình System Prompt & Rào chắn (Guardrails) Nhân vật"]
        UC9_6["Xem Lịch sử Hội thoại & Đánh giá mức độ hữu ích"]
    end

    Student --> UC9_1
    Student --> UC9_2
    Student --> UC9_3
    Student --> UC9_4
    Student --> UC9_6

    Teacher --> UC9_5

    UC9_1 -.-> LLMService
    UC9_3 -.-> LLMService
    LLMService -.-> UC9_4
```

#### B. Bảng Đặc tả Use Case: `Trò chuyện nhập vai Nhân vật Lịch sử (UC9_3)`
- **Mã Use Case:** `UC-ROLE-02`
- **Tác nhân chính:** Học sinh.
- **Tác nhân hỗ trợ:** LLM Service.
- **Mục đích:** Tạo trải nghiệm học tập sinh động bằng cách phỏng vấn trực tiếp nhân vật lịch sử về các quyết định chiến lược.
- **Luồng sự kiện chính (Basic Flow):**
  1. Học sinh chọn nhân vật: *Đại tướng Võ Nguyên Giáp*.
  2. Học sinh đặt câu hỏi: *"Thưa Đại tướng, tại sao trong Chiến dịch Điện Biên Phủ, Người lại quyết định chuyển từ phương châm 'Đánh nhanh thắng nhanh' sang 'Đánh chắc tiến chắc'?"*
  3. Hệ thống nạp System Prompt có guardrails nghiêm ngặt (dữ liệu lịch sử chuẩn, xưng hô tôn kính, giữ vững lập trường chính trị - lịch sử).
  4. AI phản hồi với khẩu khí điềm đạm, quyết đoán của Đại tướng: phân tích về tình hình thực tế chiến trường, tương quan hỏa lực và quyết định sinh tử rút pháo ra để bảo toàn lực lượng.
  5. Học sinh có thể tiếp tục hỏi sâu hơn hoặc lưu đoạn hội thoại vào sổ tay học tập.

---

## 5. CHƯƠNG 5: MA TRẬN PHÂN QUYỀN VAI TRÒ (RBAC MATRIX)

Bảng phân bổ quyền hạn của 3 nhóm tác nhân tương ứng với 9 Modules chức năng:

| STT | Phân hệ / Nhóm Chức năng | Học sinh (Student) | Giáo viên (Teacher) | Quản trị viên (Superadmin) |
| :---: | :--- | :---: | :---: | :---: |
| **1** | Đăng ký, Đăng nhập, Quản lý tài khoản | Chỉ tài khoản mình | Chỉ tài khoản mình | Toàn quyền (CRUD mọi user) |
| **2** | Xem Sơ đồ Cây tri thức (React Flow) | Toàn quyền xem cá nhân | Xem tổng thể mẫu | Xem tổng thể hệ thống |
| **3** | Soạn thảo Bài học & Cấu trúc Đồ thị | Chỉ đọc (Read) | Toàn quyền (CRUD Node/Edge) | Toàn quyền kiểm duyệt |
| **4** | Quản lý Ngân hàng câu hỏi (IRT Parameters) | Không có quyền | Toàn quyền (Thêm, gán $a, b, c$) | Toàn quyền |
| **5** | Làm bài kiểm tra thích ứng (CAT Test) | Toàn quyền làm bài | Làm thử nghiệm (Test mode) | Xem logs hệ thống |
| **6** | Xem Mastery Score & Điểm thành thạo | Xem của chính mình | Xem của học sinh trong lớp | Xem toàn bộ hệ thống |
| **7** | Nhận Lộ trình đề xuất thích ứng | Cá nhân hóa theo ID | Xem mẫu đề xuất | Giám sát thuật toán |
| **8** | Tra cứu Hình ảnh Lịch sử (Visual RAG) | Tải ảnh & Nhận giải thích | Tải ảnh & Đóng góp dữ liệu ảnh | Quản lý Vector Store |
| **9** | Trò chuyện AI Roleplay & Nhận lời khuyên | Toàn quyền trò chuyện | Cấu hình Prompting/Guardrails| Cấu hình Model Provider & API Key |

---

## 6. KẾT LUẬN & ĐỊNH HƯỚNG BƯỚC TIẾP THEO CHO TUẦN 2

Tài liệu Đặc tả Yêu cầu Phần mềm (SRS) và Thiết kế Use Case của **Tuần 1** đã định hình rõ ràng:
1. **Kiến trúc nghiệp vụ đầy đủ cho cả 9 modules**, đảm bảo cân đối giữa yêu cầu học thuật của Học viện (PTIT) và thực tế lập trình.
2. **Sơ đồ Use Case tổng quát** và **9 sơ đồ Use Case chi tiết** cùng kịch bản mẫu cho từng phân hệ đều được biểu diễn trực quan bằng mã Mermaid chuẩn.

### Kế hoạch sẵn sàng chuyển giao cho Tuần 2:
- Tiến hành thiết kế **ERD Cơ sở Dữ liệu quan hệ PostgreSQL** (các bảng `users`, `topics`, `topic_relations`, `questions`, `user_interactions`, `mastery_scores`).
- Định nghĩa cấu trúc **Knowledge Graph** bằng NetworkX/Neo4j và thiết kế các **Sequence Diagrams** cho các luồng nghiệp vụ cốt lõi (CAT Loop, GKT Feedback Loop).
