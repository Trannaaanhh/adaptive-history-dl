"""Private teaching plans and append-only content snapshots."""
import uuid
from datetime import datetime, timezone

from sqlalchemy import CheckConstraint, Column, DateTime, ForeignKey, Index, Integer, String, UniqueConstraint
from sqlalchemy.dialects.postgresql import JSONB, UUID

from src.core.database import Base
from src.models.curriculum import Lesson  # noqa: F401 - register lessons FK metadata


def now():
    return datetime.now(timezone.utc)


class LessonPlan(Base):
    __tablename__ = 'teacher_lesson_plans'
    __table_args__ = (
        CheckConstraint('duration_minutes BETWEEN 1 AND 600', name='ck_lesson_plan_duration'),
        CheckConstraint('revision >= 1', name='ck_lesson_plan_revision'),
        CheckConstraint("status = 'DRAFT'", name='ck_lesson_plan_status'),
        Index('ix_lesson_plan_owner_class_updated', 'owner_id', 'classroom_id', 'updated_at', 'id'),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    owner_id = Column(UUID(as_uuid=True), ForeignKey('users.id', ondelete='RESTRICT'), nullable=False)
    classroom_id = Column(UUID(as_uuid=True), ForeignKey('classrooms.id', ondelete='RESTRICT'), nullable=False)
    lesson_id = Column(UUID(as_uuid=True), ForeignKey('lessons.id', ondelete='RESTRICT'), nullable=False, index=True)
    title = Column(String(200), nullable=False)
    objectives = Column(JSONB, nullable=False)
    duration_minutes = Column(Integer, nullable=False)
    content = Column(JSONB, nullable=False)
    status = Column(String(20), nullable=False, default='DRAFT', server_default='DRAFT')
    revision = Column(Integer, nullable=False, default=1, server_default='1')
    created_at = Column(DateTime(timezone=True), nullable=False, default=now)
    updated_at = Column(DateTime(timezone=True), nullable=False, default=now)


class LessonPlanVersion(Base):
    __tablename__ = 'teacher_lesson_plan_versions'
    __table_args__ = (
        UniqueConstraint('plan_id', 'version', name='uq_lesson_plan_version'),
        CheckConstraint('version >= 1', name='ck_lesson_plan_version_number'),
        CheckConstraint("action IN ('CREATED', 'UPDATED', 'RESTORED')", name='ck_lesson_plan_version_action'),
        CheckConstraint(
            "(action = 'RESTORED' AND restored_from_version IS NOT NULL "
            "AND restored_from_version >= 1 AND restored_from_version < version) "
            "OR (action <> 'RESTORED' AND restored_from_version IS NULL)",
            name='ck_lesson_plan_restore_source',
        ),
    )

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    plan_id = Column(UUID(as_uuid=True), ForeignKey('teacher_lesson_plans.id', ondelete='RESTRICT'), nullable=False)
    version = Column(Integer, nullable=False)
    snapshot = Column(JSONB, nullable=False)
    action = Column(String(20), nullable=False)
    note = Column(String(500), nullable=False, default='')
    restored_from_version = Column(Integer, nullable=True)
    created_by = Column(UUID(as_uuid=True), ForeignKey('users.id', ondelete='RESTRICT'), nullable=False)
    created_at = Column(DateTime(timezone=True), nullable=False, default=now)
