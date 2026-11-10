import uuid
from sqlalchemy import Column,String,Integer,Boolean,ForeignKey,DateTime,UniqueConstraint,Index,text
from sqlalchemy.dialects.postgresql import UUID,JSONB
from src.core.database import Base
from src.models.lesson_plans import now

class TeachingRoom(Base):
    __tablename__='teacher_live_rooms'
    id=Column(UUID(as_uuid=True),primary_key=True,default=uuid.uuid4)
    owner_id=Column(UUID(as_uuid=True),ForeignKey('users.id'),nullable=False,index=True)
    classroom_id=Column(UUID(as_uuid=True),ForeignKey('classrooms.id'),nullable=False)
    deck_id=Column(UUID(as_uuid=True),ForeignKey('teacher_slide_decks.id'))
    code=Column(String(12),nullable=False,unique=True)
    title=Column(String(200),nullable=False)
    status=Column(String(20),nullable=False,default='OPEN')
    join_locked=Column(Boolean,nullable=False,default=False)
    questions=Column(JSONB,nullable=False,default=list)
    current_question_id=Column(String(64))
    accepting_answers=Column(Boolean,nullable=False,default=False)
    results_visible=Column(Boolean,nullable=False,default=False)
    revision=Column(Integer,nullable=False,default=1)
    created_at=Column(DateTime(timezone=True),nullable=False,default=now)

class RoomParticipant(Base):
    __tablename__='teacher_room_participants'
    id=Column(UUID(as_uuid=True),primary_key=True,default=uuid.uuid4)
    room_id=Column(UUID(as_uuid=True),ForeignKey('teacher_live_rooms.id'),nullable=False,index=True)
    display_name=Column(String(100),nullable=False)
    user_id=Column(UUID(as_uuid=True),ForeignKey('users.id'))
    token_hash=Column(String(64),nullable=False,unique=True)
    status=Column(String(20),nullable=False,default='PENDING')
    created_at=Column(DateTime(timezone=True),nullable=False,default=now)
    __table_args__=(Index('uq_teacher_room_student','room_id','user_id',unique=True,postgresql_where=text('user_id IS NOT NULL')),)

class RoomAnswer(Base):
    __tablename__='teacher_room_answers'
    id=Column(UUID(as_uuid=True),primary_key=True,default=uuid.uuid4)
    participant_id=Column(UUID(as_uuid=True),ForeignKey('teacher_room_participants.id'),nullable=False)
    question_id=Column(String(64),nullable=False)
    answer=Column(String(2000),nullable=False)
    created_at=Column(DateTime(timezone=True),nullable=False,default=now)
    __table_args__=(UniqueConstraint('participant_id','question_id'),)
