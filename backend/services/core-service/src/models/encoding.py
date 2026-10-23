"""Append-only concept vocabulary and durable per-student encoding outbox."""
from datetime import datetime, timezone

from sqlalchemy import BigInteger, CheckConstraint, Column, DateTime, ForeignKey, Integer, String
from sqlalchemy.dialects.postgresql import UUID

from src.core.database import Base


class ConceptIndex(Base):
    __tablename__ = 'concept_indices'
    __table_args__ = (CheckConstraint('index > 0', name='chk_concept_index_positive'),)
    # Never renumber or reuse indices. Zero is exclusively padding.
    index = Column(Integer, primary_key=True, autoincrement=True)
    concept_id = Column(UUID(as_uuid=True), nullable=False, unique=True)
    mapping_version = Column(Integer, nullable=False, default=1, server_default='1')


class InteractionEncodingState(Base):
    __tablename__ = 'interaction_encoding_states'
    student_id = Column(UUID(as_uuid=True), ForeignKey('users.id', ondelete='CASCADE'), primary_key=True)
    requested_through = Column(BigInteger, nullable=False, default=0, server_default='0')
    encoded_through = Column(BigInteger, nullable=False, default=0, server_default='0')
    encoding_version = Column(Integer, nullable=False, default=1, server_default='1')
    sequence_length = Column(Integer, nullable=False, default=200, server_default='200')
    status = Column(String(20), nullable=False, default='PENDING', server_default='PENDING')
    artifact_path = Column(String(500), nullable=True)
    last_task_id = Column(String(100), nullable=True)
    failures = Column(Integer, nullable=False, default=0, server_default='0')
    last_error = Column(String(100), nullable=True)
    next_attempt_at = Column(DateTime(timezone=True), nullable=True)
    updated_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc), nullable=False)
