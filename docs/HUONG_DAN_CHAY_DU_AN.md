# Hướng dẫn chạy dự án Adaptive History DL

> **Sau triển khai mã Tuần 8 (02/11/2026):** đã bổ sung migration `0020_visual_assets` và ba bảng riêng cho kho ảnh/vector/mapping; các số liệu schema 0019 bên dưới là snapshot đầu đợt. Không nạp ảnh hoặc thay checkpoint KT của DB chính. Scanner cần model ảnh Kaggle và metadata được duyệt; [hướng dẫn và nghiệm thu](TUAN_8_QUET_ANH_TRUC_TIEP_VA_KAGGLE.md).


Cập nhật 02/11/2026. [Hiện trạng và bằng chứng](HIEN_TRANG_HE_THONG_2026_11_02.md) · [schema hiện hành](CSDL_HIEN_HANH_2026_11_02.md). Database chính đang ở `0019_registration_channels`; số liệu của các lần nghiệm thu trước không phải snapshot hiện tại. Không sao chép đè `.env` đã có. Chưa có nghiệm thu cloud.

## Yêu cầu

Docker Desktop đang chạy, Node.js và npm cho phát triển frontend, Python 3.11+ cho công cụ seed. Chạy các lệnh tại thư mục gốc repository. Giữ `.env` riêng trên máy; `.env.example` là mẫu cấu hình.

## Khởi động Docker

```powershell
if (-not (Test-Path -LiteralPath .env)) { Copy-Item .env.example .env }
docker compose up -d --build
docker compose ps
```

Docker Compose gồm PostgreSQL, Redis, Core API, AI Engine, Celery worker, Celery beat, Shell và ba MFE. Truy cập Shell `http://localhost:3000`, Portal `:3001`, Teacher `:3002`, Admin `:3003`, Core Swagger `http://localhost:8000/api/v1/docs`, AI Swagger `http://localhost:8001/docs`. PostgreSQL trên máy ở `localhost:5433`, Redis ở `localhost:6379`.

Core chạy `alembic upgrade head` khi khởi động. Có thể kiểm tra thủ công:

```powershell
docker compose exec core-service alembic current
docker compose exec postgres psql -U adaptive_admin -d adaptive_history_db -c "SELECT version_num FROM alembic_version"
```

Tại lần đọc 02/11/2026, schema public có 61 bảng ứng dụng, `alembic_version` và `spatial_ref_sys` (63 BASE TABLE). View PostGIS không tính là bảng ứng dụng. Danh sách cột/FK và chuỗi migration ở [schema hiện hành](CSDL_HIEN_HANH_2026_11_02.md). Không downgrade để quay về schema 26 bảng ban đầu.

## Seed và kiểm tra dữ liệu

```powershell
python backend/scripts/seed_database.py --validate
python backend/scripts/seed_database.py --validate --release
python backend/scripts/seed_database.py --export-sql backend/data/seed/seed_data.sql
docker compose exec core-service python /workspace/backend/scripts/seed_database.py --apply
```

Kết quả seed nguồn ở lần nghiệm thu đã lưu: `--validate` qua với 2 thời kỳ, 16 chủ đề, 15 cạnh, 20 câu/80 phương án, 4 hiện vật, 4 nhân vật. `--release` chưa đạt ở lần kiểm tra đó do nguồn câu hỏi và số lượng chưa đạt. Lệnh `--apply` chạy trong transaction, giữ ID và không ghi đè bản ghi hiện có. Trên database kiểm thử mới `adaptive_history_fresh_week6_test`, lần nạp đầu thêm 144 bản ghi và lần hai thêm 0. Cả ba vai trò đăng nhập thành công qua API của database này. Database dự án hiện hữu không được đặt lại mật khẩu. Đây là công cụ nạp nguồn seed, không phải quy trình bắt đầu học của người dùng; không chạy lại chỉ để làm dashboard có dữ liệu. Dữ liệu DB chính khác dữ liệu seed nguồn.

## Frontend local

```powershell
npm ci
npm run dev
```

Lệnh này chạy Shell và ba MFE theo script workspace. Kiểm tra build bằng `npm run typecheck` và `npm run build`. Nếu cần chỉ chạy một phân hệ, dùng `npm run dev:shell`, `npm run dev:portal`, `npm run dev:teacher` hoặc `npm run dev:admin` trong các terminal riêng.

## Sao lưu và phục hồi kiểm thử

Ví dụ dưới đây tạo backup dạng custom và phục hồi vào **database riêng**. Dùng tên file mới cho mỗi lần sao lưu. Không xóa volume PostgreSQL.

```powershell
New-Item -ItemType Directory -Path backend/data/backups -Force
docker exec adaptive-history-postgres-1 pg_dump -U adaptive_admin -d adaptive_history_db -Fc -f /tmp/pre_restore_check.dump
docker cp adaptive-history-postgres-1:/tmp/pre_restore_check.dump backend/data/backups/pre_restore_check.dump
docker exec adaptive-history-postgres-1 createdb -U adaptive_admin adaptive_history_restore_check
docker cp backend/data/backups/pre_restore_check.dump adaptive-history-postgres-1:/tmp/pre_restore_check.dump
docker exec adaptive-history-postgres-1 pg_restore -U adaptive_admin -d adaptive_history_restore_check --no-owner --no-acl /tmp/pre_restore_check.dump
docker exec adaptive-history-postgres-1 psql -U adaptive_admin -d adaptive_history_restore_check -c "SELECT version_num FROM alembic_version"
```

