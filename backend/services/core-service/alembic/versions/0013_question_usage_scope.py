"""Preserve legacy content and keep new classroom questions private."""
from alembic import op
import sqlalchemy as sa
revision='0013_question_usage_scope'
down_revision='0012_school_workspaces'
branch_labels=None
depends_on=None
def upgrade():
    op.add_column('questions',sa.Column('usage_scope',sa.String(24),nullable=False,server_default='LEGACY'))
    op.create_check_constraint('ck_question_usage_scope','questions',"usage_scope IN ('LEGACY','CLASS_PRIVATE','DEPARTMENT')")
def downgrade():
    raise RuntimeError('Restore a reviewed backup; removing scope can disclose classroom questions.')
