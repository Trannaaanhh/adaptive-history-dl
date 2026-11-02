# Huấn luyện Knowledge Tracing trên Kaggle

## Tiền huấn luyện Junyi Academy (dữ liệu Toán)

`pretrain_junyi.py` đọc `Log_Problem.csv` chính thức của [Junyi Academy trên Kaggle](https://www.kaggle.com/datasets/junyiacademy/learning-activity-public-dataset-by-junyi-academy). Nó dùng `uuid` làm học sinh, `ucid` làm khái niệm, `timestamp_TW` để sắp xếp và `is_correct` làm nhãn. Lấy mẫu 25% học sinh bằng hash cố định, giữ 50 tương tác gần nhất mỗi học sinh, chia train/validation theo học sinh và train SAKT. Đây là bước tiền huấn luyện trên **Toán**, không phải điểm AUC Lịch sử.

Checkpoint fine-tune có Junyi được xuất riêng thành `/kaggle/working/history_kt_junyi_transfer.pt`. Sau khi tải về và kiểm tra checksum, chép vào `backend/services/ai-engine/weights/` mà không ghi đè baseline. Để thử trong Docker, đặt `KT_WEIGHTS_PATH=/app/weights/history_kt_junyi_transfer.pt` trong `.env`, chạy `docker compose up -d --build ai-engine`, rồi kiểm tra `/ready` và `/kt/model-info`. Theo lựa chọn hiện tại, service mặc định dùng `best_model.pt` (checkpoint thử nghiệm **không dùng Junyi**). Việc đổi file nạp không đồng nghĩa checkpoint đã đạt tiêu chí nghiệm thu AUC.

```bash
python backend/services/ai-engine/training/pretrain_junyi.py \
  --csv /kaggle/input/datasets/junyiacademy/learning-activity-public-dataset-by-junyi-academy/Log_Problem.csv \
  --output-dir /kaggle/working/junyi_pretrain
```

Output gồm `junyi_pretrained_sakt.pt`, `manifest.json`, `training_log.json`, `loss_curve.png`, `auc_curve.png`. Checkpoint chỉ chứa `pos_embed`, `layer_norm` và `transformer_encoder` trong `encoder_state_dict`; embedding bài tập Toán và đầu dự đoán không chuyển sang Lịch sử. Khi fine-tune Lịch sử, truyền `--pretrained-encoder /kaggle/working/junyi_pretrain/junyi_pretrained_sakt.pt` cho `train_kaggle.py`. So sánh với mô hình khởi tạo ngẫu nhiên trên **cùng tập train/validation Lịch sử**; test Lịch sử mới chỉ được mở một lần sau khi chọn cấu hình. Không kết luận tăng AUC Lịch sử nếu chưa có kết quả đo trên tập này. Kiểm tra điều kiện sử dụng dữ liệu trên trang Kaggle trước khi phát hành checkpoint cho mục đích ngoài nghiên cứu/học tập.

`original_kaggle_baseline.ipynb` là bản tải từ [notebook Kaggle của tác giả](https://www.kaggle.com/code/b22dcdt133/traing-tu-n-6-skt-fine-tunning/edit), phiên bản 2, 4 cell, chưa có output đã lưu; SHA-256 `5d0e0d7fc16cf756a0177f064d1559fc53bdcefd632559696ba39a0cf573110a`. Cell cuối trùng với mã “Lần 3” tác giả gửi trong cuộc trao đổi. `train_kaggle.py` là bản chạy lại đã chuẩn hóa từ mã đó. `history_kt_kaggle.ipynb` gọi script v2 với tham số ở `kaggle_config.json`; chỉnh đường dẫn repository và dataset trong notebook/config trước khi chạy. Checkpoint hiện tại là baseline validation AUC `0.7106320618419547`, accuracy `0.6963965432903962`; chưa có test metric độc lập. Mã train gốc dùng concept ID `1..16` nhưng truy xuất GKT theo index `0..15` mà không trừ một. Bản v2 sửa ánh xạ đó và dùng logits với `BCEWithLogitsLoss`.

Dataset Kaggle và checkpoint pretrain ASSISTments không có trong repository. Đường dẫn dataset tác giả cung cấp (`/kaggle/input/datasets/b22dcdt133/vietnamese-history-kt-dataset`) chỉ hoạt động trong phiên Kaggle có quyền; API công khai trả 403 `datasets.get denied` ngày 27/10/2026. Không thể chạy lại hoặc xác nhận AUC mới cho đến khi những đầu vào này được cung cấp. Input `.npz` cho bản v2 phải có bốn mảng: `concept_seqs`, `response_seqs`, `mask_seqs`, `student_ids`; notebook gốc chỉ đọc ba mảng đầu và không chứng minh có student ID. Mỗi hàng bản v2 là một chuỗi của một học sinh; script chia theo học sinh và từ chối dữ liệu không có ID để tránh rò rỉ train/test. Ngoài ra cần `vn_history_topics_map.json` (16 mapping 0-based), `vn_history_dag_normalized.npy` (16×16), và bản kê nguồn dữ liệu. Điền `dataset_card.template.json` bằng URL nguồn, license, loại dữ liệu, bước tiền xử lý và xuất xứ student ID rồi lưu thành `dataset_card.json`; script từ chối trường trống.

Phiên Kaggle của tác giả đã xác nhận CSV có 31.987 lượt trả lời của 1.000 `student_id`; hai NPZ lịch sử chia sẵn 800/200 chuỗi nhưng thiếu `student_ids`, và concept ID hợp lệ của chúng là `0..15`. Trước khi train, dùng `prepare_history_csv.py` để tạo **một** NPZ từ CSV, chuyển chủ đề hợp lệ sang `1..16` (0 dành cho padding), kèm ID học sinh. Tùy chọn `--legacy-train`/`--legacy-val` đối chiếu mọi chuỗi dựng lại với NPZ cũ; nếu không khớp, dừng và kiểm tra thứ tự/tiền xử lý. Tác giả đã chạy công cụ trong Kaggle: 1.000 chuỗi dài 20–44, 31.987 interaction, `matches_legacy_npz=true`, exit code 0; SHA-256 CSV `66b6828181dd41db1c3fd081798d05fc41d140c61bc3f91cb0400dba39504a7f`, SHA-256 NPZ mới `540eebdfc057f63b5da039183f8454bc046db5f05f4ab764446304dd56afc3ab`. Script train chấm checkpoint cũ trên chính các interaction test đó nhưng đổi lại concept ID `0..15` cho đúng encoding gốc. Không dùng validation cũ làm test. Metadata hiện có chỉ báo số dòng/số học sinh; chưa chứng minh dữ liệu là tương tác thực hay mô phỏng.

```bash
python backend/services/ai-engine/training/prepare_history_csv.py \
  --csv /kaggle/input/datasets/b22dcdt133/vietnamese-history-kt-dataset/vn_history_student_responses.csv \
  --topics /kaggle/input/datasets/b22dcdt133/vietnamese-history-kt-dataset/vn_history_topics_map.json \
  --legacy-train /kaggle/input/datasets/b22dcdt133/vietnamese-history-kt-dataset/vn_history_finetune_train.npz \
  --legacy-val /kaggle/input/datasets/b22dcdt133/vietnamese-history-kt-dataset/vn_history_finetune_val.npz \
  --output /kaggle/working/history_sequences.npz
```

Trên Kaggle, upload repository và dataset dưới dạng Kaggle Input, bật GPU và chạy:

```bash
python backend/services/ai-engine/training/train_kaggle.py \
  --dataset /kaggle/working/history_sequences.npz \
  --topics /kaggle/input/datasets/b22dcdt133/vietnamese-history-kt-dataset/vn_history_topics_map.json \
  --dag /kaggle/input/datasets/b22dcdt133/vietnamese-history-kt-dataset/vn_history_dag_normalized.npy \
  --dataset-card /kaggle/working/dataset_card.json \
  --output /kaggle/working/history_kt_v2.pt \
  --git-commit <git-commit>
```

Nếu có checkpoint pha 1, thêm `--pretrained-encoder /kaggle/input/.../assistments_pretrained_sakt.pt`. Cài `torch`, `numpy` và `scikit-learn` trong notebook Kaggle nếu image không có sẵn. Script chọn epoch theo validation AUC, đánh giá test một lần, lưu split manifest và metadata trong checkpoint. Chỉ tích hợp `history_kt_v2.pt` sau khi kiểm tra `test_metrics.auc >= 0.75` và so sánh baseline trên cùng test set; AUC validation của baseline không phải test metric.

Giữ nguyên `weights/best_history_kt_model.pt` làm baseline. Khi nghiệm thu checkpoint mới, ghi lại SHA-256, log train, nguồn/license dataset và xác nhận dữ liệu Lịch sử là thật hay mô phỏng. Không trình bày dữ liệu IRT mô phỏng như kết quả người học thật.

ZIP dữ liệu do tác giả cung cấp ngày 27/10/2026 có SHA-256 `5ccc6a4b17d48c775755e2a3af3576b43fb45c21d9d48c715d8a78807357b67f`. CSV 31.987 interaction khớp checksum của bản đã chuẩn bị trong Kaggle, nhưng 80 mã `Q_TOPIC_.._..` trong CSV không trùng 20 UUID câu hỏi của `vn_history_questions_mapped.json`; metadata ghi 16 cạnh KG trong khi seed ứng dụng có 15. ZIP không chứa builder tạo nhãn hoặc license. Có thể đặt `data_kind=unverified` để train **thử nghiệm**, nhưng chỉ số AUC của lần đó không đủ chứng nhận trên tương tác Lịch sử thật; output sẽ ghi `eligible_for_week6_acceptance=false`.

Để chạy thử trong Kaggle với hai dataset Input đã gắn và GPU đã bật, dùng `run_experiment_kaggle.py`. Script tự dựng NPZ, đối chiếu hai NPZ cũ, ghi thẻ dữ liệu `unverified`, train và lưu `/kaggle/working/history_kt_experimental.pt`, `.split.json`, `train_experimental.log`. Không tích hợp checkpoint thử nghiệm này vào AI Engine như checkpoint nghiệm thu chính thức.

Lần chạy thử do tác giả gửi ngày 27/10/2026 hoàn tất với checkpoint epoch 1: validation AUC `0,712947`, test AUC `0,695944` (6.292 prediction), baseline trên split mới `0,745624`. Test AUC v2 không đạt `0,75`; train/validation tách xa rõ rệt sau epoch 1. Baseline `0,745624` **không phải holdout độc lập**: checkpoint baseline cũ đã học/chọn epoch từ hai NPZ 800/200 chứa cả 1.000 học sinh, còn split mới dùng lại đúng các học sinh đó. Script được sửa để đánh dấu baseline metric là chẩn đoán và không tự bật cờ nghiệm thu khi chưa có bằng chứng holdout độc lập. Sau khi test đã mở, không tune trên cùng split rồi dùng nó làm test cuối.
