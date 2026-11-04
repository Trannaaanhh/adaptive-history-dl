# Tuần 8 — Quét ảnh trực tiếp và truy xuất tư liệu

> **Bổ sung Gemini tùy chọn:** bước train và metric ảnh không đổi. Chỉ khi học sinh đồng ý mới gửi khung hình/ứng viên đã duyệt để đối chiếu; không tự tạo dữ kiện lịch sử. [Hướng dẫn cho người mới](HUONG_DAN_TRAIN_VA_GEMINI_CHO_NGUOI_MOI.md). Mô tả “không gửi Gemini” bên dưới áp dụng chế độ model-only ban đầu.


Ngày bàn giao mã: **02/11/2026**. Phạm vi local Docker và training do người dùng chạy trên Kaggle; không âm thanh, không LLM sinh lịch sử, không thay KT và không deploy cloud.

## Trạng thái nghiệm thu

**Đã triển khai pipeline và luồng ứng dụng; chưa nghiệm thu chất lượng model Tuần 8.** Chưa có best_visual_model.pt đã train/calibration/test độc lập, 120 query chụp thật và 60 ảnh ngoài kho. Scanner runtime báo chưa sẵn sàng thay vì trả kết quả giả. Đã bổ sung migration `0020_visual_assets` sau backup, DB chính có 0 visual asset và không được nạp/xuất bản ảnh tự động.

[Hướng dẫn Kaggle từng bước](HUONG_DAN_KAGGLE_TUAN_8.md). Source ZIP ở `C:/Users/HOME/Downloads/history-week8-visual-kaggle-source.zip`, notebook trong training/visual. Save Version/link Kaggle là bước người dùng thực hiện; chưa có link phiên train mới để công bố.

## Những gì đã triển khai

- Audit sáu CSV, kiểm tra đường dẫn, ảnh hỏng/kích thước, SHA, dHash/nhóm trùng, source provenance và split 70/15/15. Không sửa ảnh/CSV gốc. Có review_queue và override nhóm crop/loại ảnh trước khi chốt split; không tự suy lớp/nguồn/license từ filename.
- Training SigLIP2 Base Patch16-224 nhánh ảnh 768 chiều, baseline và fine-tune, seed2026, effective batch64, tối đa15epoch, early stop3; gradient accumulation, FP16 GradScaler khi GPU, log và đồ thị loss/Recall.
- Calibration chỉ trên validation, FPR score-only và margin, precision/reject rate; test mở rõ ràng một lần, so baseline cùng bộ query; loại việc query trùng hoặc lấy ảnh gốc làm camera/OOD. Không dùng metric KT làm metric ảnh.
- Strict local-only loader: metadata/config/dimension/SHA/state phải khớp; chưa calibration không phục vụ. Thiếu model ảnh không ảnh hưởng readiness KT.
- Kho visual_assets/visual_asset_embeddings/visual_asset_curriculum_links tách artifact_embeddings cũ và mapping KT 16 concept. Ảnh ở volume riêng; metadata/vector trong DB.
- Import validate mặc định, apply riêng trong transaction, ID ổn định, giữ trạng thái/nội dung cũ. Model/index/gallery SHA và vector chuẩn hóa được kiểm tra khi nhập.
- Giáo viên nhập ảnh, sửa metadata và mapping lớp 6–12, gửi duyệt. Admin duyệt hoặc thu hồi, audit và idempotency. Không tự duyệt dữ liệu gốc chưa rõ nguồn.
- Student query chỉ trả tư liệu đã duyệt còn file, metadata đủ nguồn, embedding đúng model/index; gom nhóm gần trùng trước margin. Thu hồi có hiệu lực ở truy vấn/file API. Bài liên quan chỉ hiện khi có document PUBLISHED đúng topic/khối/bộ sách trong DB.
- Camera tự lấy khung khoảng1,5giây sau request trước, chỉ một request đang xử lý, crop vùng quét và JPEG; hai kết quả liên tiếp cùng asset mới hiện thông tin/dừng camera. Có Quét tiếp, tải ảnh dự phòng, lỗi quyền/mạng/model và cleanup khi đổi trang/ẩn tab. Khung truy vấn không lưu mặc định, không gửi Gemini, không ghi interaction/mastery.

## Audit dữ liệu gốc

Tổng hợp [week8-visual-data-audit.json](week8-visual-data-audit.json): 7.096 file ảnh, 7.100 dòng CSV; 7.028 ảnh duy nhất resolved, 6.661 nhóm. Cách ly 68 dòng (23 mơ hồ, 45 không đạt kiểm tra ảnh), đánh dấu 3 bìa/logo bằng heuristic; 4.945 ảnh còn thiếu tên. Split trước loại ảnh: train4.911, validation1.060, test1.057. Đây chưa phải tập nguồn được giáo viên/admin thẩm định.

Canonical manifest/split/audit/review_queue nằm trong `backend/data/visual-audit/`, được ignore Git. Dữ liệu và quy tắc nhóm có thể đổi khi người dùng sửa override; từ khi baseline bắt đầu phải giữ nguyên manifest/split và checksum của thí nghiệm. dHash không chứng minh đã phát hiện mọi ảnh crop; cần rà soát trước train. Phạm vi mỗi khối 6–12 hiện **chưa được xác minh**, không công bố 100% SGK.

## API và quyền

