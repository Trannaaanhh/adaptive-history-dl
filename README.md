# HỆ THỐNG HỌC TẬP THÍCH ỨNG MÔN LỊCH SỬ VIỆT NAM (ADAPTIVE HISTORY DL)

> **ĐỒ ÁN TỐT NGHIỆP KỸ SƯ CÔNG NGHỆ THÔNG TIN - HỌC VIỆN CÔNG NGHỆ BƯU CHÍNH VIỄN THÔNG (PTIT)**  
> **Đề tài:** *Xây dựng hệ thống học tập thích ứng môn Lịch sử Việt Nam sử dụng mô hình học sâu và kiến trúc phân tán Microservices/Micro-frontends để đánh giá quá trình học*

---

## 📌 1. TỔNG QUAN ĐỀ TÀI

Môn Lịch sử Việt Nam có khối lượng sự kiện và mối liên hệ nhân quả rất phong phú. Các nền tảng học trực tuyến hiện tại thường mang tính chất web tĩnh, kiểm tra cố định và không đo lường được mức độ hiểu bài thực chất.

Đề tài giải quyết vấn đề này bằng mô hình **"Bản đồ game chiến dịch kết hợp Gia sư AI thông minh"**:
1. **Bản đồ Tri thức Lịch sử Tương tác (React Flow):** Trực quan hóa các bài học theo cấu trúc cây sự kiện có trước - có sau (DAG). Các nút tự động đổi màu: 🟢 Xanh (thành thạo $\ge 80\%$), 🟡 Vàng (cần ôn $60\% - 79\%$), 🔴 Đỏ (hổng kiến thức $< 60\%$), ⚪ Xám (khóa bài).
2. **Kiểm tra thích ứng (CAT - Computerized Adaptive Testing):** Đề thi tự động co giãn độ khó theo sức học (Làm đúng câu sau khó hơn, làm sai câu sau dễ hơn).
3. **Đơn thuốc Ôn tập siêu tốc 3 phút:** Ngay khi phát hiện bài học bị điểm đỏ, hệ thống cung cấp gói bài ôn tập 3 phút bù đắp kịp thời lỗ hổng.
4. **Mở Camera quét ảnh tư liệu Lịch sử (Visual RAG):** Học sinh quét ảnh qua camera điện thoại/laptop để nhận diện sự kiện, nghe thuyết minh âm thanh hào hùng và liên kết mở bài học trên Cây tri thức.
5. **Trợ lý Chatbot Đa năng (Text & Voice AI) & Nhập vai Nhân vật Lịch sử:** Đàm thoại bằng cả văn bản và giọng nói micro tiếng Việt, phỏng vấn trực tiếp các vị tướng lịch sử. Đối với giáo viên: Tự động lập lộ trình, soạn đề thi trắc nghiệm phân hóa và "1-Click Giao bài".

---

## 👥 2. CÁC TÁC NHÂN HỆ THỐNG (SYSTEM ACTORS)

Hệ thống tuân thủ nghiêm ngặt chuẩn UML, chỉ bao gồm **DUY NHẤT 3 TÁC NHÂN CON NGƯỜI (Actors)**:

| STT | Actor | Vai trò chính |
| :---: | :--- | :--- |
| **1** | **👤 Học sinh (Student / User)** | Người học chính: Xem bản đồ tri thức đổi màu, làm bài kiểm tra thích ứng CAT, nhận bài ôn tập 3 phút, mở camera quét ảnh tư liệu và trò chuyện/nói chuyện giọng nói cùng nhân vật lịch sử. |
| **2** | **👨‍🏫 Giáo viên (Teacher)** | Người quản lý chuyên môn sư phạm: Xây dựng Cây sự kiện lịch sử (DAG), quản lý ngân hàng câu hỏi phân tầng (Dễ/Vừa/Khó), xem Dashboard báo cáo độ hiểu bài của cả lớp, ra lệnh AI lập lộ trình & soạn đề thi, 1-Click giao bài và quản lý công tắc Bật/Tắt Chatbot của lớp. |
| **3** | **🛡️ Quản trị viên (Admin)** | Người quản trị kỹ thuật: Quản lý danh sách tài khoản toàn trường, phân quyền RBAC, giám sát máy chủ & nhật ký tương tác, thiết lập Hàng rào An toàn Dữ liệu Lịch sử (*Guardrails* chống AI bịa đặt) và cấu hình cổng AI. |

