# Đặc tả yêu cầu và Use Case hiện hành

**Đồ án PTIT — Hệ thống học tập thích ứng môn Lịch sử Việt Nam.** Đồng bộ code ngày 02/11/2026; bản Markdown hiện hành thay mô tả “duy nhất ba actor” trong thiết kế ban đầu. Không đồng nghĩa các yêu cầu tương lai đều đã hoàn thành. [Hiện trạng và bằng chứng](HIEN_TRANG_HE_THONG_2026_11_02.md).

## 1. Mục tiêu và ranh giới

Hỗ trợ nhà trường tổ chức nguồn học liệu được duyệt, giao/chấm bài, theo dõi quá trình học và đưa gợi ý theo mastery. Học sinh xem dữ liệu cá nhân; giáo viên theo lớp/nhiệm vụ; phụ huynh theo liên kết đã xác minh. Dữ liệu/điểm trống không được thay bằng demo runtime. Nội dung 6–12 và chất lượng KT toàn chương trình chưa được nghiệm thu.

Các yêu cầu S1–S5/T1–T5/A1–A3 của bản đầu là nhóm mục tiêu: phần tương ứng trong hiện trạng bên dưới quyết định trạng thái triển khai, không dùng tên module làm bằng chứng hoàn thành.

## 2. Actor và phân quyền

| Actor | Không gian | Điều kiện/phạm vi |
| --- | --- | --- |
| Học sinh | STUDENT | Tài khoản và membership của mình |
| Giáo viên bộ môn | SUBJECT_TEACHER | TEACHER; lớp/năm học được giao |
| Giáo viên chủ nhiệm | HOMEROOM_TEACHER | TEACHER; StaffAssignment chủ nhiệm còn hiệu lực |
| Tổ trưởng chuyên môn | HEAD_OF_DEPARTMENT | TEACHER; các lớp được giao phụ trách |
| Phụ huynh | PARENT | Danh tính đã xác thực; từng con có liên kết được duyệt |
| Quản trị viên | ADMIN | Quản trị tài khoản/lớp/policy/publication/vận hành |

Bốn vai trò nền STUDENT/TEACHER/PARENT/ADMIN khác sáu không gian. Guest xem nội dung công khai/đăng ký/phục hồi, không có role lưu DB. Giáo viên/admin có thể dùng không gian phụ huynh nhưng vẫn phải xác minh con; không tự duyệt liên kết của mình. Chọn role trên UI hoặc header không thay quyền DB. Policy 16 nhóm chức năng bổ sung role guard/ownership, không biến một actor thành actor khác.

KT, CAT và Celery là xử lý nội bộ. Gemini, email/SMS gateway là actor hệ thống bên ngoài trong sơ đồ tích hợp, không phải người dùng.

```mermaid
flowchart LR
    G[Khách] --> UC1[Đăng ký và khôi phục]
    S[Học sinh] --> UC2[Vào lớp, học, bài giao và CAT]
    T[Giáo viên bộ môn] --> UC3[Nguồn, đề, giao và chấm bài]
    H[Giáo viên chủ nhiệm] --> UC4[Xác minh gia đình, thông báo]
    D[Tổ trưởng] --> UC5[Thẩm định đề dùng chung]
    P[Phụ huynh] --> UC6[Theo dõi con đã liên kết]
    A[Quản trị] --> UC7[Tài khoản, phân công, quyền và xuất bản]
    UC3 --> UC7
    UC3 --> UC5
    UC2 --> UC8[Mastery thử nghiệm và gợi ý]
    UC6 --> UC4
```

Sơ đồ trên là ánh xạ actor–use case bằng Mermaid flowchart, không giả định Mermaid có cú pháp UML usecaseDiagram. GVCN/tổ trưởng là chuyên biệt nhiệm vụ của giáo viên trong mô hình actor.

## 3. Yêu cầu chức năng và bằng chứng

