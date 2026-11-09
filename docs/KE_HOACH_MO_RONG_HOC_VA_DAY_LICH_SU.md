# Adaptive History: học và dạy Lịch sử với giao diện dễ sử dụng

Ngày cập nhật: 03/11/2026. Đây là kế hoạch triển khai, không phải xác nhận các chức năng đã được xây dựng hoặc nghiệm thu.

## 1. Mục tiêu và nguyên tắc giao diện

**Tính dễ dùng là điều kiện nghiệm thu bắt buộc**, cùng với tính đúng của chức năng. Học sinh phải biết nên học gì tiếp theo; giáo viên phải biết cách chuẩn bị và bắt đầu tiết dạy.

- Giữ nhận diện Lịch sử hiện có, nhưng thu gọn banner và họa tiết trong không gian làm việc để nội dung chính xuất hiện ngay trên màn hình laptop.
- Mỗi màn hình tập trung vào một nhiệm vụ, có một hành động chính rõ ràng. Các công cụ bổ sung mở theo ngữ cảnh.
- Dùng tiếng Việt quen thuộc: “Mức độ nắm bài”, “Kiểm tra kiến thức”, “Thêm ảnh”, “Tìm video”; không đưa thuật ngữ CAT, embedding, grounding hoặc Cloudinary vào thao tác học tập thông thường.
- Luôn hiển thị lớp/bài đang làm và trạng thái lưu, duyệt hoặc xuất bản. Chuyển không gian không tự cấp quyền.
- Không bắt học sinh kiểm tra đầu vào trước khi đọc bài; giáo viên có thể soạn thủ công khi AI không sẵn sàng.
- Tái sử dụng chức năng hiện có, triển khai theo thứ tự **học sinh → giáo viên → thời khóa biểu**.

## 2. Bố cục và luồng sử dụng theo vai trò

### Học sinh: năm mục điều hướng chính

| Mục | Nội dung và hành động chính |
|---|---|
| **Hôm nay** | Tiếp tục bài đang học, thẻ đến hạn ôn, bài được giao và tiết học sắp tới; ưu tiên nút “Tiếp tục học” |
| **Khám phá** | Tìm bài theo chủ đề/giai đoạn, timeline và bản đồ |
| **Ôn tập** | Thẻ nhớ, nội dung từng nhầm và kiểm tra kiến thức |
| **Lớp của tôi** | Bài của lớp, lịch học và phòng tương tác |
| **Sổ tay** | Ghi chú, tư liệu đã lưu và timeline cá nhân |

Tiến độ đặt trong **Hôm nay/Ôn tập**; trợ lý mở ngay trong bài học. Hồ sơ và đổi nhiệm vụ đặt trong menu tài khoản.

**Màn hình học tập:**

- Trên laptop: danh sách chặng bên trái, nội dung chính ở giữa; trợ lý/sổ tay mở trong bảng phụ và chỉ mở một bảng mỗi lần.
- Trên điện thoại: một cột; danh sách chặng mở bằng nút, không ép ba vùng vào màn hình nhỏ.
- Mỗi chặng có tiêu đề, nội dung vừa đủ, tư liệu liên quan và nút “Tiếp tục”.
- Khi quay lại, khôi phục bài, chặng và vị trí đã lưu; có nút xem tài liệu gốc.
- Không đánh dấu hiểu bài chỉ vì đã mở ảnh hoặc phát video.

### Giáo viên: năm mục điều hướng chính

| Mục | Nội dung và hành động chính |
|---|---|
| **Hôm nay** | Tiết sắp dạy, bài giảng cần hoàn thiện, bài cần chấm; “Chuẩn bị bài” hoặc “Bắt đầu tiết dạy” theo trạng thái |
| **Bài giảng** | Giáo án, slide, hoạt động và trình chiếu |
| **Học liệu** | Tài liệu nguồn, ảnh, video và câu hỏi |
| **Lớp học** | Học sinh, giao bài, lịch cá nhân và đăng ký lịch |
| **Kết quả** | Bài đã nộp, chấm bài, báo cáo và đề xuất hỗ trợ |

Đề dùng chung, cây tri thức và thiết lập chuyên sâu nằm trong mục liên quan, không dàn thành hàng dài trên thanh điều hướng.

**Luồng chuẩn bị bài:**

**Chọn lớp và chủ đề → Chọn nguồn → Soạn kế hoạch → Soạn slide/hoạt động → Xem trước và sử dụng.**

