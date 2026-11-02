# Deploy Vercel + Render + Supabase, AI/Celery chạy Docker local

Ngày chuẩn bị: 02/11/2026. Đây là cấu hình và quy trình triển khai; **chưa có hệ thống cloud được nghiệm thu**.

## 1. Kiến trúc đã chọn

```mermaid
flowchart LR
    U[Trình duyệt HTTPS] --> V[Shell và 3 MFE trên Vercel]
    V --> C[Core API trên Render]
    C --> D[(PostgreSQL Supabase)]
    C --> R[(Redis cloud)]
    C --> T[HTTPS tunnel có token]
    T --> A[Docker AI trên máy cá nhân]
    W[Docker Celery worker trên máy cá nhân] --> R
    W --> D
    W --> A
    B[Docker Celery Beat trên máy cá nhân] --> R
```

Máy cá nhân phải bật, có mạng, Docker và tunnel. Tắt máy sẽ ngừng suy luận, cập nhật mastery và tác vụ nền. Không gọi đây là triển khai hoàn toàn độc lập với máy cá nhân.

Core dùng database và Redis cloud; worker local cũng phải dùng **chính database và Redis đó**. Không nối Core cloud với PostgreSQL/Redis localhost. Không mở cổng PostgreSQL/Redis của máy ra Internet.

PDF/Word trong `TeachingDocument.file_bytes` lưu ở PostgreSQL nên đi cùng dữ liệu chuyển lên Supabase. Kho ảnh `VISUAL_ASSET_DIR` là file local: phần quản lý/trả ảnh cần kho bền vững và đồng bộ riêng; chưa thể coi scanner cloud hoàn chỉnh. Vector và checkpoint cũng chưa đủ điều kiện nghiệm thu Tuần 8.

## 2. Những gì đã chuẩn bị trong repository

- `render.yaml`: một Web Service Core, Docker, healthcheck `/ready`, không tạo dịch vụ trả phí tự động.
- `frontend/apps/*/vercel.json`: build workspace, output `dist`, CORS cho asset federation, không cache `remoteEntry.js`, fallback SPA không nuốt asset bị thiếu.
- `deploy/compose.hybrid.yml`: project Docker riêng gồm AI, worker, Beat; cổng AI local **8011**, không chiếm 8001 của bản local đang chạy.
- `deploy/hybrid.env.example`: mẫu biến môi trường riêng, không có khóa thật.
- Core khởi động theo `$PORT`; shared API client đọc `VITE_CORE_API_URL`; điều hướng về Shell dùng `VITE_SHELL_URL`.
- `AI_REQUIRE_INTERNAL_TOKEN=true`: khóa toàn bộ endpoint AI ngoài `/health`, `/ready` bằng `X-Studio-Token`. Token tối thiểu 32 ký tự; nên dùng chuỗi ngẫu nhiên 64 ký tự. Core/worker gửi token cho cả CAT, KT và model-info.

Không có thay đổi database hoặc seed tự động trong đợt chuẩn bị này.

### Kiểm tra local đã chạy trong đợt chuẩn bị

- `npm run build`: đạt toàn bộ workspace.
- Build thử Shell và Portal với các domain giả `.invalid`: xác nhận URL API/Shell/remote được lấy từ biến môi trường trong bundle, không phụ thuộc biến `process` của trình duyệt. Đây là kiểm tra build, không phải kiểm thử dịch vụ cloud.
- `test_internal_access.py`: 3 test đạt trong container AI đang chạy; chặn request thiếu/sai token, cho phép token đúng, giữ healthcheck và hành vi local khi tắt chế độ tunnel.
- Python compile các file backend thay đổi: đạt.
- Docker Compose hybrid `config --quiet` với env mẫu: đạt. Chưa khởi động stack hybrid bằng credential cloud, chưa build lại image cloud hoặc chạy migration/restore Supabase.
- Còn cảnh báo chunk frontend lớn; ảnh nền giấy khoảng 9,7 MB vẫn là tài nguyên hiện hữu, có thể làm lần tải đầu chậm. Chưa coi đây là nghiệm thu tốc độ trên mạng thực.

## 3. Chuẩn bị Supabase và Redis

