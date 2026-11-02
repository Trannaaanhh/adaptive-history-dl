# KẾ HOẠCH TRIỂN KHAI ĐỒ ÁN TỐT NGHIỆP — 12 TUẦN

**HỌC VIỆN CÔNG NGHỆ BƯU CHÍNH VIỄN THÔNG (PTIT)**  
**Đề tài:** Xây dựng hệ thống học tập thích ứng môn Lịch sử Việt Nam sử dụng mô hình học sâu và kiến trúc Microservices/Micro-frontends.  
**Cập nhật: 02/11/2026 — sau triển khai quét ảnh, tích hợp Gemini tùy chọn và hướng dẫn training Kaggle.**

Tài liệu này thay nội dung kế hoạch cũ theo các quyết định đã thống nhất trong quá trình triển khai. Số tuần là mốc công việc, không phải xác nhận đã hoàn thành theo ngày lịch. Kết quả kiểm thử phải đọc cùng môi trường và phạm vi; PASS có mock không thay thế nghiệm thu model, camera hoặc nhà cung cấp thật.

## I. Phạm vi và các quyết định hiện hành

### 1. Actor và quyền

| Actor nghiệp vụ | Vai trò tài khoản/phạm vi | Công việc chính |
| --- | --- | --- |
| Học sinh | STUDENT; dữ liệu cá nhân và lớp có membership | Học liệu đã duyệt, bài của lớp, CAT, sổ tay, tiến độ, khám phá |
| Giáo viên bộ môn | TEACHER + SUBJECT_TEACHER theo lớp/năm học | Biên soạn, kiểm tra câu hỏi, giao/chấm bài, báo cáo |
| Giáo viên chủ nhiệm | TEACHER + HOMEROOM_TEACHER | Quản lý phạm vi lớp chủ nhiệm, xác minh liên kết gia đình, thông báo |
| Tổ trưởng chuyên môn | TEACHER + HEAD_OF_DEPARTMENT | Thẩm định đề dùng chung và báo cáo trong phạm vi phân công |
| Phụ huynh | PARENT hoặc không gian phụ huynh được phép | Xem dữ liệu con sau xác minh liên kết |
| Quản trị viên | ADMIN và chính sách quyền chức năng | Tài khoản, phân công, duyệt nguồn/câu hỏi/ảnh, danh mục, audit, vận hành |

Có **bốn role tài khoản và sáu không gian nghiệp vụ**. Chủ nhiệm và tổ trưởng là nhiệm vụ của giáo viên; không bắt buộc tài khoản riêng. Guest chỉ dùng phần công khai. Menu hoặc việc đổi không gian không tự cấp quyền: backend đối chiếu role, phân công, năm học, lớp, ownership và policy.

### 2. Kiến trúc và dữ liệu

- Frontend React/Vite/Module Federation: `frontend/apps/shell`, `mfe-portal`, `mfe-teacher`, `mfe-admin`. Shell giữ layout, auth và điều hướng; nghiệp vụ nằm trong MFE tương ứng. Phụ huynh không yêu cầu thêm một MFE riêng.
- Backend: `backend/services/core-service` và `backend/services/ai-engine`; PostgreSQL, Redis, Celery Worker và Beat. Tổng cộng 10 service Compose với Shell và ba remote.
- Khung nội dung hướng tới Lịch sử lớp **6–12**, có thể đối chiếu nhiều bộ sách. Chọn được khối/bộ sách không chứng minh đã có đủ học liệu SGK.
- Khung KT hiện tại chỉ có **16 concept**, 2 thời kỳ, 15 cạnh: 7 PREREQUISITE và 8 CAUSAL. Thêm topic trong danh mục không tự mở rộng checkpoint hoặc mapping KT.
- Nguồn học liệu do giáo viên nhập, khai báo nguồn/quyền sử dụng, gửi duyệt và được admin xuất bản. Không tự chép toàn bộ SGK hoặc tạo nội dung để lấp trạng thái trống.
- Gỡ demo runtime; giữ seed/test làm công cụ phát triển. Dữ liệu khởi tạo lưu DB, frontend đọc API. Không tạo điểm, interaction, mastery hoặc lịch sử học giả trong DB chính.
- Tiến độ đọc, điểm bài tập và mastery là ba chỉ số khác nhau. Chưa đánh giá là `null`, không phải 0.

### 3. Phân biệt các thành phần AI

| Thành phần | Input → output | Giới hạn |
| --- | --- | --- |
| KT SAKT + GKT | Chuỗi tương tác → vector mastery 16 concept | `best_model.pt` hiện là mô hình thử nghiệm |
| Encoder ảnh SigLIP2 | Ảnh → vector 768 chiều → top tư liệu trong pgvector | Checkpoint riêng `best_visual_model.pt`, không thay KT |
| Gemini | Nguồn/ứng viên được cho phép → hỗ trợ biên soạn hoặc đối chiếu tùy luồng | Không phải model tự train; phụ thuộc API, quota và nguồn |
| Thuật toán gợi ý | Mastery + DAG → tối đa ba bước học/ôn | Quy tắc xác định; không cần LLM sinh lộ trình |

