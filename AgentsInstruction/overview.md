# Module 2: Content & Knowledge Graph (frontend)

## 1. Mục tiêu và bối cảnh
Repo này **chỉ có frontend**, chưa có backend. Mục tiêu: hoàn thiện Cây sự kiện và nội dung bài học bằng **dữ liệu lịch sử thật** (không dùng dữ liệu hardcode trong component, không dùng dữ liệu giả vô nghĩa):
- `apps/mfe-portal`: Bản đồ tri thức và trang Bài học cho học sinh (chỉ đọc).
- `apps/mfe-teacher`: Trình biên soạn Cây sự kiện cho giáo viên (CRUD).

Mọi component chỉ gọi **lớp API client** (xem `api-contract.md`). Khi có backend thật, chỉ thay phần bên trong client, component không phải sửa.

## 2. Nguyên tắc ưu tiên tài liệu
1. `overview.md` là scope chính, quyết định cuối cùng.
2. Sau đó tới `api-contract.md`, rồi `portal.md`, `teacher.md`.
3. Gặp mâu thuẫn thì giữ đúng phạm vi Module 2 và hỏi lại, không tự mở rộng.

## 3. Ánh xạ nghiệp vụ (chỉ 2 tầng)
| Khái niệm | Thực thể |
|---|---|
| Chương / Thời kỳ | `Period` (1945–1954, 1954–1975) |
| Chủ đề / Bài học | `Topic` (vừa là node trên đồ thị, vừa là bài học có nội dung) |
| Quan hệ tiên quyết | `Relation` (cạnh có hướng giữa 2 Topic, tạo thành DAG) |

Không có tầng thứ ba. Không tạo thêm loại thực thể.

## 4. Không làm
- Draft/Published.
- Kiểm tra thứ tự thời gian lịch sử từ `event_date` hoặc bất kỳ logic chronology nào. DAG chỉ kiểm tra chu trình.
- Đa phương tiện (ảnh, audio, video).
- Mastery, màu trạng thái, CAT, camera, chatbot, heatmap, admin.
- Xây backend hoặc server trong repo này.

## 5. Dữ liệu thật và lớp API
- Dữ liệu nằm trong file JSON trong repo, nạp vào lớp API client. Vị trí đề xuất: `packages/shared-api/` (gồm `data/periods.json`, `data/topics.json`, `data/relations.json`, `client.ts`, `store.ts`). Nếu repo đã có nơi phù hợp thì dùng, chưa chắc thì hỏi trước khi tạo package mới.
- Thao tác ghi (tạo, sửa, xóa, đổi tọa độ) lưu vào `localStorage` (khóa `history-kg-v1`). Lần đầu chưa có thì nạp từ JSON. Có hàm `resetData()` để về dữ liệu gốc.
- Client **mô phỏng đúng hành vi backend**: trả lỗi có `status` và thông báo tiếng Việt theo `api-contract.md`, kể cả kiểm tra chu trình và kiểm tra xóa.
- Hạn chế đã biết: `localStorage` không dùng chung giữa các origin khác nhau (ví dụ cổng 3001 và 3002), nên chỉnh sửa của giáo viên chưa hiện sang portal khi chạy tách cổng. Việc này sẽ hết khi có backend thật. Không tự xử lý bằng cách dựng server.

## 6. Dữ liệu mặc định
Nếu repo đã có sẵn file seed thật (ví dụ `data/seed/*.json`) thì dùng file đó. Nếu chưa có, tạo theo danh sách dưới đây (2 thời kỳ, 16 chủ đề, 15 cạnh).

### Thời kỳ
| name | slug | start_year | end_year | order_index |
|---|---|---|---|---|
| Kháng chiến chống thực dân Pháp (1945–1954) | khang-chien-chong-phap-1945-1954 | 1945 | 1954 | 0 |
| Kháng chiến chống đế quốc Mỹ (1954–1975) | khang-chien-chong-my-1954-1975 | 1954 | 1975 | 1 |

