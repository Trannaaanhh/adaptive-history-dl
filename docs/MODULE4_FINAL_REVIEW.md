# Module 4 — Final Review trước khi người dùng tự commit

## Kết luận

**READY TO COMMIT cho phạm vi Module 4 được liệt kê dưới đây**, với thao tác chọn
riêng hunk CAT trong file Shell hỗn hợp. Không có nghĩa là commit toàn working tree.
Trong lượt review này không stage, commit, push, merge hoặc đổi branch `feat/Trananh`.
Không triển khai Module 5 và không reset/migrate lại database development chính.

## Sửa lỗi trực tiếp thuộc Module 4

1. **EAP ở biên:** miền tích phân phủ cả prior và độ khó, kiểm tra mật độ posterior
   tại biên và mở rộng khi cần; giữ độ phân giải phù hợp độ phân biệt/số câu. Không
   trả về prior hay SD nhỏ giả khi không đủ độ phân giải. Thêm kiểm tra prior quá nhỏ.
   Ca 2PL `a=1.4, b=8`, 5 câu toàn đúng nay có SD `0.3975011359`; không dừng sai ở
   ngưỡng 0.35. Đối chiếu tích phân độc lập cả phía âm/dương và trường hợp 3PL cực trị.
2. **Ẩn đúng/sai gián tiếp:** các response chưa hoàn tất có theta/SD bằng `null`;
   không thể đọc chiều thay đổi theta trực tiếp. Replay snapshot của phiên bản cũ
   cũng được che các trường này. Database vẫn lưu đầy đủ theta/SD từng bước để dùng
   nội bộ và để xem kết quả sau hoàn tất.
3. **Startup an toàn:** bootstrap mặc định chỉ migrate, không seed. Chỉ người vận hành
   đặt rõ `SEED_ON_STARTUP=true` mới kích hoạt seed. Không sửa script seed đang có
   thay đổi Module 2 của người dùng.
4. **Retry tạo phiên:** ưu tiên mã yêu cầu tạo phiên còn chờ trước session URL/storage
   cũ. Mất response sau commit sẽ thử lại cùng idempotency key thay vì mở phiên cũ.
5. **Thông tin Fisher nhỏ:** chỉ dùng sai số tương đối để nhận diện đồng hạng; không
   coi câu thông tin dương rất nhỏ là bằng câu kém hơn do ngưỡng tuyệt đối.
6. **Credentials kiểm thử:** password DB, JWT key và password browser lấy từ biến
   môi trường; không thêm mật khẩu cố định vào Compose hay browser fixture.

## Bằng chứng kiểm tra

| Kiểm tra đã chạy | Kết quả |
|---|---|
| Unit IRT/EAP/Fisher/dừng, gồm ca biên mới | **45 passed** |
| Core–AI thật, PostgreSQL, migration, concurrency, replay, timeout, startup | **23 passed** |
| Unit frontend: retry, concurrent start, refresh, tách owner/topic | **5 passed** |
| Tổng test tự động của lượt kiểm tra | **73 passed** |
| Playwright với API/AI/PostgreSQL thật, Portal và Shell, mobile | **PASS** |
| `npm run typecheck` toàn workspace | **PASS** |
| `npm run build` toàn workspace | **PASS** |
| 23 test Core trong bản sao loại pending thay đổi model Module 2 | **23 passed** |
| Mô phỏng lại đúng 3.000 phiên, giữ ngưỡng 0.35 | **Hoàn tất** |

Con số 79/79 từ lần kiểm thử khác không được dùng thay cho kết quả lệnh thực tế
trên workspace này. Test double chỉ dùng cho unit kiểm tra điều khiển hoặc gây lỗi
mạng; bài kiểm thử xuyên suốt và CAT runtime không dùng fake scoring/mock database.

Chọn câu thực sự là argmax Fisher trên tập hợp lệ; có test câu gần theta hơn nhưng
độ phân biệt thấp phải thua câu xa hơn có Fisher lớn hơn. Từng bước của integration
test so sánh câu được chọn với giá trị Fisher cực đại tính từ toàn bộ tập ứng viên.
Không chọn bằng `abs(b-theta)` và không giới hạn tùy ý vào 10 câu đầu.

