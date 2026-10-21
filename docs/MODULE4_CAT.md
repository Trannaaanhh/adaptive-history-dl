# Module 4 — IRT / Computerized Adaptive Testing

Triển khai và xác minh ngày 21/10/2026. Xem [Final Review trước commit](./MODULE4_FINAL_REVIEW.md)
để biết phạm vi file và kết quả kiểm tra mới nhất. Module CAT đã chạy từ giao diện đến Core,
AI Engine và PostgreSQL thật. Không commit, push, merge, đổi branch hay reset database.

## 1. Kết quả triển khai

- IRT 2PL/3PL dùng chung thang `D = 1.7`; 2PL đặt `c = 0`.
- EAP từ toàn bộ lịch sử với prior ban đầu `N(0,1)`, dùng log-likelihood và chuẩn hóa
  posterior. Không dùng lại posterior cũ làm prior khi tính lại lịch sử.
- Trả `theta` và `posterior_sd` khi hoàn tất; trong phiên chưa hoàn tất, các trường
  này và `new_theta_estimate` là `null` để không lộ đúng/sai qua chiều theta.
  `standard_error` là tên tương thích cho posterior SD,
  không phải công thức frequentist `1 / sqrt(test information)`.
- Miền tích phân phủ prior và độ khó các câu đã làm, tự mở rộng nếu posterior còn
  khối lượng ở biên; tăng số điểm để tránh SD nhỏ giả với câu/bài cực trị.
- Chọn câu Fisher lớn nhất trên toàn bộ ngân hàng hợp lệ đúng phạm vi; loại câu đã làm,
  không kích hoạt, sai tham số hoặc sai cấu trúc đáp án; chọn ngẫu nhiên khi đồng hạng.
- Cấu hình mặc định: tối thiểu 5 câu, tối đa 20 câu, ngưỡng posterior SD 0,35.
- Khi đồng thời thỏa nhiều điều kiện: `PRECISION_REACHED` → `MAX_QUESTIONS` →
  `BANK_EXHAUSTED`. Hai lý do sau không đồng nghĩa với đạt độ chính xác.
- Phân biệt tham số `ASSUMED` và `CALIBRATED`. Tham số hiệu chỉnh phải có ghi chú nguồn.
  Nếu ép `c > 0` thành `0` để chạy 2PL, snapshot đánh dấu tham số hiệu lực là `ASSUMED`.
- Core chấm đáp án từ snapshot khi giao câu; chỉnh ngân hàng sau đó không đổi điểm và IRT
  của câu đã giao. Lưu theta, posterior SD, tham số, nội dung và phương án từng bước.
- JWT xác định học sinh; kiểm tra sở hữu phiên, đúng câu đang giao và phương án thuộc câu.
- Không tiết lộ đáp án/giải thích trong khi làm bài. Ngân hàng có đáp án chỉ dành cho
  giáo viên/quản trị viên; đáp án học sinh xuất hiện ở kết quả sau khi hoàn tất.
- Khóa hàng PostgreSQL, chỉ mục duy nhất và idempotency chống nộp trùng/đồng thời.
  Retry cùng đáp án trả lại response đã lưu; đổi đáp án đã nộp trả 409.
- AI Engine được gọi qua HTTP với timeout mặc định 5 giây/lần, retry thêm 1 lần.
  Không dùng điểm dự phòng. Lỗi AI rollback, giữ câu đang làm để thử lại.
- Giao diện giữ phong cách sẵn có, hiển thị tiến độ, loading/error/retry, chặn nhấp đúp,
  tiếp tục sau refresh và kết quả thực tế. Shell nhận deep-link CAT khi refresh.
- Không quy đổi tuyến tính theta thành phần trăm mastery hay tự cập nhật màu bản đồ.

## 2. Phân chia trách nhiệm và API

`Portal → Core (xác thực/chấm/lưu) → AI Engine (EAP/Fisher/dừng) → Core → Portal`.

| API Core | Chức năng |
|---|---|
| `POST /api/v1/cat/start` | Tạo phiên; hỗ trợ `request_id` để thử lại an toàn |
| `POST /api/v1/cat/submit` | Nộp câu đang giao; hỗ trợ `submission_id` |
| `GET /api/v1/cat/sessions/active?topic_id=...` | Phiên đang làm cùng phạm vi; `null` nếu không có |
| `GET /api/v1/cat/sessions/latest` | Phiên IRT hoàn thành gần nhất |
| `GET /api/v1/cat/sessions/{id}` | Trạng thái/câu hiện tại để khôi phục |
| `GET /api/v1/cat/sessions/{id}/result` | Kết quả/đáp án của chủ phiên đã hoàn thành |

