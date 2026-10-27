# Dữ liệu seed lịch sử

Các file JSON trong thư mục này là nguồn dữ liệu seed. Chạy `python backend/scripts/seed_database.py --validate` trước khi xuất SQL hoặc nạp database. Công cụ nạp trong một transaction, giữ UUID ổn định và bỏ qua bản ghi đã tồn tại; không cập nhật nội dung hoặc mật khẩu hiện hữu. `seed_data.sql` được sinh bằng `--export-sql`.

Tại ngày 27/10/2026, dữ liệu gồm 2 thời kỳ, 16 chủ đề, 15 cạnh DAG, 20 câu hỏi với 80 phương án, 4 hiện vật và 4 nhân vật. `--release` chưa qua: cần 120 câu/480 phương án, 6 hiện vật, 5 nhân vật, nguồn URL được đối chiếu và đủ ba mức khó cho mỗi chủ đề. Tham số IRT hiện chỉ là giá trị khởi tạo, chưa được hiệu chỉnh từ tương tác học sinh.

Nội dung lịch sử hiện là bản nháp tạo từ kiến thức chung, chưa được duyệt theo nguồn gốc chuyên môn. Không trình bày các đoạn tóm tắt, ngày tháng hoặc quan hệ nhân quả như nội dung đã thẩm định. Không tự gán URL, số trang sách hay quyền sử dụng hình ảnh khi chưa kiểm tra tài liệu gốc.

Migration `0002_content_graph_contract` chuyển mã chủ đề cũ sang mã nghiệp vụ. JSON hiện dùng đúng mã và `public_id` sau migration để database mới và database đã nâng cấp có cùng định danh. Kiểm tra lại toàn bộ nội dung lịch sử trước khi phát hành.
