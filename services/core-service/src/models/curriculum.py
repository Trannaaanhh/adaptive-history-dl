import uuid
from datetime import datetime, timezone

from sqlalchemy import Column, DateTime, Float, ForeignKey, Integer, String, Text, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID

from src.core.database import Base
from src.models.entities import User  # noqa: F401 - register users FK metadata


class CurriculumFields:
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    code = Column(String(50), nullable=False)
    title = Column(String(200), nullable=False)
    summary = Column(Text, nullable=True)
    order_index = Column(Integer, nullable=False, default=0, server_default="0")
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
    updated_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc), onupdate=lambda: datetime.now(timezone.utc))


class Topic(CurriculumFields, Base):
    __tablename__ = "topics"
    __table_args__ = (UniqueConstraint("code", name="uq_topics_code"),)
    description = Column(Text, nullable=True)
    coordinate_x = Column(Float, nullable=False, default=0.0, server_default="0")
    coordinate_y = Column(Float, nullable=False, default=0.0, server_default="0")


class Chapter(CurriculumFields, Base):
    __tablename__ = "chapters"
    __table_args__ = (UniqueConstraint("topic_id", "code", name="uq_chapters_topic_code"),)
    topic_id = Column(UUID(as_uuid=True), ForeignKey("topics.id", ondelete="RESTRICT"), nullable=False, index=True)
    description = Column(Text, nullable=True)


class Lesson(CurriculumFields, Base):
    __tablename__ = "lessons"
    __table_args__ = (UniqueConstraint("chapter_id", "code", name="uq_lessons_chapter_code"),)
    chapter_id = Column(UUID(as_uuid=True), ForeignKey("chapters.id", ondelete="RESTRICT"), nullable=False, index=True)
    summary = Column(Text, nullable=False)
    content_markdown = Column(Text, nullable=True)
    event_date = Column(String(50), nullable=True)
    location = Column(String(150), nullable=True)
    coordinate_x = Column(Float, nullable=False, default=0.0, server_default="0")
    coordinate_y = Column(Float, nullable=False, default=0.0, server_default="0")
    created_by = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
