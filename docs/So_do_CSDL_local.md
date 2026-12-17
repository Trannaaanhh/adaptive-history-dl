# Sơ đồ cơ sở dữ liệu hệ thống học Lịch sử

PostgreSQL local · schema public · 08/12/2026 · Alembic `0047_consolidate_account_storage`.

69 bảng, gồm 67 bảng ứng dụng, một bảng Alembic và một bảng PostGIS. Có 111 khóa ngoại khai báo. Số dòng lấy bằng COUNT(*) tại thời điểm rà soát.

Mỗi sơ đồ nhóm theo bảng con. Mũi tên đi từ bảng con đến bảng được tham chiếu, nhãn là cột khóa ngoại. Bảng cha có thể xuất hiện ở nhiều sơ đồ. Các liên kết lưu qua JSON hoặc do mã ứng dụng xử lý cần đọc thêm ở tầng nghiệp vụ.

## Tài khoản, lớp và phân quyền

| Bảng | Số dòng local |
|---|---:|
| `users` | 31 |
| `user_refresh_tokens` | 193 |
| `user_verification_codes` | 4 |
| `account_challenges` | 0 |
| `classrooms` | 2 |
| `classroom_students` | 21 |
| `class_join_requests` | 0 |
| `staff_assignments` | 4 |
| `teacher_role_requests` | 2 |
| `role_feature_policy` | 1 |
| `workspace_feature_grants` | 0 |
| `permission_history` | 3 |
| `system_audit_logs` | 8 |

```mermaid
flowchart LR
    users["users"]
    user_refresh_tokens["user_refresh_tokens"]
    user_verification_codes["user_verification_codes"]
    account_challenges["account_challenges"]
    classrooms["classrooms"]
    classroom_students["classroom_students"]
    class_join_requests["class_join_requests"]
    staff_assignments["staff_assignments"]
    teacher_role_requests["teacher_role_requests"]
    role_feature_policy["role_feature_policy"]
    workspace_feature_grants["workspace_feature_grants"]
    permission_history["permission_history"]
    system_audit_logs["system_audit_logs"]
    classrooms -->|teacher_id| users
    classroom_students -->|student_id| users
    classroom_students -->|classroom_id| classrooms
    user_refresh_tokens -->|user_id| users
    user_verification_codes -->|user_id| users
    system_audit_logs -->|user_id| users
    teacher_role_requests -->|reviewed_by| users
    teacher_role_requests -->|user_id| users
    class_join_requests -->|reviewed_by| users
    class_join_requests -->|student_id| users
    class_join_requests -->|classroom_id| classrooms
    staff_assignments -->|user_id| users
    staff_assignments -->|classroom_id| classrooms
    account_challenges -->|user_id| users
    workspace_feature_grants -->|updated_by| users
    workspace_feature_grants -->|user_id| users
    permission_history -->|actor_id| users
    permission_history -->|user_id| users
```

## Gia đình và thông báo

| Bảng | Số dòng local |
|---|---:|
| `family_email_deliveries` | 0 |
| `notification_deliveries` | 236 |
| `notifications` | 248 |
| `parent_link_attempts` | 1 |
| `parent_student_links` | 1 |
| `student_link_pins` | 1 |
| `school_notices` | 0 |

```mermaid
flowchart LR
    family_email_deliveries["family_email_deliveries"]
    notification_deliveries["notification_deliveries"]
    notifications["notifications"]
    parent_link_attempts["parent_link_attempts"]
    parent_student_links["parent_student_links"]
    student_link_pins["student_link_pins"]
    school_notices["school_notices"]
    student_link_pins -->|student_id| users
    parent_link_attempts -->|user_id| users
    parent_student_links -->|parent_id| users
    parent_student_links -->|reviewed_by| users
    parent_student_links -->|student_id| users
    parent_student_links -->|classroom_id| classrooms
    school_notices -->|author_id| users
    school_notices -->|student_id| users
    school_notices -->|classroom_id| classrooms
    notifications -->|recipient_id| users
    notification_deliveries -->|recipient_id| users
    family_email_deliveries -->|recipient_id| users
```

## Chương trình và tư liệu

| Bảng | Số dòng local |
|---|---:|
| `historical_periods` | 3 |
| `historical_topics` | 16 |
| `topic_relations` | 13 |
| `textbook_catalog` | 4 |
| `topics` | 0 |
| `chapters` | 0 |
| `lessons` | 0 |
| `historical_personas` | 4 |
| `historical_artifacts` | 4 |
| `visual_assets` | 1 |
| `visual_asset_embeddings` | 0 |
| `visual_asset_curriculum_links` | 0 |

