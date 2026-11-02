# Schema PostgreSQL hiện hành — 02/11/2026

> **Sau triển khai mã Tuần 8 (02/11/2026):** đã bổ sung migration `0020_visual_assets` và ba bảng riêng cho kho ảnh/vector/mapping; các số liệu schema 0019 bên dưới là snapshot đầu đợt. Không nạp ảnh hoặc thay checkpoint KT của DB chính. Scanner cần model ảnh Kaggle và metadata được duyệt; [hướng dẫn và nghiệm thu](TUAN_8_QUET_ANH_TRUC_TIEP_VA_KAGGLE.md).


## Phạm vi

Trích metadata chỉ đọc từ `adaptive_history_db`, schema public, migration `0019_registration_channels`. Có **61 bảng ứng dụng**, cộng `alembic_version` và bảng extension `spatial_ref_sys` thành 63 BASE TABLE. Hai view PostGIS không tính vào số bảng. Sự tồn tại một bảng không chứng minh chức năng tương ứng đã hoạt động. [Hiện trạng và kiểm thử](HIEN_TRANG_HE_THONG_2026_11_02.md).

SQL Tuần 2/3 là baseline 26 bảng, không phải toàn bộ schema hiện tại. Alembic là nguồn nâng cấp; không khởi tạo lại database đang có bằng DDL cũ, không `stamp head` để bỏ qua kiểm tra tương thích. Metadata dưới đây không chứa hàng dữ liệu người dùng hoặc mật khẩu.

## Quan hệ nghiệp vụ chính

```mermaid
erDiagram
    users ||--o{ classroom_students : enrolls
    classrooms ||--o{ classroom_students : includes
    users ||--o{ staff_assignments : assigned
    classrooms ||--o{ staff_assignments : scopes
    users ||--o{ cat_sessions : takes
    cat_sessions ||--o{ user_interactions : records
    historical_topics ||--o{ questions : contains
    questions ||--o{ question_options : offers
    users ||--o{ student_topic_mastery : owns
    historical_topics ||--o{ student_topic_mastery : measured
    teaching_documents ||--o{ question_provenance : grounds
    teaching_documents ||--o{ library_attempts : activities
```

Sơ đồ là tập quan hệ đọc nhanh, không liệt kê toàn bộ FK hoặc suy luận quyền từ FK. Danh mục ràng buộc từng bảng bên dưới là trích xuất thực tế; ownership/policy và state machine còn được kiểm tra ở service/API.

## Quy tắc liên miền

- Users có bốn role nền; nhiệm vụ giáo viên ở `staff_assignments` theo lớp/năm học. Liên kết phụ huynh có xác minh riêng.
- `role_feature_policy`/audit bổ sung kiểm tra quyền; không thay membership hoặc ownership.
- `teaching_documents` có nguồn, file gốc, text/chunks và trạng thái; các bảng library giữ thiết kế/version, tiến độ, ghi chú, attempt và chấm. Bản cá nhân không sửa file nguồn.
- `question_provenance`/peer review/usage_scope phân biệt nguồn, thẩm định và phạm vi ngân hàng. Admin publication và tổ trưởng review không là một quyết định.
- CAT lưu interaction trước cập nhật mastery; Celery/AI là tiến trình độc lập. Null/chưa có bản ghi không được diễn giải thành điểm 0.
- Graph hiện 16 node/15 edge, trong đó 7 PREREQUISITE và 8 CAUSAL. Chỉ PREREQUISITE dùng khóa/lộ trình; tham số IRT ban đầu chưa phải hiệu chỉnh bằng học sinh thật.
- Có schema vector/PostGIS/nhân vật không có nghĩa đã nghiệm thu Visual RAG hay voice.

## Chuỗi migration

| Revision | Nội dung theo source migration |
| --- | --- |
| `0001_week3` | Week 3 baseline: compare catalog structure before adopting an existing schema. |
| `0002_content_graph_contract` | Module 2: align content and graph persistence with the API contract. |
| `0003_topic_media_restrict` | Protect topic media rows from cascading topic deletes. |
| `0004_irt_cat` | Module 4: additive CAT persistence; preserve all legacy sessions/interactions. |
| `0005_interaction_encoding` | Manual CAT finish and additive interaction encoding persistence. |
| `0006_learning_workflows` | Add document review, reading and quiz workflows without seeding content. |
| `0007_cat_curriculum_context` | 0007_cat_curriculum_context |
| `0008_publication_gate` | Make publication an explicit gate for questions and uploaded sources. |
| `0009_content_review_audit` | Persist who reviewed content and their reason. |
| `0010_session_revocation` | 0010_session_revocation |
| `0011_school_workflows` | Add school onboarding without rewriting users or memberships. |
| `0012_school_workspaces` | Scoped staff workspaces, consent-based family links and shared draft review. |
| `0013_question_usage_scope` | Preserve legacy content and keep new classroom questions private. |
| `0014_catalog_permissions` | Editable textbook catalog and versioned feature access. |
| `0015_personal_documents` | Private learner copies; published sources remain immutable. |
| `0016_library_workspace` | Versioned learning resources, progress, activities and teacher grading. |
| `0017_library_version` | Bind CAT completion to the reviewed library version. |
| `0018_onboarding_reset` | Progressive profiles and purpose-bound password recovery. |
| `0019_registration_channels` | Optional email and hashed registration challenges. |

