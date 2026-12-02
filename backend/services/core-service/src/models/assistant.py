"""Persistent assistant orchestration; raw audio is never stored."""
import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, Boolean, String, Text, ForeignKey, DateTime, Integer, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID, JSONB
from src.core.database import Base

def now(): return datetime.now(timezone.utc)
class AssistantSession(Base):
    __tablename__='assistant_sessions'
    id=Column(UUID(as_uuid=True),primary_key=True,default=uuid.uuid4)
    user_id=Column(UUID(as_uuid=True),ForeignKey('users.id',ondelete='CASCADE'),nullable=False,index=True)
    workspace=Column(String(40),nullable=False)
    token_version=Column(Integer,nullable=False)
    created_at=Column(DateTime(timezone=True),nullable=False,default=now)
    expires_at=Column(DateTime(timezone=True),nullable=False)
    history=Column(JSONB,nullable=False,default=list)
    custom_title=Column(String(96))
    pinned=Column(Boolean,nullable=False,default=False)
    confirmation=Column(JSONB,nullable=True)
    pending_id=Column(UUID(as_uuid=True),nullable=True)
class AssistantTask(Base):
    __tablename__='assistant_tasks'
    __table_args__=(UniqueConstraint('session_id','request_id'),)
    id=Column(UUID(as_uuid=True),primary_key=True,default=uuid.uuid4)
    session_id=Column(UUID(as_uuid=True),ForeignKey('assistant_sessions.id',ondelete='CASCADE'),nullable=False,index=True)
    user_id=Column(UUID(as_uuid=True),ForeignKey('users.id',ondelete='CASCADE'),nullable=False)
    request_id=Column(String(100),nullable=False)
    kind=Column(String(40),nullable=False)
    status=Column(String(32),nullable=False)
    payload=Column(JSONB,nullable=False,default=dict)
    result=Column(JSONB,nullable=True)
    error=Column(Text,nullable=True)
    created_at=Column(DateTime(timezone=True),nullable=False,default=now)
    updated_at=Column(DateTime(timezone=True),nullable=False,default=now)
