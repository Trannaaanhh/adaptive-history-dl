# Báo cáo kiểm chứng tiến độ Tuần 6

> **Đối chiếu 02/11/2026:** API live hiện vẫn dùng best_model.pt thử nghiệm, SHA-256 76a1de837f4cdb155a417c6a685714d5efd77311388592d01742ea7cda539334; validation AUC 0,712950, test AUC 0,695943, dataset unverified. Đã có thêm [benchmark từ Windows host](system-mastery-benchmark.json), 30 request, p95 25,939 ms; kết luận cũ “chưa có host benchmark” đã được thay thế. Chưa chạy benchmark mới trong đợt này, chưa đạt AUC ≥0,75 và chưa nghiệm thu cloud. [Hiện trạng và backlog](HIEN_TRANG_HE_THONG_2026_11_02.md).


**Module 6: Deep Knowledge Tracing SAKT và GKT**
**Ngày kiểm chứng:** 27/10/2026
**Trạng thái:** Chưa đạt điều kiện nghiệm thu Tuần 6.

## Kết luận

File `best_history_kt_model.pt` là checkpoint baseline có validation AUC **0,7106320618419547** và validation accuracy **0,6963965432903962** tại epoch 5. File chứa 16 chủ đề, embedding 128 và trọng số GKT. SHA-256: `adc537621e075d4407e40487fbcbbb66851c76f616bbdfd8d22e5b4c6257bf64`. Checkpoint không chứa test metric, dataset checksum, split manifest hoặc log train. Vì vậy các con số AUC 0,8494, accuracy 0,7922 và so sánh ablation trong báo cáo cũ không được xác nhận bằng hiện vật này.

## Công việc đã kiểm chứng

| Hạng mục | Kết quả |
| --- | --- |
| Kiến trúc phục vụ baseline | Đã đồng bộ GELU, `norm_first=True`, GKT dùng ma trận đã chuẩn hóa và prediction head trả logits theo mã Kaggle do tác giả cung cấp. Mapping GKT cũ được giữ riêng cho baseline; v2 sửa 1-based sang 0-based. |
| Nạp checkpoint | Strict load trọng số; metadata đọc từ checkpoint, có SHA-256 và model version. API không tự trả 0,5 khi model lỗi; `/ready` trả 503 nếu model không tải được. |
| Pipeline Kaggle v2 | Đã thêm script, notebook, cấu hình và mẫu bản kê nguồn dữ liệu; chia tập theo học sinh, kiểm tra dữ liệu, early stopping theo validation AUC, đánh giá v2 và baseline trên cùng test set một lần, lưu metadata checkpoint. Năm unit test AI đã qua trên dữ liệu tổng hợp; chưa chạy Kaggle vì dataset nguồn không có trong repository. |
| Frontend | Workspace build và typecheck thành công sau khi khôi phục dependency từ lockfile. Màn hình giám sát được sửa để không trình bày metric mô phỏng như kết quả thật. |
| Database và quyền | Backup `pre_week6_20261027.dump` được phục hồi trên database riêng; migration `0001` → `0005` chạy thành công trên bản phục hồi rồi database chính. Database mới nạp seed hai lần (144 rồi 0 bản ghi); đăng nhập đủ ba vai trò. Guard RBAC được sửa sau khi kiểm thử phát hiện STUDENT từng truy cập được endpoint ADMIN; ma trận 3 vai trò đã xác nhận 200/403 đúng trên endpoint mẫu. |

Notebook Kaggle gốc phiên bản 2 đã được tải từ link tác giả cung cấp và lưu tại `backend/services/ai-engine/training/original_kaggle_baseline.ipynb`. Dataset Kaggle trả 403 khi truy cập từ môi trường này; checkpoint pretrain ASSISTments và dữ liệu nguồn chưa được cung cấp nên chưa thể chứng minh nguồn dữ liệu, license, chia tập theo học sinh hoặc tái lập validation AUC baseline. Chỉ số 0,710632 là **validation**; không được so sánh trực tiếp với **test** AUC của mô hình mới trên tập khác.

## Lần chạy thử trên Kaggle ngày 27/10/2026

