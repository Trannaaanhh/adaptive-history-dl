# Chức năng nghiệp vụ học sinh đã triển khai ngày 06/11/2026

**Mục đích:** giúp thành viên khác hiểu học sinh đi qua những màn hình nào, thao tác ra sao và dữ liệu được xử lý ở đâu. Tài liệu dựa trên mã nguồn tại hai commit `6d1c124` và `96afc07` ngày 06/11/2026. Các chức năng có sẵn từ trước nhưng được dùng lại trong luồng mới được ghi là **tích hợp**, không tính là chức năng xây mới trong ngày.

**Quy ước ảnh:** mỗi dòng `📷 [CẦN CHỤP ...]` là chỗ người viết báo cáo tự chụp màn hình thật và chèn ảnh. Nên chụp với tài khoản học sinh, dùng một học liệu đã xuất bản; không đưa mật khẩu, token hay dữ liệu cá nhân của học sinh khác vào ảnh.

## 1. Bức tranh chung

Thanh điều hướng của học sinh hiện có năm mục chính:

| Mục | Nhiệm vụ của học sinh | Màn hình chính |
|---|---|---|
| **Hôm nay** | Tiếp tục học, xem thẻ đến hạn, bài của lớp | `StudentTodayPage` |
| **Khám phá** | Tìm học liệu, mở bản đồ tri thức hoặc timeline lịch sử | `StudentExplorePage`, `ResourceLibrary`, `LiveCampaignPage` |
| **Ôn tập** | Ôn thẻ, kiểm tra kiến thức, xem nội dung từng nhầm và tiến độ | `StudentReviewPage` |
| **Lớp của tôi** | Xem bài của lớp và yêu cầu tham gia lớp | `StudentClassHub` |
| **Sổ tay** | Xem ghi chú, tư liệu đã lưu, timeline cá nhân và thẻ ôn | `NotebookWorkspace` |

**Hồ sơ, đổi nhiệm vụ và đăng xuất** nằm trong menu tài khoản. Các màn hình chi tiết như trình đọc học liệu, CAT và bản đồ tri thức vẫn được truy cập từ năm mục trên.

**Đường đi kỹ thuật:** `HistoryChrome.tsx` hiển thị menu → `PortalApp.tsx` chọn trang theo `activeTab` → trang React gọi API qua `apiFetch`/`useData` → `core-service` trả dữ liệu theo tài khoản đang đăng nhập. API học liệu học sinh chỉ lấy nguồn đã xuất bản; tiến độ, bài làm, ghi chú và thẻ ôn gắn với học sinh hiện tại.

📷 **[CẦN CHỤP 01]** Thanh điều hướng năm mục và menu tài khoản khi đã đăng nhập học sinh.

## 2. Luồng Hôm nay: tiếp tục học từ chỗ dừng

1. Học sinh đăng nhập và mở **Hôm nay**. Trang gọi danh sách học liệu theo khối lớp, bài được giao và thẻ ghi nhớ.
2. Khối **Học tiếp từ chỗ đã dừng** ưu tiên học liệu có trạng thái `IN_PROGRESS`; nếu chưa có, hiển thị một học liệu có thể bắt đầu.
3. Bấm **Tiếp tục học**. Hệ thống mở đúng học liệu trong trình đọc, có tiến độ và trang đọc gần nhất.
4. Từ cùng trang có thể chuyển đến **Ôn thẻ**, **Vào lớp của tôi** hoặc bản đồ tiến độ.

**Dữ liệu/chức năng dùng lại:** `GET /api/v1/library/resources?sort=continue`, `GET /api/v1/student/assignments`, `GET /api/v1/student/flashcards`; tiến độ học liệu lấy từ backend. Số thẻ đến hạn được tính từ `due_at`, số bài chưa nộp lọc theo lớp đang xem.

📷 **[CẦN CHỤP 02]** Trang Hôm nay với nút **Tiếp tục học**, số thẻ đến hạn và bài của lớp.