Migration 0004 không bị thay đổi trong lượt review này. Test PostgreSQL tạo dữ liệu
legacy trùng, upgrade thật, kiểm tra giữ nguyên bản ghi/điểm và các ràng buộc mới.
Kiểm tra chỉ đọc database development chính vẫn khớp hash cũ cho 3 users, 31 topics,
20 questions và 80 options. Không có thao tác chỉnh sửa dữ liệu chính để chạy test.

Các bản sửa cuối đã được chạy trong môi trường test cách ly. Môi trường development
chính chưa được tự rebuild/deploy lại trong lượt Final Review; cần rebuild khi muốn
dùng các sửa lỗi mới trên cổng chính. Không coi healthcheck của image cũ là bằng
chứng image đó đã chứa bản sửa cuối.

## Regression cũ và hạn chế còn lại

Chạy lại 79 test cũ ngoài CAT cho **4 passed, 67 failed, 8 setup errors**, giống
baseline trước Module 4; không sửa các module đó:

| Nhóm nguyên nhân | Failed | Setup errors |
|---|---:|---:|
| Payload Topic thiếu period_id/summary theo contract hiện tại | 57 | 0 |
| Kỳ vọng auth cũ của route hiện public | 1 | 0 |
| Test tiêm lỗi SQL bị validation 422 chặn trước | 1 | 0 |
| Fixture seed không khớp schema | 7 | 0 |
| Test sync dùng fixture API async dạng tuple | 1 | 0 |
| Thiếu api_context | 0 | 3 |
| Thiếu principals | 0 | 5 |

Các lỗi nền làm giảm độ bao phủ hồi quy; không tuyên bố toàn repository đã xanh.

Mô phỏng [3.000 phiên](./module4-cat-simulation.json) vẫn có kết quả seed 3PL
48/500 phiên đạt ngưỡng (**9.6%**), RMSE gộp khoảng **0.4317**. Ngân hàng có 20 câu,
`a=1..1.7`, `b=-1.2..1.5`, tất cả `c=0.25`; thiếu thông tin ở hai đầu năng lực.
Không tăng ngưỡng, không đổi dữ liệu seed để báo đạt. Ngân hàng synthetic chỉ là
đối chứng mô phỏng, không thay cho dữ liệu thật hay bằng chứng hiệu chỉnh tham số.

CAT hiện phục vụ tự kiểm tra có cấu hình, chưa có chính sách bài thi chấm điểm do
giáo viên khóa cấu hình. Khi tích hợp mô-đun tiếp theo phải đọc theta cùng posterior
SD, phạm vi, model, trạng thái hiệu chỉnh và cấu hình; không dùng một cờ
`precision_reached` để kết luận mọi kết quả đều đạt chuẩn 0.35. Đây là hợp đồng dữ
liệu và giới hạn phạm vi, không phải triển khai Module 5 trong lượt này.

Chưa hiệu chỉnh bằng dữ liệu học sinh thật; chưa kiểm thử tải lớn/worker crash.
Không tuyên bố sẵn sàng cho thi chính thức hoặc production. Trong phạm vi chức năng
CAT và dữ liệu đầu vào đã kiểm tra, không còn lỗi Critical/High đã biết chưa xử lý.

## Quy tắc chọn file

- Chọn các file nguyên vẹn trong danh sách tiếp theo, **trừ Shell App chỉ chọn hunk CAT**.
- Không chọn toàn bộ thư mục backend, frontend, scripts hay output theo wildcard.
- Không đưa `.env`, password/JWT thật, log, screenshot, bản sao kiểm thử, cache, dist
  hay node_modules vào commit.
- Các mặc định development đã tồn tại từ HEAD trong config không được thêm/sửa trong
  diff CAT; việc quản lý secrets production của toàn hệ thống nằm ngoài scope.
- Danh sách dưới là khuyến nghị cho người dùng; chưa có file nào được stage bởi agent.

## File thuộc Module 4 nên commit

Theo yêu cầu bổ sung của người dùng, chọn thêm [.gitignore](../.gitignore) để bỏ qua
output, ảnh debug gốc, HAR/auth state, secrets và backup. Đã kiểm tra 14 đường dẫn
phải ignore và 9 đường dẫn code/seed/migration/assets phải giữ; tất cả đúng.
Tổng danh sách khuyến nghị là 38 file, gồm file Shell chỉ chọn hunk CAT.