## II. Trạng thái đối chiếu đến lần cập nhật

Nhãn thống nhất: **Đã kiểm chứng**, **Có code, chưa kiểm chứng đầy đủ**, **Cần cấu hình/dữ liệu**, **Thử nghiệm**, **Kế hoạch**.

| Mốc | Kết quả hiện có | Phần chưa đạt/còn thiếu |
| --- | --- | --- |
| Tuần 1 | SRS/Use Case đồng bộ actor và luồng mở rộng | Word chưa được đồng bộ trong đợt chỉ Markdown |
| Tuần 2 | Baseline 26 bảng đã mở rộng; migration mới nhất triển khai `0021_assistant_realtime` | Không dùng 26 bảng như schema hiện hành; cần đối chiếu ERD mỗi lần đổi migration |
| Tuần 3 | Docker/MFE/migration/seed, backup và kiểm thử local đã có bằng chứng | Mục tiêu nguồn 120 câu/480 phương án/6 hiện vật/5 nhân vật chưa đạt trong DB chính |
| Tuần 4–5 | Auth, lớp, ngân hàng câu, bài giao, CAT và ownership có test local DB riêng | Pool câu DB chính chưa đủ điều kiện; OTP thật cần nghiệm thu riêng |
| Tuần 6 | Checkpoint/API KT, notebook/log/biểu đồ, benchmark local | AUC test 0,695943 <0,75; dữ liệu unverified; chỉ đạt phần tích hợp/hiệu năng đã đo |
| Tuần 7 | CAT → Celery → mastery → map → gợi ý/heatmap/CSV có E2E local | Chỉ 16 concept, dự đoán thử nghiệm, cần học liệu thật đúng scope |
| Tuần 8 | Audit/training code, kho ảnh, API, camera, duyệt và Gemini tùy chọn đã triển khai | Chưa có bundle ảnh train/calibration/test thực; scanner chưa sẵn sàng nhận diện thật |
| Tuần 9 | Đã triển khai trợ lý text/realtime hai vai trò, công cụ/xác nhận, nháp Celery, timer server; Gemini thật trả audio/tool và planner giao bài trên DB riêng | Chưa có 30 lượt microphone vật lý/p95 và video luồng bằng lời; cần nguồn/câu thật đủ điều kiện |
| Tuần 10 | Đã chọn Vercel + Render + Supabase; Docker local đang dùng | Chưa có nghiệm thu cloud hay cam kết online 24/7 |
| Tuần 11–12 | Markdown, hướng dẫn và bằng chứng local được lưu | Word/slide/video và nghiệm thu tổng thể còn thực hiện |

**Snapshot DB chính ngày 02/11/2026:** 30 tài khoản (23 STUDENT, 5 TEACHER, 2 ADMIN), một lớp 12A1 có 20 thành viên hoạt động; 4 tài liệu (1 PUBLISHED, 1 PENDING, 2 PRIVATE); 25 câu/100 phương án (20 PENDING, 5 TEACHER_APPROVED, 0 APPROVED); 4 hiện vật/4 nhân vật. Sau migration 0020: 0 visual asset/embedding, chưa nhập bộ ảnh vào DB chính. Đây là số liệu thời điểm, không là hằng số runtime.

Snapshot trước migration 0020 có 61 bảng ứng dụng; migration 0020 bổ sung ba bảng visual riêng. [Hiện trạng đầu đợt](HIEN_TRANG_HE_THONG_2026_11_02.md) giữ số liệu lịch sử 0019; [bàn giao Tuần 8](TUAN_8_QUET_ANH_TRUC_TIEP_VA_KAGGLE.md) ghi thay đổi sau đó. Không suy PASS của DB test thành đủ dữ liệu dùng thật trong DB chính.

## III. Lộ trình công việc 12 tuần đã điều chỉnh

```mermaid
flowchart LR
    A[Tuần 1–3: Yêu cầu, DB, hạ tầng] --> B[Tuần 4–5: LMS và CAT]
    B --> C[Tuần 6: KT thử nghiệm và đánh giá]
    C --> D[Tuần 7: Gợi ý và heatmap]
    D --> E[Tuần 8: Quét ảnh và Gemini tùy chọn]
    E --> F[Tuần 9: Tutor theo nguồn]
    F --> G[Tuần 10: Tích hợp và cloud]
    G --> H[Tuần 11–12: Báo cáo và bảo vệ]
```

### Tuần 1 — Yêu cầu, actor và Use Case

**Mục tiêu:** người dùng hiểu ai làm gì, điều kiện được phép làm và trạng thái chuyển tiếp.

- Chuẩn hóa sáu actor/bốn role, tách dịch vụ nội bộ KT/CAT/Celery với Gemini/OTP bên ngoài.
- Mô tả tám luồng: tài khoản; lớp/phân công; nguồn/xuất bản; bài tập/đề chung; tự học; CAT/thích ứng; gia đình; khám phá/vận hành.
- Mỗi use case có người bắt đầu, điều kiện, bước xử lý, trạng thái lưu, người tiếp nhận và lý do bị chặn.
- NFR gồm bảo mật, ownership, latency, responsive, accessibility, provenance và khả năng từ chối khi thiếu căn cứ.

