"""Make publication an explicit gate for questions and uploaded sources."""
from alembic import op
import sqlalchemy as sa

revision = '0008_publication_gate'
down_revision = '0007_cat_curriculum_context'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('questions', sa.Column('review_status', sa.String(24), nullable=False, server_default='PENDING'))
    op.add_column('questions', sa.Column('created_by', sa.UUID(), nullable=True))
    op.create_foreign_key('fk_questions_created_by', 'questions', 'users', ['created_by'], ['id'])
    op.add_column('teaching_documents', sa.Column('source_url', sa.Text(), nullable=True))
    op.add_column('teaching_documents', sa.Column('usage_rights', sa.String(200), nullable=True))
    op.create_index('ix_questions_review_active', 'questions', ['review_status', 'is_active'])


def downgrade():
    raise RuntimeError('Restore from a reviewed backup; publication history must be preserved.')
