"""School onboarding and scoped teaching assignments (phase one)."""
import uuid
from sqlalchemy import Column, String, Text, Boolean, DateTime, ForeignKey, UniqueConstraint, Index, Integer, text
from sqlalchemy.dialects.postgresql import UUID, JSONB
from sqlalchemy.sql import func
from src.core.database import Base

class TeacherRoleRequest(Base):
    __tablename__='teacher_role_requests'
    id=Column(UUID(as_uuid=True),primary_key=True,default=uuid.uuid4)
    user_id=Column(UUID(as_uuid=True),ForeignKey('users.id'),nullable=False,unique=True)
    school_name=Column(String(200),nullable=False)
    introduction=Column(Text,nullable=False,default='')
    status=Column(String(20),nullable=False,default='PENDING')
    review_note=Column(Text)
    reviewed_by=Column(UUID(as_uuid=True),ForeignKey('users.id'))
    reviewed_at=Column(DateTime(timezone=True))
    created_at=Column(DateTime(timezone=True),server_default=func.now(),nullable=False)

class ClassJoinRequest(Base):
    __tablename__='class_join_requests'
    id=Column(UUID(as_uuid=True),primary_key=True,default=uuid.uuid4)
    student_id=Column(UUID(as_uuid=True),ForeignKey('users.id'),nullable=False)
    classroom_id=Column(UUID(as_uuid=True),ForeignKey('classrooms.id'),nullable=False)
    status=Column(String(20),nullable=False,default='PENDING')
    review_note=Column(Text)
    reviewed_by=Column(UUID(as_uuid=True),ForeignKey('users.id'))
    reviewed_at=Column(DateTime(timezone=True))
    created_at=Column(DateTime(timezone=True),server_default=func.now(),nullable=False)
    __table_args__=(UniqueConstraint('student_id','classroom_id'),)

class StaffAssignment(Base):
    __tablename__='staff_assignments'
    id=Column(UUID(as_uuid=True),primary_key=True,default=uuid.uuid4)
    user_id=Column(UUID(as_uuid=True),ForeignKey('users.id'),nullable=False)
    classroom_id=Column(UUID(as_uuid=True),ForeignKey('classrooms.id'),nullable=False)
    role_scope=Column(String(40),nullable=False,default='SUBJECT_TEACHER')
    subject_code=Column(String(30),nullable=False,default='HISTORY')
    academic_year=Column(String(20),nullable=False)
    is_active=Column(Boolean,nullable=False,default=True)
    created_at=Column(DateTime(timezone=True),server_default=func.now(),nullable=False)
    __table_args__=(Index('uq_active_history_assignment','classroom_id','academic_year','subject_code','role_scope',unique=True,postgresql_where=text('is_active')),)

class ParentLinkPin(Base):
    __tablename__='student_link_pins'
    student_id=Column(UUID(as_uuid=True),ForeignKey('users.id'),primary_key=True)
    code=Column(String(40),nullable=False,unique=True)
    pin_hash=Column(String(255),nullable=False)
    expires_at=Column(DateTime(timezone=True),nullable=False)
    used_at=Column(DateTime(timezone=True))

class ParentLink(Base):
    __tablename__='parent_student_links'
    id=Column(UUID(as_uuid=True),primary_key=True,default=uuid.uuid4)
    parent_id=Column(UUID(as_uuid=True),ForeignKey('users.id'),nullable=False)
    student_id=Column(UUID(as_uuid=True),ForeignKey('users.id'),nullable=False)
    classroom_id=Column(UUID(as_uuid=True),ForeignKey('classrooms.id'),nullable=False)
    relationship=Column(String(30),nullable=False)
    status=Column(String(20),nullable=False,default='PENDING')
    review_note=Column(Text)
    reviewed_by=Column(UUID(as_uuid=True),ForeignKey('users.id'))
    created_at=Column(DateTime(timezone=True),server_default=func.now(),nullable=False)
    __table_args__=(UniqueConstraint('parent_id','student_id'),)

class SchoolNotice(Base):
    __tablename__='school_notices'
    id=Column(UUID(as_uuid=True),primary_key=True,default=uuid.uuid4)
    classroom_id=Column(UUID(as_uuid=True),ForeignKey('classrooms.id'),nullable=False)
    author_id=Column(UUID(as_uuid=True),ForeignKey('users.id'),nullable=False)
    student_id=Column(UUID(as_uuid=True),ForeignKey('users.id'))
    title=Column(String(200),nullable=False)
    body=Column(Text,nullable=False)
    target_student_ids=Column(JSONB)  # NULL preserves legacy single/all-class notices.
    request_id=Column(UUID(as_uuid=True))
    email_requested=Column(Boolean,nullable=False,default=False,server_default='false')
    created_at=Column(DateTime(timezone=True),server_default=func.now(),nullable=False)
    __table_args__=(UniqueConstraint('author_id','request_id',name='uq_school_notice_request'),)

class PeerReview(Base):
    __tablename__='question_peer_reviews'
    id=Column(UUID(as_uuid=True),primary_key=True,default=uuid.uuid4)
    draft_id=Column(UUID(as_uuid=True),ForeignKey('quiz_drafts.id'),nullable=False)
    classroom_id=Column(UUID(as_uuid=True),ForeignKey('classrooms.id'),nullable=False)
    owner_id=Column(UUID(as_uuid=True),ForeignKey('users.id'),nullable=False)
    snapshot=Column(JSONB,nullable=False)
    fingerprint=Column(String(64),nullable=False)
    status=Column(String(24),nullable=False,default='PENDING')
    review_note=Column(Text)
    reviewer_id=Column(UUID(as_uuid=True),ForeignKey('users.id'))
    reviewed_at=Column(DateTime(timezone=True))
    created_at=Column(DateTime(timezone=True),server_default=func.now(),nullable=False)
    __table_args__=(UniqueConstraint('draft_id','classroom_id','fingerprint'),)

class LinkAttempt(Base):
    __tablename__='parent_link_attempts'
    user_id=Column(UUID(as_uuid=True),ForeignKey('users.id'),primary_key=True)
    failures=Column(Integer,nullable=False,default=0)
    window_at=Column(DateTime(timezone=True),server_default=func.now(),nullable=False)
