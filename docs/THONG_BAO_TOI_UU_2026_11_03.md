# Thông báo: sửa dữ liệu và tối ưu — 03/11/2026

## Hành vi

Chu kỳ đếm 4 giây khi tab hiển thị; dừng khi ẩn; lỗi giãn nhịp 8/16/30/60 giây. Một request đang xử lý, các sự kiện nghiệp vụ được gộp. API đếm trả thêm `revision` ổn định; chỉ thay đổi dữ liệu mới làm tải lại danh sách. Mở chuông giữ trang đã tải gần nhất trong lúc cập nhật/lỗi; không biến lỗi thành trạng thái rỗng.

Core tổng hợp nhiệm vụ và hộp thư bằng CTE PostgreSQL, phân trang SQL và chỉ chọn nghiệp vụ theo vai trò. Không tải toàn bộ lịch sử về Python. Không cache dùng chung giữa tài khoản, mở thông báo luôn kiểm tra ownership/phân công hiện tại. Trạng thái đã đọc và nhiệm vụ chưa xong độc lập.

Bổ sung sự kiện gửi/thẩm định đề dùng chung và yêu cầu/kết quả liên kết phụ huynh trong transaction nghiệp vụ. Intent bền vững và hộp thư cùng transaction; retry bằng outbox không tạo trùng.

## Seed và sửa dữ liệu cũ

`backend/scripts/seed_test_class12.py` đã dùng chung service backfill, không phụ thuộc các JSON seed cũ đã bị xóa. Trên DB trống chỉ bổ sung chủ đề canonical Điện Biên Phủ cần cho fixture; không tạo lại toàn bộ 16 chủ đề. Các topic đang có được giữ nguyên.

```powershell
python backend/scripts/seed_test_class12.py --mode notifications-check --env-file deploy/.env.hybrid.local
python backend/scripts/seed_test_class12.py --mode notifications-backfill --env-file deploy/.env.hybrid.local
```

Repair chỉ phục vụ danh tính cố định của lớp TEST12V1, giữ password/read_at và trạng thái nghiệp vụ. Bỏ qua nhiệm vụ đã hoàn thành, đối chiếu cả business object để không trùng với event key do API phát sinh. Chỉ drain outbox của các tài khoản fixture. Không replay dữ liệu các lớp khác. Phụ huynh seed chỉ nhận thông tin gắn liên kết fixture gốc đã xác minh; liên kết được duyệt về sau không nhận lại thông báo cũ.

Supabase: backup schema public đã thành công tại Downloads trước repair; bổ sung 34 mục thiếu cho 16 tài khoản fixture. Kiểm tra lại `missing_notifications=0`. Không reset tài khoản/điểm/lịch sử đã đọc.

## Kiểm chứng local

- Migration từ database test trống, seed 2 lần không trùng, 16 tài khoản đăng nhập, quyền sở hữu và phạm vi lớp.
- API chuông/lịch sử cho các vai trò, revision ổn định, đọc tất cả vẫn giữ nhiệm vụ pending, từ chối đọc thông báo người khác, mở đúng đích.
- Word đã xuất bản mở được, draft bị chặn; 2 học sinh bắt đầu/nộp bài; tổ trưởng duyệt đề; quyết định liên kết gửi thông báo trong cùng transaction.
- 10.000 thông báo lịch sử, phân trang không trùng, 16 phiên/128 request: p95 237,72 ms, max 374,76 ms trên DB local qua ASGI TestClient. Đây không phải số đo cloud hoặc thời gian cập nhật UI.
- EXPLAIN ANALYZE truy vấn đếm ở lịch sử 10.000: execution 67,176 ms, planning 6,736 ms. Chưa có căn cứ thêm index ngoài index hiện có; không tạo migration chỉ để bổ sung index trùng.
- 7 kiểm tra frontend: lịch 4 giây và revision, backoff, tab ẩn/hủy request, gộp sự kiện, đổi tài khoản, revision mới cùng số lượng.
- Build toàn workspace và image Core/worker/Beat đã thành công. Starlette có cảnh báo deprecation TestClient/httpx, không làm test thất bại.

Lệnh tái lập:

```powershell
node --test scripts/notification-store.test.mjs
python backend/scripts/tests/run_test_class12.py
npm run build
```

Runner chỉ tạo DB local prefix `test_seed12_`; không ghi Supabase. Các DB test được giữ lại để điều tra, không xóa volume.

## Deploy và giới hạn

Trước deploy, production bản cũ: API đếm khoảng 4.751 ms, danh sách khoảng 5.471 ms; chưa có trường revision. Đây là hai mẫu riêng lẻ, không phải p95.

Cần triển khai Core và 4 frontend từ cùng bản sửa; không cần migration schema mới. Core mới tương thích frontend cũ, frontend mới vẫn đọc được Core cũ. Beat phải chạy cùng Supabase/Redis với Render để xử lý các intent bị deferred.

Mục tiêu p95 API <=700 ms và cập nhật UI <=5 giây phải đo riêng trên cloud khi đã warm. Kết quả local không chứng minh production đạt. Thời gian cold start/mất kết nối được ghi riêng; nếu chưa có bằng chứng thì giữ trạng thái chưa nghiệm thu tốc độ production.

## Giới hạn kết nối và worker

Core mặc định giữ tối đa 5 connection (DB_POOL_SIZE=5, DB_MAX_OVERFLOW=0), timeout chờ 20 giây; pool hết chỗ trả 503 có Retry-After thay vì lỗi không rõ. Có thể cấu hình bằng DB_POOL_SIZE/DB_MAX_OVERFLOW/DB_POOL_TIMEOUT. Cần tính tổng connection của Core, worker và các máy trước khi tăng trên Supabase Session Pooler.

Đã phát hiện hai biến Celery trong file hybrid vẫn còn placeholder THAY_PORT, trong khi REDIS_URL thật ping được. Chỉ thay hai placeholder bằng cùng Redis cloud /0 đã cấu hình, giữ TLS kiểm chứng chứng chỉ; không ghi key/URL bí mật vào tài liệu. AI hybrid healthy, worker và Beat running. Production 16 phiên trước khi giới hạn pool có một mẫu HTTP 500; cần đo lại sau deploy giới hạn kết nối, chưa kết luận chắc nguyên nhân khi chưa có log Render tương ứng.

Policy, nhiệm vụ và inbox hiện được tính trong cùng một SQL snapshot, giảm thêm một lượt database cho mỗi lần kiểm tra. Chu kỳ 4 giây tính từ đầu request thành công, tránh cộng dồn thời gian API vào chu kỳ. `/health` trả thêm commit từ RENDER_GIT_COMMIT để phân biệt các bản deploy khi nghiệm thu.
