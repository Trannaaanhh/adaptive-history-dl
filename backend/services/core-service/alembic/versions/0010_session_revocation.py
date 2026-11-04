from alembic import op
import sqlalchemy as sa
revision='0010_session_revocation'
down_revision='0009_content_review_audit'
branch_labels=None
depends_on=None

def upgrade():
    op.add_column('users',sa.Column('token_version',sa.Integer(),nullable=False,server_default='0'))

def downgrade():
    raise RuntimeError('Restore a reviewed backup to preserve session revocation state.')
