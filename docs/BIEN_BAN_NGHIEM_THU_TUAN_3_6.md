# Biên bản kiểm chứng dự án đến Tuần 6

**Ngày kiểm chứng:** 27/10/2026
**Kết luận:** Chưa đủ điều kiện công nhận hoàn thành Tuần 3–6.

## Kết quả đã chạy

| Hạng mục | Kết quả |
| --- | --- |
| Docker Compose | 10 dịch vụ chạy; PostgreSQL, Redis, Core, AI, worker và các frontend có healthcheck phù hợp. |
| Migration | Backup database chính, phục hồi trên database riêng, nâng bản phục hồi rồi database chính từ `0001_week3` đến `0005_interaction_encoding`. Database kiểm thử mới cũng lên `0005`. Không xóa volume. |
| Seed database mới | Lần đầu 144 bản ghi theo nhóm seed, lần hai 0; transaction lỗi thiếu `public_id` đã rollback trước khi sửa. Validator từ chối chu trình DAG và câu có hai đáp án đúng. |
| Dữ liệu seed | 2 thời kỳ, 16 chủ đề, 15 cạnh, 20 câu/80 phương án, 4 hiện vật, 4 nhân vật. API graph trả 16 node/15 edge. `--release` trả exit code 1 do thiếu URL nguồn. |
| Auth và RBAC | Đăng nhập ba tài khoản demo trên database kiểm thử mới. Sau khi sửa guard dùng chung: STUDENT→student 200, STUDENT→teacher/admin 403; TEACHER→teacher 200, TEACHER→student/admin 403; ADMIN→admin/teacher 200, ADMIN→student 403. |
| AI và worker | Core/AI `/ready` trả 200, baseline checkpoint strict-load, `/kt/model-info` trả AUC validation 0,710632 và không có test metric. Prediction với mã chủ đề mới xử lý 1 interaction. Celery ping qua Redis trả kết quả. |
| CAT end-to-end | Trên database kiểm thử và hàng đợi Redis riêng: phiên 2 câu kết thúc `MAX_QUESTIONS`, ghi 2 interaction; worker gọi AI và ghi 16 mastery. Task encoding đạt `READY`, `encoded_through=2`, chiều dài chuỗi 2. Hai container thử đã dừng sau nghiệm thu. |
| Frontend | `npm ci`, typecheck, build workspace và image Docker thành công. Mở độc lập Shell, Portal và Teacher qua trình duyệt. Portal nạp 8 chủ đề giai đoạn 1945–1954 từ API, hiển thị “Chưa đánh giá” khi thiếu mastery, và lấy ngày/tóm tắt Điện Biên Phủ từ API. Số liệu mẫu trên màn hình giám sát quản trị và phần tổng quan giáo viên đã được loại hoặc đổi thành trạng thái chưa có dữ liệu; phần giáo viên xuất CSV thực. |
| Word | Hai báo cáo Word Tuần 3 và Tuần 6 được đồng bộ từ Markdown; Microsoft Word mở được và đếm 2 trang mỗi file. Chưa hoàn tất kiểm tra trực quan từng trang bằng ảnh render. |

## Điều kiện chưa đạt

1. Thiếu 100 câu hỏi và 400 phương án để đạt 120/480; 20 câu hiện tại chưa có URL nguồn được đối chiếu. Thiếu 2 hiện vật và 1 nhân vật kèm quyền sử dụng hình ảnh. Chưa đạt seed `--release`.
2. Chưa kiểm tra đầy đủ UI trên desktop, tablet, mobile và lỗi remote/API bằng trình duyệt tự động. Một số trang nghiệp vụ Tuần 4–5 vẫn cần hoàn thiện kết nối API và kiểm thử luồng CAT trên giao diện.
3. Notebook Kaggle gốc phiên bản 2 đã được lưu trong repository. Dataset tại đường dẫn Kaggle do tác giả cung cấp trả 403 `datasets.get denied` ngoài phiên của tác giả; `student_ids`, mapping, adjacency và bản kê nguồn/license chưa có trong repository. Chưa thể chạy train v2 hoặc đánh giá test độc lập. Không có checkpoint đạt test AUC ≥0,75 và cao hơn baseline trên cùng test set.
4. `npm audit` từ registry chính thức báo 5 cảnh báo trong dependency frontend, gồm Vite và Playwright; cần lập kế hoạch nâng phiên bản và chạy lại build/UI test trước khi phát hành.

## Việc tiếp theo

Đối chiếu nguồn lịch sử, hoàn thiện seed và ảnh; nghiệm thu các luồng UI/CAT với database kiểm thử; nhận dataset Kaggle có nguồn/license, chạy notebook v2 một phiên GPU và lưu log/checkpoint; so sánh baseline/v2 trên cùng test set; kiểm tra trực quan hai file Word. Chỉ cập nhật trạng thái hoàn thành khi mọi cổng trên đều đạt.

## Kiểm tra bổ sung sau khi môi trường đổi quyền

Portal được sửa để phân biệt mastery 0% với chủ đề chưa đánh giá; 
pm run build --workspace=@adaptive-history/mfe-portal thành công và git diff --check không còn lỗi khoảng trắng. Docker Desktop đã được mở lại nhưng Linux Engine chưa tạo pipe dockerDesktopLinuxEngine, vì vậy image chứa thay đổi cuối này chưa được build/chạy bằng Compose. Trình duyệt trước đó đã xác nhận phiên bản Portal liền trước nạp graph và chi tiết chủ đề từ API; không đánh dấu nghiệm thu UI cuối là đạt.
