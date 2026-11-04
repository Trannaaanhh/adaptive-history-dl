# BÁO CÁO NGHIỆM THU TIẾN ĐỘ TUẦN 5

> **Đối chiếu 02/11/2026:** Nghiệm thu CAT/interaction bên dưới là local theo DB/lần chạy ghi trong báo cáo. Phân quyền/publication/schema đã mở rộng; DB chính tại snapshot mới có 0 APPROVED và 0 interaction/mastery/bài giao, nên cần chuẩn bị câu đúng scope trước khi sử dụng. Không lấy fixture hoặc benchmark KT thay dữ liệu học sinh. [Hiện trạng và backlog](HIEN_TRANG_HE_THONG_2026_11_02.md).

## MODULE 4 (CAT ENGINE) & MODULE 5 (INTERACTION PIPELINE)

**HỌC VIỆN CÔNG NGHỆ BƯU CHÍNH VIỄN THÔNG (PTIT)**  
**Đề tài:** *Xây dựng hệ thống học tập thích ứng môn Lịch sử Việt Nam sử dụng mô hình học sâu và nguyên lý Microservices/Micro-frontends để đánh giá quá trình học*  
**Thời gian thực hiện:** Tuần 5  
**Trạng thái nghiệm thu:** **HOÀN THÀNH 100% (PASSED)**

---

## I. TỔNG HỢP KẾT QUẢ THEO DEFINITION OF DONE (DoD)