| ID | Yêu cầu | Trạng thái hiện hành |
| --- | --- | --- |
| FR01 / S1 | Đăng ký, OTP, onboarding, login/refresh, logout/reset/thu hồi phiên | Có kiểm thử tài khoản/session; OTP delivery mock, cần kiểm tra kênh thật |
| FR02 / A1 | Yêu cầu quyền giáo viên, quản lý lớp, phân công, vào lớp | Có kiểm thử Đợt 1–2, ownership và thay người phụ trách |
| FR03 / T1 | Danh mục bộ sách/topic, cây quan hệ | Có API/UI và kiểm thử danh mục; thêm topic không tự đổi mapping KT |
| FR04 / T2 | Nạp nguồn, draft và bốn phương án/đáp án/lời giải | Có kiểm thử workflow; nguồn/quyền sử dụng bắt buộc theo nghiệp vụ |
| FR05 / A1 | Duyệt nguồn/câu đơn hoặc hàng loạt | Có API/browser; nhận xét tùy chọn ≤4.000, snapshot xuyên trang, retry/audit |
| FR06 / T4–T5 | Đề riêng/dùng chung, giao bài và chấm | Có kiểm thử workflow/Đợt 2; thẩm định chuyên môn không thay publication |
| FR07 / S1 | Thư viện PDF/Word, tiến độ, ghi chú/bản cá nhân | Có kiểm thử thư viện; không chuyển Word thành PDF, giới hạn bố cục được công bố |
| FR08 / S2 | CAT chọn câu, interaction và feedback | Có E2E local DB riêng; DB chính cần đủ câu/scope hợp lệ |
| FR09 / S1 | Celery/KT cập nhật vector và bản đồ | Có kiểm thử tích hợp; KT thử nghiệm, null khác 0, khóa giữ điểm gốc |
| FR10 / S3 | Lộ trình DAG, ôn theo topic và heatmap/CSV | Có kiểm thử Tuần 7; gợi ý quy tắc, không phải LLM lập lộ trình |
| FR11 | Tự luận/rubric, thẻ nhớ và niên biểu | Có API/browser; AI chỉ gợi ý, GV quyết điểm chính thức |
| FR12 | Chủ nhiệm, phụ huynh, thông báo và thu hồi | Có kiểm thử Đợt 2; notice trong ứng dụng, không cam kết SMS/email |
| FR13 | Thi đấu và chiến dịch | Có code/API và kiểm thử giới hạn; không tuyên bố toàn bộ UI E2E |
| FR14 / A2–A3 | Audit, readiness, policy và guardrails | Có kiểm thử vận hành; không chứng minh loại bỏ mọi thông tin AI sai |
| FR15 / S4–S5 | Visual RAG, voice và nhập vai đầy đủ | Có adapter/trang; chưa đủ bằng chứng mô hình/luồng thực hoàn chỉnh |
| FR16 | Học liệu toàn bộ Lịch sử 6–12 và cloud | Kế hoạch/cần dữ liệu và triển khai; chưa đạt chỉ nhờ có dropdown |

## 4. Đặc tả các Use Case chính

### UC01 — Đăng ký, xác minh và phục hồi

- **Bắt đầu:** Guest chọn học sinh, phụ huynh hoặc yêu cầu giáo viên; có email/điện thoại thật để nhận OTP.
- **Luồng:** đăng ký → challenge → OTP → onboarding → đăng nhập; yêu cầu giáo viên tới admin duyệt, không tự cấp TEACHER.
- **Kết quả:** identity/hồ sơ, challenge dùng một lần; yêu cầu vai trò và vào lớp có trạng thái riêng.
- **Ngoại lệ:** trùng username/kênh liên hệ, mã sai/hết hạn/quá lượt, gateway thất bại. Không tạo thành công giả.
- **Phục hồi:** mã RESET_PASSWORD → mật khẩu mới → tăng token_version/thu hồi refresh; giữ role/trạng thái khóa.

### UC02 — Chuẩn bị lớp và tiếp nhận học sinh

- **Bắt đầu:** Admin có lớp/năm học và giáo viên đã được xác minh.
- **Luồng:** cấu hình khối/bộ sách → phân công bộ môn/chủ nhiệm/tổ trưởng → học sinh xem mã lớp và gửi yêu cầu → người có quyền duyệt.
- **Kết quả:** StaffAssignment/membership; bảng lớp xuất XLSX bằng API có kiểm tra phạm vi.
- **Ngoại lệ:** khác khối, sai lớp/năm học, nhiệm vụ đã thu hồi, trùng yêu cầu. Mã lớp không tự cấp membership. Không có lớp thì hướng dẫn, không tự seed.