## Danh mục cột và ràng buộc

Kiểu `udt_name` cho biết kiểu PostgreSQL, bao gồm UUID/JSONB/array/geometry/vector. Đây là metadata cột và constraints, không phải full dump DDL/index/trigger. Muốn phục hồi chính xác dùng backup và migration; không dựng database bằng cách chép bảng mô tả này.

### `artifact_embeddings`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `artifact_id` | `uuid` | Không |
| `embedding` | `vector` | Không |
| `model_name` | `varchar` | Có |
| `bounding_box_tags` | `jsonb` | Có |
| `created_at` | `timestamptz` | Có |

Ràng buộc:

- `FOREIGN KEY (artifact_id) REFERENCES historical_artifacts(id) ON DELETE CASCADE`
- `UNIQUE (artifact_id)`
- `PRIMARY KEY (id)`

### `assignment_answers`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `assignment_id` | `uuid` | Không |
| `student_id` | `uuid` | Không |
| `answers` | `jsonb` | Không |
| `created_at` | `timestamptz` | Không |

Ràng buộc:

- `FOREIGN KEY (assignment_id) REFERENCES learning_assignments(id) ON DELETE CASCADE`
- `UNIQUE (assignment_id, student_id)`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (student_id) REFERENCES users(id)`

### `assignment_questions`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `assignment_id` | `uuid` | Không |
| `question_id` | `uuid` | Không |
| `order_index` | `int4` | Có |

Ràng buộc:

- `FOREIGN KEY (assignment_id) REFERENCES learning_assignments(id) ON DELETE CASCADE`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE`
- `UNIQUE (assignment_id, question_id)`

### `assignment_quizzes`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `assignment_id` | `uuid` | Không |
| `questions` | `jsonb` | Không |

Ràng buộc:

- `FOREIGN KEY (assignment_id) REFERENCES learning_assignments(id) ON DELETE CASCADE`
- `PRIMARY KEY (assignment_id)`

### `assignment_targets`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `assignment_id` | `uuid` | Không |
| `student_id` | `uuid` | Không |
| `status` | `varchar` | Có |
| `score` | `float8` | Có |
| `submitted_at` | `timestamptz` | Có |

Ràng buộc:

- `FOREIGN KEY (assignment_id) REFERENCES learning_assignments(id) ON DELETE CASCADE`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE`
- `UNIQUE (assignment_id, student_id)`

### `battle_ratings`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `student_id` | `uuid` | Không |
| `points` | `int4` | Không |
| `wins` | `int4` | Không |

Ràng buộc:

- `PRIMARY KEY (student_id)`
- `FOREIGN KEY (student_id) REFERENCES users(id)`

### `campaign_events`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `topic_id` | `uuid` | Không |
| `owner_id` | `uuid` | Không |
| `title` | `varchar` | Không |
| `date` | `varchar` | Không |
| `description` | `text` | Không |
| `source_url` | `text` | Không |
| `geometry` | `jsonb` | Không |
| `status` | `varchar` | Không |

Ràng buộc:

- `FOREIGN KEY (owner_id) REFERENCES users(id)`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (topic_id) REFERENCES historical_topics(id)`

### `cat_sessions`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `student_id` | `uuid` | Không |
| `target_topic_id` | `uuid` | Có |
| `session_type` | `varchar` | Có |
| `started_at` | `timestamptz` | Có |
| `completed_at` | `timestamptz` | Có |
| `initial_theta` | `float8` | Có |
| `final_theta` | `float8` | Có |
| `standard_error` | `float8` | Có |
| `total_questions_answered` | `int4` | Có |
| `status` | `varchar` | Có |
| `engine_version` | `varchar` | Có |
| `start_request_id` | `uuid` | Có |
| `irt_model` | `varchar` | Có |
| `min_questions` | `int4` | Có |
| `max_questions` | `int4` | Có |
| `precision_threshold` | `float8` | Có |
| `prior_mean` | `float8` | Có |
| `prior_std` | `float8` | Có |
| `stop_reason` | `varchar` | Có |
| `pending_question_id` | `uuid` | Có |
| `pending_snapshot` | `json` | Có |
| `grade` | `int4` | Có |
| `textbook` | `varchar` | Có |
| `document_id` | `uuid` | Có |
| `library_version` | `varchar` | Có |

Ràng buộc:

- `FOREIGN KEY (document_id) REFERENCES teaching_documents(id)`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE`
- `CHECK (((engine_version IS NULL) OR ((irt_model IS NOT NULL) AND (min_questions IS NOT NULL) AND (max_questions IS NOT NULL) AND (precision_threshold IS NOT NULL) AND (prior_mean IS NOT NULL) AND (prior_std IS NOT NULL) AND ((irt_model)::text = ANY ((ARRAY['2PL'::character varying, '3PL'::character varying])::text[])) AND (min_questions >= 1) AND (max_questions >= min_questions) AND (max_questions <= 100) AND (precision_threshold > (0)::double precision) AND (precision_threshold <= (3)::double precision) AND (prior_std > (0)::double precision) AND (prior_std <= (3)::double precision) AND ((stop_reason IS NULL) OR ((stop_reason)::text = ANY ((ARRAY['PRECISION_REACHED'::character varying, 'MAX_QUESTIONS'::character varying, 'BANK_EXHAUSTED'::character varying, 'USER_FINISHED'::character varying])::text[])))))) NOT VALID`
- `FOREIGN KEY (pending_question_id) REFERENCES questions(id) ON DELETE RESTRICT`
- `FOREIGN KEY (target_topic_id) REFERENCES historical_topics(id) ON DELETE RESTRICT`

### `chat_messages`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `int8` | Không |
| `session_id` | `uuid` | Không |
| `sender_type` | `varchar` | Không |
| `content_text` | `text` | Không |
| `audio_url` | `varchar` | Có |
| `tokens_used` | `int4` | Có |
| `created_at` | `timestamptz` | Có |

Ràng buộc:

- `PRIMARY KEY (id)`
- `FOREIGN KEY (session_id) REFERENCES chat_sessions(id) ON DELETE CASCADE`

### `chat_sessions`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `user_id` | `uuid` | Không |
| `persona_id` | `uuid` | Có |
| `title` | `varchar` | Có |
| `created_at` | `timestamptz` | Có |

Ràng buộc:

- `FOREIGN KEY (persona_id) REFERENCES historical_personas(id) ON DELETE SET NULL`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE`

### `class_join_requests`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `student_id` | `uuid` | Không |
| `classroom_id` | `uuid` | Không |
| `status` | `varchar` | Không |
| `review_note` | `text` | Có |
| `reviewed_by` | `uuid` | Có |
| `reviewed_at` | `timestamptz` | Có |
| `created_at` | `timestamptz` | Không |

Ràng buộc:

- `CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'APPROVED'::character varying, 'REJECTED'::character varying])::text[])))`
- `FOREIGN KEY (classroom_id) REFERENCES classrooms(id)`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (reviewed_by) REFERENCES users(id)`
- `FOREIGN KEY (student_id) REFERENCES users(id)`
- `UNIQUE (student_id, classroom_id)`

### `classroom_students`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `classroom_id` | `uuid` | Không |
| `student_id` | `uuid` | Không |
| `joined_at` | `timestamptz` | Có |
| `is_active` | `bool` | Có |

Ràng buộc:

- `FOREIGN KEY (classroom_id) REFERENCES classrooms(id) ON DELETE CASCADE`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE`
- `UNIQUE (classroom_id, student_id)`
- `UNIQUE (classroom_id, student_id)`

### `classrooms`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `code` | `varchar` | Không |
| `class_code` | `varchar` | Có |
| `name` | `varchar` | Không |
| `grade` | `int4` | Không |
| `school_year` | `varchar` | Không |
| `teacher_id` | `uuid` | Không |
| `chatbot_enabled` | `bool` | Có |
| `created_at` | `timestamptz` | Có |
| `textbook` | `varchar` | Có |

Ràng buộc:

- `UNIQUE (class_code)`
- `UNIQUE (code)`
- `CHECK ((grade = ANY (ARRAY[10, 11, 12])))`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE RESTRICT`

### `concept_indices`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `index` | `int4` | Không |
| `concept_id` | `uuid` | Không |
| `mapping_version` | `int4` | Không |

Ràng buộc:

- `CHECK ((index > 0))`
- `UNIQUE (concept_id)`
- `PRIMARY KEY (index)`

### `content_reviews`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `entity_type` | `varchar` | Không |
| `entity_id` | `uuid` | Không |
| `reviewer_id` | `uuid` | Không |
| `decision` | `varchar` | Không |
| `note` | `text` | Không |
| `created_at` | `timestamptz` | Không |

Ràng buộc:

- `PRIMARY KEY (id)`
- `FOREIGN KEY (reviewer_id) REFERENCES users(id)`

### `content_safety_rules`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `rule_name` | `varchar` | Không |
| `category` | `varchar` | Không |
| `canonical_source` | `text` | Không |
| `regex_pattern` | `varchar` | Có |
| `is_active` | `bool` | Có |
| `created_at` | `timestamptz` | Có |

Ràng buộc:

- `PRIMARY KEY (id)`

### `historical_artifacts`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `name` | `varchar` | Không |
| `era` | `varchar` | Có |
| `location` | `varchar` | Có |
| `description` | `text` | Không |
| `audio_narrative_url` | `varchar` | Có |
| `primary_image_url` | `varchar` | Có |
| `linked_topic_id` | `uuid` | Có |
| `artifact_geom` | `geometry` | Có |
| `created_at` | `timestamptz` | Có |

Ràng buộc:

- `FOREIGN KEY (linked_topic_id) REFERENCES historical_topics(id) ON DELETE SET NULL`
- `PRIMARY KEY (id)`

### `historical_periods`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `name` | `varchar` | Không |
| `start_year` | `int4` | Không |
| `end_year` | `int4` | Không |
| `description` | `text` | Có |
| `order_index` | `int4` | Có |
| `created_at` | `timestamptz` | Có |
| `slug` | `varchar` | Không |
| `public_id` | `varchar` | Không |

Ràng buộc:

- `PRIMARY KEY (id)`
- `UNIQUE (public_id)`
- `UNIQUE (slug)`

### `historical_personas`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `name` | `varchar` | Không |
| `title` | `varchar` | Có |
| `avatar_url` | `varchar` | Có |
| `system_prompt` | `text` | Không |
| `voice_accent_code` | `varchar` | Có |
| `is_active` | `bool` | Có |
| `created_at` | `timestamptz` | Có |

Ràng buộc:

- `PRIMARY KEY (id)`

### `historical_topics`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `period_id` | `uuid` | Không |
| `code` | `varchar` | Không |
| `title` | `varchar` | Không |
| `summary` | `text` | Không |
| `content_markdown` | `text` | Có |
| `historical_date` | `varchar` | Có |
| `event_date` | `varchar` | Có |
| `location` | `varchar` | Có |
| `importance_weight` | `float8` | Có |
| `pos_x` | `float8` | Có |
| `pos_y` | `float8` | Có |
| `coordinate_x` | `float8` | Có |
| `coordinate_y` | `float8` | Có |
| `location_geom` | `geometry` | Có |
| `created_by` | `uuid` | Có |
| `created_at` | `timestamptz` | Có |
| `public_id` | `varchar` | Không |

Ràng buộc:

- `FOREIGN KEY (period_id) REFERENCES historical_periods(id) ON DELETE RESTRICT`
- `UNIQUE (code)`
- `FOREIGN KEY (created_by) REFERENCES users(id)`
- `PRIMARY KEY (id)`
- `UNIQUE (public_id)`

### `interaction_encoding_states`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `student_id` | `uuid` | Không |
| `requested_through` | `int8` | Không |
| `encoded_through` | `int8` | Không |
| `encoding_version` | `int4` | Không |
| `sequence_length` | `int4` | Không |
| `status` | `varchar` | Không |
| `artifact_path` | `varchar` | Có |
| `last_task_id` | `varchar` | Có |
| `failures` | `int4` | Không |
| `last_error` | `varchar` | Có |
| `next_attempt_at` | `timestamptz` | Có |
| `updated_at` | `timestamptz` | Không |

Ràng buộc:

- `PRIMARY KEY (student_id)`
- `FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE`

### `learning_assignments`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `teacher_id` | `uuid` | Không |
| `classroom_id` | `uuid` | Không |
| `title` | `varchar` | Không |
| `description` | `text` | Có |
| `target_type` | `varchar` | Có |
| `due_date` | `timestamptz` | Có |
| `status` | `varchar` | Có |
| `created_at` | `timestamptz` | Có |

Ràng buộc:

- `FOREIGN KEY (classroom_id) REFERENCES classrooms(id) ON DELETE CASCADE`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (teacher_id) REFERENCES users(id) ON DELETE RESTRICT`

### `library_attempts`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `student_id` | `uuid` | Có |
| `document_id` | `uuid` | Có |
| `version` | `varchar` | Không |
| `activity_id` | `varchar` | Không |
| `classroom_id` | `uuid` | Có |
| `body` | `jsonb` | Không |
| `result` | `jsonb` | Có |
| `status` | `varchar` | Không |
| `revision` | `int4` | Không |
| `updated_at` | `timestamptz` | Không |

Ràng buộc:

- `FOREIGN KEY (classroom_id) REFERENCES classrooms(id)`
- `FOREIGN KEY (document_id) REFERENCES teaching_documents(id)`
- `PRIMARY KEY (id)`
- `UNIQUE (student_id, document_id, version, activity_id)`
- `FOREIGN KEY (student_id) REFERENCES users(id)`

### `library_grade_audit`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `int8` | Không |
| `attempt_id` | `uuid` | Có |
| `teacher_id` | `uuid` | Có |
| `result` | `jsonb` | Không |
| `created_at` | `timestamptz` | Không |

Ràng buộc:

- `FOREIGN KEY (attempt_id) REFERENCES library_attempts(id)`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (teacher_id) REFERENCES users(id)`

### `library_manifests`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `document_id` | `uuid` | Không |
| `source_sha` | `varchar` | Không |
| `pages` | `jsonb` | Không |

Ràng buộc:

- `FOREIGN KEY (document_id) REFERENCES teaching_documents(id)`
- `PRIMARY KEY (document_id, source_sha)`

### `library_marks`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `student_id` | `uuid` | Có |
| `document_id` | `uuid` | Có |
| `source_sha` | `varchar` | Có |
| `page` | `int4` | Không |
| `quote` | `text` | Không |
| `note_id` | `uuid` | Có |
| `created_at` | `timestamptz` | Không |

Ràng buộc:

- `FOREIGN KEY (document_id) REFERENCES teaching_documents(id)`
- `FOREIGN KEY (note_id) REFERENCES student_notebook_notes(id) ON DELETE CASCADE`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (student_id) REFERENCES users(id)`

### `library_metadata`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `document_id` | `uuid` | Không |
| `version` | `int4` | Không |
| `metadata` | `jsonb` | Không |
| `activities` | `jsonb` | Không |

Ràng buộc:

- `FOREIGN KEY (document_id) REFERENCES teaching_documents(id)`
- `PRIMARY KEY (document_id)`

### `library_progress`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `student_id` | `uuid` | Không |
| `document_id` | `uuid` | Không |
| `version` | `varchar` | Không |
| `read_pages` | `jsonb` | Không |
| `page_started` | `jsonb` | Không |
| `last_page` | `int4` | Không |
| `updated_at` | `timestamptz` | Không |