AI Engine giữ hai endpoint `/irt/estimate-ability`, `/irt/next-question` và thêm
`POST /irt/cat-step` để tính một bước đầy đủ trong một lần gọi stateless.

Ví dụ body bắt đầu phiên (cần Bearer JWT học sinh):

```json
{
  "topic_id": null,
  "irt_model": "3PL",
  "min_questions": 5,
  "max_questions": 20,
  "precision_threshold": 0.35
}
```

`topic_id` nhận UUID hoặc mã/slug chủ đề chuẩn; bỏ trống để kiểm tra toàn ngân hàng.
Thêm UUID `request_id` khi cần retry khởi tạo. Query `student_id` cũ vẫn được nhận
nhưng phải trùng người đăng nhập. `is_correct` và `explanation` trong response nộp
bài được giữ là `null`; client cũ cần chuyển việc xem đáp án sang API kết quả.

Giới hạn vận hành của ngân hàng: `0 < a <= 10`, `-8 <= b <= 8`, `0 <= c < 1`,
2–8 phương án, đúng một đáp án đúng. Các cấu hình giới hạn 1–100 câu, `min <= max`,
`0 < precision_threshold <= 3`. Prior được lưu theo phiên và cố định khi tính lại.

## 3. Database và migration an toàn

[Migration 0004](../backend/services/core-service/alembic/versions/0004_irt_cat.py)
chỉ thêm cột, khóa ngoại, check constraint và chỉ mục. Không xóa, gộp hay sửa điểm cũ.

- Session lưu phiên bản engine, cấu hình dừng, prior, câu/snapshot đang giao và lý do dừng.
- Interaction lưu posterior SD, snapshot câu/tham số, mã nộp và response để replay.
- Câu hỏi thêm trạng thái/ghi chú hiệu chỉnh IRT; dữ liệu cũ mặc định là `ASSUMED`.
- Phiên và tương tác cũ có `engine_version = NULL`; không gán nhãn IRT cho kết quả
  cộng/trừ theta trước đây. Mở phiên cũ trả hướng dẫn tạo phiên mới (409).
- Chỉ mục câu/bước duy nhất chỉ áp dụng cho tương tác phiên bản mới. Dữ liệu trùng cũ
  được giữ nguyên và đã được kiểm thử bằng migration thật trên PostgreSQL.
- Downgrade bị vô hiệu hóa để bảo vệ lịch sử đánh giá.

Migration đã áp dụng trên database **development**, từ `0003_topic_media_restrict`
lên `0004_irt_cat`. Trước/sau migration, số bản ghi và hash nội dung cũ khớp nhau:
3 người dùng, 31 chủ đề, 20 câu hỏi, 80 phương án; không có phiên/tương tác trước khi
nâng cấp. Sau khởi chạy đã có phiên CAT mới, còn bốn bảng nội dung trên giữ nguyên.
Không áp dụng lên production và không reset database.

[Overlay CAT](../docker-compose.cat.yml) chạy Core trực tiếp bằng uvicorn, tránh
bootstrap tự seed lại khi khởi động. Dùng overlay này cho các lần khởi chạy tiếp theo.
Bootstrap cũng đã được sửa để chỉ chạy seed khi người vận hành đặt rõ
`SEED_ON_STARTUP=true`; mặc định không seed, không ghi đè nội dung đang có.

## 4. Kết quả kiểm thử thực tế

| Nhóm | Kết quả |
|---|---|
| Unit IRT/CAT | **45 passed** |
| Integration Core–AI–PostgreSQL, migration và startup | **23 passed** |
| Unit frontend khôi phục phiên | **5 passed** |
| `npm run build` toàn workspace | **PASS** |
| `npm run typecheck` toàn workspace | **PASS** |
| Docker build Core, AI Engine, Shell, Portal | **PASS** |
| Playwright qua Portal và Shell thực | **PASS** |
| Core `/ready`, AI `/ready`, bốn cổng web | HTTP **200** |
| `git diff --check` | **PASS** |

