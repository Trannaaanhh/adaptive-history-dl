# Cải tạo UX sáu workspace — bản review và kết quả triển khai local

Ngày: **13/11/2026**. Mốc source đọc: **6d99589 — FIX bug, hoàn thiện toàn hệ thống chức năng V1**.

**Trạng thái ngày 13/11/2026:** bạn đã duyệt bố cục và cho phép tiếp tục đợt 2–4. Đã triển khai khung điều hướng và các màn hình nhiệm vụ trên frontend; đã kiểm tra build, hồi quy tự động và trình duyệt với API giả lập. Chưa nghiệm thu trên database TEST, thiết bị thật hoặc sáu người dùng mới. Xem mục 9–14 để phân biệt phạm vi đã làm và phần còn lại.

Mở [prototype tương tác](index.html). Chọn workspace và trạng thái trên thanh đen; thử menu ngang, menu Thêm và hai luồng học sinh/giáo viên. Thu cửa sổ để xem mobile. Mẫu dùng ảnh nền sẵn có bằng đường dẫn tương đối nên giữ nguyên vị trí hai file trong repository. Không gọi API, không đọc nội dung tệp, không đăng nhập, không ghi dữ liệu và không gửi email.

## 1. Phạm vi, lựa chọn và cổng review

- Giữ menu ngang, nền giấy, nhận diện đỏ–vàng, họa tiết lịch sử; banner chỉ thu gọn trong workspace.
- Sáu workspace; ưu tiên học sinh/giáo viên sau khi review cấu trúc chung, tiếp đến bốn workspace còn lại.
- Đợt 1 tạo đúng hai file: `index.html` phục vụ bấm thử và tài liệu này phục vụ bản đồ đối chiếu/kiểm thử. Không sửa source runtime, env, dependency, schema, dữ liệu hoặc quyền.
- Cổng review đã được thực hiện: người dùng trả lời **“Duyệt bố cục, tiếp tục đợt 2–4”**. Các ghi nhận ở mục 2–8 là hồ sơ của đợt 1; kết quả triển khai sau duyệt ở mục 9–14.
- Chỉ số với sáu người dùng mới chưa thể đo bằng đọc code hoặc browser automation. Không tự gán PASS hoặc số đo giả.
- Trạng thái/tên/lớp/quyền trong prototype là tình huống minh họa, không phải snapshot của database.
- Các thay đổi local đã có trước đợt này được giữ nguyên: hai tài liệu phân quyền/thông báo, script notification-store.test và hai báo cáo chưa track.

## 2. Những điểm đã đối chiếu từ source

| Mã | Quan sát có căn cứ | Tác động và hướng xử lý ở đợt sau |
|---|---|---|
| UX-01 | `roleMenus` có 8 mục học sinh và 9 mục giáo viên; HistoryNavigation còn chèn Trang chủ và có thể thêm mục theo quyền | Gom còn tối đa 6 mục; Trang chủ về vùng tài khoản, chức năng phụ vào Thêm |
| UX-02 | Nhãn, alias, tab và feature nằm ở HistoryChrome, routing, TeacherApp/PortalApp/AdminApp | Cần một cấu hình điều hướng chung ở frontend; không thay backend policy bằng cấu hình menu |
| UX-03 | StudentTodayPage ưu tiên học tiếp; khi thiếu nguồn nút “Khám phá học liệu” mở explore | Ưu tiên bài được giao; thiếu học liệu giải thích rõ và chỉ dẫn về thư viện đúng ngữ cảnh |
| UX-04 | StudentTodayPage và StudentClassHub có thông điệp lịch/phòng cố định | Chưa có căn cứ dữ liệu thì ghi “Chưa có dữ liệu lịch/phòng từ hệ thống”, không giả là đã kiểm tra không có tiết/phòng |
| UX-05 | RoleContextSwitcher ghép tên tất cả lớp vào vai trò; có nút “Kiểm tra nhiệm vụ” thực tế là tải lại quyền | Tách vai trò/lớp, đổi nhãn thành hành động đúng ý nghĩa |
| UX-06 | ParentWorkspace đã có lựa chọn con và studentId trong URL; report/notices/teachers chỉ tải theo tab | Tái sử dụng, không tạo bộ chọn con hoặc tải mọi báo cáo lần hai |
| UX-07 | StaffWorkspaces gộp hàng đợi và benchmark của tổ trưởng trong một trang dashboard | Tạo chế độ xem con trên cùng trang; không bịa route API lịch sử/benchmark mới |
| UX-08 | DocumentStudioPage đã có soạn/duyệt/save/nguồn xuất bản; SchoolAssignmentsPage đã có người nhận/câu hỏi/xem trước | Nối ngữ cảnh và bước tiếp theo, không viết lại upload/soạn/giao bài |
| UX-09 | Có menu filter theo feature nhưng mapping không bao phủ hết tab; route teacher có kiểm tra riêng | Cần đối chiếu từng tab với role+feature+scope/API trước khi đưa vào config chung; không suy ra bật menu = có quyền API |
| UX-10 | Có navigationGuard, useData hủy request và scope theo tài khoản/workspace | Tiếp tục dùng khi đổi menu, tránh mất bản nháp và kết quả phiên cũ |

Đây là audit tĩnh, không phải bug production đã tái hiện. Không mở database, gọi provider hoặc tạo tài khoản test trong đợt này.

## 3. Bản đồ chức năng → nhóm mới → trang → quyền → bước tiếp theo