1. Tạo project Supabase dành riêng cho ứng dụng. Giữ mật khẩu ở máy/dashboard, không gửi trong chat hoặc Git.
2. Trong Connect, chọn **Session pooler**, cổng 5432, phù hợp mạng IPv4. Sao chép đúng host/user của project. Không chọn Transaction pooler cổng 6543 vì ứng dụng dùng SQLAlchemy/asyncpg prepared statements.
3. Bật SSL; dùng hai URL riêng:

   ```text
   DATABASE_URL=postgresql+asyncpg://USER:ENCODED_PASSWORD@HOST:5432/postgres?ssl=require
   SYNC_DATABASE_URL=postgresql+psycopg2://USER:ENCODED_PASSWORD@HOST:5432/postgres?sslmode=require
   ```

   Password trong URL phải được percent-encode; không thêm `sslmode` vào URL asyncpg. Không dùng Supabase project URL HTTPS thay cho PostgreSQL connection string.
4. Database cần `uuid-ossp`, `vector`, `postgis`; kiểm tra schema chứa extension và `search_path` để cả Core, worker và Alembic dùng được. Migration nền có kiểm tra schema hiện hữu; không dùng `alembic stamp head` để bỏ qua lỗi.
5. Ứng dụng dùng JWT/RBAC của Core, không dùng Supabase Auth. **Tắt Supabase Data API cho project này** nếu không dùng. Không để các bảng tài khoản/bài làm trong public bị truy cập qua REST với quyền mặc định. Nếu cần Data API về sau phải thiết kế grant/RLS riêng trước khi bật. Frontend không nhận database URL hoặc service-role key.
6. Tạo Redis cloud mà cả Render và máy cá nhân truy cập được bằng TLS, ví dụ Render Key Value. Bật thông tin đăng nhập ngoài mạng nội bộ và giới hạn IP theo khả năng dịch vụ. Dùng external `rediss://.../0?ssl_cert_reqs=required` cho cả `REDIS_URL`, `CELERY_BROKER_URL`, `CELERY_RESULT_BACKEND`. Internal hostname của Render không dùng được từ máy cá nhân. Không tắt xác minh TLS.
7. Giới hạn tài nguyên/backup và tính bền vững của gói miễn phí phải kiểm tra trên dashboard. Redis không được coi là nơi lưu duy nhất kết quả học tập.

### Chuyển dữ liệu hiện có

Không seed lại để thay thế 30 tài khoản/lớp/tài liệu hiện có. Trước khi chuyển cần backup local, thử restore trên database riêng, kiểm tra migration, số lượng, password hash, file tài liệu và khóa ngoại.

Chưa tự thực hiện chuyển dữ liệu vì chưa có kết nối Supabase đích. Chọn rõ **chuyển dữ liệu hiện có** hoặc **database trống** trước lần khởi động Core cloud đầu tiên. Không restore mù toàn bộ cluster local vào Supabase (Supabase có schema/role/extension riêng); không dùng `--clean`, không xóa schema/volume hiện hữu. Migration tự chạy trước khi Core phục vụ; migration không tự đưa tài khoản/nội dung local lên cloud.

## 4. Chuẩn bị Docker AI/worker/Beat riêng

Tại thư mục gốc repository, sao chép mẫu:

```powershell
Copy-Item deploy/hybrid.env.example deploy/.env.hybrid.local
```

Sửa `deploy/.env.hybrid.local` bằng editor: hai URL Supabase, ba URL Redis, JWT, token nội bộ và provider đã dùng. Xóa hết placeholder. File này được Git và Docker build context bỏ qua. Không sửa `.env` của bản local để tránh chuyển nhầm dữ liệu.

Tạo hai secret độc lập, chạy lệnh này hai lần và lưu riêng kết quả trong cấu hình bí mật:

```powershell
python -c "import secrets; print(secrets.token_hex(32))"
```

Một chuỗi cho `JWT_SECRET_KEY`, một chuỗi khác cho `STUDIO_INTERNAL_TOKEN`. Copy cùng giá trị tương ứng lên Render. Không đưa secret vào biến `VITE_*`.

Sau khi database cloud đã được di chuyển/migration và xác minh:

```powershell
docker compose --env-file deploy/.env.hybrid.local -f deploy/compose.hybrid.yml config --quiet
docker compose --env-file deploy/.env.hybrid.local -f deploy/compose.hybrid.yml up -d --build
docker compose --env-file deploy/.env.hybrid.local -f deploy/compose.hybrid.yml ps
```

Chỉ chạy một Beat và nhóm worker của môi trường cloud này. Worker local cũ có thể tiếp tục dùng database/Redis local riêng. Không chạy hai Beat cùng queue cloud.

