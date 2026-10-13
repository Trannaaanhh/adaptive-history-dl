# mfe-teacher (Knowledge Graph Editor)

Phạm vi và các điểm đã chốt xem `overview.md` (ưu tiên cao nhất). Backend và contract API xem `backend.md`. Nếu mâu thuẫn thì theo `overview.md`, không tự sửa schema.

## Thông tin chung
React + TypeScript + Vite, Module Federation (remote, cổng 3002, expose `./TeacherApp`), React Flow.
Phạm vi chỉ là **Knowledge Graph Editor**. Không làm Question Bank, Heatmap, GenAI Exam Creator. Không có Draft/Published.

## Chức năng cần có (theo Figma)
- Hiển thị đồ thị từ `GET /api/v1/topics/graph`. Dữ liệu này chỉ có `id, code, title, period_id, coordinate_x/y`, nên khi mở form sửa một chủ đề phải gọi `GET /api/v1/topics/{id}` để lấy đủ `summary, content_markdown, event_date, location`.
- CRUD **Thời kỳ** và **Chủ đề**.
- Kéo thả nút, lưu tọa độ qua `PATCH /api/v1/topics/{id}/position`.
- Nối cạnh giữa hai nút: chọn `relation_type` (cả 3 loại), `min_mastery_required`, description.
- Chỉ TEACHER thấy và dùng được chức năng ghi.

## Form CRUD Thời kỳ
| Trường | Quy tắc |
|---|---|
| `name` | Bắt buộc, tối đa 150 ký tự |
| `slug` | Bắt buộc, tối đa 150 ký tự, duy nhất |
| `start_year` | Bắt buộc, số nguyên |
| `end_year` | Bắt buộc, số nguyên, không nhỏ hơn `start_year` |
| `description` | Không bắt buộc, văn bản dài |
| `order_index` | Số nguyên, mặc định 0 |

## Form Chủ đề
`title` (bắt buộc, ≤200), `code` (bắt buộc, ≤50, duy nhất), `period_id` (chọn thời kỳ, bắt buộc), `summary` (bắt buộc), `content_markdown`, `event_date` (≤50), `location` (≤150). Tọa độ do kéo thả quyết định, không nhập tay.

## Xử lý lỗi theo status
| Status | Hiển thị |
|---|---|
| 422 (validation) | Báo lỗi tại trường tương ứng |
| 422 (cạnh gây chu trình) | **Lỗi đỏ** rõ ràng, không thêm cạnh vào đồ thị |
| 409 (trùng) | Báo "đã tồn tại" tại trường `slug`/`code` hoặc cạnh trùng |
| 409 (xóa còn dữ liệu liên quan) | Thông báo, không xóa trên UI. Với chủ đề còn cạnh, gợi ý gỡ cạnh trước |
| 404 | Thông báo không tìm thấy, tải lại dữ liệu |
| 403 | Thông báo không đủ quyền |

## Quy tắc
- Bám sát thiết kế Figma. Dùng component trong `packages/shared-ui` trước, chỉ tạo mới khi chưa có.
- Kiểu dữ liệu đặt trong `packages/shared-types`. Gọi API qua một lớp client riêng.
- Không tự quyết định chu trình ở frontend. Backend là nguồn quyết định.
- Không kiểm tra thứ tự thời gian lịch sử trên UI.
- Xử lý đủ trạng thái loading, lỗi và rỗng.