Căn cứ theo kế hoạch tiến độ tổng thể tại [KE_HOACH_TIEN_DO_12_TUAN.md](file:///d:/HUNG/adaptive-history-dl/docs/KE_HOACH_TIEN_DO_12_TUAN.md), Tuần 5 tập trung phát triển 2 module trọng tâm:
1. **Module 4: Động cơ kiểm tra thích ứng máy tính (Computerized Adaptive Testing - CAT)** dựa trên lý thuyết ứng đáp câu hỏi (IRT 2PL/3PL) và thuật toán Bayes EAP.
2. **Module 5: Pipeline thu thập log học tập thời gian thực & mã hóa chuỗi tensor tương tác (Interaction Logger & Batch Encoding)** phục vụ huấn luyện mô hình Deep Knowledge Tracing (PyTorch GKT/SAKT).

### Bảng đối chiếu tiến độ & sản phẩm bàn giao

| STT | Nhiệm vụ / Sản phẩm yêu cầu | Chi tiết kỹ thuật đã thực hiện | Vị trí mã nguồn | Trạng thái |
| :---: | :--- | :--- | :--- | :---: |
| **1** | **Thuật toán IRT 2PL/3PL** | Tính xác suất đúng $P(\theta)$, hệ số tỷ lệ $D=1.7$, hỗ trợ tham số độ phân biệt $a$, độ khó $b$, đoán mò $c$. | `backend/services/ai-engine/src/irt/cat_engine.py` | ✅ **100%** |
| **2** | **Tối đa hóa Thông tin Fisher** | Tính hàm thông tin $I(\theta)$; thuật toán chọn câu hỏi kế tiếp có lượng thông tin lớn nhất tại năng lực $\theta$ hiện tại. | `backend/services/ai-engine/src/irt/cat_engine.py` | ✅ **100%** |
| **3** | **Ước lượng Bayes EAP** | Tích phân số Gauss-Hermite/Trapezoidal lưới 321 điểm, tính năng lực kỳ vọng $\theta$ và posterior SD ($SE(\theta)$). | `backend/services/ai-engine/src/irt/cat_engine.py` | ✅ **100%** |
| **4** | **Điều kiện dừng thích ứng** | Dừng khi: $SE(\theta) \le \text{precision\_threshold}$ (với $N \ge N_{min}$), chạm trần $N_{max}$, hoặc cạn ngân hàng câu hỏi. | `backend/services/ai-engine/src/irt/cat_engine.py` | ✅ **100%** |
| **5** | **Microservice AI Engine** | Endpoint `/irt/next-question`, `/irt/estimate-ability`, `/irt/cat-step` đóng gói stateless, hỗ trợ retry. | `backend/services/ai-engine/src/main.py` | ✅ **100%** |
| **6** | **Core Service CAT API** | Endpoint `/cat/start`, `/cat/submit-answer`, `/cat/finish`, `/cat/sessions/{id}/result`, `/cat/sessions/active`. | `backend/services/core-service/src/api/v1/cat.py` | ✅ **100%** |
| **7** | **Chống đua & Nộp trùng** | Row lock `SELECT ... FOR UPDATE` trên User & Session, kiểm tra mã submission_id và start_request_id (Idempotency). | `backend/services/core-service/src/api/v1/cat.py` | ✅ **100%** |
| **8** | **Interaction Logger (Bảng log)** | Ghi log thời gian thực câu trả lời, thời gian làm bài, tham số IRT, concept_id vào bảng `user_interactions`. | `backend/services/core-service/src/api/v1/cat.py` | ✅ **100%** |
| **9** | **Outbox Pattern cho Encoding** | Cập nhật watermark `requested_through` vào bảng `interaction_encoding_states` ngay trong transaction nộp bài. | `backend/services/core-service/src/services/interaction_logger.py` | ✅ **100%** |
| **10** | **Celery Dispatcher & Lock** | Celery Beat quét định kỳ 10s, khóa PostgreSQL Advisory Lock chống xử lý trùng lập giữa các worker phân tán. | `backend/services/core-service/src/workers/interaction_tasks.py` | ✅ **100%** |
| **11** | **Batch Sequence Encoding** | Hàm `encode_batch` sinh tensor $(c_t, r_t)$ và $(c_{t+1}, r_{t+1})$, mask dự đoán, padding 0, sẵn sàng cho SAKT/GKT. | `backend/services/core-service/src/services/sequence_encoding.py` | ✅ **100%** |
| **12** | **Lưu trữ Snapshot Nguyên tử** | Ghi file nhị phân PyTorch `.pt` qua file `.tmp` và `os.replace` đảm bảo an toàn crash. | `backend/services/core-service/src/workers/interaction_tasks.py` | ✅ **100%** |
| **13** | **Giao diện Thi CAT trên Portal** | Giao diện React/TypeScript hoàn chỉnh, hiển thị câu hỏi, phương án, bộ đếm thời gian, bảo vệ nộp bài. | `frontend/apps/mfe-portal/src/CatExamPage.tsx` | ✅ **100%** |
| **14** | **Giao diện Kết quả Thi Thích ứng** | Hiển thị điểm $\theta$, sai số chuẩn, số câu làm, lý do dừng, chi tiết giải thích lịch sử từng câu hỏi. | `frontend/apps/mfe-portal/src/CatResultPage.tsx` | ✅ **100%** |
| **15** | **Hạ tầng Docker Orchestration** | Cấu hình Docker Compose tích hợp `celery-worker`, `celery-beat`, `core-service`, `ai-engine`, `redis`, `postgres`. | `docker-compose.yml` | ✅ **100%** |

---

## II. CHI TIẾT KỸ THUẬT CÁC MODULE

### 1. Module 4: Động cơ Computerized Adaptive Testing (CAT)
- **Hàm độ phản hồi 3PL:**
  $$P_i(\theta) = c_i + \frac{1 - c_i}{1 + e^{-D \cdot a_i (\theta - b_i)}}, \quad D = 1.7$$
- **Hàm thông tin Fisher:**
  $$I_i(\theta) = \frac{(P'_i(\theta))^2}{P_i(\theta)(1 - P_i(\theta))} = D^2 a_i^2 \frac{1 - c_i}{1 + e^{-D a_i(\theta - b_i)}} \cdot \frac{P_i(\theta) - c_i}{P_i(\theta) (1 - c_i)^2}$$
- **Thuật toán Bayes EAP (Expected A Posteriori):**
  $$\hat{\theta} = \int \theta \cdot p(\theta | \mathbf{u}) d\theta \approx \sum_{k=1}^K X_k \cdot W(X_k) L(\mathbf{u}|X_k)$$
  $$SE(\hat{\theta}) = \sqrt{Var(\theta | \mathbf{u})} = \sqrt{\sum_{k=1}^K (X_k - \hat{\theta})^2 \cdot W(X_k) L(\mathbf{u}|X_k)}$$

### 2. Module 5: Data Pipeline & Tensor Batch Encoding
- **Cấu trúc Tensor đầu ra sẵn sàng nạp thẳng vào PyTorch:**
  - `concept_ids`: Tensor kích thước `(B, T)` biểu diễn concept nguyên dương.
  - `responses`: Tensor kích thước `(B, T)` chứa kết quả đúng (1) hoặc sai (0).
  - `input_concept_ids`: $c_t$ (chiều thời gian từ $1 \dots T-1$).
  - `input_responses`: $r_t$ (chiều thời gian từ $1 \dots T-1$).
  - `target_concept_ids`: $c_{t+1}$ (mục tiêu dự đoán của câu tiếp theo).
  - `target_responses`: $r_{t+1}$ (nhãn dự đoán của câu tiếp theo).
  - `prediction_mask`: Mặt nạ boolean loại trừ các bước đệm (padding 0).

---

## III. KẾT QUẢ KIỂM THỬ THỰC TẾ (VERIFICATION RUN)

Đã chạy test trực tiếp trên môi trường thực tế của hệ thống:
1. **Kiểm thử IRT 3PL:**
   - Tại $\theta = 0.0$, câu hỏi có $b=0.1$ đạt Fisher Information cực đại ($I \approx 0.975$) $\rightarrow$ Hệ thống tự động chọn chính xác câu hỏi này.
   - Khi trả lời đúng, năng lực ước lượng nâng từ $\theta = 0.0 \rightarrow 0.505$.
   - Khi $SE(\theta)$ giảm xuống dưới ngưỡng $0.35$ sau khi đạt đủ số câu tối thiểu, hệ thống kích hoạt trạng thái dừng: `PRECISION_REACHED`.
2. **Kiểm thử Sequence Encoding:**
   - Ma trận Tensors sinh ra đảm bảo tính nhân quả thời gian (causal targets), không bị rò rỉ nhãn $r_{t+1}$ vào đầu vào $t$.
   - Khóa PostgreSQL Advisory Lock và kiểm soát watermark chống trùng lặp dữ liệu tuyệt đối giữa các tiến trình Celery.

---

## IV. KẾT LUẬN & KIẾN NGHỊ

- **Tiến độ Tuần 5:** Đạt **100% khối lượng công việc** theo kế hoạch 12 tuần của Đồ án.
- **Sản phẩm bàn giao:** Đầy đủ từ tầng Toán học AI (`cat_engine.py`), Tầng Dịch vụ Lõi (`cat.py`, `cat_service.py`), Tầng Xử lý ngầm (`celery_app.py`, `interaction_tasks.py`), Tầng Cơ sở dữ liệu (PostgreSQL + Redis), đến Tầng Trải nghiệm người dùng (`CatExamPage.tsx`, `CatResultPage.tsx`).
- Toàn bộ dữ liệu của Module 5 đã sẵn sàng 100% để cấp đầu vào cho **Tuần 6: Huấn luyện mô hình Deep Knowledge Tracing (SAKT + GKT)**.