```mermaid
flowchart LR
    historical_periods["historical_periods"]
    historical_topics["historical_topics"]
    topic_relations["topic_relations"]
    textbook_catalog["textbook_catalog"]
    topics["topics"]
    chapters["chapters"]
    lessons["lessons"]
    historical_personas["historical_personas"]
    historical_artifacts["historical_artifacts"]
    visual_assets["visual_assets"]
    visual_asset_embeddings["visual_asset_embeddings"]
    visual_asset_curriculum_links["visual_asset_curriculum_links"]
    historical_topics -->|created_by| users
    historical_topics -->|period_id| historical_periods
    topic_relations -->|source_topic_id| historical_topics
    topic_relations -->|target_topic_id| historical_topics
    historical_artifacts -->|linked_topic_id| historical_topics
    visual_assets -->|owner_id| users
    visual_asset_curriculum_links -->|topic_id| historical_topics
    visual_asset_curriculum_links -->|asset_id| visual_assets
    visual_asset_embeddings -->|asset_id| visual_assets
    chapters -->|topic_id| topics
    lessons -->|created_by| users
    lessons -->|chapter_id| chapters
```

## Học liệu, đề và bài giao

| Bảng | Số dòng local |
|---|---:|
| `teaching_documents` | 6 |
| `quiz_drafts` | 8 |
| `questions` | 57 |
| `question_options` | 228 |
| `question_provenance` | 37 |
| `question_peer_reviews` | 2 |
| `content_reviews` | 13 |
| `learning_assignments` | 5 |
| `assignment_quizzes` | 5 |
| `assignment_targets` | 81 |
| `assignment_answers` | 62 |
| `remedial_packages` | 0 |

```mermaid
flowchart LR
    teaching_documents["teaching_documents"]
    quiz_drafts["quiz_drafts"]
    questions["questions"]
    question_options["question_options"]
    question_provenance["question_provenance"]
    question_peer_reviews["question_peer_reviews"]
    content_reviews["content_reviews"]
    learning_assignments["learning_assignments"]
    assignment_quizzes["assignment_quizzes"]
    assignment_targets["assignment_targets"]
    assignment_answers["assignment_answers"]
    remedial_packages["remedial_packages"]
    questions -->|created_by| users
    questions -->|topic_id| historical_topics
    question_options -->|question_id| questions
    learning_assignments -->|teacher_id| users
    learning_assignments -->|classroom_id| classrooms
    assignment_targets -->|student_id| users
    assignment_targets -->|assignment_id| learning_assignments
    remedial_packages -->|student_id| users
    remedial_packages -->|topic_id| historical_topics
    teaching_documents -->|owner_id| users
    teaching_documents -->|topic_id| historical_topics
    quiz_drafts -->|owner_id| users
    question_provenance -->|owner_id| users
    question_provenance -->|question_id| questions
    question_provenance -->|document_id| teaching_documents
    question_provenance -->|shared_review_id| question_peer_reviews
    assignment_quizzes -->|assignment_id| learning_assignments
    assignment_answers -->|student_id| users
    assignment_answers -->|assignment_id| learning_assignments
    content_reviews -->|reviewer_id| users
    question_peer_reviews -->|owner_id| users
    question_peer_reviews -->|reviewer_id| users
    question_peer_reviews -->|classroom_id| classrooms
    question_peer_reviews -->|draft_id| quiz_drafts
```

## Tự học, sổ tay và thẻ nhớ

| Bảng | Số dòng local |
|---|---:|
| `library_metadata` | 2 |
| `library_manifests` | 3 |
| `library_attempts` | 0 |
| `library_marks` | 0 |
| `library_progress` | 8 |
| `library_quiz_attempts` | 4 |
| `personal_documents` | 0 |
| `reading_highlights` | 0 |
| `student_notebook_groups` | 0 |
| `student_notebook_notes` | 4 |
| `study_flashcard_decks` | 0 |
| `study_flashcards` | 2 |