Tác giả đã chạy `run_experiment_kaggle.py` trên CSV trong ZIP được cung cấp. NPZ tái tạo có 1.000 chuỗi/31.987 interaction, khớp hai NPZ cũ. Script dừng sau 7 epoch theo validation AUC; checkpoint tốt nhất ở **epoch 1**. Validation AUC `0,712947`, test AUC `0,695944`, test accuracy `0,681659`, F1 `0,770219`, log loss `0,598514` trên 6.292 dự đoán test. AUC test thấp hơn ngưỡng `0,75`. Train AUC tăng từ `0,702369` ở epoch 1 lên `0,872508` ở epoch 7 trong khi validation AUC giảm xuống `0,663987`; đây là dấu hiệu overfitting trên split này. ZIP kết quả đã được tải về máy nghiệm thu, SHA-256 `5ba36aafcb5f6b3a5987a825c9880d270ffe4115ac266b6d769f01ffb870e486`; checkpoint `.pt` SHA-256 `c932f4c3c89c615afd232e0201d379681eea1e7734ba842eb1d71fdf622596bf`. Log trong ZIP có đúng 7 epoch và metric trên; split manifest có 600 train/200 validation/200 test ID, không trùng giữa ba tập, SHA-256 manifest `43de20490734616fa0e321b7b0a03680008a756c7ec3129bd7fb1a0dc1de4e9f` khớp tiền tố `model_version`. Chưa strict-load checkpoint bằng PyTorch trên máy nghiệm thu vì môi trường hiện không có Python/PyTorch và Docker Engine chưa sẵn sàng.

Log cũng in `baseline_test.auc = 0,745624`, nhưng **không được coi là test độc lập của baseline**. Checkpoint baseline đã được train/chọn bằng chính hai NPZ 800/200 của 1.000 học sinh này; split 60/20/20 mới tái sử dụng cùng học sinh. Vì vậy so sánh số `0,695944` với `0,745624` chỉ có giá trị chẩn đoán và không chứng minh mô hình mới kém hơn trên một holdout chung chưa từng thấy. Tập test mới cũng đã được mở trong lần chạy này, không dùng lại để chọn hyperparameter rồi tuyên bố test cuối độc lập. Dataset card của run ghi `data_kind=unverified`, do ZIP không có mã builder hay license cho phản hồi Lịch sử. Kết luận Tuần 6 vẫn **chưa đạt**.

## Tiền huấn luyện trên Junyi Academy (người dùng báo cáo ngày 27/10/2026)

`training/pretrain_junyi.py` được chạy trên bộ Junyi Academy từ Kaggle, dùng `uuid`, `ucid`, `timestamp_TW`, `is_correct`. Theo output người dùng gửi: CSV SHA-256 `8f3c36bd9085ca5f4ef0c4be98b0663d198bd8f5e56d826c3c92b9e00117e9b6`; lấy mẫu 25% tương ứng 4.041.077 dòng, 17.866 học sinh, 1.326 bài tập; train/validation chia 14.292/3.574 học sinh. Checkpoint `junyi_pretrained_sakt.pt` có validation AUC tốt nhất `0,7068663382055811`. Hai biểu đồ loss/AUC được người dùng gửi cho thấy train tiếp tục cải thiện trong khi validation gần như chững lại. Đây là **metric Toán Junyi**, không phải metric Lịch sử. File checkpoint/log chưa được chuyển về máy nghiệm thu để kiểm tra checksum hoặc strict-load. Tập Lịch sử hiện tại vẫn `unverified` và đã mở test nên phép so sánh dưới đây chỉ mang tính thử nghiệm.

Ngày 28/10/2026, người dùng báo cáo fine-tune Lịch sử từ checkpoint Junyi trên cùng split SHA-256 `43de20490734616fa0e321b7b0a03680008a756c7ec3129bd7fb1a0dc1de4e9f`. Kết quả có Junyi: epoch tốt nhất 1, validation AUC `0,7174080602547643`, test AUC `0,6996442473882631`, test accuracy `0,686268277177368`, F1 `0,7729990800367985`. Kết quả không Junyi trên cùng split: validation AUC `0,7129499406858654`, test AUC `0,69594268965623`. Chênh lệch tương ứng `+0,004458` validation AUC và `+0,003702` test AUC; đây là cải thiện nhỏ trong thí nghiệm này, chưa chứng minh lợi ích ổn định hoặc đạt ngưỡng test AUC `0,75`. Tập test đã được xem trước và dữ liệu Lịch sử chưa xác minh nguồn. Cần kiểm tra log có `Copied ... pretrained encoder tensors` lớn hơn 0 và lưu checksum checkpoint chuyển giao trước khi xác nhận việc chuyển trọng số thật sự đã diễn ra.

## Điều kiện còn thiếu để đạt Tuần 6

1. Cung cấp dataset nguồn có `student_ids` cùng `vn_history_topics_map.json`, `vn_history_dag_normalized.npy`, provenance và license. Xác nhận dữ liệu Lịch sử là tương tác thật hay dữ liệu mô phỏng.
2. Chạy `training/train_kaggle.py` trên một phiên Kaggle GPU với tập train/validation/test tách theo học sinh; giữ split manifest, log, seed, commit và file kết quả.
3. Đánh giá baseline và v2 trên cùng test set không dùng để tuning. Test AUC v2 phải đạt ít nhất 0,75 và cao hơn baseline trên cùng tập; ghi thêm accuracy, F1, log loss và thời gian suy luận.
4. Đưa checkpoint v2 đạt chuẩn vào image AI Engine, kiểm thử `/ready`, `/kt/model-info`, `/kt/predict-mastery` và đường CAT → Celery → mastery → bản đồ trong Docker.
5. Hoàn thiện dữ liệu seed và các nghiệp vụ chưa đạt của Tuần 3–5; không đánh dấu toàn dự án hoàn tất khi điều kiện đó còn thiếu.

