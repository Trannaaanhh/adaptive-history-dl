# Frontend giáo viên (`apps/mfe-teacher`)

Phạm vi xem `overview.md` (ưu tiên cao nhất). Hàm và kiểu dữ liệu xem `api-contract.md`. Chỉ vai trò TEACHER thấy và dùng được chức năng ghi.

## Mục tiêu
Xây **Trình biên soạn Cây sự kiện** trong `TeacherApp.tsx`, bám Figma. Chỉ làm màn này, không làm Question Bank, Heatmap, GenAI.

## Khu vực 1: Thời kỳ và Chủ đề
- Chọn thời kỳ (`listPeriods`) và danh sách chủ đề của thời kỳ (`listTopics`).
- Nút `+ Thời kỳ`, `+ Chủ đề`, `Sửa`, `Xóa`. Xóa có modal xác nhận.

### Form Thời kỳ
| Trường | Quy tắc |
|---|---|
| `name` | Bắt buộc, tối đa 150 ký tự |
| `slug` | Bắt buộc, tối đa 150 ký tự, duy nhất |
| `start_year` | Bắt buộc, số nguyên |
| `end_year` | Bắt buộc, số nguyên, không nhỏ hơn `start_year` |
| `description` | Không bắt buộc |
| `order_index` | Số nguyên, mặc định 0 |

### Form Chủ đề (kèm Markdown Live Preview)
`title` (bắt buộc, ≤200), `code` (bắt buộc, ≤50, duy nhất), `period_id` (chọn thời kỳ, bắt buộc), `summary` (bắt buộc), `content_markdown` (có khung xem trước), `event_date` (≤50), `location` (≤150). Tọa độ do kéo thả quyết định, không nhập tay. Khi mở form sửa phải gọi `getTopic(id)` để có đủ dữ liệu, vì `getGraph` chỉ trả dữ liệu nhẹ.

## Khu vực 2: Canvas đồ thị (React Flow)
- Vẽ từ `getGraph`, node hiển thị mã và tên, cạnh có mũi tên.
- `onNodeDragStop` gọi `updateTopicPosition`. Tải lại trang node phải giữ vị trí mới.
- Thanh công cụ: Zoom In, Zoom Out, `fitView`, Làm mới.

## Khu vực 3: Quản lý quan hệ tiên quyết
- Form: chọn nguồn (`source`), loại quan hệ (cả 3 loại), đích (`target`), `min_mastery_required` (mặc định 0.60), `description`.
- Chặn chọn nguồn trùng đích ngay trên form.
- Bảng các quan hệ hiện có, mỗi dòng có nút Xóa. Gỡ cạnh trước khi xóa chủ đề.

## Xử lý lỗi theo status
| Status | Hiển thị |
|---|---|
| 422 (validation) | Báo lỗi tại trường tương ứng |
| 422 (chu trình) | **Lỗi đỏ** rõ ràng, không thêm cạnh vào đồ thị |
| 409 (trùng) | Báo "đã tồn tại" tại `slug`, `code` hoặc cạnh trùng |
| 409 (xóa còn dữ liệu liên quan) | Thông báo, không xóa trên UI. Với chủ đề còn cạnh, gợi ý gỡ cạnh trước |
| 404 | Thông báo không tìm thấy, tải lại dữ liệu |
| 403 | Thông báo không đủ quyền |

## Design System
Màu đỏ son `#C3423F`, vàng kem `#FFE5B2`, giấy điệp `#F4EBDC`, card bo góc bất đối xứng `5px 32px`, họa tiết trống đồng Đông Sơn.

## Quy tắc
- Chỉ gọi hàm trong API client. Không tự quyết định chu trình ở UI, API client là nơi quyết định.
- Không kiểm tra thứ tự thời gian lịch sử trên UI.
- Có trạng thái Loading, Error, Empty. Responsive cho màn nhỏ.
