# Hiện trạng hệ thống Adaptive History DL — 02/11/2026

> **Sau triển khai mã Tuần 8 (02/11/2026):** đã bổ sung migration `0020_visual_assets` và ba bảng riêng cho kho ảnh/vector/mapping; các số liệu schema 0019 bên dưới là snapshot đầu đợt. Không nạp ảnh hoặc thay checkpoint KT của DB chính. Scanner cần model ảnh Kaggle và metadata được duyệt; [hướng dẫn và nghiệm thu](TUAN_8_QUET_ANH_TRUC_TIEP_VA_KAGGLE.md).


## 1. Phạm vi và nguồn đối chiếu

Đối chiếu source Core/AI, ba MFE và Shell, migration, kết quả kiểm thử đã lưu và các truy vấn chỉ đọc trên database chính `adaptive_history_db`. Không chạy lại fixture, không gửi OTP/Gemini, không sửa dữ liệu hoặc duyệt nội dung trong đợt này. PASS trong tài liệu này dẫn đến lần chạy đã lưu, không ngụ ý bộ E2E vừa chạy lại trên source mới nhất.

Nguồn ưu tiên: trạng thái database/API tại thời điểm kiểm tra; code thực thi; kết quả JSON của lần nghiệm thu xác định môi trường; cuối cùng là mô tả/thiết kế lịch sử. Chức năng có API hoặc trang chưa đủ để kết luận đã nghiệm thu.

| Nhãn | Ý nghĩa |
| --- | --- |
| Đã kiểm chứng | Có bằng chứng API/browser hoặc kiểm tra đọc trực tiếp; luôn ghi phạm vi |
| Có code, chưa kiểm chứng đầy đủ | Có triển khai nhưng chưa chứng minh hết luồng tích hợp |
| Cần cấu hình/dữ liệu | Cần nguồn/câu hỏi hợp lệ, nhà cung cấp hoặc cấu hình thật |
| Thử nghiệm | Kết quả mô hình chưa đáp ứng nghiệm thu nghiên cứu |
| Kế hoạch | Chưa có bằng chứng triển khai tương ứng |

## 2. Snapshot database và dịch vụ

Snapshot chỉ có hiệu lực tại lần đọc ngày 02/11/2026, không phải số lượng cố định của sản phẩm.

| Hạng mục | Kết quả |
| --- | --- |
| Core `/ready` | 200; PostgreSQL và Redis kết nối được |
| AI `/ready` | 200; IRT và checkpoint KT sẵn sàng |
| Migration | `0019_registration_channels` |
| Schema public | 63 bảng BASE TABLE: 61 bảng ứng dụng, `alembic_version`, `spatial_ref_sys`; không cộng view PostGIS vào bảng ứng dụng |
| Tài khoản | 30: STUDENT 23, TEACHER 5, ADMIN 2; chưa có tài khoản nền PARENT trong DB chính |
| Lớp | 1 lớp 12A1, khối 12, năm học 2026–2027, 20 thành viên đang hoạt động |
| Bộ sách lớp | `EXTENDED` — Tài liệu bổ trợ; không phải đã chọn một bộ SGK chính khóa |
| Khung tri thức | 2 thời kỳ, 16 chủ đề, 15 cạnh: 7 PREREQUISITE và 8 CAUSAL |
| Câu hỏi/phương án | 25/100; 20 PENDING, 5 TEACHER_APPROVED, 0 APPROVED |
| Tài liệu | 4: 1 PUBLISHED, 1 PENDING, 2 PRIVATE |
| Hiện vật/nhân vật | 4/4; sự tồn tại bản ghi không chứng minh nhận diện ảnh hoặc voice |
| Interaction/mastery/bài giao | 0/0/0 bản ghi ở lần đọc này |

CAT có kiểm tra scope, nguồn, trạng thái và số câu. Database chính hiện không có câu APPROVED: không thể suy từ PASS của DB kiểm thử rằng pool CAT công khai hiện sẵn sàng. Luồng bài riêng còn phụ thuộc quyền sở hữu và usage_scope; không tự duyệt nội dung để lấp dữ liệu.

