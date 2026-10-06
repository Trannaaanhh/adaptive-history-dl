# HƯỚNG DẪN TRỰC QUAN: CÂY TRI THỨC LỊCH SỬ (INTERACTIVE KNOWLEDGE TREE)

> **Tài liệu hướng dẫn trực quan & Đặc tả trải nghiệm người dùng**  
> **Đề tài:** *Xây dựng hệ thống học tập thích ứng môn Lịch sử Việt Nam sử dụng mô hình học sâu và kiến trúc phân tán Microservices/Micro-frontends để đánh giá quá trình học*  
> **Học viện Công nghệ Bưu chính Viễn thông (PTIT)**

---

## 1. CÂY TRI THỨC LỊCH SỬ LÀ GÌ?

**Cây tri thức Lịch sử (Knowledge Tree / Knowledge Graph)** là một **bản đồ mạng lưới trực quan**, kết nối các sự kiện, nhân vật, chiến dịch lịch sử theo quan hệ logic nhân quả và niên đại (thay vì danh sách bài học 1 chiều dạng chữ như sách giáo khoa truyền thống).

Trong hệ thống, Cây tri thức được xây dựng bằng công nghệ **React Flow**:
- Mỗi **Nút (Node)** đại diện cho một bài học / sự kiện lịch sử (ví dụ: *Chiến dịch Việt Bắc 1947*, *Chiến dịch Biên Giới 1950*, *Chiến dịch Điện Biên Phủ 1954*).
- Mỗi **Đường nối (Edge)** đại diện cho mối liên hệ tiên quyết (*Prerequisite DAG*): Phải hiểu vững sự kiện trước thì mới hiểu được bản chất và mở khóa sự kiện sau.
- Mỗi nút mang một chỉ số năng lực **Mastery Score ($0\% \rightarrow 100\%$)** do thuật toán học sâu nội bộ (GKT/SAKT) tự động tính toán từ nhật ký làm bài kiểm tra của học sinh.

> [!NOTE]
> **Quy chuẩn Actor:** AI không phải là Actor bên ngoài mà là **thuật toán xử lý ngầm bên trong hệ thống**. Hệ thống chỉ phục vụ tương tác trực tiếp của **3 nhóm người dùng con người:** **Học sinh (Student)**, **Giáo viên (Teacher)** và **Quản trị viên (Admin)**.

---

## 2. HÌNH ẢNH MINH HỌA GIAO DIỆN CÂY TRI THỨC THỰC TẾ

![Giao diện Cây Tri Thức Tương Tác Môn Lịch Sử Việt Nam (React Flow)](assets/history_knowledge_tree_ui.jpg)

---

## 3. CƠ CHẾ ĐỔI MÀU TRẠNG THÁI CỦA CÁC NÚT (COLOR TELEMETRY)

Hệ thống trực quan hóa mức độ hiểu bài thành 4 cấp độ màu sắc sinh động:

| Màu sắc nút | Chỉ số Mastery Score | Ý nghĩa sư phạm | Trải nghiệm & Hành động của Học sinh |
| :---: | :---: | :--- | :--- |
| 🟢 **Xanh lục (Green)** | $Mastery \ge 80\%$ | **Đã thành thạo:** Học sinh đã nắm rất vững nguyên nhân, diễn biến và ý nghĩa lịch sử của sự kiện. | Tự tin chuyển sang bài tiếp theo; hiển thị huy hiệu hoàn thành xuất sắc. |
| 🟡 **Vàng hổ phách (Amber)** | $60\% \le Mastery < 80\%$ | **Cần củng cố:** Nắm được sườn sự kiện nhưng còn nhầm lẫn số liệu hoặc mốc thời gian. | Nhấn nút **"Ôn tập 3 phút"** để củng cố ngay phần còn lơ mơ. |
| 🔴 **Đỏ cam (Red)** | $Mastery < 60\%$ | **Lỗ hổng tri thức (Knowledge Gap):** Làm sai nhiều câu hỏi cốt lõi, chưa hiểu bản chất sự kiện. | Hệ thống cảnh báo đỏ; cung cấp **"Gói bài ôn tập siêu tốc 3 phút"** bù đắp ngay lỗ hổng. |
| ⚪ **Xám mờ + Ổ khóa (Locked)** | Nút tiên quyết $< 60\%$ | **Chưa mở khóa:** Bài học nâng cao, học sinh chưa đủ điều kiện tiên quyết để học. | Phải ôn tập đạt tối thiểu màu Vàng ở các bài trước thì ổ khóa mới tự động mở. |

---

## 4. GÓC NHÌN CỦA 3 NHÓM NGƯỜI DÙNG ĐỐI VỚI CÂY TRI THỨC

### 4.1. Dành cho Học sinh (Student / User) - Trải nghiệm Phiêu lưu Khám phá
1. **Thao tác Không gian (Pan & Zoom):** Dùng chuột hoặc ngón tay (trên điện thoại/tablet) kéo bản đồ, phóng to cụm chiến dịch Điện Biên Phủ hoặc thu nhỏ để xem toàn cảnh lịch sử thế kỷ XX.
2. **Bảng Chi tiết Thông minh (Interactive Insights Panel):** Bấm vào bất kỳ nút nào đang mở, thanh bên phải lập tức trượt ra hiển thị:
   - Dòng thời gian các mốc sự kiện cốt lõi (Key Milestones).
   - Ảnh tư liệu và video lịch sử quý giá.
   - Nút làm bài kiểm tra thích ứng co giãn độ khó (Module S2).
   - Nút **"Ôn tập siêu tốc 3 phút"** (Module S3).
