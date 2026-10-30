import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Column, String, Boolean, Integer, Float, Text, ForeignKey, DateTime
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from src.core.database import Base

class Question(Base):
    __tablename__ = "questions"
    usage_scope = Column(String(24), nullable=False, default='CLASS_PRIVATE', server_default='LEGACY')

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    topic_id = Column(UUID(as_uuid=True), ForeignKey("historical_topics.id", ondelete="CASCADE"), nullable=False)
    content = Column(Text, nullable=False)
    difficulty_level = Column(String(20), default="MEDIUM") # EASY, MEDIUM, HARD
    irt_b = Column(Float, nullable=False, default=0.0) # Độ khó (-3 đến +3)
    irt_a = Column(Float, nullable=False, default=1.0) # Độ phân biệt (0.5 đến 2.5)
    irt_c = Column(Float, nullable=False, default=0.25) # Độ đoán mò (0.2 đến 0.25)
    irt_parameter_status = Column(String(20), nullable=False, default='ASSUMED', server_default='ASSUMED')
    irt_calibration_note = Column(Text, nullable=True)
    explanation = Column(Text, nullable=True)
    source_reference = Column(String(255), nullable=True)
    is_active = Column(Boolean, default=True)
    # Existing/seeded questions require a deliberate review before student use.
    review_status = Column(String(24), nullable=False, default='PENDING', server_default='PENDING')
    created_by = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=True)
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
