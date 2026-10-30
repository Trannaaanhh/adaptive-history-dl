# Fixture phát triển

Các JSON trong thư mục này và `store.ts` phục vụ seed, kiểm thử hoặc tham khảo bố cục cũ. Client runtime không import dữ liệu này, không tự đăng nhập tài khoản mẫu và không trả tiến độ dựng sẵn.

Ứng dụng dùng JWT của người đăng nhập và Core API. Dữ liệu chưa có hoặc lỗi API phải được hiển thị đúng trạng thái. Các bản ghi seed đã nằm trong PostgreSQL cần được kiểm tra nguồn và duyệt riêng trước khi dùng làm học liệu.
