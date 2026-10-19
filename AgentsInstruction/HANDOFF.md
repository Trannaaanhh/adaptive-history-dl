# HANDOFF: Module 2 (frontend), tiếp tục từ bước 3

## Đọc trước
`AgentsInstruction/overview.md` → `api-contract.md` → `portal.md` → `teacher.md` (mâu thuẫn thì `overview.md` là chuẩn).
Cách làm: giao từng bước nhỏ, xong dừng lại báo cáo ngắn (đã sửa file nào, chạy kiểm tra gì). Không làm lan sang bước khác, không mở rộng phạm vi, không xây backend hay server.

## Tiến độ
| Bước | Nội dung | Trạng thái |
|---|---|---|
| 1 | Types + API client (`shared-types`, `shared-api`) | Xong |
| 2A | Dữ liệu thời kỳ 1 (8 chủ đề, 8 cạnh) | Xong |
| 2A-sửa | Chỉnh nội dung Nava, Đông–Xuân, Giơnevơ, Điện Biên Phủ | Xong |
| 2B | Dữ liệu thời kỳ 2 (8 chủ đề, 7 cạnh) | Xong |
| 3 | Portal: bản đồ tri thức | **Dở, bị ngắt khi mới bắt đầu** |
| 4 | Portal: trang bài học | Chưa |
| 5–8 | Teacher: khung và canvas, form, kéo thả, quan hệ | Chưa |

## Hiện trạng code
- `packages/shared-types/index.ts`: đã có kiểu mới (`Period`, `GraphNode`, `GraphEdge`, `KnowledgeGraph`, `TopicDetail`, `ApiError`), giữ kiểu cũ cho module khác.
- `packages/shared-api/`: `client.ts`, `store.ts`, `data/periods.json`, `topics.json`, `relations.json` (2 thời kỳ, 16 chủ đề, 15 cạnh). Đã kiểm tra bằng script: 8/8 và 8/7 nodes/edges theo thời kỳ, 16/15 toàn bộ, chu trình và tự nối trả 422, trùng và xóa còn dependency trả 409, STUDENT ghi trả 403, reset hoạt động.
- Chưa có app nào import `@adaptive-history/shared-api`.

## Việc đầu tiên khi tiếp tục
Bước 3 bị ngắt giữa chừng, chưa rõ đã sửa file nào. Chạy `git status` và `git diff` để xem `apps/mfe-portal` (nhất là `KnowledgeMapPage.tsx`) có bị sửa dở không. Nếu có thì báo lại và **hỏi người dùng trước khi hoàn tác hoặc ghi đè**.

## Lưu ý kỹ thuật
- Typecheck: `npm run typecheck --workspaces --if-present` (repo không có `tsconfig.json` ở gốc nên `npx tsc --noEmit` không chạy được).
- **Vai trò:** client có `setCurrentRole` / `setRoleProvider`, mặc định `STUDENT`. Shell đang giữ state vai trò riêng (`useState('STUDENT')`, nút đổi vai trò demo) và chưa nối với client. Cần nối ở bước giao diện. Nếu shell và các MFE build riêng, khai báo `shared-api` là shared singleton trong Module Federation, nếu không vai trò ở shell sẽ không tới được client trong MFE.
- `packages/shared-api/.tmp-check/` là output tạm của script kiểm tra, từng xuất hiện trong diff. Không commit, kiểm tra `.gitignore`.
- `package-lock.json` đã bị sửa từ trước và chưa có `shared-api`. Chạy `npm install` rồi xem diff, chỉ giữ nếu nó chỉ thêm workspace mới.
- Không sửa `apps/shell` và `packages/shared-api` khi chưa cần. Cần sửa thì báo trước.
- Component chỉ gọi hàm trong API client, không đọc JSON hoặc `localStorage` trực tiếp.
- Cổng chạy: shell `localhost:3000`, portal 3001, teacher 3002. Mở đúng tab của màn đang làm và bật Sharing with Agent. Chuẩn giao diện là Figma, `portal.md` và `teacher.md`, không phải giao diện hiện tại.
- Bước 3, 4, 5 cần ảnh Figma đính kèm.

## Nội dung lịch sử cần người thẩm định
Nội dung do AI soạn. Cần đối chiếu SGK Lịch sử 12: Kế hoạch Nava, Đông–Xuân 1953–1954, Hiệp định Giơnevơ, Điện Biên Phủ, và toàn bộ thời kỳ 2 (Đồng khởi, Ấp Bắc, Mậu Thân, Pari, mùa Xuân 1975).

## Việc còn lại (mỗi việc một prompt)
**Bước 3** (kèm ảnh Figma bản đồ): theo `portal.md`, sửa `apps/mfe-portal/src/KnowledgeMapPage.tsx`: xóa dữ liệu hardcode (`resistance`, `reunification`, `connections`), dùng `listPeriods` và `getGraph({ period_id })`, vẽ bằng React Flow theo `coordinate_x/y`, cạnh có mũi tên, click node chuyển sang bài học với `topicId`, chừa chỗ cho màu node, có Loading/Error/Empty. Nối `shared-api` vào portal ở mức tối thiểu. Kiểm tra trên trình duyệt: 2 thời kỳ vẽ đúng 8/8 và 8/7.

**Bước 4** (kèm ảnh Figma "Bài học Điện Biên Phủ"): sửa `LessonDetailPage.tsx`: xóa nội dung hardcode, `getTopic(topicId)`, render `content_markdown` bằng `react-markdown`, cột BÀI LIÊN QUAN lấy từ cạnh của `getGraph`. Phần "mức độ hiểu bài" và nút CAT để ô tạm. Không có `topicId` hoặc 404 thì hiện trạng thái rỗng kèm nút quay lại.

**Bước 5** (kèm ảnh Figma Editor): theo `teacher.md`, làm khung Editor trong `apps/mfe-teacher/src/TeacherApp.tsx`: chọn thời kỳ, danh sách chủ đề, canvas React Flow, thanh công cụ. Nối vai trò shell với client. Chưa làm form, kéo thả, quan hệ.

**Bước 6:** form CRUD Thời kỳ (6 trường) và Chủ đề (có Markdown Live Preview), xử lý lỗi theo bảng status trong `teacher.md`.

**Bước 7:** `onNodeDragStop` gọi `updateTopicPosition`, F5 vẫn giữ vị trí.

**Bước 8:** form nối cạnh (3 loại quan hệ, `min_mastery_required` mặc định 0.60, `description`), chặn tự nối, bảng cạnh kèm nút xóa, lỗi đỏ khi 422 chu trình, thông báo khi 409.

**Kiểm tra cuối (không sửa code):** đối chiếu `overview.md` mục 10 và `api-contract.md`, chạy typecheck, báo PASS/WARNING/FAIL. Kiểm tra còn hardcode không, component có đọc JSON hoặc `localStorage` trực tiếp không, node `getGraph` có đúng 6 trường không, chu trình và tự nối có 422 không, xóa còn dependency có 409 không.

## Prompt mở đầu cho agent mới
```
Repo này chỉ có frontend. Đọc AgentsInstruction/HANDOFF.md, rồi overview.md, api-contract.md, portal.md, teacher.md. Mâu thuẫn thì overview.md là chuẩn, rồi tới api-contract.md. Mình giao từng bước nhỏ, xong bước nào dừng lại báo cáo ngắn. Không làm lan sang bước khác, không mở rộng phạm vi, không xây backend hay server. Việc đầu tiên: chạy git status và git diff, cho mình biết bước 3 đã để lại thay đổi nào trong apps/mfe-portal, chưa sửa gì.
```
