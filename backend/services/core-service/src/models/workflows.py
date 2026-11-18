"""Persistent workflow data; no demo content is created by this module."""
import uuid
from datetime import datetime, timezone
from sqlalchemy import Column, String, Integer, Text, ForeignKey, DateTime, LargeBinary, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID, JSONB
from src.core.database import Base

def now():
    return datetime.now(timezone.utc)

class TeachingDocument(Base):
    __tablename__ = 'teaching_documents'
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    owner_id = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False, index=True)
    topic_id = Column(UUID(as_uuid=True), ForeignKey('historical_topics.id'), nullable=False)
    title = Column(String(200), nullable=False)
    grade = Column(Integer, nullable=False)
    textbook = Column(String(120), nullable=False)
    filename = Column(String(255), nullable=False)
    sha256 = Column(String(64), nullable=False)
    file_bytes = Column(LargeBinary, nullable=False)
    storage_metadata = Column(JSONB, nullable=False, default=dict, server_default='{}')
    text = Column(Text, nullable=False)
    chunks = Column(JSONB, nullable=False)
    status = Column(String(20), nullable=False, default='PRIVATE')
    review_note = Column(Text, nullable=True)
    source_url = Column(Text, nullable=True)
    usage_rights = Column(String(200), nullable=True)
    created_at = Column(DateTime(timezone=True), default=now, nullable=False)

class QuizDraft(Base):
    __tablename__ = 'quiz_drafts'
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    owner_id = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False, index=True)
    document_ids = Column(JSONB, nullable=False)
    questions = Column(JSONB, nullable=False)
    configuration = Column(JSONB, nullable=False)
    model_version = Column(String(200), nullable=True)
    saved_question_ids = Column(JSONB, nullable=False, default=list)
    created_at = Column(DateTime(timezone=True), default=now, nullable=False)


class ContentReview(Base):
    __tablename__ = 'content_reviews'
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    entity_type = Column(String(20), nullable=False)
    entity_id = Column(UUID(as_uuid=True), nullable=False, index=True)
    reviewer_id = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False)
    decision = Column(String(24), nullable=False)
    note = Column(Text, nullable=False)
    created_at = Column(DateTime(timezone=True), default=now, nullable=False)

class QuestionProvenance(Base):
    __tablename__ = 'question_provenance'
    question_id = Column(UUID(as_uuid=True), ForeignKey('questions.id', ondelete='CASCADE'), primary_key=True)
    shared_review_id = Column(UUID(as_uuid=True), ForeignKey('question_peer_reviews.id'), nullable=True)
    document_id = Column(UUID(as_uuid=True), ForeignKey('teaching_documents.id'), nullable=True)
    owner_id = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False)
    grade = Column(Integer, nullable=False)
    textbook = Column(String(120), nullable=False)
    cognitive_level = Column(String(30), nullable=False)
    source_quote = Column(Text, nullable=False)
    chunk_id = Column(String(40), nullable=True)

class ReadingHighlight(Base):
    __tablename__ = 'reading_highlights'
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    student_id = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False, index=True)
    document_id = Column(UUID(as_uuid=True), ForeignKey('teaching_documents.id'), nullable=False)
    note_id = Column(UUID(as_uuid=True), ForeignKey('student_notebook_notes.id', ondelete='CASCADE'), nullable=False)
    start_offset = Column(Integer, nullable=False)
    end_offset = Column(Integer, nullable=False)
    quote = Column(Text, nullable=False)
    color = Column(String(10), nullable=False)
    created_at = Column(DateTime(timezone=True), default=now, nullable=False)

class FlashcardDeck(Base):
    __tablename__ = 'study_flashcard_decks'
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    student_id = Column(UUID(as_uuid=True), ForeignKey('users.id', ondelete='CASCADE'), nullable=False, index=True)
    title = Column(String(120), nullable=False)


class Flashcard(Base):
    __tablename__ = 'study_flashcards'
    __table_args__ = (UniqueConstraint('student_id', 'note_id'),)
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    student_id = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False)
    note_id = Column(UUID(as_uuid=True), ForeignKey('student_notebook_notes.id', ondelete='CASCADE'), nullable=False)
    deck_id = Column(UUID(as_uuid=True), ForeignKey('study_flashcard_decks.id', ondelete='SET NULL'), index=True)
    front = Column(Text, nullable=False)
    back = Column(Text, nullable=False)
    step = Column(Integer, nullable=False, default=0)
    due_at = Column(DateTime(timezone=True), nullable=False, default=now)

class AssignmentQuiz(Base):
    __tablename__ = 'assignment_quizzes'
    assignment_id = Column(UUID(as_uuid=True), ForeignKey('learning_assignments.id', ondelete='CASCADE'), primary_key=True)
    questions = Column(JSONB, nullable=False)
    duration_minutes = Column(Integer, nullable=True)

class AssignmentAnswer(Base):
    __tablename__ = 'assignment_answers'
    __table_args__ = (UniqueConstraint('assignment_id', 'student_id'),)
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    assignment_id = Column(UUID(as_uuid=True), ForeignKey('learning_assignments.id', ondelete='CASCADE'), nullable=False)
    student_id = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False)
    answers = Column(JSONB, nullable=False)
    created_at = Column(DateTime(timezone=True), default=now, nullable=False)

class QuizBattle(Base):
    __tablename__ = 'quiz_battles'
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    code = Column(String(12), nullable=False, unique=True)
    owner_id = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False)
    opponent_id = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=True)
    mode = Column(String(10), nullable=False)
    status = Column(String(20), nullable=False, default='WAITING')
    configuration = Column(JSONB, nullable=False)
    questions = Column(JSONB, nullable=False)
    answers = Column(JSONB, nullable=False, default=dict)
    started_at = Column(DateTime(timezone=True), nullable=True)
    created_at = Column(DateTime(timezone=True), default=now, nullable=False)

class BattleRating(Base):
    __tablename__ = 'battle_ratings'
    student_id = Column(UUID(as_uuid=True), ForeignKey('users.id'), primary_key=True)
    points = Column(Integer, nullable=False, default=0)
    wins = Column(Integer, nullable=False, default=0)

class CampaignEvent(Base):
    __tablename__ = 'campaign_events'
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    topic_id = Column(UUID(as_uuid=True), ForeignKey('historical_topics.id'), nullable=False)
    owner_id = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False)
    title = Column(String(200), nullable=False)
    date = Column(String(10), nullable=False)
    description = Column(Text, nullable=False)
    source_url = Column(Text, nullable=False)
    geometry = Column(JSONB, nullable=False)
    preview_image = Column(JSONB, nullable=True)
    status = Column(String(20), nullable=False, default='PENDING')
