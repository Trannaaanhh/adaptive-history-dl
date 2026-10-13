# mfe-portal (Interactive Knowledge Map)

Phạm vi và các điểm đã chốt xem `overview.md` (ưu tiên cao nhất). Backend và contract API xem `backend.md`. Nếu mâu thuẫn thì theo `overview.md`, không tự sửa schema.

## Thông tin chung
React + TypeScript + Vite, Module Federation (remote, cổng 3001, expose `./PortalApp`), React Flow.
Phạm vi chỉ là màn **Interactive Knowledge Map**. Không làm CAT Exam Room, Camera Scanner, Chatbot.

## Chức năng cần có (theo Figma)
- Vẽ cây tri thức bằng React Flow từ `GET /api/v1/topics/graph`, dùng `coordinate_x/y` của từng nút. Dữ liệu graph chỉ có `id, code, title, period_id, coordinate_x/y`.
- Khi click node, gọi `GET /api/v1/topics/{id}` để lấy `summary, content_markdown, event_date, location` rồi hiển thị.
- Hiển thị cạnh có hướng, phân biệt 3 loại `PREREQUISITE`, `CAUSAL`, `CHRONOLOGICAL` nếu Figma yêu cầu.
- Phân nhóm hoặc lọc theo thời kỳ (dựa vào `period_id`).

## Quy tắc
- Học sinh chỉ đọc, không có thao tác ghi.
- **Chừa sẵn chỗ** cho trạng thái màu của nút (xanh/vàng/đỏ/xám) nhưng không làm logic mastery, phần đó thuộc module khác.
- Không gọi `/{id}` cho tất cả node lúc tải trang, chỉ gọi khi click.
- Bám sát thiết kế Figma. Dùng component trong `packages/shared-ui` trước, chỉ tạo mới khi chưa có.
- Kiểu dữ liệu đặt trong `packages/shared-types`. Gọi API qua một lớp client riêng.
- Xử lý đủ trạng thái loading, lỗi, rỗng, và lỗi 404 khi chủ đề không còn tồn tại.