**Bàn giao/DoD:** SRS và Use Case thống nhất source, phân biệt mục tiêu với phần đã kiểm chứng; không dùng ba actor cũ làm toàn bộ mô hình hiện hành. [Tài liệu Tuần 1](TUAN_1_SRS_VA_THIET_KE_USE_CASE.md).

### Tuần 2 — Database và đồ thị tri thức

- Dùng PostgreSQL/Alembic, pgvector và PostGIS; baseline lịch sử 26 bảng không giới hạn schema mở rộng.
- Quản lý user, lớp/membership, StaffAssignment, nguồn/phiên bản, câu hỏi, bài giao, interaction, mastery, liên kết phụ huynh và audit.
- DAG: khóa ngoại, ID ổn định, chống chu trình; phân biệt PREREQUISITE với CAUSAL, không dùng mọi cạnh làm điều kiện khóa.
- Schema visual 0020: `visual_assets`, `visual_asset_embeddings`, `visual_asset_curriculum_links`; không ghi đè bảng hiện vật cũ.
- Backup trước migration, thử restore ở DB riêng, không xóa volume hiện có.

**Bàn giao/DoD:** migration/ERD và ràng buộc đúng code; schema mới chạy từ đầu được và nâng cấp có kiểm tra. [Schema](CSDL_HIEN_HANH_2026_11_02.md), [baseline Tuần 2](TUAN_2_THIET_KE_CSDL_VA_KNOWLEDGE_GRAPH.md).

### Tuần 3 — Monorepo, Docker và dữ liệu khởi tạo

- Build workspace từ root bằng npm và lockfile; cấu hình React/ReactDOM dùng chung, remote có loading/error và chạy standalone.
- Shell 3000, Portal 3001, Teacher 3002, Admin 3003; Core 8000, AI 8001. Core Swagger `/api/v1/docs`.
- Readiness kiểm tra phụ thuộc thật; worker có task hàng đợi thật, không trả mastery mô phỏng.
- Seed JSON: validate/export SQL/load DB tách chế độ, transaction/idempotent, không thay mật khẩu hoặc nội dung đã tồn tại.
- Mục tiêu ngân hàng ban đầu 120 câu/480 phương án, 16 topic/15 cạnh, 6 hiện vật/5 nhân vật vẫn là mục tiêu chưa đủ; nguồn/giấy phép phải kiểm chứng, IRT là tham số khởi tạo.
- Seed trường lớp riêng: 23 tài khoản mới (20 học sinh, giáo viên kiêm chủ nhiệm, tổ trưởng, admin), giữ tài khoản cũ; tên hiển thị khởi tạo có thể tự nhiên, không coi là danh tính thật. Mật khẩu riêng ngoài Git; không có điểm/bài làm giả.

**Bàn giao/DoD:** build/Docker và seed lặp an toàn; tài khoản/lớp/phân công từ DB. Học liệu tự học do người dùng cung cấp và qua quy trình duyệt. [Bàn giao Tuần 3](TUAN_3_THIET_LAP_MONOREPO_HA_TANG_VA_DU_LIEU.md).

### Tuần 4 — Tài khoản, lớp và giao diện thống nhất

- Đăng nhập/đăng ký, OTP, onboarding, quên mật khẩu, thu hồi phiên; xin quyền giáo viên không tự cấp TEACHER.
- OTP thật cần kênh email/SMS được cấu hình; PASS dùng delivery mock không chứng minh tin đã tới người dùng.
- Phân quyền backend theo role + nhiệm vụ + năm học/lớp + ownership + policy; admin có bảng quyền chức năng.
- Học sinh xin vào lớp bằng mã, chờ duyệt; bảng thành viên xuất XLSX, không xuất mật khẩu.
- Danh mục bộ sách/chủ đề đọc DB, hỗ trợ nhập mới theo quyền, không khóa vào danh sách cứng. Tìm tài liệu có gõ tìm và lựa chọn.
- Đồng bộ nền giấy, header đỏ/trống đồng, thanh điều hướng, form/loading/error theo trang chủ; responsive desktop/tablet/mobile.
- Các trang đã yêu cầu gồm login, đăng ký, hồ sơ/bảo mật, bản đồ, bài Điện Biên Phủ và CAT; mục tiêu bám Figma nhưng không tuyên bố 24 layer giống 100% khi chưa đối chiếu đủ.

**Bàn giao/DoD:** người mới hiểu bước tiếp theo, tài khoản sai/hết hạn có hành động rõ, không còn demo runtime âm thầm. [Tài khoản](NGHIEM_THU_TAI_KHOAN_2026_11_01.md), [trường lớp](HUONG_DAN_SU_DUNG_TRUONG_LOP.md).

### Tuần 5 — Học liệu, bài tập và CAT

