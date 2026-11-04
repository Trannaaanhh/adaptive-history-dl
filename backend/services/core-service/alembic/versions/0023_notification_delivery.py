"""Durable notification delivery intents, additive and without backfill."""
from alembic import op

revision = '0023_notification_delivery'
down_revision = '0022_notifications'
branch_labels = None
depends_on = None


def upgrade():
    op.execute("""
    CREATE TABLE notification_deliveries (
      id uuid PRIMARY KEY, recipient_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      event_key varchar(200) NOT NULL, kind varchar(40) NOT NULL,
      title varchar(200) NOT NULL, body text NOT NULL,
      entity_type varchar(40) NOT NULL, entity_id uuid NOT NULL, workspace varchar(40) NOT NULL,
      created_at timestamptz NOT NULL DEFAULT now(), delivered_at timestamptz,
      CONSTRAINT uq_notification_delivery_event UNIQUE(recipient_id,event_key));
    CREATE INDEX ix_notification_delivery_pending ON notification_deliveries(created_at,id)
      WHERE delivered_at IS NULL;
    """)


def downgrade():
    # A schema rollback must never silently discard undelivered events.
    connection = op.get_bind()
    if connection.exec_driver_sql('SELECT EXISTS(SELECT 1 FROM notification_deliveries WHERE delivered_at IS NULL)').scalar():
        raise RuntimeError('Deliver or export pending notifications before rolling back 0023.')
    op.drop_table('notification_deliveries')
