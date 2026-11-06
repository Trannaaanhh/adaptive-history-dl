import uuid
from sqlalchemy import Column, String, Integer, ForeignKey, DateTime, UniqueConstraint, CheckConstraint
from sqlalchemy.dialects.postgresql import UUID, JSONB
from src.core.database import Base
from src.models.lesson_plans import now

class SlideDeck(Base):
    __tablename__='teacher_slide_decks'
    id=Column(UUID(as_uuid=True),primary_key=True,default=uuid.uuid4)
    owner_id=Column(UUID(as_uuid=True),ForeignKey('users.id',ondelete='RESTRICT'),nullable=False,index=True)
    classroom_id=Column(UUID(as_uuid=True),ForeignKey('classrooms.id',ondelete='RESTRICT'),nullable=False)
    lesson_plan_id=Column(UUID(as_uuid=True),ForeignKey('teacher_lesson_plans.id',ondelete='RESTRICT'))
    title=Column(String(200),nullable=False)
    content=Column(JSONB,nullable=False)
    revision=Column(Integer,nullable=False,default=1)
    created_at=Column(DateTime(timezone=True),nullable=False,default=now)
    updated_at=Column(DateTime(timezone=True),nullable=False,default=now)
    __table_args__=(CheckConstraint('revision>=1'),)

class SlideDeckVersion(Base):
    __tablename__='teacher_slide_deck_versions'
    id=Column(UUID(as_uuid=True),primary_key=True,default=uuid.uuid4)
    deck_id=Column(UUID(as_uuid=True),ForeignKey('teacher_slide_decks.id',ondelete='RESTRICT'),nullable=False)
    version=Column(Integer,nullable=False)
    snapshot=Column(JSONB,nullable=False)
    created_by=Column(UUID(as_uuid=True),ForeignKey('users.id'),nullable=False)
    created_at=Column(DateTime(timezone=True),nullable=False,default=now)
    __table_args__=(UniqueConstraint('deck_id','version'),)