### Checkpoint hiện đang chạy

`best_model.pt`, model version `history-kt-v2-43de20490734`, architecture_version 2, SAKT + GKT, 16 concept, embedding 128, epoch 1. SHA-256: `76a1de837f4cdb155a417c6a685714d5efd77311388592d01742ea7cda539334`.

- Validation AUC: **0,7129499406858654**; test AUC: **0,69594268965623**.
- Test accuracy: **0,6816592498410681**; F1: **0,770219112079844**; log loss: **0,5985142240176738**.
- Dataset `unverified`; không kết luận đã huấn luyện bằng tương tác Lịch sử thật. Checkpoint này là lần không transfer Junyi; không gán metric Junyi-transfer cho nó.
- [Benchmark container](benchmark_mastery_week6.json): 1.000 request sau 20 warmup, p95 8,079 ms, max 71,253 ms. [Benchmark Windows host](system-mastery-benchmark.json): 30 request sau 3 warmup, p95 25,939 ms, max 26,854 ms. Đây là kết quả local đã lưu, không phải đo mới, tải đồng thời hoặc cloud.
- Tuần 6 đạt phần tích hợp và phép đo local đã ghi; **chưa đạt DoD toàn phần** vì test AUC dưới 0,75 và provenance chưa xác minh.

## 3. Actor, vai trò tài khoản và quyền

| Actor nghiệp vụ | Không gian | Vai trò tài khoản/phạm vi |
| --- | --- | --- |
| Học sinh | STUDENT | Dữ liệu của mình, lớp có membership hợp lệ |
| Giáo viên bộ môn | SUBJECT_TEACHER | Tài khoản TEACHER; lớp được phân công trong năm học |
| Giáo viên chủ nhiệm | HOMEROOM_TEACHER | Tài khoản TEACHER có StaffAssignment chủ nhiệm |
| Tổ trưởng chuyên môn | HEAD_OF_DEPARTMENT | Tài khoản TEACHER có phân công theo từng lớp/năm học |
| Phụ huynh | PARENT | Tài khoản PARENT hoặc không gian phụ huynh của người lớn; chỉ xem con đã xác minh liên kết |
| Quản trị viên | ADMIN | Tài khoản ADMIN; quyền quản trị và chính sách chức năng |

Có **bốn vai trò tài khoản** STUDENT/TEACHER/PARENT/ADMIN và **sáu không gian nghiệp vụ**. Một người có thể giữ nhiều nhiệm vụ; không tạo tài khoản mới cho mỗi nhiệm vụ. Guest chỉ truy cập phần công khai. Chọn không gian hoặc gửi `X-Active-Role` không tự cấp quyền: backend đối chiếu identity, phân công còn hiệu lực, năm học, lớp, ownership và 16 nhóm công tắc chức năng. Phân quyền công tắc chỉ bổ sung, không thay quyền sở hữu.

KT, CAT, Celery và thuật toán gợi ý nằm trong hệ thống. Gemini và nhà cung cấp OTP là hệ thống bên ngoài khi vẽ sơ đồ tích hợp; không gọi mọi thành phần AI là actor người dùng.

## 4. Ma trận chức năng, giao diện và API