- Nguồn PDF/DOCX/TXT → PRIVATE → giáo viên gửi PENDING → admin đối chiếu → PUBLISHED. Câu hỏi có nguồn, lời giải, bốn phương án và đúng một đáp án; nguồn chưa xuất bản phải báo rõ lý do chặn.
- Duyệt tài liệu/câu hỏi bằng accordion, checkbox, snapshot kết quả lọc xuyên trang; nhận xét tùy chọn tối đa 4.000 ký tự. Bulk tối đa 200 ID/request; retry không tạo audit trùng, lỗi từng mục không làm mất mục hợp lệ.
- Đề riêng/dùng chung có ownership và thẩm định tổ trưởng đúng phạm vi; giao/nộp/chấm bài lưu DB, không tự coi điểm bài tập là mastery.
- CAT tạo phiên, chọn câu theo IRT/thông tin, nộp/finish, ghi interaction đúng user/topic/question/thời gian; chặn truy cập chéo và nộp lặp. Độ khó không bảo đảm tăng/giảm tuyệt đối sau mọi câu vì còn phụ thuộc pool và thuật toán.
- Thư viện học liệu đã duyệt: bộ lọc học thuật, grid, PDF gốc/Word trực tiếp; không bắt chuyển Word sang PDF. Workspace có ghi chú/highlight, câu hỏi/dẫn chứng, tự luận/rubric, flashcard/niên biểu và trợ lý theo nguồn khi đủ dữ liệu.
- Giới hạn Word: phân trang/font/bố cục phức tạp cần kiểm tra riêng, không cam kết tái tạo mọi DOCX tuyệt đối; không sinh bài học mẫu khi nguồn trống.

**Bàn giao/DoD:** luồng nhập–duyệt–học/giao–nộp chạy trên DB riêng, quyền và audit đúng; DB chính có nội dung hợp lệ mới dùng thật. [Thư viện](THU_VIEN_HOC_LIEU_BAN_GIAO.md), [duyệt hàng loạt](DUYET_HOC_LIEU_HANG_LOAT_2026_11_02.md).

### Tuần 6 — Knowledge Tracing, train trên Kaggle

**Mục tiêu:** service nhận chuỗi tương tác, trả vector mastery 16 topic, đo latency warm local <200 ms; chất lượng nghiên cứu đánh giá riêng.

- Input: chuỗi concept/response/mask và student ID, mapping/DAG, manifest nguồn/license/checksum; chia theo học sinh, train/validation/test không giao nhau, giữ test bất biến.
- Pretrain dữ liệu giáo dục công khai (ASSISTments/Junyi), fine-tune dữ liệu Lịch sử có provenance. Junyi là Toán, không tự chứng minh khả năng học Lịch sử; dữ liệu mô phỏng không được gọi là test Lịch sử thật.
- Sửa padding/mask/causal, logits/loss, ánh xạ topic đúng; strict checkpoint/metadata, không fallback metric hoặc mastery giả.
- Output: PyTorch source, checkpoint version/SHA, notebook Kaggle Save Version, log và biểu đồ Loss/AUC, accuracy/F1/log loss/calibration/latency. Có thể giữ notebook trên Kaggle, repo lưu code/config/link version và checksum để tái lập.
- API KT thực tế xem `/kt/model-info`, `/kt/predict-mastery` và hợp đồng service; tên `/predict-mastery` trong yêu cầu gốc phải đối chiếu route/alias, không tự đổi API trong đợt tài liệu.

**Kết quả phải giữ đúng:**

| Thí nghiệm | Validation AUC | Test AUC | Ghi nhận |
| --- | --- | --- | --- |
| Checkpoint baseline cũ, epoch 5 | 0,710632 | Chưa chứng minh test độc lập tương ứng | Không thay bằng 0,8494/0,7922 |
| `best_model.pt` đang tích hợp, không transfer Junyi | 0,712950 | 0,695943 | Test accuracy 0,681659; F1 0,770219; data_kind unverified |
| Thí nghiệm transfer Junyi do người dùng cung cấp | 0,717408 | 0,699644 | Cùng split SHA; chưa thay checkpoint đang chạy |

Checkpoint hiện dùng SHA `76a1de837f4cdb155a417c6a685714d5efd77311388592d01742ea7cda539334`. Benchmark local đã lưu: container p95 8,079 ms và host p95 25,939 ms, không phải tải đồng thời/cloud. [Benchmark container](benchmark_mastery_week6.json), [benchmark host](system-mastery-benchmark.json).

**DoD:** phần tích hợp/latency local có bằng chứng; nghiên cứu chưa đạt vì test AUC <0,75 và nguồn unverified. Không đổi tên thành best_model.pt để công nhận chất lượng. Nếu train đợt mới, cần split độc lập chưa bị baseline học qua; kết quả baseline trên cùng test cũ không mặc nhiên độc lập. [Báo cáo Tuần 6](TUAN_6_BAO_CAO_NGHIEM_THU_DEEP_LEARNING_DKT.md).

### Tuần 7 — Gợi ý học tập và heatmap

