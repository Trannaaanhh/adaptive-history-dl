# Cổng học tập thích ứng — Hành trình Lịch sử Việt Nam

Đồ án PTIT: React/Vite Module Federation, FastAPI, PostgreSQL/PostGIS/pgvector, Redis/Celery và PyTorch SAKT + GKT.

**Cập nhật 02/11/2026:** [Hiện trạng hệ thống](docs/HIEN_TRANG_HE_THONG_2026_11_02.md) là chỉ mục đối chiếu code, dữ liệu và bằng chứng. Các biên bản cũ giữ ngày/phạm vi lịch sử. Chưa nghiệm thu cloud; mô hình KT tiếp tục là **thử nghiệm**.

## Chạy nhanh bằng Docker local

Chạy ở thư mục gốc repository, có Docker Desktop và file `.env` riêng. Chỉ sao chép mẫu nếu chưa có cấu hình:

```powershell
if (-not (Test-Path -LiteralPath .env)) { Copy-Item .env.example .env }
docker compose up -d --build
docker compose ps
Invoke-RestMethod http://localhost:8000/ready
Invoke-RestMethod http://localhost:8001/ready
```

Shell: [localhost:3000](http://localhost:3000). Ba remote standalone: [Portal](http://localhost:3001), [Teacher](http://localhost:3002), [Admin](http://localhost:3003). Core Swagger: [/api/v1/docs](http://localhost:8000/api/v1/docs); AI: [/docs](http://localhost:8001/docs). PostgreSQL host port mặc định 5433, Redis 6379.

Core bootstrap chạy migration trước API; head hiện tại `0023_notification_delivery`. Không chạy seed học liệu tự động, không xóa volume. [Hướng dẫn chạy, backup và phục hồi](docs/HUONG_DAN_CHAY_DU_AN.md).

Repository giữ mã nguồn, cấu hình, migration, script chạy frontend, backup và pipeline huấn luyện AI. File seed/dữ liệu mẫu, công cụ kiểm thử, script sửa dữ liệu một lần và báo cáo sinh ra chỉ giữ local, không nằm trong Git hoặc Docker image. Checkout mới khởi tạo cấu trúc database bằng migration; dữ liệu nghiệp vụ được tạo qua ứng dụng hoặc phục hồi từ bản sao lưu riêng. Giữ `SEED_ON_STARTUP=false` khi chạy ứng dụng thông thường.

## Ai sử dụng và làm gì?

Có bốn vai trò tài khoản STUDENT/TEACHER/PARENT/ADMIN; sáu không gian nghiệp vụ:

| Không gian | Công việc |
| --- | --- |
| Học sinh | Vào lớp, học liệu đã duyệt, bài được giao, CAT, bản đồ, sổ tay |
| Giáo viên bộ môn | Nguồn → biên soạn → giao/chấm bài; ngân hàng câu hỏi và báo cáo lớp |
| Giáo viên chủ nhiệm | Lớp chủ nhiệm, xác minh gia đình và thông báo trong ứng dụng |
| Tổ trưởng chuyên môn | Thẩm định đề dùng chung và báo cáo phạm vi được giao |
| Phụ huynh | Xem con đã xác minh liên kết; đọc báo cáo/thông báo |
| Quản trị viên | Tài khoản, lớp, phân công, bảng quyền chức năng, duyệt và vận hành |

Chủ nhiệm/tổ trưởng là nhiệm vụ giáo viên theo lớp/năm học; không phải ba loại tài khoản bổ sung. Chuyển không gian không cấp quyền mới. Backend kiểm tra vai trò, phân công, ownership và policy từ DB. Hệ thống hiện theo phạm vi một trường, chưa có cơ chế nhiều trường độc lập.

## Các luồng đã có bằng chứng local

- Đăng ký → OTP → onboarding → vào lớp/xin quyền giáo viên; phục hồi mật khẩu và thu hồi phiên. **Delivery OTP trong nghiệm thu được mock**, chưa đồng nghĩa gửi email/SMS thật đạt.
- Giáo viên nạp PDF/DOCX/TXT → trích xuất/soạn → gửi duyệt → admin duyệt nguồn/câu hỏi → học sinh dùng học liệu/bài giao. Có bằng chứng Gemini thật ở phiên workflow riêng; từng bộ test ghi rõ mock hay thật.
- Admin duyệt đơn hoặc nhiều mục/xuyên trang; nhận xét không bắt buộc. Mục chưa gửi/thiếu nguồn/cấu trúc câu sai vẫn bị chặn.
- Thư viện có PDF gốc, Word trực tiếp, ghi chú/highlight, bản cá nhân, thẻ nhớ, niên biểu, tự luận và giáo viên chấm rubric. Word có giới hạn bố cục; PDF scan cần OCR.
- CAT → interaction → Celery → AI → mastery → bản đồ/gợi ý/heatmap. Chưa đánh giá là null; điểm bài giao và tiến độ đọc khác mastery.
- Phân công chủ nhiệm/tổ trưởng, liên kết phụ huynh và thông báo trong ứng dụng; danh sách lớp dạng bảng, xuất XLSX.

Bằng chứng và giới hạn từng luồng: [ma trận chức năng](docs/HIEN_TRANG_HE_THONG_2026_11_02.md#4-ma-trận-chức-năng-giao-diện-và-api). Có trang quét ảnh/voice/nhập vai không có nghĩa đã nghiệm thu mô hình đa phương thức.

## Dữ liệu và mô hình hiện tại

Snapshot 02/11/2026: 30 tài khoản, một lớp 12A1 có 20 học sinh, 16 chủ đề/15 cạnh, 4 tài liệu, 25 câu/100 phương án. Tài liệu có một nguồn xuất bản nhưng chưa có câu APPROVED. Vì vậy phải chuẩn bị/duyệt câu hợp lệ theo phạm vi trước khi sử dụng pool CAT; không tự lấy fixture để lấp nội dung.

`best_model.pt` đang chạy có validation AUC 0,712950; test AUC 0,695943; dataset `unverified`. Tuần 6 chưa đạt toàn bộ tiêu chí nghiên cứu AUC ≥0,75. [Báo cáo Tuần 6](docs/TUAN_6_BAO_CAO_NGHIEM_THU_DEEP_LEARNING_DKT.md). Có khung chọn khối 6–12 và danh mục mở rộng, chưa phải đủ nội dung SGK hoặc checkpoint hỗ trợ toàn bộ các khối.

## Phát triển frontend

```powershell
npm ci
npm run dev
npm run typecheck
npm run build
```

Bốn workspace nằm trong `frontend/apps/`; mã dùng chung trong `frontend/packages/`. Một số component MFE vẫn import từ Shell: có federation/standalone, chưa hoàn toàn độc lập về source.

## Tài liệu

- [Hiện trạng và backlog](docs/HIEN_TRANG_HE_THONG_2026_11_02.md).
- [SRS, actor và Use Case](docs/TUAN_1_SRS_VA_THIET_KE_USE_CASE.md).
- [Schema hiện hành](docs/CSDL_HIEN_HANH_2026_11_02.md).
- [Hướng dẫn sử dụng](docs/HUONG_DAN_SU_DUNG_TRUONG_LOP.md), [chủ nhiệm/tổ trưởng/phụ huynh](docs/HUONG_DAN_SU_DUNG_TRUONG_LOP_DOT_2.md).
- [Thư viện](docs/THU_VIEN_HOC_LIEU_BAN_GIAO.md), [tài khoản](docs/NGHIEM_THU_TAI_KHOAN_2026_11_01.md), [duyệt hàng loạt](docs/DUYET_HOC_LIEU_HANG_LOAT_2026_11_02.md).
- [Tiến độ 12 tuần](docs/KE_HOACH_TIEN_DO_12_TUAN.md).

## Tuần 8 — Quét ảnh trực tiếp

Đã triển khai camera tự quét, API pgvector, kho ảnh gửi/duyệt và pipeline train Kaggle riêng. **Chưa có checkpoint ảnh được train/calibration/test thật; scanner hiện báo chưa sẵn sàng.** Không dùng phản hồi mock của browser/API để công nhận nhận diện đạt. [Bàn giao Tuần 8](docs/TUAN_8_QUET_ANH_TRUC_TIEP_VA_KAGGLE.md) · [Hướng dẫn Kaggle](docs/HUONG_DAN_KAGGLE_TUAN_8.md).

## Deployment

Phương án đã chọn: bốn project Vercel + Core/AI/Worker/Beat trên Render Free + Supabase. **Chưa triển khai/nghiệm thu cloud.** Docker local sẽ dùng build/test; chưa có URL online bàn giao. Cấu hình local chưa thể đưa nguyên lên cloud: cần sửa URL API/federation, cổng PORT, TLS/pool, CORS, secrets và worker lifecycle. Render Free không cam kết chạy bốn service 24/7 trong hạn mức chung.

Không commit `.env`, file đăng nhập, khóa API hoặc backup. Nội dung khởi tạo có trong PostgreSQL không tự trở thành học liệu đã kiểm chứng.

Bổ sung Tuần8: model tự train có thể kết hợp Gemini theo tùy chọn gửi ảnh rõ ràng; [hướng dẫn cho người mới](docs/HUONG_DAN_TRAIN_VA_GEMINI_CHO_NGUOI_MOI.md). Gemini không thay checkpoint ảnh/calibration/kho đã duyệt và chưa chứng minh tăng Recall.

### Trợ lý hội thoại Tuần 9

Giáo viên và học sinh mở menu **Trợ lý**. Có chat chữ/Gemini Live, xác nhận giao bài bằng lời và timer server; nguồn/câu mới vẫn qua duyệt. [Hướng dẫn và bằng chứng](docs/TUAN_9_TRO_LY_HOI_THOAI_REALTIME.md). Chưa nghiệm thu 30 lượt mic vật lý/p95 realtime.