Tạo **Cloudflare named tunnel** có hostname HTTPS ổn định, trỏ tới `http://localhost:8011`. Token tunnel giữ trên máy. Kiểm tra `/kt/model-info` không kèm token trả 401 trước khi sử dụng. Quick Tunnel có thể thử bằng:

```powershell
cloudflared tunnel --url http://localhost:8011
```

Quick Tunnel cần cửa sổ đang chạy và URL đổi sau khi tạo lại; chỉ dùng kiểm tra tạm thời. Điền hostname HTTPS vào Render `AI_ENGINE_URL`, không có đường dẫn endpoint. Không đưa URL tunnel hay token vào frontend. Không tunnel cổng AI 8001 cũ chưa bật bảo vệ. Cloudflare tunnel không tự làm máy luôn bật.

## 5. Deploy Core lên Render

Repository hiện cấu hình remote: https://github.com/nguyenhung2509004-jpg/adaptive-history-dl

Các thay đổi local phải được review, commit và push trước khi Render đọc được. Hiện **chưa commit/push**. Tránh `git add .` vì có nhiều thay đổi ngoài đợt deploy.

1. Render → New → Blueprint → chọn repo/branch chứa thay đổi → dùng `render.yaml`. Đọc lại service/plan trước khi tạo.
2. Nhập toàn bộ biến `sync: false` từ cấu hình riêng. `BACKEND_CORS_ORIGINS` là JSON array các origin HTTPS chính xác của Shell và ba MFE, không có dấu `/` cuối.
3. `AI_ENGINE_URL` là tunnel HTTPS; `STUDIO_INTERNAL_TOKEN` giống Docker AI. Database/Redis giống worker. `ENVIRONMENT=production`, `DEV_ALLOW_DEFAULT_OTP=false`, `SEED_ON_STARTUP=false`, `SQL_ECHO=false`.
4. Thêm `GEMINI_API_KEY`, `GEMINI_MODEL`, `GEMINI_LIVE_MODEL` trong Dashboard nếu dùng trợ lý. Thêm Brevo/SMS theo provider thật để OTP hoạt động. Không có provider thì không tuyên bố email/SMS gửi được.
5. Docker context ở repo root; Dockerfile `backend/services/core-service/Dockerfile`. Bootstrap chạy migration, sau đó Uvicorn lắng nghe `0.0.0.0:$PORT`.
6. Chờ `/ready` trả 200 (database + Redis). `/health` không thay thế readiness. `/ready` Core không chứng minh AI/worker đã hoạt động.
7. Swagger: `https://CORE_HOST/api/v1/docs`. Lấy URL Core để cấu hình Vercel.

Render Free có thể sleep và không cung cấp persistent disk. Không chạy Celery trong web process hoặc dùng cách ping giữ thức để coi là luôn sẵn sàng. Filesystem Core không giữ ảnh upload lâu dài. Gói free không bảo đảm realtime liên tục khi cold start.

## 6. Deploy bốn frontend trên Vercel

Tạo **bốn Vercel projects** cùng repository, Root Directory lần lượt:

| Project | Root Directory | Output |
|---|---|---|
| Portal | `frontend/apps/mfe-portal` | `dist` |
| Teacher | `frontend/apps/mfe-teacher` | `dist` |
| Admin | `frontend/apps/mfe-admin` | `dist` |
| Shell | `frontend/apps/shell` | `dist` |

Bật **Include source files outside of the Root Directory in the Build Step** vì dùng workspace, shared packages và component giữa các app. Framework Vite. Node 22. `vercel.json` cung cấp install/build command; không sửa output thành đường dẫn tính từ repo root.

Biến **Production** cho cả bốn project:

```text
VITE_CORE_API_URL=https://CORE_HOST
VITE_SHELL_URL=https://SHELL_HOST
```

Riêng Shell thêm:

```text
VITE_PORTAL_URL=https://PORTAL_HOST/assets/remoteEntry.js
VITE_TEACHER_URL=https://TEACHER_HOST/assets/remoteEntry.js
VITE_ADMIN_URL=https://ADMIN_HOST/assets/remoteEntry.js
```

Tạo ba remote trước, lấy production domain ổn định; sau đó build Shell. Khi có Shell domain, cập nhật `VITE_SHELL_URL` cho các remote rồi redeploy. Mọi biến `VITE_*` được đóng vào JavaScript lúc build: thay biến phải redeploy.