### Chủ đề thời kỳ 1
| code | title | event_date | location |
|---|---|---|---|
| TOPIC_CM_THANG_TAM_1945 | Cách mạng tháng Tám và Tuyên ngôn Độc lập | 19/08/1945 – 02/09/1945 | Hà Nội |
| TOPIC_TOAN_QUOC_KHANG_CHIEN_1946 | Toàn quốc kháng chiến | 19/12/1946 | Hà Nội và cả nước |
| TOPIC_VIET_BAC_1947 | Chiến dịch Việt Bắc thu–đông 1947 | 07/10/1947 – 19/12/1947 | Việt Bắc |
| TOPIC_BIEN_GIOI_1950 | Chiến dịch Biên giới thu–đông 1950 | 16/09/1950 – 14/10/1950 | Cao Bằng, Lạng Sơn |
| TOPIC_KE_HOACH_NAVA_1953 | Kế hoạch Nava | 1953 – 1954 | Đông Dương |
| TOPIC_DONG_XUAN_1953_1954 | Tiến công chiến lược Đông–Xuân 1953–1954 | 12/1953 – 04/1954 | Tây Bắc, Trung–Hạ Lào, Bắc Tây Nguyên |
| TOPIC_DIEN_BIEN_PHU_1954 | Chiến dịch Điện Biên Phủ | 13/03/1954 – 07/05/1954 | Điện Biên Phủ |
| TOPIC_GIONEVO_1954 | Hiệp định Giơnevơ về Đông Dương | 21/07/1954 | Giơnevơ (Thụy Sĩ) |

### Chủ đề thời kỳ 2
| code | title | event_date | location |
|---|---|---|---|
| TOPIC_DONG_KHOI_1959_1960 | Phong trào Đồng khởi | 1959 – 1960 | Miền Nam (Bến Tre tiêu biểu) |
| TOPIC_CHIEN_TRANH_DAC_BIET_1961_1965 | Chiến tranh đặc biệt của Mỹ | 1961 – 1965 | Miền Nam |
| TOPIC_AP_BAC_1963 | Chiến thắng Ấp Bắc | 02/01/1963 | Ấp Bắc, Mỹ Tho |
| TOPIC_CHIEN_TRANH_CUC_BO_1965_1968 | Chiến tranh cục bộ của Mỹ | 1965 – 1968 | Miền Nam |
| TOPIC_MAU_THAN_1968 | Tổng tiến công và nổi dậy Tết Mậu Thân 1968 | 01/1968 – 09/1968 | Miền Nam |
| TOPIC_VIET_NAM_HOA_1969_1973 | Việt Nam hóa chiến tranh | 1969 – 1973 | Miền Nam, Đông Dương |
| TOPIC_PARI_1973 | Hiệp định Pari về Việt Nam | 27/01/1973 | Pari (Pháp) |
| TOPIC_MUA_XUAN_1975 | Tổng tiến công và nổi dậy mùa Xuân 1975 | 04/03/1975 – 30/04/1975 | Tây Nguyên, Huế–Đà Nẵng, Sài Gòn |

### Cạnh (15)
| # | source | target | relation_type |
|---|---|---|---|
| 1 | CM_THANG_TAM_1945 | TOAN_QUOC_KHANG_CHIEN_1946 | CAUSAL |
| 2 | TOAN_QUOC_KHANG_CHIEN_1946 | VIET_BAC_1947 | CHRONOLOGICAL |
| 3 | VIET_BAC_1947 | BIEN_GIOI_1950 | CHRONOLOGICAL |
| 4 | BIEN_GIOI_1950 | KE_HOACH_NAVA_1953 | CAUSAL |
| 5 | KE_HOACH_NAVA_1953 | DONG_XUAN_1953_1954 | CAUSAL |
| 6 | KE_HOACH_NAVA_1953 | DIEN_BIEN_PHU_1954 | CAUSAL |
| 7 | DONG_XUAN_1953_1954 | DIEN_BIEN_PHU_1954 | PREREQUISITE |
| 8 | DIEN_BIEN_PHU_1954 | GIONEVO_1954 | CAUSAL |
| 9 | DONG_KHOI_1959_1960 | CHIEN_TRANH_DAC_BIET_1961_1965 | CAUSAL |
| 10 | CHIEN_TRANH_DAC_BIET_1961_1965 | AP_BAC_1963 | PREREQUISITE |
| 11 | CHIEN_TRANH_DAC_BIET_1961_1965 | CHIEN_TRANH_CUC_BO_1965_1968 | CAUSAL |
| 12 | CHIEN_TRANH_CUC_BO_1965_1968 | MAU_THAN_1968 | CAUSAL |
| 13 | MAU_THAN_1968 | VIET_NAM_HOA_1969_1973 | CAUSAL |
| 14 | VIET_NAM_HOA_1969_1973 | PARI_1973 | CAUSAL |
| 15 | PARI_1973 | MUA_XUAN_1975 | PREREQUISITE |