- Vòng CAT → Redis/Celery → KT → ghi vector mastery → bản đồ đổi màu → gợi ý bài ôn; request nộp bài không giữ mở để đợi AI.
- `GET /api/v1/recommendation/path`: chỉ học sinh đang đăng nhập, after_session_id phải thuộc mình, PENDING tới khi vector được cập nhật sau finish; UI poll mỗi giây tối đa 15 giây, có thử lại.
- Chỉ cạnh PREREQUISITE dùng khóa/gợi ý; <60% hổng, 60–<80% củng cố, ≥80% vững, null chưa đánh giá. Bị khóa vẫn giữ điểm gốc.
- Ưu tiên tiên quyết chưa đạt, thứ tự ổn định, tối đa ba bước có lý do/hành động. Ôn 3 phút dùng nội dung DB thật; thiếu nguồn báo thiếu.
- Map tự nạp khi về từ CAT; không âm thầm chuyển sang graph công khai khi API tài khoản lỗi.
- Teacher overview theo class_id thuộc giáo viên, heatmap toàn topic/null, lọc hỗ trợ và CSV cùng cột API; không chẩn đoán cố định.

**Bàn giao/DoD:** unit/RBAC/ownership, PENDING→READY, worker idempotent/lỗi không sinh điểm giả, E2E không cần refresh. Đã có bằng chứng local, vẫn nhãn mô hình thử nghiệm. [Tuần 7](TUAN_7_GOI_Y_HOC_TAP_THICH_UNG.md), [luồng thật](BIEN_BAN_LUONG_THAT_2026_10_30.md).

### Tuần 8 — Quét ảnh trực tiếp, SigLIP2 và Gemini tùy chọn

**Phạm vi thay thế kế hoạch Qwen/TTS cũ:** tìm tư liệu bằng ảnh và hiển thị hồ sơ đã duyệt. Không âm thanh, không sinh thuyết minh lịch sử, không mở rộng KT hoặc deploy cloud trong tuần này.

**Dữ liệu:** `C:/Users/HOME/Pictures/vietnam-history-dataset/images`. Audit đã lưu: 7.096 file/7.100 dòng CSV, 7.028 ảnh resolved duy nhất/6.661 nhóm; cách ly 68 dòng (23 mơ hồ, 45 không đạt kiểm tra), đánh dấu 3 bìa/logo; 4.945 ảnh thiếu tên. Chưa được coi là học liệu đã duyệt hoặc đủ lớp 6–12. [Audit](week8-visual-data-audit.json).

**Training trên Kaggle:**

1. Input dataset ảnh và source ZIP; Import Notebook dùng `.ipynb`, không import ZIP vào cửa sổ notebook.
2. Cell 1 cài thư viện/tìm đường dẫn; Kaggle hiện Python 3.13 đã gặp lỗi build sentencepiece 0.2.0, source đã sửa `sentencepiece==0.2.1`. Input cũ cần cập nhật requirements trong Working theo hướng dẫn đã cung cấp.
3. Cell 2 hợp nhất sáu CSV, kiểm ảnh/đường dẫn/nguồn, nhóm SHA/perceptual hash và split 70/15/15 theo nhóm, seed 2026; giữ ảnh gốc, không chọn basename mơ hồ hoặc suy tên sự kiện.
4. Cell 3 gọi `training/visual/train_visual.py`: SigLIP2 Base Patch16-224 vision-only, vector768, fine-tune hai block cuối và đầu ra; tối đa15 epoch, batch32 (thử16 khi probe thiếu VRAM), AdamW lr1e-5/weight decay1e-4, early stop3 theo validation Recall@1. Gradient accumulation hướng tới64 ảnh/cập nhật nhưng không tương đương contrastive negatives của batch64 cùng lúc.
5. Cell 4 xem loss/Recall/MRR; cell 5 calibration bằng query validation và OOD, rồi test độc lập sau chốt ngưỡng; cell 6 đóng gói output. Query augmentation không phải ảnh chụp camera thật.
6. Save Version notebook, giữ log/split/checksum; tải bundle vào `weights/visual`, dùng `scripts/install-week8-visual.ps1` validate trước, `-Apply` mới nhập. Không thay `weights/best_model.pt`.

**Runtime và quản lý:** camera lấy từng frame khoảng1,5 giây, crop/nén/bỏ EXIF, chỉ một request đồng thời; hai kết quả ổn định mới dừng/hiện thông tin. Có tải ảnh, Quét tiếp, hủy request/tắt camera khi đổi trang/ẩn tab, trạng thái tối/mờ/quyền/mạng/model. Không lưu query mặc định hoặc ghi mastery. Core `/api/v1/rag/visual-query`, `/capabilities`; AI nội bộ `/rag/image-embedding`, `/rag/model-info`. MATCHED/UNCERTAIN/NO_MATCH phân biệt; similarity không là xác suất chính xác. Chỉ trả asset APPROVED và vector đúng model/index; thu hồi có hiệu lực ngay.

**Kết hợp Gemini đã triển khai:** mặc định checkbox học sinh tắt; sau đồng ý mới gửi frame và tối đa5 ứng viên đã duyệt qua Core `/api/v1/rag/visual-assist` → AI `/rag/compare` → Google. Không có ứng viên thì không gọi. Gemini chọn ID trong danh sách và trích đúng đoạn metadata; không tự nâng UNCERTAIN thành MATCHED hoặc sinh dữ kiện ngoài nguồn. Kiểm tra lại quyền/nguồn sau khi chờ, rate limit/cache, quota lỗi giữ kết quả gốc. API key ở backend, không đưa lên Kaggle/frontend. Một smoke Gemini thật bằng ảnh kỹ thuật đã thành công; không chứng minh độ chính xác Lịch sử hoặc hybrid tốt hơn baseline.