Mã trang là `tab` hiện có, ví dụ `?view=workspace&tab=materials`; các đường `/teacher/...`, `/student/...` và alias trong routing phải được giữ khi triển khai. Quyền ở bảng là điều kiện cần; ownership, workspace thực tế, phân công, năm học và trạng thái đối tượng vẫn do API quyết định. Chức năng cấp ngoài vai trò gốc phải kiểm tra DELEGATED_FEATURES/valid_scopes, không tự mở chỉ vì checkbox được bật.

### Học sinh

| Nhóm mới / tên hiển thị | Tab giữ lại | Feature/phạm vi | Hành động tiếp theo |
|---|---|---|---|
| Việc cần làm (cũ: Hôm nay) | dashboard | STUDENT đã đăng nhập | Bài được giao trước; chưa vào lớp thì xin vào lớp |
| Bài được giao (cũ: Bài của lớp/Bài tập) | assignments | assignments, ownership target | Bắt đầu/làm tiếp/xem kết quả theo trạng thái thật |
| Tự học | library, lessons | student + tài liệu được phép | Đọc nguồn, tiếp tục hoạt động học |
| Ôn tập | review, review-3min | student | Thẻ nhớ, câu cần ôn lại; không trộn điểm đọc/mastery |
| Ôn tập → Kiểm tra để gợi ý ôn tập | cat, cat-result | cat, phiên thuộc học sinh | Nộp → chờ cập nhật mastery → gợi ý/thử lại |
| Kết quả học tập (cũ: Tiến độ) | map | student, dữ liệu cá nhân | Xem điểm, tiến độ và gợi ý tách riêng |
| Thêm → Lớp của em | my-classes, class-join | membership/request của người đăng nhập | Xin vào lớp → chờ giáo viên; lịch/phòng trong lớp không bị mất |
| Thêm → Sổ tay | notebook | student, ownership | Ghi chú/flashcards/highlights hiện có |
| Thêm → Trợ lý học tập | chat | assistant | Thực hiện yêu cầu trong phạm vi được cấp |
| Thêm → Khám phá lịch sử | explore → scanner, campaign, battle | scanner hoặc quyền endpoint tương ứng | Quét, chọn timeline, vào phòng thi đấu |

Giữ alias `result`, `progress`, `tasks`, `homework`, `cat-progress`, `scan`, `tutor`, `companion`, `notes` và các tham số topicId, document, session/assignment theo luồng thực tế. Không đổi alias `progress` sang map một cách tự động vì hiện alias đó liên quan bài tập.

### Giáo viên bộ môn

| Nhóm mới / tên hiển thị | Tab giữ lại | Feature/phạm vi | Hành động tiếp theo |
|---|---|---|---|
| Việc cần làm (cũ: Hôm nay) | today/dashboard/home/hom-nay | SUBJECT_TEACHER; mỗi vùng theo quyền thực tế | Mở tiết/bản soạn/bài chờ chấm đúng đối tượng |
| Lớp phụ trách (cũ: Lớp học) | classes/classrooms | lớp được phân công; đối chiếu guard reports hiện có | Roster, join request, giao bài |
| Chuẩn bị bài → Giáo án và slide | lesson-plans, slide-studio | lesson_plans/slides, owner + lớp | Soạn → đề xuất → áp dụng → trình chiếu/export/version |
| Chuẩn bị bài → Tài liệu và câu hỏi | materials, bank | documents/questions | Chọn nguồn → soạn → rà soát → theo dõi duyệt → giao |
| Chuẩn bị bài → Timeline lịch sử | campaign-editor | documents ở router teacher; API gốc TEACHER/ADMIN | Phân loại nguồn/mốc → gửi admin duyệt |
| Giao và chấm bài (cũ: Bài tập) | assignments | assignments + owned_class | Chọn người nhận/câu → xem lại → giao → xem/chấm bài |
| Kết quả lớp (cũ: Báo cáo năng lực) | results | reports + lớp phụ trách | Học sinh cần hỗ trợ trước, heatmap là chế độ bổ sung |
| Thêm → Đề dùng chung | shared-drafts | shared_drafts | Gửi tổ trưởng → nhận kết luận → lưu nếu đủ điều kiện |
| Thêm → Cây kiến thức | dag | curriculum; CRUD đúng quyền | Quản lý thời kỳ/chủ đề/quan hệ, khác timeline |
| Thêm → Phòng học tương tác/Lịch dạy | live-rooms, timetable | live_classes/timetable + owner/scope | Mở tiết đã chuẩn bị, quản lý hoạt động/lịch |
| Thêm → Trợ lý công việc | assistant-chat, voice-assistant | assistant | Đề xuất/tác vụ đúng quyền, xác nhận khi nghiệp vụ yêu cầu |
| Học sinh và gia đình, chỉ khi được cấp | parent-link-reviews | parent_link_review + phạm vi riêng | Xác minh liên kết, không tự cấp toàn bộ nghiệp vụ chủ nhiệm |

Giữ aliases teacher hiện có trong routing, URL truyền trực tiếp và context bản nháp/câu hỏi/bài. Không đổi loại giáo viên bằng thao tác chọn menu.

### Giáo viên chủ nhiệm

