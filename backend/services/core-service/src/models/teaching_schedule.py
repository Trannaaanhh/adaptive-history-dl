import uuid
from sqlalchemy import Column,String,Integer,Boolean,ForeignKey,Date,Time,DateTime,Text,CheckConstraint
from sqlalchemy.dialects.postgresql import UUID,JSONB
from src.core.database import Base
from src.models.lesson_plans import now
class TeachingSlot(Base):
    __tablename__='teacher_schedule_slots'
    id=Column(UUID(as_uuid=True),primary_key=True,default=uuid.uuid4)
    teacher_id=Column(UUID(as_uuid=True),ForeignKey('users.id'),nullable=False,index=True)
    classroom_id=Column(UUID(as_uuid=True),ForeignKey('classrooms.id'),nullable=False)
    title=Column(String(200),nullable=False)
    room=Column(String(100),nullable=False)
    start_date=Column(Date,nullable=False)
    end_date=Column(Date,nullable=False)
    weekday=Column(Integer,nullable=False)
    start_time=Column(Time,nullable=False)
    end_time=Column(Time,nullable=False)
    links=Column(JSONB,nullable=False,default=dict)
    excluded_dates=Column(JSONB,nullable=False,default=list)
    revision=Column(Integer,nullable=False,default=1)
    created_at=Column(DateTime(timezone=True),nullable=False,default=now)
    __table_args__=(CheckConstraint('start_date<=end_date AND start_time<end_time AND weekday>=0 AND weekday<=6'),)
class ScheduleRequest(Base):
    __tablename__='teacher_schedule_requests'
    id=Column(UUID(as_uuid=True),primary_key=True,default=uuid.uuid4)
    requester_id=Column(UUID(as_uuid=True),ForeignKey('users.id'),nullable=False,index=True)
    classroom_id=Column(UUID(as_uuid=True),ForeignKey('classrooms.id'),nullable=False)
    kind=Column(String(20),nullable=False)
    source_slot_id=Column(UUID(as_uuid=True),ForeignKey('teacher_schedule_slots.id'))
    occurrence_date=Column(Date)
    source_revision=Column(Integer)
    proposal=Column(JSONB,nullable=False)
    reason=Column(Text,nullable=False)
    status=Column(String(20),nullable=False,default='PENDING')
    revision=Column(Integer,nullable=False,default=1)
    reviewed_by=Column(UUID(as_uuid=True),ForeignKey('users.id'))
    review_note=Column(Text)
    reviewed_at=Column(DateTime(timezone=True))
    result_slot_id=Column(UUID(as_uuid=True),ForeignKey('teacher_schedule_slots.id'))
    created_at=Column(DateTime(timezone=True),nullable=False,default=now)
class TeachingHoliday(Base):
    __tablename__='teacher_schedule_holidays'
    id=Column(UUID(as_uuid=True),primary_key=True,default=uuid.uuid4)
    classroom_id=Column(UUID(as_uuid=True),ForeignKey('classrooms.id'))
    start_date=Column(Date,nullable=False)
    end_date=Column(Date,nullable=False)
    title=Column(String(200),nullable=False)
    active=Column(Boolean,nullable=False,default=True)
    revision=Column(Integer,nullable=False,default=1)
    created_by=Column(UUID(as_uuid=True),ForeignKey('users.id'),nullable=False)
    created_at=Column(DateTime(timezone=True),nullable=False,default=now)
