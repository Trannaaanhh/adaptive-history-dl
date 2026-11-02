# Tuần 9 — Trợ lý hội thoại cho giáo viên và học sinh

Cập nhật **02/11/2026**, phạm vi Docker local. Đã triển khai chat chữ, Gemini Live, công cụ nghiệp vụ, xác nhận bằng lời, sinh nháp qua Celery và bài kiểm tra có thời lượng do server quản lý. Migration mới: `0021_assistant_realtime`.

**Chưa nghiệm thu DoD realtime toàn phần:** thiếu 30 lượt nói bằng microphone vật lý desktop/mobile, p95 từ lúc dứt câu đến audio đầu tiên và video giao bài hoàn toàn bằng lời. Smoke Gemini thật đã có input text ra audio/tool-call và audio tổng hợp được nhận dạng thành câu xác nhận rồi commit bài; chưa thay thử microphone thật. Không dùng kết quả Tuần 9 để công nhận AUC Tuần 6 hoặc model ảnh Tuần 8.

## 1. Giáo viên sử dụng

1. Đăng nhập, chọn không gian **Giáo viên bộ môn → Trợ lý**. Bài tập/Học liệu cũng có nút mở trợ lý.
2. Bấm **Bắt đầu nói chuyện** và cấp quyền mic. Sau đó nói từng yêu cầu, có thể ngắt lời. Có chat chữ dự phòng. Âm thanh được gửi tới Google Gemini qua backend; browser không giữ API key.
3. Ví dụ: “Cho tôi biết lớp được phân công”; “Tạo đề 10 câu, 15 phút về Điện Biên Phủ cho lớp 12A1”. AI tìm ID thật và hỏi lại khi mơ hồ; không tự thay chủ đề, lớp hoặc số câu.
4. Với ngân hàng đủ điều kiện, AI đọc bản xem trước: tên bài, lớp/năm học, số câu, thời lượng, số học sinh và hạn nộp nếu có. Hạn nộp không yêu cầu thì không tự đặt.
5. Nói/gõ **Đồng ý giao** để giao thật, **Hủy** để bỏ. Xác nhận có hạn 5 phút; câu hỏi/thành viên thay đổi phải chuẩn bị lại. Gửi lặp không tạo bài trùng.
6. Thiếu câu thì đề nghị giảm số lượng hoặc tạo nháp từ nguồn mình sở hữu. Sinh mới tối đa 40 câu/lượt theo giới hạn Document Studio; giao từ ngân hàng tối đa 100 câu. Tác vụ chạy nền, không tự giả thành công.
7. Yêu cầu đọc/sửa câu nháp cụ thể để rà soát bằng hội thoại. Nguồn, bốn phương án/một đáp án và lời giải vẫn được kiểm tra.
8. Yêu cầu gửi nháp, nghe bản rà soát rồi nói **Đồng ý gửi duyệt**. Câu mới lưu `TEACHER_APPROVED`, inactive; không tự APPROVED dù nguồn đã xuất bản. Chờ admin duyệt nguồn/câu theo quy trình hiện có.
9. Sau duyệt, yêu cầu chuẩn bị giao đề đó và xác nhận lại. Không tự giao khi admin vừa duyệt hoặc giáo viên rời cuộc gọi.
10. Có thể tra cứu bài đã giao, tiến độ nộp và báo cáo lớp được phân công. Không có công cụ tự duyệt nguồn, sửa điểm chính thức, đổi quyền hoặc xóa bài.

Đây là trợ lý thực thi công cụ nghiệp vụ, không điều khiển chuột/bàn phím máy tính. Người dùng vẫn cần mở mic/cấp quyền lần đầu. Lời AI nói không thay thẻ kết quả commit từ backend.

## 2. Học sinh sử dụng

