# Phân quyền và danh mục nhập/chọn

> **Đối chiếu 02/11/2026:** Ma trận hiện có sáu không gian/16 nhóm; account role có bốn giá trị. Duyệt hàng loạt/list mới gắn publication. Giữ lưu ý các nhánh gating chưa có test mới; không tự kết luận chúng đã nghiệm thu chỉ từ PASS cũ. Topic mới không tự mở rộng checkpoint 16 concept. [Hiện trạng và backlog](HIEN_TRANG_HE_THONG_2026_11_02.md).


Cập nhật 31/10/2026.

## Sử dụng

- Admin → Phân quyền: bảng 6 không gian vai trò và 16 nhóm chức năng. Bật/tắt ô, chọn Xem lại thay đổi rồi Xác nhận lưu quyền. Quyền có hiệu lực ở API ngay; không cần đăng nhập lại. Có lịch sử và kiểm tra xung đột phiên bản. Ô Không áp dụng giữ giới hạn nghiệp vụ; quyền quản trị không được tự khóa. Quyền sở hữu và phạm vi lớp vẫn bắt buộc.
- Admin → Lớp học hoặc Giáo viên → Học liệu: bộ sách có ô gõ tên và danh sách chọn từ database. Tên mới được lưu cùng lớp/tài liệu, xuất hiện trong danh mục; mã bộ sách cũ vẫn tương thích.
- Học liệu → Chủ đề: gõ để tìm hoặc chọn dropdown. Muốn thêm mới, nhập tên → Thêm chủ đề mới → chọn thời kỳ → Lưu chủ đề mới. Không tự gán tên nhập vào một topic cũ.
- Chọn nguồn và soạn: tìm tài liệu bằng text, gợi ý tên hoặc dropdown Chọn nhanh tài liệu. Chọn nhanh đồng thời chọn nguồn để soạn; có thể bỏ chọn bằng checkbox.
- Chủ đề mới chưa được mô hình KT hiện tại hỗ trợ chỉ vì đã thêm danh mục. Nội dung vẫn phải qua duyệt xuất bản; không tự sinh mastery.

## Triển khai và bằng chứng

Migration: `0014_catalog_permissions`. Backup trước nâng cấp: `C:/Users/HOME/Downloads/before_catalog_permissions_20261030.dump`; SHA-256 `F06BC23C2838CACBEA64B8C2EF34E285335DEEF3EE65582103C48BE7B1EC7A57`.

Đã chạy thành công: toàn workspace frontend; 14 nhóm hồi quy Đợt 2; 4 nhóm API danh mục/phân quyền; 3 nhóm trình duyệt kiểm tra bảng quyền, nhập dữ liệu thật vào DB kiểm thử và responsive 390/768/1440. Ảnh trong `catalog-permissions-ui/`; kết quả trong `catalog-permissions-api-results.json` và `catalog-permissions-browser-results.json`. Các file này là bằng chứng local, không commit fixture.

Phiên 31/10: build toàn frontend đạt. Hai điều chỉnh cuối (gating API giao bài bổ trợ/xuất ma trận và hướng dẫn khi chưa chọn bộ sách) đang chờ chạy lại Docker; không dùng kết quả cũ để công nhận chúng đã nghiệm thu.

## File chính

- Backend: `src/services/feature_access.py`, `src/api/v1/role_permissions.py`, `src/api/v1/catalog.py`, migration `0014_catalog_permissions.py`; tích hợp security, schema bộ sách và mapping public_id của chủ đề.
- Frontend: `RolePermissionsPage.tsx`, `CatalogFields.tsx`, `DocumentStudioPage.tsx`, `SchoolClassesPage.tsx`, menu admin, kiểu bộ sách dùng chung và phạm vi tự học.
- Kiểm thử: `backend/scripts/catalog_permissions_acceptance.py`, `scripts/catalog-permissions-browser.mjs`.