| Nhóm mới | Tab/chế độ | Feature/phạm vi | Bước tiếp theo |
|---|---|---|---|
| Việc chủ nhiệm | dashboard | homeroom + phân công | Lớp → yêu cầu gia đình → việc thông báo |
| Học sinh và phụ huynh | homeroom-students | homeroom + lớp chủ nhiệm | Roster, báo cáo từng học sinh, tạo mã liên kết |
| Học sinh và phụ huynh → Chờ xác minh | parent-link-reviews | parent_link_review + scope | Đối chiếu → duyệt/từ chối; tự liên kết xử lý theo rule API hiện có |
| Học sinh và phụ huynh → Đã liên kết | roster parent_links / bộ lọc review | homeroom/review tùy thao tác | Đọc trạng thái; thu hồi tại màn có quyền review |
| Thông báo | homeroom-notices | notices + lớp chủ nhiệm | Chọn người nhận → soạn → preview → gửi → trạng thái email |
| Theo dõi lớp | results nếu được cấp | reports + scope hợp lệ | Nếu thiếu quyền, không hiển thị menu này như đã dùng được |

### Tổ trưởng chuyên môn

| Nhóm mới | Tab/chế độ | Feature/phạm vi | Bước tiếp theo |
|---|---|---|---|
| Việc cần duyệt | dashboard, lọc PENDING | peer_review + phân công | Đọc đề/nguồn/ma trận → quyết định |
| Đề dùng chung | dashboard, chế độ lịch sử dự kiến | peer_review + phạm vi | Xem kết luận hoặc phiên bản trả lại |
| Báo cáo tổ | dashboard, vùng benchmark hiện có | peer_review + lớp được phân công | Đối chiếu dữ liệu đã đánh giá, không xếp hạng từ dữ liệu thiếu |
| Lịch dạy | timetable | timetable + scope | Đọc/thẩm định theo quyền thực tế |

`dashboard#history` và `dashboard#benchmark` trong prototype chỉ là định danh minh họa nội bộ, không cam kết URL đã hoạt động. Khi triển khai dùng state/query chế độ trên dashboard hiện tại; đọc/ghi và Back/Forward cùng được kiểm thử, không thêm API mới.

### Quản trị viên

| Nhóm mới | Tab giữ lại | Feature/phạm vi | Bước tiếp theo |
|---|---|---|---|
| Việc cần xử lý | dashboard | ADMIN | Thiết lập còn thiếu/hàng đợi, số liệu chưa tải không hiển thị 0 |
| Trường và lớp | classrooms | classrooms + ADMIN | Lớp/năm học/danh sách; không thêm thực thể trường mới |
| Nhân sự và quyền → Tài khoản | users, teacher-requests | users + native admin | Xác minh tài khoản/quyền giáo viên |
| Nhân sự và quyền → Phân công | staff-duties | classrooms | Bộ môn/chủ nhiệm/tổ trưởng đúng năm học |
| Nhân sự và quyền → Chức năng | role-permissions | guard admin gốc riêng | Xem lại thay đổi → lưu; không coi bật ô là đủ API |
| Duyệt học liệu | content-review | publication | Nguồn/câu hỏi/campaign/ảnh theo điều kiện riêng; bulk review giữ nguyên |
| Thêm → Vận hành | operations → audit, monitor/system, guardrails | operations + ADMIN | Nhật ký, dịch vụ, quy tắc tham chiếu |
| Thêm → Lịch dạy, khi được cấp | timetable | timetable + ADMIN | Tái sử dụng TimetablePage scope ADMIN |

Giữ aliases rbac, tai-khoan, an-toan, safety, logs, nhat-ky, giam-sat, health hiện có.

### Phụ huynh

| Nhóm mới | Tab giữ lại | Feature/phạm vi | Bước tiếp theo |
|---|---|---|---|
| Thông tin của con | dashboard, parent-links | family + liên kết | Chưa có → nhập mã; PENDING → chờ; APPROVED → xem; REVOKED → hướng dẫn liên hệ |
| Bài tập và kiểm tra | parent-assignments, parent-tests | family + child_link đã xác minh | Đọc bài/điểm đã có, không nộp bài thay học sinh |
| Kết quả học tập | parent-progress | family + child_link | Phân biệt điểm bài, tiến độ đọc, mastery; null không phải 0 |
| Thông báo | parent-notices | family + child_link và target notice | Đọc thông báo đúng con đang chọn |
| Thêm → Giáo viên của con | parent-teachers | family + child_link | Xem liên hệ được phép; không tự bổ sung số điện thoại |

Giữ bộ chọn con và `studentId` hiện có, tải lại đúng dữ liệu khi đổi con; không tạo bộ chọn lớp toàn trường cho phụ huynh.

### Dùng chung và phần lồng trong trang

- Trang chủ công khai: đưa vào vùng tài khoản; Hồ sơ/đăng xuất/chuông giữ luồng hiện có. `notifications` và deep-link mở đối tượng đúng workspace không bị đưa thành một màn “Thêm” rỗng.
- Những phần lồng như document viewer, ghi chú, tự luận, flashcard, xếp mốc, nộp/chấm hoạt động, Canva, version/restore/export, live-room participants, timetable dialogs, import/export roster, duyệt hàng loạt tiếp tục dùng trang cha hiện có.
- Tất cả alias còn lại được đọc từ routing khi triển khai, không tái tạo danh sách riêng bằng cách đoán tên.
- Permission không phải chỉ feature: trạng thái readiness/cấu hình/provider, ownership và scope phải được kiểm tra trước khi thể hiện CTA có thể thực hiện.

## 4. Hai luồng tương tác trong prototype

### Học sinh

Việc cần làm → Làm bài được giao → Đọc hướng dẫn → Chọn câu trả lời minh họa → Xác nhận nộp minh họa → Kết quả/đường về.

Không có chấm điểm thật. Bài tập chưa chấm, kết quả CAT và việc AI cập nhật được giải thích tách biệt. Không dùng prototype như bằng chứng API nộp bài đã chạy.