*(Lưu ý: Các thuật toán AI, Deep Learning và Background Task là dịch vụ xử lý nội tại bên trong ranh giới hệ thống, không phải là Actor bên ngoài).*

---

## 🏛️ 3. CẤU TRÚC 3 PHÂN HỆ NGƯỜI DÙNG

Hệ thống được thiết kế thành 3 phân hệ độc lập tương ứng với 3 nhóm người dùng:

### 3.1. Phân hệ Học sinh (Student / User)
- **Module S1:** Cổng Đăng nhập, Hồ sơ cá nhân & Bản đồ Tri thức Tương tác Đổi màu (React Flow).
- **Module S2:** Bài kiểm tra thích ứng tự co giãn độ khó theo sức học (CAT Engine).
- **Module S3:** Đơn thuốc Ôn tập siêu tốc 3 phút khắc phục lỗ hổng kiến thức.
- **Module S4:** Mở Camera quét ảnh tư liệu Lịch sử & nghe thuyết minh âm thanh.
- **Module S5:** Trợ lý Chatbot Đa năng (Text & Voice AI) & Nhập vai Nhân vật Lịch sử.

### 3.2. Phân hệ Giáo viên (Teacher)
- **Module T1:** Xây dựng Cây sự kiện Lịch sử & Nối sự kiện nhân quả (DAG Validation).
- **Module T2:** Quản lý Ngân hàng câu hỏi trắc nghiệm phân hóa độ khó (Dễ / Vừa / Khó).
- **Module T3:** Dashboard Báo cáo tổng quan & Chẩn đoán mức độ hiểu bài của lớp (Heatmap).
- **Module T4:** Trợ lý Sư phạm GenAI: Tự động lập lộ trình ôn tập & Soạn đề thi phân hóa.
- **Module T5:** 1-Click Giao bài kiểm tra tới nhóm học sinh yếu & Công tắc quản lý quyền Chatbot của lớp.

### 3.3. Phân hệ Quản trị viên (Admin)
- **Module A1:** Quản lý Toàn bộ Tài khoản & Phân quyền người dùng (RBAC).
- **Module A2:** Giám sát Hệ thống, Nhật ký tương tác (Audit Logs) & Hiệu năng mô hình AI.
- **Module A3:** Cài đặt Hàng rào Dữ liệu Chuẩn (Guardrails chống bịa đặt) & Cấu hình Cổng kết nối AI.

---

## 📂 4. DANH MỤC TÀI LIỆU DỰ ÁN (`docs/`)

Toàn bộ tài liệu chi tiết của dự án được lưu trữ và cập nhật đồng bộ trong thư mục `docs/`:

1. 🚀 [**Hướng Dẫn Cài Đặt & Khởi Chạy Dự Án (Developer Manual)**](docs/HUONG_DAN_CHAY_DU_AN.md)
2. 📘 [Tài liệu Đặc tả Yêu cầu SRS & Thiết kế Use Case Tuần 1 (Markdown)](docs/TUAN_1_SRS_VA_THIET_KE_USE_CASE.md) | [File Word (Docx)](docs/TUAN_1_SRS_VA_THIET_KE_USE_CASE.docx)
3. 🗄️ [Tài liệu Thiết kế CSDL & Đồ thị Tri thức Tuần 2 (Markdown)](docs/TUAN_2_THIET_KE_CSDL_VA_KNOWLEDGE_GRAPH.md) | [File Word (Docx)](docs/TUAN_2_THIET_KE_CSDL_FULL_DETAIL.docx)
4. 🏗️ [Tài liệu Thiết lập Monorepo & Hạ tầng Tuần 3 (Markdown)](docs/TUAN_3_THIET_LAP_MONOREPO_HA_TANG_VA_DU_LIEU.md) | [File Word (Docx)](docs/TUAN_3_THIET_LAP_MONOREPO_HA_TANG_VA_DU_LIEU.docx)
5. 📚 [Cẩm nang Số hóa Dữ liệu SGK Lịch sử & Huấn luyện AI](docs/CAM_NANG_SO_HOA_DU_LIEU_SGK_VA_TRAINING_AI.md)
6. 👥 [Tổng kết Tuần 3, Ma trận Input/Output & Phân công Nhóm 3 người](docs/TONG_KET_SESSION_TUAN_3_VA_PHAN_CONG_NHOM.md)
7. 📅 [Kế hoạch Triển khai Đồ án Tốt nghiệp 12 Tuần](docs/KE_HOACH_TIEN_DO_12_TUAN.md)
8. 🗺️ [Hướng dẫn Trực quan Cây Tri Thức Lịch Sử Đổi Màu (React Flow)](docs/HUONG_DAN_CAY_TRI_THUC.md)

---

## 🚀 5. KHỞI CHẠY NHANH (QUICKSTART)

Tạo image và khởi động bằng Docker Compose:
```bash
docker compose up -d --build
```
- **Shell:** [http://localhost:3000](http://localhost:3000); ba MFE độc lập ở cổng 3001–3003.
- **API Swagger Core:** [http://localhost:8000/api/v1/docs](http://localhost:8000/api/v1/docs)
- **AI Engine Swagger:** [http://localhost:8001/docs](http://localhost:8001/docs)

Database được xuất ra máy ở `localhost:5433`. Core chạy Alembic đến `0005_interaction_encoding` khi khởi động; seed là bước riêng, không tự ghi đè dữ liệu hiện có:

```bash
python backend/scripts/seed_database.py --validate
python backend/scripts/seed_database.py --validate --release
docker compose exec core-service python /workspace/backend/scripts/seed_database.py --apply
```

Hiện JSON seed có 2 thời kỳ, 16 chủ đề, 15 cạnh DAG, **20 câu/80 phương án, 4 hiện vật, 4 nhân vật**. Chế độ `--release` chưa đạt vì thiếu nguồn URL cho câu hỏi và chưa đủ 120 câu. Tham số IRT trong seed là giá trị khởi tạo, chưa hiệu chỉnh từ dữ liệu học sinh. Không dùng mật khẩu demo trong tài liệu cũ làm bằng chứng đăng nhập; cần xác minh từng tài khoản trên database đang chạy.

Checkpoint baseline `best_history_kt_model.pt` có validation AUC `0.710632` và accuracy `0.696397`; chưa có test set độc lập hoặc checkpoint cải tiến đạt AUC `0.75`. Mã huấn luyện Kaggle v2 và điều kiện dữ liệu đầu vào ở [training/README.md](backend/services/ai-engine/training/README.md). Trạng thái đã kiểm chứng và các điều kiện còn thiếu nằm trong [biên bản nghiệm thu](docs/BIEN_BAN_NGHIEM_THU_TUAN_3_6.md) và [báo cáo Tuần 6](docs/TUAN_6_BAO_CAO_NGHIEM_THU_DEEP_LEARNING_DKT.md).

---

## 🛠️ 6. CÔNG NGHỆ CHÍNH

- **Frontend:** Micro-frontends (Vite Module Federation), React, React Flow, Zustand, Vanilla CSS / Tailwind.
- **Backend Core:** Python FastAPI, SQLAlchemy, Alembic, PostgreSQL, Redis, Celery.
- **Deep Learning & AI:** PyTorch (SAKT + GKT Knowledge Tracing) và Item Response Theory (IRT). Quét ảnh, nhập vai và voice AI hiện chưa có nghiệm thu mô hình sản xuất.
- **DevOps:** Docker, Docker Compose Monorepo.
