import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Column, String, Integer, Float, Text, ForeignKey, DateTime
)
from sqlalchemy.dialects.postgresql import UUID
from sqlalchemy.orm import relationship
from src.core.database import Base

class HistoricalPeriod(Base):
    __tablename__ = "historical_periods"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    public_id = Column(String(180), nullable=False, unique=True, default=lambda: "custom-" + uuid.uuid4().hex)
    name = Column(String(150), nullable=False)
    slug = Column(String(150), nullable=True)
    start_year = Column(Integer, nullable=False)
    end_year = Column(Integer, nullable=False)
    description = Column(Text, nullable=True)
    order_index = Column(Integer, nullable=False, default=1)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    topics = relationship("HistoricalTopic", back_populates="period", cascade="all, delete-orphan")

class HistoricalTopic(Base):
    __tablename__ = "historical_topics"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    public_id = Column(String(180), nullable=False, unique=True, default=lambda: "custom-" + uuid.uuid4().hex)
    period_id = Column(UUID(as_uuid=True), ForeignKey("historical_periods.id", ondelete="CASCADE"), nullable=False)
    code = Column(String(50), unique=True, nullable=False, index=True)
    title = Column(String(200), nullable=False)
    summary = Column(Text, nullable=True)
    content_markdown = Column(Text, nullable=True)
    source_reference = Column(String(2000), nullable=True)
    historical_date = Column(String(100), nullable=True) # "1954-05-07"
    event_date = Column(String(50), nullable=True)
    location = Column(String(150), nullable=True)
    importance_weight = Column(Float, default=1.0)
    pos_x = Column(Float, default=0.0) # Vị trí vẽ trên React Flow
    pos_y = Column(Float, default=0.0)
    coordinate_x = Column(Float, default=0.0)
    coordinate_y = Column(Float, default=0.0)
    created_by = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

    period = relationship("HistoricalPeriod", back_populates="topics")
    questions = relationship("Question", back_populates="topic", cascade="all, delete-orphan")
    mastery_scores = relationship("StudentTopicMastery", back_populates="topic", cascade="all, delete-orphan")

class TopicRelation(Base):
    __tablename__ = "topic_relations"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    public_id = Column(String(180), nullable=False, unique=True, default=lambda: "custom-" + uuid.uuid4().hex)
    source_topic_id = Column(UUID(as_uuid=True), ForeignKey("historical_topics.id", ondelete="CASCADE"), nullable=False)
    target_topic_id = Column(UUID(as_uuid=True), ForeignKey("historical_topics.id", ondelete="CASCADE"), nullable=False)
    relation_type = Column(String(50), default="PREREQUISITE") # PREREQUISITE, CAUSAL, CHRONOLOGICAL
    weight = Column(Float, default=1.0)
    min_mastery_required = Column(Float, default=0.60)
    description = Column(Text, nullable=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