**Giới hạn hiện tại:** ô **Tiết học sắp tới** hiển thị thông báo chưa có thời khóa biểu được công bố; chưa phải lịch học vận hành đầy đủ.

## 3. Luồng Khám phá: tìm và mở học liệu

1. Chọn **Khám phá**. Trang hiển thị thư viện học liệu đã xuất bản.
2. Lọc theo khối, bộ sách, từ khóa, giai đoạn, loại học liệu, trạng thái học hoặc mức độ nhận thức. Có sắp xếp và phân trang.
3. Chọn một thẻ học liệu rồi bấm **Vào học ngay** để mở trình đọc.
4. Nếu muốn xem tổng quan tri thức hoặc mốc lịch sử, bấm **Mở bản đồ tri thức** hoặc **Xem timeline lịch sử**.

**Dữ liệu:** `GET /api/v1/library/resources`. Backend chỉ trả học liệu `PUBLISHED` có nguồn và thông tin quyền sử dụng; trạng thái trên thẻ là **tiến độ hoạt động học**, không phải ước lượng mastery.

📷 **[CẦN CHỤP 03]** Trang Khám phá với bộ lọc, thẻ học liệu và hai nút mở bản đồ/timeline.

## 4. Luồng timeline lịch sử: xem mốc được duyệt

1. Trong **Khám phá**, chọn **Xem timeline lịch sử**.
2. Danh sách ngày/năm nằm bên trái; phần chính là các chấm nhỏ nối trên trục thời gian. Chọn năm ở danh sách, kéo/vuốt trục hoặc dùng **Trước/Tiếp** để đổi mốc.
3. Rê chuột hoặc đặt focus vào chấm để xem ảnh đại diện; nếu sự kiện chưa có ảnh, giao diện báo **Chưa có ảnh tư liệu**.
4. Bấm thẻ ảnh để mở hộp thông tin gần vị trí tương tác: ngày, tên, mô tả, liên kết nguồn ảnh (nếu có) và tài liệu nguồn. Có thể đóng bằng nút × hoặc phím Escape.

**Dữ liệu:** `GET /api/v1/learning/campaign-events`. Với học sinh, API lọc sự kiện `PUBLISHED`; mốc có thể chứa `preview_image` trong cơ sở dữ liệu. Migration `0026_campaign_preview_image.py` thêm trường ảnh xem trước tùy chọn.

📷 **[CẦN CHỤP 04]** Toàn cảnh timeline với danh sách thời gian và các chấm.

📷 **[CẦN CHỤP 05]** Ảnh đại diện khi rê chuột vào một chấm; nếu chưa có ảnh, chụp trạng thái thay thế.

📷 **[CẦN CHỤP 06]** Hộp thông tin chi tiết và các liên kết nguồn sau khi bấm thẻ ảnh.

**Giới hạn hiện tại:** timeline này là trang riêng trong Khám phá. Graph trước đây ở chặng **Diễn biến** của trình đọc đã được bỏ. Luồng này chưa có trình phát video hay bản đồ SVG đồng bộ. API tạo sự kiện hiện chưa nhận ảnh xem trước trực tiếp từ biểu mẫu giáo viên.

## 5. Luồng đọc bài: hành trình năm chặng và tài liệu gốc

