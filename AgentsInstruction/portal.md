# Frontend học sinh (`apps/mfe-portal`)

Phạm vi xem `overview.md` (ưu tiên cao nhất). Hàm và kiểu dữ liệu xem `api-contract.md`. Học sinh chỉ đọc.

## Mục tiêu
Xóa toàn bộ dữ liệu hardcode ở `KnowledgeMapPage.tsx` và `LessonDetailPage.tsx`, thay bằng dữ liệu từ lớp API client.

## Bản đồ tri thức (`KnowledgeMapPage.tsx`)
- Xóa các mảng cố định (`resistance`, `reunification`, `connections`).
- Khi mount: `listPeriods()` để dựng các tab thời kỳ. Chọn tab: `getGraph({ period_id })` để vẽ node và cạnh bằng tọa độ `coordinate_x/y`.
- Cạnh có mũi tên định hướng. Nếu Figma yêu cầu thì phân biệt 3 loại `relation_type` bằng kiểu nét.
- Click node: chuyển sang trang bài học với `topicId`. Không gọi `getTopic` hàng loạt lúc tải trang.
- **Chừa chỗ** cho trạng thái màu của node (xanh, vàng, đỏ, xám) nhưng không làm logic mastery. Hiện tại dùng kiểu mặc định.
- Có trạng thái Loading, Error (kèm nút Thử lại), Empty.

## Trang bài học (`LessonDetailPage.tsx`)
- Xóa nội dung Điện Biên Phủ đang gõ cứng.
- Nhận `topicId`, gọi `getTopic(topicId)`. Nếu không có `topicId` hoặc trả 404 thì hiện trạng thái rỗng kèm nút quay lại bản đồ, không tự chọn bài khác.
- Bố cục theo Figma (`Bài học Điện Biên Phủ.jpg`):
  - Tiêu đề (`title`), mã (`code`), thời gian (`event_date`), địa điểm (`location`), tên thời kỳ.
  - Thẻ **TÓM TẮT BÀI HỌC**: hiển thị `summary`. Phần "mức độ hiểu bài" và nút làm kiểm tra CAT để ô tạm, không làm logic.
  - Nội dung chính: render `content_markdown` (dùng `react-markdown`), gồm Bối cảnh và nguyên nhân, Diễn biến chính, Kết quả và ý nghĩa.
  - Cột **BÀI LIÊN QUAN**: gọi `getGraph({ period_id })` rồi lấy các cạnh có `target = topicId` (bài cần học trước) và `source = topicId` (bài kế tiếp). Click để chuyển sang bài đó.

## Design System
Màu đỏ son `#C3423F`, vàng kem `#FFE5B2`, giấy điệp `#F4EBDC`, card bo góc bất đối xứng `5px 32px`, họa tiết trống đồng Đông Sơn.

## Quy tắc
- Chỉ gọi hàm trong API client, không đọc JSON hoặc `localStorage` trực tiếp.
- Hiển thị tiếng Việt cho thông báo lỗi.
- Responsive cho màn nhỏ.
