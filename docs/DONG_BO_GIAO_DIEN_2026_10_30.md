# Đồng bộ giao diện theo trang chủ — 30/10/2026

> **Đối chiếu 02/11/2026:** Giữ ảnh và kết quả giao diện 30/10 theo phạm vi ban đầu. Bảng lớp, thư viện và duyệt hàng loạt có các bộ browser bổ sung; không dùng ảnh cũ để phủ toàn bộ màn hình hiện hành. [Hiện trạng và backlog](HIEN_TRANG_HE_THONG_2026_11_02.md).


Chuẩn tham chiếu là `frontend/apps/shell/src/pages/HomePage.tsx`: banner tượng đài/trống đồng, nền giấy, tab đỏ có cạnh chéo, bảng màu đỏ–kem, tiêu đề capsule và footer có hoa văn.

## Phạm vi

| Cổng | Trang/đích giao diện đã kiểm tra |
|---|---|
| Công khai | Trang chủ, đăng nhập, đăng ký |
| Học sinh | Bản đồ, bài đọc, CAT, kết quả CAT, bài được giao, sổ tay, ôn tập, tư liệu, gia sư, thi đấu, chiến dịch, hồ sơ |
| Giáo viên | Lớp học, tài liệu/câu hỏi, ngân hàng, giao bài, biên soạn chủ đề, diễn biến chiến dịch |
| Quản trị | Tài khoản, duyệt học liệu, lớp học, quy tắc kiểm duyệt, giám sát, nhật ký |

Tổng cộng 27 trang/đích được router sử dụng. Những file giao diện cũ không được router nạp không thuộc danh sách trang đang chạy.

## Kết quả thay đổi

- `HistoryMasthead`, `HistoryNavigation`, `HistoryFooter` và biến nền được dùng chung. Trang chủ, đăng nhập, đăng ký cũng dùng cùng component banner.
- Thanh điều hướng phân theo vai trò; tab đang chọn được truyền qua context, kể cả các mục dùng chung component. Tablet/mobile có menu thu gọn.
- Thanh tài khoản đặt dưới menu; bỏ thanh nổi che nội dung. Đăng xuất gọi API, xóa session và trở về trang chủ; trang chủ của remote độc lập dẫn về Shell.
- Khung giấy, tiêu đề capsule, form, checkbox/radio, nút, focus/hover, thông báo và hộp thoại được thống nhất. Form mật khẩu chia cột ở desktop và xếp dọc trên mobile; heatmap giữ vùng cuộn riêng.
- Danh sách tài liệu và phiên đăng nhập dài có vùng cuộn, hỗ trợ focus bàn phím. Bản đồ có kích thước vùng vẽ rõ ràng và giữ thao tác phóng to/thu nhỏ.
- CAT và kết quả dùng banner/menu/footer chung; bỏ chiều cao tối thiểu 1780px và padding đáy 250px gây khoảng trống. Khi không có câu hỏi, hiển thị hướng dẫn chọn lại phạm vi.
- Trình biên soạn giáo viên không còn bị CSS menu cũ ghi đè. Giao diện tải/lỗi MFE cũng dùng khung chung và có thao tác thử lại.

Bố cục nội dung được giữ phù hợp với chức năng: CAT có cột hướng dẫn, trình biên soạn có canvas và form, heatmap cuộn ngang trong bảng, các form quản lý sử dụng chiều rộng phù hợp. Dữ liệu tiếp tục lấy từ API; không thêm số liệu hoặc nội dung demo. Không thay đổi backend/schema/dependency trong đợt giao diện này.

## Xác minh

- `npm.cmd run build`: toàn workspace đạt, bao gồm TypeScript và các package shared.
- Build và chạy Docker của Shell cùng ba MFE đạt.
- `node scripts/ui-consistency-browser.mjs`: 77 nhóm kiểm tra đạt; 27 trang/đích ở 1440, 768 và 390px. Kiểm tra banner, nền/typography, chiều rộng banner, tràn ngang, footer, menu mobile, chuyển tab trên component tái sử dụng và lỗi API/thử lại không có demo fallback.
- `node scripts/workflow-browser.mjs`: 13 nhóm đạt, gồm Gemini thực, xuất Word, duyệt nguồn, giao/nộp bài, ghi chú, responsive và thông báo remote lỗi.
- `node scripts/mastery-browser.mjs`: 4 nhóm đạt, gồm hộp thoại kết quả, bản đồ cập nhật không tải lại trang và heatmap/CSV theo dữ liệu thật.
- `node scripts/dependency-browser.mjs`: Shell tải cả ba MFE đạt.

Kết quả máy đọc: [UI](ui-consistency-results.json), [nghiệp vụ](workflow-browser-results.json), [mastery](mastery-browser-results.json), [Shell/MFE](dependency-browser-results.json). Ảnh của từng trang/kích thước nằm trong thư viện ảnh (`ui-review/index.html`, artifact lịch sử không còn trong working tree).

Các kiểm tra có tài khoản và thao tác ghi sử dụng API `localhost:8010`/database kiểm thử riêng. Ảnh chứa tài khoản và tài liệu kỹ thuật kiểm thử; đây không phải học liệu được xác minh để phát hành. Nội dung thật trên `localhost:3000` phản ánh database chính và trạng thái duyệt hiện có. Các kiểm tra nghiệp vụ trên không thay thế nghiệm thu chất lượng mô hình AI hay nội dung SGK.

## File tạo mới

- `frontend/apps/shell/src/components/HistoryChrome.tsx`
- `frontend/apps/shell/src/components/HistoryChrome.css`
- `scripts/ui-consistency-browser.mjs`
- `docs/ui-consistency-results.json`, `docs/ui-review/`, biên bản này.

## File chỉnh sửa trong đợt này

- Shell: `src/App.tsx`, `src/RemoteView.tsx`, `src/components/WorkflowUI.tsx`, `WorkflowUI.css`, `StandaloneRemote.tsx`, `src/pages/HomePage.tsx`, `LoginPage.tsx`, `RegistrationPage.tsx`.
- Portal: `src/PortalApp.tsx`, `main.tsx`, `CatExamPage.tsx`, `CatResultPage.tsx`, `LiveProfilePage.tsx`, `LiveKnowledgeMapPage.tsx`, `LiveRecommendation.tsx`, `src/css/LiveKnowledgeMap.css`, `CatExamPage.css`, `CatResultPage.css`.
- Teacher: `src/TeacherApp.tsx`, `main.tsx`, `DocumentStudioPage.tsx`, `src/components/TeacherPageFrame.tsx`, `src/css/TeacherWorkspace.css`.
- Admin: `src/AdminApp.tsx`, `main.tsx`.
- Kết quả và ảnh của các script hồi quy được cập nhật khi chạy lại.

Mở giao diện tại **http://localhost:3000**. Nếu trình duyệt đang giữ phiên bản cũ, dùng **Ctrl+F5** để tải lại tài nguyên.


## Cập nhật sau Đợt 1 nghiệp vụ trường lớp

Menu và quy trình đã tiếp tục được tổ chức lại theo công việc; hiện đã kiểm tra 35 đích runtime cùng 3 trang công khai (110 nhóm). Xem [biên bản nghiệp vụ mới](BIEN_BAN_NGHIEP_VU_TRUONG_LOP_DOT_1.md) và [hướng dẫn theo vai trò](HUONG_DAN_SU_DUNG_TRUONG_LOP.md). Thư viện ảnh được cập nhật theo phiên mới.
