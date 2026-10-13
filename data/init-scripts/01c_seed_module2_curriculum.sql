-- Idempotent Module 2 curriculum seed for both fresh and existing databases.
-- The legacy historical_topics graph and its seed data remain independent.
BEGIN;

-- Rename the first runtime sample rows in place so existing references survive.
UPDATE topics SET code = 'VN-01' WHERE code = 'DEMO-TOPIC-01';
UPDATE topics SET code = 'VN-02' WHERE code = 'DEMO-TOPIC-02';
UPDATE topics SET code = 'VN-04' WHERE code = 'DEMO-TOPIC-03';
UPDATE chapters SET code = 'VN-01-CH01' WHERE code = 'DEMO-TOPIC-01-CH01';
UPDATE chapters SET code = 'VN-02-CH01' WHERE code = 'DEMO-TOPIC-02-CH01';
UPDATE chapters SET code = 'VN-04-CH01' WHERE code = 'DEMO-TOPIC-03-CH01';
UPDATE lessons SET code = 'VN-01-L01' WHERE code = 'DEMO-LESSON-01A';
UPDATE lessons SET code = 'VN-01-L02' WHERE code = 'DEMO-LESSON-01B';
UPDATE lessons SET code = 'VN-02-L01' WHERE code = 'DEMO-LESSON-02A';
UPDATE lessons SET code = 'VN-02-L02' WHERE code = 'DEMO-LESSON-02B';
UPDATE lessons SET code = 'VN-04-L01' WHERE code = 'DEMO-LESSON-03A';
UPDATE lessons SET code = 'VN-04-L02' WHERE code = 'DEMO-LESSON-03B';

INSERT INTO topics (code, title, summary, description, order_index, coordinate_x, coordinate_y) VALUES
('VN-01', 'Văn Lang và Âu Lạc', 'Nhà nước đầu tiên và đời sống cư dân Việt cổ.', 'Quá trình hình thành nhà nước Văn Lang, Âu Lạc và những dấu tích tiêu biểu thời dựng nước.', 1, 120, 160),
('VN-02', 'Đấu tranh giành độc lập thời Bắc thuộc', 'Các cuộc khởi nghĩa và quá trình khôi phục quyền tự chủ.', 'Những phong trào tiêu biểu từ Hai Bà Trưng đến chiến thắng Bạch Đằng năm 938.', 2, 340, 80),
('VN-03', 'Buổi đầu quốc gia Đại Cồ Việt', 'Các triều Ngô, Đinh và Tiền Lê củng cố nền độc lập.', 'Tổ chức chính quyền và bảo vệ nền tự chủ trong thế kỷ X.', 3, 560, 160),
('VN-04', 'Đại Việt thời Lý – Trần', 'Xây dựng quốc gia Đại Việt và bảo vệ đất nước thế kỷ XI–XIII.', 'Kinh đô Thăng Long, đời sống Đại Việt và các cuộc kháng chiến chống Nguyên – Mông.', 4, 780, 80),
('VN-05', 'Đại Việt thời Lê sơ', 'Khôi phục đất nước và phát triển nhà nước quân chủ tập quyền.', 'Triều Lê sơ, cải cách hành chính, luật pháp, giáo dục và văn hóa thế kỷ XV.', 5, 1000, 160),
('VN-06', 'Đại Việt thế kỷ XVI – XVIII', 'Thời kỳ phân tranh và biến đổi xã hội, kinh tế, văn hóa.', 'Các chính quyền Đàng Trong, Đàng Ngoài và những chuyển biến trước phong trào Tây Sơn.', 6, 1220, 80),
('VN-07', 'Phong trào Tây Sơn và triều Nguyễn', 'Phong trào Tây Sơn, thống nhất đất nước và triều Nguyễn đầu thế kỷ XIX.', 'Những biến động chính trị từ khởi nghĩa Tây Sơn đến các cải cách thời Nguyễn.', 7, 1440, 160),
('VN-08', 'Việt Nam từ 1858 đến Cách mạng tháng Tám', 'Xâm lược của Pháp và phong trào đấu tranh giành độc lập.', 'Các phong trào yêu nước, sự ra đời của Đảng Cộng sản Việt Nam và cao trào cách mạng.', 8, 1660, 80),
('VN-09', 'Cách mạng tháng Tám và kháng chiến chống Pháp', 'Thành lập nước Việt Nam Dân chủ Cộng hòa và kháng chiến 1945–1954.', 'Từ Cách mạng tháng Tám, kháng chiến toàn quốc đến chiến thắng Điện Biên Phủ và Hiệp định Genève.', 9, 1880, 160),
('VN-10', 'Kháng chiến chống Mỹ và thống nhất đất nước', 'Cuộc đấu tranh 1954–1975 và sự nghiệp thống nhất đất nước.', 'Các bước ngoặt chính từ phong trào Đồng Khởi đến Đại thắng mùa Xuân năm 1975.', 10, 2100, 80)
ON CONFLICT (code) DO UPDATE SET
    title = EXCLUDED.title, summary = EXCLUDED.summary, description = EXCLUDED.description,
    order_index = EXCLUDED.order_index, coordinate_x = EXCLUDED.coordinate_x,
    coordinate_y = EXCLUDED.coordinate_y, updated_at = NOW();

