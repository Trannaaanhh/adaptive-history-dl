# Module 5: Interaction Logger & Batch Encoding

Học sinh làm bài tại Portal (`http://localhost:3000`). Luồng API dùng JWT của học sinh:

1. `POST /api/v1/cat/start` tạo phiên và trả câu hỏi đầu tiên. Body có thể chứa `topic_id`, `min_questions`, `max_questions`.
2. `POST /api/v1/cat/submit-answer` nhận `session_id`, `question_id`, `selected_option_id`, `response_time_seconds`, `submission_id`. Core Service kiểm tra quyền sở hữu, chấm đáp án và ghi ngay một dòng vào `user_interactions`. `submission_id` giúp thử lại an toàn.
3. `POST /api/v1/cat/finish` nhận `session_id`, cho phép kết thúc sau số câu tối thiểu và trả trạng thái hoàn thành. Kết quả chi tiết lấy tại `GET /api/v1/cat/sessions/{session_id}/result`.

Sau khi lưu đáp án thành công, Core Service gửi task `tasks.encode_interaction_batches` tới Celery. Worker nhóm tương tác theo phiên của từng học sinh, sắp theo thứ tự câu trả lời, đổi topic UUID thành concept ID ổn định trong `concept_vocabulary`, rồi lưu snapshot vào `interaction_tensor_batches.payload` (JSONB). Mỗi batch có `ct` (concept ID), `rt` (1 đúng, 0 sai), `mask` (1 là dữ liệu, 0 là padding), `lengths` và `shape = [số phiên, số câu]`. Concept ID `0` dành cho padding. Batch tối đa 32 phiên; mỗi batch được đệm đến độ dài phiên dài nhất trong batch.

Trong môi trường huấn luyện có PyTorch, dùng `src.services.interaction_batches.to_torch_tensors(batch)` để đổi từng batch từ JSONB sang tensor `torch.long` và `torch.bool`. Ví dụ:

```python
for batch in stored_payload["batches"]:
    tensors = to_torch_tensors(batch)
    ct, rt, mask = tensors["ct"], tensors["rt"], tensors["mask"]
```

Migration `0006_interaction_batches` chạy tự động khi Core Service khởi động. Task có thể chạy lại cho một học sinh; nó xây lại snapshot từ log gốc và cập nhật cùng một dòng trong `interaction_tensor_batches`.