Ràng buộc:

- `FOREIGN KEY (document_id) REFERENCES teaching_documents(id)`
- `PRIMARY KEY (student_id, document_id, version)`
- `FOREIGN KEY (student_id) REFERENCES users(id)`

### `parent_link_attempts`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `user_id` | `uuid` | Không |
| `failures` | `int4` | Không |
| `window_at` | `timestamptz` | Không |

Ràng buộc:

- `PRIMARY KEY (user_id)`
- `FOREIGN KEY (user_id) REFERENCES users(id)`

### `parent_student_links`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `parent_id` | `uuid` | Không |
| `student_id` | `uuid` | Không |
| `classroom_id` | `uuid` | Không |
| `relationship` | `varchar` | Không |
| `status` | `varchar` | Không |
| `review_note` | `text` | Có |
| `reviewed_by` | `uuid` | Có |
| `created_at` | `timestamptz` | Không |

Ràng buộc:

- `CHECK (((parent_id <> student_id) AND ((status)::text = ANY ((ARRAY['PENDING'::character varying, 'APPROVED'::character varying, 'REJECTED'::character varying, 'REVOKED'::character varying])::text[]))))`
- `FOREIGN KEY (classroom_id) REFERENCES classrooms(id)`
- `FOREIGN KEY (parent_id) REFERENCES users(id)`
- `UNIQUE (parent_id, student_id)`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (reviewed_by) REFERENCES users(id)`
- `FOREIGN KEY (student_id) REFERENCES users(id)`

### `password_reset_challenges`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `user_id` | `uuid` | Không |
| `digest` | `varchar` | Không |
| `expires_at` | `timestamptz` | Không |
| `issued_at` | `timestamptz` | Không |
| `attempts` | `int4` | Không |
| `used` | `bool` | Không |

Ràng buộc:

- `PRIMARY KEY (user_id)`
- `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE`

### `personal_documents`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `student_id` | `uuid` | Không |
| `document_id` | `uuid` | Không |
| `source_sha256` | `varchar` | Không |
| `content` | `text` | Không |
| `revision` | `int4` | Không |
| `updated_at` | `timestamptz` | Không |

Ràng buộc:

- `FOREIGN KEY (document_id) REFERENCES teaching_documents(id) ON DELETE CASCADE`
- `PRIMARY KEY (student_id, document_id)`
- `FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE`

### `prompt_injection_logs`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `int8` | Không |
| `user_id` | `uuid` | Có |
| `suspicious_prompt` | `text` | Không |
| `flagged_pattern` | `varchar` | Không |
| `detected_at` | `timestamptz` | Có |

Ràng buộc:

- `PRIMARY KEY (id)`
- `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL`

### `question_options`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `question_id` | `uuid` | Không |
| `option_key` | `varchar` | Không |
| `content` | `text` | Không |
| `is_correct` | `bool` | Không |
| `order_index` | `int4` | Có |

Ràng buộc:

- `PRIMARY KEY (id)`
- `FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE`
- `UNIQUE (question_id, option_key)`

### `question_peer_reviews`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `draft_id` | `uuid` | Không |
| `classroom_id` | `uuid` | Không |
| `owner_id` | `uuid` | Không |
| `snapshot` | `jsonb` | Không |
| `fingerprint` | `varchar` | Không |
| `status` | `varchar` | Không |
| `review_note` | `text` | Có |
| `reviewer_id` | `uuid` | Có |
| `reviewed_at` | `timestamptz` | Có |
| `created_at` | `timestamptz` | Không |

Ràng buộc:

- `CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'APPROVED'::character varying, 'NEEDS_REVISION'::character varying, 'REJECTED'::character varying])::text[])))`
- `FOREIGN KEY (classroom_id) REFERENCES classrooms(id)`
- `UNIQUE (draft_id, classroom_id, fingerprint)`
- `FOREIGN KEY (draft_id) REFERENCES quiz_drafts(id)`
- `FOREIGN KEY (owner_id) REFERENCES users(id)`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (reviewer_id) REFERENCES users(id)`

### `question_provenance`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `question_id` | `uuid` | Không |
| `document_id` | `uuid` | Có |
| `owner_id` | `uuid` | Không |
| `grade` | `int4` | Không |
| `textbook` | `varchar` | Không |
| `cognitive_level` | `varchar` | Không |
| `source_quote` | `text` | Không |
| `chunk_id` | `varchar` | Có |
| `shared_review_id` | `uuid` | Có |

Ràng buộc:

- `CHECK (((grade >= 6) AND (grade <= 12)))`
- `FOREIGN KEY (document_id) REFERENCES teaching_documents(id)`
- `FOREIGN KEY (owner_id) REFERENCES users(id)`
- `PRIMARY KEY (question_id)`
- `FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE`
- `FOREIGN KEY (shared_review_id) REFERENCES question_peer_reviews(id)`