Unit kiểm tra công thức 2PL/3PL, Fisher so với đạo hàm số, EAP so với tích phân độc lập,
prior, lịch sử toàn đúng/toàn sai, hội tụ tích phân khi `a` cao, lọc câu, đồng hạng và
các nhánh dừng. Integration dùng PostgreSQL và HTTP AI thật, kiểm tra cả nộp đồng thời
cùng/khác đáp án, quyền truy cập, snapshot, khôi phục, timeout/retry và lỗi response AI.
Fault injection chỉ dùng để gây lỗi kết nối/HTTP; không thay engine tính điểm.

Playwright dùng 20 câu lịch sử từ seed repository trong database kiểm thử riêng:
start → submit → refresh/resume → làm hết → result → refresh result; so khớp theta,
posterior SD và số câu với API. Kiểm tra nhấp đúp chỉ tạo một request, không có đáp án
khi làm bài, màn 390px/320px không tràn ngang và không có lỗi JavaScript chưa xử lý.
Shell dùng chính remote Portal đã build, kiểm tra deep-link và refresh kết quả.

### Test cũ ngoài Module 4

Đã chạy đối chứng 79 test cũ trên bản sao code trước thay đổi CAT và code hiện tại,
giữ nguyên các chỉnh sửa sẵn có của người dùng ngoài CAT:

| | Passed | Failed | Setup errors |
|---|---:|---:|---:|
| Trước CAT | 4 | 67 | 8 |
| Sau CAT | 4 | 67 | 8 |

Không có test nào đổi trạng thái. Lỗi cũ gồm contract curriculum/topic không khớp,
fixture `api_context`/`principals` bị thiếu và dữ liệu seed dùng contract cũ.
Không sửa các test/module đó để tránh mở rộng phạm vi. **Không tuyên bố toàn bộ test
repository đã xanh**; kết quả trên cũng không thay thế kiểm thử hồi quy đầy đủ của
các module đang có lỗi nền.

## 5. CAT Simulation

Đã chạy **3.000 phiên**, seed RNG `20261021`: 3 ngân hàng × 2 mô hình × 5 mức
theta `[-2,-1,0,1,2]` × 100 lần. Giữ mặc định 5/20/0,35, prior N(0,1).

| Ngân hàng | Mô hình | Bias gộp | RMSE gộp | Câu trung bình | Đạt độ chính xác |
|---|---|---:|---:|---:|---:|
| Seed thật, 20 câu, tham số giả định | 2PL | 0,0131 | 0,3639 | 13,272 | 63,4% |
| Seed thật, 20 câu, tham số giả định | 3PL | 0,0322 | 0,4317 | 19,696 | 9,6% |
| Ngân hàng mô phỏng rộng, 155 câu | 2PL | 0,0052 | 0,3483 | 6,184 | 100% |
| Ngân hàng mô phỏng rộng, 155 câu | 3PL | 0,0134 | 0,3976 | 11,094 | 99,8% |
| Giới hạn 8 câu seed | 2PL | 0,0259 | 0,4865 | 8,000 | 0% |
| Giới hạn 8 câu seed | 3PL | 0,0849 | 0,6810 | 8,000 | 0% |

Bias gộp có thể triệt tiêu giữa các mức năng lực; xem số liệu theo từng mức theta,
posterior SD và số lần mỗi lý do dừng trong [kết quả JSON](./module4-cat-simulation.json).
Kịch bản giới hạn 8 câu kết thúc do `BANK_EXHAUSTED`; hai ngân hàng còn lại ghi nhận
`PRECISION_REACHED` và `MAX_QUESTIONS` đúng cấu hình.

Các số liệu là mô phỏng theo giả định IRT, **không phải hiệu chỉnh hay thẩm định bằng
dữ liệu học sinh thật**. Kết quả 3PL trên seed cho thấy cần thêm câu phù hợp năng lực,
hiệu chỉnh tham số và đánh giá pilot. Một số chủ đề hiện chưa đủ 5 câu; API từ chối
tạo phiên trong phạm vi thiếu câu và báo rõ số lượng, không tự thêm dữ liệu giả.

## 6. Những lỗi chính đã khắc phục