**Deliverables:** model `best_visual_model.pt`/processor/config/metadata, baseline, manifest/split/gallery/index, notebook/log/biểu đồ, API/camera, kho nhập–gửi duyệt–duyệt/thu hồi, benchmark và bảng bao phủ lớp.

**DoD còn phải nghiệm thu:**

- ≥120 query chụp thật của60 tư liệu test held-out; ≥60 ảnh ngoài kho; không dùng test để tuning.
- Recall@1≥85%, Recall@5≥95%, false accept ngoài kho≤5%, báo reject rate; fine-tuned không thấp hơn baseline cùng protocol.
- API warm local p95≤2 giây; UI ổn định mục tiêu≤5 giây, đo riêng camera/mạng. Độ trễ Gemini ghi riêng, không hứa SLA như truy xuất native.
- Metadata/nguồn được duyệt, mapping thật mới mở bài liên quan; công bố phạm vi từng khối, test camera vật lý desktop/mobile và hồi quy KT/CAT.

**Hiện tại:** code/build/Docker và test tích hợp có bằng chứng; 31 AI test và 8 nhóm browser cho đợt Gemini, nhận diện/provider được mock ở test tự động. Người dùng đã upload hai Input Kaggle; cell1 gặp lỗi dependency và đã được hướng dẫn sửa, chưa có output xác nhận train/đánh giá hoàn tất. Thiếu metadata.json/bundle ảnh thật nên scanner chưa sẵn sàng. **Chưa công nhận Tuần 8 đạt toàn phần.**

[Tuần 8](TUAN_8_QUET_ANH_TRUC_TIEP_VA_KAGGLE.md) · [Kaggle](HUONG_DAN_KAGGLE_TUAN_8.md) · [Người mới](HUONG_DAN_TRAIN_VA_GEMINI_CHO_NGUOI_MOI.md) · [Biên bản hybrid](TICH_HOP_VISUAL_GEMINI_2026_11_02.md).

### Tuần 9 — Trợ lý hội thoại realtime và thực hiện công việc

**Phạm vi đã chốt:** giáo viên và học sinh nói chuyện realtime với Gemini Live, có chat chữ dự phòng; giáo viên xác nhận giao bài bằng lời. Câu mới là bản nháp chờ duyệt; học sinh dùng AI tra cứu/học/ghi chú, không làm hoặc nộp bài hộ.

- Giáo viên yêu cầu số câu/thời lượng/chủ đề/lớp → công cụ tìm dữ liệu thật → bản xem trước → **Đồng ý giao** → backend kiểm lại quyền/snapshot và tạo assignment idempotent. Không cần thao tác form sau khi mở mic/cấp quyền.
- Thiếu câu → tạo nháp từ nguồn (tối đa40 câu/lượt theo Document Studio) qua Celery → rà soát/sửa bằng lời → **Đồng ý gửi duyệt** → admin duyệt → yêu cầu chuẩn bị/giao và xác nhận lại. Không tự giao sau duyệt hoặc tự xuất bản câu AI.
- Học sinh hỏi nhiệm vụ/hạn nộp/thông báo, mở bài, giải thích nguồn và gợi ý ôn; lưu ghi chú sau **Đồng ý lưu**. Trong phiên kiểm tra, realtime đóng/chặn, text chỉ trả nhiệm vụ/thời gian theo quy tắc, không gọi model giải bài.
- Form và trợ lý dùng chung nghiệp vụ giao bài; số câu1–100 từ ngân hàng, duration1–180phút và due_at tùy chọn. Start/deadline/autosave/chốt hết giờ do server; reload không đặt lại đồng hồ, bài cũ tương thích.
- Gateway Core WS dùng vé một lần; model Live riêng, key ở backend; allowlist công cụ, role/phân công/ownership/policy, snapshot/xác nhận5phút và khóa chống lặp. Không lưu raw audio; transcript retention30ngày, có tắt mic/ngắt lời/lỗi quota/mạng.
- Migration0021 thêm session/task và timer; giao diện dùng chung hai MFE, menu Trợ lý. Gemini thật đã trả audio/tool, nhận dạng audio tổng hợp để xác nhận/giao bài; planner text cũng đã tạo xem trước/giao bài trên DB riêng. Chưa mic vật lý.

**Bằng chứng:** 6 unit trợ lý, 14 nhóm API, 2 nhóm queue worker, 9 nhóm browser; 3 hồi quy KT và7 gợi ý. Mock và gọi thật phân biệt trong [bàn giao Tuần9](TUAN_9_TRO_LY_HOI_THOAI_REALTIME.md).