### `questions`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `topic_id` | `uuid` | Không |
| `content` | `text` | Không |
| `difficulty_level` | `varchar` | Không |
| `irt_b` | `float8` | Có |
| `irt_a` | `float8` | Có |
| `irt_c` | `float8` | Có |
| `explanation` | `text` | Có |
| `source_reference` | `varchar` | Có |
| `is_active` | `bool` | Có |
| `created_at` | `timestamptz` | Có |
| `irt_parameter_status` | `varchar` | Không |
| `irt_calibration_note` | `text` | Có |
| `review_status` | `varchar` | Không |
| `created_by` | `uuid` | Có |
| `usage_scope` | `varchar` | Không |

Ràng buộc:

- `CHECK (((usage_scope)::text = ANY ((ARRAY['LEGACY'::character varying, 'CLASS_PRIVATE'::character varying, 'DEPARTMENT'::character varying])::text[])))`
- `FOREIGN KEY (created_by) REFERENCES users(id)`
- `FOREIGN KEY (topic_id) REFERENCES historical_topics(id) ON DELETE RESTRICT`
- `PRIMARY KEY (id)`

### `quiz_battles`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `code` | `varchar` | Không |
| `owner_id` | `uuid` | Không |
| `opponent_id` | `uuid` | Có |
| `mode` | `varchar` | Không |
| `status` | `varchar` | Không |
| `configuration` | `jsonb` | Không |
| `questions` | `jsonb` | Không |
| `answers` | `jsonb` | Không |
| `started_at` | `timestamptz` | Có |
| `created_at` | `timestamptz` | Không |

Ràng buộc:

- `UNIQUE (code)`
- `FOREIGN KEY (opponent_id) REFERENCES users(id)`
- `FOREIGN KEY (owner_id) REFERENCES users(id)`
- `PRIMARY KEY (id)`

### `quiz_drafts`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `owner_id` | `uuid` | Không |
| `document_ids` | `jsonb` | Không |
| `questions` | `jsonb` | Không |
| `configuration` | `jsonb` | Không |
| `model_version` | `varchar` | Có |
| `saved_question_ids` | `jsonb` | Không |
| `created_at` | `timestamptz` | Không |

Ràng buộc:

- `FOREIGN KEY (owner_id) REFERENCES users(id)`
- `PRIMARY KEY (id)`

### `reading_highlights`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `student_id` | `uuid` | Không |
| `document_id` | `uuid` | Không |
| `note_id` | `uuid` | Không |
| `start_offset` | `int4` | Không |
| `end_offset` | `int4` | Không |
| `quote` | `text` | Không |
| `color` | `varchar` | Không |
| `created_at` | `timestamptz` | Không |

Ràng buộc:

- `CHECK (((start_offset >= 0) AND (end_offset > start_offset)))`
- `FOREIGN KEY (document_id) REFERENCES teaching_documents(id)`
- `FOREIGN KEY (note_id) REFERENCES student_notebook_notes(id) ON DELETE CASCADE`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (student_id) REFERENCES users(id)`

### `registration_challenges`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `user_id` | `uuid` | Không |
| `digest` | `varchar` | Không |
| `expires_at` | `timestamptz` | Không |
| `issued_at` | `timestamptz` | Không |
| `attempts` | `int4` | Không |
| `used` | `bool` | Không |

Ràng buộc:

- `PRIMARY KEY (user_id)`
- `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE`

### `remedial_packages`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `student_id` | `uuid` | Không |
| `topic_id` | `uuid` | Không |
| `trigger_reason` | `text` | Có |
| `summary_notes` | `text` | Có |
| `mini_quiz_question_ids` | `jsonb` | Có |
| `status` | `varchar` | Có |
| `created_at` | `timestamptz` | Có |
| `completed_at` | `timestamptz` | Có |

Ràng buộc:

- `FOREIGN KEY (topic_id) REFERENCES historical_topics(id) ON DELETE RESTRICT`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE`

### `role_feature_audit`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `int8` | Không |
| `actor_id` | `uuid` | Có |
| `before_rules` | `jsonb` | Không |
| `after_rules` | `jsonb` | Không |
| `created_at` | `timestamptz` | Không |

Ràng buộc:

- `FOREIGN KEY (actor_id) REFERENCES users(id)`
- `PRIMARY KEY (id)`

### `role_feature_policy`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `int4` | Không |
| `version` | `int4` | Không |
| `rules` | `jsonb` | Không |

Ràng buộc:

- `CHECK ((id = 1))`
- `PRIMARY KEY (id)`

### `school_notices`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `classroom_id` | `uuid` | Không |
| `author_id` | `uuid` | Không |
| `student_id` | `uuid` | Có |
| `title` | `varchar` | Không |
| `body` | `text` | Không |
| `created_at` | `timestamptz` | Không |

Ràng buộc:

- `FOREIGN KEY (author_id) REFERENCES users(id)`
- `FOREIGN KEY (classroom_id) REFERENCES classrooms(id)`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (student_id) REFERENCES users(id)`

### `staff_assignments`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `user_id` | `uuid` | Không |
| `classroom_id` | `uuid` | Không |
| `role_scope` | `varchar` | Không |
| `subject_code` | `varchar` | Không |
| `academic_year` | `varchar` | Không |
| `is_active` | `bool` | Không |
| `created_at` | `timestamptz` | Không |

Ràng buộc:

- `CHECK ((((role_scope)::text = ANY ((ARRAY['SUBJECT_TEACHER'::character varying, 'HOMEROOM_TEACHER'::character varying, 'HEAD_OF_DEPARTMENT'::character varying])::text[])) AND ((subject_code)::text = 'HISTORY'::text)))`
- `FOREIGN KEY (classroom_id) REFERENCES classrooms(id)`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (user_id) REFERENCES users(id)`