### Giáo viên

Việc cần làm → Chuẩn bị tài liệu/câu hỏi → Chọn nguồn → Soạn → Rà soát → Theo dõi duyệt → Giao bài.

Tại trạng thái chờ duyệt nút tiếp tục bị khóa và giải thích ai xử lý. Nút “Giả lập đã đủ điều kiện” chỉ thuộc prototype để review bước cuối; tuyệt đối không đưa vào ứng dụng runtime. Không phải mọi loại đề đều bắt buộc cùng một chuỗi duyệt: API và nghiệp vụ hiện có vẫn là nguồn quyết định.

## 5. Giao việc các đợt sau khi review

1. **Khung chung:** cấu hình frontend duy nhất cho role/group/label/tab/feature/active aliases. Thêm menu dưới nhóm, max 6 mục, mobile menu, compact banner chỉ workflow. Feature false/unknown không tạo CTA giả; giữ direct URL guard. Bảo toàn query params và unsaved-change guard.
2. **Học sinh:** bài được giao ưu tiên; điều kiện “tiếp tục” chỉ có IN_PROGRESS; sửa link thư viện trống; hiển thị data/error/loading/null đúng. Lịch/phòng thiếu API thì ghi thiếu dữ liệu, không khẳng định không có lịch.
3. **Giáo viên:** gom chuẩn bị bài, trạng thái nguồn/câu/bài riêng, next action và actor; nối selected class/question/draft/assignment hiện có. Kiểm tra thêm mốc sau create assignment mở đúng id thay vì chỉ refresh danh sách. Không mở rộng provider/endpoint ngầm.
4. **Bốn workspace:** hàng đợi/historical filter, gia đình chờ/đã liên kết, con đang chọn, view phân quyền/phân công, đúng phạm vi. Báo cáo tổ vẫn dùng benchmark hiện có.
5. **Kiểm chứng:** route/permission/nav state, form happy/negative, stale request, role/account switching, responsive, E2E trên DB TEST. Chỉ sau đó mới chạy usability có người tham gia.

Không sửa API/schema ở đợt 1. Nếu đợt sau phát hiện thiếu thông tin để xác định một trạng thái (ví dụ bản nháp đã có/nhận thông báo mới), ghi rõ dữ liệu thiếu và đề xuất interface cụ thể trước; không tạo dữ liệu giả hoặc thêm query hàng loạt.

## 6. Baseline và cách đo trung thực

### Baseline tĩnh đã có

- Menu học sinh 8 mục, giáo viên 9 mục, chưa tính Trang chủ hoặc mục chèn theo quyền.
- Dữ liệu tham chiếu: source commit 6d99589; đọc luồng login → dashboard và switch-role → dashboard.
- Đã xác định các đường mở/alias trên code, không tính đó là số lần bấm thực tế của người dùng.

### Chưa đo — cần người thử

Dùng 6 người: 2 học sinh, 2 giáo viên, 1 quản lý, 1 phụ huynh. Với mỗi nhiệm vụ ghi workspace, thời điểm trang đã tải, hành động đầu, thời gian chọn, số lần bấm/quay lại, trợ giúp, kết quả và nhận xét. Người thử chỉ dùng tài khoản TEST, không gửi thông báo/email người thật.

Nhiệm vụ: học sinh tìm/nộp bài và vào thư viện; giáo viên chuẩn bị nguồn/giao bài và tìm bài cần chấm; quản lý tìm xét duyệt và phân công; phụ huynh liên kết/xem thông báo. Chủ nhiệm/tổ trưởng được kiểm thử chức năng riêng và có thể dùng người có nhiệm vụ tương ứng cho phần usability.

| Chỉ số | Baseline hiện tại | Mục tiêu sau cải tạo |
|---|---|---|
| Đúng hành động đầu trong 30 giây | Chưa đo | >=80% lượt thử |
| Hoàn thành không cần trợ giúp | Chưa đo | >=80% nhiệm vụ hợp lệ |
| Số lần bấm nhầm/quay lại | Chưa đo | Ghi số thật và so sánh từng nhiệm vụ |
| Thời gian chờ người khác duyệt | Không dùng như thời gian thao tác | Người dùng hiểu ai xử lý tiếp |

Không thay người thử bằng agent và không gọi viewport browser là điện thoại thật.

## 7. Bằng chứng kỹ thuật đợt 1

Đã chạy headless Chromium trên prototype tĩnh: **96 kiểm tra PASS**. Gồm 6 workspace × 3 viewport (1440/768/390) × 5 tình huống (ready với menu/Escape, empty, loading, error, denied) = 90; cộng 6 lượt thử hai luồng học sinh/giáo viên trên ba viewport. Kiểm tra số mục menu không vượt 6, không tràn ngang trang, active menu, đóng menu mobile, chặn tiếp tục khi chờ duyệt và không có lỗi JavaScript.

