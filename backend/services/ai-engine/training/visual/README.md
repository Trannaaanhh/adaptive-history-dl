# Tuần 8: Kaggle image retrieval

Không thay checkpoint KT. Source: prepare_dataset.py (audit/hash/nhóm/split), train_visual.py (SigLIP2 image encoder), evaluate_visual.py (calibration validation riêng/test một lần). Notebook week8_visual_kaggle.ipynb có 6 cell code, mô tả input/output và gate dữ liệu thật.

## Input

Gắn dataset gốc có 6 CSV và ảnh, giữ cấu trúc. Gắn ZIP source Tuần 8; Kaggle tự giải nén. Bật Internet để tải pretrained model/dependency, chọn GPU. Không tải bộ source KT cũ thay source ảnh. Cài requirements chỉ thêm dependency, không thay torch/torchvision CUDA của Kaggle.

Chạy notebook theo thứ tự. Cell audit không sửa ảnh/CSV. File lỗi/collision vào audit.json; manifest chứa metadata chưa xác minh. Split 70/15/15 theo nhóm exact/near duplicate, seed2026. dHash là heuristic, cần rà soát các nhóm lớn/ảnh khác nhau bị nhóm nhầm trước khi chốt split.

## Output train

best_visual_model.pt, baseline_visual_model.pt, config/processor, metadata.json, manifest.json, training_log.json, loss_curve.png, recall_curve.png. Đây là image-only contrastive learning với positives hai biến thể cùng ảnh; không dùng tên sự kiện trống hoặc audio_script làm label. Validation query tổng hợp chỉ phục vụ chọn epoch, không được gọi là test camera.

## Calibration và test

Chuẩn bị CSV cột image_path,asset_id,kind cùng ảnh query (kind REAL_CAMERA/SYNTHETIC, asset_id trống là OOD). Asset validation/test phải khớp split; không query trùng hoặc dùng chung query calibration/test. Chạy evaluate_visual.py --stage calibrate trước; ngưỡng cố định theo validation để hạn chế false accept/giữ precision. Thêm --model-dir, --root, --queries, --query-root như notebook. Test mở một lần, có test_opened.json để ngăn tuning vòng lặp trên cùng test; lỗi thực thi cần ghi incident, không xóa dấu mở test để giả bộ độc lập.

Test xuất test_metrics.json, test_metrics.png, gallery_embeddings.npz và checksum trong metadata. Nếu chưa có ảnh camera/OOD thật thì ghi CHƯA NGHIỆM THU, không gán augmentation thành REAL_CAMERA. Query kiểm thử cần consent nếu có người; khung truy vấn runtime không lưu mặc định.

## Cài vào local

Giải nén bundle output vào backend/services/ai-engine/weights/visual/ (đã ignore Git). Cần cả config/processor/metadata, checkpoint và calibration. Model loader local-only strict-load, không tự download hoặc fallback embedding. Đừng đổi tên checkpoint KT thành checkpoint ảnh.

Dùng backend/scripts/import_visual_assets.py để validate/apply manifest và embeddings; chủ sở hữu phải là giáo viên/admin đã xác minh. Dữ liệu ở PRIVATE, metadata/nguồn/quyền cần biên tập và gửi duyệt ở UI. Danh mục grade6–12 chỉ được gán sau đối chiếu, không suy từ filename thành dữ kiện. Chỉ asset đã duyệt và đúng model/index được tìm.

Nguồn/license và nội dung chưa xác minh trong metadata không được biến thành học liệu chính thức. Không có LLM sinh lịch sử, TTS hay cloud deployment trong phạm vi này.

Checkpoint ảnh dùng encoder_format SIGLIP_VISION_ONLY_V1: chỉ lưu vision encoder/head, không giữ text model. Model và processor phải đi cùng bundle; không trộn checkpoint full-model hoặc KT.