3. **Phản hồi Đổi màu Tức thì:** Vừa nộp bài trắc nghiệm xong, hệ thống tính điểm trong $0.2$ giây $\rightarrow$ Nút trên cây lập tức đổi màu và phát âm thanh mở khóa bài tiếp theo.
4. **Trợ lý Chatbot Text & Voice (Module S5):** Ngay tại nút bài học, học sinh có thể gõ câu hỏi hoặc bấm Micro nói chuyện trực tiếp, phỏng vấn nhân vật lịch sử liên quan đến chiến dịch đó.

### 4.2. Dành cho Giáo viên (Teacher) - Công cụ Thiết kế & Báo cáo Sư phạm
1. **Thiết kế Cây sự kiện (Module T1):** Thầy cô kéo thả các nút bài học và nối đường liên kết nguyên nhân - kết quả. Hệ thống tự động kiểm tra đồ thị (DAG) để chống lỗi nối lặp vòng tròn.
2. **Dashboard Bản đồ Nhiệt (Heatmap - Module T3):** Giáo viên nhìn toàn cảnh Cây tri thức của cả lớp: Những bài học có nhiều học sinh bị điểm Đỏ/Vàng sẽ sáng rực lên, giúp thầy cô biết chính xác phần kiến thức nào cả lớp đang yếu để giảng lại trên lớp.
3. **1-Click Giao bài (Module T4 & T5):** Từ nút bài học bị điểm đỏ của lớp, thầy cô yêu cầu AI tự tạo đề kiểm tra phân hóa và bấm nút "1-Click Giao bài" tới đúng nhóm học sinh cần phụ đạo.

### 4.3. Dành cho Quản trị viên (Admin) - Giám sát Vận hành & Cấu hình Kỹ thuật
1. **Giám sát Hiệu năng (Module A2):** Theo dõi độ trễ API truy vấn đồ thị (đảm bảo phản hồi $< 0.3$ giây) và độ chính xác của mô hình chẩn đoán hiểu bài (trên $75\%$).
2. **Cấu hình Dữ liệu Chuẩn (Module A3):** Quản lý nguồn tri thức chuẩn từ Sách giáo khoa Lịch sử Việt Nam của Bộ GD&ĐT làm căn cứ cho Cây tri thức và Hàng rào Guardrails.

---

## 5. VÍ DỤ MINH HỌA: CHUỖI KHÁNG CHIẾN CHỐNG PHÁP (1946–1954)

```
[Chiến dịch Việt Bắc 1947] ──(Thành thạo 92% 🟢)──► [Chiến dịch Biên Giới 1950] ──(Cần ôn 65% 🟡)
                                                                 │
                                                                 ▼
[Chiến dịch Điện Biên Phủ 1954] ◄──(Bị khóa 🔒)─── [Kế hoạch Nava 1953] ──(Hổng điểm 42% 🔴)
```

- **Thực tế học tập:** Học sinh đã nắm rất vững trận *Việt Bắc 1947* (màu Xanh 92%).
- Sang trận *Biên Giới 1950*, học sinh làm đúng diễn biến nhưng sai câu hỏi về ý nghĩa "khai thông biên giới để nhận viện trợ quốc tế", điểm còn $65\%$ (màu Vàng).
- Đến bài *Kế hoạch Nava 1953*, học sinh nhầm lẫn giữa âm mưu của thực dân Pháp và viện trợ quân sự của Mỹ, điểm rơi xuống $42\%$ (màu Đỏ).
- **Phản ứng thích ứng của hệ thống:** Nút *Chiến dịch Điện Biên Phủ 1954* lập tức bị **Khóa lại (Màu Xám 🔒)**. Hệ thống gửi lời nhắc: *"Bạn chưa thể mở khóa Chiến dịch Điện Biên Phủ vì chưa hiểu rõ Kế hoạch Nava. Hãy bấm 'Ôn tập 3 phút' để bù đắp phần này trước nhé!"*.

---

## 6. SỰ ĐỒNG BỘ VỚI ĐẶC TẢ SRS TUẦN 1

Bản đồ Cây tri thức này liên kết trực tiếp với các phân hệ trong tài liệu SRS Tuần 1:
- **Phân hệ Học sinh:** Tích hợp Module S1 (Xem bản đồ), S2 (Làm bài kiểm tra thích ứng), S3 (Ôn tập 3 phút), S4 (Mở camera quét ảnh mở bài học), S5 (Chatbot Text & Voice).
- **Phân hệ Giáo viên:** Tích hợp Module T1 (Xây dựng Cây sự kiện DAG), T2 (Gắn ngân hàng câu hỏi vào nút), T3 (Dashboard heatmap cả lớp), T4 & T5 (Lập lộ trình và 1-Click giao bài).
- **Phân hệ Quản trị viên:** Tích hợp Module A2 (Giám sát hệ thống), A3 (Cấu hình cổng AI và Hàng rào dữ liệu).