- **24 ảnh** và `results.json`: `C:/Users/HOME/Downloads/UX_WORKSPACES_REVIEW_20261113/`.
- Script QA tạm ngoài repo: `C:/Users/HOME/AppData/Local/Temp/ux-workspaces-review.mjs`.
- Đã xem ảnh học sinh desktop và giáo viên mobile; điều chỉnh vùng chọn workspace trên mobile để đọc đủ nhãn, sau đó chạy lại 96 kiểm tra đạt.
- Không có request API/DB/provider. Các ảnh là screenshot prototype với nội dung minh họa, không phải ứng dụng thật hay thiết bị thật.
- Ở đợt 1 không chạy build/runtime test vì chỉ tạo HTML/Markdown, không sửa source runtime. Không lấy kết quả kiểm thử các đợt trước làm bằng chứng hoàn tất UX lần này.
- Tại mốc đợt 1 chưa kiểm tra E2E sáu workspace hoặc nghiệm thu đợt 2–4. Kết quả sau triển khai được bổ sung tại mục 10–11; baseline usability với người thật vẫn chưa đo.
- `git diff --check` không báo lỗi; thay đổi đợt này chỉ là hai file trong thư mục review. Không thay env/dependency/schema/quyền, không kết nối database chính, không commit/push/deploy.

## 8. Nội dung review đợt 1 — đã được duyệt

- Tên và cách gom menu ngang, vị trí Thêm, vùng tài khoản và lớp/con.
- Học sinh ưu tiên bài được giao; giáo viên ưu tiên công việc theo lớp.
- Hai luồng minh họa có giải thích đủ điều kiện và người xử lý tiếp chưa.
- Có thể bắt đầu đợt 2 với bố cục này hay cần chỉnh điểm cụ thể nào.

Bố cục đã được duyệt; tiếp tục triển khai local theo phạm vi bên dưới. Không commit/push/deploy.


## 9. Kết quả triển khai sau duyệt — đợt 2–3

### Khung dùng chung

- `workspaceNavigation.ts` là cấu hình chung cho nhãn, nhóm, tab, mô tả, feature và active alias. Mỗi workspace tối đa sáu nhóm; các trang phụ ở Thêm hoặc menu con. Không còn bảng nhãn điều hướng độc lập trong PortalNavBar/TeacherNavBar; hai wrapper giữ interface cũ và gọi cùng HistoryNavigation.
- Giữ nền giấy, tài nguyên và họa tiết có sẵn. Banner workspace thu gọn; trang chủ công khai giữ riêng. Điện thoại dùng Menu; More có mô tả, Escape đóng. Khung CAT cũ dùng cùng điều hướng và vùng tài khoản.
- Vùng tài khoản có chuông và menu Trang chủ / Hồ sơ và bảo mật / Đăng xuất. Bộ chọn vai trò chỉ xuất hiện khi có nhiều workspace; không ghép danh sách lớp vào nhãn vai trò. Nút Cập nhật quyền nằm trong Tùy chọn vai trò.
- Giữ badge hiện có, tính theo workspace và ý nghĩa task/unread cũ. Không sửa thuật toán polling, backend thông báo hoặc quyền API.
- Feature chưa tải/không được cấp không hiện như nút tác vụ có thể thực hiện. Giữ hai trang cấp quyền ngoài vai trò gốc mà RemoteView đã hỗ trợ (`parent-link-reviews`, `results`) trong tất cả workspace có capability tương ứng; không vô tình làm mất quyền được cấp.
- Thêm tiêu đề, mô tả mục đích, breadcrumb, đường về việc cần làm và Trợ giúp sử dụng theo các trang hiện có. Thêm Bắt đầu sử dụng với trạng thái thật hoặc Chưa kiểm tra khi chưa đủ dữ liệu.
- Chỉ lưu lựa chọn đóng/mở hướng dẫn theo tài khoản/workspace; không lưu local trạng thái hoàn thành nghiệp vụ. Bộ chọn lớp ưu tiên classroomId hợp lệ, rồi lựa chọn trong workspace, rồi fallback cũ nếu còn thuộc phạm vi.
- Đổi workspace xóa ngữ cảnh đối tượng cũ (lớp, con, bài, tài liệu, chủ đề, CAT); giữ guard thay đổi chưa lưu. Khi đổi lớp, không mang assignmentId của lớp khác. Các thao tác history giữ history.state hiện có.

### Các màn hình nhiệm vụ

| Workspace | Thay đổi đã triển khai | Dữ liệu và giới hạn |
|---|---|---|
| Học sinh | Ưu tiên bài cần làm; trạng thái Bắt đầu/Làm tiếp/Xem kết quả, hạn nộp; mở đúng assignmentId/classroomId; tự học và ôn tập phân biệt | Dùng API bài giao, tài liệu, flashcard hiện có; lỗi tải không hiện thành 0 hoặc hết nhiệm vụ |
| Giáo viên bộ môn | Cần làm trước là tiết sắp dạy hoặc chuẩn bị nội dung; bản soạn đang làm; chi tiết lớp/lịch/bài giao thu gọn; liên kết theo quyền | Danh sách bản nháp chỉ là các bản trong trang vừa tải, không tuyên bố tổng toàn bộ; chưa có số tổng hợp bài chờ chấm mới |
| Giáo viên chủ nhiệm | Việc lớp, liên kết chờ xác minh, gia đình đã liên kết và thông báo có lối mở riêng; bảng roster/PIN/quy trình xác minh giữ nguyên | Chỉ tải hàng đợi phụ huynh khi có quyền riêng; chưa thử gửi email thật |
| Tổ trưởng chuyên môn | Tách việc chờ duyệt, lịch sử kết luận và báo cáo tổ; giải thích người xử lý tiếp | Dùng queue/benchmark hiện có; báo cáo chỉ tải khi mở trang đó |
| Quản trị viên | Ưu tiên chuẩn bị lớp hoặc hàng đợi học liệu; yêu cầu giáo viên; lối riêng cho phân công/tài khoản/quyền | Không đổi chính sách cấp quyền, form quyết định hoặc điều kiện duyệt nguồn |
| Phụ huynh | Chọn con; phân biệt chưa liên kết, chờ xác minh, được duyệt và thu hồi; thông báo của con đang xem | Liên kết chưa được duyệt không tải API dữ liệu con; không tạo thêm bộ chọn lớp |

