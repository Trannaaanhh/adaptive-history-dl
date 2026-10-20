import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Column, String, Boolean, Integer, Float, Text, ForeignKey, 
    DateTime, BigInteger, CheckConstraint, UniqueConstraint
)
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.orm import relationship
from src.core.database import Base

# ==============================================================================
# PHÂN VÙNG 1: NGƯỜI DÙNG & LỚP HỌC (AUTH & RBAC)
# ==============================================================================

class User(Base):
    __tablename__ = "users"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    username = Column(String(50), unique=True, nullable=False, index=True)
    email = Column(String(100), unique=True, nullable=False, index=True)
    password_hash = Column(String(255), nullable=False)
    full_name = Column(String(100), nullable=False)
    role = Column(String(20), nullable=False, default="STUDENT") # STUDENT, TEACHER, ADMIN
    avatar_url = Column(String(255), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))

    refresh_tokens = relationship("UserRefreshToken", back_populates="user", cascade="all, delete-orphan")
    student_classes = relationship("ClassroomStudent", back_populates="student", cascade="all, delete-orphan")
    cat_sessions = relationship("CATSession", back_populates="student", cascade="all, delete-orphan")
    mastery_scores = relationship("StudentTopicMastery", back_populates="student", cascade="all, delete-orphan")

class UserRefreshToken(Base):
    __tablename__ = "user_refresh_tokens"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    token_hash = Column(String(255), nullable=False, unique=True)
    device_info = Column(String(255), nullable=True)
    is_revoked = Column(Boolean, default=False)
    expires_at = Column(DateTime(timezone=True), nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    user = relationship("User", back_populates="refresh_tokens")

class Classroom(Base):
    __tablename__ = "classrooms"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String(100), nullable=False)
    grade = Column(Integer, nullable=False) # Lớp 10, 11, 12
    school_year = Column(String(20), nullable=False)
    class_code = Column(String(10), unique=True, nullable=False, index=True)
    teacher_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    chatbot_enabled = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    students = relationship("ClassroomStudent", back_populates="classroom", cascade="all, delete-orphan")

class ClassroomStudent(Base):
    __tablename__ = "classroom_students"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    classroom_id = Column(UUID(as_uuid=True), ForeignKey("classrooms.id", ondelete="CASCADE"), nullable=False)
    student_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    joined_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    classroom = relationship("Classroom", back_populates="students")
    student = relationship("User", back_populates="student_classes")

# ==============================================================================
# PHÂN VÙNG 2: CÂY TRI THỨC LỊCH SỬ (KNOWLEDGE GRAPH)
# ==============================================================================

class HistoricalPeriod(Base):
    __tablename__ = "historical_periods"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String(150), nullable=False)
    slug = Column(String(150), unique=True, nullable=False, index=True)
    public_id = Column(String(180), unique=True, nullable=False, default=lambda context: f"period-{context.get_current_parameters()['slug']}")
    start_year = Column(Integer, nullable=False)
    end_year = Column(Integer, nullable=False)
    description = Column(Text, nullable=True)
    order_index = Column(Integer, nullable=False, default=0, server_default="0")
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    topics = relationship("HistoricalTopic", back_populates="period", passive_deletes=True)

class HistoricalTopic(Base):
    __tablename__ = "historical_topics"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    period_id = Column(UUID(as_uuid=True), ForeignKey("historical_periods.id", ondelete="RESTRICT"), nullable=False)
    code = Column(String(50), unique=True, nullable=False, index=True)
    public_id = Column(String(180), unique=True, nullable=False, default=lambda context: "topic-" + context.get_current_parameters()["code"].removeprefix("TOPIC_").lower().replace("_", "-"))
    title = Column(String(200), nullable=False)
    summary = Column(Text, nullable=False)
    content_markdown = Column(Text, nullable=True)
    event_date = Column(String(50), nullable=True)
    location = Column(String(150), nullable=True)
    coordinate_x = Column(Float, nullable=False, default=0.0, server_default="0")
    coordinate_y = Column(Float, nullable=False, default=0.0, server_default="0")
    created_by = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    period = relationship("HistoricalPeriod", back_populates="topics")
    questions = relationship("Question", back_populates="topic", passive_deletes=True)
    mastery_scores = relationship("StudentTopicMastery", back_populates="topic", passive_deletes=True)

