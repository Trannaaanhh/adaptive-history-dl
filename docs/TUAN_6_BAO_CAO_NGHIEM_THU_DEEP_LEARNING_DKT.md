# Báo cáo kiểm chứng tiến độ Tuần 6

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

## Điều kiện còn thiếu để đạt Tuần 6

1. Cung cấp dataset nguồn có `student_ids` cùng `vn_history_topics_map.json`, `vn_history_dag_normalized.npy`, provenance và license. Xác nhận dữ liệu Lịch sử là tương tác thật hay dữ liệu mô phỏng.
2. Chạy `training/train_kaggle.py` trên một phiên Kaggle GPU với tập train/validation/test tách theo học sinh; giữ split manifest, log, seed, commit và file kết quả.
3. Đánh giá baseline và v2 trên cùng test set không dùng để tuning. Test AUC v2 phải đạt ít nhất 0,75 và cao hơn baseline trên cùng tập; ghi thêm accuracy, F1, log loss và thời gian suy luận.
4. Đưa checkpoint v2 đạt chuẩn vào image AI Engine, kiểm thử `/ready`, `/kt/model-info`, `/kt/predict-mastery` và đường CAT → Celery → mastery → bản đồ trong Docker.
5. Hoàn thiện dữ liệu seed và các nghiệp vụ chưa đạt của Tuần 3–5; không đánh dấu toàn dự án hoàn tất khi điều kiện đó còn thiếu.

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
```

`--release` dự kiến trả mã lỗi khác 0 cho đến khi câu hỏi có URL nguồn được xác minh và đủ số lượng. Báo cáo này thay thế các tuyên bố “hoàn thành 100%” trước đây; trạng thái chỉ thay đổi sau khi có checkpoint mới và biên bản nghiệm thu có thể tái lập.