### UC03 — Biên soạn và duyệt xuất bản

- **Bắt đầu:** Bộ môn có PDF/DOCX/TXT được phép dùng; khai báo nguồn/khối/bộ sách/topic.
- **Luồng:** upload PRIVATE → trích xuất/soạn và kiểm tra → gửi PENDING → admin đối chiếu → PUBLISHED. Câu hỏi cần nguồn, lời giải, bốn phương án, đúng một đáp án.
- **Kết quả:** trạng thái, reviewer/thời điểm/quyết định và provenance. Duyệt nguồn chỉ mở các câu liên quan đủ điều kiện.
- **Duyệt hàng loạt:** chọn từng hoặc toàn bộ kết quả đang lọc → snapshot ID → xác nhận số lượng và nhận xét tùy chọn → lô tuần tự ≤200 ID → kết quả từng ID và chỉ retry phần lỗi. Đổi bộ lọc xóa lựa chọn.
- **Ngoại lệ:** chưa gửi, thiếu nguồn, nguồn chưa xuất bản hoặc câu sai cấu trúc bị chặn có lý do; lô có lỗi không rollback mục thành công. Retry mục đã duyệt không tạo audit trùng. Thu hồi xuất bản có xác nhận.

### UC04 — Thẩm định đề, giao và chấm bài

- **Bắt đầu:** Bộ môn có câu đúng ownership/scope và lớp được giao.
- **Luồng riêng:** lưu ngân hàng riêng → chọn lớp/đối tượng → giao → học sinh làm/nộp → server chấm → giáo viên xem kết quả.
- **Luồng dùng chung:** draft có nguồn → gửi tổ trưởng khác người soạn → duyệt snapshot → lưu dùng chung; admin publication vẫn là bước độc lập.
- **Ngoại lệ:** thiếu câu, nguồn chưa hợp lệ, khác lớp, sửa draft sau thẩm định, nộp lặp. Không gửi answer key trước khi nộp.
- **Tự luận:** học sinh nộp → AI đề xuất nếu có gateway → giáo viên chấm rubric/xác nhận điểm; điểm cuối không do AI tự quyết.

### UC05 — Tự học và ghi nhận tiến độ

- **Bắt đầu:** Học sinh mở thư viện có học liệu xuất bản đúng bộ lọc.
- **Luồng:** đọc PDF gốc/Word trực tiếp → ghi nhận trang khi đủ thời gian → highlight/ghi chú → flashcard/niên biểu/tự luận theo manifest.
- **Kết quả:** progress/mark/attempt/private copy theo user và version; bản gốc không bị sửa bởi bản cá nhân.
- **Ngoại lệ:** nguồn bị thu hồi, version đổi, PDF scan không có text, Word khác font/phân trang; không bịa trang hoặc OCR. Trợ lý cần nguồn/gateway và bị chặn trong CAT cùng tài liệu.

### UC06 — Kiểm tra thích ứng và mastery

- **Bắt đầu:** Học sinh chọn scope/topic có đủ câu đã được phép sử dụng.
- **Luồng:** tạo CAT → chọn/nộp từng câu → ghi interaction → kết thúc → Celery gọi KT → ghi cả vector mới → giao diện PENDING → READY → bản đồ và gợi ý.
- **Kết quả:** mastery có provenance; tối đa ba bước gợi ý từ DAG, không phải điểm chính thức môn học.
- **Ngoại lệ:** truy cập phiên khác, nộp trùng, thiếu câu, AI/queue lỗi hoặc timeout. Giữ điểm cũ, không tạo vector giả; poll tối đa 15 giây rồi cho thử lại.
- **Ngưỡng:** <60% hổng, 60–<80% củng cố, ≥80% vững; null chưa đánh giá. Chỉ PREREQUISITE dùng khóa/lộ trình; khóa vẫn giữ điểm gốc. Bài ôn và bài giao thông thường không tự nâng mastery.