1. Mở một học liệu từ **Hôm nay** hoặc **Khám phá**. Trình đọc mở mặc định ở **Hành trình học**.
2. Đi qua năm chặng: **Dẫn nhập → Bối cảnh → Diễn biến → Kết quả, ý nghĩa → Luyện tập**. Có thể chọn chặng ở cột trái hoặc dùng nút **Tiếp tục**; trên điện thoại danh sách chặng mở bằng nút.
3. Nội dung Bối cảnh, Diễn biến và Kết quả/ý nghĩa ưu tiên phần giáo viên biên tập trong `journey_sections`; nếu thiếu, trình đọc thử lấy từ các đề mục trong văn bản nguồn. Nếu vẫn không có, hiện lời nhắc xem tài liệu gốc.
4. Bấm **Tài liệu gốc** để đọc Word/PDF ở chế độ nguồn; có thể quay lại Hành trình học. Chặng và vị trí cuộn được nhớ theo tài khoản, học liệu và phiên bản trong trình duyệt; trang đọc gần nhất là tiến độ do backend lưu.
5. Trong chặng **Luyện tập**, chọn một hoạt động đã xuất bản hoặc **Kiểm tra kiến thức**. Trình đọc mở bảng công cụ bên phải, mỗi lần một bảng.

**Dữ liệu:** `GET /api/v1/library/{document_id}/workspace` trả trang đọc, phiên bản, nội dung đã biên tập, hoạt động, tiến độ và bài làm của chính học sinh. `POST /api/v1/library/{document_id}/reading` ghi nhận đọc trang nguồn theo quy tắc thời gian của backend. Mở ảnh/video hoặc chỉ chuyển chặng không tự được tính là đã hiểu bài.

📷 **[CẦN CHỤP 07]** Hành trình năm chặng trên laptop và một chặng nội dung đã biên tập.

📷 **[CẦN CHỤP 08]** Chặng **Diễn biến** sau khi bỏ graph: văn bản có lề và khoảng cách đoạn.

📷 **[CẦN CHỤP 09]** Tài liệu gốc và nút quay lại Hành trình học.

📷 **[CẦN CHỤP 10]** Nếu cần minh họa responsive, chụp danh sách chặng khi mở trên điện thoại.

## 6. Luồng hoạt động trong bài học và tự luận có dẫn chứng

1. Ở chặng **Luyện tập**, chọn hoạt động. Các loại đang được trình đọc hỗ trợ gồm **tự luận**, **thẻ ghi nhớ**, **niên biểu** và **CAT**; hoạt động tự luận có các dạng nguyên nhân–hệ quả, phân tích tư liệu, so sánh, lập luận và **Làm nhà sử học**.
2. Với tự luận, đọc đề và trích dẫn ở trang nguồn. Có thể bấm **Xem nguồn tại trang ...**, xem dàn ý gợi ý và tiêu chí chấm.
3. Nhập bài làm. Với **Làm nhà sử học**, chọn ít nhất một dẫn chứng đã duyệt và giải thích lập luận; dạng so sánh hiển thị nguồn đối chiếu và mối liên hệ đã được giáo viên biên tập.
4. Bấm **Lưu nháp** để tiếp tục sau, hoặc **Nộp bài** và xác nhận. Bài đã nộp bị khóa sửa. Nếu chọn lớp phù hợp, bài vào hàng chờ giáo viên chấm; nếu chọn **Tự luyện**, không có điểm chính thức của lớp.
5. Giáo viên có thể xem bài, trích dẫn và rubric để duyệt điểm. Nút **Chấm tham khảo theo tiêu chí** (nếu dùng) chỉ tạo đề xuất, không tự trở thành điểm chính thức.

**Dữ liệu:** `PUT /api/v1/library/{document_id}/activities/{activity_id}/attempt` ghi một attempt theo học sinh, học liệu, phiên bản và hoạt động; backend kiểm tra revision, quyền tham gia lớp, trích dẫn hợp lệ và snapshot hoạt động. Phần giáo viên dùng API hàng chờ và chấm bài hiện có.

📷 **[CẦN CHỤP 11]** Danh sách hoạt động ở chặng Luyện tập.

📷 **[CẦN CHỤP 12]** Biểu mẫu tự luận hoặc **Làm nhà sử học** trước khi nộp: đề, nguồn, dẫn chứng, rubric và nút Lưu nháp/Nộp bài.

📷 **[CẦN CHỤP 13]** Trạng thái bài đã nộp và, nếu có quyền giáo viên, màn hình hàng chờ chấm.