INSERT INTO chapters (topic_id, code, title, summary, order_index)
SELECT t.id, v.code, v.title, v.summary, 1
FROM (VALUES
 ('VN-01', 'VN-01-CH01', 'Buổi đầu dựng nước', 'Văn Lang, Âu Lạc và các dấu tích văn hóa Đông Sơn.'),
 ('VN-02', 'VN-02-CH01', 'Khởi nghĩa và tự chủ', 'Các cuộc đấu tranh chống ách đô hộ và giành quyền tự chủ.'),
 ('VN-03', 'VN-03-CH01', 'Củng cố nền độc lập', 'Các triều Ngô, Đinh, Tiền Lê và nhà nước Đại Cồ Việt.'),
 ('VN-04', 'VN-04-CH01', 'Xây dựng và bảo vệ Đại Việt', 'Thăng Long, nhà nước Đại Việt và kháng chiến thời Lý – Trần.'),
 ('VN-05', 'VN-05-CH01', 'Nhà nước và xã hội Lê sơ', 'Cải cách, luật pháp, giáo dục và văn hóa thời Lê sơ.'),
 ('VN-06', 'VN-06-CH01', 'Phân tranh và chuyển biến', 'Đàng Trong, Đàng Ngoài và những thay đổi của xã hội Đại Việt.'),
 ('VN-07', 'VN-07-CH01', 'Tây Sơn và triều Nguyễn', 'Phong trào Tây Sơn, thống nhất đất nước và triều Nguyễn.'),
 ('VN-08', 'VN-08-CH01', 'Phong trào yêu nước cận đại', 'Kháng chiến chống Pháp và các phong trào yêu nước đầu thế kỷ XX.'),
 ('VN-09', 'VN-09-CH01', 'Cách mạng và kháng chiến 1945–1954', 'Thành lập chính quyền cách mạng và kháng chiến chống Pháp.'),
 ('VN-10', 'VN-10-CH01', 'Kháng chiến và thống nhất 1954–1975', 'Các bước ngoặt của cuộc kháng chiến chống Mỹ và thống nhất đất nước.')
) AS v(topic_code, code, title, summary)
JOIN topics t ON t.code = v.topic_code
ON CONFLICT (topic_id, code) DO UPDATE SET
    title = EXCLUDED.title, summary = EXCLUDED.summary,
    order_index = EXCLUDED.order_index, updated_at = NOW();

