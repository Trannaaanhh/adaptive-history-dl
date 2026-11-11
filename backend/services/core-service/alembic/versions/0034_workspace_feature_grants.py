"""Explicit, audited per-user workspace scopes; no automatic delegation."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = '0034_workspace_feature_grants'
down_revision = '0033_workspace_notices'
branch_labels = None
depends_on = None


def upgrade():
    op.create_table('workspace_feature_grants',
        sa.Column('user_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id'), primary_key=True),
        sa.Column('workspace', sa.String(40), primary_key=True),
        sa.Column('feature', sa.String(40), primary_key=True),
        sa.Column('scopes', postgresql.JSONB(), nullable=False, server_default='[]'),
        sa.Column('revision', sa.Integer(), nullable=False, server_default='1'),
        sa.Column('updated_by', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint("jsonb_typeof(scopes) = 'array'", name='ck_workspace_grant_scopes'))
    op.create_table('workspace_feature_grant_audit',
        sa.Column('id', sa.BigInteger(), primary_key=True, autoincrement=True),
        sa.Column('user_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('workspace', sa.String(40), nullable=False),
        sa.Column('feature', sa.String(40), nullable=False),
        sa.Column('revision', sa.Integer(), nullable=False),
        sa.Column('actor_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id'), nullable=False),
        sa.Column('before_scopes', postgresql.JSONB(), nullable=False),
        sa.Column('after_scopes', postgresql.JSONB(), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()))
    # Existing policy/defaults are intentionally unchanged. New role-feature
    # cells have no grants, hence cannot expand any account's operations.


def downgrade():
    raise RuntimeError('Preserve scope audit history; restore a verified backup instead.')
