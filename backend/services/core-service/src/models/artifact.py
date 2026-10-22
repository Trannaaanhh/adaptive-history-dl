import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Column, String, Boolean, Text, ForeignKey, DateTime
)
from sqlalchemy.dialects.postgresql import UUID
from src.core.database import Base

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