- Hiển thị tiến trình và trạng thái lưu; quay lại bước trước không mất dữ liệu.
- Số tiết, thời lượng và mục tiêu nằm ở phần cơ bản; cấu hình AI mở trong “Tùy chọn thêm”.
- Giáo viên sửa dàn ý trước khi tạo toàn bộ slide.
- Tại màn hình sẵn sàng, có “Trình chiếu”, “Mở phòng tương tác” và “Xuất PowerPoint”.
- Giáo viên chủ nhiệm/tổ trưởng dùng cùng cách trình bày, với công việc phù hợp nhiệm vụ. Hàng đợi duyệt có tóm tắt, chi tiết, nhận xét và quyết định rõ ràng.

## 3. Chức năng học và giảng dạy

### Học Lịch sử tương tác

- Mở rộng thư viện thành hành trình: **dẫn nhập → bối cảnh → diễn biến → kết quả, ý nghĩa → luyện tập**; giữ Word/PDF gốc, revision và tiến độ hiện có.
- Timeline đồng bộ bản đồ sơ đồ SVG, hỗ trợ ngày/năm/khoảng thời gian; không suy diễn độ chính xác hoặc biên giới lịch sử.

- Thêm hoạt động nguyên nhân–hệ quả, phân tích tư liệu, so sánh và lập luận; dùng lại attempt, rubric và hàng đợi chấm tự luận.
- Thử thách “Làm nhà sử học” yêu cầu kết luận có dẫn chứng; đối chiếu Việt Nam–thế giới chỉ dùng mối liên hệ đã biên tập.

- Mở rộng flashcard thành ôn tập hôm nay, giữ lịch 1–3–7–30 ngày; dùng CAT và recommendation hiện có để gợi ý học tiếp.
- Trợ lý trả lời theo ngữ cảnh có nguồn; thiếu căn cứ phải nói rõ, giữ khóa trợ lý trong CAT.
- Sổ tay lưu ghi chú, tư liệu và timeline cá nhân.

### Ảnh và video theo từng mốc

Khi chọn mốc, học sinh thấy **thời gian, diễn biến ngắn, ảnh đại diện và nút xem video**. Nguồn và thông tin bổ sung mở ở phần chi tiết.

- Ảnh lưu trên Cloudinary; DB lưu mã tài nguyên, phiên bản, chú thích, văn bản thay thế, nguồn và quyền sử dụng.
- Video lưu YouTube ID, tiêu đề, kênh, nguồn và đoạn bắt đầu/kết thúc; không tải byte video vào DB.
- Một mốc có nhiều media, với một ảnh đại diện và một video chính. Thiếu media vẫn đọc được mốc.
- Video chỉ tải trình phát khi bấm; không tự phát khi đổi mốc, dừng video cũ khi chuyển mốc.
- Ảnh có phóng to, video có chế độ toàn màn hình; lỗi media không chặn việc học.
- Giáo viên dùng “Thêm ảnh” và “Tìm video”; hệ thống xử lý Cloudinary/Gemini phía sau.
- Gemini dùng Google Search grounding tìm tối đa năm ứng viên, có nguồn và lý do phù hợp. Backend chuẩn hóa URL/metadata; giáo viên xem thử, chọn đoạn và xác nhận.
- Có ô dán URL thủ công; không tự xuất bản video do AI đề xuất.
- Ảnh tải trực tiếp bằng chữ ký backend, giới hạn JPEG/PNG/WebP 10 MB. Ảnh nháp có kiểm soát truy cập; bỏ liên kết không xóa tệp đang được dùng ở nơi khác.
- Video lỗi nhúng hiển thị lời giải thích và liên kết YouTube; giáo viên có thao tác thay video.

### Công cụ đứng lớp và lịch dạy

- Giáo án theo mục tiêu, lớp, thời lượng; AI tạo bản nháp để giáo viên sửa.
- Slide hỗ trợ nội dung, ảnh, so sánh, timeline, bản đồ, hoạt động và câu hỏi; có nguồn và ghi chú riêng.
- Trình chiếu web và xuất PowerPoint chỉnh sửa được; bản đồ xuất hình, video dùng ảnh xem trước và liên kết.
- Phòng tương tác có mã phòng, duyệt khách, khóa tiếp nhận và loại người tham gia; hỗ trợ trắc nghiệm và trả lời ngắn.
- Kết quả khách tách riêng; không ghép tài khoản theo tên. Đề xuất điều chỉnh bài cần giáo viên chọn áp dụng.
- Thời khóa biểu môn Lịch sử có lịch tuần lặp, ngày nghỉ, đổi tiết và dạy bù. Tổ trưởng xếp/duyệt trong phạm vi; quản trị xử lý trường hợp thiếu người duyệt hoặc tự duyệt.
- Kiểm tra trùng giáo viên/lớp/phòng lúc đăng ký và duyệt; lịch cũ giữ hiệu lực đến khi thay đổi được duyệt.
- Mỗi tiết liên kết bài giảng, media, phòng tương tác và bài tập.

