"""Enrich 03_historical_topics.json with detailed content_markdown for lessons."""
import json
from pathlib import Path

ROOT = Path(__file__).resolve().parents[1]
TOPICS_FILE = ROOT / "data/seed/03_historical_topics.json"

CONTENTS = {
    "TOPIC_FR_01": """## 01. Bối cảnh lịch sử
- Đầu tháng 8/1945, Chiến tranh thế giới thứ hai bước vào giai đoạn kết thúc. Phát xít Nhật đầu hàng Đồng minh không điều kiện vào ngày 15/8/1945.
- Quân Nhật ở Đông Dương hoang mang rệu rã; chính phủ bù nhìn Trần Trọng Kim tê liệt. Thời cơ ngàn năm có một xuất hiện.
- Ngày 13/8/1945, Ủy ban Khởi nghĩa toàn quốc được thành lập và ban bố Quân lệnh số 1, phát lệnh Tổng khởi nghĩa.

## 02. Diễn biến cách mạng
- Từ ngày 14 đến 18/8: Bốn tỉnh giành chính quyền sớm nhất cả nước: Bắc Giang, Hải Dương, Hà Tĩnh, Quảng Nam.
- Ngày 19/8/1945: Khởi nghĩa thắng lợi vang dội tại Thủ đô Hà Nội.
- Ngày 23/8/1945: Khởi nghĩa thắng lợi tại Huế; Vua Bảo Đại tuyên bố thoái vị ('Thà làm dân một nước độc lập hơn làm vua một nước nô lệ').
- Ngày 25/8/1945: Khởi nghĩa thắng lợi tại Sài Gòn.
- Ngày 28/8/1945: Hai tỉnh cuối cùng Đồng Nai Thượng và Hà Tiên hoàn toàn giành chính quyền.
- Ngày 02/09/1945: Tại Quảng trường Ba Đình lịch sử, Chủ tịch Hồ Chí Minh đọc bản Tuyên ngôn Độc lập, khai sinh nước Việt Nam Dân chủ Cộng hòa.

## 03. Kết quả & Ý nghĩa lịch sử
- Phá tan xiềng xích nô lệ thực dân Pháp hơn 80 năm và ách thống trị phát xít Nhật gần 5 năm.
- Lật nhào chế độ quân chủ phong kiến ngót ngàn năm, mở ra kỷ nguyên mới: Kỷ nguyên độc lập, tự do và nhân dân làm chủ.
- Cổ vũ mạnh mẽ phong trào giải phóng dân tộc của các nước thuộc địa trên toàn thế giới.

## 04. Bài học kinh nghiệm & Tư liệu trích dẫn
> *'Nước Việt Nam có quyền hưởng tự do và độc lập, và sự thật đã thành một nước tự do, độc lập. Toàn thể dân tộc Việt Nam quyết đem tất cả tinh thần và lực lượng, tính mạng và của cải để giữ vững quyền tự do, độc lập ấy.'*  
> — **Tuyên ngôn Độc lập (Chủ tịch Hồ Chí Minh)**""",

    "TOPIC_FR_02": """## 01. Bối cảnh lịch sử
- Sau Hiệp ước Sơ bộ (6/3/1946) và Tạm ước (14/9/1946), thực dân Pháp liên tiếp bội ước, tăng cường khiêu khích vũ trang ở Hải Phòng, Lạng Sơn và Hà Nội.
- Ngày 18/12/1946, tướng Morlière gửi tối hậu thư đòi ta tước vũ khí của Tự vệ chiến đấu và trao quyền kiểm soát Thủ đô cho quân Pháp.
- Ban Thường vụ Trung ương Đảng họp tại Vạn Phúc (Hà Đông) quyết định phát động toàn quốc kháng chiến.

## 02. Diễn biến sự kiện
- 20h03 ngày 19/12/1946: Nhà máy điện Yên Phụ ngắt điện, pháo đài Láng phát hỏa, mở đầu cuộc chiến đấu kiên cường tại Thủ đô Hà Nội.
- Đêm 19/12/1946: Chủ tịch Hồ Chí Minh ra 'Lời kêu gọi Toàn quốc kháng chiến'.
- Quân và dân Hà Nội với tinh thần 'Quyết tử để Tổ quốc quyết sinh', giam chân địch suốt 60 ngày đêm, tạo điều kiện cho cơ quan đầu não kháng chiến rút lên chiến khu an toàn.

## 03. Kết quả & Ý nghĩa lịch sử
- Giam chân lực lượng tinh nhuệ của Pháp trong các đô thị, tiêu hao sinh lực địch.
- Bảo vệ tuyệt đối an toàn cho Trung ương Đảng, Chính phủ và tài sản, máy móc di chuyển lên căn cứ địa Việt Bắc.
- Củng cố niềm tin sắt đá và ý chí trường kỳ kháng chiến của toàn thể nhân dân Việt Nam.

## 04. Bài học kinh nghiệm & Tư liệu trích dẫn
> *'Hỡi đồng bào toàn quốc! Chúng ta muốn hòa bình, chúng ta phải nhân nhượng. Nhưng chúng ta càng nhân nhượng, thực dân Pháp càng lấn tới, vì chúng quyết tâm cướp nước ta một lần nữa! Không! Chúng ta thà hy sinh tất cả, chứ nhất định không chịu mất nước, nhất định không chịu làm nô lệ.'*  
> — **Lời kêu gọi Toàn quốc kháng chiến (19/12/1946)**""",

    "TOPIC_FR_03": """## 01. Bối cảnh lịch sử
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
- Làm phá sản hoàn toàn chiến lược 'Đánh nhanh thắng nhanh' của Pháp, buộc chúng chuyển sang 'Đánh lâu dài'.

## 04. Bài học kinh nghiệm & Tư liệu trích dẫn
- Bài học về nghệ thuật tổ chức phục kích đường thủy và đường bộ; phân tán lực lượng địch để tiêu diệt từng bộ phận.
- Chiến thắng Việt Bắc khẳng định đường lối kháng chiến toàn dân, toàn diện, trường kỳ của Đảng là hoàn toàn đúng đắn.""",

    "TOPIC_FR_04": """## 01. Bối cảnh lịch sử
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
> *'Chống gậy lên non xem trận địa / Vạn trùng núi đón ngọn tây phong / Bề trên ngắm bóng quân thù khiếp / Chiến dịch Biên thùy thắng lợi xong.'*  
> — **Chủ tịch Hồ Chí Minh (Tại đài quan sát Đông Khê, 1950)**""",

    "TOPIC_FR_05": """## 01. Bối cảnh lịch sử
- Sau chiến dịch Biên Giới, Pháp rơi vào thế phòng ngự bị động. Mỹ can thiệp ngày càng sâu vào Đông Dương.
- Tháng 9/1952, Trung ương Đảng quyết định mở chiến dịch Tây Bắc nhằm tiêu diệt sinh lực địch, giải phóng đất đai và đồng bào các dân tộc Tây Bắc, củng cố hậu phương kháng chiến.

## 02. Diễn biến chiến dịch
- Đợt 1 (14/10 - 23/10/1952): Ta tiến công giải phóng Nghĩa Lộ, bao vây và quét sạch phân khu Nghĩa Lộ của địch.
- Đợt 2 (07/11 - 20/11/1952): Quân ta vượt sông Đà đánh chiếm Mộc Châu, Thuận Châu, giải phóng một vùng rộng lớn nối liền Sơn La với Lai Châu.
- Đợt 3 (27/11 - 10/12/1952): Ta đánh vào Nà Sản, tiêu diệt nhiều vị trí ngoại vi, buộc địch phải co cụm phòng ngự bị động.

## 03. Kết quả & Ý nghĩa lịch sử
- Giải phóng 28.000 km² và 25 vạn dân tại địa bàn chiến lược hiểm trở Tây Bắc.
- Phá tan âm mưu thành lập 'Xứ Thái tự trị' của thực dân Pháp.
- Tạo bàn đạp thế trận trực tiếp để tiến tới trận quyết chiến chiến lược Điện Biên Phủ năm 1954.

## 04. Bài học kinh nghiệm & Tư liệu trích dẫn
- Bài học về phát huy sức mạnh đoàn kết các dân tộc thiểu số Tây Bắc trong kháng chiến.
- Nghệ thuật tác chiến đánh điểm diệt viện ở địa hình rừng núi hiểm trở.""",

    "TOPIC_FR_06": """## 01. Bối cảnh lịch sử
- Trải qua 8 năm chiến tranh, Pháp chịu thiệt hại nặng nề, ngân sách kiệt quệ, nội bộ mâu thuẫn sâu sắc.
- Tháng 5/1953, với sự đồng ý và viện trợ tài chính của Mỹ, tướng Henri Navarre được cử làm Tổng chỉ huy quân đội viễn chinh Pháp ở Đông Dương, vạch ra 'Kế hoạch Nava'.

## 02. Nội dung kế hoạch Nava
- Giai đoạn 1 (Thu - Đông 1953 và Xuân 1954): Giữ thế phòng ngự chiến lược ở Bắc Bộ, tấn công bình định Trung Bộ và Nam Đông Dương; tập trung lực lượng cơ động lớn ở đồng bằng Bắc Bộ (44 tiểu đoàn).
- Giai đoạn 2 (từ Thu - Đông 1954): Chuyển lực lượng ra Bắc Bộ, tiến hành tiến công chiến lược tiêu diệt chủ lực của ta, buộc ta đàm phán theo điều kiện có lợi cho Pháp trong 18 tháng.
- Tháng 11/1953: Nhận thấy sự điều động của ta về hướng Tây Bắc, Nava vội vã cho quân nhảy dù chiếm Điện Biên Phủ, xây dựng thành 'tập đoàn cứ điểm bất khả xâm phạm'.

## 03. Kết quả & Ý nghĩa lịch sử
- Kế hoạch Nava nhanh chóng bị Đảng ta bẻ gãy bằng các đòn tiến công chiến lược Đông - Xuân 1953 - 1954.
- Quân Pháp bị phân tán lực lượng ra 5 điểm co cụm chiến lược (Đồng bằng Bắc Bộ, Điện Biên Phủ, Xênô, Pleiku, Luông Pha-bang).
- Mâu thuẫn giữa tập trung và phân tán lực lượng của Pháp ngày càng sâu sắc, dẫn thẳng tới thảm bại tại Điện Biên Phủ.

## 04. Bài học kinh nghiệm & Tư liệu trích dẫn
- Chủ trương chiến lược của ta: 'Tập trung lực lượng mở những cuộc tiến công vào những hướng quan trọng về chiến lược mà địch tương đối yếu, nhằm tiêu diệt một bộ phận sinh lực của chúng, giải phóng đất đai, đồng thời buộc chúng phải bị động phân tán lực lượng.'""",

    "TOPIC_FR_07": """## 01. Bối cảnh lịch sử
- Điện Biên Phủ là thung lũng lòng chảo phì nhiêu ở Tây Bắc, giáp biên giới Lào, án ngữ vị trí chiến lược quân sự sống còn ở Đông Dương.
- Pháp và Mỹ xây dựng Điện Biên Phủ thành Tập đoàn cứ điểm mạnh nhất Đông Dương với 49 cứ điểm, 3 phân khu, 16.200 quân tinh nhuệ, sân bay Mường Thanh và hỏa lực pháo binh khổng lồ, tự tin là 'Pháo đài bất khả xâm phạm'.
- Đầu tháng 12/1953, Bộ Chính trị quyết định chọn Điện Biên Phủ làm điểm quyết chiến chiến lược. Đại tướng Võ Nguyên Giáp được giao làm Tổng tư lệnh kiêm Chỉ huy trưởng chiến dịch.

## 02. Diễn biến 3 đợt tiến công
- **Quyết định lịch sử:** Đại tướng Võ Nguyên Giáp chuyển từ phương châm 'Đánh nhanh thắng nhanh' sang 'Đánh chắc tiến chắc' để bảo đảm 'chắc thắng 100% mới đánh'.
- **Đợt 1 (13/03 - 17/03/1954):** Tiêu diệt cụm cứ điểm Him Lam và Độc Lập, bức hàng cứ điểm Bản Kéo, mở toang cánh cửa phía Bắc vào lòng chảo. Quan tư chỉ huy pháo binh Pháp Piroth tự sát.
- **Đợt 2 (30/03 - 26/04/1954):** Đánh chiếm các cao điểm phía Đông (A1, C1, D1, E1). Ta siết chặt vòng vây giao thông hào, bóp nghẹt sân bay Mường Thanh, cắt đứt hoàn toàn tiếp tế hàng không của địch.
- **Đợt 3 (01/05 - 07/05/1954):** Tổng công kích tiêu diệt các cứ điểm còn lại và đồi A1 bằng khối bộc phá nghìn cân. 17h30 ngày 07/05/1954, lá cờ 'Quyết chiến Quyết thắng' tung bay trên nóc hầm tướng De Castries. Toàn bộ Bộ chỉ huy tập đoàn cứ điểm bị bắt sống.

## 03. Kết quả & Ý nghĩa lịch sử
- Tiêu diệt và bắt sống 16.200 quân tinh nhuệ của Pháp, bắn rơi và phá hủy 62 máy bay, thu toàn bộ vũ khí trang bị.
- Đập tan hoàn toàn ý chí xâm lược của thực dân Pháp và can thiệp Mỹ.
- Đi vào lịch sử dân tộc như một Bạch Đằng, Chi Lăng, Đống Đa của thế kỷ XX, 'Lừng lẫy năm châu, chấn động địa cầu', đưa đến việc ký kết Hiệp định Genève.

## 04. Bài học kinh nghiệm & Tư liệu trích dẫn
> *'Chiến thắng Điện Biên Phủ như một mốc bằng vàng chói lọi trong lịch sử. Nó ghi nhận nơi chủ nghĩa thực dân lăn xuống dốc và tan rã, đồng thời phong trào giải phóng dân tộc khắp thế giới đang lên cao đến thắng lợi hoàn toàn.'*  
> — **Chủ tịch Hồ Chí Minh (1964)**""",

    "TOPIC_FR_08": """## 01. Bối cảnh lịch sử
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
- Khẳng định chân lý: Thực lực trên chiến trường là nhân tố quyết định thắng lợi trên bàn đàm phán ngoại giao.""",

    "TOPIC_US_01": """## 01. Bối cảnh lịch sử
- Sau Hiệp định Genève (1954), đế quốc Mỹ nhảy vào miền Nam, dựng lên chính quyền tay sai Ngô Đình Diệm nhằm chia cắt lâu dài đất nước ta.
- Mỹ - Diệm thi hành Luật 10/59 man rợ 'đặt cộng sản ra ngoài vòng pháp luật', lê máy chém đi khắp miền Nam khủng bố, đàn áp dã man nhân dân yêu nước.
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
- Sức mạnh vĩ đại của 'Đội quân tóc dài' phụ nữ Bến Tre trong phong trào Đồng Khởi.""",

    "TOPIC_US_02": """## 01. Bối cảnh lịch sử
- Sau thất bại của chính sách thực dân mới kiểu cũ, từ năm 1961, Mỹ tiến hành chiến lược 'Chiến tranh Đặc biệt' ở miền Nam với công thức: Quân đội Sài Gòn + Cố vấn, vũ khí, phương tiện chiến tranh Mỹ + Quốc sách 'Ấp chiến lược'.
- Mỹ ồ ạt đưa các chiến thuật hiện đại như 'Trực thăng vận' và 'Thiết xa vận' nhằm tiêu diệt lực lượng vũ trang giải phóng.

## 02. Diễn biến trận đánh
- Ngày 02/01/1963: Địch huy động hơn 2.000 quân ngụy với sự yểm trợ của trực thăng vũ trang và xe bọc thép M113 tấn công vào Ấp Bắc (xã Tân Phú, Cai Lậy, Mỹ Tho).
- Lực lượng ta chỉ có 2 đại đội bộ đội địa phương và du kích nhưng kiên cường bám trụ công sự, đánh lui 5 đợt tiến công của địch.
- Quân ta bắn rơi và làm hỏng 16 máy bay trực thăng, bắn cháy 3 xe bọc thép M113, bẻ gãy hoàn toàn các mũi tiến công của quân ngụy.

## 03. Kết quả & Ý nghĩa lịch sử
- Đánh dấu sự phá sản bước đầu của chiến thuật 'Trực thăng vận' và 'Thiết xa vận' của Mỹ.
- Chứng minh quân và dân miền Nam hoàn toàn có khả năng đánh bại quân đội Sài Gòn có trang bị vũ khí hiện đại của Mỹ.
- Dấy lên cao trào 'Thi đua Ấp Bắc, giết giặc lập công' trên khắp chiến trường miền Nam.

## 04. Bài học kinh nghiệm & Tư liệu trích dẫn
- Nghệ thuật lập trận địa đánh địch bằng vũ khí thông thường kết hợp hầm chông, bẫy mìn.
- Khẳng định ý chí kiên cường và lòng dũng cảm quyết định cục diện trận đánh trước ưu thế vũ khí hiện đại của kẻ thù.""",

    "TOPIC_US_03": """## 01. Bối cảnh lịch sử
- Chiến lược 'Chiến tranh Đặc biệt' (1961 - 1965) là hình thức chiến tranh xâm lược thực dân mới của Mỹ, thực hiện bằng quân đội tay sai dưới sự chỉ huy của cố vấn quân sự Mỹ.
- Mục tiêu then chốt của Mỹ là lập 17.000 'Ấp chiến lược' để tách dân khỏi cách mạng, cô lập và tiêu diệt Quân Giải phóng.

## 02. Quá trình đánh bại chiến lược
- **Mặt trận phá 'Ấp chiến lược':** Quần chúng kiên quyết đấu tranh 'một tấc không đi, một ly không dời', phá ấp chiến lược biến thành làng chiến đấu.
- **Mặt trận đô thị:** Phong trào đấu tranh chính trị sôi sục của học sinh, sinh viên, phật tử đòi lật đổ chế độ Diệm, dẫn đến cuộc đảo chính lật đổ Ngô Đình Diệm (11/1963).
- **Mặt trận quân sự tiêu diệt sinh lực địch:**
  - Chiến thắng Bình Giã (Bà Rịa, 12/1964): Đánh bại chiến thuật trực thăng vận, tiêu diệt nhiều tiểu đoàn quân chủ lực ngụy.
  - Các chiến thắng An Lão (Bình Định), Ba Gia (Quảng Ngãi), Đồng Xoài (Bình Phước) trong Đông - Xuân 1964 - 1965.

## 03. Kết quả & Ý nghĩa lịch sử
- Phá sản hoàn toàn chiến lược 'Chiến tranh Đặc biệt' của đế quốc Mỹ ở miền Nam.
- Buộc Mỹ phải chuyển sang chiến lược 'Chiến tranh Cục bộ', trực tiếp đưa quân viễn chinh Mỹ vào tham chiến, đánh dấu nấc thang leo thang chiến tranh mới.

## 04. Bài học kinh nghiệm & Tư liệu trích dẫn
- Bài học kết hợp nhuần nhuyễn giữa đấu tranh chính trị quần chúng và đấu tranh vũ trang của các quả đấm chủ lực.
- Khả năng làm thất bại chiến lược chiến tranh mới của chủ nghĩa đế quốc bằng sức mạnh tổng hợp của chiến tranh nhân dân.""",

    "TOPIC_US_04": """## 01. Bối cảnh lịch sử
- Sau thất bại trong 2 mùa khô 1965 - 1966 và 1966 - 1967 của chiến lược 'Chiến tranh Cục bộ', Mỹ lúng túng trên chiến trường và chịu áp lực phản chiến dữ dội tại nước Mỹ.
- Năm 1968 là năm bầu cử Tổng thống Mỹ. Trung ương Đảng chủ trương mở cuộc Tổng tiến công và nổi dậy đồng loạt nhằm giáng đòn quyết định vào ý chí xâm lược của giới cầm quyền Washington.

## 02. Diễn biến cuộc tập kích
- Đêm 30 rạng sáng ngày 31/01/1968 (đêm Giao thừa Tết Mậu Thân): Quân Giải phóng đồng loạt nổ súng tiến công vào hầu hết các thành phố, thị xã, căn cứ quân sự trên toàn miền Nam.
- Tại Sài Gòn: Các đội Biệt động quả cảm bất ngờ đánh thẳng vào các cơ quan đầu não địch: Tòa Đại sứ Mỹ, Dinh Độc Lập, Bộ Tổng tham mưu ngụy, Đài phát thanh Sài Gòn.
- Tại Huế: Ta làm chủ thành phố suốt 26 ngày đêm, kéo cờ Mặt trận Giải phóng trên đỉnh Cột Cờ Phu Văn Lâu.

## 03. Kết quả & Ý nghĩa lịch sử
- Tiêu diệt và loại khỏi vòng chiến đấu 15 vạn tên địch, phá hủy lượng lớn máy bay, xe cơ giới và kho tàng.
- Đập tan ảo tưởng 'chiến thắng' của quân Mỹ, làm lung lay tận gốc rễ ý chí xâm lược của chính giới Mỹ.
- Buộc Tổng thống Johnson phải tuyên bố 'Phi Mỹ hóa' chiến tranh, ngừng ném bom miền Bắc và chấp nhận ngồi vào bàn đàm phán tại Hội nghị Paris.

## 04. Bài học kinh nghiệm & Tư liệu trích dẫn
> *'Tiến lên! Toàn thắng ắt về ta!'*  
> — **Thơ chúc Tết Mậu Thân 1968 của Chủ tịch Hồ Chí Minh**""",

    "TOPIC_US_05": """## 01. Bối cảnh lịch sử
- Đến cuối năm 1972, sau thất bại nặng nề trên chiến trường miền Nam, Mỹ buộc phải dự thảo Hiệp định Paris nhưng lại tìm cách trì hoãn việc ký kết.
- Nhằm lật ngược thế cờ trên bàn đàm phán, Tổng thống Nixon ra lệnh mở chiến dịch Linebacker II: Dùng pháo đài bay chiến lược B-52 tập kích ồ ạt hủy diệt Hà Nội, Hải Phòng và các thành phố lớn miền Bắc suốt 12 ngày đêm.

## 02. Diễn biến 12 ngày đêm kiên cường
- Từ đêm 18/12 đến 29/12/1972: Mỹ huy động gần 200 siêu pháo đài bay B-52 cùng hơn 1.000 máy bay chiến thuật ném hơn 100.000 tấn bom xuống Hà Nội (tiêu biểu như vụ rải thảm bom Khâm Thiên, Bệnh viện Bạch Mai).
- Quân chủng Phòng không - Không quân cùng quân dân Thủ đô chuẩn bị kỹ lưỡng trận địa tên lửa SAM-2, pháo phòng không và radar bám sát mục tiêu.
- Đêm 18/12: Chiếc B-52 đầu tiên bị bắn rơi tại Phù Lỗ (Đông Anh).
- Đêm 26/12: Trận đánh then chốt, quân ta bắn rơi 8 chiếc B-52 chỉ trong một đêm.
- Phi công Phạm Tuân và Vũ Xuân Thiều lập công xuất sắc bắn hạ B-52 trên bầu trời đêm.

## 03. Kết quả & Ý nghĩa lịch sử
- Bắn rơi 81 máy bay hiện đại của Mỹ, trong đó có 34 'pháo đài bay' B-52 và 5 máy bay F-111, bắt sống hàng chục phi công Mỹ.
- Đập tan hoàn toàn cuộc tập kích chiến lược bằng không quân lớn nhất trong lịch sử chiến tranh của đế quốc Mỹ.
- Buộc Mỹ phải tuyên bố chấm dứt ném bom và đặt bút ký Hiệp định Paris ngày 27/01/1973 theo đúng các điều khoản ta đã dự thảo.

## 04. Bài học kinh nghiệm & Tư liệu trích dẫn
- Tầm nhìn tiên tri thiên tài của Bác Hồ: *'Sớm muộn gì đế quốc Mỹ cũng sẽ đưa B-52 ra đánh Hà Nội rồi có thua nó mới chịu thua... Ở Việt Nam, Mỹ nhất định thua, nhưng nó chỉ chịu thua sau khi thua trên bầu trời Hà Nội.'* (1962).""",

    "TOPIC_US_06": """## 01. Bối cảnh lịch sử
- Thắng lợi vang dội của cuộc Tiến công chiến lược 1972 và kỳ tích 'Điện Biên Phủ trên không' đã đập tan mưu đồ thương lượng trên thế mạnh của Mỹ.
- Ngày 27/01/1973, Hiệp định Paris về chấm dứt chiến tranh, lập lại hòa bình ở Việt Nam chính thức được ký kết giữa 4 bên tham chiến.

## 02. Nội dung Hiệp định
- Hoa Kỳ và các nước cam kết tôn trọng độc lập, chủ quyền, thống nhất và toàn vẹn lãnh thổ của Việt Nam.
- Hoa Kỳ phải chấm dứt hoàn toàn chiến tranh xâm lược, rút hết quân đội Mỹ và quân đồng minh về nước trong vòng 60 ngày, phá hủy các căn cứ quân sự.
- Các bên ngừng bắn tại chỗ và trao trả tù binh bị bắt.
- Nhân dân miền Nam tự quyết định tương lai chính trị thông qua Tổng tuyển cử tự do, dân chủ.

## 03. Kết quả & Ý nghĩa lịch sử
- Là thắng lợi lịch sử của nền ngoại giao cách mạng Việt Nam kết hợp chặt chẽ với thắng lợi quân sự và chính trị.
- Đã hoàn thành mục tiêu chiến lược cơ bản: 'Đánh cho Mỹ cút', tạo ra so sánh lực lượng có lợi vượt bậc trên chiến trường để tiến tới 'Đánh cho ngụy nhào'.

## 04. Bài học kinh nghiệm & Tư liệu trích dẫn
> *'Đánh cho Mỹ cút, đánh cho ngụy nhào / Bắc Nam sum họp, xuân nào vui hơn!'*  
> — **Thơ chúc Tết Kỷ Dậu 1969 của Bác Hồ**""",

    "TOPIC_US_07": """## 01. Bối cảnh lịch sử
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
- Nghệ thuật nghi binh lừa địch bậc thầy: 'Điều địch đến nơi ta chọn, đánh địch theo cách của ta'.
- Chọn đúng điểm huyệt hiểm yếu làm rung chuyển và sụp đổ toàn bộ thế trận phòng ngự chiến lược của đối phương.""",

    "TOPIC_US_08": """## 01. Bối cảnh lịch sử
- Sau thắng lợi vang dội của Chiến dịch Tây Nguyên và Chiến dịch Huế - Đà Nẵng, Bộ Chính trị nhận định thời cơ chiến lược ngàn năm có một đã tới: 'Thần tốc, thần tốc hơn nữa; táo bạo, táo bạo hơn nữa; tranh thủ từng giờ, từng phút, xốc tới mặt trận, giải phóng miền Nam'.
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
> *'Năm tháng sẽ trôi qua, nhưng thắng lợi của nhân dân ta trong sự nghiệp kháng chiến chống Mỹ cứu nước mãi mãi được ghi vào lịch sử dân tộc ta như một trong những trang chói lọi nhất, một biểu tượng sáng ngời về sự toàn thắng của chủ nghĩa anh hùng cách mạng và trí tuệ con người.'*  
> — **Đại hội đại biểu toàn quốc lần thứ IV của Đảng (1976)**"""
}

def main():
    topics = json.loads(TOPICS_FILE.read_text(encoding="utf-8-sig"))
    for t in topics:
        code = t.get("code")
        if code in CONTENTS:
            t["content_markdown"] = CONTENTS[code]
        else:
            t["content_markdown"] = f"## 01. Bối cảnh lịch sử\nĐang cập nhật nội dung cho {t['title']}."

    TOPICS_FILE.write_text(json.dumps(topics, ensure_ascii=False, indent=2), encoding="utf-8")
    print(f"Enriched {len(topics)} topics with content_markdown successfully!")

if __name__ == "__main__":
    main()