INSERT INTO lessons (chapter_id, code, title, summary, content_markdown, event_date, location, order_index)
SELECT c.id, v.code, v.title, v.summary, v.content_markdown, v.event_date, v.location, v.order_index
FROM (VALUES
 ('VN-01-CH01','VN-01-L01','Nhà nước Văn Lang','Tìm hiểu sự hình thành nhà nước Văn Lang và tổ chức xã hội thời Hùng Vương.','Văn Lang hình thành trên cơ sở phát triển của cư dân nông nghiệp ở lưu vực sông Hồng. Bài học tìm hiểu tổ chức nhà nước và đời sống cộng đồng thời Hùng Vương.','Khoảng thế kỷ VII TCN','Lưu vực sông Hồng',1),
 ('VN-01-CH01','VN-01-L02','Âu Lạc và thành Cổ Loa','Tìm hiểu nước Âu Lạc dưới thời An Dương Vương và di tích thành Cổ Loa.','Âu Lạc kế tiếp Văn Lang, gắn với thành Cổ Loa và những bước phát triển về tổ chức, kỹ thuật quân sự thời cổ đại.','Thế kỷ III TCN','Cổ Loa, Hà Nội',2),
 ('VN-02-CH01','VN-02-L01','Khởi nghĩa Hai Bà Trưng','Tìm hiểu cuộc khởi nghĩa năm 40 và chính quyền độc lập do Hai Bà Trưng xây dựng.','Cuộc khởi nghĩa bùng nổ tại Mê Linh, giành lại quyền tự chủ trong một thời gian và trở thành dấu mốc lớn của phong trào đấu tranh.','Năm 40','Mê Linh',1),
 ('VN-02-CH01','VN-02-L02','Chiến thắng Bạch Đằng của Ngô Quyền','Phân tích chiến thuật trên sông Bạch Đằng và ý nghĩa chấm dứt thời kỳ Bắc thuộc.','Năm 938, Ngô Quyền chủ động bố trí trận địa cọc trên sông Bạch Đằng, đánh bại quân Nam Hán và mở ra thời kỳ độc lập lâu dài.','Năm 938','Sông Bạch Đằng',2),
 ('VN-03-CH01','VN-03-L01','Chiến thắng Bạch Đằng và nhà Ngô','Tìm hiểu việc xây dựng chính quyền tự chủ sau chiến thắng năm 938.','Ngô Quyền xưng vương, đóng đô ở Cổ Loa và đặt nền móng cho chính quyền độc lập sau thời kỳ Bắc thuộc.','938–944','Cổ Loa',1),
 ('VN-03-CH01','VN-03-L02','Đinh Bộ Lĩnh thống nhất đất nước','Tìm hiểu quá trình dẹp loạn 12 sứ quân và sự ra đời của Đại Cồ Việt.','Đinh Bộ Lĩnh thống nhất các lực lượng cát cứ, lập nước Đại Cồ Việt và tổ chức chính quyền trung ương.','Năm 968','Hoa Lư',2),
 ('VN-04-CH01','VN-04-L01','Nhà Lý dời đô ra Thăng Long','Tìm hiểu quyết định dời đô năm 1010 và sự phát triển của kinh đô Thăng Long.','Chiếu dời đô thể hiện tầm nhìn về trung tâm chính trị, kinh tế và văn hóa lâu dài của quốc gia Đại Việt.','Năm 1010','Thăng Long',1),
 ('VN-04-CH01','VN-04-L02','Ba lần kháng chiến chống Nguyên – Mông','Khái quát các cuộc kháng chiến thế kỷ XIII và chiến thắng Bạch Đằng năm 1288.','Nhà Trần cùng quân dân Đại Việt ba lần đánh bại các cuộc xâm lược Nguyên – Mông, trong đó có chiến thắng quyết định trên sông Bạch Đằng.','1258–1288','Đại Việt',2),
 ('VN-05-CH01','VN-05-L01','Khởi nghĩa Lam Sơn','Tìm hiểu cuộc khởi nghĩa do Lê Lợi lãnh đạo và quá trình giành lại độc lập.','Từ căn cứ Lam Sơn, nghĩa quân phát triển lực lượng, mở rộng địa bàn và đánh bại quân Minh, khôi phục nền độc lập.','1418–1427','Thanh Hóa và Bắc Bộ',1),
 ('VN-05-CH01','VN-05-L02','Cải cách và văn hóa thời Lê sơ','Khám phá tổ chức nhà nước, giáo dục và luật pháp thời Lê sơ.','Thời Lê sơ, bộ máy hành chính được củng cố, khoa cử phát triển và Quốc triều hình luật góp phần quản lý xã hội.','Thế kỷ XV','Đại Việt',2),
 ('VN-06-CH01','VN-06-L01','Đàng Trong và Đàng Ngoài','Tìm hiểu tình trạng phân tranh và sự hình thành các chính quyền khu vực.','Các cuộc xung đột giữa các tập đoàn phong kiến kéo dài, đồng thời các vùng kinh tế và thương mại tiếp tục mở rộng.','Thế kỷ XVII–XVIII','Đại Việt',1),
 ('VN-06-CH01','VN-06-L02','Đô thị và giao thương thế kỷ XVII–XVIII','Tìm hiểu sự phát triển của Phố Hiến, Hội An và hoạt động giao thương.','Giao thương trong nước và quốc tế góp phần làm phát triển các đô thị, nghề thủ công và sự giao lưu văn hóa.','Thế kỷ XVII–XVIII','Phố Hiến và Hội An',2),
 ('VN-07-CH01','VN-07-L01','Phong trào Tây Sơn','Tìm hiểu nguyên nhân, diễn biến và tác động của phong trào Tây Sơn.','Phong trào Tây Sơn lật đổ các tập đoàn phong kiến, đánh bại quân Xiêm và quân Thanh, góp phần thống nhất đất nước.','1771–1789','Bình Định và Bắc Bộ',1),
 ('VN-07-CH01','VN-07-L02','Triều Nguyễn đầu thế kỷ XIX','Khái quát việc thống nhất đất nước và tổ chức nhà nước thời Nguyễn.','Triều Nguyễn thống nhất lãnh thổ, xây dựng bộ máy quản lý và tiến hành một số cải cách hành chính trong thế kỷ XIX.','1802–1858','Huế',2),
 ('VN-08-CH01','VN-08-L01','Pháp xâm lược Việt Nam','Tìm hiểu quá trình xâm lược của Pháp và sự chuyển biến của xã hội Việt Nam.','Từ cuộc tấn công Đà Nẵng năm 1858, Pháp từng bước mở rộng xâm lược; nhiều phong trào kháng chiến đã nổ ra trên cả nước.','1858–1884','Đà Nẵng và Nam Kỳ',1),
 ('VN-08-CH01','VN-08-L02','Phong trào yêu nước đầu thế kỷ XX','Tìm hiểu các phong trào yêu nước và sự ra đời của Đảng Cộng sản Việt Nam.','Các xu hướng cứu nước mới xuất hiện, phong trào công nhân phát triển và Đảng Cộng sản Việt Nam ra đời năm 1930.','1905–1930','Việt Nam',2),
 ('VN-09-CH01','VN-09-L01','Cách mạng tháng Tám năm 1945','Tìm hiểu thời cơ, diễn biến và ý nghĩa của cuộc Tổng khởi nghĩa tháng Tám.','Tổng khởi nghĩa giành chính quyền trên cả nước, dẫn tới sự ra đời của nước Việt Nam Dân chủ Cộng hòa ngày 2 tháng 9 năm 1945.','Tháng 8 năm 1945','Hà Nội và cả nước',1),
 ('VN-09-CH01','VN-09-L02','Chiến thắng Điện Biên Phủ','Tìm hiểu diễn biến và ý nghĩa của chiến dịch kết thúc thắng lợi kháng chiến chống Pháp.','Chiến thắng Điện Biên Phủ góp phần buộc Pháp ký Hiệp định Genève, kết thúc chiến tranh ở Đông Dương.','13/3–7/5/1954','Điện Biên Phủ',2),
 ('VN-10-CH01','VN-10-L01','Phong trào Đồng Khởi','Tìm hiểu bước phát triển của phong trào cách mạng miền Nam đầu thập niên 1960.','Phong trào Đồng Khởi làm thay đổi tương quan lực lượng ở miền Nam và dẫn tới sự ra đời của Mặt trận Dân tộc Giải phóng miền Nam Việt Nam.','1959–1960','Bến Tre và miền Nam',1),
 ('VN-10-CH01','VN-10-L02','Đại thắng mùa Xuân năm 1975','Khái quát Chiến dịch Hồ Chí Minh và sự kiện thống nhất đất nước.','Cuộc Tổng tiến công mùa Xuân kết thúc ngày 30 tháng 4 năm 1975, chấm dứt chiến tranh và mở ra thời kỳ thống nhất đất nước.','30/4/1975','Sài Gòn – Gia Định',2)
) AS v(chapter_code, code, title, summary, content_markdown, event_date, location, order_index)
JOIN chapters c ON c.code = v.chapter_code
JOIN topics t ON t.id = c.topic_id
WHERE t.code = split_part(v.chapter_code, '-CH', 1)
ON CONFLICT (chapter_id, code) DO UPDATE SET
    title = EXCLUDED.title, summary = EXCLUDED.summary,
    content_markdown = EXCLUDED.content_markdown, event_date = EXCLUDED.event_date,
    location = EXCLUDED.location, order_index = EXCLUDED.order_index, updated_at = NOW();

-- Remove a shortcut edge from the earlier three-topic runtime sample.
DELETE FROM curriculum_topic_relations r
USING topics source, topics target
WHERE r.source_topic_id = source.id AND r.target_topic_id = target.id
  AND source.code = 'VN-02' AND target.code = 'VN-04';

INSERT INTO curriculum_topic_relations (source_topic_id, target_topic_id, relation_type)
SELECT source.id, target.id, 'PREREQUISITE'
FROM (VALUES ('VN-01','VN-02'),('VN-02','VN-03'),('VN-03','VN-04'),('VN-04','VN-05'),
             ('VN-05','VN-06'),('VN-06','VN-07'),('VN-07','VN-08'),('VN-08','VN-09'),('VN-09','VN-10')) AS e(source_code,target_code)
JOIN topics source ON source.code = e.source_code
JOIN topics target ON target.code = e.target_code
ON CONFLICT (source_topic_id, target_topic_id) DO NOTHING;

COMMIT;