```mermaid
flowchart LR
    library_metadata["library_metadata"]
    library_manifests["library_manifests"]
    library_attempts["library_attempts"]
    library_marks["library_marks"]
    library_progress["library_progress"]
    library_quiz_attempts["library_quiz_attempts"]
    personal_documents["personal_documents"]
    reading_highlights["reading_highlights"]
    student_notebook_groups["student_notebook_groups"]
    student_notebook_notes["student_notebook_notes"]
    study_flashcard_decks["study_flashcard_decks"]
    study_flashcards["study_flashcards"]
    student_notebook_notes -->|student_id| users
    student_notebook_notes -->|topic_id| historical_topics
    student_notebook_notes -->|group_id| student_notebook_groups
    reading_highlights -->|student_id| users
    reading_highlights -->|note_id| student_notebook_notes
    reading_highlights -->|document_id| teaching_documents
    study_flashcards -->|student_id| users
    study_flashcards -->|note_id| student_notebook_notes
    study_flashcards -->|deck_id| study_flashcard_decks
    personal_documents -->|student_id| users
    personal_documents -->|document_id| teaching_documents
    library_metadata -->|document_id| teaching_documents
    library_manifests -->|document_id| teaching_documents
    library_progress -->|student_id| users
    library_progress -->|document_id| teaching_documents
    library_attempts -->|student_id| users
    library_attempts -->|classroom_id| classrooms
    library_attempts -->|document_id| teaching_documents
    library_marks -->|student_id| users
    library_marks -->|note_id| student_notebook_notes
    library_marks -->|document_id| teaching_documents
    library_quiz_attempts -->|student_id| users
    library_quiz_attempts -->|document_id| teaching_documents
    study_flashcard_decks -->|student_id| users
    student_notebook_groups -->|student_id| users
```

## Trợ lý và phòng học

| Bảng | Số dòng local |
|---|---:|
| `assistant_sessions` | 14 |
| `assistant_tasks` | 23 |
| `teacher_live_rooms` | 5 |
| `teacher_room_participants` | 3 |
| `teacher_room_answers` | 2 |

```mermaid
flowchart LR
    assistant_sessions["assistant_sessions"]
    assistant_tasks["assistant_tasks"]
    teacher_live_rooms["teacher_live_rooms"]
    teacher_room_participants["teacher_room_participants"]
    teacher_room_answers["teacher_room_answers"]
    assistant_sessions -->|user_id| users
    assistant_tasks -->|user_id| users
    assistant_tasks -->|session_id| assistant_sessions
    teacher_live_rooms -->|owner_id| users
    teacher_live_rooms -->|classroom_id| classrooms
    teacher_room_participants -->|user_id| users
    teacher_room_participants -->|room_id| teacher_live_rooms
    teacher_room_answers -->|participant_id| teacher_room_participants
```

## Theo dõi tri thức và CAT

| Bảng | Số dòng local |
|---|---:|
| `cat_sessions` | 4 |
| `user_interactions` | 0 |
| `student_topic_mastery` | 16 |
| `concept_indices` | 0 |
| `interaction_encoding_states` | 0 |
| `interaction_tensor_batches` | 0 |

```mermaid
flowchart LR
    cat_sessions["cat_sessions"]
    user_interactions["user_interactions"]
    student_topic_mastery["student_topic_mastery"]
    concept_indices["concept_indices"]
    interaction_encoding_states["interaction_encoding_states"]
    interaction_tensor_batches["interaction_tensor_batches"]
    cat_sessions -->|student_id| users
    cat_sessions -->|target_topic_id| historical_topics
    cat_sessions -->|pending_question_id| questions
    cat_sessions -->|document_id| teaching_documents
    user_interactions -->|student_id| users
    user_interactions -->|question_id| questions
    user_interactions -->|selected_option_id| question_options
    user_interactions -->|session_id| cat_sessions
    student_topic_mastery -->|student_id| users
    student_topic_mastery -->|topic_id| historical_topics
    interaction_encoding_states -->|student_id| users
    interaction_tensor_batches -->|student_id| users
```

## Hạ tầng

| Bảng | Số dòng local |
|---|---:|
| `alembic_version` | 1 |
| `spatial_ref_sys` | 8500 |

```mermaid
flowchart LR
    alembic_version["alembic_version"]
    spatial_ref_sys["spatial_ref_sys"]

```

## Phương án giảm bảng

- Ưu tiên hợp nhất API đánh dấu cũ dùng `reading_highlights` với `library_marks` sau khi kiểm tra client cũ và dữ liệu trên môi trường triển khai. Giảm 1 bảng.
- Có thể bỏ chức năng tạo và xuất bản sao DOCX cá nhân trong trình đọc để giảm thêm `personal_documents`. Giữ chức năng đọc PDF và ghi chú sổ tay.
- Bảng `workspace_feature_grants` còn phục vụ phân quyền theo tài khoản. Lịch sử thay đổi chính sách và phạm vi cùng lưu trong `permission_history`, phân biệt bằng trường `kind`.
- `teacher_role_requests` còn được nhánh đăng ký giáo viên ghi dữ liệu. Cần chốt cách cấp quyền, xử lý hồ sơ hiện có rồi mới gỡ.

