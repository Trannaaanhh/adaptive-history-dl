"""Persist the source entered in the existing topic editor; preserve all current rows."""
from alembic import op
import sqlalchemy as sa

revision = '0046_topic_source_reference'
down_revision = '0045_chat_session_preferences'
branch_labels = None
depends_on = None


def upgrade():
    columns={column['name'] for column in sa.inspect(op.get_bind()).get_columns('historical_topics')}
    if 'source_reference' not in columns:
        op.add_column('historical_topics',sa.Column('source_reference',sa.String(2000),nullable=True))


def downgrade():
    raise RuntimeError('Back up topic sources before a rollback that removes stored references.')