- Theta tăng/giảm cố định `0.4` → EAP IRT thật.
- Câu đầu chọn `b` thấp nhất, câu sau chỉ xét 10 câu và khoảng cách `b` → Fisher toàn tập hợp lệ.
- Dừng cố định 5 câu → cấu hình số câu và posterior SD, lưu đủ lý do dừng.
- Likelihood nhân trực tiếp và trở về prior khi underflow → log-likelihood ổn định.
- Lưới tích phân quá thưa với bài dài/câu phân biệt cao → tự tinh chỉnh.
- Trả đúng/sai/giải thích và API ngân hàng lộ đáp án → quyền riêng và kết quả sau khi hoàn tất.
- Nộp sai câu/phương án, gửi trùng và đua request → validation, snapshot, khóa hàng và unique indexes.
- Trang kết quả mẫu, không khôi phục và nút nộp bị kẹt khi lỗi → kết quả thật, khôi phục, retry/reconcile.
- Khởi động Core có thể seed lại dữ liệu → overlay khởi chạy CAT không gọi seed.

## 7. Chạy và kiểm thử

### Khởi chạy trên database development hiện có

Từ thư mục gốc repository; database development hiện tại đã được nâng cấp:

```powershell
docker compose -f docker-compose.yml -f docker-compose.cat.yml build core-service ai-engine frontend-shell mfe-portal
docker compose up -d postgres redis
docker compose -f docker-compose.yml -f docker-compose.cat.yml run --rm -T --no-deps core-service python -m alembic upgrade head
docker compose -f docker-compose.yml -f docker-compose.cat.yml up -d ai-engine core-service frontend-shell mfe-portal
```