**Điều kiện thử:** phải có học liệu đã xuất bản và hoạt động tương ứng. Không nên hiểu việc có mục trong kế hoạch là mọi học liệu đều đã có sẵn hoạt động đó.

## 7. Luồng Ôn tập: thẻ, câu hỏi, nội dung từng nhầm

1. Mở **Ôn tập**. Bốn tab gồm **Thẻ nhớ**, **Kiểm tra kiến thức**, **Nội dung từng nhầm**, **Tiến độ và gợi ý**.
2. Trong **Thẻ nhớ**, lật thẻ đến hạn rồi chọn **Đã nhớ** hoặc **Cần ôn lại**; thời hạn tiếp theo do API ôn thẻ xử lý.
3. Trong **Kiểm tra kiến thức**, làm phần ôn nhanh hiện có hoặc bấm **Bắt đầu kiểm tra thích ứng** để mở CAT.
4. **Nội dung từng nhầm** lấy các ghi chú đánh dấu `[Ôn lại]` từ luồng ôn nhanh. **Tiến độ và gợi ý** mở bản đồ tiến độ đang có.

**Dữ liệu/chức năng tích hợp:** API thẻ ôn, ghi chú, ôn nhanh, CAT và bản đồ tri thức đã tồn tại; màn Ôn tập mới gom các lối vào này theo nhiệm vụ.

📷 **[CẦN CHỤP 14]** Bốn tab Ôn tập và một thẻ trước/sau khi lật.

📷 **[CẦN CHỤP 15]** Màn Kiểm tra kiến thức hoặc nội dung từng nhầm, nếu tài khoản có dữ liệu.

## 8. Luồng Lớp của tôi và Sổ tay

### Lớp của tôi

1. Mở **Lớp của tôi** để xem lớp đang chọn và lối vào **Xem lớp và yêu cầu tham gia**.
2. Tab **Bài của lớp** dùng trang bài tập hiện có. Hai tab **Lịch học** và **Phòng tương tác** hiện hiển thị trạng thái chưa có dữ liệu/chưa có phòng mở.

📷 **[CẦN CHỤP 16]** Lớp đang xem, ba tab và bài của lớp.

### Sổ tay

1. Mở **Sổ tay**. Các tab phân chia **Ghi chú**, **Tư liệu đã lưu**, **Timeline cá nhân**, **Thẻ ôn**.
2. Có thể tạo/sửa/xóa ghi chú; khi đọc tài liệu gốc, chọn đoạn rồi bấm **Tô sáng → Sổ tay** để lưu trích đoạn gắn với trang nguồn.
3. Chọn ghi chú và bấm **Tạo thẻ ôn**; sau đó chuyển sang tab thẻ để lật và ôn. Danh sách có phân trang để giảm cuộn dài.

**Dữ liệu/chức năng tích hợp:** `GET /api/v1/student/notes`, `GET /api/v1/student/flashcards`, API lưu dấu đọc và tạo thẻ từ ghi chú. Tab timeline cá nhân chỉ hiển thị các ghi chú có nhãn `[Mốc]`; trang timeline lịch sử hiện tại không có nút lưu mốc trực tiếp, nên tab này có thể trống.

📷 **[CẦN CHỤP 17]** Bốn tab Sổ tay và một ghi chú được mở.

📷 **[CẦN CHỤP 18]** Một trích đoạn được tô sáng trong tài liệu và thẻ vừa tạo trong Sổ tay.

## 9. Khâu biên tập giúp học sinh có dữ liệu để học

Giáo viên/chủ sở hữu nguồn (hoặc quản trị viên theo quyền hiện có) mở thiết kế học liệu để nhập Bối cảnh, Diễn biến, Kết quả/ý nghĩa; thêm hoạt động, trang nguồn, trích dẫn và rubric. Với bài so sánh, phải nhập nguồn đối chiếu và mối liên hệ đã biên tập. Backend chỉ cho sửa nguồn ở trạng thái `PRIVATE` hoặc `REJECTED`; nguồn đang duyệt hoặc đã xuất bản phải được thu hồi trước khi sửa. Học sinh chỉ nhìn thấy nội dung sau luồng duyệt/xuất bản hiện có.

