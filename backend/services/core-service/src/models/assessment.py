import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Column, String, Boolean, Integer, Float, ForeignKey, DateTime, BigInteger
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from src.core.database import Base

class CATSession(Base):
    __tablename__ = "cat_sessions"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    student_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    target_topic_id = Column(UUID(as_uuid=True), ForeignKey("historical_topics.id", ondelete="CASCADE"), nullable=True)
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
    topic_id = Column(UUID(as_uuid=True), ForeignKey("historical_topics.id", ondelete="CASCADE"), nullable=False)
    mastery_score = Column(Float, nullable=False, default=0.0) # 0.0 -> 1.0 (0% -> 100%)
    color_status = Column(String(10), default="GRAY") # GREEN, YELLOW, RED, GRAY
    last_assessment_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    consecutive_correct_streak = Column(Integer, default=0)

    student = relationship("User", back_populates="mastery_scores")
    topic = relationship("HistoricalTopic", back_populates="mastery_scores")