## 4. Thiết kế kỹ thuật và trạng thái giao diện

- Giữ React microfrontend, FastAPI, PostgreSQL, Celery/Redis. Cập nhật điều hướng và trang đang thực sự được sử dụng.
- Mở rộng dữ liệu thư viện/hoạt động; bổ sung sự kiện và media, bài giảng/slide có phiên bản, lịch/yêu cầu duyệt và phòng/câu trả lời. Giữ tương thích API cũ.
- Mở rộng API thư viện, flashcard, recommendation, sự kiện; bổ sung API media/tìm video, bài giảng, phòng học và lịch.
- Cloudinary/Gemini secret chỉ ở server. Chuẩn hóa YouTube ID, không nhận HTML iframe tùy ý; cache tìm kiếm 24 giờ, có nút tìm lại.
- Polling hai giây khi phòng hoạt động; lưu server để khôi phục phiên. Kiểm tra quyền bằng database cho từng thao tác.
- Tạo các thành phần dùng chung: tiêu đề trang, chọn lớp, tiến trình, media viewer, trạng thái lưu, phản hồi lỗi và hộp xác nhận.
- Nội dung nhập dài tự lưu nháp khi có thay đổi; hiển thị “Đang lưu/Đã lưu/Chưa lưu được”. Có cảnh báo khi rời trang còn dữ liệu chưa lưu.
- Lỗi hiển thị tại trường hoặc khu vực liên quan, giữ dữ liệu đã nhập và có “Thử lại”. Không yêu cầu người dùng nhập lại toàn bộ.
- Chỉ xác nhận với thao tác có hệ quả như nộp bài, giao bài, công bố/đổi lịch hoặc thu hồi; không thêm xác nhận cho thao tác chỉnh sửa thông thường.
- Tiến độ đọc, điểm hoạt động, điểm chính thức và mastery tách biệt; thiếu dữ liệu hiển thị “Chưa đánh giá”.
- Không đưa ảnh, video hoặc tư liệu chưa được duyệt vào luồng học sinh/khách. Không tự duyệt dữ liệu chính để phục vụ demo.

## 5. Nghiệm thu và thứ tự triển khai

**Đợt 1:** điều hướng mới, hành trình học, timeline/bản đồ đa phương tiện, hoạt động tư liệu, ôn tập và trợ lý.

**Đợt 2:** biên soạn học liệu, giáo án/slide, trình chiếu, PowerPoint, phòng học và điều chỉnh bài.

**Đợt 3:** thời khóa biểu, đăng ký–duyệt và liên kết tiết học.

Tiêu chí giao diện bắt buộc:

- Chữ nội dung tối thiểu 16 px, tương phản rõ, hỗ trợ bàn phím và focus; trạng thái không chỉ phân biệt bằng màu.
- Vùng bấm chính tối thiểu 44 × 44 px; không yêu cầu hover để tìm chức năng.
- Không cuộn ngang toàn trang ở 390 px; bảng và bản đồ có vùng cuộn/điều khiển riêng.
- Học sinh mở bài đang học hoặc nội dung ôn từ trang chủ trong tối đa hai thao tác.
- Giáo viên mở bài giảng của tiết đã chuẩn bị trong tối đa hai thao tác từ trang Hôm nay.
- Timeline/bản đồ điều khiển được bằng danh sách và nút, không bắt buộc kéo thả.
- Tắt hoặc giảm chuyển động theo cài đặt người dùng; không dùng hiệu ứng gây cản trở đọc.

Nghiệm thu với tối thiểu ba học sinh và hai giáo viên chưa được hướng dẫn trực tiếp. Các nhiệm vụ: tiếp tục bài, tìm tư liệu tại một mốc, làm hoạt động, ôn thẻ; tạo bài giảng, thêm media, trình chiếu và xem kết quả. Mỗi nhiệm vụ đạt tối thiểu 80% hoàn thành không cần trợ giúp; mọi lỗi làm mất dữ liệu hoặc khiến người dùng mắc kẹt phải được sửa.

Kiểm thử API, quyền, phiên bản, media lỗi, AI lỗi, phòng khách, duyệt lịch đồng thời, tương thích dữ liệu cũ, typecheck/build và trình duyệt 390/768/1440 px.

Thí điểm ít nhất một bài Lịch sử có nguồn được kiểm tra. Mục tiêu cuối cùng: học sinh tự học xuyên suốt được, giáo viên chuẩn bị và dạy được từ cùng nội dung, với thao tác và trạng thái dễ hiểu.