**DoD còn lại:** ≥30 lượt mic vật lý desktop/mobile, p95 audio đầu tiên mục tiêu≤3giây cho lượt thường, video giáo viên giao bài hoàn toàn bằng lời; dữ liệu thật đủ nguồn/quyền và provider có quota. Chưa công nhận toàn phần từ một smoke hoặc test mic giả lập. Không nhập vai, không hứa chống hallucination/đúng SGK100%; không thay nghiệm thu KT/ảnh/cloud.

### Tuần 10 — Tích hợp, benchmark và triển khai

- Phương án đã chọn: Vercel cho Shell/ba MFE, Render cho backend theo khả năng tài nguyên, Supabase PostgreSQL; Docker local dùng build/test và dự phòng.
- Chốt nơi chạy Core, AI, Redis, Worker và Beat. Không giả định Free tier có background worker/cron, đủ RAM GPU/CPU hoặc luôn hoạt động; kiểm tra giới hạn thực khi triển khai.
- Nếu AI/worker còn chạy Docker trên máy cá nhân thì hệ thống còn phụ thuộc máy đó; chưa đạt mục tiêu online hoàn toàn khi tắt máy.
- Cấu hình remote/API URL, CORS, HTTPS/camera, PORT, pool/TLS DB, extension/migration, secrets, file ảnh/tài liệu bền vững và backup/restore; không mang localhost fallback lên cloud.
- Build và test cả bốn frontend, kiểm tra remote unavailable, E2E sáu không gian/ownership, queue/restart, thu hồi nguồn, cold start/concurrency và latency từng dịch vụ.
- Chỉ triển khai/publish hoặc gửi bên ngoài khi đã có phạm vi ủy quyền phù hợp; đợt tài liệu không tự deploy.

**DoD:** có URL HTTPS thực, nguồn dữ liệu đúng quyền, queue/AI/storage hoạt động từ ngoài, chạy được khi tắt máy nếu công bố online hoàn toàn. Đo cloud riêng, không suy từ local; không cam kết 24/7/miễn phí khi chưa kiểm chứng.

### Tuần 11 — Báo cáo đồ án

- Chương1: bài toán học Lịch sử, khảo sát và phạm vi6–12 so với16 concept KT.
- Chương2: KT/SAKT/GKT, IRT, contrastive image retrieval, RAG/Gemini và Microservices/MFE.
- Chương3: bốn role/sáu không gian, ERD migration hiện hành, phân công/ownership và các sequence nghiệp vụ.
- Chương4: môi trường, dữ liệu/license/split, baseline và thực nghiệm KT/ảnh/hybrid; biểu đồ Loss/AUC của KT, Loss/Recall/MRR của ảnh; latency và giới hạn.
- Phân biệt DB chính, seed, fixture, mock và gọi thật; giữ số liệu lịch sử không làm đẹp; trích nguồn và log/checksum.
- Markdown đang là phạm vi cập nhật; xuất Word/slide là bước tiếp theo khi được yêu cầu và phải render/kiểm tra.

**DoD:** mọi kết luận có bằng chứng truy xuất, không ghi đủ SGK/AI/cloud khi chưa đạt; thuật ngữ và sơ đồ thống nhất code.

### Tuần 12 — Bàn giao và bảo vệ

- Chọn luồng demo đã đủ dữ liệu: đăng nhập → lớp/học liệu → bài/CAT → mastery/gợi ý/heatmap; bổ sung camera/hybrid khi đã có model và nguồn thật.
- Demo vai trò giáo viên/admin: nạp nguồn, rà soát, gửi duyệt/bulk, giao bài, phân công và audit. Gia đình chỉ demo liên kết đã xác minh trong môi trường phù hợp.
- Chuẩn bị slide, video dự phòng, tài khoản riêng cho nghiệm thu và hướng dẫn reset/khôi phục; không dựng lịch sử học giả vào DB chính để biểu diễn.
- Cloud chỉ có QR khi URL thực hoạt động; local dự phòng không được gọi là offline hoàn toàn với chức năng cần Gemini/OTP qua mạng.
- Diễn tập câu hỏi về provenance, leakage, threshold/OOD, mô hình thử nghiệm, cold start, ownership, quota và giới hạn hệ thống.

**DoD:** biên bản nghiệm thu cuối có pass/fail/tồn đọng rõ, repo không chứa secret, backup/restore đã thử, demo tái lập được; không chỉ dựa vào tên file hoặc ảnh giao diện.

## IV. Nghiệp vụ mở rộng ngoài phạm vi module ban đầu