Mở [Shell](http://localhost:3000), đăng nhập học sinh và chọn **Bài tập & CAT**.
Xem schema tại [Swagger Core](http://localhost:8000/api/v1/docs).
Cấu hình timeout/retry bằng `CAT_AI_TIMEOUT_SECONDS` và `CAT_AI_RETRIES`.
Các giá trị mô hình/số câu/ngưỡng được cấu hình trong body bắt đầu phiên.

### Kiểm thử cách ly, không dùng database chính

```powershell
if (-not $env:CAT_TEST_PASSWORD) { $env:CAT_TEST_PASSWORD = Read-Host 'Password DB test (dung password hien co neu da tao DB)' }
$env:CAT_TEST_JWT_SECRET = [Guid]::NewGuid().ToString('N') + [Guid]::NewGuid().ToString('N')
$env:CAT_BROWSER_PASSWORD = [Guid]::NewGuid().ToString('N')
docker compose -f docker-compose.cat-test.yml up -d --build
docker compose -f docker-compose.cat-test.yml exec -T runner python -m pytest tests/test_cat_module4.py tests/test_cat_migration.py tests/test_cat_startup.py -q
docker compose -f docker-compose.cat-test.yml exec -T -w /workspace/backend/services/ai-engine runner python -m pytest tests/test_irt_cat.py -q
node --test scripts/cat-session.test.mjs

# Chuẩn bị dữ liệu lịch sử thật trong DB test và chạy trình duyệt:
docker compose -f docker-compose.cat-test.yml exec -T runner python -m alembic upgrade head
docker compose -f docker-compose.cat-test.yml exec -T runner python -m tests.prepare_cat_browser
npm run build
npm run typecheck
node scripts/cat-ui.smoke.mjs

# Tái lập đúng 3.000 phiên mô phỏng:
docker compose -f docker-compose.cat-test.yml exec -T -w /workspace/backend/services/ai-engine runner python scripts/simulate_cat.py --replications 100 --output /workspace/docs/module4-cat-simulation.json
```

Trước các lệnh Compose kiểm thử, đặt `CAT_TEST_PASSWORD`, `CAT_TEST_JWT_SECRET`,
`CAT_BROWSER_PASSWORD` bằng giá trị tạm đủ mạnh. Với DB test đã tồn tại, dùng đúng
mật khẩu hiện có của DB đó; không reset volume để đổi mật khẩu.
Password/JWT key không được lưu cố định trong Compose hoặc mã test browser.

Runner tự cài dependencies test khi khởi động; chờ log uvicorn báo sẵn sàng trước
khi chạy lệnh `exec`/browser. Browser test dùng Microsoft Edge trên Windows hoặc
Chromium trên hệ điều hành khác; cần trình duyệt Playwright tương ứng đã được cài.
Tài khoản `cat_browser` chỉ được tạo trong DB test và test API chỉ mở ở cổng 18000.
Script chuẩn bị có guard môi trường, không chạy trên database chính.

Khi kiểm tra xong, có thể dừng riêng môi trường test bằng:

```powershell
docker compose -f docker-compose.cat-test.yml stop
```

## 8. Danh sách file thuộc thay đổi Module 4

| Nhóm | File tạo/chỉnh sửa |
|---|---|
| AI | [cat_engine.py](../backend/services/ai-engine/src/irt/cat_engine.py), [main.py](../backend/services/ai-engine/src/main.py), [test_irt_cat.py](../backend/services/ai-engine/tests/test_irt_cat.py), [simulate_cat.py](../backend/services/ai-engine/scripts/simulate_cat.py) |
| API Core | [cat.py](../backend/services/core-service/src/api/v1/cat.py), [questions.py](../backend/services/core-service/src/api/v1/questions.py), [config.py](../backend/services/core-service/src/core/config.py) |
| Model/schema | [assessment.py](../backend/services/core-service/src/models/assessment.py), [question.py](../backend/services/core-service/src/models/question.py), [schema CAT](../backend/services/core-service/src/schemas/cat.py), [dtos.py](../backend/services/core-service/src/schemas/dtos.py) |
| Service/migration | [cat_ai.py](../backend/services/core-service/src/services/cat_ai.py), [cat_service.py](../backend/services/core-service/src/services/cat_service.py), [0004_irt_cat.py](../backend/services/core-service/alembic/versions/0004_irt_cat.py) |
| Test Core | [test_cat_module4.py](../backend/services/core-service/tests/test_cat_module4.py), [test_cat_migration.py](../backend/services/core-service/tests/test_cat_migration.py), [test_cat_startup.py](../backend/services/core-service/tests/test_cat_startup.py), [prepare_cat_browser.py](../backend/services/core-service/tests/prepare_cat_browser.py), [requirements-test.txt](../backend/services/core-service/requirements-test.txt) |
| Shared API/types | [cat.ts](../frontend/packages/shared-types/cat.ts), [apiClient.ts](../frontend/packages/shared-types/apiClient.ts), [index.ts](../frontend/packages/shared-types/index.ts) |
| Portal | [CatExamPage.tsx](../frontend/apps/mfe-portal/src/CatExamPage.tsx), [CatResultPage.tsx](../frontend/apps/mfe-portal/src/CatResultPage.tsx), [catSession.ts](../frontend/apps/mfe-portal/src/catSession.ts), [PortalApp.tsx](../frontend/apps/mfe-portal/src/PortalApp.tsx) |
| CSS | [CatExamPage.css](../frontend/apps/mfe-portal/src/css/CatExamPage.css), [CatResultPage.css](../frontend/apps/mfe-portal/src/css/CatResultPage.css) |
| Shell | [App.tsx](../frontend/apps/shell/src/App.tsx): chỉ bổ sung khôi phục đường dẫn CAT, giữ thay đổi sẵn có |
| Docker/browser test | [docker-compose.cat.yml](../docker-compose.cat.yml), [docker-compose.cat-test.yml](../docker-compose.cat-test.yml), [cat-ui.smoke.mjs](../scripts/cat-ui.smoke.mjs), [cat-session.test.mjs](../scripts/cat-session.test.mjs), [bootstrap.py](../backend/services/core-service/bootstrap.py) |
| Tài liệu/kết quả | [Báo cáo này](./MODULE4_CAT.md), [module4-cat-simulation.json](./module4-cat-simulation.json) |

Các chỉnh sửa sẵn có ngoài danh sách này được giữ nguyên. Log, JUnit, bản đối chứng
và ảnh chụp trình duyệt tạm nằm ở thư mục output của phiên, không phải mã sản phẩm.

## 9. Mức độ hoàn thiện và phần còn lại

**Hoàn thành chức năng Module 4 trong phạm vi đã yêu cầu**, có kiểm thử xuyên suốt
trên hệ thống thật và đã khởi chạy development. Chưa có dữ liệu học sinh thực để
hiệu chỉnh/thẩm định tham số IRT; không khẳng định kết quả đã đủ chuẩn thi chính thức.
Không xác nhận toàn repository đạt hồi quy vì các lỗi nền ngoài Module 4 nêu trên.
Không thực hiện triển khai production.