### Hai luồng học sinh–giáo viên

1. Giáo viên: Chuẩn bị bài → Tài liệu và câu hỏi → Chọn nguồn → Soạn → Rà soát → Theo dõi xét duyệt → Kiểm tra câu hỏi để giao bài. Trạng thái nguồn, câu hỏi đã lưu và khả năng giao bài được giải thích riêng; nguồn chưa xuất bản không được vượt điều kiện. Sau giao giữ đúng bài/lớp vừa tạo trong URL.
2. Học sinh: Việc cần làm → Mở bài được giao → Làm bài → Xem lại → Xác nhận nộp → Kết quả. Giữ cơ chế chấm, autosave và trạng thái backend cũ. Bài chưa bắt đầu không mang nhãn Tiếp tục học.
3. Kết quả lớp: học sinh cần hỗ trợ xuất hiện trước; heatmap là chế độ bổ sung có giải thích. Tiến độ đọc, điểm bài tập và mastery không được gộp thành một điểm.
4. CAT đổi nhãn thành Kiểm tra để gợi ý ôn tập, có giải thích thuật ngữ CAT; không đổi checkpoint, IRT, chấm điểm hoặc cập nhật Celery.

### Interface và tương thích

- Không thêm endpoint, migration hoặc mã quyền/backend role. Hai tab frontend `department-history` và `department-report` là chế độ xem của StaffWorkspaces, dùng endpoint sẵn có.
- Giữ bộ chuẩn hóa URL/alias đang có. Alias `progress` của học sinh vẫn thuộc bài được giao; không đổi ngầm sang bản đồ.
- Không xóa trang vì đã chuyển vào Thêm. Route guard và quyền API vẫn là kiểm soát thực tế; cấu hình menu không cấp quyền.
- Không thêm thư viện, không thay env, không nhập/duyệt dữ liệu chính, không huấn luyện AI hoặc mở rộng nội dung.

## 10. Bằng chứng kiểm tra runtime — đợt 4 phần kỹ thuật

**Môi trường:** source nền `6d99589` cộng các thay đổi local chưa commit trong đợt này; production build chạy bằng server loopback, Chromium headless. Shell và remote MFE là mã build thực. API/provider được thay bằng fixture trên trình duyệt, không ghi PostgreSQL/Supabase và không gọi email/AI thật. Viewport 1440/768/390 là mô phỏng, không phải thiết bị thật.

| Kiểm tra | Kết quả | Phạm vi bằng chứng |
|---|---|---|
| `npm run build` | PASS | Toàn frontend workspace: Shell, Portal, Teacher, Admin và shared packages |
| `node --test scripts/frontend-loading.test.mjs scripts/notification-store.test.mjs` | 33/33 PASS | Lazy route/federation assets, feature guard, sáu menu, alias, ngữ cảnh lớp, request cũ và notification store |
| Backend hồi quy liên quan | 59/59 PASS | Bốn module test hiện có: campaign curriculum, family workspace, parent-link review và slide template/source; có mock/SQLite/kiểm tra SQL, không phải Postgres E2E |
| Trình duyệt local production build | 33/33 PASS | Dashboard sáu workspace, mobile menu, trợ giúp, đóng/mở hướng dẫn theo tài khoản/workspace, bàn phím Enter/Escape vùng tài khoản; hai luồng học sinh/giáo viên; chuyển workspace; CAT dùng khung cũ; trạng thái lỗi/thiếu dữ liệu/chờ/thu hồi |
| `git diff --check` | PASS tại bàn giao | Không có lỗi whitespace do patch |

Bộ kiểm tra trình duyệt gồm:

- 18 kịch bản dashboard: 6 workspace × 3 viewport; kiểm tra menu không quá sáu nhóm, không tràn ngang trang, mở trợ giúp, reload lưu trạng thái hướng dẫn; tổ trưởng mở lịch sử, reload và Back.
- 3 kịch bản giáo viên: nguồn chờ duyệt bị chặn → mô phỏng nguồn đã xuất bản → chọn câu đã duyệt → xem lại → giao đúng lớp/bài, mỗi viewport một lượt.
- 3 kịch bản học sinh: mở đúng bài → chọn đáp án → xem lại → nộp → hiển thị kết quả, mỗi viewport một lượt. Điểm fixture không phải điểm từ mô hình hay database.
- 3 kịch bản menu/trợ giúp trên trang CAT cũ; chỉ kiểm tra khung điều hướng và lỗi cấu hình, chưa chạy phiên CAT với dữ liệu thật.
- 1 kịch bản nhiều workspace: bộ môn → chủ nhiệm → phụ huynh → bộ môn; ngữ cảnh cũ bị xóa, lựa chọn hướng dẫn tách biệt.
- 5 kịch bản negative: API học sinh lỗi, chưa có lớp, thiếu quyền bài tập, phụ huynh chờ duyệt và liên kết đã thu hồi. Trường hợp thu hồi kiểm tra không gọi API dữ liệu con.

Ảnh và kết quả:

