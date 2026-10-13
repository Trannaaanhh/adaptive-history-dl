# Kiểm tra đăng ký, đăng nhập và giao diện theo role

Các lệnh bên dưới chạy trong PowerShell tại thư mục gốc dự án. Giao diện của ba role được lưu tại `apps/mfe-portal`, `apps/mfe-teacher`, `apps/mfe-admin` và được shell phục vụ cùng tại cổng 3000.

## 1. Cập nhật frontend

```powershell
docker compose up -d --build frontend-shell
docker compose ps
```

Mở `http://localhost:3000/login`.

## 2. Tạo tài khoản demo cho từng role

Chỉ làm bước này trên cơ sở dữ liệu thử nghiệm tại máy cá nhân. Lệnh tạo hoặc đặt lại ba tài khoản `demo_*` với cùng mật khẩu `HistoryDemo2026!`. Không dùng các tài khoản này khi triển khai công khai.

```powershell
Get-Content -Raw -Encoding UTF8 scripts/demo_role_accounts.sql | docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U adaptive_admin -d adaptive_history_db
```

## 3. Kiểm tra đăng ký học sinh

1. Tại trang đăng nhập, chọn **Đăng ký học sinh**.
2. Nhập tên đăng nhập và email chưa tồn tại, mã lớp mẫu `ND-12A1-2026`, mật khẩu ít nhất 8 ký tự gồm chữ và số.
3. Sau thông báo tạo thành công, đăng nhập bằng email hoặc tên đăng nhập vừa tạo.
4. Kiểm tra URL là `/student` và nhìn thấy **Không gian học sinh**. Đăng xuất rồi tải lại trang: không được vào lại giao diện học sinh nếu chưa đăng nhập.

Nếu hiện “Mã lớp không hợp lệ”, chạy script khởi tạo lớp mẫu (chỉ cần một lần):

```powershell
docker compose exec -T postgres psql -v ON_ERROR_STOP=1 -U adaptive_admin -d adaptive_history_db -f /docker-entrypoint-initdb.d/03_auth_demo_classroom.sql
```

## 4. Kiểm tra ba role

Đăng xuất giữa các lần thử. Mật khẩu của ba tài khoản bên dưới là `HistoryDemo2026!`.

| Tên đăng nhập | Kết quả cần thấy |
| --- | --- |
| `demo_student` | URL `/student`, cây tri thức và bài kiểm tra |
| `demo_teacher` | URL `/teacher`, danh sách chủ đề |
| `demo_admin` | URL `/admin`, tài khoản và phân quyền |

Sau mỗi lần đăng nhập, tải lại trang để kiểm tra phiên được khôi phục và vẫn ở đúng role. Thử gõ trực tiếp URL của role khác: shell phải chuyển về URL phù hợp với role đã đăng nhập. Quyền API cũng được kiểm tra ở backend; ví dụ tài khoản học sinh không thể gọi API quản lý tài khoản.
