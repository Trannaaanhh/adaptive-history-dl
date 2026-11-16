"""Versioned video progress and repeatable self-study quizzes."""
from alembic import op
import sqlalchemy as sa
revision='0036_learning_path'
down_revision='0035_document_cloud_storage'
branch_labels=None
depends_on=None

def upgrade():
    op.execute("ALTER TABLE library_progress ADD COLUMN learning_state jsonb NOT NULL DEFAULT '{}'::jsonb")
    op.execute("""CREATE TABLE library_quiz_attempts (
        id uuid PRIMARY KEY, student_id uuid NOT NULL REFERENCES users(id),
        document_id uuid NOT NULL REFERENCES teaching_documents(id), version varchar(100) NOT NULL,
        activity_id varchar(60) NOT NULL, snapshot jsonb NOT NULL, answers jsonb NOT NULL DEFAULT '{}',
        result jsonb, created_at timestamptz NOT NULL DEFAULT now(), submitted_at timestamptz)""")
    op.execute("CREATE INDEX ix_library_quiz_history ON library_quiz_attempts(student_id,document_id,version,activity_id,created_at DESC)")
    op.execute("CREATE UNIQUE INDEX ix_library_quiz_active ON library_quiz_attempts(student_id,document_id,version,activity_id) WHERE submitted_at IS NULL")

def downgrade():
    if op.get_bind().execute(sa.text("SELECT EXISTS(SELECT 1 FROM library_quiz_attempts) OR EXISTS(SELECT 1 FROM library_progress WHERE learning_state <> '{}'::jsonb)")).scalar():
        raise RuntimeError('Export learning progress before removing this migration')
    op.drop_table('library_quiz_attempts')
    op.drop_column('library_progress','learning_state')