- [Trang xem 21 ảnh runtime](<C:/Users/HOME/Downloads/UX_RUNTIME_REVIEW_20261113/index.html>), gồm 18 dashboard và 3 ảnh giao bài. Mỗi ảnh dùng tài khoản/nội dung TEST, không phải dữ liệu thật.
- [Kết quả từng kịch bản](<C:/Users/HOME/Downloads/UX_RUNTIME_REVIEW_20261113/results.json>).
- [Ảnh giáo viên desktop](<C:/Users/HOME/Downloads/UX_RUNTIME_REVIEW_20261113/SUBJECT_TEACHER-1440.png>) và [mobile](<C:/Users/HOME/Downloads/UX_RUNTIME_REVIEW_20261113/SUBJECT_TEACHER-390.png>).
- [Ảnh học sinh desktop](<C:/Users/HOME/Downloads/UX_RUNTIME_REVIEW_20261113/STUDENT-1440.png>), [chủ nhiệm](<C:/Users/HOME/Downloads/UX_RUNTIME_REVIEW_20261113/HOMEROOM_TEACHER-1440.png>) và [phụ huynh](<C:/Users/HOME/Downloads/UX_RUNTIME_REVIEW_20261113/PARENT-1440.png>).
- Script và log local ở thư mục Temp; bản sao script kiểm tra nằm cùng ảnh để tái chạy. Không nhầm 96 kiểm tra prototype ở mục 7 với kịch bản runtime này.

Các lỗi phát hiện và đã sửa trong lượt kiểm tra: dashboard chủ nhiệm/tổ trưởng bị normalize sang today bộ môn; menu Thêm bị toolbar chặn click; trạng thái hướng dẫn chưa kịp lưu trước reload; CSS remote nạp sau làm nhãn active khó đọc; menu tài khoản mobile chiếm nhiều hàng; lối mở được cấp chéo bị mất khi gom menu.

## 11. Những phần chưa có bằng chứng nghiệm thu

| Hạng mục | Trạng thái | Điều kiện để kiểm tra tiếp |
|---|---|---|
| E2E trên PostgreSQL TEST riêng, xuyên actor cùng bản ghi | BLOCKED môi trường | Docker Engine chưa hoạt động (`dockerDesktopLinuxEngine` không kết nối được); cần khởi động Docker và xác minh DB local riêng trước migration/fixture |
| OTP, email phụ huynh, Gemini, camera thật | Chưa kiểm chứng trong đợt UX | Provider/cấu hình/tài khoản TEST được phép; không dùng kết quả mock thay thế |
| Mất mạng thật, refresh token thật, thu hồi quyền đồng thời trên DB | Chưa kiểm chứng đầy đủ | Dịch vụ local + DB TEST; hiện có kiểm tra hook và trạng thái fixture |
| Thiết bị mobile/tablet thật | Chưa kiểm chứng | Điện thoại/tablet; ảnh hiện tại chỉ mô phỏng viewport |
| Đo với 6 người mới và ngưỡng 80% | Chưa thực hiện | 2 học sinh, 2 giáo viên, 1 quản lý, 1 phụ huynh; làm theo protocol mục 6, đo baseline/candidate riêng |
| Tốc độ production, p95 API, tải provider/DB | Chưa đo | Môi trường và kế hoạch đo riêng; build thành công không chứng minh hiệu năng production |
| Tổng số bài chờ chấm/draft toàn bộ hệ thống | API dashboard hiện chưa cung cấp tổng riêng | Dùng lối mở bài đã giao/bài nộp và trang bản soạn hiện có; không tạo số liệu từ trang tải giới hạn |

Không sửa bug backend hoặc thay database chính để làm bộ kiểm tra qua. Các luồng chờ duyệt được mô tả ai xử lý tiếp; không tự duyệt nguồn, liên kết hay giao bài thật trong lượt này.

## 12. Danh sách file thuộc đợt triển khai này

Các đường dẫn dưới đây tính từ `D:/HUNG/adaptive-history-dl/`. Không đưa thay đổi có sẵn của người dùng vào danh sách đã sửa.

| Nhóm | File | Mục đích |
|---|---|---|
| Điều hướng mới | `frontend/apps/shell/src/components/workspaceNavigation.ts` | Cấu hình sáu workspace duy nhất |
| Shell/khung chung | `frontend/apps/shell/src/App.tsx`; `frontend/apps/shell/src/components/HistoryChrome.tsx`; `HistoryChrome.css`; `RoleContextSwitcher.tsx`; `SchoolContext.tsx`; `WorkflowUI.tsx`; `SchoolWorkspace.tsx` | Nhóm menu, header/account, guide, admin tasks, trạng thái và ngữ cảnh |
| Portal | `frontend/apps/mfe-portal/src/StudentTodayPage.tsx`; `StudentAssignmentTable.tsx`; `TimedAssignments.tsx`; `StudentClassHub.tsx`; `StudentReviewPage.tsx`; `LiveLearningPage.tsx`; `CatExamPage.tsx`; `CatResultPage.tsx`; `ParentWorkspace.tsx`; `PortalNavBar.tsx` | Bài giao/tự học/ôn tập, nhãn CAT, phụ huynh, dùng menu chung |
| Teacher | `frontend/apps/mfe-teacher/src/TeacherTodayPage.tsx`; `DocumentStudioPage.tsx`; `SchoolAssignmentsPage.tsx`; `SchoolReportsPage.tsx`; `StaffWorkspaces.tsx`; `HomeroomNotices.tsx`; `TeacherApp.tsx`; `TeacherNavBar.tsx` | Trang nhiệm vụ, handoff nguồn–câu–bài, chủ nhiệm/tổ trưởng và report |
| Test local | `scripts/frontend-loading.test.mjs` | Bổ sung kiểm tra metadata/guard/ngữ cảnh và mock tương thích; file đã có local, đang nằm trong quy tắc ignore cũ, chưa force-add |
| Hồ sơ review | `docs/ux-workspaces-review/REVIEW.md`; `index.html` | Báo cáo này và prototype đợt 1 giữ riêng |