Nếu tên database kiểm thử đã tồn tại, chọn tên khác thay vì ghi đè. Backup đã kiểm chứng ngày 27/10/2026 nằm trong `backend/data/backups/pre_week6_20261027.dump` và được loại khỏi Git.

## Kiểm tra dịch vụ

```powershell
Invoke-RestMethod http://localhost:8000/ready
Invoke-RestMethod http://localhost:8001/ready
Invoke-RestMethod http://localhost:8001/kt/model-info
python -m unittest discover -s backend/services/ai-engine/tests -v
```

Core `/ready` kiểm tra PostgreSQL và Redis; AI `/ready` kiểm tra IRT và khả năng tải checkpoint KT. API dự đoán mastery cần ít nhất một interaction có chủ đề hợp lệ. Service hiện dùng `best_model.pt` thử nghiệm: validation AUC khoảng 0,712950, test AUC 0,695943, nguồn dữ liệu chưa xác minh; Tuần 6 vẫn chưa đạt ngưỡng AUC 0,75 đã chốt. Hướng dẫn train Kaggle ở `backend/services/ai-engine/training/README.md`.

## Tài khoản và chuẩn bị nghiệp vụ

Vai trò tài khoản: STUDENT/TEACHER/PARENT/ADMIN. Sáu không gian: học sinh, bộ môn, chủ nhiệm, tổ trưởng, phụ huynh, quản trị. Bộ seed ban đầu chỉ có ba vai trò mẫu; không dùng nó làm danh sách actor hiện hành. Mật khẩu khởi tạo nằm trong file riêng được người quản lý giữ, không nhúng vào frontend hoặc tài liệu. Seed lại không đặt lại mật khẩu.

Lớp 12A1 có 20 học sinh theo công cụ khởi tạo riêng; snapshot ngày 02/11 có tổng 30 tài khoản và bộ sách lớp `EXTENDED` (Tài liệu bổ trợ). [Biên bản seed](SEED_LOP_12A1_2026_2027.md) giữ số liệu tại thời điểm seed; đăng ký/OTP cần kênh liên hệ thật. [Hướng dẫn người dùng](HUONG_DAN_SU_DUNG_TRUONG_LOP.md).

Trước khi học: admin cấu hình/phân công lớp → giáo viên nạp nguồn và gửi duyệt → admin duyệt nguồn/câu đủ điều kiện → giao bài hoặc mở thư viện/CAT theo scope. Snapshot DB chính có 0 APPROVED, 0 interaction/mastery/bài giao; không dùng PASS fixture để suy rằng CAT chính đã đủ câu.

## Kiểm thử an toàn

Các kết quả `docs/*results.json` ghi môi trường và lần nghiệm thu cụ thể. Bộ account mock OTP, bộ workflow có lần gọi Gemini thật riêng. Các script fixture phải dùng DB kiểm thử có tiền tố mà chính script chấp nhận; không sửa guard để trỏ vào DB chính. Browser test thường thay trạng thái fixture nên cần fixture mới tương ứng. Harness OTP cổng 8012 là công cụ test, không triển khai công khai. Đợt đồng bộ tài liệu 02/11 chỉ đọc readiness/metadata/DB, không chạy lại bộ E2E.

## Duyệt học liệu

Admin → Duyệt học liệu: danh sách thu gọn, tìm/lọc/phân trang; chọn từng hoặc tất cả kết quả đang lọc, xác nhận snapshot xuyên trang. Nhận xét riêng/chung không bắt buộc, tối đa 4.000 ký tự. Lô tối đa 200 ID/request, giao diện chia lô tuần tự; giữ mục lỗi để retry, không tạo audit trùng. Bản PRIVATE vẫn cần giáo viên gửi duyệt; câu gắn nguồn chưa xuất bản vẫn bị chặn. [Biên bản và API](DUYET_HOC_LIEU_HANG_LOAT_2026_11_02.md).

## Tuần 7: bản đồ và gợi ý sau CAT

Học sinh hoàn thành CAT sẽ được chuyển sang kết quả; giao diện chờ cập nhật mastery mỗi giây trong tối đa 15 giây rồi hiện gợi ý. Nút thử lại gửi lại tác vụ cho phiên thuộc chính học sinh. Giáo viên chọn lớp trong trang báo cáo để xem heatmap 16 chủ đề, lọc học sinh cần hỗ trợ và xuất CSV. Chủ đề hoặc học sinh chưa được đánh giá luôn hiển thị trạng thái chưa có điểm.

API chính: `/api/v1/recommendation/path`, `/api/v1/recommendation/retry`, `/api/v1/topics/graph-with-mastery`, `/api/v1/teacher/overview`. Lệnh kiểm tra, database nghiệm thu riêng, ảnh và các giới hạn được ghi trong [biên bản Tuần 7](TUAN_7_GOI_Y_HOC_TAP_THICH_UNG.md).

## Kế hoạch cloud đã chọn

Bốn project frontend Vercel; Core, AI, Worker, Beat Render Free; Redis Render Key Value; PostgreSQL Supabase. Docker máy cá nhân chỉ build/test sau khi triển khai cloud hoàn tất. Hiện chưa có cấu hình/URL cloud được nghiệm thu; không dùng hostname Compose như `postgres`/`redis`/`ai-engine` làm URL cloud.

Trước triển khai cần sửa frontend API/federation env, cổng PORT, CORS/HTTPS, TLS/pool database, secrets production, migration riêng và vòng đời Worker/Beat. Render Free không có loại Background Worker Free; đóng gói Web Service cần kiểm tra HTTP và process thật. Bốn service cùng hạn mức giờ Free; ping không biến thành cam kết chạy 24/7. Không đưa DB URL, JWT secret hoặc Gemini key vào biến VITE_.
