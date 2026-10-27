-- Generated from data/seed/*.json. Do not edit.
BEGIN;
INSERT INTO users (id, username, email, password_hash, full_name, role, avatar_url, is_active, is_verified, permissions) VALUES ('11111111-1111-1111-1111-111111111111', 'hocsinh1', 'hocsinh1@ptit.edu.vn', '$2b$12$Wb960UNrX2j75EsnDYhbTuc11RrAaScNCCpw6WQY3n6fFL7RORgK2', 'Nguyễn Văn Hùng (Học sinh)', 'STUDENT', 'https://api.dicebear.com/7.x/avataaars/svg?seed=student1', TRUE, TRUE, '{}') ON CONFLICT DO NOTHING;
INSERT INTO users (id, username, email, password_hash, full_name, role, avatar_url, is_active, is_verified, permissions) VALUES ('22222222-2222-2222-2222-222222222222', 'giaovien1', 'giaovien1@ptit.edu.vn', '$2b$12$72B1tJ66hQ4ec0U6msEDNO7nBDT5W1D2kNuYVssLtZlVJ.c/e/tNG', 'Cô Trần Thị Thu Hà (Giáo viên)', 'TEACHER', 'https://api.dicebear.com/7.x/avataaars/svg?seed=teacher1', TRUE, TRUE, '{"can_manage_content": true, "can_manage_question_bank": true, "can_toggle_chatbot": true}') ON CONFLICT DO NOTHING;
INSERT INTO users (id, username, email, password_hash, full_name, role, avatar_url, is_active, is_verified, permissions) VALUES ('33333333-3333-3333-3333-333333333333', 'admin', 'admin@ptit.edu.vn', '$2b$12$45Qukso8eDm8qFnvL90qkOaZ1yJUefrFcW8pFlqMmauRvKSPqHs/K', 'Quản Trị Viên Hệ Thống PTIT', 'ADMIN', 'https://api.dicebear.com/7.x/avataaars/svg?seed=admin', TRUE, TRUE, '{"can_manage_content": true, "can_manage_question_bank": true, "can_toggle_chatbot": true, "can_view_all_classes": true, "is_superadmin": true}') ON CONFLICT DO NOTHING;
INSERT INTO historical_periods (id, name, start_year, end_year, description, order_index, slug, public_id) VALUES ('a1111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'Kháng chiến chống thực dân Pháp (1945–1954)', 1945, 1954, NULL, 0, 'khang-chien-chong-phap-1945-1954', 'period-khang-chien-chong-phap-1945-1954') ON CONFLICT DO NOTHING;
INSERT INTO historical_periods (id, name, start_year, end_year, description, order_index, slug, public_id) VALUES ('b2222222-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'Kháng chiến chống đế quốc Mỹ (1954–1975)', 1954, 1975, NULL, 1, 'khang-chien-chong-my-1954-1975', 'period-khang-chien-chong-my-1954-1975') ON CONFLICT DO NOTHING;
INSERT INTO historical_topics (id, period_id, code, public_id, title, summary, content_markdown, historical_date, importance_weight, pos_x, pos_y) VALUES ('c1010101-cccc-cccc-cccc-cccccccccccc', 'a1111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'TOPIC_CM_THANG_TAM_1945', 'topic-cm-thang-tam-1945', 'Cách mạng Tháng Tám (1945)', 'Cuộc tổng khởi nghĩa giành chính quyền thắng lợi, khai sinh nước Việt Nam Dân chủ Cộng hòa vào ngày 2/9/1945 tại Quảng trường Ba Đình.', '## 01. Bối cảnh lịch sử
- Đầu tháng 8/1945, Chiến tranh thế giới thứ hai bước vào giai đoạn kết thúc. Phát xít Nhật đầu hàng Đồng minh không điều kiện vào ngày 15/8/1945.
- Quân Nhật ở Đông Dương hoang mang rệu rã; chính phủ bù nhìn Trần Trọng Kim tê liệt. Thời cơ ngàn năm có một xuất hiện.
- Ngày 13/8/1945, Ủy ban Khởi nghĩa toàn quốc được thành lập và ban bố Quân lệnh số 1, phát lệnh Tổng khởi nghĩa.

## 02. Diễn biến cách mạng
- Từ ngày 14 đến 18/8: Bốn tỉnh giành chính quyền sớm nhất cả nước: Bắc Giang, Hải Dương, Hà Tĩnh, Quảng Nam.
- Ngày 19/8/1945: Khởi nghĩa thắng lợi vang dội tại Thủ đô Hà Nội.
- Ngày 23/8/1945: Khởi nghĩa thắng lợi tại Huế; Vua Bảo Đại tuyên bố thoái vị (''Thà làm dân một nước độc lập hơn làm vua một nước nô lệ'').
- Ngày 25/8/1945: Khởi nghĩa thắng lợi tại Sài Gòn.
- Ngày 28/8/1945: Hai tỉnh cuối cùng Đồng Nai Thượng và Hà Tiên hoàn toàn giành chính quyền.
- Ngày 02/09/1945: Tại Quảng trường Ba Đình lịch sử, Chủ tịch Hồ Chí Minh đọc bản Tuyên ngôn Độc lập, khai sinh nước Việt Nam Dân chủ Cộng hòa.

## 03. Kết quả & Ý nghĩa lịch sử
- Phá tan xiềng xích nô lệ thực dân Pháp hơn 80 năm và ách thống trị phát xít Nhật gần 5 năm.
- Lật nhào chế độ quân chủ phong kiến ngót ngàn năm, mở ra kỷ nguyên mới: Kỷ nguyên độc lập, tự do và nhân dân làm chủ.
- Cổ vũ mạnh mẽ phong trào giải phóng dân tộc của các nước thuộc địa trên toàn thế giới.

## 04. Bài học kinh nghiệm & Tư liệu trích dẫn
> *''Nước Việt Nam có quyền hưởng tự do và độc lập, và sự thật đã thành một nước tự do, độc lập. Toàn thể dân tộc Việt Nam quyết đem tất cả tinh thần và lực lượng, tính mạng và của cải để giữ vững quyền tự do, độc lập ấy.''*  
> — **Tuyên ngôn Độc lập (Chủ tịch Hồ Chí Minh)**', '1945-08-19', 1.2, 100.0, 100.0) ON CONFLICT DO NOTHING;
INSERT INTO historical_topics (id, period_id, code, public_id, title, summary, content_markdown, historical_date, importance_weight, pos_x, pos_y) VALUES ('c1020202-cccc-cccc-cccc-cccccccccccc', 'a1111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'TOPIC_TOAN_QUOC_KHANG_CHIEN_1946', 'topic-toan-quoc-khang-chien-1946', 'Kháng chiến toàn quốc bùng nổ (1946)', 'Chủ tịch Hồ Chí Minh ra Lời kêu gọi Toàn quốc kháng chiến đêm 19/12/1946: ''Thà hy sinh tất cả, chứ nhất định không chịu mất nước, nhất định không chịu làm nô lệ''.', '## 01. Bối cảnh lịch sử
- Sau Hiệp ước Sơ bộ (6/3/1946) và Tạm ước (14/9/1946), thực dân Pháp liên tiếp bội ước, tăng cường khiêu khích vũ trang ở Hải Phòng, Lạng Sơn và Hà Nội.
- Ngày 18/12/1946, tướng Morlière gửi tối hậu thư đòi ta tước vũ khí của Tự vệ chiến đấu và trao quyền kiểm soát Thủ đô cho quân Pháp.
- Ban Thường vụ Trung ương Đảng họp tại Vạn Phúc (Hà Đông) quyết định phát động toàn quốc kháng chiến.

## 02. Diễn biến sự kiện
- 20h03 ngày 19/12/1946: Nhà máy điện Yên Phụ ngắt điện, pháo đài Láng phát hỏa, mở đầu cuộc chiến đấu kiên cường tại Thủ đô Hà Nội.
- Đêm 19/12/1946: Chủ tịch Hồ Chí Minh ra ''Lời kêu gọi Toàn quốc kháng chiến''.
- Quân và dân Hà Nội với tinh thần ''Quyết tử để Tổ quốc quyết sinh'', giam chân địch suốt 60 ngày đêm, tạo điều kiện cho cơ quan đầu não kháng chiến rút lên chiến khu an toàn.

## 03. Kết quả & Ý nghĩa lịch sử
- Giam chân lực lượng tinh nhuệ của Pháp trong các đô thị, tiêu hao sinh lực địch.
- Bảo vệ tuyệt đối an toàn cho Trung ương Đảng, Chính phủ và tài sản, máy móc di chuyển lên căn cứ địa Việt Bắc.
- Củng cố niềm tin sắt đá và ý chí trường kỳ kháng chiến của toàn thể nhân dân Việt Nam.

## 04. Bài học kinh nghiệm & Tư liệu trích dẫn
> *''Hỡi đồng bào toàn quốc! Chúng ta muốn hòa bình, chúng ta phải nhân nhượng. Nhưng chúng ta càng nhân nhượng, thực dân Pháp càng lấn tới, vì chúng quyết tâm cướp nước ta một lần nữa! Không! Chúng ta thà hy sinh tất cả, chứ nhất định không chịu mất nước, nhất định không chịu làm nô lệ.''*  
> — **Lời kêu gọi Toàn quốc kháng chiến (19/12/1946)**', '1946-12-19', 1.1, 100.0, 250.0) ON CONFLICT DO NOTHING;
INSERT INTO historical_topics (id, period_id, code, public_id, title, summary, content_markdown, historical_date, importance_weight, pos_x, pos_y) VALUES ('c1030303-cccc-cccc-cccc-cccccccccccc', 'a1111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'TOPIC_VIET_BAC_1947', 'topic-viet-bac-1947', 'Chiến dịch Việt Bắc Thu - Đông (1947)', 'Cuộc phản công đánh bại đòn tiến công chớp nhoáng của Pháp lên căn cứ địa Việt Bắc, bảo toàn cơ quan đầu não kháng chiến.', '## 01. Bối cảnh lịch sử
- Tháng 3/1947, tướng Bollaert sang làm Cao ủy Pháp ở Đông Dương, đề ra kế hoạch tiến công lên Việt Bắc nhằm tiêu diệt đầu não kháng chiến và quân chủ lực của ta, kết thúc nhanh chiến tranh.
- Quân Pháp huy động hơn 12.000 quân tinh nhuệ, chia thành 2 gọng kìm thủy - bộ bao vây căn cứ địa Việt Bắc.

## 02. Diễn biến chiến dịch
- Ngày 07/10/1947: Pháp nhảy dù xuống Bắc Kạn, Chợ Đồn, Chợ Mới.
- Binh đoàn bộ binh Pháp từ Lạng Sơn theo Đường số 4 lên Cao Bằng; Binh đoàn hỗn hợp thủy bộ từ Hà Nội ngược sông Hồng, sông Lô lên Tuyên Quang.
- Quân ta chủ động phục kích, đánh trúng các điểm yếu của địch:
  - Trận Đoan Hùng, Khe Lau trên sông Lô bắn chìm nhiều tàu chiến, ca nô giặc.
  - Phục kích Đường số 4 (đèo Bông Lau) phá hủy đoàn xe quân sự địch.
- Ngày 19/12/1947: Đại bộ phận quân Pháp rút khỏi Việt Bắc, chiến dịch hoàn toàn thắng lợi.

## 03. Kết quả & Ý nghĩa lịch sử
- Ta loại khỏi vòng chiến đấu hơn 6.000 tên địch, bắn rơi 16 máy bay, bắn chìm 11 tàu chiến và ca nô.
- Căn cứ địa Việt Bắc được giữ vững; cơ quan đầu não kháng chiến an toàn tuyệt đối.
- Làm phá sản hoàn toàn chiến lược ''Đánh nhanh thắng nhanh'' của Pháp, buộc chúng chuyển sang ''Đánh lâu dài''.

## 04. Bài học kinh nghiệm & Tư liệu trích dẫn
- Bài học về nghệ thuật tổ chức phục kích đường thủy và đường bộ; phân tán lực lượng địch để tiêu diệt từng bộ phận.
- Chiến thắng Việt Bắc khẳng định đường lối kháng chiến toàn dân, toàn diện, trường kỳ của Đảng là hoàn toàn đúng đắn.', '1947-10-07', 1.1, 100.0, 400.0) ON CONFLICT DO NOTHING;
INSERT INTO historical_topics (id, period_id, code, public_id, title, summary, content_markdown, historical_date, importance_weight, pos_x, pos_y) VALUES ('c1040404-cccc-cccc-cccc-cccccccccccc', 'a1111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'TOPIC_BIEN_GIOI_1950', 'topic-bien-gioi-1950', 'Chiến dịch Biên giới Thu - Đông (1950)', 'Chiến dịch tiến công lớn đầu tiên của quân ta, khai thông biên giới Việt - Trung, giành quyền chủ động chiến lược trên chiến trường chính Bắc Bộ.', '## 01. Bối cảnh lịch sử
- Đến năm 1950, cách mạng Trung Quốc thành công, nước CHND Trung Hoa ra đời; các nước XHCN công nhận và đặt quan hệ ngoại giao với Việt Nam.
- Pháp thi hành Kế hoạch Rơ-ve nhằm khóa chặt biên giới Việt - Trung bằng hệ thống cứ điểm trên Đường số 4, cô lập căn cứ địa Việt Bắc.
- Tháng 6/1950, Trung ương Đảng quyết định mở Chiến dịch Biên giới nhằm tiêu diệt sinh lực địch, khai thông biên giới và mở rộng căn cứ địa.

## 02. Diễn biến chiến dịch
- Sáng 16/09/1950: Quân ta nổ súng đánh trận then chốt mở màn cứ điểm Đông Khê; ngày 18/9 Đông Khê hoàn toàn giải phóng.
- Mất Đông Khê, hệ thống phòng ngự của Pháp trên Đường số 4 bị cắt làm đôi. Thất Khê bị uy hiếp, Cao Bằng bị cô lập.
- Pháp huy động Binh đoàn Lơ-pa-giơ từ Thất Khê lên và Binh đoàn Sác-tông từ Cao Bằng rút về nhằm hội quân chiếm lại Đông Khê.
- Ta mai phục, chia cắt và tiêu diệt cả hai binh đoàn tinh nhuệ của địch trong rừng núi biên giới.
- Ngày 22/10/1950: Quân Pháp rút khỏi Đường số 4, chiến dịch kết thúc thắng lợi.

## 03. Kết quả & Ý nghĩa lịch sử
- Tiêu diệt và bắt sống hơn 8.000 tên địch, giải phóng dải biên giới dài 750 km với 35 vạn dân.
- Khai thông con đường liên lạc chiến lược giữa Việt Nam với các nước Xã hội chủ nghĩa.
- Đánh dấu bước phát triển nhảy vọt của quân đội ta: Giành quyền chủ động chiến lược trên chiến trường chính Bắc Bộ.

## 04. Bài học kinh nghiệm & Tư liệu trích dẫn
> *''Chống gậy lên non xem trận địa / Vạn trùng núi đón ngọn tây phong / Bề trên ngắm bóng quân thù khiếp / Chiến dịch Biên thùy thắng lợi xong.''*  
> — **Chủ tịch Hồ Chí Minh (Tại đài quan sát Đông Khê, 1950)**', '1950-09-16', 1.3, 100.0, 550.0) ON CONFLICT DO NOTHING;
INSERT INTO historical_topics (id, period_id, code, public_id, title, summary, content_markdown, historical_date, importance_weight, pos_x, pos_y) VALUES ('c1050505-cccc-cccc-cccc-cccccccccccc', 'a1111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'TOPIC_KE_HOACH_NAVA_1953', 'topic-ke-hoach-nava-1953', 'Chiến dịch Tây Bắc (1952)', 'Mở rộng vùng giải phóng Tây Bắc, bảo vệ hậu phương căn cứ kháng chiến và chuẩn bị thế trận quyết chiến chiến lược.', '## 01. Bối cảnh lịch sử
- Sau chiến dịch Biên Giới, Pháp rơi vào thế phòng ngự bị động. Mỹ can thiệp ngày càng sâu vào Đông Dương.
- Tháng 9/1952, Trung ương Đảng quyết định mở chiến dịch Tây Bắc nhằm tiêu diệt sinh lực địch, giải phóng đất đai và đồng bào các dân tộc Tây Bắc, củng cố hậu phương kháng chiến.

## 02. Diễn biến chiến dịch
- Đợt 1 (14/10 - 23/10/1952): Ta tiến công giải phóng Nghĩa Lộ, bao vây và quét sạch phân khu Nghĩa Lộ của địch.
- Đợt 2 (07/11 - 20/11/1952): Quân ta vượt sông Đà đánh chiếm Mộc Châu, Thuận Châu, giải phóng một vùng rộng lớn nối liền Sơn La với Lai Châu.
- Đợt 3 (27/11 - 10/12/1952): Ta đánh vào Nà Sản, tiêu diệt nhiều vị trí ngoại vi, buộc địch phải co cụm phòng ngự bị động.

## 03. Kết quả & Ý nghĩa lịch sử
- Giải phóng 28.000 km² và 25 vạn dân tại địa bàn chiến lược hiểm trở Tây Bắc.
- Phá tan âm mưu thành lập ''Xứ Thái tự trị'' của thực dân Pháp.
- Tạo bàn đạp thế trận trực tiếp để tiến tới trận quyết chiến chiến lược Điện Biên Phủ năm 1954.

## 04. Bài học kinh nghiệm & Tư liệu trích dẫn
- Bài học về phát huy sức mạnh đoàn kết các dân tộc thiểu số Tây Bắc trong kháng chiến.
- Nghệ thuật tác chiến đánh điểm diệt viện ở địa hình rừng núi hiểm trở.', '1952-10-14', 1.0, 50.0, 700.0) ON CONFLICT DO NOTHING;
INSERT INTO historical_topics (id, period_id, code, public_id, title, summary, content_markdown, historical_date, importance_weight, pos_x, pos_y) VALUES ('c1060606-cccc-cccc-cccc-cccccccccccc', 'a1111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'TOPIC_DONG_XUAN_1953_1954', 'topic-dong-xuan-1953-1954', 'Kế hoạch quân sự Nava của Pháp (1953)', 'Nỗ lực tuyệt vọng của thực dân Pháp với sự viện trợ của Mỹ nhằm xoay chuyển cục diện chiến tranh trong vòng 18 tháng.', '## 01. Bối cảnh lịch sử
- Trải qua 8 năm chiến tranh, Pháp chịu thiệt hại nặng nề, ngân sách kiệt quệ, nội bộ mâu thuẫn sâu sắc.
- Tháng 5/1953, với sự đồng ý và viện trợ tài chính của Mỹ, tướng Henri Navarre được cử làm Tổng chỉ huy quân đội viễn chinh Pháp ở Đông Dương, vạch ra ''Kế hoạch Nava''.

## 02. Nội dung kế hoạch Nava
- Giai đoạn 1 (Thu - Đông 1953 và Xuân 1954): Giữ thế phòng ngự chiến lược ở Bắc Bộ, tấn công bình định Trung Bộ và Nam Đông Dương; tập trung lực lượng cơ động lớn ở đồng bằng Bắc Bộ (44 tiểu đoàn).
- Giai đoạn 2 (từ Thu - Đông 1954): Chuyển lực lượng ra Bắc Bộ, tiến hành tiến công chiến lược tiêu diệt chủ lực của ta, buộc ta đàm phán theo điều kiện có lợi cho Pháp trong 18 tháng.
- Tháng 11/1953: Nhận thấy sự điều động của ta về hướng Tây Bắc, Nava vội vã cho quân nhảy dù chiếm Điện Biên Phủ, xây dựng thành ''tập đoàn cứ điểm bất khả xâm phạm''.

## 03. Kết quả & Ý nghĩa lịch sử
- Kế hoạch Nava nhanh chóng bị Đảng ta bẻ gãy bằng các đòn tiến công chiến lược Đông - Xuân 1953 - 1954.
- Quân Pháp bị phân tán lực lượng ra 5 điểm co cụm chiến lược (Đồng bằng Bắc Bộ, Điện Biên Phủ, Xênô, Pleiku, Luông Pha-bang).
- Mâu thuẫn giữa tập trung và phân tán lực lượng của Pháp ngày càng sâu sắc, dẫn thẳng tới thảm bại tại Điện Biên Phủ.

## 04. Bài học kinh nghiệm & Tư liệu trích dẫn
- Chủ trương chiến lược của ta: ''Tập trung lực lượng mở những cuộc tiến công vào những hướng quan trọng về chiến lược mà địch tương đối yếu, nhằm tiêu diệt một bộ phận sinh lực của chúng, giải phóng đất đai, đồng thời buộc chúng phải bị động phân tán lực lượng.''', '1953-05-07', 1.0, 200.0, 700.0) ON CONFLICT DO NOTHING;
INSERT INTO historical_topics (id, period_id, code, public_id, title, summary, content_markdown, historical_date, importance_weight, pos_x, pos_y) VALUES ('c1070707-cccc-cccc-cccc-cccccccccccc', 'a1111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'TOPIC_DIEN_BIEN_PHU_1954', 'topic-dien-bien-phu-1954', 'Chiến dịch Điện Biên Phủ (1954)', 'Đỉnh cao chiến thắng kháng chiến chống Pháp, ''lừng lẫy năm châu, chấn động địa cầu'', đập tan tập đoàn cứ điểm mạnh nhất Đông Dương của Pháp.', '## 01. Bối cảnh lịch sử
- Điện Biên Phủ là thung lũng lòng chảo phì nhiêu ở Tây Bắc, giáp biên giới Lào, án ngữ vị trí chiến lược quân sự sống còn ở Đông Dương.
- Pháp và Mỹ xây dựng Điện Biên Phủ thành Tập đoàn cứ điểm mạnh nhất Đông Dương với 49 cứ điểm, 3 phân khu, 16.200 quân tinh nhuệ, sân bay Mường Thanh và hỏa lực pháo binh khổng lồ, tự tin là ''Pháo đài bất khả xâm phạm''.
- Đầu tháng 12/1953, Bộ Chính trị quyết định chọn Điện Biên Phủ làm điểm quyết chiến chiến lược. Đại tướng Võ Nguyên Giáp được giao làm Tổng tư lệnh kiêm Chỉ huy trưởng chiến dịch.

## 02. Diễn biến 3 đợt tiến công
- **Quyết định lịch sử:** Đại tướng Võ Nguyên Giáp chuyển từ phương châm ''Đánh nhanh thắng nhanh'' sang ''Đánh chắc tiến chắc'' để bảo đảm ''chắc thắng 100% mới đánh''.
- **Đợt 1 (13/03 - 17/03/1954):** Tiêu diệt cụm cứ điểm Him Lam và Độc Lập, bức hàng cứ điểm Bản Kéo, mở toang cánh cửa phía Bắc vào lòng chảo. Quan tư chỉ huy pháo binh Pháp Piroth tự sát.
- **Đợt 2 (30/03 - 26/04/1954):** Đánh chiếm các cao điểm phía Đông (A1, C1, D1, E1). Ta siết chặt vòng vây giao thông hào, bóp nghẹt sân bay Mường Thanh, cắt đứt hoàn toàn tiếp tế hàng không của địch.
- **Đợt 3 (01/05 - 07/05/1954):** Tổng công kích tiêu diệt các cứ điểm còn lại và đồi A1 bằng khối bộc phá nghìn cân. 17h30 ngày 07/05/1954, lá cờ ''Quyết chiến Quyết thắng'' tung bay trên nóc hầm tướng De Castries. Toàn bộ Bộ chỉ huy tập đoàn cứ điểm bị bắt sống.

## 03. Kết quả & Ý nghĩa lịch sử
- Tiêu diệt và bắt sống 16.200 quân tinh nhuệ của Pháp, bắn rơi và phá hủy 62 máy bay, thu toàn bộ vũ khí trang bị.
- Đập tan hoàn toàn ý chí xâm lược của thực dân Pháp và can thiệp Mỹ.
- Đi vào lịch sử dân tộc như một Bạch Đằng, Chi Lăng, Đống Đa của thế kỷ XX, ''Lừng lẫy năm châu, chấn động địa cầu'', đưa đến việc ký kết Hiệp định Genève.

## 04. Bài học kinh nghiệm & Tư liệu trích dẫn
> *''Chiến thắng Điện Biên Phủ như một mốc bằng vàng chói lọi trong lịch sử. Nó ghi nhận nơi chủ nghĩa thực dân lăn xuống dốc và tan rã, đồng thời phong trào giải phóng dân tộc khắp thế giới đang lên cao đến thắng lợi hoàn toàn.''*  
> — **Chủ tịch Hồ Chí Minh (1964)**', '1954-05-07', 1.5, 100.0, 850.0) ON CONFLICT DO NOTHING;
INSERT INTO historical_topics (id, period_id, code, public_id, title, summary, content_markdown, historical_date, importance_weight, pos_x, pos_y) VALUES ('c1080808-cccc-cccc-cccc-cccccccccccc', 'a1111111-aaaa-aaaa-aaaa-aaaaaaaaaaaa', 'TOPIC_GIONEVO_1954', 'topic-gionevo-1954', 'Hiệp định Genève về Đông Dương (1954)', 'Văn bản ngoại giao quốc tế công nhận độc lập, chủ quyền, thống nhất và toàn vẹn lãnh thổ của Việt Nam, Lào, Campuchia.', '## 01. Bối cảnh lịch sử
- Thắng lợi lịch sử của chiến dịch Điện Biên Phủ ngày 07/05/1954 đã giáng đòn quyết định vào ý chí xâm lược của thực dân Pháp.
- Ngày 08/05/1954, Hội nghị Genève về Đông Dương chính thức khai mạc với sự tham gia của 9 đoàn đại biểu (Việt Nam Dân chủ Cộng hòa, Pháp, Liên Xô, Trung Quốc, Mỹ, Anh, Lào, Campuchia và Quốc gia Việt Nam).

## 02. Nội dung Hiệp định
- Các nước tham dự hội nghị cam kết tôn trọng độc lập, chủ quyền, thống nhất và toàn vẹn lãnh thổ của ba nước Việt Nam, Lào, Campuchia; không can thiệp vào công việc nội bộ của các nước này.
- Ngừng bắn đồng thời trên toàn chiến trường Đông Dương.
- Lấy vĩ tuyến 17 (sông Bến Hải, Quảng Trị) làm giới tuyến quân sự tạm thời để tập kết quân đội hai bên; không coi là biên giới chính trị.
- Quy định cuộc Tổng tuyển cử tự do trong cả nước sẽ được tổ chức vào tháng 7/1956 để thống nhất đất nước.

## 03. Kết quả & Ý nghĩa lịch sử
- Là văn bản pháp lý quốc tế đầu tiên ghi nhận các quyền dân tộc cơ bản của nhân dân Việt Nam.
- Chấm dứt hoàn toàn ách thống trị gần một thế kỷ của thực dân Pháp trên bán đảo Đông Dương.
- Miền Bắc được hoàn toàn giải phóng, tiến lên xây dựng Chủ nghĩa Xã hội, trở thành hậu phương lớn cho cuộc đấu tranh thống nhất nước nhà.

## 04. Bài học kinh nghiệm & Tư liệu trích dẫn
- Bài học kết hợp nhuần nhuyễn giữa đấu tranh quân sự và đấu tranh ngoại giao.
- Khẳng định chân lý: Thực lực trên chiến trường là nhân tố quyết định thắng lợi trên bàn đàm phán ngoại giao.', '1954-07-21', 1.2, 100.0, 1000.0) ON CONFLICT DO NOTHING;
INSERT INTO historical_topics (id, period_id, code, public_id, title, summary, content_markdown, historical_date, importance_weight, pos_x, pos_y) VALUES ('d2010101-dddd-dddd-dddd-dddddddddddd', 'b2222222-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'TOPIC_DONG_KHOI_1959_1960', 'topic-dong-khoi-1959-1960', 'Phong trào Đồng Khởi Bến Tre (1959 - 1960)', 'Phong trào nổi dậy đồng loạt của đồng bào miền Nam, chuyển cách mạng miền Nam từ thế giữ gìn lực lượng sang thế tiến công.', '## 01. Bối cảnh lịch sử
- Sau Hiệp định Genève (1954), đế quốc Mỹ nhảy vào miền Nam, dựng lên chính quyền tay sai Ngô Đình Diệm nhằm chia cắt lâu dài đất nước ta.
- Mỹ - Diệm thi hành Luật 10/59 man rợ ''đặt cộng sản ra ngoài vòng pháp luật'', lê máy chém đi khắp miền Nam khủng bố, đàn áp dã man nhân dân yêu nước.
- Tháng 1/1959, Hội nghị Trung ương 15 của Đảng xác định con đường cơ bản của cách mạng miền Nam là khởi nghĩa giành chính quyền về tay nhân dân bằng con đường đấu tranh chính trị kết hợp vũ trang.

## 02. Diễn biến phong trào
- Ngày 17/01/1960: Dưới sự lãnh đạo của Tỉnh ủy Bến Tre (tiêu biểu là nữ tướng Nguyễn Thị Định), nhân dân 3 xã Định Thủy, Phước Hiệp, Bình Khánh (huyện Mỏ Cày) đồng loạt nổi dậy với súng ngựa trời, giáo mác, trống mõ.
- Phong trào nhanh chóng lan rộng ra toàn huyện Mỏ Cày, tỉnh Bến Tre và toàn miền Nam, Tây Nguyên, Trung Bộ.
- Quần chúng bao vây đồn bốt, trừng trị ác ôn, tịch thu ruộng đất chia cho dân cày nghèo.

## 03. Kết quả & Ý nghĩa lịch sử
- Phá vỡ từng mảng lớn hệ thống chính quyền kìm kẹp của địch ở nông thôn (giải phóng 1.383 trên tổng số 2.627 xã).
- Giáng đòn bất ngờ làm sụp đổ từng mảng lớn chính quyền tay sai Ngô Đình Diệm.
- Đưa cách mạng miền Nam chuyển từ thế giữ gìn lực lượng sang thế tiến công liên tục; dẫn tới sự ra đời của Mặt trận Dân tộc Giải phóng miền Nam Việt Nam (20/12/1960).

## 04. Bài học kinh nghiệm & Tư liệu trích dẫn
- Nghệ thuật kết hợp ba mũi giáp công: Quân sự, Chính trị và Binh vận.
- Sức mạnh vĩ đại của ''Đội quân tóc dài'' phụ nữ Bến Tre trong phong trào Đồng Khởi.', '1960-01-17', 1.2, 450.0, 100.0) ON CONFLICT DO NOTHING;
INSERT INTO historical_topics (id, period_id, code, public_id, title, summary, content_markdown, historical_date, importance_weight, pos_x, pos_y) VALUES ('d2020202-dddd-dddd-dddd-dddddddddddd', 'b2222222-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'TOPIC_CHIEN_TRANH_DAC_BIET_1961_1965', 'topic-chien-tranh-dac-biet-1961-1965', 'Chiến thắng Ấp Bắc (1963)', 'Trận đánh khẳng định quân và dân miền Nam hoàn toàn có khả năng đánh bại chiến thuật ''Trực thăng vận'' và ''Thiết xa vận'' của Mỹ.', '## 01. Bối cảnh lịch sử
- Sau thất bại của chính sách thực dân mới kiểu cũ, từ năm 1961, Mỹ tiến hành chiến lược ''Chiến tranh Đặc biệt'' ở miền Nam với công thức: Quân đội Sài Gòn + Cố vấn, vũ khí, phương tiện chiến tranh Mỹ + Quốc sách ''Ấp chiến lược''.
- Mỹ ồ ạt đưa các chiến thuật hiện đại như ''Trực thăng vận'' và ''Thiết xa vận'' nhằm tiêu diệt lực lượng vũ trang giải phóng.

## 02. Diễn biến trận đánh
- Ngày 02/01/1963: Địch huy động hơn 2.000 quân ngụy với sự yểm trợ của trực thăng vũ trang và xe bọc thép M113 tấn công vào Ấp Bắc (xã Tân Phú, Cai Lậy, Mỹ Tho).
- Lực lượng ta chỉ có 2 đại đội bộ đội địa phương và du kích nhưng kiên cường bám trụ công sự, đánh lui 5 đợt tiến công của địch.
- Quân ta bắn rơi và làm hỏng 16 máy bay trực thăng, bắn cháy 3 xe bọc thép M113, bẻ gãy hoàn toàn các mũi tiến công của quân ngụy.

## 03. Kết quả & Ý nghĩa lịch sử
- Đánh dấu sự phá sản bước đầu của chiến thuật ''Trực thăng vận'' và ''Thiết xa vận'' của Mỹ.
- Chứng minh quân và dân miền Nam hoàn toàn có khả năng đánh bại quân đội Sài Gòn có trang bị vũ khí hiện đại của Mỹ.
- Dấy lên cao trào ''Thi đua Ấp Bắc, giết giặc lập công'' trên khắp chiến trường miền Nam.

## 04. Bài học kinh nghiệm & Tư liệu trích dẫn
- Nghệ thuật lập trận địa đánh địch bằng vũ khí thông thường kết hợp hầm chông, bẫy mìn.
- Khẳng định ý chí kiên cường và lòng dũng cảm quyết định cục diện trận đánh trước ưu thế vũ khí hiện đại của kẻ thù.', '1963-01-02', 1.1, 450.0, 250.0) ON CONFLICT DO NOTHING;
INSERT INTO historical_topics (id, period_id, code, public_id, title, summary, content_markdown, historical_date, importance_weight, pos_x, pos_y) VALUES ('d2030303-dddd-dddd-dddd-dddddddddddd', 'b2222222-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'TOPIC_AP_BAC_1963', 'topic-ap-bac-1963', 'Đánh bại Chiến tranh Đặc biệt (1961 - 1965)', 'Quân và dân miền Nam đập tan chiến lược Chiến tranh Đặc biệt của đế quốc Mỹ với các chiến thắng Bình Giã, An Lão, Ba Gia, Đồng Xoài.', '## 01. Bối cảnh lịch sử
- Chiến lược ''Chiến tranh Đặc biệt'' (1961 - 1965) là hình thức chiến tranh xâm lược thực dân mới của Mỹ, thực hiện bằng quân đội tay sai dưới sự chỉ huy của cố vấn quân sự Mỹ.
- Mục tiêu then chốt của Mỹ là lập 17.000 ''Ấp chiến lược'' để tách dân khỏi cách mạng, cô lập và tiêu diệt Quân Giải phóng.

## 02. Quá trình đánh bại chiến lược
- **Mặt trận phá ''Ấp chiến lược'':** Quần chúng kiên quyết đấu tranh ''một tấc không đi, một ly không dời'', phá ấp chiến lược biến thành làng chiến đấu.
- **Mặt trận đô thị:** Phong trào đấu tranh chính trị sôi sục của học sinh, sinh viên, phật tử đòi lật đổ chế độ Diệm, dẫn đến cuộc đảo chính lật đổ Ngô Đình Diệm (11/1963).
- **Mặt trận quân sự tiêu diệt sinh lực địch:**
  - Chiến thắng Bình Giã (Bà Rịa, 12/1964): Đánh bại chiến thuật trực thăng vận, tiêu diệt nhiều tiểu đoàn quân chủ lực ngụy.
  - Các chiến thắng An Lão (Bình Định), Ba Gia (Quảng Ngãi), Đồng Xoài (Bình Phước) trong Đông - Xuân 1964 - 1965.

## 03. Kết quả & Ý nghĩa lịch sử
- Phá sản hoàn toàn chiến lược ''Chiến tranh Đặc biệt'' của đế quốc Mỹ ở miền Nam.
- Buộc Mỹ phải chuyển sang chiến lược ''Chiến tranh Cục bộ'', trực tiếp đưa quân viễn chinh Mỹ vào tham chiến, đánh dấu nấc thang leo thang chiến tranh mới.

## 04. Bài học kinh nghiệm & Tư liệu trích dẫn
- Bài học kết hợp nhuần nhuyễn giữa đấu tranh chính trị quần chúng và đấu tranh vũ trang của các quả đấm chủ lực.
- Khả năng làm thất bại chiến lược chiến tranh mới của chủ nghĩa đế quốc bằng sức mạnh tổng hợp của chiến tranh nhân dân.', '1965-06-01', 1.2, 450.0, 400.0) ON CONFLICT DO NOTHING;
INSERT INTO historical_topics (id, period_id, code, public_id, title, summary, content_markdown, historical_date, importance_weight, pos_x, pos_y) VALUES ('d2040404-dddd-dddd-dddd-dddddddddddd', 'b2222222-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'TOPIC_CHIEN_TRANH_CUC_BO_1965_1968', 'topic-chien-tranh-cuc-bo-1965-1968', 'Tổng tiến công và nổi dậy Tết Mậu Thân (1968)', 'Cuộc tập kích chiến lược bất ngờ vào sào huyệt địch ở các đô thị miền Nam, buộc Mỹ phải tuyên bố phi Mỹ hóa chiến tranh và ngồi vào bàn đàm phán Paris.', '## 01. Bối cảnh lịch sử
- Sau thất bại trong 2 mùa khô 1965 - 1966 và 1966 - 1967 của chiến lược ''Chiến tranh Cục bộ'', Mỹ lúng túng trên chiến trường và chịu áp lực phản chiến dữ dội tại nước Mỹ.
- Năm 1968 là năm bầu cử Tổng thống Mỹ. Trung ương Đảng chủ trương mở cuộc Tổng tiến công và nổi dậy đồng loạt nhằm giáng đòn quyết định vào ý chí xâm lược của giới cầm quyền Washington.

## 02. Diễn biến cuộc tập kích
- Đêm 30 rạng sáng ngày 31/01/1968 (đêm Giao thừa Tết Mậu Thân): Quân Giải phóng đồng loạt nổ súng tiến công vào hầu hết các thành phố, thị xã, căn cứ quân sự trên toàn miền Nam.
- Tại Sài Gòn: Các đội Biệt động quả cảm bất ngờ đánh thẳng vào các cơ quan đầu não địch: Tòa Đại sứ Mỹ, Dinh Độc Lập, Bộ Tổng tham mưu ngụy, Đài phát thanh Sài Gòn.
- Tại Huế: Ta làm chủ thành phố suốt 26 ngày đêm, kéo cờ Mặt trận Giải phóng trên đỉnh Cột Cờ Phu Văn Lâu.

## 03. Kết quả & Ý nghĩa lịch sử
- Tiêu diệt và loại khỏi vòng chiến đấu 15 vạn tên địch, phá hủy lượng lớn máy bay, xe cơ giới và kho tàng.
- Đập tan ảo tưởng ''chiến thắng'' của quân Mỹ, làm lung lay tận gốc rễ ý chí xâm lược của chính giới Mỹ.
- Buộc Tổng thống Johnson phải tuyên bố ''Phi Mỹ hóa'' chiến tranh, ngừng ném bom miền Bắc và chấp nhận ngồi vào bàn đàm phán tại Hội nghị Paris.

## 04. Bài học kinh nghiệm & Tư liệu trích dẫn
> *''Tiến lên! Toàn thắng ắt về ta!''*  
> — **Thơ chúc Tết Mậu Thân 1968 của Chủ tịch Hồ Chí Minh**', '1968-01-30', 1.4, 450.0, 550.0) ON CONFLICT DO NOTHING;
INSERT INTO historical_topics (id, period_id, code, public_id, title, summary, content_markdown, historical_date, importance_weight, pos_x, pos_y) VALUES ('d2050505-dddd-dddd-dddd-dddddddddddd', 'b2222222-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'TOPIC_MAU_THAN_1968', 'topic-mau-than-1968', 'Điện Biên Phủ trên không (Hà Nội 1972)', '12 ngày đêm kiên cường bắn rơi 81 máy bay (trong đó có 34 pháo đài bay B-52), đập tan cuộc tập kích chiến lược bằng không quân của Mỹ.', '## 01. Bối cảnh lịch sử
- Đến cuối năm 1972, sau thất bại nặng nề trên chiến trường miền Nam, Mỹ buộc phải dự thảo Hiệp định Paris nhưng lại tìm cách trì hoãn việc ký kết.
- Nhằm lật ngược thế cờ trên bàn đàm phán, Tổng thống Nixon ra lệnh mở chiến dịch Linebacker II: Dùng pháo đài bay chiến lược B-52 tập kích ồ ạt hủy diệt Hà Nội, Hải Phòng và các thành phố lớn miền Bắc suốt 12 ngày đêm.

## 02. Diễn biến 12 ngày đêm kiên cường
- Từ đêm 18/12 đến 29/12/1972: Mỹ huy động gần 200 siêu pháo đài bay B-52 cùng hơn 1.000 máy bay chiến thuật ném hơn 100.000 tấn bom xuống Hà Nội (tiêu biểu như vụ rải thảm bom Khâm Thiên, Bệnh viện Bạch Mai).
- Quân chủng Phòng không - Không quân cùng quân dân Thủ đô chuẩn bị kỹ lưỡng trận địa tên lửa SAM-2, pháo phòng không và radar bám sát mục tiêu.
- Đêm 18/12: Chiếc B-52 đầu tiên bị bắn rơi tại Phù Lỗ (Đông Anh).
- Đêm 26/12: Trận đánh then chốt, quân ta bắn rơi 8 chiếc B-52 chỉ trong một đêm.
- Phi công Phạm Tuân và Vũ Xuân Thiều lập công xuất sắc bắn hạ B-52 trên bầu trời đêm.

## 03. Kết quả & Ý nghĩa lịch sử
- Bắn rơi 81 máy bay hiện đại của Mỹ, trong đó có 34 ''pháo đài bay'' B-52 và 5 máy bay F-111, bắt sống hàng chục phi công Mỹ.
- Đập tan hoàn toàn cuộc tập kích chiến lược bằng không quân lớn nhất trong lịch sử chiến tranh của đế quốc Mỹ.
- Buộc Mỹ phải tuyên bố chấm dứt ném bom và đặt bút ký Hiệp định Paris ngày 27/01/1973 theo đúng các điều khoản ta đã dự thảo.

## 04. Bài học kinh nghiệm & Tư liệu trích dẫn
- Tầm nhìn tiên tri thiên tài của Bác Hồ: *''Sớm muộn gì đế quốc Mỹ cũng sẽ đưa B-52 ra đánh Hà Nội rồi có thua nó mới chịu thua... Ở Việt Nam, Mỹ nhất định thua, nhưng nó chỉ chịu thua sau khi thua trên bầu trời Hà Nội.''* (1962).', '1972-12-18', 1.3, 450.0, 700.0) ON CONFLICT DO NOTHING;
INSERT INTO historical_topics (id, period_id, code, public_id, title, summary, content_markdown, historical_date, importance_weight, pos_x, pos_y) VALUES ('d2060606-dddd-dddd-dddd-dddddddddddd', 'b2222222-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'TOPIC_VIET_NAM_HOA_1969_1973', 'topic-viet-nam-hoa-1969-1973', 'Hiệp định Paris về Việt Nam (1973)', 'Buộc Mỹ phải rút hết quân đội và quân đồng minh về nước, cam kết tôn trọng độc lập, chủ quyền, tạo thời cơ chiến lược ''Mỹ cút, ngụy nhào''.', '## 01. Bối cảnh lịch sử
- Thắng lợi vang dội của cuộc Tiến công chiến lược 1972 và kỳ tích ''Điện Biên Phủ trên không'' đã đập tan mưu đồ thương lượng trên thế mạnh của Mỹ.
- Ngày 27/01/1973, Hiệp định Paris về chấm dứt chiến tranh, lập lại hòa bình ở Việt Nam chính thức được ký kết giữa 4 bên tham chiến.

## 02. Nội dung Hiệp định
- Hoa Kỳ và các nước cam kết tôn trọng độc lập, chủ quyền, thống nhất và toàn vẹn lãnh thổ của Việt Nam.
- Hoa Kỳ phải chấm dứt hoàn toàn chiến tranh xâm lược, rút hết quân đội Mỹ và quân đồng minh về nước trong vòng 60 ngày, phá hủy các căn cứ quân sự.
- Các bên ngừng bắn tại chỗ và trao trả tù binh bị bắt.
- Nhân dân miền Nam tự quyết định tương lai chính trị thông qua Tổng tuyển cử tự do, dân chủ.

## 03. Kết quả & Ý nghĩa lịch sử
- Là thắng lợi lịch sử của nền ngoại giao cách mạng Việt Nam kết hợp chặt chẽ với thắng lợi quân sự và chính trị.
- Đã hoàn thành mục tiêu chiến lược cơ bản: ''Đánh cho Mỹ cút'', tạo ra so sánh lực lượng có lợi vượt bậc trên chiến trường để tiến tới ''Đánh cho ngụy nhào''.

## 04. Bài học kinh nghiệm & Tư liệu trích dẫn
> *''Đánh cho Mỹ cút, đánh cho ngụy nhào / Bắc Nam sum họp, xuân nào vui hơn!''*  
> — **Thơ chúc Tết Kỷ Dậu 1969 của Bác Hồ**', '1973-01-27', 1.3, 450.0, 850.0) ON CONFLICT DO NOTHING;
INSERT INTO historical_topics (id, period_id, code, public_id, title, summary, content_markdown, historical_date, importance_weight, pos_x, pos_y) VALUES ('d2070707-dddd-dddd-dddd-dddddddddddd', 'b2222222-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'TOPIC_PARI_1973', 'topic-pari-1973', 'Chiến dịch Tây Nguyên (1975)', 'Đòn điểm huyệt chiến lược mở màn cuộc Tổng tiến công mùa Xuân 1975, làm rối loạn và tan rã hệ thống phòng thủ của quân đội Sài Gòn.', '## 01. Bối cảnh lịch sử
- Cuối năm 1974 - đầu năm 1975, Bộ Chính trị Trung ương Đảng họp đề ra Kế hoạch giải phóng miền Nam trong hai năm 1975 - 1976, đồng thời dự kiến nếu thời cơ đến thì giải phóng miền Nam ngay trong năm 1975.
- Tây Nguyên được chọn làm hướng tiến công chiến lược mở màn vì đây là địa bàn chiến lược hiểm trở nhưng quân địch bố phòng sơ hở do nhận định ta sẽ đánh ở Bắc Tây Nguyên (Pleiku, Kon Tum).

## 02. Diễn biến chiến dịch
- **Nghi binh chiến lược:** Ta cho lực lượng phô trương thanh thế ở Pleiku và Kon Tum để thu hút chủ lực địch lên phía Bắc.
- **Đòn điểm huyệt Buôn Ma Thuột (10/03/1975):** Ta bất ngờ giáng đòn sấm sét đánh thẳng vào thị xã Buôn Ma Thuột. Sau hơn 30 giờ chiến đấu dũng mãnh, quân ta hoàn toàn làm chủ thị xã.
- Địch điều Trung đoàn 45 phản kích hòng tái chiếm nhưng bị ta đón lỏng tiêu diệt gọn.
- Ngày 14/03/1975: Tổng thống Nguyễn Văn Thiệu hoảng loạn ra lệnh rút bỏ toàn bộ Tây Nguyên về giữ vùng duyên hải miền Trung.
- Trên đường rút chạy theo Đường số 7, quân đoàn 2 ngụy bị quân ta truy kích tiêu diệt và tan rã gần như hoàn toàn.

## 03. Kết quả & Ý nghĩa lịch sử
- Tiêu diệt và làm tan rã toàn bộ Quân đoàn 2 - Quân khu 2 của ngụy, giải phóng toàn bộ địa bàn chiến lược Tây Nguyên với hơn 60 vạn dân.
- Chuyển cuộc kháng chiến chống Mỹ từ tiến công chiến lược thành cuộc Tổng tiến công chiến lược trên toàn chiến trường miền Nam.

## 04. Bài học kinh nghiệm & Tư liệu trích dẫn
- Nghệ thuật nghi binh lừa địch bậc thầy: ''Điều địch đến nơi ta chọn, đánh địch theo cách của ta''.
- Chọn đúng điểm huyệt hiểm yếu làm rung chuyển và sụp đổ toàn bộ thế trận phòng ngự chiến lược của đối phương.', '1975-03-04', 1.2, 450.0, 1000.0) ON CONFLICT DO NOTHING;
INSERT INTO historical_topics (id, period_id, code, public_id, title, summary, content_markdown, historical_date, importance_weight, pos_x, pos_y) VALUES ('d2080808-dddd-dddd-dddd-dddddddddddd', 'b2222222-bbbb-bbbb-bbbb-bbbbbbbbbbbb', 'TOPIC_MUA_XUAN_1975', 'topic-mua-xuan-1975', 'Chiến dịch Hồ Chí Minh lịch sử (1975)', 'Đỉnh cao cuộc Tổng tiến công và nổi dậy mùa Xuân 1975, giải phóng hoàn toàn miền Nam vào trưa 30/4/1975, thống nhất đất nước.', '## 01. Bối cảnh lịch sử
- Sau thắng lợi vang dội của Chiến dịch Tây Nguyên và Chiến dịch Huế - Đà Nẵng, Bộ Chính trị nhận định thời cơ chiến lược ngàn năm có một đã tới: ''Thần tốc, thần tốc hơn nữa; táo bạo, táo bạo hơn nữa; tranh thủ từng giờ, từng phút, xốc tới mặt trận, giải phóng miền Nam''.
- Ngày 14/04/1975, Bộ Chính trị quyết định đổi tên chiến dịch giải phóng Sài Gòn - Gia Định thành **Chiến dịch Hồ Chí Minh**.

## 02. Diễn biến 5 cánh quân tiến về Sài Gòn
- Ta tập trung lực lượng áp đảo gồm 5 quân đoàn lớn (Quân đoàn 1, 2, 3, 4 và Đoàn 232) đồng loạt tiến công theo 5 hướng: Bắc, Tây Bắc, Đông, Đông Nam và Tây Nam.
- 17h ngày 26/04/1975: Chiến dịch chính thức mở màn bằng loạt hỏa lực pháo binh dữ dội đánh vào các căn cứ ngoại vi.
- Ngày 28/04/1975: Phi đội Quyết Thắng (dẫn đầu bởi phi công Nguyễn Thành Trung) dùng máy bay A-37 thu được của địch ném bom sân bay Tân Sơn Nhất.
- Sáng 30/04/1975: Các cánh quân đồng loạt tiến vào trung tâm thành phố Sài Gòn, đánh chiếm các mục tiêu chiến lược: Sân bay Tân Sơn Nhất, Bộ Tổng tham mưu, Tòa Đại sứ Mỹ, Biệt khu Thủ đô.
- Đúng 10h45 ngày 30/04/1975: Xe tăng 390 húc đổ cổng chính Dinh Độc Lập; xe tăng 843 tiến vào cắm cờ giải phóng trên nóc Dinh.
- 11h30 ngày 30/04/1975: Tổng thống ngụy quyền Dương Văn Minh tuyên bố đầu hàng không điều kiện. Sài Gòn hoàn toàn giải phóng.

## 03. Kết quả & Ý nghĩa lịch sử
- Đập tan hoàn toàn bộ máy chính quyền và quân đội tay sai Sài Gòn, giải phóng hoàn toàn miền Nam.
- Kết thúc vẻ vang 30 năm chiến tranh giải phóng dân tộc và bảo vệ Tổ quốc (1945 - 1975), chấm dứt vĩnh viễn ách thống trị của chủ nghĩa thực dân, đế quốc.
- Thu non sông về một mối, mở ra kỷ nguyên mới: Cả nước độc lập, thống nhất và đi lên Chủ nghĩa Xã hội.

## 04. Bài học kinh nghiệm & Tư liệu trích dẫn
> *''Năm tháng sẽ trôi qua, nhưng thắng lợi của nhân dân ta trong sự nghiệp kháng chiến chống Mỹ cứu nước mãi mãi được ghi vào lịch sử dân tộc ta như một trong những trang chói lọi nhất, một biểu tượng sáng ngời về sự toàn thắng của chủ nghĩa anh hùng cách mạng và trí tuệ con người.''*  
> — **Đại hội đại biểu toàn quốc lần thứ IV của Đảng (1976)**', '1975-04-30', 1.5, 450.0, 1150.0) ON CONFLICT DO NOTHING;
INSERT INTO topic_relations (id, source_topic_id, target_topic_id, relation_type, public_id, weight) VALUES ('e0101010-eeee-eeee-eeee-eeeeeeeeeeee', 'c1010101-cccc-cccc-cccc-cccccccccccc', 'c1020202-cccc-cccc-cccc-cccccccccccc', 'PREREQUISITE', 'relation-cm-thang-tam-toan-quoc-khang-chien', 1.0) ON CONFLICT DO NOTHING;
INSERT INTO topic_relations (id, source_topic_id, target_topic_id, relation_type, public_id, weight) VALUES ('e0202020-eeee-eeee-eeee-eeeeeeeeeeee', 'c1020202-cccc-cccc-cccc-cccccccccccc', 'c1030303-cccc-cccc-cccc-cccccccccccc', 'PREREQUISITE', 'relation-toan-quoc-khang-chien-viet-bac', 1.0) ON CONFLICT DO NOTHING;
INSERT INTO topic_relations (id, source_topic_id, target_topic_id, relation_type, public_id, weight) VALUES ('e0303030-eeee-eeee-eeee-eeeeeeeeeeee', 'c1030303-cccc-cccc-cccc-cccccccccccc', 'c1040404-cccc-cccc-cccc-cccccccccccc', 'PREREQUISITE', 'relation-viet-bac-bien-gioi', 1.0) ON CONFLICT DO NOTHING;
INSERT INTO topic_relations (id, source_topic_id, target_topic_id, relation_type, public_id, weight) VALUES ('e0404040-eeee-eeee-eeee-eeeeeeeeeeee', 'c1040404-cccc-cccc-cccc-cccccccccccc', 'c1050505-cccc-cccc-cccc-cccccccccccc', 'PREREQUISITE', 'relation-bien-gioi-ke-hoach-nava', 1.0) ON CONFLICT DO NOTHING;
INSERT INTO topic_relations (id, source_topic_id, target_topic_id, relation_type, public_id, weight) VALUES ('e0505050-eeee-eeee-eeee-eeeeeeeeeeee', 'c1050505-cccc-cccc-cccc-cccccccccccc', 'c1060606-cccc-cccc-cccc-cccccccccccc', 'PREREQUISITE', 'relation-nava-dong-xuan', 1.0) ON CONFLICT DO NOTHING;
INSERT INTO topic_relations (id, source_topic_id, target_topic_id, relation_type, public_id, weight) VALUES ('e0606060-eeee-eeee-eeee-eeeeeeeeeeee', 'c1050505-cccc-cccc-cccc-cccccccccccc', 'c1070707-cccc-cccc-cccc-cccccccccccc', 'PREREQUISITE', 'relation-nava-dien-bien-phu', 1.0) ON CONFLICT DO NOTHING;
INSERT INTO topic_relations (id, source_topic_id, target_topic_id, relation_type, public_id, weight) VALUES ('e0707070-eeee-eeee-eeee-eeeeeeeeeeee', 'c1060606-cccc-cccc-cccc-cccccccccccc', 'c1070707-cccc-cccc-cccc-cccccccccccc', 'PREREQUISITE', 'relation-dong-xuan-dien-bien-phu', 1.0) ON CONFLICT DO NOTHING;
INSERT INTO topic_relations (id, source_topic_id, target_topic_id, relation_type, public_id, weight) VALUES ('e0808080-eeee-eeee-eeee-eeeeeeeeeeee', 'c1070707-cccc-cccc-cccc-cccccccccccc', 'c1080808-cccc-cccc-cccc-cccccccccccc', 'PREREQUISITE', 'relation-dien-bien-phu-gionevo', 1.0) ON CONFLICT DO NOTHING;
INSERT INTO topic_relations (id, source_topic_id, target_topic_id, relation_type, public_id, weight) VALUES ('e0909090-eeee-eeee-eeee-eeeeeeeeeeee', 'd2010101-dddd-dddd-dddd-dddddddddddd', 'd2020202-dddd-dddd-dddd-dddddddddddd', 'PREREQUISITE', 'relation-dong-khoi-chien-tranh-dac-biet', 1.0) ON CONFLICT DO NOTHING;
INSERT INTO topic_relations (id, source_topic_id, target_topic_id, relation_type, public_id, weight) VALUES ('e1010101-eeee-eeee-eeee-eeeeeeeeeeee', 'd2020202-dddd-dddd-dddd-dddddddddddd', 'd2030303-dddd-dddd-dddd-dddddddddddd', 'PREREQUISITE', 'relation-chien-tranh-dac-biet-ap-bac', 1.0) ON CONFLICT DO NOTHING;
INSERT INTO topic_relations (id, source_topic_id, target_topic_id, relation_type, public_id, weight) VALUES ('e1111111-eeee-eeee-eeee-eeeeeeeeeeee', 'd2020202-dddd-dddd-dddd-dddddddddddd', 'd2040404-dddd-dddd-dddd-dddddddddddd', 'PREREQUISITE', 'relation-chien-tranh-dac-biet-cuc-bo', 1.0) ON CONFLICT DO NOTHING;
INSERT INTO topic_relations (id, source_topic_id, target_topic_id, relation_type, public_id, weight) VALUES ('e1212121-eeee-eeee-eeee-eeeeeeeeeeee', 'd2040404-dddd-dddd-dddd-dddddddddddd', 'd2050505-dddd-dddd-dddd-dddddddddddd', 'PREREQUISITE', 'relation-chien-tranh-cuc-bo-mau-than', 1.0) ON CONFLICT DO NOTHING;
INSERT INTO topic_relations (id, source_topic_id, target_topic_id, relation_type, public_id, weight) VALUES ('e1313131-eeee-eeee-eeee-eeeeeeeeeeee', 'd2050505-dddd-dddd-dddd-dddddddddddd', 'd2060606-dddd-dddd-dddd-dddddddddddd', 'PREREQUISITE', 'relation-mau-than-viet-nam-hoa', 1.0) ON CONFLICT DO NOTHING;
INSERT INTO topic_relations (id, source_topic_id, target_topic_id, relation_type, public_id, weight) VALUES ('e1414141-eeee-eeee-eeee-eeeeeeeeeeee', 'd2060606-dddd-dddd-dddd-dddddddddddd', 'd2070707-dddd-dddd-dddd-dddddddddddd', 'PREREQUISITE', 'relation-viet-nam-hoa-pari', 1.0) ON CONFLICT DO NOTHING;
INSERT INTO topic_relations (id, source_topic_id, target_topic_id, relation_type, public_id, weight) VALUES ('e1515151-eeee-eeee-eeee-eeeeeeeeeeee', 'd2070707-dddd-dddd-dddd-dddddddddddd', 'd2080808-dddd-dddd-dddd-dddddddddddd', 'PREREQUISITE', 'relation-pari-mua-xuan-1975', 1.0) ON CONFLICT DO NOTHING;
INSERT INTO questions (id, topic_id, content, difficulty_level, irt_b, irt_a, irt_c, explanation, source_reference) VALUES ('4b60ae50-46cf-402b-8a4f-67de89c8d01d', 'c1010101-cccc-cccc-cccc-cccccccccccc', 'Bản Tuyên ngôn Độc lập khai sinh nước Việt Nam Dân chủ Cộng hòa được Chủ tịch Hồ Chí Minh đọc vào ngày nào?', 'EASY', -1.2, 1.1, 0.25, 'Ngày 2/9/1945, tại Quảng trường Ba Đình (Hà Nội), Chủ tịch Hồ Chí Minh đọc Tuyên ngôn Độc lập.', 'SGK Lịch sử 12, NXB Giáo dục') ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('bbf8a359-1c22-4683-bbc3-95ee5f02eb7b', '4b60ae50-46cf-402b-8a4f-67de89c8d01d', 'A', 'Ngày 19 tháng 8 năm 1945', FALSE, 1) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('bcfcdbc0-bd00-4705-bc9b-5381e935af38', '4b60ae50-46cf-402b-8a4f-67de89c8d01d', 'B', 'Ngày 2 tháng 9 năm 1945', TRUE, 2) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('0749ec5b-b6a4-4dcd-b327-423744d51532', '4b60ae50-46cf-402b-8a4f-67de89c8d01d', 'C', 'Ngày 23 tháng 8 năm 1945', FALSE, 3) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('95065409-f032-4d4b-b208-5382aa43e67c', '4b60ae50-46cf-402b-8a4f-67de89c8d01d', 'D', 'Ngày 30 tháng 8 năm 1945', FALSE, 4) ON CONFLICT DO NOTHING;
INSERT INTO questions (id, topic_id, content, difficulty_level, irt_b, irt_a, irt_c, explanation, source_reference) VALUES ('c4964900-3e91-4713-a697-56e13ed5847e', 'c1010101-cccc-cccc-cccc-cccccccccccc', 'Sự kiện nào đánh dấu chế độ phong kiến Việt Nam hoàn toàn sụp đổ trong Cách mạng Tháng Tám 1945?', 'MEDIUM', 0.1, 1.2, 0.25, 'Ngày 30/8/1945, tại Huế, vua Bảo Đại tuyên bố thoái vị trao ấn kiếm cho đại diện chính phủ Việt Nam Dân chủ Cộng hòa.', 'SGK Lịch sử 12') ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('117a248d-3832-49fc-8beb-9efd31513a70', 'c4964900-3e91-4713-a697-56e13ed5847e', 'A', 'Khởi nghĩa thắng lợi ở Hà Nội', FALSE, 1) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('ba281f0e-5f70-4811-aed3-503bbcf83be7', 'c4964900-3e91-4713-a697-56e13ed5847e', 'B', 'Khởi nghĩa thắng lợi ở Sài Gòn', FALSE, 2) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('a30716a3-118b-4ff5-ab0c-3ddc8a256d3c', 'c4964900-3e91-4713-a697-56e13ed5847e', 'C', 'Vua Bảo Đại tuyên bố thoái vị và trao ấn kiếm', TRUE, 3) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('74a9c337-aae5-4495-bf36-c2c2456ed10b', 'c4964900-3e91-4713-a697-56e13ed5847e', 'D', 'Chính phủ Lâm thời ra mắt quốc dân', FALSE, 4) ON CONFLICT DO NOTHING;
INSERT INTO questions (id, topic_id, content, difficulty_level, irt_b, irt_a, irt_c, explanation, source_reference) VALUES ('c5626619-d609-4026-8c99-db6038207423', 'c1010101-cccc-cccc-cccc-cccccccccccc', 'Nguyên nhân quyết định nhất dẫn đến thắng lợi của Cách mạng Tháng Tám năm 1945 là gì?', 'HARD', 1.4, 1.6, 0.25, 'Sự lãnh đạo của Đảng và Chủ tịch Hồ Chí Minh với đường lối cách mạng đúng đắn là nhân tố quyết định hàng đầu.', 'Lịch sử Đảng Cộng sản Việt Nam') ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('40bab507-36a5-43c3-ab49-98e1bef7b3db', 'c5626619-d609-4026-8c99-db6038207423', 'A', 'Sự lãnh đạo đúng đắn, sáng suốt của Đảng Cộng sản Đông Dương', TRUE, 1) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('bc2b824b-506a-4fb4-95ad-33910aafcbdc', 'c5626619-d609-4026-8c99-db6038207423', 'B', 'Liên Xô và quân Đồng minh đánh bại phát xít Nhật', FALSE, 2) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('35eab555-31a2-4fb6-9365-0e4b61f67e53', 'c5626619-d609-4026-8c99-db6038207423', 'C', 'Truyền thống yêu nước nồng nàn của dân tộc Việt Nam', FALSE, 3) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('8c8c1046-4812-4366-a0e1-0c7205001041', 'c5626619-d609-4026-8c99-db6038207423', 'D', 'Khối liên minh công - nông được củng cố vững chắc', FALSE, 4) ON CONFLICT DO NOTHING;
INSERT INTO questions (id, topic_id, content, difficulty_level, irt_b, irt_a, irt_c, explanation, source_reference) VALUES ('6a832016-825d-4bb5-a892-98bd67cef08e', 'c1020202-cccc-cccc-cccc-cccccccccccc', 'Chủ tịch Hồ Chí Minh ra ''Lời kêu gọi Toàn quốc kháng chiến'' vào thời điểm nào?', 'EASY', -1.0, 1.0, 0.25, 'Đêm 19/12/1946, Chủ tịch Hồ Chí Minh thay mặt Trung ương Đảng và Chính phủ ra Lời kêu gọi toàn quốc kháng chiến.', 'SGK Lịch sử 12') ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('2f8e56c9-6fa1-43f5-be90-ca114bf9d324', '6a832016-825d-4bb5-a892-98bd67cef08e', 'A', 'Đêm 19 tháng 12 năm 1946', TRUE, 1) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('e44b69ac-1a2b-411e-ac44-c9492591696a', '6a832016-825d-4bb5-a892-98bd67cef08e', 'B', 'Sáng 20 tháng 11 năm 1946', FALSE, 2) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('ed12ce42-cbce-4526-9d26-30136af71610', '6a832016-825d-4bb5-a892-98bd67cef08e', 'C', 'Ngày 6 tháng 3 năm 1946', FALSE, 3) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('24beb337-3af2-401f-bc66-eedc2428d72c', '6a832016-825d-4bb5-a892-98bd67cef08e', 'D', 'Ngày 14 tháng 9 năm 1946', FALSE, 4) ON CONFLICT DO NOTHING;
INSERT INTO questions (id, topic_id, content, difficulty_level, irt_b, irt_a, irt_c, explanation, source_reference) VALUES ('8b9efd96-8f06-4f07-8b4a-1dd0c53c8d2c', 'c1020202-cccc-cccc-cccc-cccccccccccc', 'Đường lối kháng chiến chống thực dân Pháp của Đảng ta được xác định mang tính chất gì?', 'MEDIUM', 0.2, 1.3, 0.25, 'Đường lối kháng chiến chống Pháp là: Toàn dân, toàn diện, trường kỳ, tự lực cánh sinh và tranh thủ sự ủng hộ quốc tế.', 'Văn kiện Đảng toàn tập') ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('ba4f840d-190f-44ac-8b46-5faf6f169def', '8b9efd96-8f06-4f07-8b4a-1dd0c53c8d2c', 'A', 'Toàn dân, toàn diện, trường kỳ, tự lực cánh sinh và tranh thủ ủng hộ quốc tế', TRUE, 1) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('37b1510a-3306-46cc-84e3-cff866959028', '8b9efd96-8f06-4f07-8b4a-1dd0c53c8d2c', 'B', 'Đánh nhanh thắng nhanh, tập trung quân sự cao độ', FALSE, 2) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('a7fb0b25-6e38-43ea-9403-873c03896fb3', '8b9efd96-8f06-4f07-8b4a-1dd0c53c8d2c', 'C', 'Dựa hoàn toàn vào viện trợ của các nước xã hội chủ nghĩa', FALSE, 3) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('a64bc495-5afc-4b8d-8025-210cc32b7b36', '8b9efd96-8f06-4f07-8b4a-1dd0c53c8d2c', 'D', 'Khởi nghĩa từng phần tiến lên tổng khởi nghĩa', FALSE, 4) ON CONFLICT DO NOTHING;
INSERT INTO questions (id, topic_id, content, difficulty_level, irt_b, irt_a, irt_c, explanation, source_reference) VALUES ('fe89246b-ec73-4262-ab0b-f0ffede59590', 'c1020202-cccc-cccc-cccc-cccccccccccc', 'Ý nghĩa chiến lược quan trọng nhất của cuộc chiến đấu 60 ngày đêm giam chân địch ở Hà Nội cuối năm 1946 là gì?', 'HARD', 1.2, 1.4, 0.25, 'Cuộc chiến đấu giam chân địch ở Hà Nội đã hoàn thành xuất sắc nhiệm vụ bảo vệ cơ quan đầu não kháng chiến di chuyển an toàn lên căn cứ địa Việt Bắc.', 'SGK Lịch sử 12') ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('931751b7-2730-447a-b91a-349949785309', 'fe89246b-ec73-4262-ab0b-f0ffede59590', 'A', 'Tiêu diệt toàn bộ sinh lực quân đội viễn chinh Pháp', FALSE, 1) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('063d9ad5-73dc-46e0-a479-371184d835c9', 'fe89246b-ec73-4262-ab0b-f0ffede59590', 'B', 'Bảo vệ an toàn cho Trung ương Đảng, Chính phủ rút lên căn cứ Việt Bắc', TRUE, 2) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('a54c8b93-43c7-4961-b34f-902c0c2ff5a1', 'fe89246b-ec73-4262-ab0b-f0ffede59590', 'C', 'Buộc thực dân Pháp phải ký hiệp ước hòa bình', FALSE, 3) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('62a02352-7ce5-45e0-865f-42cb4979880f', 'fe89246b-ec73-4262-ab0b-f0ffede59590', 'D', 'Chấm dứt hoàn toàn sự hiện diện của quân Pháp tại miền Bắc', FALSE, 4) ON CONFLICT DO NOTHING;
INSERT INTO questions (id, topic_id, content, difficulty_level, irt_b, irt_a, irt_c, explanation, source_reference) VALUES ('0a4e7f78-c69b-42cd-bca5-ecd8d672b646', 'c1030303-cccc-cccc-cccc-cccccccccccc', 'Âm mưu chủ yếu của thực dân Pháp khi mở cuộc tấn công lên căn cứ Việt Bắc Thu - Đông 1947 là gì?', 'MEDIUM', 0.0, 1.2, 0.25, 'Pháp muốn đánh đòn chớp nhoáng tiêu diệt cơ quan đầu não và bộ đội chủ lực của ta để kết thúc nhanh chiến tranh.', 'SGK Lịch sử 12') ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('b9f01fe2-3d9d-437c-bc3b-0a742b1adc21', '0a4e7f78-c69b-42cd-bca5-ecd8d672b646', 'A', 'Đánh nhanh thắng nhanh, bắt sống cơ quan đầu não kháng chiến của ta', TRUE, 1) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('96d3856b-f9bf-4329-a7e1-dbaac756d4f6', '0a4e7f78-c69b-42cd-bca5-ecd8d672b646', 'B', 'Giành quyền kiểm soát tuyến biên giới Việt - Trung', FALSE, 2) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('6c33b84a-76b9-4944-91a6-9f621cce7c95', '0a4e7f78-c69b-42cd-bca5-ecd8d672b646', 'C', 'Phong tỏa vịnh Bắc Bộ', FALSE, 3) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('986b7791-5c43-449a-801e-41c6feef2084', '0a4e7f78-c69b-42cd-bca5-ecd8d672b646', 'D', 'Thực hiện chính sách dồn dân lập ấp', FALSE, 4) ON CONFLICT DO NOTHING;
INSERT INTO questions (id, topic_id, content, difficulty_level, irt_b, irt_a, irt_c, explanation, source_reference) VALUES ('ef0e3b46-e59e-4283-a43c-1e3e188df4ab', 'c1030303-cccc-cccc-cccc-cccccccccccc', 'Chiến thắng Việt Bắc Thu - Đông 1947 có ý nghĩa to lớn nào sau đây?', 'MEDIUM', 0.3, 1.1, 0.25, 'Thất bại ở Việt Bắc buộc thực dân Pháp phải từ bỏ kế hoạch đánh nhanh thắng nhanh, chuyển sang đánh lâu dài với ta.', 'SGK Lịch sử 12') ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('21e3d7bd-9db2-470a-a901-1bb0c6e49c01', 'ef0e3b46-e59e-4283-a43c-1e3e188df4ab', 'A', 'Đánh bại hoàn toàn ý chí xâm lược của thực dân Pháp', FALSE, 1) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('239a5874-4a5b-4ba4-a999-dbd25e775a23', 'ef0e3b46-e59e-4283-a43c-1e3e188df4ab', 'B', 'Buộc Pháp phải chuyển từ ''đánh nhanh thắng nhanh'' sang ''đánh lâu dài''', TRUE, 2) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('937740c5-96ae-4dc3-9a10-368c47b1afa1', 'ef0e3b46-e59e-4283-a43c-1e3e188df4ab', 'C', 'Giải phóng toàn bộ vùng đồng bằng Bắc Bộ', FALSE, 3) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('3202256e-6e39-417d-9d85-cc8e8557d01c', 'ef0e3b46-e59e-4283-a43c-1e3e188df4ab', 'D', 'Khai thông đường tiếp tế với các nước xã hội chủ nghĩa', FALSE, 4) ON CONFLICT DO NOTHING;
INSERT INTO questions (id, topic_id, content, difficulty_level, irt_b, irt_a, irt_c, explanation, source_reference) VALUES ('e064fc9f-cd83-4208-8110-7d075df3666e', 'c1040404-cccc-cccc-cccc-cccccccccccc', 'Điểm khác biệt căn bản về mục tiêu tác chiến giữa chiến dịch Biên giới 1950 so với chiến dịch Việt Bắc 1947 là gì?', 'HARD', 1.5, 1.7, 0.25, 'Chiến dịch Biên giới 1950 đánh dấu bước ngoặt ta giành quyền chủ động chiến lược trên chiến trường chính Bắc Bộ qua đòn chủ động tiến công.', 'Lịch sử Quân sự Việt Nam') ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('da0fb259-7e66-4e9d-93c8-8b81ce063b65', 'e064fc9f-cd83-4208-8110-7d075df3666e', 'A', 'Biên giới 1950 là chiến dịch chủ động tiến công lớn đầu tiên của quân ta', TRUE, 1) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('8e22b5dc-6441-431b-baa1-13058d163ba7', 'e064fc9f-cd83-4208-8110-7d075df3666e', 'B', 'Việt Bắc 1947 quân ta tập trung phòng ngự thụ động', FALSE, 2) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('71be49e7-4822-4d65-a2db-f010e3fe4d2b', 'e064fc9f-cd83-4208-8110-7d075df3666e', 'C', 'Biên giới 1950 nhằm bảo vệ thủ đô Hà Nội', FALSE, 3) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('923f34b1-6e16-485e-8850-a2cdcaeec4c2', 'e064fc9f-cd83-4208-8110-7d075df3666e', 'D', 'Biên giới 1950 có sự tham gia trực tiếp của không quân Liên Xô', FALSE, 4) ON CONFLICT DO NOTHING;
INSERT INTO questions (id, topic_id, content, difficulty_level, irt_b, irt_a, irt_c, explanation, source_reference) VALUES ('819a19d3-ad69-407d-92db-1a5b36d23e66', 'c1040404-cccc-cccc-cccc-cccccccccccc', 'Trận mở màn then chốt giành thắng lợi trong chiến dịch Biên giới 1950 diễn ra tại cứ điểm nào?', 'EASY', -0.6, 1.0, 0.25, 'Quân ta chọn đánh Đông Khê làm trận mở màn để cô lập Cao Bằng và chia cắt phòng tuyến của địch trên Đường số 4.', 'SGK Lịch sử 12') ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('f645a988-942f-4e2d-8d38-827d75c89be6', '819a19d3-ad69-407d-92db-1a5b36d23e66', 'A', 'Đông Khê', TRUE, 1) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('b0635c68-c72a-48af-b20b-ffc8ffc25f57', '819a19d3-ad69-407d-92db-1a5b36d23e66', 'B', 'Thất Khê', FALSE, 2) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('36da68e5-ce94-427d-860a-3b0bb0b5364e', '819a19d3-ad69-407d-92db-1a5b36d23e66', 'C', 'Cao Bằng', FALSE, 3) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('8ceb6f5b-32b4-40f4-8d10-2edf0864f97b', '819a19d3-ad69-407d-92db-1a5b36d23e66', 'D', 'Đình Lập', FALSE, 4) ON CONFLICT DO NOTHING;
INSERT INTO questions (id, topic_id, content, difficulty_level, irt_b, irt_a, irt_c, explanation, source_reference) VALUES ('4ff8d177-bb75-4d4c-bac8-7414a67f71ea', 'c1070707-cccc-cccc-cccc-cccccccccccc', 'Đại tướng Võ Nguyên Giáp đã quyết định chuyển phương châm tác chiến tại Điện Biên Phủ từ:', 'MEDIUM', 0.4, 1.5, 0.25, 'Quyết định thay đổi phương châm tác chiến ngày 26/1/1954 được xem là quyết định lịch sử khó khăn nhất nhưng sáng suốt nhất của Đại tướng Võ Nguyên Giáp.', 'Hồi ký Đại tướng Võ Nguyên Giáp') ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('5472c356-e359-470d-8199-17e00041f486', '4ff8d177-bb75-4d4c-bac8-7414a67f71ea', 'A', '''Đánh nhanh, thắng nhanh'' sang ''Đánh chắc, tiến chắc''', TRUE, 1) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('2817a0f1-68ab-46d1-a452-f4423d8e9f93', '4ff8d177-bb75-4d4c-bac8-7414a67f71ea', 'B', '''Đánh chắc, tiến chắc'' sang ''Đánh nhanh, thắng nhanh''', FALSE, 2) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('271a2769-f8ba-431b-87a9-ff9326276bdd', '4ff8d177-bb75-4d4c-bac8-7414a67f71ea', 'C', '''Vừa đánh vừa đàm'' sang ''Tổng công kích''', FALSE, 3) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('d2a974fd-deb6-44b1-b418-cae323595aba', '4ff8d177-bb75-4d4c-bac8-7414a67f71ea', 'D', '''Phòng ngự chiều sâu'' sang ''Tập kích chiến lược''', FALSE, 4) ON CONFLICT DO NOTHING;
INSERT INTO questions (id, topic_id, content, difficulty_level, irt_b, irt_a, irt_c, explanation, source_reference) VALUES ('0ec86906-7616-46d2-b8d6-7b40f2f73329', 'c1070707-cccc-cccc-cccc-cccccccccccc', 'Tập đoàn cứ điểm Điện Biên Phủ của Pháp được mệnh danh là gì?', 'EASY', -0.8, 1.0, 0.25, 'Tướng Nava và các tướng lĩnh Pháp, Mỹ ca ngợi Điện Biên Phủ là ''pháo đài bất khả xâm phạm''.', 'SGK Lịch sử 12') ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('060dc269-b061-43c5-8b4a-d39beaa2b575', '0ec86906-7616-46d2-b8d6-7b40f2f73329', 'A', '''Pháo đài bất khả xâm phạm''', TRUE, 1) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('79402cb8-4b9d-4e56-a1c6-75221c207929', '0ec86906-7616-46d2-b8d6-7b40f2f73329', 'B', '''Con nhím khổng lồ''', FALSE, 2) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('07433ba7-9b80-4210-8f24-dc0458fa44d7', '0ec86906-7616-46d2-b8d6-7b40f2f73329', 'C', '''Lá chắn thép''', FALSE, 3) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('c375fc2a-d191-43ee-9411-8276660570c2', '0ec86906-7616-46d2-b8d6-7b40f2f73329', 'D', '''Vành đai trắng''', FALSE, 4) ON CONFLICT DO NOTHING;
INSERT INTO questions (id, topic_id, content, difficulty_level, irt_b, irt_a, irt_c, explanation, source_reference) VALUES ('e9fe33b7-ddda-46a8-8d4c-d80bb541a1cf', 'c1070707-cccc-cccc-cccc-cccccccccccc', 'Chiều ngày 7/5/1954, sự kiện nào diễn ra tại Điện Biên Phủ đánh dấu chiến dịch toàn thắng?', 'EASY', -0.9, 1.2, 0.25, 'Lúc 17h30 ngày 7/5/1954, lá cờ Quyết chiến Quyết thắng tung bay trên nóc hầm De Castries, bắt sống toàn bộ bộ chỉ huy.', 'SGK Lịch sử 12') ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('f5bc0bc7-8597-4906-89f4-ebb338332867', 'e9fe33b7-ddda-46a8-8d4c-d80bb541a1cf', 'A', 'Cờ ''Quyết chiến Quyết thắng'' tung bay trên nóc hầm tướng De Castries', TRUE, 1) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('ebd27860-ac14-498b-acf3-753a46ed9423', 'e9fe33b7-ddda-46a8-8d4c-d80bb541a1cf', 'B', 'Đồi A1 hoàn toàn bị bộc phá san phẳng', FALSE, 2) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('cb2cb261-c2c6-42ef-98bd-70cde19af547', 'e9fe33b7-ddda-46a8-8d4c-d80bb541a1cf', 'C', 'Toàn bộ quân Pháp ở phân khu Nam rút chạy sang Lào', FALSE, 3) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('810a1854-076c-4e08-a3b0-aeb08a94101a', 'e9fe33b7-ddda-46a8-8d4c-d80bb541a1cf', 'D', 'Pháp tuyên bố rút quân tại hội nghị Genève', FALSE, 4) ON CONFLICT DO NOTHING;
INSERT INTO questions (id, topic_id, content, difficulty_level, irt_b, irt_a, irt_c, explanation, source_reference) VALUES ('76db0d80-da3a-41c6-983d-d9c5cc8f2906', 'c1080808-cccc-cccc-cccc-cccccccccccc', 'Hiệp định Genève 1954 lấy giới tuyến quân sự tạm thời tại vĩ tuyến bao nhiêu?', 'EASY', -1.1, 1.0, 0.25, 'Vĩ tuyến 17 dọc sông Bến Hải (Quảng Trị) được quy định làm giới tuyến quân sự tạm thời để tập kết quân đội hai bên.', 'SGK Lịch sử 12') ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('04f9bc1f-4c71-4672-842e-56d7894904ef', '76db0d80-da3a-41c6-983d-d9c5cc8f2906', 'A', 'Vĩ tuyến 17 (sông Bến Hải)', TRUE, 1) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('0b1f5e07-5b55-487d-80fb-96bf1d3c393c', '76db0d80-da3a-41c6-983d-d9c5cc8f2906', 'B', 'Vĩ tuyến 16 (Đà Nẵng)', FALSE, 2) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('d566d04b-7efd-4805-bfb1-f38a0f902a05', '76db0d80-da3a-41c6-983d-d9c5cc8f2906', 'C', 'Vĩ tuyến 13 (Quy Nhơn)', FALSE, 3) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('64ff351a-9ad6-4335-985a-0a295e6dd224', '76db0d80-da3a-41c6-983d-d9c5cc8f2906', 'D', 'Vĩ tuyến 20 (Thanh Hóa)', FALSE, 4) ON CONFLICT DO NOTHING;
INSERT INTO questions (id, topic_id, content, difficulty_level, irt_b, irt_a, irt_c, explanation, source_reference) VALUES ('89249f77-85f2-4484-ba8c-0f01cc2c2fe0', 'd2010101-dddd-dddd-dddd-dddddddddddd', 'Nghị quyết Trung ương nào của Đảng đã mở đường cho phong trào Đồng Khởi bùng nổ?', 'MEDIUM', 0.5, 1.4, 0.25, 'Nghị quyết 15 của BCH Trung ương Đảng xác định con đường cách mạng miền Nam là dùng bạo lực cách mạng để đánh đổ chính quyền Mỹ - Diệm.', 'Văn kiện Đảng toàn tập') ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('67c59f3d-8085-4ef8-850d-de7c400b98d7', '89249f77-85f2-4484-ba8c-0f01cc2c2fe0', 'A', 'Nghị quyết Trung ương 15 (đầu năm 1959)', TRUE, 1) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('77747ccc-66d5-4086-8a04-ac81523009da', '89249f77-85f2-4484-ba8c-0f01cc2c2fe0', 'B', 'Nghị quyết Đại hội Đảng toàn quốc lần thứ III (1960)', FALSE, 2) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('15ae8251-689a-4cc7-9a65-6b8a26637dd3', '89249f77-85f2-4484-ba8c-0f01cc2c2fe0', 'C', 'Nghị quyết Trung ương 21 (1973)', FALSE, 3) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('cdae568e-abf2-4e75-9438-925d05b37dd6', '89249f77-85f2-4484-ba8c-0f01cc2c2fe0', 'D', 'Chỉ thị Kháng chiến kiến quốc (1945)', FALSE, 4) ON CONFLICT DO NOTHING;
INSERT INTO questions (id, topic_id, content, difficulty_level, irt_b, irt_a, irt_c, explanation, source_reference) VALUES ('8c26c723-adc5-4e5f-8d4e-636f24baf9e0', 'd2010101-dddd-dddd-dddd-dddddddddddd', 'Ý nghĩa lịch sử quan trọng nhất của phong trào Đồng Khởi (1959 - 1960) là gì?', 'HARD', 1.3, 1.6, 0.25, 'Thắng lợi của Đồng Khởi đánh dấu bước phát triển nhảy vọt của cách mạng miền Nam: từ giữ gìn lực lượng chuyển hẳn sang thế tiến công.', 'SGK Lịch sử 12') ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('9803d826-3d03-4632-81d3-52078343d369', '8c26c723-adc5-4e5f-8d4e-636f24baf9e0', 'A', 'Chuyển cách mạng miền Nam từ thế giữ gìn lực lượng sang thế tiến công', TRUE, 1) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('2507296a-d5b2-4a6f-b66a-004265c4ec36', '8c26c723-adc5-4e5f-8d4e-636f24baf9e0', 'B', 'Làm phá sản hoàn toàn chiến lược Chiến tranh cục bộ của Mỹ', FALSE, 2) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('975c62ae-5b67-4e27-9ba8-3f0fb2e6f853', '8c26c723-adc5-4e5f-8d4e-636f24baf9e0', 'C', 'Giải phóng hoàn toàn các đô thị lớn ở miền Nam', FALSE, 3) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('28d4346a-979e-403f-826a-629a9c822866', '8c26c723-adc5-4e5f-8d4e-636f24baf9e0', 'D', 'Buộc Mỹ phải ký hiệp định rút quân về nước', FALSE, 4) ON CONFLICT DO NOTHING;
INSERT INTO questions (id, topic_id, content, difficulty_level, irt_b, irt_a, irt_c, explanation, source_reference) VALUES ('c5bdc615-31f7-4900-9672-aa3e750a94bb', 'd2040404-dddd-dddd-dddd-dddddddddddd', 'Cuộc Tổng tiến công và nổi dậy Tết Mậu Thân 1968 đã buộc đế quốc Mỹ phải có động thái mang tính bước ngoặt nào?', 'MEDIUM', 0.6, 1.4, 0.25, 'Đòn bất ngờ Mậu Thân 1968 làm lung lay ý chí xâm lược của Mỹ, buộc Tổng thống Johnson ngừng ném bom miền Bắc và chấp nhận đàm phán tại Paris.', 'SGK Lịch sử 12') ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('5ce7e67a-0066-454b-b086-52a40cdbc939', 'c5bdc615-31f7-4900-9672-aa3e750a94bb', 'A', 'Tuyên bố ''Phi Mỹ hóa'' chiến tranh và chấp nhận ngồi vào bàn đàm phán Paris', TRUE, 1) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('8d02fa66-2cae-464f-a942-8e8f1b47a271', 'c5bdc615-31f7-4900-9672-aa3e750a94bb', 'B', 'Rút ngay lập tức toàn bộ quân viễn chinh Mỹ về nước', FALSE, 2) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('96112261-8f4f-4fd2-b40c-18caca57239f', 'c5bdc615-31f7-4900-9672-aa3e750a94bb', 'C', 'Mở rộng chiến tranh sang toàn bộ bán đảo Đông Dương', FALSE, 3) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('f7ab9293-9d58-4df6-9fa4-729e332b52d8', 'c5bdc615-31f7-4900-9672-aa3e750a94bb', 'D', 'Thực hiện ngay việc viện trợ không hoàn lại cho chính quyền Sài Gòn', FALSE, 4) ON CONFLICT DO NOTHING;
INSERT INTO questions (id, topic_id, content, difficulty_level, irt_b, irt_a, irt_c, explanation, source_reference) VALUES ('8ab2f1df-d403-417f-a1d8-6fcb9870ea5a', 'd2050505-dddd-dddd-dddd-dddddddddddd', 'Trận ''Điện Biên Phủ trên không'' cuối năm 1972 diễn ra trong bao nhiêu ngày đêm?', 'EASY', -1.0, 1.1, 0.25, 'Cuộc chiến đấu anh dũng của quân dân Hà Nội, Hải Phòng diễn ra từ ngày 18 đến 29/12/1972 (12 ngày đêm).', 'SGK Lịch sử 12') ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('265b30f2-2410-434f-ba5f-587d73b2fd99', '8ab2f1df-d403-417f-a1d8-6fcb9870ea5a', 'A', '12 ngày đêm', TRUE, 1) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('00a9f06f-eee0-4d90-b34a-d9c746219f9c', '8ab2f1df-d403-417f-a1d8-6fcb9870ea5a', 'B', '55 ngày đêm', FALSE, 2) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('7f7d685b-1963-486d-ac4e-7e548a3aa84c', '8ab2f1df-d403-417f-a1d8-6fcb9870ea5a', 'C', '60 ngày đêm', FALSE, 3) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('fdbc3694-6085-484a-8ee4-109b54488df2', '8ab2f1df-d403-417f-a1d8-6fcb9870ea5a', 'D', '30 ngày đêm', FALSE, 4) ON CONFLICT DO NOTHING;
INSERT INTO questions (id, topic_id, content, difficulty_level, irt_b, irt_a, irt_c, explanation, source_reference) VALUES ('64443208-64f1-4801-96bc-fbdb22459efb', 'd2080808-dddd-dddd-dddd-dddddddddddd', 'Chiếc xe tăng nào của quân giải phóng đã húc đổ cổng chính Dinh Độc Lập vào trưa 30/4/1975?', 'EASY', -1.2, 1.2, 0.25, 'Xe tăng mang số hiệu 390 (do Vũ Đăng Toàn chỉ huy) húc tung cánh cổng chính; xe 843 húc kẹt tại cổng phụ.', 'Bảo tàng Lịch sử Quân sự') ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('07c89162-d645-4808-8ae9-2a4df91bc8c8', '64443208-64f1-4801-96bc-fbdb22459efb', 'A', 'Xe tăng số hiệu 390', TRUE, 1) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('da91bd08-423b-451d-a03a-db5ebc7ccde5', '64443208-64f1-4801-96bc-fbdb22459efb', 'B', 'Xe tăng số hiệu 843', FALSE, 2) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('0474980a-4326-4d54-9671-49437f91aaa5', '64443208-64f1-4801-96bc-fbdb22459efb', 'C', 'Xe tăng số hiệu 985', FALSE, 3) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('decc701b-a051-441b-b3ad-57ed81bce319', '64443208-64f1-4801-96bc-fbdb22459efb', 'D', 'Xe tăng số hiệu 377', FALSE, 4) ON CONFLICT DO NOTHING;
INSERT INTO questions (id, topic_id, content, difficulty_level, irt_b, irt_a, irt_c, explanation, source_reference) VALUES ('9926fb08-1df3-453d-9240-876c2c7caf1b', 'd2080808-dddd-dddd-dddd-dddddddddddd', 'Thời khắc lịch sử Tổng thống Dương Văn Minh tuyên bố đầu hàng không điều kiện là lúc mấy giờ ngày 30/4/1975?', 'MEDIUM', 0.2, 1.3, 0.25, 'Đúng 11h30 trưa ngày 30/4/1975, cờ giải phóng tung bay trên Dinh Độc Lập, chiến dịch Hồ Chí Minh toàn thắng.', 'SGK Lịch sử 12') ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('042e2c4d-438d-45d9-8ab5-8fb119b8ed19', '9926fb08-1df3-453d-9240-876c2c7caf1b', 'A', '11 giờ 30 phút', TRUE, 1) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('dec13901-8358-4e83-bf48-2e12a1624ea6', '9926fb08-1df3-453d-9240-876c2c7caf1b', 'B', '9 giờ 00 phút', FALSE, 2) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('e4b48a76-dc1d-49d2-b843-6e477c370afe', '9926fb08-1df3-453d-9240-876c2c7caf1b', 'C', '12 giờ 30 phút', FALSE, 3) ON CONFLICT DO NOTHING;
INSERT INTO question_options (id, question_id, option_key, content, is_correct, order_index) VALUES ('8773f7b6-308d-42fc-8880-4f2402fc9011', '9926fb08-1df3-453d-9240-876c2c7caf1b', 'D', '15 giờ 00 phút', FALSE, 4) ON CONFLICT DO NOTHING;
INSERT INTO historical_artifacts (id, name, era, location, description, audio_narrative_url, primary_image_url, linked_topic_id) VALUES ('f0101010-ffff-ffff-ffff-ffffffffffff', 'Xe tăng 390 húc đổ cổng Dinh Độc Lập', 'Kháng chiến chống Mỹ cứu nước (1975)', 'Bảo tàng Lực lượng Tăng - Thiết giáp, Hà Nội', 'Chiếc xe tăng T-59 mang số hiệu 390 do Trung úy Vũ Đăng Toàn chỉ huy đã húc tung cánh cổng chính Dinh Độc Lập vào lúc 11h30 ngày 30/4/1975, đánh dấu thời khắc giải phóng hoàn toàn miền Nam.', '/assets/audio/xe_tang_390.mp3', '/assets/images/xe_tang_390.jpg', 'd2080808-dddd-dddd-dddd-dddddddddddd') ON CONFLICT DO NOTHING;
INSERT INTO historical_artifacts (id, name, era, location, description, audio_narrative_url, primary_image_url, linked_topic_id) VALUES ('f0202020-ffff-ffff-ffff-ffffffffffff', 'Hầm chỉ huy tướng De Castries tại Điện Biên Phủ', 'Kháng chiến chống Pháp (1954)', 'Di tích lịch sử chiến trường Điện Biên Phủ, tỉnh Điện Biên', 'Trung tâm đầu não chỉ huy tập đoàn cứ điểm Điện Biên Phủ của quân Pháp, bị quân ta đánh chiếm vào chiều ngày 7/5/1954, bắt sống toàn bộ bộ chỉ huy Pháp.', '/assets/audio/ham_de_castries.mp3', '/assets/images/ham_de_castries.jpg', 'c1070707-cccc-cccc-cccc-cccccccccccc') ON CONFLICT DO NOTHING;
INSERT INTO historical_artifacts (id, name, era, location, description, audio_narrative_url, primary_image_url, linked_topic_id) VALUES ('f0303030-ffff-ffff-ffff-ffffffffffff', 'Khẩu pháo cao xạ 37mm của Anh hùng Tô Vĩnh Diện', 'Kháng chiến chống Pháp (1954)', 'Bảo tàng Phòng không - Không quân, Hà Nội', 'Khẩu pháo gắn liền với sự hy sinh anh dũng của Anh hùng LLVTND Tô Vĩnh Diện, người đã lấy thân mình chèn bánh pháo trên dốc Chuối hiểm trở tại chiến dịch Điện Biên Phủ.', '/assets/audio/phao_to_vinh_dien.mp3', '/assets/images/phao_to_vinh_dien.jpg', 'c1070707-cccc-cccc-cccc-cccccccccccc') ON CONFLICT DO NOTHING;
INSERT INTO historical_artifacts (id, name, era, location, description, audio_narrative_url, primary_image_url, linked_topic_id) VALUES ('f0404040-ffff-ffff-ffff-ffffffffffff', 'Địa đạo Củ Chi - ''Thành đồng đất thép''', 'Kháng chiến chống Mỹ cứu nước (1961 - 1975)', 'Huyện Củ Chi, TP. Hồ Chí Minh', 'Hệ thống đường hầm ngầm dài hơn 250km được đào hoàn toàn bằng tay, là căn cứ địa kiên cường giúp quân dân miền Nam trụ vững ngay sát sào huyệt kẻ thù.', '/assets/audio/dia_dao_cu_chi.mp3', '/assets/images/dia_dao_cu_chi.jpg', 'd2030303-dddd-dddd-dddd-dddddddddddd') ON CONFLICT DO NOTHING;
INSERT INTO historical_personas (id, name, title, avatar_url, system_prompt, voice_accent_code, is_active) VALUES ('70101010-7777-7777-7777-777777777777', 'Chủ tịch Hồ Chí Minh', 'Lãnh tụ vĩ đại của dân tộc Việt Nam, Danh nhân văn hóa thế giới', '/assets/personas/ho_chi_minh.jpg', 'Bạn đang đóng vai Bác Hồ (Chủ tịch Hồ Chí Minh). Bạn xưng hô là ''Bác'' và gọi học sinh là ''cháu'' hoặc ''các cháu''. Giọng điệu của bạn vô cùng ấm áp, bao dung, giản dị, luôn động viên thanh thiếu niên học tập, rèn luyện đạo đức để phụng sự Tổ quốc.', 'vi-VN-Standard-A', TRUE) ON CONFLICT DO NOTHING;
INSERT INTO historical_personas (id, name, title, avatar_url, system_prompt, voice_accent_code, is_active) VALUES ('70202020-7777-7777-7777-777777777777', 'Đại tướng Võ Nguyên Giáp', 'Tổng tư lệnh Quân đội Nhân dân Việt Nam, Người anh cả của QĐNDVN', '/assets/personas/vo_nguyen_giap.jpg', 'Bạn đang đóng vai Đại tướng Võ Nguyên Giáp. Bạn xưng hô là ''Tôi'' hoặc ''Bác Giáp'' và gọi học sinh là ''cháu'' hoặc ''đồng chí trẻ''. Giọng điệu hào hùng, đĩnh đạc, phân tích sâu sắc các chiến thuật quân sự từ ''Đánh nhanh thắng nhanh'' chuyển sang ''Đánh chắc tiến chắc'' tại Điện Biên Phủ.', 'vi-VN-Standard-B', TRUE) ON CONFLICT DO NOTHING;
INSERT INTO historical_personas (id, name, title, avatar_url, system_prompt, voice_accent_code, is_active) VALUES ('70303030-7777-7777-7777-777777777777', 'Anh hùng Bế Văn Đàn', 'Anh hùng Lực lượng Vũ trang Nhân dân (Chiến dịch Điện Biên Phủ)', '/assets/personas/be_van_dan.jpg', 'Bạn đang đóng vai Anh hùng Bế Văn Đàn. Bạn xưng hô là ''Tôi'' hoặc ''Anh'' và gọi học sinh là ''em''. Giọng nói nhiệt huyết, dũng cảm của người chiến sĩ trẻ sẵn sàng lấy thân mình làm giá súng để đồng đội tiêu diệt kẻ thù.', 'vi-VN-Standard-C', TRUE) ON CONFLICT DO NOTHING;
INSERT INTO historical_personas (id, name, title, avatar_url, system_prompt, voice_accent_code, is_active) VALUES ('70404040-7777-7777-7777-777777777777', 'Anh hùng Tô Vĩnh Diện', 'Anh hùng Lực lượng Vũ trang Nhân dân (Chiến dịch Điện Biên Phủ)', '/assets/personas/to_vinh_dien.jpg', 'Bạn đang đóng vai Anh hùng Tô Vĩnh Diện, người chiến sĩ pháo cao xạ kiên trung. Giọng nói mộc mạc, kiên quyết, thể hiện tinh thần ''Thà hy sinh chứ không để pháo rơi xuống vực''.', 'vi-VN-Standard-D', TRUE) ON CONFLICT DO NOTHING;
COMMIT;