| Đợt/chức năng | Trạng thái và nguyên tắc | Bằng chứng |
| --- | --- | --- |
| Trường lớp Đợt1 | Xin quyền GV, xin vào lớp, nhiệm vụ, giao/nộp bài; migration0011 là mốc lịch sử | [Đợt1](BIEN_BAN_NGHIEP_VU_TRUONG_LOP_DOT_1.md) |
| Trường lớp Đợt2 | GVCN/tổ trưởng/phụ huynh; xác minh độc lập, thu hồi quyền, phạm vi lớp/năm học | [Đợt2](BIEN_BAN_NGHIEP_VU_TRUONG_LOP_DOT_2.md) |
| Lớp12A1 | Dữ liệu khởi tạo DB, 20 thành viên; tên tự nhiên không là danh tính đã xác minh; bộ sách snapshot EXTENDED/Tài liệu bổ trợ | [Hướng dẫn trường lớp](HUONG_DAN_SU_DUNG_TRUONG_LOP.md) |
| Thư viện | PDF/Word trực tiếp, workspace, progress/notes/attempts theo user/revision; không dùng yếu tố bán hàng | [Bàn giao](THU_VIEN_HOC_LIEU_BAN_GIAO.md) |
| Tài khoản | OTP/reset/onboarding, production không lộ OTP; cần kênh thật cho tài khoản seed thiếu liên hệ | [Nghiệm thu](NGHIEM_THU_TAI_KHOAN_2026_11_01.md) |
| Duyệt hàng loạt | Nguồn/câu hỏi, nhận xét tùy chọn, xuyên trang, snapshot và retry/audit | [Biên bản](DUYET_HOC_LIEU_HANG_LOAT_2026_11_02.md) |
| Thi đấu/chiến dịch | Có code/API và bằng chứng giới hạn; chỉ sử dụng nguồn/câu đúng scope, không coi mọi nhánh đã hoàn chỉnh | [Hiện trạng](HIEN_TRANG_HE_THONG_2026_11_02.md) |

## V. Ưu tiên công việc tiếp theo và rủi ro

| Ưu tiên | Việc cần làm | Điều kiện đóng |
| --- | --- | --- |
| 1 | Chạy lại cell1 Kaggle sau sửa dependency, audit và fine-tune ảnh | Có output thực, log/loss/Recall, checksum và notebook version; không chỉ có script |
| 2 | Rà nguồn/nhãn ảnh, query camera validation/test/OOD, calibration | Split chống leakage, đủ mẫu, metric thật, metadata đủ nguồn; không tự điền sự kiện |
| 3 | Cài bundle/import, giáo viên gửi và admin duyệt ảnh | Scanner camera thật chạy, benchmark/thu hồi/RBAC đạt; KT không thay đổi |
| 4 | Chuẩn bị nguồn/câu cho12A1 và các khối định sử dụng | Xuất bản hợp lệ, pool CAT đúng scope; không dùng fixture hoặc tự duyệt để lấp số lượng |
| 5 | Giải quyết tồn đọng Tuần6 và OTP | Provenance/license, thiết kế test độc lập mới, AUC báo thật; kênh OTP thật có bằng chứng |
| 6 | Hoàn thiện tutor/cloud và báo cáo | Chốt tài nguyên/provider, test riêng và cập nhật kết luận theo kết quả |

Rủi ro chính: thiếu nguồn/license; ảnh gần trùng hoặc học sinh trùng xuyên split; dùng test nhiều lần để tuning; overfit/không đạt Recall hay AUC; thiếu VRAM/dependency; Gemini quota/độ trễ; dữ liệu bị thu hồi khi đang xử lý; Free cloud không đủ tài nguyên; hiểu nhầm menu khối6–12 là đủ nội dung. Cách xử lý là giữ manifest/checksum/version, tách test độc lập, có trạng thái từ chối/lỗi, đo đúng môi trường và thu hẹp phạm vi công bố khi thiếu bằng chứng.

## VI. Quy tắc chốt tiến độ và nhật ký thay đổi

- Không sửa API/runtime/seed hoặc duyệt nội dung trong đợt cập nhật tài liệu này; không xuất Word hoặc deploy cloud.
- Mỗi milestone chỉ ghi đạt khi có log/test/biên bản xác định môi trường. Kết quả mock phải ghi mock; dữ liệu thật phải có nguồn và quyền sử dụng.
- Chỉ số lịch sử được giữ nguyên; checkpoint cũ, không transfer và transfer Junyi là các thí nghiệm khác nhau.
- Thay kế hoạch Qwen/TTS Tuần8 bằng SigLIP2 retrieval + Gemini tùy chọn, voice tách riêng; bỏ yêu cầu nhập vai và đúng100% không có căn cứ.
- Sửa tên đường dẫn MFE/backend, bỏ giả định superadmin, cập nhật actor, trường lớp, Word/PDF, bulk review và onboarding.
- Cập nhật schema sau0020 và ghi snapshot có ngày; cập nhật tiến độ Kaggle tới lỗi cell1 đã có bản sửa, chưa tự ghi train thành công.

Tài liệu đối chiếu: [README](../README.md), [hiện trạng](HIEN_TRANG_HE_THONG_2026_11_02.md), [hướng dẫn chạy](HUONG_DAN_CHAY_DU_AN.md), [nghiệm thu Tuần3–6](BIEN_BAN_NGHIEM_THU_TUAN_3_6.md), [hướng dẫn hybrid cho người mới](HUONG_DAN_TRAIN_VA_GEMINI_CHO_NGUOI_MOI.md).

**Bổ sung triển khai Tuần9 — 02/11/2026:** head0021; trợ lý realtime cho hai vai trò đã có code và bằng chứng local, chưa nghiệm thu microphone vật lý toàn phần. Xem [biên bản](TUAN_9_TRO_LY_HOI_THOAI_REALTIME.md).
