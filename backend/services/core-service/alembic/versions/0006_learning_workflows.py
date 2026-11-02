"""Add document review, reading and quiz workflows without seeding content."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import UUID, JSONB
revision = '0006_learning_workflows'
down_revision = '0005_interaction_encoding'
branch_labels = None
depends_on = None

def upgrade():
    # Freeze this revision's schema. Runtime models include columns/FKs added by
    # 0008, 0012 and 0021, whose dependencies do not exist at revision 0006.
    op.create_table('teaching_documents',
        sa.Column('id', UUID(), primary_key=True),
        sa.Column('owner_id', UUID(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('topic_id', UUID(), sa.ForeignKey('historical_topics.id'), nullable=False),
        sa.Column('title', sa.String(200), nullable=False),
        sa.Column('grade', sa.Integer(), nullable=False),
        sa.Column('textbook', sa.String(120), nullable=False),
        sa.Column('filename', sa.String(255), nullable=False),
        sa.Column('sha256', sa.String(64), nullable=False),
        sa.Column('file_bytes', sa.LargeBinary(), nullable=False),
        sa.Column('text', sa.Text(), nullable=False),
        sa.Column('chunks', JSONB(), nullable=False),
        sa.Column('status', sa.String(20), nullable=False),
        sa.Column('review_note', sa.Text()),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False))
    op.create_index('ix_teaching_documents_owner_id', 'teaching_documents', ['owner_id'])
    op.create_table('quiz_drafts',
        sa.Column('id', UUID(), primary_key=True),
        sa.Column('owner_id', UUID(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('document_ids', JSONB(), nullable=False),
        sa.Column('questions', JSONB(), nullable=False),
        sa.Column('configuration', JSONB(), nullable=False),
        sa.Column('model_version', sa.String(200)),
        sa.Column('saved_question_ids', JSONB(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False))
    op.create_index('ix_quiz_drafts_owner_id', 'quiz_drafts', ['owner_id'])
    op.create_table('question_provenance',
        sa.Column('question_id', UUID(), sa.ForeignKey('questions.id', ondelete='CASCADE'), primary_key=True),
        sa.Column('document_id', UUID(), sa.ForeignKey('teaching_documents.id')),
        sa.Column('owner_id', UUID(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('grade', sa.Integer(), nullable=False),
        sa.Column('textbook', sa.String(120), nullable=False),
        sa.Column('cognitive_level', sa.String(30), nullable=False),
        sa.Column('source_quote', sa.Text(), nullable=False),
        sa.Column('chunk_id', sa.String(40)))
    op.create_table('reading_highlights',
        sa.Column('id', UUID(), primary_key=True),
        sa.Column('student_id', UUID(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('document_id', UUID(), sa.ForeignKey('teaching_documents.id'), nullable=False),
        sa.Column('note_id', UUID(), sa.ForeignKey('student_notebook_notes.id', ondelete='CASCADE'), nullable=False),
        sa.Column('start_offset', sa.Integer(), nullable=False),
        sa.Column('end_offset', sa.Integer(), nullable=False),
        sa.Column('quote', sa.Text(), nullable=False),
        sa.Column('color', sa.String(10), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False))
    op.create_index('ix_reading_highlights_student_id', 'reading_highlights', ['student_id'])
    op.create_table('study_flashcards',
        sa.Column('id', UUID(), primary_key=True),
        sa.Column('student_id', UUID(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('note_id', UUID(), sa.ForeignKey('student_notebook_notes.id', ondelete='CASCADE'), nullable=False),
        sa.Column('front', sa.Text(), nullable=False),
        sa.Column('back', sa.Text(), nullable=False),
        sa.Column('step', sa.Integer(), nullable=False),
        sa.Column('due_at', sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint('student_id', 'note_id'))
    op.create_table('assignment_quizzes',
        sa.Column('assignment_id', UUID(), sa.ForeignKey('learning_assignments.id', ondelete='CASCADE'), primary_key=True),
        sa.Column('questions', JSONB(), nullable=False))
    op.create_table('assignment_answers',
        sa.Column('id', UUID(), primary_key=True),
        sa.Column('assignment_id', UUID(), sa.ForeignKey('learning_assignments.id', ondelete='CASCADE'), nullable=False),
        sa.Column('student_id', UUID(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('answers', JSONB(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False),
        sa.UniqueConstraint('assignment_id', 'student_id'))
    op.create_table('quiz_battles',
        sa.Column('id', UUID(), primary_key=True),
        sa.Column('code', sa.String(12), nullable=False, unique=True),
        sa.Column('owner_id', UUID(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('opponent_id', UUID(), sa.ForeignKey('users.id')),
        sa.Column('mode', sa.String(10), nullable=False),
        sa.Column('status', sa.String(20), nullable=False),
        sa.Column('configuration', JSONB(), nullable=False),
        sa.Column('questions', JSONB(), nullable=False),
        sa.Column('answers', JSONB(), nullable=False),
        sa.Column('started_at', sa.DateTime(timezone=True)),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False))
    op.create_table('battle_ratings',
        sa.Column('student_id', UUID(), sa.ForeignKey('users.id'), primary_key=True),
        sa.Column('points', sa.Integer(), nullable=False),
        sa.Column('wins', sa.Integer(), nullable=False))
    op.create_table('campaign_events',
        sa.Column('id', UUID(), primary_key=True),
        sa.Column('topic_id', UUID(), sa.ForeignKey('historical_topics.id'), nullable=False),
        sa.Column('owner_id', UUID(), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('title', sa.String(200), nullable=False),
        sa.Column('date', sa.String(10), nullable=False),
        sa.Column('description', sa.Text(), nullable=False),
        sa.Column('source_url', sa.Text(), nullable=False),
        sa.Column('geometry', JSONB(), nullable=False),
        sa.Column('status', sa.String(20), nullable=False))
    op.create_check_constraint('ck_document_grade', 'teaching_documents', 'grade BETWEEN 6 AND 12')
    op.create_check_constraint('ck_question_grade', 'question_provenance', 'grade BETWEEN 6 AND 12')
    op.create_check_constraint('ck_highlight_offsets', 'reading_highlights', 'start_offset >= 0 AND end_offset > start_offset')

def downgrade():
    raise RuntimeError('Destructive downgrade is disabled; restore a reviewed backup instead.')