- Mở **Trợ lý**, hỏi bài chưa nộp, hạn nộp, thông báo và nội dung cần ôn. Dữ liệu lấy từ tài khoản/lớp của mình.
- Yêu cầu mở bài được giao hoặc học liệu đã xuất bản, giải thích/tóm tắt theo nguồn. Mở bài chưa tự bắt đầu đồng hồ; học sinh tự làm và nộp bài.
- Gợi ý ôn lấy từ API Tuần 7, giữ nhãn mô hình thử nghiệm; chưa đánh giá không phải điểm 0.
- Yêu cầu ghi chú rồi nói **Đồng ý lưu**; không có công cụ làm/nộp bài hộ.
- Khi có CAT hoặc bài kiểm tra đang bắt đầu, realtime bị chặn/đóng; chat chữ trả nhiệm vụ/thời gian bằng quy tắc server và không gọi model giải bài. Áp dụng cả khi mở tab khác.
- Giáo viên tắt chatbot thì server từ chối. Hiện dùng quy tắc bảo thủ: một lớp hoạt động tắt chatbot sẽ chặn trợ lý của tài khoản, không cho né bằng đổi lớp trong menu.

## 3. Thời lượng thật và dữ liệu

Form và trợ lý dùng chung service tạo bài. `duration_minutes` tùy chọn 1–180; `due_at` tùy chọn ISO8601 có múi giờ và ở tương lai. Bài cũ không thời lượng giữ hành vi hiện tại.

Bài có thời lượng giấu câu trước khi bắt đầu. Start lần đầu lưu thời điểm và deadline bằng min(start + thời lượng, hạn nộp nếu có). Reload/tab khác không đặt lại giờ. Đáp án tự lưu tuần tự và báo lưu lỗi; hết giờ server chốt đáp án đã lưu, câu chưa trả lời tính chưa đúng. Worker/Beat quét mỗi 10 giây; GET bài cũng kiểm tra hạn. UI có thể cập nhật sau một khoảng poll, điểm tính theo deadline server.

Migration thêm hai bảng assistant session/task và các cột thời lượng/attempt. Không thay checkpoint KT. DB chính tại lần kiểm tra sau nâng vẫn có 30 user, 25 câu, 0 assistant task và 0 bài giao; không thêm dữ liệu kỹ thuật vào DB chính. Pool câu chưa đủ điều kiện thì trợ lý phải báo thiếu/chờ duyệt.

## 4. Kiến trúc và interface

```mermaid
flowchart LR
    U[Mic hoặc chat chữ] --> C[Core Assistant Gateway]
    C <--> G[Gemini Live hoặc text]
    C --> T[Công cụ allowlist và kiểm quyền]
    T --> DB[(PostgreSQL)]
    T --> R[Redis và Celery]
    R --> W[Worker sinh nháp qua AI Engine]
    W --> DB
    T --> H[Xác nhận và kiểm lại snapshot]
    H --> A[Bài giao hoặc ghi chú thật]
```

| Interface | Chức năng |
| --- | --- |
| GET `/api/v1/assistant/capabilities` | Cấu hình text/audio, lý do thiếu; configured không là cam kết quota |
| POST `/api/v1/assistant/sessions` | Tạo phiên theo workspace, trả vé một lần |
| POST `/api/v1/assistant/sessions/{id}/ticket` | Vé mới cho phiên còn hiệu lực |
| POST `/api/v1/assistant/sessions/{id}/messages` | Chat chữ, request_id idempotent |
| WS `/api/v1/assistant/live` | PCM16 mono16kHz vào; audio/transcript/result/status ra |
| GET `/api/v1/assistant/tasks/{id}` | Xem tác vụ thuộc mình |
| GET `/api/v1/assistant/sessions/{id}/tasks` | Khôi phục danh sách công việc, kể cả khi provider lỗi |
| DELETE `/api/v1/assistant/sessions/{id}` | Kết thúc phiên, bỏ xác nhận |
| POST `/api/v1/student/quiz-assignments/{id}/start` | Bắt đầu lần đầu, deadline server |
| PUT `/api/v1/student/quiz-assignments/{id}/answers` | Lưu đáp án đang làm; chặn sau deadline |
| POST `/api/v1/teacher/quiz-assignments` | Bổ sung duration_minutes/due_at, tương thích bài cũ |

