# Kiểm tra deploy công khai ngày 02/11/2026

Phạm vi: Shell https://history-shell.vercel.app, ba MFE production và Core https://adaptive-history-core1.onrender.com. Kiểm tra trình duyệt chưa đăng nhập, HTTP công khai, CORS, bundle JavaScript và build local. Không đăng nhập bằng tài khoản thật, không seed, không tạo bài làm, không duyệt nội dung hoặc sửa dữ liệu cloud.

## Kết quả đang chạy

| Thành phần | Bằng chứng | Kết luận |
|---|---|---|
| Core `/ready` | HTTP 200, `database=true`, `redis=true` | Đạt tại thời điểm kiểm tra, không phải theo dõi uptime dài hạn |
| Core `/health` | HTTP 200, `environment=development` | Service chạy; cần đặt `ENVIRONMENT=production` trên Render |
| CORS Shell | OPTIONS `/api/v1/auth/login` HTTP 200, allow-origin chính xác `https://history-shell.vercel.app` | Preflight đúng |
| Trang chủ Shell | DOM hiện lỗi không kết nối dịch vụ | Có lỗi sử dụng thực tế |
| API trong bundle Shell | `http://localhost:8000`; không tìm thấy domain Core cloud trong các URL của bundle chính | Sai/mất `VITE_CORE_API_URL` ở lần build Production hiện tại |
| Remote trong bundle Shell | Trỏ domain gốc của Portal/Teacher/Admin, không phải file federation | Sai ba biến remote |
| Ba `assets/remoteEntry.js` production | HTTP 200 JavaScript, CORS `*` | File có tồn tại; lỗi là URL Shell dùng để tải |
| API trong bundle Portal/Admin | Domain Core cloud có dấu `/` cuối | Có nguy cơ tạo `//api/...`; cần chuẩn hóa base URL |
| API đồ thị trong bundle Teacher | Có alias `const ...=import.meta` rồi đọc `.env`, fallback localhost | Lỗi đọc build-time env trong code đồ thị dùng chung |
| `/api/v1/learning/catalog` | HTTP 200, periods/topics/documents đều rỗng, approved_questions=0 | Chưa có học liệu công khai; không thể suy ra số tài khoản từ endpoint này |
| `/api/v1/topics/graph` | HTTP 200, nodes=0, edges=0 | Chưa có đồ thị chủ đề trên cloud |
| `/api/v1/auth/me` không có token | HTTP 401, CORS đúng | Chặn request chưa đăng nhập đúng; chưa xác minh đăng nhập ba vai trò |

Đã mở màn hình đăng nhập và xác nhận hành động mở bản đồ khi chưa đăng nhập đưa người dùng đến đăng nhập. Chưa thể nghiệm thu các luồng có tài khoản khi Shell còn gọi localhost. Không coi việc file remote tải được là bằng chứng toàn bộ nghiệp vụ trong remote chạy được.

## Bản sửa chuẩn bị tại máy

- Shared API base bỏ dấu `/` cuối trước khi nối endpoint.
- API đồ thị, bản đồ và bài học dùng shared API base; bỏ đọc env qua alias `import.meta` và bỏ hướng dẫn localhost trong lỗi đồ thị.
- Hai request quản trị cũ còn hardcode localhost đổi sang shared API base; không thay logic duyệt hoặc cấp quyền.
- `scripts/vercel-build.mjs` kiểm tra cấu hình trước build Vercel: bắt buộc API HTTPS công khai, không có credentials/path endpoint/cổng Render nội bộ; Shell phải có đủ ba URL `/assets/remoteEntry.js`. Chuẩn hóa dấu `/` cuối của API origin.
- Bốn `vercel.json` dùng build wrapper mới. Local `npm run build` vẫn giữ nguyên để phát triển bằng localhost.
- `deploy/vercel.shell.env.example` và `deploy/vercel.remote.env.example` chứa các URL công khai thực tế để import vào Dashboard; không chứa password/API key.

Kiểm thử build wrapper: 6 test đạt. Build wrapper Shell với URL production: đạt. Build toàn workspace sau sửa API client: đạt. Đối chiếu JavaScript build mới của cả bốn app: có domain Core cloud, không còn chuỗi API `http://localhost:8000`; Shell chứa đủ ba URL federation entry đúng. Các bản sửa chưa tự cập nhật Vercel, chưa commit/push.

## Thứ tự khắc phục trên Dashboard

1. Shell Vercel: import file `deploy/vercel.shell.env.example`, chọn đúng môi trường Production. Không đổi tên biến hoặc bỏ tiền tố `VITE_`.
2. Portal/Teacher/Admin Vercel: import `deploy/vercel.remote.env.example` cho từng project.
3. Review và đưa các file code/config mới lên GitHub. Nếu Vercel đang override Build Command trong Dashboard, dùng lệnh tương ứng trong `vercel.json`.
4. Deploy ba remote mới trước, rồi deploy Shell mới. Redeploy phải dùng môi trường đã nhập biến; bản build cũ không tự đọc biến mới.
5. Render: đặt `ENVIRONMENT=production`; giữ CORS đúng bốn domain. Không đổi mật khẩu hoặc reset schema chỉ để sửa cấu hình frontend.
6. Mở Shell bằng phiên mới, kiểm tra trang chủ đọc được catalog và không gọi localhost. Sau đó kiểm tra đăng nhập/phạm vi quyền bằng các tài khoản đã có thực sự trên cloud.
7. Lập đợt chuyển dữ liệu local có backup/restore kiểm thử, hoặc nhập nội dung mới theo quy trình đã chọn. Không seed demo hoặc tự xuất bản để làm dữ liệu trống biến mất.

Chưa đánh dấu deploy hoàn tất: cần cập nhật Vercel, kiểm tra lại bản public và xác minh nghiệp vụ đăng nhập/học liệu/AI/Celery với cấu hình cloud thực tế.
