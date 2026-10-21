import uuid
from datetime import datetime, timezone

from sqlalchemy import CheckConstraint, Column, DateTime, ForeignKey, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID

from src.core.database import Base


class CurriculumTopicRelation(Base):
    __tablename__ = "curriculum_topic_relations"
    __table_args__ = (
        UniqueConstraint("source_topic_id", "target_topic_id", name="uq_curriculum_topic_relation"),
        CheckConstraint("source_topic_id <> target_topic_id", name="chk_curriculum_topic_relation_no_self_loop"),
        CheckConstraint("relation_type = 'PREREQUISITE'", name="chk_curriculum_topic_relation_type"),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    source_topic_id = Column(UUID(as_uuid=True), ForeignKey("topics.id", ondelete="RESTRICT"), nullable=False, index=True)
    target_topic_id = Column(UUID(as_uuid=True), ForeignKey("topics.id", ondelete="RESTRICT"), nullable=False, index=True)
    relation_type = Column(String(50), nullable=False, default="PREREQUISITE", server_default="PREREQUISITE")
    created_at = Column(DateTime(timezone=True), nullable=False, default=lambda: datetime.now(timezone.utc))