Core: `src/api/v1/assistant.py`, `src/services/assistant*.py`, `src/services/quiz_assignments.py`, `src/workers/assistant_tasks.py`, model/migration0021. UI: `AssistantPage.tsx`/CSS dùng chung hai MFE, `TimedAssignments.tsx`, menu/route và form giáo viên. Nghiệm thu: `backend/scripts/week9_*`, `scripts/week9-assistant-browser.mjs`.

## 5. Quyền, bảo mật và lỗi

- Kiểm role, workspace, phân công, năm học/lớp, membership, ownership và policy ở backend. Công cụ không chạy SQL/URL/API tùy ý. Model không có tool commit/giao trực tiếp.
- Xác nhận nhận từ user text hoặc input transcription của provider, không từ argument model. Fingerprint bản xem trước kiểm lại câu hỏi/thành viên trước khi ghi.
- Vé WS dùng một lần, hạn 60 giây, gửi trong frame đầu; không đặt JWT dài hạn trong URL. Kiểm Origin/CORS và token_version/trạng thái/quyền trong cuộc gọi. Khóa Redis chặn phiên xử lý trùng.
- `GEMINI_LIVE_MODEL=gemini-3.8-live` đã kiểm tra quyền và gọi thật với tài khoản hiện tại; text dùng GEMINI_MODEL riêng. Không tự đổi model khi hết quota.
- Không lưu audio thô. Transcript/tác vụ gắn user, retention 30 ngày theo session; audit nghiệp vụ giữ riêng. SQL parameter logging mặc định tắt; SQL_ECHO chỉ bật khi debug có kiểm soát.
- Cuộc gọi tối đa 15 phút, idle 90 giây; tắt khi đóng/ẩn tab/rời trang. Ngắt lời dừng audio, không tự hoàn tác việc đã commit. Nối lại khôi phục ngữ cảnh text an toàn, không phát lại thao tác ghi.
- Nguồn được kiểm tra sau chờ provider; nguồn thu hồi không tiếp tục dùng từ lịch sử cho học sinh. Quota/mạng lỗi không tạo kết quả giả; xem bảng công việc trước khi yêu cầu lại.
- Không đưa key lên notebook/frontend/log. Protocol tham chiếu [Gemini Live API](https://ai.google.dev/api/live).

## 6. Bằng chứng và việc còn lại

| Kiểm tra | Kết quả/phạm vi |
| --- | --- |
| Unit | 6 test: xác nhận/không nhận phủ định, role/tool, giới hạn, fingerprint, đáp án |
| API | [14 nhóm PASS](week9-assistant-api-results.json), DB/Redis thật riêng; planner mock |
| Worker | [2 nhóm PASS](week9-worker-results.json), Redis/Celery thật; generator HTTP mock; duplicate không tạo nháp trùng |
| Browser | [9 nhóm PASS](week9-assistant-browser-results.json), mic/Gemini mock; timer/autosave/reload/expiry qua API thật |
| Gemini Live thật | [Audio và tool](week9-live-smoke-results.json), input text kỹ thuật, chưa mic vật lý; một smoke không là p95 |
| Audio xác nhận thật | [PCM → ASR → xác nhận → assignment](week9-voice-confirmation-results.json), giọng tổng hợp kỹ thuật, không lưu audio; chưa mic vật lý |
| WebSocket | [Origin và vé một lần](week9-websocket-auth-results.json), provider được mock riêng cho kiểm thử xác thực |
| Gemini text thật | [Planner → xem trước → xác nhận → assignment](week9-text-live-results.json), câu kỹ thuật DB riêng |
| Hồi quy | 3 test KT và 7 test gợi ý đạt; checkpoint KT giữ nguyên |
| Build | Typecheck workspace, Docker Core/Worker/Beat/Shell/ba MFE; [tổng hợp](week9-test-summary.json) |

Ảnh: [học sinh mobile](week9-ui/student-390.png), [giáo viên mobile](week9-ui/teacher-390.png). Mock mic/provider không là bằng chứng âm thanh vật lý.

Backup trước nâng: `C:/Users/HOME/Downloads/before_week9_20261102.dump`; SHA256 `CFA0F45FEE2568BFF5319C6B08669E16C8AD9200A100EDFD46EDEE818FB96556`. DB test `adaptive_history_phase2_week9_20261102` phục hồi từ fixture riêng rồi nâng migration; không reset hoặc xóa volume chính.

Để chốt DoD: chuẩn bị nguồn/câu hợp lệ cho lớp thật; thu 30 lượt mic vật lý với ngắt lời/tên lớp/mất mạng/quota trên desktop/mobile; đo p95 audio đầu tiên mục tiêu≤3 giây cho lượt thông thường, tách thời gian tạo đề/chờ duyệt; quay và đối chiếu luồng giao bài bằng lời. Đánh giá dẫn chứng/từ chối và điều kiện gửi dữ liệu ra nhà cung cấp trước vận hành thực tế. Cloud/chi phí/quota và các phần Tuần6/8 còn thiếu được nghiệm thu riêng, không cam kết câu trả lời đúng100%.

**Ghi chú kiểm tra phát triển:** đã gặp lượt ASR nhận “Đồng ý sao?” và không giao bài. Đã sửa việc chốt transcript theo turnComplete của protocol hiện hành, thêm gợi ý tiếng Việt; smoke sau đó nhận đúng “Đồng ý giao.” và commit. Đây không là phép đo độ chính xác giọng nói. Phần Cloudinary/LibraryMedia thêm dở đã gỡ theo yêu cầu; migration0022 chưa áp dụng nên không xóa bảng/dữ liệu.

**Kiểm tra bổ sung:** idempotent replay và GET task kiểm lại nguồn/quyền; thay policy làm bỏ ngữ cảnh cũ và đóng Live session. Lease realtime ngắn được gia hạn, giải phóng trước khi trả lỗi provider để tránh khóa tài khoản kéo dài sau ngắt kết nối. Kiểm tra mic vật lý còn cần cả phản hồi loa/echo và tiếng ồn thực tế.

## Bổ sung: giáo viên không cần nhớ tên/mã chủ đề

Bấm **Xem danh sách chủ đề** hoặc hỏi “Có những chủ đề nào?”, “Tôi không biết mã chủ đề”. Trợ lý tự gọi find_topics từ DB, không yêu cầu UUID. Có thể tìm theo từ khóa tên hoặc mã; danh sách có số thứ tự, tên, mã và số câu đủ điều kiện. Mã chỉ để đối chiếu, không bắt buộc phải ghi nhớ.

Có thể bấm **Chọn chủ đề …**, nói/gõ **Chọn số 2**, hoặc chọn bằng tên trong danh sách vừa xem. Giữ lớp/số câu/thời lượng đã trao đổi; nhiều kết quả trùng/mơ hồ thì hỏi lại. Dùng **Xem thêm chủ đề** cho trang tiếp; số thứ tự theo danh sách được trả về, không lấy số đó làm topic ID. Không thấy kết quả thì đổi từ khóa/xem toàn bộ; không tự bịa chủ đề mới. Chủ đề có0 câu đủ điều kiện vẫn tra cứu được nhưng cần nguồn/câu được duyệt trước khi giao.

find_topics nhận query và offset tùy chọn, trả topics(id/code/title/selection_number/eligible_question_count), total, next_offset; tương thích id/title cũ. Không migration, không seed hoặc sửa dữ liệu học liệu. [Kiểm tra DB](topic-discovery-api-results.json), [Gemini thật liệt kê và hiểu lựa chọn số2](topic-discovery-live-results.json), [UI](topic-discovery-browser-results.json). Bộ unit trợ lý sau bổ sung:7 test đạt; workspace typecheck và các image Core/frontend đã build.
