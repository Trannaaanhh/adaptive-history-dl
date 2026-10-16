# HƯỚNG DẪN CÀI ĐẶT & KHỞI CHẠY HỆ THỐNG (DEVELOPER & DEPLOYMENT MANUAL)
*(Cẩm nang Vận hành Đồ án Tốt nghiệp: Hệ thống Học tập Thích ứng Môn Lịch sử Việt Nam - PTIT)*

---

## 📌 MỤC LỤC
1. [Yêu cầu Tiền đề (Prerequisites)](#1-yêu-cầu-tiền-đề-prerequisites)
2. [Cách 1: Khởi chạy 1-Click bằng Docker Compose (Khuyên Dùng)](#2-cách-1-khởi-chạy-1-click-bằng-docker-compose-khuyên-dùng)
3. [Cách 2: Khởi chạy Từng phần phục vụ Lập trình (Hybrid Local Dev)](#3-cách-2-khởi-chạy-từng-phần-phục-vụ-lập-trình-hybrid-local-dev)
4. [Tài khoản Đăng nhập Dùng thử (Demo Accounts)](#4-tài-khoản-đăng-nhập-dùng-thử-demo-accounts)
5. [Hướng dẫn Kết nối CSDL bằng DBeaver / Database Client](#5-hướng-dẫn-kết-nối-csdl-bằng-dbeaver--database-client)
6. [Kịch bản Sao lưu & Khôi phục Dữ liệu (Backup & Restore)](#6-kịch-bản-sao-lưu--khôi-phục-dữ-liệu-backup--restore)
7. [Các Lệnh Thường dùng & Khắc phục Sự cố (Troubleshooting)](#7-các-lệnh-thường-dùng--khắc-phục-sự-cố-troubleshooting)

---

## 1. YÊU CẦU TIỀN ĐỀ (PREREQUISITES)

Trước khi khởi chạy hệ thống, máy tính của bạn cần cài đặt sẵn các công cụ sau:

| Công cụ | Phiên bản Tối thiểu | Mục đích sử dụng |
| :--- | :---: | :--- |
| **Docker Desktop** | $\ge 24.0$ (Bật WSL2 trên Windows) | Đóng gói và chạy toàn bộ CSDL, Redis, Backend và Frontend. |
| **Python** | $\ge 3.11$ | Chạy các script phụ trợ, seed data hoặc chạy backend độc lập. |
| **Node.js & npm** | $\ge 20.0$ | Chạy Frontend Micro-frontends (Vite). |
| **Git** | $\ge 2.30$ | Quản lý mã nguồn nhóm. |

> [!TIP]
> **Người dùng Windows:** Hãy chắc chắn rằng bạn đã bật **WSL 2 (Windows Subsystem for Linux)** trong cài đặt của Docker Desktop (*Settings -> General -> Use the WSL 2 based engine*).

---

## 2. CÁCH 1: KHỞI CHẠY 1-CLICK BẰNG DOCKER COMPOSE (KHUYÊN DÙNG)

Đây là cách chuẩn hóa công nghiệp, đảm bảo cả 3 thành viên trong nhóm và máy chủ Production đều chạy giống hệt nhau 100%.

### Bước 1: Chuẩn bị file cấu hình môi trường
Mở Terminal tại thư mục gốc của dự án (`adaptive-history-dl`), sao chép file cấu hình mẫu `.env.example` thành `.env`:

```powershell
# Trên Windows PowerShell:
Copy-Item .env.example .env

# Trên Linux / macOS:
cp .env.example .env
```

### Bước 2: Khởi chạy toàn bộ hệ thống
Chạy 1 câu lệnh duy nhất:

```powershell
docker compose up -d --build
```

Docker sẽ tự động:
1. Tải và build image CSDL **PostgreSQL 16 tích hợp PostGIS 3.4 và pgvector v0.7.0**.
2. Tự động chạy các kịch bản SQL trong `data/init-scripts/` để tạo **26 bảng dữ liệu** và nạp sẵn **162 bản ghi hạt giống Lịch sử**.
3. Khởi động **Redis 7**, **Celery Worker**, **FastAPI Core Service**, **AI Engine Service** và **Frontend Shell MFE**.

### Bước 3: Kiểm tra trạng thái các Container
```powershell
docker compose ps
```
Nếu thấy cả 6 dịch vụ đều ở trạng thái `running` (hoặc `healthy`) là hệ thống đã hoạt động hoàn hảo!

### 🌐 Danh sách Cổng Dịch vụ Truy cập:
- 🖥️ **Giao diện Người dùng (Frontend Shell Container):** [http://localhost:3000](http://localhost:3000)
- 📘 **Tài liệu Swagger API Core Service:** [http://localhost:8000/docs](http://localhost:8000/docs)
- 🤖 **Tài liệu Swagger API AI Engine Service:** [http://localhost:8001/docs](http://localhost:8001/docs)
- 🗄️ **Cơ sở Dữ liệu PostgreSQL:** `localhost:5432`
- ⚡ **Redis In-Memory Cache:** `localhost:6379`

---

## 3. CÁCH 2: KHỞI CHẠY TỪNG PHẦN PHỤC VỤ LẬP TRÌNH (HYBRID LOCAL DEV)

Cách này phù hợp khi bạn đang viết code (hot-reload), chỉ muốn chạy CSDL bằng Docker, còn Backend và Frontend thì chạy trực tiếp trên máy để sửa code tới đâu ăn ngay tới đó.

### Bước 1: Chỉ bật CSDL và Redis trong Docker
```powershell
docker compose up -d postgres redis
```

### Bước 2: Chạy Core Backend Service (FastAPI :8000)
Mở một cửa sổ Terminal mới:
```powershell
# Đi vào thư mục core-service
cd services/core-service

# Tạo và kích hoạt môi trường ảo Python (khuyến nghị)
python -m venv venv
.\venv\Scripts\activate

# Cài đặt thư viện phụ thuộc
pip install -r requirements.txt

# Khởi chạy server FastAPI ở chế độ reload tự động
uvicorn src.main:app --host 0.0.0.0 --port 8000 --reload
```

### Bước 3: Chạy AI Engine Service (:8001)
Mở cửa sổ Terminal thứ hai:
```powershell
cd services/ai-engine
python -m venv venv
.\venv\Scripts\activate
pip install -r requirements.txt
uvicorn src.main:app --host 0.0.0.0 --port 8001 --reload
```

### Bước 4: Chạy Frontend Shell Container (:3000)
Mở cửa sổ Terminal thứ ba:
```powershell
cd apps/shell
npm install
npm run dev
```
Trình duyệt sẽ mở tại địa chỉ `http://localhost:3000`.

---

## 4. TÀI KHOẢN ĐĂNG NHẬP DÙNG THỬ (DEMO ACCOUNTS)

Hệ thống đã nạp sẵn 3 tài khoản đại diện cho **3 nhóm tác nhân con người** theo đúng tài liệu SRS và phân quyền RBAC:

| Nhóm Người dùng (Actor) | Tên đăng nhập | Mật khẩu mặc định | Vai trò (Role) | Chức năng trải nghiệm |
| :--- | :---: | :---: | :---: | :--- |
| **👤 Học sinh (Student)** | `hocsinh1` | `secret` | `STUDENT` | Xem Cây tri thức đổi màu React Flow, làm bài kiểm tra thích ứng CAT, nhận bài ôn tập 3 phút, quét ảnh camera, chatbot nhân vật. |
| **👨‍🏫 Giáo viên (Teacher)** | `giaovien1` | `secret` | `TEACHER` | Dựng cây sự kiện DAG, quản lý ngân hàng câu hỏi IRT, xem Heatmap độ hiểu bài của lớp, giao bài 1-click. |
| **🛡️ Quản trị viên (Admin)** | `admin` | `secret` | `ADMIN` | Quản lý danh sách tài khoản, phân quyền RBAC, xem nhật ký Audit logs, cấu hình Guardrails chống AI bịa đặt. |

---

## 5. HƯỚNG DẪN KẾT NỐI CSDL BẰNG DBEAVER / DATABASE CLIENT

Nếu bạn muốn xem dữ liệu dạng bảng trực quan bằng chuột (giống Excel):

1. Tải và cài đặt phần mềm miễn phí: **[DBeaver Community](https://dbeaver.io/)** (hoặc dùng extension *Database Client* trong VS Code).
2. Tạo kết nối mới (New Connection) -> Chọn **PostgreSQL**.
3. Điền các thông số kết nối:
   - **Host:** `localhost`
   - **Port:** `5432`
   - **Database:** `adaptive_history_db`
   - **Username:** `adaptive_admin`
   - **Password:** `AdaptiveHistory@2026`
4. Bấm **Test Connection** -> Bấm **Finish**.
5. Bạn sẽ thấy đầy đủ **26 bảng dữ liệu**, bao gồm cả các cột vector `embedding` và cột tọa độ không gian PostGIS `location_geom`.

---

## 6. KỊCH BẢN SAO LƯU & KHÔI PHỤC DỮ LIỆU (BACKUP & RESTORE)

Dự án đã tích hợp sẵn các script sao lưu tự động chỉ với 1 cú click chuột:

### 6.1. Sao lưu CSDL (Backup)
- **Trên Windows PowerShell:**
  ```powershell
  powershell scripts/backup_db.ps1
  ```
  File sao lưu sẽ được xuất tự động vào thư mục `data/backups/backup_YYYYMMDD_HHMMSS.sql`.
- **Trên Linux / Cloud VPS:**
  ```bash
  bash scripts/backup_db.sh
  ```

### 6.2. Khôi phục CSDL từ bản sao lưu (Restore)
Nếu bạn chuyển sang máy tính khác hoặc deploy lên Cloud VPS:
```powershell
docker exec -i adaptive_postgres psql -U adaptive_admin -d adaptive_history_db < data/backups/ten_file_backup.sql
```

---

## 7. CÁC LỆNH THƯỜNG DÙNG & KHẮC PHỤC SỰ CỐ (TROUBLESHOOTING)

### 7.1. Các lệnh Docker thiết yếu
```powershell
# Xem log thời gian thực của một service (ví dụ: core-service)
docker compose logs -f core-service

# Khởi động lại toàn bộ hệ thống
docker compose restart

# Dừng toàn bộ hệ thống (dữ liệu vẫn còn nguyên)
docker compose stop

# Tắt và xóa container (dữ liệu trong volume vẫn còn)
docker compose down

# XÓA HOÀN TOÀN DỮ LIỆU ĐỂ DỰNG LẠI TỪ ĐẦU (Cẩn thận khi dùng)
docker compose down -v
docker compose up -d --build
```

### 7.2. Các lỗi thường gặp & Cách xử lý nhanh

#### ❌ Lỗi 1: Cổng 5432 bị chiếm dụng (Port 5432 is already in use)
- **Nguyên nhân:** Máy tính của bạn trước đây đã cài một bản PostgreSQL Server chạy ngầm dưới dạng Windows Service.
- **Cách khắc phục:**
  1. Mở `services.msc` trên Windows -> Tìm dịch vụ `postgresql-x64-xx` -> Bấm chuột phải chọn **Stop**.
  2. Hoặc đổi cổng host trong file `.env`: Sửa `POSTGRES_PORT=5433` (lúc này Docker sẽ lắng nghe ở cổng 5433, không bị đụng cổng cũ).

#### ❌ Lỗi 2: Docker báo không đủ RAM hoặc đơ máy khi build
- **Khắc phục:** Mở Docker Desktop -> Cài đặt (Settings) -> *Resources* -> Tăng bộ nhớ RAM cấp cho WSL 2 lên tối thiểu **4 GB**.

#### ❌ Lỗi 3: Muốn nạp lại dữ liệu hạt giống (Seed Data)
Nếu bạn vừa chỉnh sửa file `05_questions_and_options.json` và muốn nạp thêm câu hỏi mới vào DB:
```powershell
python scripts/seed_database.py
```
Script sẽ tự động nạp mà không làm mất hay ghi đè các dữ liệu cũ nhờ cơ chế `ON CONFLICT DO NOTHING`.