(Trong bảng cạnh, ghi tắt phần sau `TOPIC_`. `min_mastery_required` mặc định 0.60. `description` là một câu giải thích mối liên hệ.)

### Quy tắc viết nội dung
- `summary`: 3–5 ý then chốt. `content_markdown`: đủ 3 mục **Bối cảnh và nguyên nhân**, **Diễn biến chính**, **Kết quả và ý nghĩa**, bám kiến thức Sách giáo khoa Lịch sử phổ thông.
- Chỉ dùng sự kiện, mốc thời gian, số liệu mà agent chắc chắn đúng. Không bịa số liệu. Chỗ không chắc thì viết khái quát hoặc bỏ.
- Mỗi thời kỳ bố trí tọa độ `coordinate_x/y` từ trái sang phải theo thời gian, các nhánh song song nằm ở hàng khác nhau, không để node chồng lên nhau.
- Nội dung do AI soạn, **cần giáo viên hoặc người phụ trách thẩm định** trước khi dùng thật.

## 7. Quy tắc chung
- **Quyền:** chỉ vai trò TEACHER được ghi. STUDENT chỉ đọc. Vai trò hiện tại lấy từ cơ chế auth/shell sẵn có, không tự dựng đăng nhập mới.
- **DAG:** mỗi lần tạo hoặc sửa cạnh phải kiểm tra chu trình bằng DFS. Chỉ kiểm tra chu trình.
- **Xóa:** không xóa dây chuyền. Thời kỳ còn chủ đề thì từ chối, chủ đề còn cạnh thì từ chối (409).
- **Status:** validation hoặc chu trình `422`; trùng `409`; xóa còn dependency `409`; không tìm thấy `404`; không đủ quyền `403`.

## 8. File trọng tâm
```
packages/shared-types/index.ts            # TypeScript interfaces
packages/shared-api/                      # dữ liệu JSON + API client + store
apps/mfe-portal/src/KnowledgeMapPage.tsx  # bản đồ tri thức
apps/mfe-portal/src/LessonDetailPage.tsx  # trang bài học
apps/mfe-teacher/src/TeacherApp.tsx       # trình biên soạn
```

## 9. Thứ tự làm (từng bước nhỏ, xong bước nào dừng lại báo)
1. Types và lớp API client (chưa sửa giao diện).
2. Dữ liệu JSON: 2 thời kỳ, 16 chủ đề, 15 cạnh, có nội dung đầy đủ.
3. Portal: Bản đồ tri thức.
4. Portal: Trang Bài học.
5. Teacher: khung Editor và canvas.
6. Teacher: form Thời kỳ và Chủ đề.
7. Teacher: kéo thả lưu tọa độ.
8. Teacher: quản lý quan hệ.

## 10. Tiêu chí hoàn thành
- Không còn dữ liệu hardcode trong component.
- Portal vẽ đúng 2 đồ thị (8 chủ đề mỗi thời kỳ, 8 và 7 cạnh) và trang bài học hiển thị đúng nội dung theo `topicId`.
- Editor: CRUD thời kỳ, chủ đề, cạnh hoạt động; tạo cạnh gây chu trình bị từ chối (422); xóa còn dependency bị từ chối (409); kéo thả xong tải lại vẫn giữ vị trí.
- `tsc --noEmit` không lỗi.
