# core-service (Module 2 backend)

Phạm vi và các điểm đã chốt xem `overview.md` (ưu tiên cao nhất). Nếu mâu thuẫn thì theo `overview.md`, không tự sửa schema.

## Stack
Python 3.11, FastAPI async, SQLAlchemy 2.0 + asyncpg, Pydantic, PostgreSQL 16, Redis 7. Auth JWT, phân quyền bằng `require_role([...])` có sẵn.

## Vị trí code
```
src/api/        router v1 (topics)
src/models/     SQLAlchemy ORM
src/schemas/    Pydantic DTO
src/services/   business logic (DAG, cache)
alembic/        migration
```

## Dữ liệu liên quan

### historical_periods
`id` UUID PK, `name` (≤150, NOT NULL), `slug` (≤150, UNIQUE, NOT NULL), `start_year`, `end_year` (INT, NOT NULL), `description` TEXT, `order_index` INT default 0.

### historical_topics
`id` UUID PK, `period_id` FK→periods (NOT NULL), `code` (≤50, UNIQUE, NOT NULL), `title` (≤200, NOT NULL), `summary` TEXT NOT NULL, `content_markdown` TEXT, `event_date` (≤50), `location` (≤150), `coordinate_x`, `coordinate_y` FLOAT default 0.0, `created_by` FK→users, `created_at`.

### topic_relations (cạnh)
`id` UUID PK, `source_topic_id`, `target_topic_id` (FK→topics, NOT NULL), `relation_type` ∈ {PREREQUISITE, CAUSAL, CHRONOLOGICAL} default PREREQUISITE, `min_mastery_required` FLOAT 0.0–1.0 default 0.60, `description` TEXT.
Ràng buộc DB: UNIQUE(source, target), CHECK(source <> target).

### Seed để test
2 thời kỳ, 16 chủ đề, 15 cạnh (8 cạnh chống Pháp, 7 cạnh chống Mỹ). Hai giai đoạn không nối với nhau.

## Endpoint
Nhóm chính theo tài liệu là `/api/v1/topics`. Đường dẫn chi tiết là đề xuất, có thể đổi cho khớp quy ước nhóm, riêng `/graph` và `/{id}` giữ đúng như dưới đây.

| Method | Đường dẫn | Mô tả | Quyền |
|---|---|---|---|
| GET | `/api/v1/topics/periods` | Danh sách thời kỳ | mọi vai trò |
| POST/PUT/DELETE | `/api/v1/topics/periods[/{id}]` | CRUD thời kỳ | TEACHER |
| GET | `/api/v1/topics` | Danh sách chủ đề (lọc theo `period_id`) | mọi vai trò |
| GET | `/api/v1/topics/{id}` | Chi tiết chủ đề đầy đủ | mọi vai trò |
| POST/PUT/DELETE | `/api/v1/topics[/{id}]` | CRUD chủ đề | TEACHER |
| PATCH | `/api/v1/topics/{id}/position` | Lưu `coordinate_x/y` | TEACHER |
| GET | `/api/v1/topics/graph` | Trả `{nodes, edges}` (dữ liệu nhẹ) | mọi vai trò |
| POST/PUT/DELETE | `/api/v1/topics/relations[/{id}]` | CRUD cạnh | TEACHER |

Lưu ý khai báo route `/graph`, `/periods`, `/relations` **trước** `/{id}` để không bị nhầm thành id.

## Contract `GET /api/v1/topics/graph`
Chỉ trả dữ liệu nhẹ cho React Flow.
- `nodes[]`: `id, code, title, period_id, coordinate_x, coordinate_y`. Không trả `summary`, `content_markdown`, `event_date`, `location`.
- `edges[]`: `id, source` (= source_topic_id), `target` (= target_topic_id), `relation_type`, `min_mastery_required`, `description`.
- Trả **cả 3** loại relation: PREREQUISITE, CAUSAL, CHRONOLOGICAL. Không lọc.
- Đặt tên trường để React Flow dùng trực tiếp được.

`GET /api/v1/topics/{id}` trả chi tiết đầy đủ, gồm ít nhất `summary, content_markdown, event_date, location` (cùng các trường còn lại của chủ đề). Frontend gọi endpoint này khi click node.

## HTTP status (chuẩn hóa)
| Tình huống | Status |
|---|---|
| Dữ liệu sai (validation) | 422 |
| Cạnh gây chu trình | 422 |
| Trùng dữ liệu UNIQUE (`slug`, `code`, cặp source-target) | 409 |
| Xóa khi còn dữ liệu phụ thuộc | 409 |
| Không tìm thấy | 404 |
| Không đủ quyền | 403 |

Thông báo lỗi phải dễ hiểu, không lộ lỗi SQL thô.

## Quy tắc bắt buộc
1. **DAG chỉ kiểm tra chu trình.** Mỗi lần tạo/sửa cạnh chạy DFS. Có đường đi từ `target` quay lại `source` thì từ chối 422 kèm thông báo rõ. **Không** kiểm tra thứ tự thời gian từ `event_date`, **không** tự thêm logic chronology. DB chỉ chặn tự nối, không chặn vòng.
2. **Cache:** cache `graph` trên Redis, TTL 1 giờ. Mọi thao tác ghi làm đổi nodes hoặc edges (CRUD periods, topics, relations, PATCH position) phải xóa cache.
3. **Xóa không cascade qua API.** DDL có `ON DELETE CASCADE`, nhưng API không được kích hoạt nó. Kiểm tra dependency trước khi xóa, còn thì trả 409:
   - Thời kỳ: còn chủ đề thuộc thời kỳ.
   - Chủ đề: còn dữ liệu liên quan ở các bảng tham chiếu tới chủ đề (cạnh trong `topic_relations`, câu hỏi, phiên thi, điểm hiểu bài, gói ôn tập, đa phương tiện, hiện vật, ghi chú), chỉ cần kiểm tra các bảng đã tồn tại. Muốn xóa chủ đề thì phải gỡ cạnh của nó trước.
4. **Phân quyền:** chỉ TEACHER được ghi (POST/PUT/PATCH/DELETE). STUDENT chỉ đọc. Không đủ quyền trả 403.
5. **Validate (422):** `start_year <= end_year`,
`min_mastery_required` trong [0, 1],
`relation_type` thuộc 3 giá trị hợp lệ,
`source` khác `target`.
Các ID tham chiếu không tồn tại trả `404`.
6. Không hard-code thông tin kết nối, dùng biến môi trường.

## Test và kiểm tra
- Mỗi endpoint có schema Pydantic cho request và response.
- Test cho: thành công, dữ liệu sai (422), trùng UNIQUE (409), thiếu quyền (403), không tìm thấy (404), chu trình (422), xóa còn dependency (409).
- Test contract: node của `/graph` chỉ có đúng các trường đã chốt, graph có đủ 3 loại relation.
- Dùng Alembic cho thay đổi DB, không sửa DDL trực tiếp. Hiện không cần thay đổi schema, nếu thấy cần thì dừng lại và hỏi.
- Nạp seed bằng `python scripts/seed_database.py`, rồi `GET /api/v1/topics/graph` phải ra 16 nodes và 15 edges.
