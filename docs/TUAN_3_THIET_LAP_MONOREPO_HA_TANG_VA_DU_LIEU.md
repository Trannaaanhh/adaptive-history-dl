# Báo cáo kiểm chứng tiến độ Tuần 3

> **Đối chiếu 02/11/2026:** Các số lượng seed và kiểm thử trong bản dưới đây giữ phạm vi Tuần 3. Hiện Docker có 10 service (đã thêm Beat), schema 0019; DB chính có 16 topic/15 edge, 25 câu/100 phương án, 4 hiện vật/4 nhân vật và 4 tài liệu. Mục tiêu 120 câu/480 phương án/6 hiện vật/5 nhân vật chưa đạt; không đổi số liệu cũ hoặc tự bổ sung học liệu trong đợt tài liệu. [Hiện trạng và backlog](HIEN_TRANG_HE_THONG_2026_11_02.md).


**Ngày đối chiếu:** 27/10/2026
**Trạng thái:** Chưa đạt toàn bộ điều kiện nghiệm thu Tuần 3.

## Hạ tầng và ứng dụng

Repository có Shell, ba MFE React/Vite, Core API, AI Engine, PostgreSQL, Redis, Celery worker và Celery beat trong Docker Compose. Shell ở cổng 3000; ba MFE ở 3001–3003; Core ở 8000, AI ở 8001. Core Swagger tại `/api/v1/docs`; PostgreSQL được xuất ra máy ở cổng 5433. Frontend typecheck và build toàn workspace thành công sau `npm ci` ngày 27/10/2026. Ba MFE chạy độc lập và được Shell nạp bằng Module Federation theo vai trò.

Alembic có baseline `0001_week3` và migration bổ sung đến `0005_interaction_encoding`. Trước khi nâng database chính, đã tạo backup dạng custom và phục hồi thử trên database riêng: bản phục hồi có 20 câu, 16 chủ đề, version `0001`. Sau đó migration lên `0005` chạy trên bản phục hồi rồi database chính; cả hai còn 20 câu. Schema public hiện có 29 bảng ứng dụng, 1 bảng Alembic và 3 quan hệ PostGIS. Không xóa volume hay database gốc.

## Dữ liệu seed thực tế

| Dữ liệu | Hiện có | Mục tiêu Tuần 3 |
| --- | ---: | ---: |
| Thời kỳ | 2 | 2 |
| Chủ đề | 16 | 16 |
| Cạnh DAG | 15 | 15 |
| Câu hỏi | 20 | 120 |
| Phương án | 80 | 480 |
| Hiện vật | 4 | 6 |
| Nhân vật | 4 | 5 |

`python backend/scripts/seed_database.py --validate` thành công. `--validate --release` thất bại ở câu hỏi chưa có URL nguồn. Nội dung 20 câu và chủ đề cần đối chiếu với nguồn chính thống trước khi công bố; không tự gán trang SGK. Tham số IRT là giá trị khởi tạo, chưa được hiệu chỉnh bằng câu trả lời của học sinh. Script hỗ trợ validate, export SQL và apply; apply giữ ID và không ghi đè bản ghi hiện có. Database kiểm thử mới đã nạp 144 bản ghi lần đầu và 0 bản ghi lần hai; transaction đầu tiên từng thất bại do thiếu `public_id` đã rollback hoàn toàn trước khi sửa seed.

## Điều kiện còn thiếu

1. Biên soạn và xác minh thêm 100 câu có URL nguồn, lời giải, 4 phương án, đúng một đáp án; phân bố 8 chủ đề có 7 câu và 8 chủ đề có 8 câu, đủ mức dễ/vừa/khó. Chạy release validation sau khi hoàn thiện.
2. Thêm 2 hiện vật, 1 nhân vật với provenance và quyền sử dụng ảnh rõ ràng; bỏ đường dẫn ảnh/audio không tồn tại.
3. Hoàn thiện dữ liệu phát hành rồi chạy lại đăng nhập và Celery cùng bộ dữ liệu hoàn chỉnh. Ba tài khoản demo đã đăng nhập thành công trên database kiểm thử hiện tại; task Celery ping đã trả kết quả qua Redis.
4. Chạy kiểm tra Shell/MFE trên trình duyệt ở desktop, tablet, mobile, gồm trạng thái remote hoặc API không kết nối.
5. Ghi biên bản nghiệm thu chỉ sau khi toàn bộ điều kiện trên qua kiểm tra. Các giao diện và nghiệp vụ của Tuần 4–5 không được tính là bằng chứng rằng seed Tuần 3 đã đủ.

## Lệnh nghiệm thu

```powershell
npm ci
npm run typecheck
npm run build
python backend/scripts/seed_database.py --validate --release
docker compose up -d --build
docker compose ps
docker compose exec core-service alembic current
```

Quy trình backup, restore, seed và địa chỉ dịch vụ được ghi ở `docs/HUONG_DAN_CHAY_DU_AN.md`. Bản Word Tuần 3 phải phản ánh các số liệu và trạng thái trong tài liệu này trước khi gửi báo cáo ra ngoài.