```mermaid
sequenceDiagram
    actor S as Học sinh
    participant C as Core API
    participant DB as PostgreSQL
    participant Q as Redis/Celery
    participant AI as KT thử nghiệm
    S->>C: Nộp câu/kết thúc phiên thuộc mình
    C->>DB: Interaction và trạng thái phiên
    C->>Q: Yêu cầu cập nhật mastery
    C-->>S: Kết quả và đang cập nhật
    Q->>AI: Chuỗi tương tác hợp lệ
    alt Suy luận thành công
        AI-->>Q: Vector, model version, timestamp
        Q->>DB: Ghi mastery
        S->>C: Poll lộ trình sau phiên
        C-->>S: READY, bản đồ và gợi ý
    else AI hoặc worker lỗi
        Q->>DB: Giữ điểm cũ
        C-->>S: Chờ hoặc thử lại; không có điểm giả
    end
```

### UC07 — Gia đình và thông báo

- **Bắt đầu:** GVCN có học sinh đang thuộc lớp; người giám hộ có identity xác thực.
- **Luồng:** cấp mã một lần → phụ huynh gửi yêu cầu → GVCN/admin độc lập xác minh → mở báo cáo của con → nhận notice trong ứng dụng.
- **Kết quả:** liên kết có trạng thái/phạm vi, báo cáo điểm thật/null; có thể liên kết nhiều con.
- **Ngoại lệ:** mã sai/hết hạn/đã dùng/quá lượt; tự duyệt liên kết của mình; rời lớp/thu hồi liên kết. Quyền API bị chặn ngay khi không còn hợp lệ.

### UC08 — Theo dõi và vận hành

- **Bắt đầu:** Giáo viên chọn lớp sở hữu, admin chọn chức năng vận hành.
- **Luồng:** giáo viên xem heatmap và xuất CSV; admin xem audit/health, quản lý policy version và danh mục.
- **Kết quả:** báo cáo lấy DB, quyền có hiệu lực phía server, không gán chỉ số giả.
- **Ngoại lệ:** lớp khác, policy bị tắt, stale version, dịch vụ phụ thuộc lỗi. Có thể có giao diện nhưng thiếu mô hình scan/voice; ghi rõ chưa sẵn sàng.

## 5. Yêu cầu phi chức năng và nghiệm thu

| Yêu cầu | Cách đánh giá/trạng thái |
| --- | --- |
| Bảo mật | Role + nhiệm vụ + ownership + policy, không rò đáp án/OTP/secret; test isolation đã lưu, không thay một kiểm toán bảo mật toàn diện |
| Đúng dữ liệu | Transaction, idempotency, FK, audit; null khác 0; không fixture fallback runtime |
| Hiệu năng KT | Local benchmark dưới 200 ms trong mẫu đã ghi; chưa chứng minh concurrency/cloud; AUC vẫn dưới 0,75 |
| Khả dụng | Readiness kiểm tra phụ thuộc; lỗi hiển thị/thử lại; chưa cam kết uptime cloud |
| Responsive/truy cập | Có browser 390/768/1440 theo từng bộ; accordion/button/checkbox hỗ trợ bàn phím theo kiểm thử bulk |
| Tái lập | Checkpoint/seed/split/log có metadata; provenance dữ liệu Lịch sử còn thiếu |
| Phục hồi | Backup trước migration, restore DB riêng; không xóa volume hoặc reset tài khoản hiện hữu |

## 6. Bằng chứng và phần còn thiếu

Dùng [ma trận hiện trạng](HIEN_TRANG_HE_THONG_2026_11_02.md#4-ma-trận-chức-năng-giao-diện-và-api) để tra JSON của từng luồng; không lặp PASS fixture thành bằng chứng dữ liệu chính hoặc chất lượng AI. OTP của bộ account là mock. Gemini thật đã có bằng chứng workflow ở lần chạy riêng. Thư viện browser đã PASS thay kết luận bị chặn trong ghi chép cũ.

Backlog: dữ liệu/câu đúng scope và được duyệt; provenance/đánh giá KT độc lập; OTP thật; đủ học liệu 6–12; Visual RAG/voice; cloud Vercel–Render–Supabase và benchmark môi trường đó. Không tự thực hiện các thay đổi runtime trong đợt tài liệu này. Chưa xuất lại bản Word.
