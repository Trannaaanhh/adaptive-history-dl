"""Persist who reviewed content and their reason."""
from alembic import op
import sqlalchemy as sa

revision = '0009_content_review_audit'
down_revision = '0008_publication_gate'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('content_reviews',
        sa.Column('id',sa.UUID(),primary_key=True),
        sa.Column('entity_type',sa.String(20),nullable=False),
        sa.Column('entity_id',sa.UUID(),nullable=False),
        sa.Column('reviewer_id',sa.UUID(),sa.ForeignKey('users.id'),nullable=False),
        sa.Column('decision',sa.String(24),nullable=False),
        sa.Column('note',sa.Text(),nullable=False),
        sa.Column('created_at',sa.DateTime(timezone=True),nullable=False))
    op.create_index('ix_content_reviews_entity_id','content_reviews',['entity_id'])


def downgrade():
    raise RuntimeError('Review audit records must be retained. Restore a reviewed backup.')