Danh sách file cụ thể được ghi ở phần dưới. Với [Shell App](../frontend/apps/shell/src/App.tsx),
chỉ chọn hunk đầu thêm `catView`, `resumeCat`, khởi tạo `activeTab` và `showHome`.
Các hunk điều hướng Teacher, role portal và tab mặc định Teacher là thay đổi khác.

- [backend/services/ai-engine/scripts/simulate_cat.py](../backend/services/ai-engine/scripts/simulate_cat.py)
- [backend/services/ai-engine/src/irt/cat_engine.py](../backend/services/ai-engine/src/irt/cat_engine.py)
- [backend/services/ai-engine/src/main.py](../backend/services/ai-engine/src/main.py)
- [backend/services/ai-engine/tests/test_irt_cat.py](../backend/services/ai-engine/tests/test_irt_cat.py)
- [backend/services/core-service/alembic/versions/0004_irt_cat.py](../backend/services/core-service/alembic/versions/0004_irt_cat.py)
- [backend/services/core-service/bootstrap.py](../backend/services/core-service/bootstrap.py)
- [backend/services/core-service/requirements-test.txt](../backend/services/core-service/requirements-test.txt)
- [backend/services/core-service/src/api/v1/cat.py](../backend/services/core-service/src/api/v1/cat.py)
- [backend/services/core-service/src/api/v1/questions.py](../backend/services/core-service/src/api/v1/questions.py)
- [backend/services/core-service/src/core/config.py](../backend/services/core-service/src/core/config.py)
- [backend/services/core-service/src/models/assessment.py](../backend/services/core-service/src/models/assessment.py)
- [backend/services/core-service/src/models/question.py](../backend/services/core-service/src/models/question.py)
- [backend/services/core-service/src/schemas/cat.py](../backend/services/core-service/src/schemas/cat.py)
- [backend/services/core-service/src/schemas/dtos.py](../backend/services/core-service/src/schemas/dtos.py)
- [backend/services/core-service/src/services/cat_ai.py](../backend/services/core-service/src/services/cat_ai.py)
- [backend/services/core-service/src/services/cat_service.py](../backend/services/core-service/src/services/cat_service.py)
- [backend/services/core-service/tests/prepare_cat_browser.py](../backend/services/core-service/tests/prepare_cat_browser.py)
- [backend/services/core-service/tests/test_cat_migration.py](../backend/services/core-service/tests/test_cat_migration.py)
- [backend/services/core-service/tests/test_cat_module4.py](../backend/services/core-service/tests/test_cat_module4.py)
- [backend/services/core-service/tests/test_cat_startup.py](../backend/services/core-service/tests/test_cat_startup.py)
- [docker-compose.cat-test.yml](../docker-compose.cat-test.yml)
- [docker-compose.cat.yml](../docker-compose.cat.yml)
- [docs/MODULE4_CAT.md](../docs/MODULE4_CAT.md)
- [docs/MODULE4_FINAL_REVIEW.md](../docs/MODULE4_FINAL_REVIEW.md)
- [docs/module4-cat-simulation.json](../docs/module4-cat-simulation.json)
- [frontend/apps/mfe-portal/src/CatExamPage.tsx](../frontend/apps/mfe-portal/src/CatExamPage.tsx)
- [frontend/apps/mfe-portal/src/CatResultPage.tsx](../frontend/apps/mfe-portal/src/CatResultPage.tsx)
- [frontend/apps/mfe-portal/src/PortalApp.tsx](../frontend/apps/mfe-portal/src/PortalApp.tsx)
- [frontend/apps/mfe-portal/src/catSession.ts](../frontend/apps/mfe-portal/src/catSession.ts)
- [frontend/apps/mfe-portal/src/css/CatExamPage.css](../frontend/apps/mfe-portal/src/css/CatExamPage.css)
- [frontend/apps/mfe-portal/src/css/CatResultPage.css](../frontend/apps/mfe-portal/src/css/CatResultPage.css)
- [frontend/apps/shell/src/App.tsx](../frontend/apps/shell/src/App.tsx) **(CAT hunk only)**
- [frontend/packages/shared-types/apiClient.ts](../frontend/packages/shared-types/apiClient.ts)
- [frontend/packages/shared-types/cat.ts](../frontend/packages/shared-types/cat.ts)
- [frontend/packages/shared-types/index.ts](../frontend/packages/shared-types/index.ts)
- [scripts/cat-session.test.mjs](../scripts/cat-session.test.mjs)
- [scripts/cat-ui.smoke.mjs](../scripts/cat-ui.smoke.mjs)

