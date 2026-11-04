-- ============================================================================
-- ĐỒ ÁN TỐT NGHIỆP PTIT - HỆ THỐNG HỌC TẬP THÍCH ỨNG MÔN LỊCH SỬ VIỆT NAM
-- KỊCH BẢN KHỞI TẠO CƠ SỞ DỮ LIỆU TỰ ĐỘNG (DOCKER ENTRYPOINT INIT)
-- TÍCH HỢP: POSTGRESQL 16 + PGVECTOR (AI) + POSTGIS (BẢN ĐỒ LỊCH SỬ)
-- ============================================================================

-- 1. Kích hoạt các tiện ích mở rộng cốt lõi
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";
CREATE EXTENSION IF NOT EXISTS "vector";
CREATE EXTENSION IF NOT EXISTS "postgis";

-- ============================================================================
-- PHÂN VÙNG 1: NGƯỜI DÙNG, LỚP HỌC & PHÂN QUYỀN (AUTH & RBAC)
-- ============================================================================

-- Bảng 1 (Chính): users
CREATE TABLE IF NOT EXISTS users (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    username VARCHAR(50) UNIQUE NOT NULL,
    email VARCHAR(100) UNIQUE NOT NULL,
    password_hash VARCHAR(255) NOT NULL,
    full_name VARCHAR(100) NOT NULL,
    role VARCHAR(20) NOT NULL CHECK (role IN ('STUDENT', 'TEACHER', 'ADMIN')),
    avatar_url VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    is_verified BOOLEAN DEFAULT FALSE,
    permissions JSONB DEFAULT '{}'::jsonb,
    status VARCHAR(20) DEFAULT 'ACTIVE' CHECK (status IN ('ACTIVE', 'LOCKED', 'INACTIVE')),
    created_at TIMESTAMPTZ DEFAULT NOW(),
    updated_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_users_role ON users(role);
CREATE INDEX IF NOT EXISTS idx_users_username ON users(username);

-- Bảng 2 (Chính): classrooms
CREATE TABLE IF NOT EXISTS classrooms (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    code VARCHAR(20) UNIQUE NOT NULL,
    class_code VARCHAR(20) UNIQUE,
    name VARCHAR(100) NOT NULL,
    grade INTEGER NOT NULL CHECK (grade BETWEEN 6 AND 12),
    school_year VARCHAR(20) NOT NULL,
    teacher_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    chatbot_enabled BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_classrooms_teacher ON classrooms(teacher_id);

-- Bảng 3 (Phụ): classroom_students
CREATE TABLE IF NOT EXISTS classroom_students (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    classroom_id UUID NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    joined_at TIMESTAMPTZ DEFAULT NOW(),
    is_active BOOLEAN DEFAULT TRUE,
    CONSTRAINT uq_classroom_student UNIQUE (classroom_id, student_id)
);
CREATE INDEX IF NOT EXISTS idx_classroom_students_student ON classroom_students(student_id);

-- Bảng 4 (Phụ): user_refresh_tokens
CREATE TABLE IF NOT EXISTS user_refresh_tokens (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    token_hash VARCHAR(255) UNIQUE NOT NULL,
    device_info VARCHAR(255),
    expires_at TIMESTAMPTZ NOT NULL,
    is_revoked BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_refresh_tokens_user ON user_refresh_tokens(user_id);

-- Bảng 4b (Phụ): user_verification_codes (Xác thực đăng ký OTP Brevo & Khôi phục)
CREATE TABLE IF NOT EXISTS user_verification_codes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    code VARCHAR(10) NOT NULL,
    type VARCHAR(20) DEFAULT 'REGISTER_OTP' CHECK (type IN ('REGISTER_OTP', 'RESET_PASSWORD')),
    expires_at TIMESTAMPTZ NOT NULL,
    is_used BOOLEAN DEFAULT FALSE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_verification_user ON user_verification_codes(user_id);
CREATE INDEX IF NOT EXISTS idx_verification_code ON user_verification_codes(code);

-- ============================================================================
-- PHÂN VÙNG 2: CÂY TRI THỨC & NỘI DUNG LỊCH SỬ (KNOWLEDGE GRAPH & POSTGIS)
-- ============================================================================

-- Bảng 5 (Chính): historical_periods
CREATE TABLE IF NOT EXISTS historical_periods (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(150) NOT NULL,
    start_year INTEGER NOT NULL,
    end_year INTEGER NOT NULL,
    description TEXT,
    order_index INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Bảng 6 (Chính): historical_topics (Có tích hợp tọa độ PostGIS & React Flow)
CREATE TABLE IF NOT EXISTS historical_topics (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    period_id UUID NOT NULL REFERENCES historical_periods(id) ON DELETE CASCADE,
    code VARCHAR(50) UNIQUE NOT NULL,
    title VARCHAR(200) NOT NULL,
    summary TEXT NOT NULL,
    content_markdown TEXT,
    historical_date VARCHAR(100),
    event_date VARCHAR(50),
    location VARCHAR(150),
    importance_weight FLOAT DEFAULT 1.0,
    pos_x FLOAT DEFAULT 0.0,
    pos_y FLOAT DEFAULT 0.0,
    coordinate_x FLOAT DEFAULT 0.0,
    coordinate_y FLOAT DEFAULT 0.0,
    -- Hỗ trợ PostGIS tọa độ GPS thực địa của chiến dịch/sự kiện
    location_geom GEOMETRY(Point, 4326),
    created_by UUID REFERENCES users(id),
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_topics_period ON historical_topics(period_id);
CREATE INDEX IF NOT EXISTS idx_topics_geom ON historical_topics USING GIST (location_geom);

-- Bảng 7 (Phụ): topic_relations (DAG Edge quan hệ nhân quả & tiên quyết)
CREATE TABLE IF NOT EXISTS topic_relations (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    source_topic_id UUID NOT NULL REFERENCES historical_topics(id) ON DELETE CASCADE,
    target_topic_id UUID NOT NULL REFERENCES historical_topics(id) ON DELETE CASCADE,
    relation_type VARCHAR(50) DEFAULT 'PREREQUISITE',
    weight FLOAT DEFAULT 1.0,
    min_mastery_required FLOAT DEFAULT 0.60,
    description TEXT,
    created_at TIMESTAMPTZ DEFAULT NOW(),
    CONSTRAINT uq_topic_relation UNIQUE (source_topic_id, target_topic_id),
    CONSTRAINT chk_no_self_loop CHECK (source_topic_id <> target_topic_id)
);

-- Bảng 8 (Phụ): topic_multimedia
CREATE TABLE IF NOT EXISTS topic_multimedia (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    topic_id UUID NOT NULL REFERENCES historical_topics(id) ON DELETE CASCADE,
    media_type VARCHAR(20) NOT NULL,
    media_url VARCHAR(255) NOT NULL,
    caption VARCHAR(255),
    order_index INTEGER DEFAULT 0
);
CREATE INDEX IF NOT EXISTS idx_multimedia_topic ON topic_multimedia(topic_id);

-- ============================================================================
-- PHÂN VÙNG 3: NGÂN HÀNG CÂU HỎI & GIAO BÀI (ASSESSMENT & ASSIGNMENTS)
-- ============================================================================

-- Bảng 9 (Chính): questions (Kèm tham số IRT 3PL)
CREATE TABLE IF NOT EXISTS questions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    topic_id UUID NOT NULL REFERENCES historical_topics(id) ON DELETE CASCADE,
    content TEXT NOT NULL,
    difficulty_level VARCHAR(20) NOT NULL,
    irt_b FLOAT DEFAULT 0.0,
    irt_a FLOAT DEFAULT 1.0,
    irt_c FLOAT DEFAULT 0.25,
    explanation TEXT,
    source_reference VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_questions_topic ON questions(topic_id);
CREATE INDEX IF NOT EXISTS idx_questions_diff ON questions(difficulty_level);

-- Bảng 10 (Phụ): question_options
CREATE TABLE IF NOT EXISTS question_options (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    option_key VARCHAR(5) NOT NULL,
    content TEXT NOT NULL,
    is_correct BOOLEAN NOT NULL DEFAULT FALSE,
    order_index INTEGER DEFAULT 1,
    CONSTRAINT uq_question_option UNIQUE (question_id, option_key)
);

-- Bảng 11 (Chính): learning_assignments
CREATE TABLE IF NOT EXISTS learning_assignments (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    teacher_id UUID NOT NULL REFERENCES users(id) ON DELETE RESTRICT,
    classroom_id UUID NOT NULL REFERENCES classrooms(id) ON DELETE CASCADE,
    title VARCHAR(200) NOT NULL,
    description TEXT,
    target_type VARCHAR(30) DEFAULT 'ALL',
    due_date TIMESTAMPTZ,
    status VARCHAR(20) DEFAULT 'PUBLISHED',
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_assignments_classroom ON learning_assignments(classroom_id);

-- Bảng 12 (Phụ): assignment_targets
CREATE TABLE IF NOT EXISTS assignment_targets (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    assignment_id UUID NOT NULL REFERENCES learning_assignments(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    status VARCHAR(20) DEFAULT 'PENDING',
    score FLOAT,
    submitted_at TIMESTAMPTZ,
    CONSTRAINT uq_assignment_target UNIQUE (assignment_id, student_id)
);

-- Bảng 13 (Phụ): assignment_questions
CREATE TABLE IF NOT EXISTS assignment_questions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    assignment_id UUID NOT NULL REFERENCES learning_assignments(id) ON DELETE CASCADE,
    question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    order_index INTEGER DEFAULT 0,
    CONSTRAINT uq_assignment_question UNIQUE (assignment_id, question_id)
);

-- ============================================================================
-- PHÂN VÙNG 4: KIỂM TRA THÍCH ỨNG (CAT) & ĐIỂM HIỂU BÀI (MASTERY TRACING)
-- ============================================================================

-- Bảng 14 (Chính): cat_sessions
CREATE TABLE IF NOT EXISTS cat_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    target_topic_id UUID REFERENCES historical_topics(id) ON DELETE CASCADE,
    session_type VARCHAR(30) DEFAULT 'ADAPTIVE_TEST',
    started_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ,
    initial_theta FLOAT DEFAULT 0.0,
    final_theta FLOAT,
    standard_error FLOAT,
    total_questions_answered INTEGER DEFAULT 0,
    status VARCHAR(20) DEFAULT 'IN_PROGRESS'
);
CREATE INDEX IF NOT EXISTS idx_cat_sessions_student ON cat_sessions(student_id);

-- Bảng 15 (Phụ): user_interactions (Chuỗi log tương tác cho Deep Learning)
CREATE TABLE IF NOT EXISTS user_interactions (
    id BIGSERIAL PRIMARY KEY,
    session_id UUID NOT NULL REFERENCES cat_sessions(id) ON DELETE CASCADE,
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    question_id UUID NOT NULL REFERENCES questions(id) ON DELETE CASCADE,
    selected_option_id UUID REFERENCES question_options(id),
    is_correct BOOLEAN NOT NULL,
    response_time_seconds INTEGER NOT NULL DEFAULT 0,
    current_theta_estimate FLOAT,
    step_number INTEGER NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_interactions_student_topic ON user_interactions(student_id, question_id);
CREATE INDEX IF NOT EXISTS idx_interactions_session ON user_interactions(session_id);

-- Bảng 16 (Chính): student_topic_mastery (Quyết định màu nút bản đồ)
CREATE TABLE IF NOT EXISTS student_topic_mastery (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    topic_id UUID NOT NULL REFERENCES historical_topics(id) ON DELETE CASCADE,
    mastery_score FLOAT NOT NULL DEFAULT 0.0,
    color_status VARCHAR(10) DEFAULT 'GRAY',
    last_assessment_at TIMESTAMPTZ DEFAULT NOW(),
    consecutive_correct_streak INTEGER DEFAULT 0,
    CONSTRAINT uq_student_topic_mastery UNIQUE (student_id, topic_id)
);

-- Bảng 17 (Phụ): remedial_packages (Đơn thuốc ôn tập 3 phút)
CREATE TABLE IF NOT EXISTS remedial_packages (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    topic_id UUID NOT NULL REFERENCES historical_topics(id) ON DELETE CASCADE,
    trigger_reason TEXT,
    summary_notes TEXT,
    mini_quiz_question_ids JSONB,
    status VARCHAR(20) DEFAULT 'PENDING',
    created_at TIMESTAMPTZ DEFAULT NOW(),
    completed_at TIMESTAMPTZ
);
CREATE INDEX IF NOT EXISTS idx_remedial_student ON remedial_packages(student_id, status);

-- ============================================================================
-- PHÂN VÙNG 5: QUÉT ẢNH TƯ LIỆU, VECTOR (VISUAL RAG) & TỌA ĐỘ DI TÍCH (POSTGIS)
-- ============================================================================

-- Bảng 18 (Chính): historical_artifacts (Có tọa độ PostGIS di tích thực địa)
CREATE TABLE IF NOT EXISTS historical_artifacts (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(200) NOT NULL,
    era VARCHAR(100),
    location VARCHAR(200),
    description TEXT NOT NULL,
    audio_narrative_url VARCHAR(255),
    primary_image_url VARCHAR(255),
    linked_topic_id UUID REFERENCES historical_topics(id) ON DELETE SET NULL,
    -- Hỗ trợ PostGIS tọa độ thực tế của Bảo tàng / Di tích lịch sử
    artifact_geom GEOMETRY(Point, 4326),
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_artifacts_topic ON historical_artifacts(linked_topic_id);
CREATE INDEX IF NOT EXISTS idx_artifacts_geom ON historical_artifacts USING GIST (artifact_geom);

-- Bảng 19 (Phụ): artifact_embeddings (pgvector HNSW index)
CREATE TABLE IF NOT EXISTS artifact_embeddings (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    artifact_id UUID NOT NULL UNIQUE REFERENCES historical_artifacts(id) ON DELETE CASCADE,
    embedding VECTOR(768) NOT NULL,
    model_name VARCHAR(100) DEFAULT 'clip-vit-base-patch32',
    bounding_box_tags JSONB,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_artifact_embeddings_hnsw ON artifact_embeddings USING hnsw (embedding vector_cosine_ops);

-- ============================================================================
-- PHÂN VÙNG 6: CHATBOT ĐA NĂNG, NHẬP VAI & SỔ TAY HỌC TẬP
-- ============================================================================

-- Bảng 20 (Chính): historical_personas
CREATE TABLE IF NOT EXISTS historical_personas (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    name VARCHAR(150) NOT NULL,
    title VARCHAR(150),
    avatar_url VARCHAR(255),
    system_prompt TEXT NOT NULL,
    voice_accent_code VARCHAR(20) DEFAULT 'vi-VN-Standard-A',
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Bảng 21 (Chính): chat_sessions
CREATE TABLE IF NOT EXISTS chat_sessions (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    persona_id UUID REFERENCES historical_personas(id) ON DELETE SET NULL,
    title VARCHAR(200),
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_chat_sessions_user ON chat_sessions(user_id);

-- Bảng 22 (Phụ): chat_messages
CREATE TABLE IF NOT EXISTS chat_messages (
    id BIGSERIAL PRIMARY KEY,
    session_id UUID NOT NULL REFERENCES chat_sessions(id) ON DELETE CASCADE,
    sender_type VARCHAR(20) NOT NULL,
    content_text TEXT NOT NULL,
    audio_url VARCHAR(255),
    tokens_used INTEGER DEFAULT 0,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Bảng 23 (Phụ): student_notebook_notes
CREATE TABLE IF NOT EXISTS student_notebook_notes (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    student_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
    topic_id UUID REFERENCES historical_topics(id) ON DELETE SET NULL,
    title VARCHAR(200) NOT NULL,
    note_content TEXT NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- ============================================================================
-- PHÂN VÙNG 7: HÀNG RÀO AN TOÀN DỮ LIỆU (GUARDRAILS) & QUẢN TRỊ HỆ THỐNG
-- ============================================================================

-- Bảng 24 (Chính): content_safety_rules
CREATE TABLE IF NOT EXISTS content_safety_rules (
    id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
    rule_name VARCHAR(150) NOT NULL,
    category VARCHAR(50) NOT NULL,
    canonical_source TEXT NOT NULL,
    regex_pattern VARCHAR(255),
    is_active BOOLEAN DEFAULT TRUE,
    created_at TIMESTAMPTZ DEFAULT NOW()
);

-- Bảng 25 (Phụ): prompt_injection_logs
CREATE TABLE IF NOT EXISTS prompt_injection_logs (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    suspicious_prompt TEXT NOT NULL,
    flagged_pattern VARCHAR(255) NOT NULL,
    detected_at TIMESTAMPTZ DEFAULT NOW()
);

-- Bảng 26 (Chính): system_audit_logs
CREATE TABLE IF NOT EXISTS system_audit_logs (
    id BIGSERIAL PRIMARY KEY,
    user_id UUID REFERENCES users(id) ON DELETE SET NULL,
    action VARCHAR(100) NOT NULL,
    endpoint VARCHAR(200) NOT NULL,
    ip_address VARCHAR(50),
    response_time_ms INTEGER NOT NULL,
    status_code INTEGER NOT NULL,
    created_at TIMESTAMPTZ DEFAULT NOW()
);
CREATE INDEX IF NOT EXISTS idx_audit_logs_action ON system_audit_logs(action);
