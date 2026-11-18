import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Column, String, Float, Text, ForeignKey, DateTime
)
from sqlalchemy.dialects.postgresql import UUID, JSONB
from src.core.database import Base

class LearningAssignment(Base):
    __tablename__ = "learning_assignments"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    teacher_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="RESTRICT"), nullable=False)
    classroom_id = Column(UUID(as_uuid=True), ForeignKey("classrooms.id", ondelete="CASCADE"), nullable=False)
    title = Column(String(200), nullable=False)
    description = Column(Text, nullable=True)
    target_type = Column(String(30), default="ALL")
    due_date = Column(DateTime(timezone=True), nullable=True)
    status = Column(String(20), default="PUBLISHED")
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

class AssignmentTarget(Base):
    __tablename__ = "assignment_targets"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    assignment_id = Column(UUID(as_uuid=True), ForeignKey("learning_assignments.id", ondelete="CASCADE"), nullable=False)
    student_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    status = Column(String(20), default="PENDING")
    score = Column(Float, nullable=True)
    submitted_at = Column(DateTime(timezone=True), nullable=True)
    started_at = Column(DateTime(timezone=True), nullable=True)
    deadline_at = Column(DateTime(timezone=True), nullable=True)
    saved_answers = Column(JSONB, nullable=False, default=dict)

class NotebookGroup(Base):
    __tablename__ = 'student_notebook_groups'
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    student_id = Column(UUID(as_uuid=True), ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    title = Column(String(120), nullable=False)


class StudentNotebookNote(Base):
    __tablename__ = "student_notebook_notes"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    student_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    topic_id = Column(UUID(as_uuid=True), ForeignKey("historical_topics.id", ondelete="SET NULL"), nullable=True)
    title = Column(String(200), nullable=False)
    group_id = Column(UUID(as_uuid=True), ForeignKey('student_notebook_groups.id', ondelete='SET NULL'), index=True)
    note_content = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

class RemedialPackage(Base):
    __tablename__ = "remedial_packages"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    student_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="CASCADE"), nullable=False)
    topic_id = Column(UUID(as_uuid=True), ForeignKey("historical_topics.id", ondelete="CASCADE"), nullable=False)
    trigger_reason = Column(Text, nullable=True)
    summary_notes = Column(Text, nullable=True)
    mini_quiz_question_ids = Column(JSONB, nullable=True)
    status = Column(String(20), default="PENDING")
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
    completed_at = Column(DateTime(timezone=True), nullable=True)
