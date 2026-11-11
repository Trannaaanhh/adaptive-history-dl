"""Workspace inbox uniqueness and explicit family notice recipients/email outbox."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql
revision = '0033_workspace_notices'
down_revision = '0032_merge_visual_cloud_storage'
branch_labels = None
depends_on = None

def upgrade():
    op.add_column('school_notices', sa.Column('target_student_ids', postgresql.JSONB()))
    op.add_column('school_notices', sa.Column('request_id', postgresql.UUID(as_uuid=True)))
    op.add_column('school_notices', sa.Column('email_requested', sa.Boolean(), nullable=False, server_default='false'))
    op.create_unique_constraint('uq_school_notice_request','school_notices',['author_id','request_id'])
    for table,name in [('notifications','uq_notification_recipient_event'),('notification_deliveries','uq_notification_delivery_event')]:
        op.drop_constraint(name,table,type_='unique')
        op.create_unique_constraint(name,table,['recipient_id','event_key','workspace'])
    op.create_table('family_email_deliveries',
        sa.Column('id',postgresql.UUID(as_uuid=True),primary_key=True),
        sa.Column('event_key',sa.String(200),nullable=False),
        sa.Column('recipient_id',postgresql.UUID(as_uuid=True),sa.ForeignKey('users.id'),nullable=False),
        sa.Column('email',sa.String(100),nullable=False),
        sa.Column('entity_type',sa.String(30),nullable=False),
        sa.Column('entity_id',postgresql.UUID(as_uuid=True),nullable=False),
        sa.Column('expected_status',sa.String(30)),
        sa.Column('title',sa.String(200),nullable=False),sa.Column('body',sa.Text(),nullable=False),
        sa.Column('status',sa.String(24),nullable=False,server_default='PENDING'),
        sa.Column('attempts',sa.Integer(),nullable=False,server_default='0'),
        sa.Column('next_attempt_at',sa.DateTime(timezone=True),nullable=False,server_default=sa.func.now()),
        sa.Column('claimed_at',sa.DateTime(timezone=True)),sa.Column('provider_id',sa.String(255)),
        sa.Column('error_code',sa.String(50)),
        sa.Column('created_at',sa.DateTime(timezone=True),nullable=False,server_default=sa.func.now()),
        sa.UniqueConstraint('event_key','email',name='uq_family_email_event'))

def downgrade():
    raise RuntimeError('Restore a verified backup instead; recipient/audit data must be preserved.')
