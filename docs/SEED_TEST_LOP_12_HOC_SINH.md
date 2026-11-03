# Bộ seed TEST mới: lớp 12 học sinh

Ngày kiểm tra: 03/11/2026. Công cụ độc lập: `backend/scripts/seed_test_class12.py`.

## Chạy trên Supabase

Bật Docker Desktop, mở PowerShell tại repo. `deploy/.env.hybrid.local` phải chứa DATABASE_URL và SYNC_DATABASE_URL của đúng Supabase sử dụng trên Render, mật khẩu đã encode, không có ngoặc kép ngoài giá trị.

```powershell
cd D:\HUNG\adaptive-history-dl
python backend/scripts/seed_test_class12.py --mode validate
python backend/scripts/seed_test_class12.py --mode setup --env-file deploy/.env.hybrid.local
```

Đã có image `history-seed-tools` từ lần build trước nên không cần build lại chỉ để lấy script mới: công cụ mount backend local chỉ đọc vào container. Nếu image chưa tồn tại:

```powershell
docker build -t history-seed-tools -f backend/services/core-service/Dockerfile .
```

`setup` thực hiện tuần tự: backup schema public bằng pg_dump -> migration head -> seed trong transaction. Không dùng shell để nội suy URL nên tránh lỗi pg_dump kết nối socket local trước đây. Kết nối Supabase và TLS là bắt buộc ở bước backup. Backup thất bại sẽ dừng trước migration/seed. Backup không bao gồm Supabase Storage hoặc kho file local. Không tự xóa database/volume, không reset tài khoản cũ.

Downloads nhận `supabase-before-test12-*.dump` và `test12-accounts-*.json`. File JSON là danh sách mật khẩu ngẫu nhiên cho tài khoản mới, chỉ xuất một lần; không commit hoặc gửi lên chat. Chạy lại giữ mật khẩu cũ và chỉ xuất tài khoản mới nếu có. Username trùng với UUID/vai trò khác sẽ dừng để tránh ghi đè.

## Thành phần

Lớp `[TEST] 12A-T - 12 học sinh`, mã `TEST12V1`, khối 12, năm 2026-2027, danh mục `EXTENDED` (tài liệu bổ trợ, không giả làm SGK của nhà xuất bản).

| Tài khoản | Số lượng | Nhiệm vụ |
|---|---:|---|
| test12_hs01 ... test12_hs12 | 12 | Học sinh, thành viên lớp |
| test12_gv | 1 | Giáo viên bộ môn kiêm chủ nhiệm |
| test12_tt | 1 | Tổ trưởng chuyên môn của lớp |
| test12_ph | 1 | Phụ huynh giả lập: liên kết hs01 đã xác minh, hs02 chờ xác minh |
| test12_admin | 1 | Quản trị |

Họ tên học sinh là tên hư cấu phục vụ kiểm thử; không gán email/số điện thoại giả. Tài khoản seed được kích hoạt để đăng nhập ngay, không dùng OTP chung.

- Graph 2 thời kỳ, 16 chủ đề, 15 cạnh canonical được bổ sung khi thiếu; không thêm concept KT, không ghi đè nội dung graph đã có. Xung đột mã với UUID khác sẽ dừng.
- 3 tài liệu Word tự biên soạn: 1 PUBLISHED, 1 PENDING, 1 PRIVATE.
- 12 câu hỏi/48 phương án: 8 APPROVED có nguồn xuất bản và đề dùng chung đã thẩm định fixture; 3 TEACHER_APPROVED chờ admin; 1 PENDING.
- Câu hỏi có các biến thể cùng kiến thức để kiểm thử, không phải ngân hàng đánh giá năng lực. IRT là ASSUMED.
- 1 đề dùng chung chờ tổ trưởng duyệt; snapshot/fingerprint theo đúng hợp đồng API.
- 1 bài được giao: 15 phút, 8 câu, giao đủ 12 học sinh, chưa nộp/chưa có điểm.
- 4 hoạt động thư viện: tự luận, flashcard, niên biểu và CAT; 1 thông báo lớp.
- Không tạo interaction, điểm, kết quả CAT hoặc mastery giả. Các trường này chỉ phát sinh từ thao tác thật. CAT/KT, Gemini và worker vẫn cần dịch vụ/config tương ứng.

Nguồn đối chiếu ngày bắt đầu/kết thúc: [Thông cáo Bộ Tổng Tư lệnh do Báo Nhân Dân giới thiệu](https://special.nhandan.vn/thong-cao-cua-Bo-Tong-Tu-lenh-ve-chien-dich-Dien-Bien-Phu/index.html). Word là phiếu ngắn tự viết, không phải bản sao SGK/PDF nguồn. Mọi nội dung đều có nhãn TEST; tài liệu PUBLISHED có thể xuất hiện trong thư viện chung khối 12 của ứng dụng, không chỉ lớp này. Các trạng thái duyệt/quan hệ gia đình là fixture để kiểm thử, không chứng minh đã thẩm định bởi người thật.

## Các luồng tự kiểm tra

1. Admin: kiểm tra lớp, phân công và duyệt phiếu PENDING/câu hỏi TEACHER_APPROVED; thử duyệt không nhận xét.
2. Giáo viên: mở danh sách 12 học sinh, xuất danh sách; mở phiếu PRIVATE, sửa và gửi duyệt; xem bài đã giao.
3. Tổ trưởng: mở hàng đợi đề dùng chung, đối chiếu nguồn rồi duyệt đề TEST.
4. Học sinh hs01: Tự học -> khối 12/Tài liệu bổ trợ -> mở Word TEST -> đọc/ghi chú/flashcard/niên biểu; Bài của lớp -> bắt đầu bài 15 phút và nộp.
5. Giáo viên: xem điểm bài vừa nộp. Điểm bài tập, tiến độ đọc và mastery là ba chỉ số riêng.
6. Phụ huynh: chỉ được xem hs01; hs02 chưa được xem cho đến khi GVCN xác minh liên kết pending.
7. CAT: chọn chủ đề Điện Biên Phủ và phạm vi khối 12/EXTENDED; chỉ chạy khi AI/worker sẵn sàng. Seed không chứng minh mô hình chính xác hoặc gửi OTP/Gemini thật.

Không cần redeploy Vercel sau khi seed. Đăng xuất phiên cũ rồi dùng tài khoản mới trong Downloads.

## Bằng chứng kiểm tra

Runner `backend/scripts/tests/run_test_class12.py` chỉ tạo database local riêng có prefix test_seed12_, không dùng Supabase. Chạy migration từ database trống, seed hai lần, kiểm tra hash mật khẩu và login 16 tài khoản; gọi API thật bằng TestClient (không mock auth/DB). Bài được nộp trong database test, không phải database đích.

Các kiểm tra: 12 thành viên, 16 tài khoản; 48 phương án; 8 câu qua publication predicate thật; phân công/quyền; Word xuất bản mở được và bản nháp bị chặn; 2 học sinh bắt đầu/nộp quiz; tổ trưởng duyệt bản thảo theo fingerprint. Không nghiệm thu UI trình duyệt, camera, Gemini, OTP/SMS, AI/Celery hay độ trễ cloud trong đợt này.