### `student_link_pins`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `student_id` | `uuid` | Không |
| `code` | `varchar` | Không |
| `pin_hash` | `varchar` | Không |
| `expires_at` | `timestamptz` | Không |
| `used_at` | `timestamptz` | Có |

Ràng buộc:

- `UNIQUE (code)`
- `PRIMARY KEY (student_id)`
- `FOREIGN KEY (student_id) REFERENCES users(id)`

### `student_notebook_notes`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `student_id` | `uuid` | Không |
| `topic_id` | `uuid` | Có |
| `title` | `varchar` | Không |
| `note_content` | `text` | Không |
| `created_at` | `timestamptz` | Có |

Ràng buộc:

- `PRIMARY KEY (id)`
- `FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE`
- `FOREIGN KEY (topic_id) REFERENCES historical_topics(id) ON DELETE SET NULL`

### `student_topic_mastery`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `student_id` | `uuid` | Không |
| `topic_id` | `uuid` | Không |
| `mastery_score` | `float8` | Không |
| `color_status` | `varchar` | Có |
| `last_assessment_at` | `timestamptz` | Có |
| `consecutive_correct_streak` | `int4` | Có |

Ràng buộc:

- `FOREIGN KEY (topic_id) REFERENCES historical_topics(id) ON DELETE RESTRICT`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE`
- `UNIQUE (student_id, topic_id)`

### `study_flashcards`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `student_id` | `uuid` | Không |
| `note_id` | `uuid` | Không |
| `front` | `text` | Không |
| `back` | `text` | Không |
| `step` | `int4` | Không |
| `due_at` | `timestamptz` | Không |

Ràng buộc:

- `FOREIGN KEY (note_id) REFERENCES student_notebook_notes(id) ON DELETE CASCADE`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (student_id) REFERENCES users(id)`
- `UNIQUE (student_id, note_id)`

### `system_audit_logs`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `int8` | Không |
| `user_id` | `uuid` | Có |
| `action` | `varchar` | Không |
| `endpoint` | `varchar` | Không |
| `ip_address` | `varchar` | Có |
| `response_time_ms` | `int4` | Không |
| `status_code` | `int4` | Không |
| `created_at` | `timestamptz` | Có |

Ràng buộc:

- `PRIMARY KEY (id)`
- `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE SET NULL`

### `teacher_role_requests`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `user_id` | `uuid` | Không |
| `school_name` | `varchar` | Không |
| `introduction` | `text` | Không |
| `status` | `varchar` | Không |
| `review_note` | `text` | Có |
| `reviewed_by` | `uuid` | Có |
| `reviewed_at` | `timestamptz` | Có |
| `created_at` | `timestamptz` | Không |

Ràng buộc:

- `CHECK (((status)::text = ANY ((ARRAY['PENDING'::character varying, 'APPROVED'::character varying, 'REJECTED'::character varying])::text[])))`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (reviewed_by) REFERENCES users(id)`
- `FOREIGN KEY (user_id) REFERENCES users(id)`
- `UNIQUE (user_id)`

### `teaching_documents`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `owner_id` | `uuid` | Không |
| `topic_id` | `uuid` | Không |
| `title` | `varchar` | Không |
| `grade` | `int4` | Không |
| `textbook` | `varchar` | Không |
| `filename` | `varchar` | Không |
| `sha256` | `varchar` | Không |
| `file_bytes` | `bytea` | Không |
| `text` | `text` | Không |
| `chunks` | `jsonb` | Không |
| `status` | `varchar` | Không |
| `review_note` | `text` | Có |
| `created_at` | `timestamptz` | Không |
| `source_url` | `text` | Có |
| `usage_rights` | `varchar` | Có |

Ràng buộc:

- `CHECK (((grade >= 6) AND (grade <= 12)))`
- `FOREIGN KEY (owner_id) REFERENCES users(id)`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (topic_id) REFERENCES historical_topics(id)`

### `textbook_catalog`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `value` | `varchar` | Không |
| `label` | `varchar` | Không |

Ràng buộc:

- `PRIMARY KEY (value)`

### `topic_multimedia`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `topic_id` | `uuid` | Không |
| `media_type` | `varchar` | Không |
| `media_url` | `varchar` | Không |
| `caption` | `varchar` | Có |
| `order_index` | `int4` | Có |

Ràng buộc:

- `FOREIGN KEY (topic_id) REFERENCES historical_topics(id) ON DELETE RESTRICT`
- `PRIMARY KEY (id)`

### `topic_relations`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `source_topic_id` | `uuid` | Không |
| `target_topic_id` | `uuid` | Không |
| `relation_type` | `varchar` | Có |
| `weight` | `float8` | Có |
| `min_mastery_required` | `float8` | Có |
| `description` | `text` | Có |
| `created_at` | `timestamptz` | Có |
| `public_id` | `varchar` | Không |

Ràng buộc:

- `CHECK ((source_topic_id <> target_topic_id))`
- `CHECK (((min_mastery_required >= (0)::double precision) AND (min_mastery_required <= (1)::double precision)))`
- `CHECK (((relation_type)::text = ANY ((ARRAY['PREREQUISITE'::character varying, 'CAUSAL'::character varying, 'CHRONOLOGICAL'::character varying])::text[])))`
- `FOREIGN KEY (source_topic_id) REFERENCES historical_topics(id) ON DELETE RESTRICT`
- `FOREIGN KEY (target_topic_id) REFERENCES historical_topics(id) ON DELETE RESTRICT`
- `PRIMARY KEY (id)`
- `UNIQUE (source_topic_id, target_topic_id)`
- `UNIQUE (public_id)`

### `user_interactions`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `int8` | Không |
| `session_id` | `uuid` | Không |
| `student_id` | `uuid` | Không |
| `question_id` | `uuid` | Không |
| `selected_option_id` | `uuid` | Có |
| `is_correct` | `bool` | Không |
| `response_time_seconds` | `int4` | Không |
| `current_theta_estimate` | `float8` | Có |
| `step_number` | `int4` | Không |
| `created_at` | `timestamptz` | Có |
| `engine_version` | `varchar` | Có |
| `submission_id` | `uuid` | Có |
| `posterior_sd` | `float8` | Có |
| `question_snapshot` | `json` | Có |
| `response_snapshot` | `json` | Có |
| `concept_id` | `uuid` | Có |

Ràng buộc:

- `CHECK (((engine_version IS NULL) OR ((posterior_sd IS NOT NULL) AND (current_theta_estimate IS NOT NULL) AND (posterior_sd > (0)::double precision) AND (posterior_sd < 'Infinity'::double precision) AND (current_theta_estimate > '-Infinity'::double precision) AND (current_theta_estimate < 'Infinity'::double precision)))) NOT VALID`
- `PRIMARY KEY (id)`
- `FOREIGN KEY (question_id) REFERENCES questions(id) ON DELETE CASCADE`
- `FOREIGN KEY (selected_option_id) REFERENCES question_options(id)`
- `FOREIGN KEY (session_id) REFERENCES cat_sessions(id) ON DELETE CASCADE`
- `FOREIGN KEY (student_id) REFERENCES users(id) ON DELETE CASCADE`

### `user_profiles`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `user_id` | `uuid` | Không |
| `data` | `jsonb` | Không |
| `updated_at` | `timestamptz` | Không |

Ràng buộc:

- `PRIMARY KEY (user_id)`
- `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE`

### `user_refresh_tokens`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `user_id` | `uuid` | Không |
| `token_hash` | `varchar` | Không |
| `device_info` | `varchar` | Có |
| `expires_at` | `timestamptz` | Không |
| `is_revoked` | `bool` | Có |
| `created_at` | `timestamptz` | Có |

Ràng buộc:

- `PRIMARY KEY (id)`
- `UNIQUE (token_hash)`
- `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE`

### `user_verification_codes`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `user_id` | `uuid` | Không |
| `code` | `varchar` | Không |
| `type` | `varchar` | Có |
| `expires_at` | `timestamptz` | Không |
| `is_used` | `bool` | Có |
| `created_at` | `timestamptz` | Có |

Ràng buộc:

- `PRIMARY KEY (id)`
- `CHECK (((type)::text = ANY ((ARRAY['REGISTER_OTP'::character varying, 'RESET_PASSWORD'::character varying])::text[])))`
- `FOREIGN KEY (user_id) REFERENCES users(id) ON DELETE CASCADE`

### `users`

| Cột | Kiểu PostgreSQL | Cho phép null |
| --- | --- | --- |
| `id` | `uuid` | Không |
| `username` | `varchar` | Không |
| `email` | `varchar` | Có |
| `password_hash` | `varchar` | Không |
| `full_name` | `varchar` | Không |
| `role` | `varchar` | Không |
| `avatar_url` | `varchar` | Có |
| `is_active` | `bool` | Có |
| `is_verified` | `bool` | Có |
| `permissions` | `jsonb` | Có |
| `status` | `varchar` | Có |
| `created_at` | `timestamptz` | Có |
| `updated_at` | `timestamptz` | Có |
| `token_version` | `int4` | Không |
| `phone_number` | `varchar` | Có |
| `profile_completed` | `bool` | Không |

Ràng buộc:

- `CHECK (((role)::text = ANY ((ARRAY['STUDENT'::character varying, 'TEACHER'::character varying, 'ADMIN'::character varying, 'PARENT'::character varying])::text[])))`
- `UNIQUE (email)`
- `UNIQUE (phone_number)`
- `PRIMARY KEY (id)`
- `CHECK (((status)::text = ANY ((ARRAY['ACTIVE'::character varying, 'LOCKED'::character varying, 'INACTIVE'::character varying])::text[])))`
- `UNIQUE (username)`

## Vận hành và tương thích

Kiểm tra bằng `docker compose exec -T core-service alembic current` và `alembic heads`. Trước nâng cấp tạo custom backup, thử restore vào DB riêng; không xóa volume, không downgrade phá lịch sử. Kiểm tra view/extension khi chuyển Supabase; không nhập schema hệ thống của nhà cung cấp. Cloud vẫn là kế hoạch chưa nghiệm thu. [Lệnh vận hành](HUONG_DAN_CHAY_DU_AN.md).
