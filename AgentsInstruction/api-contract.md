# API contract (lớp API client)

Phạm vi và quy tắc chung xem `overview.md` (ưu tiên cao nhất). Mọi component chỉ gọi các hàm dưới đây, không đọc JSON hoặc `localStorage` trực tiếp. Tên hàm và hình dạng dữ liệu giữ cố định để sau này thay bằng backend thật (đường dẫn REST ghi sẵn).

## Kiểu dữ liệu (đặt trong `packages/shared-types/index.ts`, giữ `snake_case` như API)
```ts
type RelationType = 'PREREQUISITE' | 'CAUSAL' | 'CHRONOLOGICAL';

interface Period {
  id: string; name: string; slug: string;
  start_year: number; end_year: number;
  description: string | null; order_index: number;
}

// Dữ liệu nhẹ cho React Flow
interface GraphNode {
  id: string; code: string; title: string; period_id: string;
  coordinate_x: number; coordinate_y: number;
}

interface GraphEdge {
  id: string; source: string; target: string;
  relation_type: RelationType;
  min_mastery_required: number;      // 0.0–1.0, mặc định 0.60
  description: string | null;
}

interface KnowledgeGraph { nodes: GraphNode[]; edges: GraphEdge[]; }

// Chi tiết bài học
interface TopicDetail extends GraphNode {
  summary: string; content_markdown: string | null;
  event_date: string | null; location: string | null;
}

interface ApiError { status: 403 | 404 | 409 | 422; message: string; }
```

## Hàm client và REST tương ứng
| Hàm | REST tương ứng | Quyền |
|---|---|---|
| `listPeriods()` | GET `/api/v1/topics/periods` | mọi vai trò |
| `createPeriod / updatePeriod / deletePeriod` | POST, PUT, DELETE `/api/v1/topics/periods[/{id}]` | TEACHER |
| `listTopics({ period_id? })` | GET `/api/v1/topics` | mọi vai trò |
| `getTopic(id)` | GET `/api/v1/topics/{id}` → `TopicDetail` | mọi vai trò |
| `createTopic / updateTopic / deleteTopic` | POST, PUT, DELETE `/api/v1/topics[/{id}]` | TEACHER |
| `updateTopicPosition(id, x, y)` | PATCH `/api/v1/topics/{id}/position` | TEACHER |
| `getGraph({ period_id? })` | GET `/api/v1/topics/graph` → `KnowledgeGraph` | mọi vai trò |
| `listRelations()` | GET `/api/v1/topics/relations` | mọi vai trò |
| `createRelation / updateRelation / deleteRelation` | POST, PUT, DELETE `/api/v1/topics/relations[/{id}]` | TEACHER |

## Contract `getGraph`
- Chỉ trả dữ liệu nhẹ. Node chỉ có `id, code, title, period_id, coordinate_x, coordinate_y`. **Không** có `summary, content_markdown, event_date, location`.
- Khi click node mới gọi `getTopic(id)` để lấy chi tiết.
- Trả cả 3 loại relation. Nếu có `period_id` thì chỉ trả node và cạnh của thời kỳ đó.
- Không có mastery, màu, `student_id`.

## Quy tắc xử lý
| Tình huống | Status |
|---|---|
| Thiếu hoặc sai dữ liệu (xem bên dưới) | 422 |
| Cạnh gây chu trình, hoặc nối chủ đề vào chính nó | 422 |
| Trùng `slug`, `code`, hoặc cặp (source, target) | 409 |
| Xóa thời kỳ còn chủ đề; xóa chủ đề còn cạnh | 409 |
| Id không tồn tại (kể cả `source`/`target`/`period_id` khi tạo) | 404 |
| Không phải TEACHER mà gọi hàm ghi | 403 |

Validate (422): `name` ≤150, `slug` ≤150, `start_year <= end_year`, `title` ≤200, `code` ≤50, `summary` bắt buộc, `event_date` ≤50, `location` ≤150, `min_mastery_required` trong [0, 1], `relation_type` đúng 3 giá trị.

Lỗi được ném dưới dạng `ApiError` với `message` tiếng Việt dễ hiểu. Ví dụ chu trình: "Không thể tạo quan hệ vì gây ra chu trình lặp trong cây tri thức".

## DAG
- Mỗi lần `createRelation` / `updateRelation`: nếu đã có đường đi từ `target` quay lại `source` (DFS trên các cạnh hiện có) thì ném 422.
- Chỉ kiểm tra chu trình. Không so sánh `event_date`, không có logic chronology.

## Ghi chú
- Mọi thao tác ghi cập nhật `store` và các lần đọc sau thấy ngay thay đổi.
- Hàm ghi kiểm tra vai trò hiện tại trước (403).
- Khi có backend thật: thay thân hàm bằng `fetch` tới đường dẫn REST ở trên, giữ nguyên chữ ký hàm và kiểu dữ liệu.
