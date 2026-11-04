import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Column, String, Boolean, Integer, Float, ForeignKey, DateTime, BigInteger, JSON, Index, UniqueConstraint, text
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from src.core.database import Base

class CATSession(Base):
    __tablename__ = "cat_sessions"
    __table_args__ = (
        Index('uq_cat_start_request', 'student_id', 'start_request_id', unique=True),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    student_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    target_topic_id = Column(UUID(as_uuid=True), ForeignKey("historical_topics.id", ondelete="CASCADE"), nullable=True)
    library_version = Column(String(100), nullable=True)
    document_id = Column(UUID(as_uuid=True), ForeignKey('teaching_documents.id'), nullable=True)
    session_type = Column(String(30), default="ADAPTIVE_TEST")
    grade = Column(Integer, nullable=True)
    textbook = Column(String(120), nullable=True)
    started_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    completed_at = Column(DateTime(timezone=True), nullable=True)
    initial_theta = Column(Float, default=0.0)
    final_theta = Column(Float, nullable=True)
    standard_error = Column(Float, nullable=True)
    total_questions_answered = Column(Integer, default=0)
    status = Column(String(20), default="IN_PROGRESS") # IN_PROGRESS, COMPLETED, ABANDONED
    # NULL version marks legacy fixed-step sessions; never relabel them as IRT.
    engine_version = Column(String(30), nullable=True, default='IRT_CAT_V1')
    start_request_id = Column(UUID(as_uuid=True), nullable=True)
    irt_model = Column(String(3), nullable=True, default='3PL')
    min_questions = Column(Integer, nullable=True, default=5)
    max_questions = Column(Integer, nullable=True, default=20)
    precision_threshold = Column(Float, nullable=True, default=0.35)
    prior_mean = Column(Float, nullable=True, default=0.0)
    prior_std = Column(Float, nullable=True, default=1.0)
    stop_reason = Column(String(30), nullable=True)
    pending_question_id = Column(UUID(as_uuid=True), ForeignKey('questions.id', ondelete='RESTRICT'), nullable=True)
    pending_snapshot = Column(JSON, nullable=True)

    student = relationship("User", back_populates="cat_sessions")
    interactions = relationship("UserInteraction", back_populates="session", cascade="all, delete-orphan")

class UserInteraction(Base):
    __tablename__ = "user_interactions"
    __table_args__ = (
        Index('ix_interaction_student_order', 'student_id', 'id'),
        Index('uq_cat_v1_question', 'session_id', 'question_id', unique=True,
              postgresql_where=text("engine_version IS NOT NULL"), sqlite_where=text("engine_version IS NOT NULL")),
        Index('uq_cat_v1_step', 'session_id', 'step_number', unique=True,
              postgresql_where=text("engine_version IS NOT NULL"), sqlite_where=text("engine_version IS NOT NULL")),
        Index('uq_cat_submission', 'session_id', 'submission_id', unique=True),
    )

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
    engine_version = Column(String(30), nullable=True)
    submission_id = Column(UUID(as_uuid=True), nullable=True)
    posterior_sd = Column(Float, nullable=True)
    question_snapshot = Column(JSON, nullable=True)
    response_snapshot = Column(JSON, nullable=True)
    # Freeze the canonical Question.topic_id at grading time; old rows stay NULL.
    concept_id = Column(UUID(as_uuid=True), nullable=True)

    session = relationship("CATSession", back_populates="interactions")

class StudentTopicMastery(Base):
    __tablename__ = "student_topic_mastery"
    __table_args__ = (
        UniqueConstraint('student_id', 'topic_id', name='uq_student_topic_mastery'),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    student_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    topic_id = Column(UUID(as_uuid=True), ForeignKey("historical_topics.id", ondelete="CASCADE"), nullable=False)
    mastery_score = Column(Float, nullable=False, default=0.0) # 0.0 -> 1.0 (0% -> 100%)
    color_status = Column(String(10), default="GRAY") # GREEN, YELLOW, RED, GRAY
    last_assessment_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    consecutive_correct_streak = Column(Integer, default=0)

    student = relationship("User", back_populates="mastery_scores")
    topic = relationship("HistoricalTopic", back_populates="mastery_scores")