class TopicRelation(Base):
    __tablename__ = "topic_relations"
    __table_args__ = (
        UniqueConstraint("source_topic_id", "target_topic_id", name="uq_topic_relation"),
        CheckConstraint("source_topic_id <> target_topic_id", name="chk_no_self_loop"),
        CheckConstraint("relation_type IN ('PREREQUISITE','CAUSAL','CHRONOLOGICAL')", name="chk_topic_relation_type"),
        CheckConstraint("min_mastery_required BETWEEN 0 AND 1", name="chk_relation_mastery_range"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    public_id = Column(String(180), unique=True, nullable=False, default=lambda: "relation-" + uuid.uuid4().hex)
    source_topic_id = Column(UUID(as_uuid=True), ForeignKey("historical_topics.id", ondelete="RESTRICT"), nullable=False)
    target_topic_id = Column(UUID(as_uuid=True), ForeignKey("historical_topics.id", ondelete="RESTRICT"), nullable=False)
    relation_type = Column(String(50), nullable=False, default="PREREQUISITE", server_default="PREREQUISITE")
    min_mastery_required = Column(Float, nullable=False, default=0.60, server_default="0.60")
    description = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

# ==============================================================================
# PHÂN VÙNG 3: NGÂN HÀNG CÂU HỎI TRẮC NGHIỆM & IRT PARAMETERS
# ==============================================================================

class Question(Base):
    __tablename__ = "questions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    topic_id = Column(UUID(as_uuid=True), ForeignKey("historical_topics.id", ondelete="RESTRICT"), nullable=False)
    content = Column(Text, nullable=False)
    difficulty_level = Column(String(20), default="MEDIUM") # EASY, MEDIUM, HARD
    irt_b = Column(Float, nullable=False, default=0.0) # Độ khó (-3 đến +3)
    irt_a = Column(Float, nullable=False, default=1.0) # Độ phân biệt (0.5 đến 2.5)
    irt_c = Column(Float, nullable=False, default=0.25) # Độ đoán mò (0.2 đến 0.25)
    explanation = Column(Text, nullable=True)
    source_reference = Column(String(255), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    topic = relationship("HistoricalTopic", back_populates="questions")
    options = relationship("QuestionOption", back_populates="question", cascade="all, delete-orphan")

class QuestionOption(Base):
    __tablename__ = "question_options"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    question_id = Column(UUID(as_uuid=True), ForeignKey("questions.id", ondelete="CASCADE"), nullable=False)
    option_key = Column(String(5), nullable=False) # A, B, C, D
    content = Column(Text, nullable=False)
    is_correct = Column(Boolean, nullable=False, default=False)
    order_index = Column(Integer, default=1)

    question = relationship("Question", back_populates="options")

# ==============================================================================
# PHÂN VÙNG 4: CAT SESSIONS & INTERACTION LOGS
# ==============================================================================

class CATSession(Base):
    __tablename__ = "cat_sessions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    student_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    target_topic_id = Column(UUID(as_uuid=True), ForeignKey("historical_topics.id", ondelete="RESTRICT"), nullable=True)
    session_type = Column(String(30), default="ADAPTIVE_TEST")
    started_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    completed_at = Column(DateTime(timezone=True), nullable=True)
    initial_theta = Column(Float, default=0.0)
    final_theta = Column(Float, nullable=True)
    standard_error = Column(Float, nullable=True)
    total_questions_answered = Column(Integer, default=0)
    status = Column(String(20), default="IN_PROGRESS") # IN_PROGRESS, COMPLETED, ABANDONED

    student = relationship("User", back_populates="cat_sessions")
    interactions = relationship("UserInteraction", back_populates="session", cascade="all, delete-orphan")

class UserInteraction(Base):
    __tablename__ = "user_interactions"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    session_id = Column(UUID(as_uuid=True), ForeignKey("cat_sessions.id", ondelete="CASCADE"), nullable=False)
    student_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    question_id = Column(UUID(as_uuid=True), ForeignKey("questions.id", ondelete="CASCADE"), nullable=False)
    selected_option_id = Column(UUID(as_uuid=True), ForeignKey("question_options.id", ondelete="SET NULL"), nullable=True)
    is_correct = Column(Boolean, nullable=False)
    response_time_seconds = Column(Integer, nullable=False, default=0)
    current_theta_estimate = Column(Float, nullable=True)
    step_number = Column(Integer, nullable=False, default=1)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    session = relationship("CATSession", back_populates="interactions")

class StudentTopicMastery(Base):
    __tablename__ = "student_topic_mastery"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    student_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    topic_id = Column(UUID(as_uuid=True), ForeignKey("historical_topics.id", ondelete="RESTRICT"), nullable=False)
    mastery_score = Column(Float, nullable=False, default=0.0) # 0.0 -> 1.0 (0% -> 100%)
    color_status = Column(String(10), default="GRAY") # GREEN, YELLOW, RED, GRAY
    last_assessment_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    consecutive_correct_streak = Column(Integer, default=0)

    student = relationship("User", back_populates="mastery_scores")
    topic = relationship("HistoricalTopic", back_populates="mastery_scores")

# ==============================================================================
# PHÂN VÙNG 5: HIỆN VẬT LỊCH SỬ & NHÂN VẬT NHẬP VAI
# ==============================================================================

class HistoricalArtifact(Base):
    __tablename__ = "historical_artifacts"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String(200), nullable=False)
    era = Column(String(100), nullable=True)
    location = Column(String(200), nullable=True)
    description = Column(Text, nullable=False)
    audio_narrative_url = Column(String(255), nullable=True)
    primary_image_url = Column(String(255), nullable=True)
    linked_topic_id = Column(UUID(as_uuid=True), ForeignKey("historical_topics.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

class HistoricalPersona(Base):
    __tablename__ = "historical_personas"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    name = Column(String(150), nullable=False)
    title = Column(String(150), nullable=True)
    avatar_url = Column(String(255), nullable=True)
    system_prompt = Column(Text, nullable=False)
    voice_accent_code = Column(String(20), default="vi-VN-Standard-A")
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