## File ngoai pham vi / khong nen commit trong Module 4

- [backend/scripts/seed_database.py](../backend/scripts/seed_database.py)
- [backend/services/core-service/src/models/knowledge.py](../backend/services/core-service/src/models/knowledge.py)
- [frontend/apps/mfe-portal/src/KnowledgeMapPage.tsx](../frontend/apps/mfe-portal/src/KnowledgeMapPage.tsx)
- [frontend/apps/mfe-portal/src/LessonDetailPage.tsx](../frontend/apps/mfe-portal/src/LessonDetailPage.tsx)
- [frontend/apps/mfe-portal/src/StudentKnowledgeCanvas.tsx](../frontend/apps/mfe-portal/src/StudentKnowledgeCanvas.tsx)
- [frontend/apps/mfe-portal/src/TimelineSlideshow.tsx](../frontend/apps/mfe-portal/src/TimelineSlideshow.tsx)
- [frontend/apps/mfe-portal/src/contentGraphApi.ts](../frontend/apps/mfe-portal/src/contentGraphApi.ts)
- [frontend/apps/mfe-portal/src/css/KnowledgeMapPage.css](../frontend/apps/mfe-portal/src/css/KnowledgeMapPage.css)
- [frontend/apps/mfe-portal/src/css/LessonDetailPage.css](../frontend/apps/mfe-portal/src/css/LessonDetailPage.css)
- [frontend/apps/mfe-portal/src/knowledgeGraph.ts](../frontend/apps/mfe-portal/src/knowledgeGraph.ts)
- [frontend/apps/mfe-portal/src/lessonTimeline.ts](../frontend/apps/mfe-portal/src/lessonTimeline.ts)
- [frontend/apps/mfe-teacher/index.html](../frontend/apps/mfe-teacher/index.html)
- [frontend/apps/mfe-teacher/package.json](../frontend/apps/mfe-teacher/package.json)
- [frontend/apps/mfe-teacher/src/TeacherApp.tsx](../frontend/apps/mfe-teacher/src/TeacherApp.tsx)
- [frontend/apps/mfe-teacher/src/TeacherClassOverviewPage.tsx](../frontend/apps/mfe-teacher/src/TeacherClassOverviewPage.tsx)
- [frontend/apps/mfe-teacher/src/TeacherEventEditorView.tsx](../frontend/apps/mfe-teacher/src/TeacherEventEditorView.tsx)
- [frontend/apps/mfe-teacher/src/TeacherKnowledgeGraphPage.tsx](../frontend/apps/mfe-teacher/src/TeacherKnowledgeGraphPage.tsx)
- [frontend/apps/mfe-teacher/src/TeacherNavBar.tsx](../frontend/apps/mfe-teacher/src/TeacherNavBar.tsx)
- [frontend/apps/mfe-teacher/src/components/EventGraphCanvas.tsx](../frontend/apps/mfe-teacher/src/components/EventGraphCanvas.tsx)
- [frontend/apps/mfe-teacher/src/components/TeacherPageFrame.tsx](../frontend/apps/mfe-teacher/src/components/TeacherPageFrame.tsx)
- [frontend/apps/mfe-teacher/src/css/TeacherWorkspace.css](../frontend/apps/mfe-teacher/src/css/TeacherWorkspace.css)
- [frontend/apps/mfe-teacher/src/main.tsx](../frontend/apps/mfe-teacher/src/main.tsx)
- [frontend/apps/mfe-teacher/vite.config.ts](../frontend/apps/mfe-teacher/vite.config.ts)
- [frontend/apps/shell/src/services/apiClient.ts](../frontend/apps/shell/src/services/apiClient.ts)
- [scripts/portal-content.test.mjs](../scripts/portal-content.test.mjs)
- [scripts/portal-ui.smoke.mjs](../scripts/portal-ui.smoke.mjs)
- [teacher-before.png](../teacher-before.png)
- [output/](../output/) (logs, screenshots, JUnit, baseline and isolated review copies)
- .env, node_modules, dist and caches (not part of this manifest)

No index or branch mutation was performed. Select only the CAT hunk in the mixed Shell file.
