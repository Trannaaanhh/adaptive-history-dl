"""Transactional personal inbox; additive, no seed or data backfill."""
from alembic import op

revision = '0022_notifications'
down_revision = '0021_assistant_realtime'
branch_labels = None
depends_on = None


def upgrade():
    op.execute("""
    CREATE TABLE notifications (
      id uuid PRIMARY KEY, recipient_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      event_key varchar(200) NOT NULL, kind varchar(40) NOT NULL,
      title varchar(200) NOT NULL, body text NOT NULL,
      entity_type varchar(40) NOT NULL, entity_id uuid NOT NULL, workspace varchar(40) NOT NULL,
      read_at timestamptz, created_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT uq_notification_recipient_event UNIQUE(recipient_id,event_key));
    CREATE INDEX ix_notifications_inbox ON notifications(recipient_id,created_at DESC,id DESC);
    CREATE INDEX ix_notifications_unread ON notifications(recipient_id) WHERE read_at IS NULL;
    """)


def downgrade():
    op.drop_table('notifications')
