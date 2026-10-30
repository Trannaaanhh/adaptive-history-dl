# TÀI LIỆU TUẦN 1: ĐẶC TẢ YÊU CẦU PHẦN MỀM (SRS) & THIẾT KẾ USE CASE
*(Phiên bản Ngôn ngữ Tự nhiên – Trực quan & Dễ hiểu)*

**HỌC VIỆN CÔNG NGHỆ BƯU CHÍNH VIỄN THÔNG (PTIT)**  
**ĐỀ TÀI:** *Xây dựng hệ thống học tập thích ứng môn Lịch sử Việt Nam sử dụng mô hình học sâu và kiến trúc phân tán Microservices/Micro-frontends để đánh giá quá trình học*

---

## MỤC LỤC
1. [CHƯƠNG 1: TỔNG QUAN ĐỀ TÀI & KHẢO SÁT HỆ THỐNG](#1-chương-1-tổng-quan-đề-tài--khảo-sát-hệ-thống)
2. [CHƯƠNG 2: DANH MỤC YÊU CẦU HỆ THỐNG (CHỨC NĂNG & PHI CHỨC NĂNG)](#2-chương-2-danh-mục-yêu-cầu-hệ-thống-chức-năng--phi-chức-năng)
3. [CHƯƠNG 3: SƠ ĐỒ USE CASE TỔNG QUÁT TOÀN HỆ THỐNG](#3-chương-3-sơ-đồ-use-case-tổng-quát-toàn-hệ-thống)
4. [CHƯƠNG 4: SƠ ĐỒ VÀ MÔ TẢ CHI TIẾT TỪNG PHÂN HỆ THEO 3 NHÓM NGƯỜI DÙNG](#4-chương-4-sơ-đồ-và-mô-tả-chi-tiết-từng-phân-hệ-theo-3-nhóm-người-dùng)
   - [4.1. PHÂN HỆ 1: DÀNH CHO HỌC SINH (STUDENT / USER)](#41-phân-hệ-1-dành-cho-học-sinh-student--user)
     - [Module S1: Đăng nhập & Bản đồ Tri thức Tương tác Đổi màu](#module-s1-đăng-nhập--bản-đồ-tri-thức-tương-tác-đổi-màu)
     - [Module S2: Bài kiểm tra Tự co giãn Độ khó theo Sức học (CAT)](#module-s2-bài-kiểm-tra-tự-co-giãn-độ-khó-theo-sức-học-cat)
     - [Module S3: Đơn thuốc Ôn tập Siêu tốc 3 phút Khắc phục Lỗ hổng](#module-s3-đơn-thuốc-ôn-tập-siêu-tốc-3-phút-khắc-phục-lỗ-hổng)
     - [Module S4: Mở Camera Quét ảnh Tư liệu & Nghe Thuyết minh](#module-s4-mở-camera-quét-ảnh-tư-liệu--nghe-thuyết-minh)
     - [Module S5: Trợ lý Gia sư AI Lịch sử Thông minh (Text & Voice AI)](#415-module-s5-trợ-lý-gia-sư-ai-lịch-sử-thông-minh-text--voice-ai)
   - [4.2. PHÂN HỆ 2: DÀNH CHO GIÁO VIÊN (TEACHER)](#42-phân-hệ-2-dành-cho-giáo-viên-teacher)
     - [Module T1: Xây dựng Cây sự kiện Lịch sử & Nối sự kiện Nhân quả](#module-t1-xây-dựng-cây-sự-kiện-lịch-sử--nối-sự-kiện-nhân-quả)
     - [Module T2: Quản lý Ngân hàng Câu hỏi Trắc nghiệm Phân hóa Độ khó](#module-t2-quản-lý-ngân-hàng-câu-hỏi-trắc-nghiệm-phân-hóa-độ-khó)
     - [Module T3: Dashboard Báo cáo & Chẩn đoán Mức độ Hiểu bài của Lớp](#module-t3-dashboard-báo-cáo--chẩn-đoán-mức-độ-hiểu-bài-của-lớp)
     - [Module T4: Trợ lý Sư phạm GenAI: Tự lập Lộ trình & Soạn Đề thi Phân hóa](#module-t4-trợ-lý-sư-phạm-genai-tự-lập-lộ-trình--soạn-đề-thi-phân-hóa)
     - [Module T5: 1-Click Giao bài & Công tắc Quản lý Quyền Chatbot của Lớp](#module-t5-1-click-giao-bài--công-tắc-quản-lý-quyền-chatbot-của-lớp)
   - [4.3. PHÂN HỆ 3: DÀNH CHO QUẢN TRỊ VIÊN (ADMIN)](#43-phân-hệ-3-dành-cho-quản-trị-viên-admin)
     - [Module A1: Quản lý Danh sách Tài khoản & Phân quyền Người dùng](#module-a1-quản-lý-danh-sách-tài-khoản--phân-quyền-người-dùng)
     - [Module A2: Giám sát Hệ thống, Nhật ký Tương tác & Hiệu năng AI](#module-a2-giám-sát-hệ-thống-nhật-ký-tương-tác--hiệu-năng-ai)
     - [Module A3: Cài đặt Hàng rào Dữ liệu Chuẩn (Guardrails) & Cấu hình Cổng AI](#module-a3-cài-đặt-hàng-rào-dữ-liệu-chuẩn-guardrails--cấu-hình-cổng-ai)
5. [CHƯƠNG 5: BẢNG PHÂN QUYỀN TRUY CẬP (AI ĐƯỢC LÀM GÌ?)](#5-chương-5-bảng-phân-quyền-truy-cập-ai-được-làm-gì)
6. [CHƯƠNG 6: KẾT LUẬN & BƯỚC TIẾP THEO](#6-chương-6-kết-luận--bước-tiếp-theo)

---

## 1. CHƯƠNG 1: TỔNG QUAN ĐỀ TÀI & KHẢO SÁT HỆ THỐNG

### 1.1. Lý do ra đời của Hệ thống
Môn Lịch sử Việt Nam có khối lượng kiến thức rất lớn với nhiều mốc thời gian, chiến dịch và sự kiện quan trọng. Khi học Lịch sử trên các trang web học tập thông thường hiện nay, học sinh thường gặp phải các hạn chế sau:
- **Chỉ chấm điểm tổng kết:** Làm xong bài trắc nghiệm chỉ biết mình được $7/10$ điểm, nhưng không biết mình đang bị hổng ở đâu (quên nguyên nhân, nhầm lẫn diễn biến hay chưa hiểu ý nghĩa lịch sử).
- **Đề thi ai cũng giống nhau:** Tất cả học sinh phải làm chung một đề kiểm tra có độ khó cố định, khiến học sinh khá giỏi thấy nhàm chán, trong khi học sinh còn yếu lại cảm thấy quá tải và nản lòng.
- **Thiếu sự liên kết giữa các bài học:** Lịch sử có tính mắt xích rất chặt chẽ (ví dụ: *chưa hiểu Chiến dịch Biên Giới 1950 thì sẽ không hiểu được vì sao ta mở được đường tiếp tế để thắng ở Điện Biên Phủ 1954*). Nhưng sách giáo khoa hiện tại chỉ trình bày danh sách bài học từ trên xuống dưới dạng chữ, thiếu tính trực quan.

**Giải pháp của đề tài:** Xây dựng một hệ thống giống như **"Bản đồ game chiến dịch kết hợp Gia sư AI thông minh"**:
1. Vẽ toàn bộ các bài học thành một **Bản đồ cây sự kiện trực quan**, học sinh học đến đâu bản đồ sáng đèn đến đó.
2. Bài kiểm tra **tự động tăng/giảm độ khó theo sức học** từng bạn.
3. Học sinh hổng bài nào, hệ thống **báo màu vàng/đỏ và đưa ngay bài ôn ngắn 3 phút** để khắc phục.
4. Cho phép **bật Camera quét ảnh di tích/hiện vật** để nghe kể chuyện lịch sử và **trò chuyện trực tiếp với các vị tướng lịch sử**.

---

### 1.2. Khảo sát các hệ thống tương tự & Bài học kinh nghiệm

| Hệ thống khảo sát | Điểm hay | Điểm còn hạn chế | Bài học áp dụng cho đề tài |
| :--- | :--- | :--- | :--- |
| **Knewton (Mỹ)** | Gợi ý bài học cá nhân hóa rất tốt theo năng lực học sinh. | Hệ thống đóng, chi phí đắt đỏ, không có sơ đồ tri thức trực quan. | Áp dụng cơ chế: Học sinh làm bài đến đâu, hệ thống tự động đổi lộ trình đến đó. |
| **ASSISTments (Mỹ)** | Nền tảng nghiên cứu chuẩn về việc theo dõi quá trình tiếp thu kiến thức. | Giao diện cũ kỹ, trải nghiệm đơn điệu, không có AI đa phương tiện. | Sử dụng các công thức toán học đo độ hiểu bài để đưa vào phân tích môn Lịch sử. |
| **VietJack / Tuyensinh247** | Ngân hàng câu hỏi trắc nghiệm rất phong phú, sát đề thi ở Việt Nam. | Web tĩnh, bài kiểm tra cố định, không có AI phân tích xem học sinh hổng chỗ nào. | Số hóa câu hỏi bám sát chuẩn sách giáo khoa nhưng phân loại rõ câu dễ, câu vừa, câu khó. |
| **Nền tảng phân tán VNPT** | Thiết kế dạng nhiều cụm dịch vụ độc lập, chạy mượt mà, chịu tải lớn. | Chuyên dùng cho thiết bị bay, không phục vụ giáo dục. | Thiết kế phần mềm chia thành các khối độc lập (Microservices & Micro-frontends) giúp hệ thống chạy nhanh, dễ nâng cấp. |

---

## 2. CHƯƠNG 2: DANH MỤC YÊU CẦU HỆ THỐNG (CHỨC NĂNG & PHI CHỨC NĂNG)

### 2.1. Yêu cầu Chức năng (Hệ thống làm được những gì?)
- **Yêu cầu 1 (Vào hệ thống an toàn):** Đăng ký, đăng nhập bảo mật; tự động đưa Học sinh, Giáo viên và Quản trị viên vào đúng trang làm việc của mình.
- **Yêu cầu 2 (Cây sự kiện Lịch sử):** Cho phép thầy cô tạo bài học, nối các sự kiện có trước - có sau theo đúng trình tự thời gian và mối quan hệ nhân quả.
- **Yêu cầu 3 (Bản đồ tri thức đổi màu):** Học sinh xem sơ đồ học tập dạng cây; các nút bài học tự đổi màu: Xanh (đã hiểu vững), Vàng (cần ôn lại), Đỏ (bị hổng), Xám (đang khóa).
- **Yêu cầu 4 (Bài thi tự chỉnh độ khó):** Học sinh trả lời đúng thì câu sau tự động khó hơn; trả lời sai thì câu sau tự động dễ hơn.
- **Yêu cầu 5 (Ghi nhận thói quen làm bài):** Tự động ghi lại từng câu trả lời đúng/sai và thời gian suy nghĩ của học sinh để gửi cho AI phân tích.
- **Yêu cầu 6 (AI chẩn đoán độ hiểu bài):** Bộ não AI tính toán xem học sinh đang nắm vững bao nhiêu phần trăm của từng bài học trên toàn bộ bản đồ.
- **Yêu cầu 7 (Gợi ý ôn tập tức thì):** Khi phát hiện học sinh bị hổng phần nào, hệ thống lập tức báo vàng/đỏ và đưa ra bài ôn tập siêu tốc 3 phút đúng vào phần đó.
- **Yêu cầu 8 (Quét ảnh tư liệu qua Camera):** Học sinh dùng camera điện thoại hoặc laptop quét ảnh trong sách/bảo tàng để nghe AI giải thích bối cảnh lịch sử và mở bài học tương ứng.
- **Yêu cầu 9 (Trợ lý Chatbot Đa năng & Nhập vai Lịch sử):** 
  - *Đối với Học sinh:* Hỗ trợ cả Nhắn tin (Chữ) và Nói chuyện bằng Giọng nói (Micro & Voice AI); đóng vai Gia sư giải thích bài học đúng vào phần bị hổng; chế độ Nhập vai giúp học sinh phỏng vấn trực tiếp các vị tướng lịch sử.
  - *Đối với Giáo viên:* Trợ lý sư phạm thông minh – tự động lập lộ trình ôn tập và sinh đề thi trắc nghiệm phân loại độ khó (Dễ/Vừa/Khó) kèm đáp án; hỗ trợ "1-Click Giao bài" tới đúng nhóm học sinh bị điểm Vàng/Đỏ; kèm công tắc Bật/Tắt quyền dùng Chatbot của lớp.

### 2.2. Yêu cầu Phi chức năng (Hệ thống chạy mượt mà ra sao?)
- **Tốc độ nhanh:** Các trang web mở ra trong nháy mắt (dưới 0.3 giây); AI tính điểm hiểu bài chỉ mất chưa đầy nửa giây.
- **Độ chính xác của AI:** Trí tuệ nhân tạo chẩn đoán đúng mức độ hiểu bài của học sinh đạt trên 75%.
- **Dễ dùng & Đẹp mắt:** Giao diện hiện đại, dễ thao tác kéo thả trên máy tính, máy tính bảng và điện thoại di động.
- **Bảo mật:** Mật khẩu được mã hóa an toàn; học sinh không thể xem trộm đề thi hoặc can thiệp điểm số.

---

## 3. CHƯƠNG 3: SƠ ĐỒ USE CASE TỔNG QUÁT TOÀN HỆ THỐNG

### 3.1. Các Tác nhân Hệ thống (System Actors)
Hệ thống chỉ bao gồm **3 tác nhân con người (Actors)** tham gia tương tác trực tiếp:
1. **Học sinh (Student):** Người học chính – xem bản đồ bài học, làm bài kiểm tra thích ứng, quét ảnh qua camera, nhận gợi ý ôn tập và tương tác/nói chuyện cùng Trợ lý Gia sư AI Lịch sử.
2. **Giáo viên (Teacher):** Người phụ trách sư phạm – biên soạn nội dung, nối các mốc lịch sử, quản lý câu hỏi trắc nghiệm, theo dõi độ hiểu bài của lớp, yêu cầu AI lập lộ trình và tạo đề thi tự động, kèm công tắc bật/tắt chatbot cho học sinh.
3. **Quản trị viên (Admin):** Người quản lý kỹ thuật – cấp tài khoản, phân quyền, kiểm tra máy chủ và giám sát toàn bộ hệ thống.

*(Lưu ý: Các thuật toán AI, công cụ chọn câu hỏi và bộ xử lý dữ liệu hoạt động tự động bên trong hệ thống, đóng vai trò là chức năng nội tại, không phải là tác nhân bên ngoài).*

### 3.2. Sơ đồ Use Case Tổng quát

```mermaid
flowchart TD
    %% Định nghĩa duy nhất 3 Tác nhân con người
    Student(["👤 Học sinh (Student)"])
    Teacher(["👨‍🏫 Giáo viên (Teacher)"])
    Admin(["🛡️ Quản trị viên (Admin)"])

    %% Ranh giới Hệ thống
    subgraph System ["HỆ THỐNG HỌC TẬP THÍCH ỨNG LỊCH SỬ VIỆT NAM"]
        subgraph Group_Auth ["1. Cổng Đăng nhập & Tài khoản"]
            UC_Auth["Đăng ký & Đăng nhập vào đúng phân hệ"]
            UC_Profile["Xem & Sửa thông tin cá nhân"]
            UC_UserMgmt["Quản lý danh sách tài khoản toàn trường"]
        end

        subgraph Group_Content ["2. Nội dung & Bản đồ Tri thức"]
            UC_ViewMap["Xem Bản đồ Tri thức Lịch sử đổi màu"]
            UC_StudyLesson["Xem tóm tắt bài học & tư liệu"]
            UC_ManageGraph["Xây dựng Cây sự kiện có trước - có sau"]
            UC_ManageQuestions["Soạn ngân hàng câu hỏi (Dễ / Vừa / Khó)"]
        end

        subgraph Group_Adaptive ["3. Kiểm tra Thích ứng & Điểm Hiểu bài"]
            UC_TakeCAT["Làm bài kiểm tra tự đổi độ khó"]
            UC_LogInteraction["Ghi nhận thói quen làm bài"]
            UC_CalcMastery["Chẩn đoán phần trăm hiểu bài từng chủ đề"]
            UC_Recommend["Nhận bài ôn tập 3 phút bù đắp lỗ hổng"]
            UC_ViewReport["Xem báo cáo sức học của cả lớp"]
        end

        subgraph Group_AI ["4. Quét Ảnh Camera & Trợ lý Chatbot AI (Text & Voice)"]
            UC_VisualRAG["Mở Camera quét ảnh tư liệu Lịch sử"]
            UC_AITutor["Trò chuyện & Nói chuyện Micro cùng Trợ lý Gia sư AI Lịch sử (Text & Voice)"]
            UC_GenRoadmap["Giáo viên yêu cầu AI lập Lộ trình & Soạn đề thi tự động"]
            UC_PublishExam["1-Click Giao đề thi & lộ trình tới học sinh yếu"]
            UC_ToggleChat["Giáo viên Bật / Tắt quyền dùng Chatbot của Học sinh"]
            UC_ConfigAI["Cài đặt tham số hoạt động cho hệ thống AI"]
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
    Student --> UC_AITutor

    %% Tương tác của Giáo viên
    Teacher --> UC_Auth
    Teacher --> UC_Profile
    Teacher --> UC_ManageGraph
    Teacher --> UC_ManageQuestions
    Teacher --> UC_ViewReport
    Teacher --> UC_AITutor
    Teacher --> UC_GenRoadmap
    Teacher --> UC_PublishExam
    Teacher --> UC_ToggleChat

    %% Tương tác của Quản trị viên (Admin)
    Admin --> UC_Auth
    Admin --> UC_UserMgmt
    Admin --> UC_ConfigAI

    %% Quan hệ bao hàm nội bộ bên trong hệ thống
    UC_TakeCAT -.->|<<include>>| UC_LogInteraction
    UC_TakeCAT -.->|<<include>>| UC_CalcMastery
    UC_CalcMastery -.->|Tự động cập nhật| UC_ViewMap
    UC_CalcMastery -.->|Tự động đề xuất| UC_Recommend
    UC_GenRoadmap -.->|<<include>>| UC_PublishExam
```

---

## 4. CHƯƠNG 4: SƠ ĐỒ VÀ MÔ TẢ CHI TIẾT TỪNG PHÂN HỆ THEO 3 NHÓM NGƯỜI DÙNG

---

### 4.1. PHÂN HỆ 1: DÀNH CHO HỌC SINH (STUDENT / USER)

Phân hệ dành riêng cho người học, tập trung vào trải nghiệm trực quan, hứng thú và cá nhân hóa lộ trình.

#### 4.1.1. Module S1: Đăng nhập & Bản đồ Tri thức Tương tác Đổi màu

##### A. Sơ đồ Chức năng
```mermaid
flowchart LR
    Student(["👤 Học sinh"])

    subgraph Mod_S1 ["Phân hệ Học sinh: Bản đồ Tri thức & Cá nhân"]
        UC_S1_1["Đăng ký & Đăng nhập vào không gian học tập"]
        UC_S1_2["Xem & Cập nhật ảnh đại diện, thông tin cá nhân"]
        UC_S1_3["Xem Bản đồ Tri thức Lịch sử dạng mạng lưới cây sự kiện"]
        UC_S1_4["Kéo, cuộn chuột và phóng to/thu nhỏ bản đồ"]
        UC_S1_5["Xem trạng thái màu sắc từng bài: Xanh, Vàng, Đỏ, Xám"]
        UC_S1_6["Bấm nút bài học để xem tóm tắt dòng sự kiện & tư liệu"]
    end

    Student --> UC_S1_1
    Student --> UC_S1_2
    Student --> UC_S1_3
    Student --> UC_S1_4
    Student --> UC_S1_5
    Student --> UC_S1_6
```

##### B. Mô tả chi tiết cách hoạt động: `Xem Bản đồ Tri thức đổi màu theo sức học (UC_S1_3 -> UC_S1_5)`
- **Người thực hiện:** Học sinh (Student).
- **Mục đích:** Giúp học sinh thấy rõ toàn cảnh lịch sử và biết chính xác mình đang giỏi phần nào, yếu phần nào để tự giác cải thiện.
- **Điều kiện bắt đầu:** Học sinh đã đăng nhập vào hệ thống.
- **Các bước diễn ra:**
  - **Bước 1:** Học sinh truy cập vào trang chủ sau khi đăng nhập thành công.
  - **Bước 2:** Hệ thống tải toàn bộ mạng lưới bài học dưới dạng Cây tri thức trực quan (sử dụng công nghệ React Flow), kết nối các sự kiện qua các đường phát sáng.
  - **Bước 3:** Hệ thống tự động gán màu sắc cho từng bài học dựa trên dữ liệu đánh giá thực tế của học sinh:
    - 🟢 *Màu Xanh (Thấu hiểu vững):* Điểm năng lực đạt từ $80\%$ trở lên.
    - 🟡 *Màu Vàng (Cần ôn lại):* Nắm được đại ý nhưng còn nhầm lẫn chi tiết ($60\% - 79\%$).
    - 🔴 *Màu Đỏ (Hổng kiến thức):* Điểm dưới $60\%$, đang là "lỗ hổng" cản trở các bài tiếp theo.
    - ⚪ *Màu Xám (Ổ khóa đóng):* Chưa mở khóa, học sinh cần hoàn thành bài tiên quyết phía trước.
  - **Bước 4:** Học sinh dùng chuột kéo bản đồ, phóng to cụm chiến dịch Điện Biên Phủ hoặc thu nhỏ để xem toàn cảnh kháng chiến chống Pháp.
  - **Bước 5:** Học sinh nhấp vào một bài học bất kỳ để mở bảng tóm tắt thời gian, ý nghĩa lịch sử hoặc bấm nút làm bài kiểm tra.
- **Kết quả đạt được:** Học sinh nắm được tiến độ học tập của mình trực quan như chơi một trò chơi thám hiểm lịch sử.

---

#### 4.1.2. Module S2: Bài kiểm tra Tự co giãn Độ khó theo Sức học (CAT)

##### A. Sơ đồ Chức năng
```mermaid
flowchart LR
    Student(["👤 Học sinh"])

    subgraph Mod_S2 ["Phân hệ Học sinh: Kiểm tra Thích ứng"]
        UC_S2_1["Bắt đầu bài kiểm tra thích ứng cho một sự kiện"]
        UC_S2_2["Làm câu hỏi có độ khó co giãn theo sức học"]
        UC_S2_3["Bấm nộp đáp án và quan sát đồng hồ bấm giờ"]
        UC_S2_4["Xem màn hình tổng kết mức độ tinh thông (Mastery Score)"]
        UC_S2_Auto["Tự động tăng câu khó khi đúng, hạ câu dễ khi sai"]
    end

    Student --> UC_S2_1
    Student --> UC_S2_2
    Student --> UC_S2_3
    Student --> UC_S2_4

    UC_S2_3 -.->|<<include>>| UC_S2_Auto
    UC_S2_Auto -.->|Quyết định câu tiếp theo| UC_S2_2
```

##### B. Mô tả chi tiết cách hoạt động: `Làm bài kiểm tra thích ứng tự co giãn độ khó (UC_S2_1 -> UC_S2_4)`
- **Người thực hiện:** Học sinh (Student).
- **Mục đích:** Đo lường chính xác trình độ của học sinh chỉ qua 5 – 7 câu hỏi ngắn gọn, không gây nhàm chán hoặc áp lực quá tải.
- **Điều kiện bắt đầu:** Học sinh bấm nút "Làm bài kiểm tra" tại một nút bài học trên Bản đồ.
- **Các bước diễn ra:**
  - **Bước 1:** Học sinh bấm chọn làm bài kiểm tra cho một sự kiện (ví dụ: *Chiến dịch Biên Giới Thu - Đông 1950*).
  - **Bước 2:** Hệ thống tự động chọn ra câu hỏi số 1 ở mức độ trung bình (độ khó chuẩn).
  - **Bước 3:** Học sinh chọn đáp án và bấm nút nộp bài. Hệ thống âm thầm ghi lại thời gian suy nghĩ và kết quả đúng/sai.
  - **Bước 4:** Hệ thống tính toán tức thì theo thuật toán thích ứng:
    - *Nếu học sinh trả lời ĐÚNG:* Câu số 2 tự động tăng lên mức **KHÓ HƠN** để đánh giá tư duy phân tích sâu.
    - *Nếu học sinh trả lời SAI:* Câu số 2 tự động hạ xuống mức **DỄ HƠN** để kiểm tra lại các mốc sự kiện căn bản.
  - **Bước 5:** Quy trình lặp lại liên tục cho đến khi thuật toán đạt độ hội tụ tin cậy (thường sau 5 đến 7 câu).
  - **Bước 6:** Hệ thống dừng bài thi và hiển thị bảng tổng kết: Phần trăm hiểu bài (ví dụ: $88\%$), thời gian làm bài trung bình và tự động cập nhật đổi màu nút bài học trên Bản đồ.
- **Kết quả đạt được:** Học sinh làm bài nhanh gọn, câu hỏi luôn vừa vặn với trình độ của mình.

---

#### 4.1.3. Module S3: Đơn thuốc Ôn tập Siêu tốc 3 phút Khắc phục Lỗ hổng

##### A. Sơ đồ Chức năng
```mermaid
flowchart LR
    Student(["👤 Học sinh"])

    subgraph Mod_S3 ["Phân hệ Học sinh: Khắc phục Lỗ hổng"]
        UC_S3_1["Nhận thông báo mời ôn tập nhanh tại các bài điểm Vàng/Đỏ"]
        UC_S3_2["Mở Gói ôn tập siêu tốc 3 phút"]
        UC_S3_3["Đọc tóm tắt cô đọng đúng vào trọng tâm bị hổng"]
        UC_S3_4["Làm 3 câu hỏi trắc nghiệm củng cố kiến thức"]
        UC_S3_5["Nhận kết quả và chứng kiến nút bài học đổi sang màu Xanh"]
    end

    Student --> UC_S3_1
    Student --> UC_S3_2
    Student --> UC_S3_3
    Student --> UC_S3_4
    Student --> UC_S3_5
```

##### B. Mô tả chi tiết cách hoạt động: `Học sinh làm bài ôn tập siêu tốc 3 phút (UC_S3_1 -> UC_S3_5)`
- **Người thực hiện:** Học sinh (Student).
- **Mục đích:** Xóa sạch lỗ hổng kiến thức ngay khi mới phát sinh, không để tích tụ dồn ứ trước kỳ thi lớn.
- **Điều kiện bắt đầu:** Một bài học của học sinh bị đánh giá dưới $60\%$ (nút màu Đỏ) hoặc từ $60\% - 79\%$ (nút màu Vàng).
- **Các bước diễn ra:**
  - **Bước 1:** Nút bài học trên Bản đồ phát tín hiệu nhấp nháy vàng/đỏ và hiển thị lời nhắc: *"Bạn chỉ cần 3 phút để khắc phục kiến thức bài này!"*.
  - **Bước 2:** Học sinh nhấp vào biểu tượng "Ôn tập 3 phút".
  - **Bước 3:** Hệ thống mở ra giao diện ôn tập tinh gọn:
    - 1 đoạn tóm tắt 5 gạch đầu dòng nhấn mạnh vào nguyên nhân hoặc bài học lịch sử mà học sinh hay nhầm lẫn.
    - 1 sơ đồ tư duy mini minh họa mối liên kết.
  - **Bước 4:** Học sinh đọc xong và trả lời 3 câu hỏi trắc nghiệm kiểm tra nhanh.
  - **Bước 5:** Học sinh trả lời đúng cả 3 câu. Hệ thống chúc mừng và cập nhật trạng thái bài học chuyển từ màu Đỏ sang **Màu Xanh** kèm âm thanh mở khóa bài học kế tiếp.
- **Kết quả đạt được:** Lỗ hổng kiến thức được bù đắp kịp thời với chi phí thời gian tối thiểu.

---

#### 4.1.4. Module S4: Mở Camera Quét ảnh Tư liệu & Nghe Thuyết minh

##### A. Sơ đồ Chức năng
```mermaid
flowchart LR
    Student(["👤 Học sinh"])

    subgraph Mod_S4 ["Phân hệ Học sinh: Quét Camera Tư liệu"]
        UC_S4_1["Bật Camera quét ảnh tư liệu trực tiếp từ sách/bảo tàng"]
        UC_S4_2["Tải ảnh từ thư viện máy nếu không có camera (chế độ phụ)"]
        UC_S4_3["Kéo khung chọn nhân vật, vũ khí hoặc hiện vật"]
        UC_S4_4["Xem thông tin nhận diện: Tên sự kiện, niên đại, địa danh"]
        UC_S4_5["Nghe thuyết minh âm thanh câu chuyện lịch sử"]
        UC_S4_6["Bấm nút chuyển thẳng đến bài học trên Bản đồ Tri thức"]
    end

    Student --> UC_S4_1
    Student --> UC_S4_2
    Student --> UC_S4_3
    Student --> UC_S4_4
    Student --> UC_S4_5
    Student --> UC_S4_6
```

##### B. Mô tả chi tiết cách hoạt động: `Quét ảnh qua Camera và nghe thuyết minh lịch sử (UC_S4_1 -> UC_S4_6)`
- **Người thực hiện:** Học sinh (Student).
- **Mục đích:** Khơi gợi hứng thú trực quan, kết nối bài học trong sách giáo khoa và các chuyến tham quan thực tế tại bảo tàng.
- **Điều kiện bắt đầu:** Thiết bị của học sinh có kết nối Camera (hoặc ảnh lưu sẵn trong máy).
- **Các bước diễn ra:**
  - **Bước 1:** Học sinh nhấn vào tính năng "Quét ảnh Lịch sử" trên thanh công cụ.
  - **Bước 2:** Ống kính camera trên màn hình mở ra kèm khung lưới ngắm chuẩn.
  - **Bước 3:** Học sinh hướng camera vào bức ảnh (ví dụ: *Ảnh Xe tăng 390 húc đổ cổng Dinh Độc Lập* hoặc *Ảnh kéo pháo vào Điện Biên Phủ*) và bấm nút Chụp.
  - **Bước 4:** Học sinh điều chỉnh khung chữ nhật (Bounding Box) để khoanh vùng chi tiết cần tìm hiểu.
  - **Bước 5:** Trong vòng 1 giây, hệ thống trả về bảng thông tin sống động:
    - Tên sự kiện, thời gian diễn ra, địa điểm và tên các nhân vật tiêu biểu trong ảnh.
    - Đoạn băng thuyết minh âm thanh hào hùng tường thuật lại thời khắc lịch sử.
  - **Bước 6:** Học sinh nhấn nút "Mở bài học trên Bản đồ" để được dẫn thẳng tới vị trí sự kiện đó trên Cây Tri Thức và bắt đầu học sâu hơn.
- **Kết quả đạt được:** Biến việc học Lịch sử từ ghi nhớ chữ nghĩa khô khan thành trải nghiệm đa giác quan thú vị.

---

#### 4.1.5. Module S5: Trợ lý Gia sư AI Lịch sử Thông minh (Text & Voice AI)

##### A. Sơ đồ Chức năng
```mermaid
flowchart LR
    Student(["👤 Học sinh"])

    subgraph Mod_S5 ["Phân hệ Học sinh: Trợ lý Gia sư AI Lịch sử"]
        UC_S5_1["Nhận gợi ý học tập cá nhân hóa từ Gia sư AI"]
        UC_S5_2["Trò chuyện hỏi đáp bằng văn bản gõ phím (Text Chat)"]
        UC_S5_3["Bấm giữ Micro nói chuyện trực tiếp bằng giọng nói (Voice AI)"]
        UC_S5_4["Lắng nghe AI phát giọng đọc giải thích sư phạm truyền cảm"]
        UC_S5_5["Giải đáp thắc mắc chuyên sâu & hướng dẫn phương pháp ghi nhớ"]
        UC_S5_6["Lưu lại nội dung đối thoại ý nghĩa vào Sổ tay học tập"]
    end

    Student --> UC_S5_1
    Student --> UC_S5_2
    Student --> UC_S5_3
    Student --> UC_S5_4
    Student --> UC_S5_5
    Student --> UC_S5_6
```

##### B. Mô tả chi tiết cách hoạt động: `Học sinh tương tác và hỏi đáp cùng Gia sư AI (UC_S5_2 -> UC_S5_5)`
- **Người thực hiện:** Học sinh (Student) - khi tính năng được Giáo viên bật mở.
- **Mục đích:** Thấu hiểu sâu sắc nguyên nhân, diễn biến, ý nghĩa lịch sử và phương pháp tư duy bài học qua tương tác hai chiều chuẩn mực sư phạm.
- **Điều kiện bắt đầu:** Giáo viên đang bật quyền sử dụng Trợ lý AI cho lớp học.
- **Các bước diễn ra:**
  - **Bước 1:** Học sinh mở cửa sổ "Trợ lý Gia sư AI Lịch sử".
  - **Bước 2:** Hệ thống tự động đồng bộ kết quả chẩn đoán DKT từ mô hình `best_model.pt` (ví dụ: phát hiện học sinh đang nắm yếu phần *Chiến dịch Điện Biên Phủ 1954*).
  - **Bước 3:** Học sinh lựa chọn hình thức trao đổi phù hợp với hoàn cảnh:
    - *Cách 1 (Gõ chữ):* Học sinh soạn câu hỏi văn bản khi đang ở môi trường yên tĩnh.
    - *Cách 2 (Giọng nói qua Micro):* Học sinh bấm giữ biểu tượng Micro và nói bằng tiếng Việt tự nhiên: *"Tại sao trong Chiến dịch Điện Biên Phủ, Đại tướng Võ Nguyên Giáp lại quyết định chuyển phương châm từ Đánh nhanh thắng nhanh sang Đánh chắc tiến chắc?"*.
  - **Bước 4:** Trình duyệt nhận diện giọng nói (Web Speech API), gửi câu hỏi kèm dữ liệu trích dẫn SGK chuẩn lên AI Engine. Mô hình Gemini 2.0 Flash phân tích và hồi đáp với văn phong sư phạm ân cần, mạch lạc: phân tích rõ thế trận, tương quan lực lượng và ý nghĩa quyết định lịch sử.
  - **Bước 5:** Hệ thống đồng thời phát giọng đọc tiếng Việt rõ ràng, truyền cảm (TTS) để học sinh vừa đọc vừa nghe.
  - **Bước 6:** Học sinh nhấn nút "Lưu vào Sổ tay học tập" để lưu lại đoạn giải thích quan trọng làm tài liệu ôn tập trước kỳ thi.
- **Kết quả đạt được:** Học sinh hiểu sâu bản chất lịch sử, lấp đầy lỗ hổng kiến thức mà không gặp rủi ro bịa đặt hay sai lệch dữ kiện.

---

### 4.2. PHÂN HỆ 2: DÀNH CHO GIÁO VIÊN (TEACHER)

Phân hệ dành cho thầy cô giáo, tập trung vào quản lý chuyên môn sư phạm, giám sát tiến độ lớp học và sử dụng AI hỗ trợ tiết kiệm tối đa thời gian soạn giáo án.

#### 4.2.1. Module T1: Xây dựng Cây sự kiện Lịch sử & Nối sự kiện Nhân quả

##### A. Sơ đồ Chức năng
```mermaid
flowchart LR
    Teacher(["👨‍🏫 Giáo viên"])

    subgraph Mod_T1 ["Phân hệ Giáo viên: Quản lý Cây sự kiện"]
        UC_T1_1["Tạo các Thời kỳ Lịch sử chính (Chống Pháp, Chống Mỹ...)"]
        UC_T1_2["Tạo từng Bài học / Chiến dịch cụ thể"]
        UC_T1_3["Kéo thả liên kết nối sự kiện trước dẫn đến sự kiện sau"]
        UC_T1_4["Thiết lập điều kiện tiên quyết (Prerequisite Rules)"]
        UC_T1_5["Xem trước toàn bộ sơ đồ Cây tri thức trước khi công bố"]
        UC_T1_Auto["Tự động kiểm tra phát hiện lỗi logic nối vòng lặp (DAG)"]
    end

    Teacher --> UC_T1_1
    Teacher --> UC_T1_2
    Teacher --> UC_T1_3
    Teacher --> UC_T1_4
    Teacher --> UC_T1_5

    UC_T1_3 -.->|<<include>>| UC_T1_Auto
```

##### B. Mô tả chi tiết cách hoạt động: `Nối sự kiện trước - sự kiện sau theo quan hệ nhân quả (UC_T1_3 -> UC_T1_5)`
- **Người thực hiện:** Giáo viên (Teacher).
- **Mục đích:** Xây dựng khung xương tri thức chuẩn mực cho môn học, định hình trình tự bài học hợp logic cho học sinh.
- **Điều kiện bắt đầu:** Giáo viên đăng nhập vào Cổng sư phạm.
- **Các bước diễn ra:**
  - **Bước 1:** Giáo viên mở giao diện "Thiết kế Cây Tri Thức Lịch sử".
  - **Bước 2:** Giáo viên tạo các nút sự kiện đại diện cho từng bài học (ví dụ: *Chiến dịch Việt Bắc 1947*, *Chiến dịch Biên Giới 1950*, *Chiến dịch Điện Biên Phủ 1954*).
  - **Bước 3:** Giáo viên kéo đường nối từ nút nguồn (*Biên Giới 1950*) sang nút đích (*Điện Biên Phủ 1954*).
  - **Bước 4:** Giáo viên thiết lập quy tắc tiên quyết: *"Học sinh bắt buộc phải hiểu bài Biên Giới 1950 (đạt từ 60% trở lên) mới được mở khóa bài Điện Biên Phủ 1954"*.
  - **Bước 5:** Hệ thống tự động kích hoạt thuật toán kiểm tra chu trình đồ thị (DAG Validation):
    - Nếu phát hiện lỗi nối vòng tròn (ví dụ A -> B -> C -> A), hệ thống sẽ cảnh báo đỏ và yêu cầu sửa lại.
    - Nếu cấu trúc hợp lệ, hệ thống báo xanh và lưu sơ đồ vào cơ sở dữ liệu.
  - **Bước 6:** Thầy cô bấm nút "Xem trước" để kiểm tra góc nhìn của học sinh trước khi xuất bản rộng rãi.
- **Kết quả đạt được:** Một Cây sự kiện lịch sử chuẩn mực, chặt chẽ về mặt khoa học lịch sử và sư phạm được hình thành.

---

#### 4.2.2. Module T2: Quản lý Ngân hàng Câu hỏi Trắc nghiệm Phân hóa Độ khó

##### A. Sơ đồ Chức năng
```mermaid
flowchart LR
    Teacher(["👨‍🏫 Giáo viên"])

    subgraph Mod_T2 ["Phân hệ Giáo viên: Ngân hàng Câu hỏi"]
        UC_T2_1["Soạn câu hỏi trắc nghiệm mới bám sát sách giáo khoa"]
        UC_T2_2["Gắn thẻ câu hỏi vào đúng sự kiện lịch sử trên Cây tri thức"]
        UC_T2_3["Xếp loại độ khó cho câu hỏi: Dễ, Vừa hoặc Khó"]
        UC_T2_4["Nhập đáp án chuẩn và lời giải thích chi tiết"]
        UC_T2_5["Nhập câu hỏi hàng loạt từ file Excel / Word"]
        UC_T2_6["Duyệt và chỉnh sửa kho câu hỏi hiện có"]
    end

    Teacher --> UC_T2_1
    Teacher --> UC_T2_2
    Teacher --> UC_T2_3
    Teacher --> UC_T2_4
    Teacher --> UC_T2_5
    Teacher --> UC_T2_6
```

##### B. Mô tả chi tiết cách hoạt động: `Soạn và gắn nhãn độ khó cho ngân hàng câu hỏi (UC_T2_1 -> UC_T2_4)`
- **Người thực hiện:** Giáo viên (Teacher).
- **Mục đích:** Xây dựng kho dữ liệu chất lượng cao phục vụ trực tiếp cho thuật toán kiểm tra thích ứng co giãn độ khó.
- **Điều kiện bắt đầu:** Giáo viên truy cập vào mục "Ngân hàng Câu hỏi".
- **Các bước diễn ra:**
  - **Bước 1:** Giáo viên chọn chức năng "Thêm câu hỏi mới" (hoặc chọn "Tải lên từ file Excel").
  - **Bước 2:** Giáo viên nhập nội dung câu hỏi, 4 phương án trả lời (A, B, C, D) và đánh dấu đáp án chính xác.
  - **Bước 3:** Giáo viên gắn câu hỏi vào bài học tương ứng (ví dụ: *Hiệp định Giơ-ne-vơ 1954*).
  - **Bước 4:** Giáo viên phân tầng độ khó dựa trên khung năng lực:
    - *Mức Dễ (Nhận biết):* Hỏi về mốc năm tháng, địa danh hoặc nhân vật cụ thể.
    - *Mức Vừa (Thông hiểu):* Hỏi về diễn biến cơ bản và mục đích trực tiếp.
    - *Mức Khó (Vận dụng cao):* Hỏi về ý nghĩa chiến lược, nguyên nhân thắng lợi và bài học lịch sử.
  - **Bước 5:** Giáo viên nhập thêm phần trích dẫn nguồn sách giáo khoa và lời giải thích khi làm sai.
  - **Bước 6:** Giáo viên bấm nút "Lưu vào hệ thống". Câu hỏi sẵn sàng được thuật toán CAT đưa vào đề thi thích ứng.
- **Kết quả đạt được:** Kho câu hỏi phân tầng bài bản, giúp đo đúng năng lực học sinh.

---

#### 4.2.3. Module T3: Dashboard Báo cáo & Chẩn đoán Mức độ Hiểu bài của Lớp

##### A. Sơ đồ Chức năng
```mermaid
flowchart LR
    Teacher(["👨‍🏫 Giáo viên"])

    subgraph Mod_T3 ["Phân hệ Giáo viên: Báo cáo & Chẩn đoán"]
        UC_T3_1["Xem biểu đồ phân bố điểm số và sức học của toàn lớp"]
        UC_T3_2["Xem Bản đồ Nhiệt (Heatmap) phát hiện các bài có nhiều học sinh bị điểm Đỏ"]
        UC_T3_3["Xem danh sách chi tiết các học sinh đang bị hổng kiến thức nghiêm trọng"]
        UC_T3_4["Theo dõi tốc độ tiến bộ của học sinh qua từng tuần học"]
        UC_T3_5["Xuất báo cáo đánh giá định kỳ ra file Excel / PDF"]
    end

    Teacher --> UC_T3_1
    Teacher --> UC_T3_2
    Teacher --> UC_T3_3
    Teacher --> UC_T3_4
    Teacher --> UC_T3_5
```

##### B. Mô tả chi tiết cách hoạt động: `Giáo viên xem Dashboard phân tích sức học cả lớp (UC_T3_1 -> UC_T3_3)`
- **Người thực hiện:** Giáo viên (Teacher).
- **Mục đích:** Giúp giáo viên có cái nhìn toàn cảnh về tình hình học tập của lớp, biết chính xác nội dung nào học sinh chưa hiểu để kịp thời giảng lại trên lớp.
- **Điều kiện bắt đầu:** Học sinh trong lớp đã làm các bài kiểm tra thích ứng trên hệ thống.
- **Các bước diễn ra:**
  - **Bước 1:** Giáo viên chọn lớp học cần theo dõi trên thanh điều hướng.
  - **Bước 2:** Màn hình hiển thị Báo cáo tổng quan với các chỉ số đo lường: Tỷ lệ hoàn thành bài học, Điểm hiểu bài trung bình của lớp.
  - **Bước 3:** Giáo viên quan sát Bản đồ nhiệt (Heatmap): Những bài học có nhiều học sinh bị điểm Đỏ/Vàng sẽ sáng rực lên (ví dụ: *Bài Kế hoạch Nava có 45% học sinh bị điểm dưới trung bình*).
  - **Bước 4:** Giáo viên nhấp vào bài học đó để xem danh sách cụ thể từng em học sinh đang gặp khó khăn và nguyên nhân lỗi sai phổ biến (ví dụ: *Đa số học sinh nhầm giữa viện trợ quân sự của Mỹ và quân đội viễn chinh Pháp*).
  - **Bước 5:** Thầy cô chuẩn bị nội dung trọng tâm để giảng nhấn mạnh lại trong tiết học tiếp theo trên lớp.
- **Kết quả đạt được:** Đổi mới phương pháp giảng dạy dựa trên dữ liệu học tập thực tế (Data-driven Teaching).

---

#### 4.2.4. Module T4: Trợ lý Sư phạm GenAI: Tự lập Lộ trình & Soạn Đề thi Phân hóa

##### A. Sơ đồ Chức năng
```mermaid
flowchart LR
    Teacher(["👨‍🏫 Giáo viên"])

    subgraph Mod_T4 ["Phân hệ Giáo viên: Trợ lý Sư phạm GenAI"]
        UC_T4_1["Ra lệnh bằng giọng nói / văn bản yêu cầu AI lập lộ trình bồi dưỡng"]
        UC_T4_2["Yêu cầu AI tự động biên soạn đề kiểm tra trắc nghiệm phân hóa độ khó"]
        UC_T4_3["Xem trước và chỉnh sửa trực tiếp nội dung đề cương & câu hỏi"]
        UC_T4_4["Phê duyệt bộ đề thi hoàn chỉnh trước khi công bố"]
        UC_T4_AutoPlan["Tự động đối chiếu Cây tri thức và danh sách học sinh yếu để lập đề cương"]
    end

    Teacher --> UC_T4_1
    Teacher --> UC_T4_2
    Teacher --> UC_T4_3
    Teacher --> UC_T4_4

    UC_T4_1 -.->|<<include>>| UC_T4_AutoPlan
    UC_T4_2 -.->|<<include>>| UC_T4_AutoPlan
```

##### B. Mô tả chi tiết cách hoạt động: `Giáo viên yêu cầu AI lập lộ trình và tạo đề thi tự động (UC_T4_1 -> UC_T4_4)`
- **Người thực hiện:** Giáo viên (Teacher).
- **Mục đích:** Tiết kiệm đến $70\%$ thời gian soạn giáo án và đề thi bổ trợ, nâng cao tính cá nhân hóa trong giảng dạy.
- **Điều kiện bắt đầu:** Giáo viên truy cập vào phân hệ Trợ lý Sư phạm AI.
- **Các bước diễn ra:**
  - **Bước 1:** Giáo viên mở giao diện Trợ lý Sư phạm AI và gửi câu lệnh bằng văn bản hoặc giọng nói: *"Hãy lập lộ trình ôn tập 2 tuần cho nhóm học sinh yếu bài Kế hoạch Nava, kèm theo 1 bộ đề kiểm tra 10 câu trắc nghiệm có chia rõ 4 Dễ - 4 Vừa - 2 Khó và đáp án giải thích chi tiết."*
  - **Bước 2:** Hệ thống tự động truy vấn vào cơ sở dữ liệu để lấy danh sách học sinh đang bị điểm Đỏ bài Kế hoạch Nava và cấu trúc Cây sự kiện liên quan.
  - **Bước 3:** Trong vài giây, Trợ lý AI tạo ra bản kế hoạch hoàn chỉnh:
    - *Lộ trình học:* Ngày 1 ôn nguyên nhân ra đời của kế hoạch; Ngày 2 ôn các hướng tiến công chiến lược của ta; Ngày 3 làm bài tập củng cố.
    - *Đề thi 10 câu trắc nghiệm:* Được gắn nhãn rõ ràng Dễ, Vừa, Khó kèm đáp án trích dẫn chuẩn từ sách giáo khoa.
  - **Bước 4:** Thầy cô xem lại kết quả trực tiếp trên màn hình, chỉnh sửa lại từ ngữ của một câu hỏi nếu thấy cần thiết.
  - **Bước 5:** Thầy cô nhấn nút "Phê duyệt bộ đề thi".
- **Kết quả đạt được:** Đề thi và kế hoạch học tập được tạo ra chuẩn mực, nhanh chóng và bám sát thực tế của lớp.

---

#### 4.2.5. Module T5: 1-Click Giao bài & Công tắc Quản lý Quyền Chatbot của Lớp

##### A. Sơ đồ Chức năng
```mermaid
flowchart LR
    Teacher(["👨‍🏫 Giáo viên"])

    subgraph Mod_T5 ["Phân hệ Giáo viên: Giao bài & Quản lý Quyền"]
        UC_T5_1["Bấm 1-Click Giao bài kiểm tra tới đúng nhóm học sinh bị điểm Vàng/Đỏ"]
        UC_T5_2["Cài đặt thời hạn nộp bài và thời gian làm bài"]
        UC_T5_3["Gạt công tắc BẬT / TẮT quyền sử dụng Chatbot cho cả lớp"]
        UC_T5_4["Thiết lập khung giờ cho phép học sinh trò chuyện nhập vai với AI"]
        UC_T5_5["Đóng góp và duyệt ảnh tư liệu lịch sử mới cho thư viện"]
    end

    Teacher --> UC_T5_1
    Teacher --> UC_T5_2
    Teacher --> UC_T5_3
    Teacher --> UC_T5_4
    Teacher --> UC_T5_5
```

##### B. Mô tả chi tiết cách hoạt động: `1-Click Giao bài & Quản lý công tắc Chatbot (UC_T5_1 & UC_T5_3)`
- **Người thực hiện:** Giáo viên (Teacher).
- **Mục đích:** Giao bài đúng đối tượng chỉ bằng một thao tác duy nhất và kiểm soát chặt chẽ việc học sinh sử dụng AI trong giờ học.
- **Điều kiện bắt đầu:** Đề thi đã được duyệt tại Module T4.
- **Các bước diễn ra:**
  - **Bước 1:** Sau khi duyệt đề thi, giáo viên bấm nút **"1-Click Giao bài"**.
  - **Bước 2:** Hệ thống tự động đẩy thông báo và bài thi đến đúng tài khoản của những học sinh đang bị điểm Đỏ/Vàng ở bài học đó (không làm phiền những học sinh đã nắm vững bài).
  - **Bước 3:** Giáo viên thiết lập hạn nộp bài: Trước 22h ngày Chủ Nhật.
  - **Bước 4:** Trong giờ làm bài kiểm tra tập trung trên lớp, giáo viên chủ động gạt công tắc: **"TẮT Chatbot toàn lớp"** để học sinh tự làm bài nghiêm túc, tránh gian lận.
  - **Bước 5:** Sau giờ kiểm tra hoặc trong tiết học/tự ôn tập, giáo viên gạt công tắc: **"BẬT Trợ lý Gia sư AI"** để học sinh thoải mái hỏi đáp, giải thích bài học cùng AI.
- **Kết quả đạt được:** Tối ưu hóa việc phân công bài tập và quản lý lớp học kỷ luật, hiệu quả.

---

### 4.3. PHÂN HỆ 3: DÀNH CHO QUẢN TRỊ VIÊN (ADMIN)

Phân hệ dành cho cán bộ quản trị kỹ thuật, đảm bảo hệ thống vận hành thông suốt, an toàn, bảo mật và kết nối ổn định với các dịch vụ trí tuệ nhân tạo.

#### 4.3.1. Module A1: Quản lý Danh sách Tài khoản & Phân quyền Người dùng

##### A. Sơ đồ Chức năng
```mermaid
flowchart LR
    Admin(["🛡️ Quản trị viên"])

    subgraph Mod_A1 ["Phân hệ Quản trị: Quản lý Tài khoản & Phân quyền"]
        UC_A1_1["Tạo mới tài khoản người dùng đơn lẻ hoặc nhập hàng loạt từ Excel"]
        UC_A1_2["Phân quyền vai trò: Học sinh (Student), Giáo viên (Teacher), Quản trị viên (Admin)"]
        UC_A1_3["Khóa, mở khóa hoặc xóa tài khoản vi phạm chính sách"]
        UC_A1_4["Đặt lại mật khẩu mặc định khi người dùng báo mất tài khoản"]
        UC_A1_5["Tìm kiếm và lọc tài khoản theo trường học, khối lớp, họ tên"]
    end

    Admin --> UC_A1_1
    Admin --> UC_A1_2
    Admin --> UC_A1_3
    Admin --> UC_A1_4
    Admin --> UC_A1_5
```

##### B. Mô tả chi tiết cách hoạt động: `Quản lý tài khoản và phân quyền người dùng (UC_A1_1 -> UC_A1_3)`
- **Người thực hiện:** Quản trị viên (Admin).
- **Mục đích:** Đảm bảo mỗi người dùng tham gia hệ thống đều có danh tính hợp lệ và chỉ được truy cập vào đúng phạm vi chức năng của mình.
- **Điều kiện bắt đầu:** Quản trị viên đăng nhập vào Cổng Quản trị cấp cao.
- **Các bước diễn ra:**
  - **Bước 1:** Quản trị viên vào phân hệ "Quản lý Người dùng".
  - **Bước 2:** Quản trị viên tải file danh sách học sinh và giáo viên theo biểu mẫu Excel của trường lên hệ thống.
  - **Bước 3:** Hệ thống tự động tạo mã định danh, tài khoản và mật khẩu khởi tạo an toàn cho từng người.
  - **Bước 4:** Quản trị viên gán vai trò quyền hạn tương ứng:
    - *Gán vai trò Học sinh:* Chỉ truy cập Cổng học tập, Bản đồ tri thức, Camera quét ảnh và Chatbot học tập.
    - *Gán vai trò Giáo viên:* Cho phép truy cập Cây tri thức, Ngân hàng câu hỏi, Báo cáo lớp và Trợ lý sư phạm GenAI.
    - *Gán vai trò Quản trị viên:* Toàn quyền quản trị hệ thống.
  - **Bước 5:** Trong trường hợp phát hiện tài khoản có hành vi bất thường, Quản trị viên thực hiện thao tác Khóa tài khoản tạm thời để kiểm tra.
- **Kết quả đạt được:** Hệ thống phân quyền chặt chẽ, an toàn theo mô hình RBAC chuẩn mực.

---

#### 4.3.2. Module A2: Giám sát Hệ thống, Nhật ký Tương tác & Hiệu năng AI

##### A. Sơ đồ Chức năng
```mermaid
flowchart LR
    Admin(["🛡️ Quản trị viên"])

    subgraph Mod_A2 ["Phân hệ Quản trị: Giám sát & Nhật ký"]
        UC_A2_1["Theo dõi trạng thái hoạt động của các cụm máy chủ dịch vụ (Microservices)"]
        UC_A2_2["Xem nhật ký ghi chép tương tác học tập của toàn trường (Audit Logs)"]
        UC_A2_3["Giám sát thời gian phản hồi của hệ thống và độ trễ các thuật toán"]
        UC_A2_4["Theo dõi độ chính xác của mô hình chẩn đoán hiểu bài (Đạt trên 75%)"]
        UC_A2_5["Tự động sao lưu và khôi phục cơ sở dữ liệu khi có sự cố"]
    end

    Admin --> UC_A2_1
    Admin --> UC_A2_2
    Admin --> UC_A2_3
    Admin --> UC_A2_4
    Admin --> UC_A2_5
```

##### B. Mô tả chi tiết cách hoạt động: `Giám sát hoạt động và nhật ký hệ thống (UC_A2_1 -> UC_A2_4)`
- **Người thực hiện:** Quản trị viên (Admin).
- **Mục đích:** Duy trì tính sẵn sàng cao của hệ thống giáo dục trực tuyến, đảm bảo không bị gián đoạn trong giờ cao điểm làm bài thi.
- **Điều kiện bắt đầu:** Hệ thống đang hoạt động và phục vụ người dùng.
- **Các bước diễn ra:**
  - **Bước 1:** Quản trị viên mở trang "Giám sát Hệ thống & Sức khỏe Máy chủ".
  - **Bước 2:** Màn hình hiển thị tình trạng các dịch vụ: Dịch vụ Xác thực, Dịch vụ Cây Tri Thức, Dịch vụ Kiểm tra Thích ứng, Dịch vụ AI Chatbot đều đang sáng đèn Xanh (Healthy).
  - **Bước 3:** Quản trị viên kiểm tra biểu đồ thời gian phản hồi: Trung bình dưới $0.3$ giây/yêu cầu; tốc độ nhận diện ảnh Camera dưới $1.5$ giây.
  - **Bước 4:** Quản trị viên xem nhật ký tương tác (System Logs): Nắm bắt số lượng bài thi đang diễn ra đồng thời, phát hiện sớm các nguy cơ nghẽn mạng để cấp thêm tài nguyên tự động.
  - **Bước 5:** Quản trị viên kiểm tra chỉ số hội tụ của mô hình đánh giá quá trình học tập để đảm bảo độ chính xác duy trì trên $75\%$.
- **Kết quả đạt được:** Hệ thống vận hành ổn định, bảo mật và tin cậy tuyệt đối.

---

#### 4.3.3. Module A3: Cài đặt Hàng rào Dữ liệu Chuẩn (Guardrails) & Cấu hình Cổng AI

##### A. Sơ đồ Chức năng
```mermaid
flowchart LR
    Admin(["🛡️ Quản trị viên"])

    subgraph Mod_A3 ["Phân hệ Quản trị: Cấu hình Cổng AI & An toàn"]
        UC_A3_1["Cấu hình khóa kết nối (API Keys) tới các nhà cung cấp mô hình AI"]
        UC_A3_2["Cài đặt tham số vận hành cho mô hình ngôn ngữ (Nhiệt độ sáng tạo, Giới hạn từ)"]
        UC_A3_3["Thiết lập Hàng rào An toàn Dữ liệu Lịch sử (Guardrails chống bịa đặt lịch sử)"]
        UC_A3_4["Cập nhật cơ sở tri thức nguồn chuẩn (Bộ sách giáo khoa Lịch sử Việt Nam)"]
        UC_A3_5["Kiểm tra chi phí tiêu thụ token và hạn mức sử dụng AI hàng tháng"]
    end

    Admin --> UC_A3_1
    Admin --> UC_A3_2
    Admin --> UC_A3_3
    Admin --> UC_A3_4
    Admin --> UC_A3_5
```

##### B. Mô tả chi tiết cách hoạt động: `Cấu hình Hàng rào dữ liệu lịch sử chuẩn và Cổng AI (UC_A3_1 -> UC_A3_3)`
- **Người thực hiện:** Quản trị viên (Admin).
- **Mục đích:** Ngăn chặn triệt để hiện tượng mô hình AI bịa đặt hoặc làm sai lệch lịch sử (Hallucination), đảm bảo tính chính xác tuyệt đối của môn Lịch sử dân tộc.
- **Điều kiện bắt đầu:** Quản trị viên vào mục "Cài đặt Trí tuệ Nhân tạo & Bảo mật".
- **Các bước diễn ra:**
  - **Bước 1:** Quản trị viên nhập khóa kết nối (API Keys) của nhà cung cấp dịch vụ AI và kiểm tra kết nối mạng an toàn.
  - **Bước 2:** Quản trị viên thiết lập chỉ số nhiệt độ sáng tạo (Temperature) ở mức thấp ($0.2 – 0.3$) để đảm bảo câu trả lời luôn bám sát sự thật khách quan, không thêm thắt chi tiết tưởng tượng vô căn cứ.
  - **Bước 3:** Quản trị viên nạp tài liệu nguồn chuẩn mực: Toàn bộ nội dung sách giáo khoa Lịch sử của Bộ Giáo dục và Đào tạo làm cơ sở dữ liệu truy xuất duy nhất.
  - **Bước 4:** Quản trị viên kích hoạt bộ lọc Hàng rào An toàn (Guardrails): Mọi câu trả lời của Chatbot hoặc chức năng nhập vai bắt buộc phải đối chiếu với dữ liệu nguồn; nếu không có trong dữ liệu chuẩn, hệ thống từ chối trả lời thay vì tự suy diễn.
  - **Bước 5:** Quản trị viên tiến hành thử nghiệm các kịch bản kiểm tra để xác nhận hàng rào an toàn hoạt động chính xác trước khi đưa vào phục vụ nhà trường.
- **Kết quả đạt được:** Hệ thống AI vận hành an toàn, trung thực, bảo vệ nguyên vẹn sự thật lịch sử dân tộc.

---

## 5. CHƯƠNG 5: BẢNG PHÂN QUYỀN TRUY CẬP (AI ĐƯỢC LÀM GÌ?)

Bảng tổng kết quyền hạn cụ thể của 3 nhóm người dùng đối với 9 chức năng của hệ thống:

| STT | Tên Chức năng | Học sinh (Student) | Giáo viên (Teacher) | Quản trị viên (Superadmin) |
| :---: | :--- | :---: | :---: | :---: |
| **1** | Đăng ký & Đăng nhập | Dùng tài khoản của mình | Dùng tài khoản của mình | Quản lý toàn bộ tài khoản |
| **2** | Xem Bản đồ Tri thức Lịch sử | Xem bản đồ của riêng mình | Xem bản đồ mẫu của môn học | Xem bản đồ toàn hệ thống |
| **3** | Soạn bài & Nối cây sự kiện | Chỉ đọc bài học | Toàn quyền tạo và nối bài học | Toàn quyền kiểm duyệt |
| **4** | Ngân hàng câu hỏi trắc nghiệm | Không có quyền vào xem | Toàn quyền soạn câu hỏi (Dễ/Khó) | Toàn quyền quản trị |
| **5** | Làm bài kiểm tra tự đổi độ khó | Làm bài thi thật | Làm thử nghiệm bài thi | Xem nhật ký thi của trường |
| **6** | Xem điểm phần trăm hiểu bài | Xem điểm của chính mình | Xem điểm của cả lớp | Xem thống kê toàn trường |
| **7** | Nhận bài ôn tập ngắn 3 phút | Nhận bài ôn riêng của mình | Xem các dạng bài ôn tập | Giám sát thuật toán gợi ý |
| **8** | Quét ảnh qua Camera & Tìm tư liệu | Quét ảnh Camera & Xem kết quả | Quét ảnh & Thêm ảnh mới vào kho | Quản lý kho dữ liệu ảnh |
| **9** | Trợ lý Chatbot & Nhập vai Lịch sử (Text & Voice) | Nhắn tin & Nói chuyện Micro (khi thầy cô cho phép) | Dùng Chatbot + Yêu cầu lập lộ trình & soạn đề thi + Bật/Tắt quyền học sinh | Cấu hình Model Provider, API Key & Giám sát hệ thống |

---

## 6. KẾT LUẬN & BƯỚC TIẾP THEO

Tài liệu Đặc tả Yêu cầu (SRS) này đã mô tả toàn bộ hệ thống bằng ngôn ngữ tự nhiên, trong sáng và dễ hiểu:
1. **Rõ ràng vai trò:** Xác định chính xác học sinh được làm gì, thầy cô được làm gì và quản trị viên quản lý ra sao.
2. **Trực quan sinh động:** Thể hiện rõ nét các điểm nhấn công nghệ như Cây tri thức đổi màu, Bài kiểm tra tự chỉnh độ khó, Mở camera quét ảnh lịch sử và Tương tác cùng Trợ lý Gia sư AI Lịch sử.

Tài liệu này hoàn toàn sẵn sàng làm nền tảng vững chắc để chuyển tiếp sang **Tuần 2: Thiết kế Cơ sở Dữ liệu & Sơ đồ Luồng hoạt động chi tiết**.


## Phụ lục vận hành trường lớp — Đợt 1 (30/10/2026)

Đợt hiện tại vẫn có ba nhóm tác nhân đã triển khai: Học sinh, Giáo viên, Quản trị viên. AI là dịch vụ xử lý nội bộ. Các vai trò GVCN, tổ trưởng và phụ huynh được dành cho đợt mở rộng tiếp theo.

| Use case bổ sung | Tác nhân | Kết quả |
|---|---|---|
| SCH-01 Xin quyền giáo viên | Người đăng ký, Quản trị viên | Xác thực email, gửi thông tin, xét duyệt; chưa duyệt không được vào nghiệp vụ giáo viên |
| SCH-02 Xin tham gia lớp | Học sinh, Giáo viên/Quản trị viên | Nhập mã, xem trước, gửi yêu cầu và chấp nhận trước khi trở thành thành viên |
| SCH-03 Phân công giảng dạy | Quản trị viên | Giáo viên phụ trách theo lớp/môn/năm học; thu hồi phân công chặn quyền ở request tiếp theo |
| SCH-04 Chuẩn bị và duyệt học liệu | Giáo viên, Quản trị viên | Nạp nguồn, kiểm tra bản thảo, xác minh nguồn/quyền sử dụng trước khi phát hành |
| SCH-05 Giao và nộp bài | Giáo viên, Học sinh | Chọn người nhận, xem trước/xác nhận, nộp/chấm và xem kết quả theo lớp |

Kiểm tra đầu vào là gợi ý, không chặn việc học. Điểm bài tập được phân biệt với mức độ nắm bài thử nghiệm từ CAT. Tổ trưởng ở đợt sau chỉ là cấp duyệt bắt buộc đối với ngân hàng/đề dùng chung; không bổ sung cấp chờ cho mọi bài riêng của lớp.

Chi tiết: [hướng dẫn sử dụng](HUONG_DAN_SU_DUNG_TRUONG_LOP.md), [biên bản kiểm thử](BIEN_BAN_NGHIEP_VU_TRUONG_LOP_DOT_1.md).
