"""Optional sourced image for a published campaign milestone preview."""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = '0026_campaign_preview_image'
down_revision = '0025_merge_interaction_workflows'
branch_labels = None
depends_on = None


def upgrade():
    op.add_column('campaign_events', sa.Column('preview_image', postgresql.JSONB(), nullable=True))


def downgrade():
    op.drop_column('campaign_events', 'preview_image')
