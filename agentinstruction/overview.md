# Module 2: Content & Knowledge Graph API (tổng quan)

Đồ án "Hệ thống học tập thích ứng môn Lịch sử Việt Nam" (PTIT). Nguồn: tài liệu Tuần 2 (CSDL) và Tuần 3 (Monorepo).
Chi tiết từng phần nằm trong file riêng:
- `backend.md`: backend (`services/core-service`)
- `editor.md`: Knowledge Graph Editor (`apps/mfe-teacher`)
- `map.md`: Interactive Knowledge Map (`apps/mfe-portal`)

## Nguyên tắc ưu tiên tài liệu
1. `overview.md` là scope chính, quyết định cuối cùng.
2. Sau đó mới tới `backend.md`, `editor.md`, `map.md`.
3. Gặp mâu thuẫn giữa các file hoặc với schema thì giữ đúng phạm vi Module 2, **không tự sửa schema**, và hỏi lại.

## Phạm vi (chỉ làm những việc này)
1. CRUD **Thời kỳ** (`historical_periods`).
2. CRUD **Chủ đề/Bài học** (`historical_topics`), gồm cập nhật tọa độ `coordinate_x/y`.
3. API đồ thị: lấy **Nodes** (chủ đề) và **Edges** (`topic_relations`).
4. CRUD **cạnh** + kiểm tra chu trình (DAG).
5. Cache đồ thị trên Redis.
6. Giao diện từ Figma cho các chức năng trên.

## Không làm (ngoài phạm vi Module 2)
- `topic_multimedia` (ảnh, audio, video).
- Tầng "Chương" riêng. Schema chỉ có 2 tầng: thời kỳ và chủ đề.
- Trạng thái Draft/Published cho đồ thị hoặc chủ đề.
- Kiểm tra thứ tự thời gian lịch sử từ `event_date` hoặc bất kỳ logic chronology nào.
- Màu nút xanh/vàng/đỏ/xám, `student_topic_mastery`, CAT, camera, chatbot, heatmap, admin.
- Sửa schema, DDL hay migration của bảng ngoài phân vùng 2.

## Monorepo
```
services/core-service/   # FastAPI, cổng 8000
apps/mfe-teacher/        # cổng 3002
apps/mfe-portal/         # cổng 3001
packages/shared-types/   # TypeScript interfaces dùng chung
packages/shared-ui/      # UI component dùng chung
data/seed/               # 02_historical_periods, 03_historical_topics, 04_topic_relations
```
Chỉ sửa file trong các thư mục trên. Đổi `shared-types` hoặc `shared-ui` thì giữ tương thích ngược, vì 4 MFE đều dùng.

## Các điểm đã chốt
- **Contract `GET /api/v1/topics/graph`:** chỉ trả dữ liệu nhẹ cho React Flow. Node gồm `id, code, title, period_id, coordinate_x, coordinate_y`. Khi click node thì gọi `GET /api/v1/topics/{id}` để lấy `summary, content_markdown, event_date, location`.
- **Relation:** graph trả cả 3 loại `PREREQUISITE`, `CAUSAL`, `CHRONOLOGICAL`.
- **Draft/Published:** không làm trong Module 2.
- **Quyền ghi:** chỉ TEACHER. STUDENT chỉ đọc.
- **Xóa có dữ liệu liên quan:** từ chối bằng 409, không cascade qua API.
- **DAG validation:** chỉ kiểm tra chu trình (cycle). Không kiểm tra thứ tự thời gian từ `event_date`, không tự thêm logic chronology.
- **HTTP status:** validation hoặc cycle `422`; trùng dữ liệu `409`; xóa còn dependency `409`; không tìm thấy `404`; không đủ quyền `403`.

## Cách làm việc chung
- Đọc code hiện có trước khi sửa, giữ đúng cấu trúc dự án.
- Thay đổi nhỏ, tập trung, không refactor ngoài phạm vi.
- Yêu cầu mơ hồ hoặc mâu thuẫn với tài liệu thì hỏi lại, không đoán.

## Tiêu chí hoàn thành
- CRUD thời kỳ, chủ đề, cạnh chạy đúng, TEACHER ghi, STUDENT đọc.
- `GET /graph` trả đúng dữ liệu seed (16 nodes, 15 edges), được cache, cache bị xóa khi ghi.
- Tạo cạnh gây chu trình bị từ chối (422). Xóa thời kỳ hoặc chủ đề còn dữ liệu liên quan bị từ chối (409).
- Hai màn Editor và Knowledge Map hiển thị đúng với dữ liệu thật.