Endpoint Core dưới đây có tiền tố `/api/v1`; hợp đồng live xem [Swagger local](http://localhost:8000/api/v1/docs). Liên kết localhost chỉ dùng khi Docker đang chạy.

| Chức năng | Actor/giao diện | API đại diện | Dữ liệu/trạng thái | Bằng chứng | Giới hạn |
| --- | --- | --- | --- | --- | --- |
| Đăng ký, OTP, hồ sơ, quên mật khẩu | Guest, các tài khoản; Shell đăng ký/đăng nhập/onboarding | `/auth/register`, `/auth/verify-email`, `/auth/onboarding`, `/auth/forgot-password`, `/auth/reset-password` | Challenge có hạn/dùng một lần; hồ sơ hoàn tất; thu hồi token | [API](account-acceptance.json), [browser](account-browser-results.json) | Đã kiểm chứng với delivery mock; kênh email/SMS thật cần cấu hình và kiểm thử riêng |
| Xin quyền giáo viên, vào lớp | Học sinh/người xin quyền, giáo viên/admin; Lớp học, yêu cầu | `/auth/teacher-role-request`, `/student/class-join-requests`, `/school/class-join-requests` | Yêu cầu PENDING; không tự có membership/quyền TEACHER | [Hồi quy](school-phase2-regression-results.json) | Chờ người có thẩm quyền duyệt |
| Phân công/chuyển không gian | Admin, giáo viên; Phân công, thanh nhiệm vụ | `/admin/staff-assignments`, `/auth/my-roles`, `/auth/switch-role` | StaffAssignment theo lớp/năm học | [API Đợt 2](school-phase2-api-results.json), [browser](school-phase2-browser-results.json) | Chưa có đa trường độc lập |
| Danh sách lớp/Excel | Giáo viên bộ môn/admin; Lớp học | `/teacher/classrooms/{id}/students`, `/teacher/classrooms/{id}/students/export` | Membership hoạt động; XLSX | [Browser bảng lớp](roster-browser-results.json) | XLSX danh sách khác CSV heatmap; không xuất mật khẩu |
| Danh mục/phân quyền | Giáo viên/admin; bộ sách, chủ đề, Phân quyền | `/catalog`, `/admin/role-permissions` | Danh mục DB, version policy/audit | [API](catalog-permissions-api-results.json), [browser](catalog-permissions-browser-results.json) | Thêm chủ đề không tự mở rộng mapping checkpoint |
| Nạp nguồn/soạn câu | Giáo viên; Học liệu | `/teacher/documents/upload`, các API Document Studio | PRIVATE → PENDING; draft và provenance | [API workflow](workflow-api-results.json), [browser workflow](workflow-browser-results.json) | Test generator có mock; browser đã lưu bằng chứng Gemini thật ở phiên riêng, không phải lần gọi mới |
| Duyệt đơn/hàng loạt | Admin; Duyệt học liệu | `/admin/content-review/{kind}`, `/admin/documents/bulk-review`, `/admin/questions/bulk-review` | PUBLISHED/APPROVED hoặc lý do chặn, audit | [API](bulk-review-api-results.json), [browser](bulk-review-browser-results.json) | Nhận xét tùy chọn ≤4.000 ký tự; tối đa 200 ID/request; snapshot xuyên trang; không tự duyệt DB chính |
| Đề riêng/dùng chung | Bộ môn/tổ trưởng; Bài tập, Đề dùng chung | `/teacher/shared-drafts`, `/department/review-queue`, `/department/review/{id}` | Snapshot thẩm định, usage_scope | [API Đợt 2](school-phase2-api-results.json) | Tổ trưởng thẩm định chuyên môn không thay admin duyệt nguồn |
| Giao/nộp/chấm bài | Bộ môn/học sinh; Bài tập, Bài của lớp | `/teacher/quiz-assignments`, `/student/quiz-assignments/{id}/submit` | Assignment, target, câu trả lời và điểm | [Workflow](workflow-api-results.json), [hồi quy](school-phase2-regression-results.json) | Cần câu phù hợp; nộp bài thường không tự cập nhật mastery |
| PDF/Word và hoạt động | Học sinh/bộ môn/admin; Tự học, thiết kế thư viện | `/library/resources`, `/library/{id}/workspace`, `/teacher/library/{id}/design` | Manifest/revision, tiến độ, notes, attempts | [API](library-acceptance.json), [browser](library-browser-results.json) | Đã kiểm chứng trên DB riêng; DOCX có giới hạn phân trang/font; PDF scan cần OCR |
| Chấm tự luận | Học sinh/bộ môn; drawer, hàng đợi chấm | `/library/attempts/{id}/assess`, `/teacher/library/submissions/{id}/grade` | Nháp/nộp, AI gợi ý, điểm GV và audit | [Thư viện](THU_VIEN_HOC_LIEU_BAN_GIAO.md) | AI không tự quyết điểm chính thức; nhà cung cấp phải sẵn sàng |
| CAT/mastery/lộ trình | Học sinh; CAT, kết quả, bản đồ, ôn tập | `/cat/*`, `/recommendation/path`, `/recommendation/retry`, `/topics/graph-with-mastery` | Interaction → worker → mastery; PENDING/READY | [API Tuần 7](week7-api-results.json), [browser](week7-browser-results.json) | Đã kiểm chứng local DB riêng, mô hình thử nghiệm, pool DB chính cần chuẩn bị |
| Heatmap | Bộ môn; Báo cáo | `/teacher/overview?class_id=...` | Điểm theo topic, null nếu chưa đánh giá; CSV | [Mastery browser](mastery-browser-results.json) | Không dùng fixture làm điểm học sinh DB chính |
| Gia đình/thông báo | Chủ nhiệm/phụ huynh/admin | `/homeroom/*`, `/parent/*`, `/admin/parent-links` | PIN hash, liên kết xác minh, notice | [API/browser Đợt 2](BIEN_BAN_NGHIEP_VU_TRUONG_LOP_DOT_2.md) | Thông báo trong ứng dụng; chưa chứng minh gửi SMS/email thông báo |
| Thi đấu/chiến dịch | Học sinh/bộ môn/admin; Khám phá | Nhóm API quiz_battles và `/learning/campaign-events` | Phòng, câu trả lời, event duyệt | [Workflow API](workflow-api-results.json) | Có API/bằng chứng giới hạn; chưa coi mọi màn hình/nhánh đã E2E đầy đủ |
| Quét ảnh, voice, nhập vai | Học sinh; Khám phá | Các adapter student/AI tương ứng | Phụ thuộc dịch vụ và tư liệu | [Runtime API](runtime-api-results.json), [browser](runtime-browser-results.json) | Có code/hiển thị thiếu dịch vụ; không có chứng cứ Visual RAG/voice đầy đủ; không bịa nhận diện/câu trả lời |
| Vận hành/audit | Admin; Vận hành | `/admin/*`, `/health`, `/ready`; AI `/kt/model-info` | Audit, health, checkpoint metadata | [Runtime API](runtime-api-results.json), snapshot mục 2 | Sửa guardrail không chứng minh ngăn mọi hallucination |

## 5. Tám luồng nghiệp vụ

### 5.1. Đăng ký và phục hồi

Người dùng chọn STUDENT, TEACHER-request hoặc PARENT → nhập kênh liên hệ thật → gửi OTP → xác minh → onboarding → đăng nhập vào không gian được phép. Yêu cầu giáo viên không tự cấp TEACHER; admin đối chiếu và duyệt. Challenge đăng ký/reset tách mục đích, một lần, có hạn và giới hạn thử. Quên mật khẩu qua kênh đã đăng ký → reset → thu hồi phiên cũ; không mở khóa tài khoản hay nâng quyền. Thiếu nhà cung cấp/gửi thất bại báo lỗi, không giả thành công. Tài khoản seed không có liên hệ cần bổ sung trước khi dùng OTP thật.

### 5.2. Lớp và nhân sự

Admin tạo/cấu hình lớp → phân công bộ môn/chủ nhiệm/tổ trưởng đúng năm học → giáo viên kiểm tra nhiệm vụ. Học sinh nhập mã, xem trước, gửi yêu cầu → người có quyền duyệt → tạo membership. Mã lớp không tự cấp quyền. Giáo viên bộ môn xem bảng thành viên và xuất XLSX; thay phân công chặn quyền cũ theo DB. Không tự thêm lớp hoặc học sinh khi dữ liệu trống.

### 5.3. Nguồn và xuất bản

Giáo viên tải PDF/DOCX/TXT kèm khối/bộ sách/topic/URL/quyền sử dụng → PRIVATE → trích xuất, soạn, rà soát → gửi PENDING. Admin xem nguồn và duyệt từng mục hoặc snapshot ID đang lọc, kể cả trang khác → PUBLISHED/APPROVED và audit. Nhận xét rỗng/ngắn được chấp nhận, tối đa 4.000 ký tự. Bản nháp chưa gửi, nguồn sai, câu thiếu lời giải/bốn phương án/một đáp án đúng không được vượt kiểm tra. Lô lỗi từng mục không làm mất mục thành công; retry không tạo quyết định trùng. Duyệt nguồn kiểm tra lại câu liên quan, cập nhật thống kê; thu hồi có xác nhận và ẩn nội dung phụ thuộc.

### 5.4. Đề và bài tập

Giáo viên chuẩn bị câu có nguồn đúng phạm vi. Bài riêng không bắt buộc tổ trưởng cho mọi lần giao nhưng vẫn chịu publication/ownership. Đề dùng chung gửi snapshot tới tổ trưởng khác người soạn, thẩm định phiên bản trước khi lưu dùng chung. Giáo viên giao lớp được phân công → học sinh thuộc target làm/nộp → server chấm, lưu câu trả lời → giáo viên xem kết quả. Không xem đáp án trước khi nộp hoặc nộp lặp để sửa điểm; thiếu câu báo thiếu. Chấm tự luận bằng rubric có bước giáo viên xác nhận điểm chính thức.

### 5.5. Tự học

Học sinh chọn khối/bộ sách/bộ lọc → chỉ nhận nguồn đã xuất bản → đọc PDF gốc hoặc Word trực tiếp → ghi nhận trang đủ thời gian → ghi chú/highlight, flashcard/niên biểu/tự luận theo manifest. Hoạt động lưu theo user và version. Word không chuyển PDF; bản cá nhân là chỉnh văn bản thuần/xuất DOCX, không cam kết giữ bố cục Word phức tạp. Trợ lý theo nguồn cần gateway, bị khóa trong CAT cùng tài liệu. Không tạo học liệu mẫu khi thư viện trống.

### 5.6. CAT và thích ứng

Học sinh chọn phạm vi đủ câu → tạo phiên → server chọn câu, kiểm tra ownership và nộp lặp → ghi interaction → kết thúc → Celery gọi KT → lưu vector với model version/thời điểm → giao diện poll tối đa 15 giây → cập nhật bản đồ và tối đa ba gợi ý. Quá hạn có thử lại. AI lỗi giữ điểm cũ, không tạo điểm giả. Chỉ PREREQUISITE dùng khóa/lộ trình; <60% hổng, 60–<80% củng cố, ≥80% vững; null chưa đánh giá. Chủ đề bị khóa vẫn giữ điểm gốc. Heatmap giáo viên dùng cùng dữ liệu, CSV giữ cột topic từ API. Bài ôn không tự nâng mastery.

### 5.7. Gia đình

GVCN cấp mã một lần cho học sinh đang trong lớp → phụ huynh gửi yêu cầu → chờ xác minh → GVCN/admin khác người xin liên kết chấp nhận → mới mở báo cáo và thông báo của con. Giáo viên/admin dùng không gian phụ huynh không được tự duyệt liên kết của mình. Thu hồi hoặc mất phạm vi chặn truy cập ngay. Thông báo hiện trong ứng dụng; không đồng nhất với email/SMS thực tế.

### 5.8. Tính năng mở rộng và vận hành

Giáo viên/admin quản lý danh mục từ DB; topic mới chưa thuộc 16 concept không tự được KT dự đoán. Phòng thi đấu và chiến dịch chỉ dùng câu/nguồn đúng điều kiện; sự kiện cần bước xuất bản riêng. Admin quản lý tài khoản, policy, audit và health. Thiếu dịch vụ scan/chat phải báo chưa sẵn sàng; không suy từ menu rằng đã có Qwen2-VL hoặc voice/nhập vai hoàn chỉnh.

## 6. Kiến trúc và môi trường

```mermaid
flowchart LR
    U[Người dùng] --> S[Shell React Vite]
    S --> P[MFE Portal và Phụ huynh]
    S --> T[MFE Giáo viên và nhiệm vụ]
    S --> A[MFE Quản trị]
    P --> C[Core API]
    T --> C
    A --> C
    C --> DB[(PostgreSQL)]
    C --> R[(Redis)]
    B[Celery Beat] --> R
    R --> W[Celery Worker]
    W --> AI[AI Engine KT thử nghiệm]
    W --> DB
    C --> AI
    C --> E[Gemini và nhà cung cấp OTP]
```

Mười service Docker Compose local: PostgreSQL, Redis, Core, AI, Worker, Beat và bốn frontend. Phần mã dùng chung vẫn có import từ Shell giữa các MFE; không mô tả các frontend hoàn toàn độc lập về source. Có thể chạy remote standalone và Module Federation theo các bằng chứng đã lưu.

**Cloud là kế hoạch:** bốn project Vercel, Core/AI/Worker/Beat Render Free và PostgreSQL Supabase. Chưa có URL cloud hoặc nghiệm thu cloud. Docker local dùng build/test trong phương án tương lai; hiện tại hệ thống đã kiểm chứng vẫn chạy local. Xem [hướng dẫn chạy](HUONG_DAN_CHAY_DU_AN.md).

## 7. Sai lệch đã nhận diện và backlog

| Ưu tiên | Công việc còn lại | Điều kiện đóng |
| --- | --- | --- |
| Cao | Chuẩn bị câu hỏi đúng nguồn/scope; hiện 0 APPROVED trong DB chính | Người có thẩm quyền duyệt sau đối chiếu; CAT đủ câu; không dùng đợt tài liệu để tự duyệt |
| Cao | Xác minh dữ liệu huấn luyện, split và chất lượng KT | Provenance/license rõ, đánh giá độc lập; không đổi metric checkpoint |
| Cao | OTP thật | Gửi/nhận trên kênh thực được cho phép và test lỗi; bộ mock chưa thay thế được |
| Cao | Cloud production config | Bỏ localhost fallback, TLS/pooling/CORS/secrets; benchmark và E2E cloud; chưa có cam kết 24/7 Free |
| Vừa | Học liệu 6–12 có quyền sử dụng | Nguồn truy xuất được và được duyệt; không gọi khung danh mục là SGK đầy đủ |
| Vừa | Visual RAG, voice, nhập vai | Gateway/model thật, nguồn, kiểm thử end-to-end; hiện chưa đủ bằng chứng |
| Vừa | Chịu tải/bộ nhớ và hàng đợi Free | Kiểm thử concurrency, cold start, mất Redis/restart; không suy rộng benchmark local |
| Vừa | Tối ưu admin danh sách lớn | API hiện đánh giá điều kiện trong bộ nhớ trước phân trang response |
| Sau | Đồng bộ Word | Chưa thực hiện theo lựa chọn chỉ Markdown |

Các sai lệch tài liệu đã sửa trong đợt này: actor ba thành sáu không gian/bốn tài khoản; schema 26 bảng thành baseline lịch sử; cập nhật revision 0019; thư viện browser PASS thay trạng thái chặn cũ; phân biệt seed/DB chính/test; giữ Tuần 6 thử nghiệm và cloud kế hoạch. Không tái công nhận các nhánh gating API chưa có kiểm thử mới chỉ vì tài liệu được đồng bộ.

## 8. Chỉ mục tài liệu

- [SRS và Use Case](TUAN_1_SRS_VA_THIET_KE_USE_CASE.md), [schema hiện hành](CSDL_HIEN_HANH_2026_11_02.md), [thiết kế baseline Tuần 2](TUAN_2_THIET_KE_CSDL_VA_KNOWLEDGE_GRAPH.md).
- [Sử dụng trường lớp](HUONG_DAN_SU_DUNG_TRUONG_LOP.md), [nhiệm vụ và phụ huynh](HUONG_DAN_SU_DUNG_TRUONG_LOP_DOT_2.md).
- [Thư viện](THU_VIEN_HOC_LIEU_BAN_GIAO.md), [tài khoản](NGHIEM_THU_TAI_KHOAN_2026_11_01.md), [duyệt hàng loạt](DUYET_HOC_LIEU_HANG_LOAT_2026_11_02.md).
- [Tiến độ 12 tuần](KE_HOACH_TIEN_DO_12_TUAN.md), [Tuần 6](TUAN_6_BAO_CAO_NGHIEM_THU_DEEP_LEARNING_DKT.md), [Tuần 7](TUAN_7_GOI_Y_HOC_TAP_THICH_UNG.md).