**Dữ liệu:** `GET/PUT /api/v1/teacher/library/{document_id}/design`; dữ liệu hành trình nằm trong metadata của học liệu, không thay tệp Word/PDF gốc.

📷 **[CẦN CHỤP 19]** Nếu báo cáo cần minh họa từ phía giáo viên: biểu mẫu ba phần hành trình và cấu hình một hoạt động tự luận. Che thông tin cá nhân khi chụp.

## 10. Phạm vi đã xác nhận và điểm còn thiếu

- **Đã có trong mã:** năm mục điều hướng học sinh; trang Hôm nay/Khám phá/Ôn tập/Lớp của tôi; hành trình năm chặng; trình đọc nguồn; timeline chấm và ảnh xem trước tùy chọn; sổ tay; lối vào hoạt động, CAT và tiến độ.
- **Dùng lại chức năng cũ trong giao diện mới:** CAT, bản đồ tri thức, ôn nhanh, bài của lớp, ghi chú, flashcard, hàng chờ chấm và quyền truy cập học liệu.
- **Chưa thể trình bày là hoàn tất:** thời khóa biểu và phòng tương tác của lớp; bản đồ SVG đồng bộ timeline; video theo mốc, Cloudinary/Gemini tìm media; nhập ảnh xem trước bằng biểu mẫu tạo mốc. Các phần đó trong kế hoạch mở rộng không đồng nghĩa đã có luồng dùng được.
- **Lưu ý về dữ liệu:** nếu nguồn chưa có `journey_sections`, chặng văn bản có thể lấy đề mục từ tài liệu gốc hoặc hiện thông báo thiếu nội dung. Nếu chưa có sự kiện được duyệt, timeline sẽ trống. Ảnh xem trước là tùy chọn.
- **Lưu ý về UI hiện tại:** biểu mẫu giáo viên còn ô `timeline_relevant`, nhưng chặng Diễn biến trong trình đọc đã bỏ graph; timeline được mở độc lập tại Khám phá.

## 11. File chính để người đọc tra cứu

| Phần | File |
|---|---|
| Điều hướng và chọn trang | `frontend/apps/shell/src/components/HistoryChrome.tsx`, `frontend/apps/mfe-portal/src/PortalApp.tsx` |
| Hôm nay, Khám phá, Ôn tập, Lớp | `StudentTodayPage.tsx`, `StudentExplorePage.tsx`, `StudentReviewPage.tsx`, `StudentClassHub.tsx` trong `frontend/apps/mfe-portal/src/` |
| Trình đọc và hành trình | `LibraryViewer.tsx`, `LearningJourney.tsx`, `LearningJourney.css`, `ResourceLibrary.tsx` trong `frontend/apps/mfe-portal/src/` |
| Timeline | `frontend/apps/mfe-portal/src/LiveCampaignPage.tsx`, `backend/services/core-service/src/api/v1/campaigns.py` |
| Hoạt động và sổ tay | `frontend/apps/mfe-portal/src/LibraryActivities.tsx`, `NotebookWorkspace.tsx` |
| API học liệu và chấm bài | `backend/services/core-service/src/api/v1/library_workspace.py`; biểu mẫu giáo viên ở `frontend/apps/mfe-teacher/src/LibraryTeaching.tsx` |

**Trạng thái xác minh tài liệu:** đã đối chiếu mã nguồn và lịch sử Git ngày 06/11/2026. Tài liệu này chưa thay cho kiểm thử thao tác tay trên trình duyệt; các vị trí ảnh ở trên cần được chụp từ dữ liệu thực khi làm báo cáo.