Dọn trong phạm vi sửa: bỏ bảng menu/nhãn lặp ở wrapper Portal/Teacher và HistoryChrome, bỏ import không còn dùng; không dọn bảng database, không xóa file legacy hoặc chức năng.

## 13. Chạy và khôi phục

- Build: chạy `npm run build` tại gốc repository.
- Kiểm tra frontend: chạy lệnh node test ở mục 10; script browser dùng cache Playwright/Chromium local và phục vụ build trên loopback 3342, không yêu cầu cài dependency mới vào repo.
- Trước DB E2E: khởi động Docker, kiểm tra kết nối đúng database TEST, chuẩn bị hai lớp/tài khoản và trạng thái thật; không dùng Supabase production làm test.
- Khôi phục: review diff theo đúng danh sách mục 12, lưu patch của đợt UX rồi hoàn nguyên chỉ các hunk đó nếu cần; không dùng reset/clean toàn repo vì có thay đổi có sẵn của bạn.
- Triển khai production là bước riêng, chưa chạy. Các MFE cùng dùng khung frontend này cần build đồng bộ khi được phép phát hành; cập nhật tài liệu không tự cập nhật bản đang deploy.

## 14. Kết luận bàn giao

Đã triển khai phần frontend của đợt 2–3 theo bố cục được duyệt và hoàn thành phần kiểm tra kỹ thuật có thể chạy local của đợt 4. Chưa tuyên bố toàn bộ DoD UX đạt: cần E2E DB TEST và kiểm thử người mới/thiết bị thật như mục 11. Không commit, push, deploy, sửa env, thêm dependency hoặc thay dữ liệu production.


## 15. Điều chỉnh theo phản hồi ngày 13/11/2026

Người dùng xác nhận chỉ đổi **hình thức tab đỏ vát cạnh**, giữ nguyên tên, thứ tự và nhóm menu mới. Tab đang chọn dùng lại `nav-detail.svg` có sẵn; cả nút nhóm chính và Thêm dùng cùng hình tab. Không thay dữ liệu, quyền, URL, luồng nghiệp vụ, bộ chọn vai trò hay vùng tài khoản trong bản cuối của điều chỉnh này.

File thay đổi thiết kế: `frontend/apps/shell/src/components/HistoryChrome.tsx` và `HistoryChrome.css`. Không thêm tài nguyên hoặc dependency. Bản thử khôi phục tên/thứ tự menu cũ đã được bỏ theo lời làm rõ của người dùng.

Build toàn workspace, 33 kiểm tra frontend và 36 kịch bản trình duyệt dùng API giả lập đã qua, gồm kiểm tra tab chính và tab Thêm đang chọn ở 1440/768/390. Bằng chứng giao diện bổ sung nằm tại `C:/Users/HOME/Downloads/UX_SLANTED_NAVIGATION_20261113/`; đây vẫn là production build chạy local với API giả lập, không phải nghiệm thu PostgreSQL/provider thật.


## 16. Đồng bộ banner và vùng chọn vai trò/lớp — 13/11/2026

Theo phản hồi của người dùng, bỏ CSS thu nhỏ banner riêng trong workspace; trang chủ và các workspace dùng cùng hình người lính, trống đồng, kích thước và bố cục responsive. Tinh chỉnh bố cục banner dùng chung để chữ không lấn sang họa tiết; trên mobile đưa hình người lính vào vùng nhìn thấy thay vì khuất ở mép trái. Không thay ảnh nền hoặc tải thêm tài nguyên.

Vùng vai trò/lớp/tài khoản: nhãn nằm trên ô chọn vai trò, tùy chọn cùng hàng; dropdown và ô chọn có nền giấy sáng, kích thước chạm tối thiểu 44px, focus rõ. Desktop chia vùng vai trò – tên tài khoản – thao tác; tablet/mobile tự xuống hàng. Giữ nguyên tên, nhóm và thứ tự menu, tab đỏ vát cạnh, quyền và nghiệp vụ.

File đã sửa trong hạng mục này:

- `frontend/apps/shell/src/components/HistoryChrome.css`: bỏ override banner nhỏ và chuẩn hóa bố cục vùng ngữ cảnh; bỏ các khai báo cũ bị thay thế trong phần vừa sửa.
- `frontend/apps/shell/src/pages/HomePage.css`: cân đối chữ/hình cho banner dùng chung và vị trí người lính trên mobile.
- `docs/ux-workspaces-review/REVIEW.md`: cập nhật bằng chứng này.

Kiểm tra sau bản sửa cuối: build toàn frontend PASS; 33/33 kiểm tra frontend PASS; 21/21 kịch bản trình duyệt PASS (18 lượt sáu workspace × 1440/768/390 và 3 lượt so sánh kích thước/vị trí hình banner trang chủ với workspace). Kiểm tra dropdown bằng Enter/Escape, không tràn ngang trang, menu tài khoản không vượt viewport, label/select/tùy chọn không chồng nhau. Đây là production build local với API/provider giả lập và viewport mô phỏng; không coi là kiểm thử thiết bị hoặc dữ liệu thật.

Ảnh và kết quả: `C:/Users/HOME/Downloads/UX_BANNER_CONTEXT_20261113/`, gồm 18 ảnh workspace, 3 ảnh trang chủ và `results.json`. Không commit/push/deploy, không sửa env hoặc database.