## Chốt checkpoint sử dụng để thử tích hợp ngày 28/10/2026

Theo yêu cầu của người dùng, AI Engine mặc định chọn `backend/services/ai-engine/weights/best_model.pt` (hoặc đường dẫn từ `KT_WEIGHTS_PATH`). File trên máy có kích thước 1.964.121 byte, SHA-256 `76a1de837f4cdb155a417c6a685714d5efd77311388592d01742ea7cda539334`, khớp checksum của checkpoint Kaggle thử nghiệm đã được người dùng báo cáo trước đó; archive PyTorch có `history_kt_experimental/data.pkl`. Nó tương ứng lần **không tiền huấn luyện Junyi**, test AUC `0,69594268965623`, `data_kind=unverified`. Checkpoint Junyi-transfer đạt test AUC `0,6996442473882631` nhưng chưa được đưa vào repository. Tên `best_model.pt` là tên file triển khai theo lựa chọn của người dùng, không có nghĩa đã vượt ngưỡng AUC.

Đã thêm alias `POST /predict-mastery` song song với `POST /kt/predict-mastery`, giữ `/ready` và `/kt/model-info`. Docker Engine 29.5.3 đã chạy; `docker compose up -d --build --no-deps ai-engine` build và khởi động image mới thành công. `/ready` trả `200` với `irt=true`, `kt_model=true`; `/kt/model-info` xác nhận `best_model.pt`, SHA-256 trên, model version `history-kt-v2-43de20490734` và 16 chủ đề. `POST /predict-mastery` nhận chuỗi tương tác, trả 16 mastery score, model version và thời điểm dự đoán. Service đã strict-load checkpoint trong quá trình readiness/suy luận.

Chạy `docker compose exec -T ai-engine python scripts/benchmark_mastery.py --requests 1000 --output /tmp/benchmark_mastery_week6.json` với 20 lượt warmup và 50 tương tác/yêu cầu qua HTTP loopback **trong container**: p50 `4,225 ms`, p95 `8,079 ms`, p99 `17,998 ms`, cao nhất `71,253 ms`, `0/1000` yêu cầu từ `200 ms` trở lên. Kết quả gốc đã chép vào `docs/benchmark_mastery_week6.json`. Điều kiện độ trễ `<200 ms` đạt trong phép đo này; chưa suy rộng sang tải đồng thời hoặc máy triển khai khác. Docker Desktop ngừng giữa lúc đo bổ sung từ Windows host rồi đã khởi động lại; PostgreSQL recovery hoàn tất, Core và AI đều healthy, cả hai `/ready` trả `200`. Chưa có số liệu host benchmark. File baseline `weights/best_history_kt_model.pt` hiện không còn trong working tree (Git báo deleted); không khôi phục hoặc ghi đè dữ liệu này tự động. **Tuần 6 đạt phần tích hợp API và phép đo độ trễ, nhưng chưa đạt DoD toàn phần vì test AUC `0,695943 < 0,75` và nguồn dữ liệu Lịch sử chưa được xác minh.**

## Ghi chú về dữ liệu và số liệu

Seed hiện có 20 câu/80 phương án, 4 hiện vật, 4 nhân vật; mục tiêu là 120/480, 6, 5. IRT `a`, `b`, `c` là tham số khởi tạo, chưa được hiệu chỉnh bằng dữ liệu học sinh. Không có bằng chứng chạy ablation DKT/SAKT/SAKT+GKT trên cùng test set. Các tính năng quét ảnh và nhập vai trong giao diện chưa chứng minh tích hợp mô hình đa phương thức hoặc voice AI thật.

## Lệnh kiểm tra

```bash
npm ci
npm run typecheck
npm run build
python -m unittest discover -s backend/services/ai-engine/tests -v
python backend/scripts/seed_database.py --validate --release
docker compose ps
docker compose exec postgres psql -U adaptive_admin -d adaptive_history_db -c "SELECT version_num FROM alembic_version"
docker compose exec -T ai-engine python scripts/benchmark_mastery.py --requests 1000 --output /tmp/benchmark_mastery_week6.json
docker compose cp ai-engine:/tmp/benchmark_mastery_week6.json docs/benchmark_mastery_week6.json
```

`--release` dự kiến trả mã lỗi khác 0 cho đến khi câu hỏi có URL nguồn được xác minh và đủ số lượng. Báo cáo này thay thế các tuyên bố “hoàn thành 100%” trước đây; trạng thái chỉ thay đổi sau khi có checkpoint mới và biên bản nghiệm thu có thể tái lập.