CORS của remote asset cho phép nạp federation. Không bật Deployment Protection yêu cầu đăng nhập Vercel trên các remote production nếu Shell cần tải JS công khai; bản thân quyền ứng dụng vẫn do Core kiểm soát. Cập nhật `BACKEND_CORS_ORIGINS` trên Render với đủ bốn domain để cả HTTP và Gemini Live WebSocket hoạt động. Preview deployment chưa có trong allowlist sẽ không dùng được API cho đến khi cấu hình chính xác.

Người dùng đăng nhập và sử dụng tại **Shell**. localStorage không chia sẻ giữa các domain Vercel; mở remote độc lập không tự mang phiên đăng nhập của Shell. Không gắn token vào URL để truyền phiên.

## 7. Nghiệm thu sau deploy

1. Mở Core `/ready`, xác nhận database + Redis; kiểm tra migration head thực tế.
2. Mở ba URL `assets/remoteEntry.js`, xác nhận trả JavaScript, có CORS, không trả HTML/404 hay màn hình Vercel Protection.
3. Đăng nhập ba vai trò qua Shell, chuyển đủ phân hệ; Network không gọi localhost. Kiểm tra quyền sở hữu lớp/tài liệu và refresh token.
4. Kiểm tra tài liệu PDF/Word thật đã chuyển lên, upload mới, duyệt nguồn/câu hỏi, đọc bằng tài khoản học sinh. Không duyệt hàng loạt nội dung thật chỉ để test.
5. Gửi task kiểm tra hạ tầng qua Redis cloud, xác nhận worker local nhận/trả; kiểm tra Beat không chạy trùng.
6. CAT hợp lệ → worker cập nhật mastery → bản đồ/gợi ý; giữ nhãn mô hình thử nghiệm. Không có câu phù hợp phải báo thiếu dữ liệu.
7. Trợ lý text/mic trên HTTPS; kiểm tra allowlist origin, tạo preview và xác nhận giao bài. Không dùng câu trả lời mock làm nghiệm thu provider thật.
8. Dừng AI/tunnel có kiểm soát, xác nhận lỗi rõ ràng, không sinh điểm giả; khởi động lại và retry. Không thử mất kết nối trên phiên làm bài thật.
9. Backup/restore Supabase thử trên database riêng; ghi nhận gói miễn phí, cold start và giới hạn ảnh còn lại.

Chưa đánh dấu deploy hoàn tất cho đến khi có URL thực tế và bằng chứng trên. Chuẩn bị cấu hình không đồng nghĩa đã chuyển dữ liệu hoặc xuất bản ứng dụng.

## Khắc phục migration 0006 khi deploy database mới

Lỗi `relation "question_peer_reviews" does not exist` xuất phát từ revision `0006_learning_workflows` từng tạo bảng qua model ORM hiện tại. Model đã có `shared_review_id` của revision 0012, `source_url`/`usage_rights` của 0008 và `duration_minutes` của 0021. Vì vậy replay database trống có thể tạo khóa ngoại trước bảng đích, hoặc tạo cột trước migration sở hữu cột đó.

Đã đóng băng DDL của 0006 ngay trong migration, không import model runtime. Các revision 0008/0012/0021 tiếp tục tạo đúng cột/khóa ngoại của chúng. Không thêm migration sửa dữ liệu, không thay schema các database đã ở head.

Đã chạy regression `backend/scripts/test_clean_migrations.py` trong container Core với một database local riêng `migration_replay_b603fd2f55fe`:

- Upgrade trống → 0005 → 0006: đạt; chưa có bảng/cột của revision tương lai.
- Upgrade → `0021_assistant_realtime`: đạt; khóa ngoại `shared_review_id` trỏ đúng `question_peer_reviews`.
- Upgrade head lần hai: đạt, danh sách bảng và revision không đổi; không seed tài khoản.
- Database kiểm thử được giữ lại; không drop database/volume chính. Chưa xác minh trên Supabase thực tế.

Khi cập nhật GitHub, commit bản sửa 0006 rồi deploy lại cùng database. Alembic dùng transaction PostgreSQL; migration lỗi thông thường được rollback. Không dùng `stamp head`, không tự tạo bảng giả hoặc xóa schema để vượt lỗi. Nếu bảng được tạo thủ công từ trước, cần kiểm tra revision/schema trước khi chạy tiếp.

## Nguồn chính thức (tham khảo)

- Vercel monorepo: https://vercel.com/docs/monorepos
- Render Free: https://render.com/docs/free
- Render Docker: https://render.com/docs/docker
- Supabase kết nối PostgreSQL: https://supabase.com/docs/guides/database/connecting-to-postgres
- Supabase extensions: https://supabase.com/docs/guides/database/extensions