| Endpoint | Quyền/chức năng |
| --- | --- |
| GET `/api/v1/rag/capabilities` | Đăng nhập; báo model/kho index sẵn sàng hoặc lý do thiếu |
| POST `/api/v1/rag/visual-query` | STUDENT; multipart image; không lưu query; MATCHED/UNCERTAIN/NO_MATCH |
| GET `/api/v1/rag/assets/{id}/image` | Student chỉ ảnh đã duyệt; teacher ảnh của mình; admin |
| GET `/api/v1/rag/manage/assets` | Teacher/admin; tìm/lọc/phân trang, ownership |
| POST `/api/v1/rag/manage/assets/upload` | Teacher/admin; ảnh tối đa2MB, PRIVATE |
| PUT `/api/v1/rag/manage/assets/{id}` | Owner/admin; chỉ sửa bản nháp/đã thu hồi |
| POST `/api/v1/rag/manage/assets/{id}/submit` | Owner/admin; đủ metadata → PENDING |
| POST `/api/v1/rag/admin/assets/{id}/review` | ADMIN và quyền publication; APPROVED/REVOKED, note tùy chọn |
| AI POST `/rag/image-embedding`, GET `/rag/model-info` | Token nội bộ; không gọi trực tiếp từ browser |

Giữ `/api/v1/artifacts/scan` text search cũ. Nút camera cần localhost/HTTPS; không bảo đảm hoạt động bằng HTTP IP LAN. Similarity hiển thị là khoảng gần vector, không phải xác suất đúng lịch sử.

## Bằng chứng kiểm thử và giới hạn

- [API DB riêng](week8-visual-api-results.json): ownership/RBAC, submit trước review, note tùy chọn, audit không trùng, pgvector thật, thu hồi ngay và dữ liệu ảnh lỗi. **AI embedding được mock** có chủ ý; không là chứng cứ chất lượng model.
- [Browser](week8-visual-browser-results.json): camera canvas giả lập, hai frame ổn định, không request đồng thời, stop/abort không stale, quyền camera và thiếu model; responsive1440/390. Có upload/sửa/gửi duyệt/duyệt/thu hồi qua API thật trên DB riêng. **Kết quả nhận diện được mock**, không thay chụp ảnh test thật.
- Các unit visual kiểm tra audit/quarantine/split, không embedding giả khi thiếu model, backward contrastive với model cấu hình nhỏ và phép tính metric. Đây là smoke code, không phải train mô hình trên dữ liệu người dùng.
- Frontend typecheck/build và Docker Core/AI/Shell/3MFE đã chạy; KT hồi quy và kiểm tra readiness được ghi ở bản tổng hợp kiểm tra cuối.
- Không benchmark ảnh thật hoặc ghi Recall test đạt khi chưa có checkpoint và query thật. Model phục vụ ảnh dùng thư mục weights/visual riêng; SHA checkpoint KT giữ nguyên.

## Đường dẫn triển khai chính

- AI: `backend/services/ai-engine/src/visual/`, `training/visual/`, `scripts/benchmark_visual.py`, `tests/test_visual_pipeline.py`.
- Core: migration0020, `src/api/v1/visual_rag.py`, `src/services/visual_assets.py`, `backend/scripts/import_visual_assets.py`.
- UI: `VisualScanner.tsx`, `VisualAssetManager.tsx`, CSS; tích hợp Khám phá, Học liệu và Duyệt học liệu. Thư viện mở chọn khối6–12; map chọn đúng topic từ liên kết.

## Điều kiện còn lại để công nhận Tuần 8

1. Kiểm tra bản quyền/nguồn và metadata của phần tư liệu định xuất bản; xác minh bao phủ từng khối.
2. Chạy notebook Kaggle, giữ phiên/log/checkpoint/split/đồ thị; kiểm tra nhóm trùng/crop trước khi train.
3. Thu query validation/OOD và test thật độc lập; Recall@1≥85%, Recall@5≥95%, OOD false accept≤5%, công bố reject rate; fine-tune không thấp hơn baseline cùng protocol.
4. Cài bundle và index, duyệt tập tư liệu thật; thử camera vật lý desktop/mobile.
5. Chạy benchmark Core API warm p95≤2s và đo thời gian UI ổn định mục tiêu≤5s, báo môi trường/phạm vi.
6. Lưu biên bản thật. Không dùng kết quả mock, đổi tên checkpoint hoặc augmentation để thay các điều kiện này.

## Kiểm tra cuối

- Bộ AI cuối: **23 passed**, 5 cảnh báo Transformer đã có; bao gồm strict-load thành công bằng fixture encoder ảnh riêng, checksum lỗi bị chặn, gradient và phép tính metric. [Kết quả](week8-visual-ai-tests.json). Fixture trọng số ngẫu nhiên chỉ dùng test, không cài làm model nhận diện.
- API/browser cuối đều PASS trong DB kiểm thử; backend truy xuất pgvector và thao tác duyệt thật, AI/camera recognition mô phỏng được ghi rõ trong JSON.
- Main sau migration0020: 0 visual asset/embedding, 30 users, 25 questions và 0 interaction; không thêm dữ liệu nhận diện giả. Core/AI healthy; checkpoint KT SHA vẫn 76a1de837f4cdb155a417c6a685714d5efd77311388592d01742ea7cda539334.
- Backup trước nâng: C:/Users/HOME/Downloads/before_week8_20261102.dump, SHA-256 32159357DB4F64DF8F2C2201E979C7BF43C44352937D54A153516AF0034B6BF7. Không xóa volume. API browser kiểm thử cổng8013 đã dừng sau nghiệm thu.
- Source ZIP cuối đã kiểm tra cấu trúc/notebook syntax và dùng định dạng SIGLIP_VISION_ONLY_V1; không chứa ảnh, checkpoint KT hoặc secret. Chưa có số liệu model ảnh thật hoặc benchmark quét thật.
