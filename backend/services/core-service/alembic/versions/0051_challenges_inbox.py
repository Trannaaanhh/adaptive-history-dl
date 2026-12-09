"""Unify legacy verification records and notification delivery state."""
from alembic import op

revision = '0051_challenges_inbox'
down_revision = '0050_reading_attempts'
branch_labels = depends_on = None


def upgrade():
    op.execute("SET LOCAL lock_timeout='10s'")
    op.execute("""LOCK TABLE account_challenges,user_verification_codes,notification_deliveries,notifications
                  IN ACCESS EXCLUSIVE MODE""")
    # Preserve even multiple historical codes for the same user. The application
    # issues only hashed challenges; old unexpired verification codes remain usable once.
    op.execute("""
        ALTER TABLE account_challenges DROP CONSTRAINT account_challenges_purpose_check,
          ADD COLUMN legacy_id uuid UNIQUE, ADD COLUMN legacy_code varchar(10),
          ADD COLUMN legacy_type varchar(20), ADD COLUMN legacy_used boolean,
          ADD COLUMN legacy_created timestamptz, ALTER COLUMN digest DROP NOT NULL,
          ADD CHECK ((purpose IN ('REGISTER_OTP','RESET_PASSWORD') AND digest IS NOT NULL
                      AND legacy_id IS NULL AND legacy_code IS NULL)
                  OR (legacy_id IS NOT NULL AND purpose='legacy/'||legacy_id::text AND legacy_code IS NOT NULL))
    """)
    op.execute("""
        INSERT INTO account_challenges(user_id,purpose,expires_at,legacy_id,legacy_code,legacy_type,legacy_used,legacy_created)
        SELECT user_id,'legacy/'||id::text,expires_at,id,code,type,is_used,created_at FROM user_verification_codes
    """)
    op.drop_table('user_verification_codes')
    op.execute("""
        CREATE VIEW user_verification_codes WITH(security_invoker=true) AS SELECT legacy_id AS id,user_id,
            legacy_code AS code,legacy_type AS type,expires_at,legacy_used AS is_used,legacy_created AS created_at
        FROM account_challenges WHERE legacy_id IS NOT NULL WITH LOCAL CHECK OPTION
    """)

    op.execute("""ALTER TABLE notifications ADD COLUMN inbox_visible boolean NOT NULL DEFAULT true,
        ADD COLUMN outbox_id uuid UNIQUE, ADD COLUMN outbox_created_at timestamptz,
        ADD COLUMN delivered_at timestamptz, ADD COLUMN outbox_payload jsonb""")
    # Match by the business deduplication key, retaining both original identities
    # and snapshots where a retry found an already-existing inbox entry.
    cols='recipient_id,event_key,kind,title,body,entity_type,entity_id,workspace'
    op.execute(f"""
        INSERT INTO notifications(id,{cols},created_at,outbox_id,outbox_created_at,delivered_at,inbox_visible,outbox_payload)
        SELECT id,{cols},created_at,id,created_at,delivered_at,false,
          jsonb_build_object('kind',kind,'title',title,'body',body,'entity_type',entity_type,'entity_id',entity_id)
        FROM notification_deliveries
        ON CONFLICT ON CONSTRAINT uq_notification_recipient_event DO UPDATE SET
           outbox_id=excluded.outbox_id,outbox_created_at=excluded.outbox_created_at,
           delivered_at=excluded.delivered_at,outbox_payload=excluded.outbox_payload
    """)
    op.drop_table('notification_deliveries')
    op.execute("""CREATE INDEX notification_outbox_pending ON notifications(outbox_created_at,outbox_id)
                  WHERE outbox_id IS NOT NULL AND delivered_at IS NULL""")
    op.execute("""
        CREATE VIEW notification_deliveries WITH(security_invoker=true) AS
        SELECT outbox_id AS id,recipient_id,event_key,coalesce(outbox_payload->>'kind',kind) AS kind,
            coalesce(outbox_payload->>'title',title) AS title,coalesce(outbox_payload->>'body',body) AS body,
            CASE WHEN outbox_payload IS NULL THEN entity_type ELSE outbox_payload->>'entity_type' END AS entity_type,
            CASE WHEN outbox_payload IS NULL THEN entity_id ELSE (outbox_payload->>'entity_id')::uuid END AS entity_id,workspace,
            outbox_created_at AS created_at,delivered_at FROM notifications WHERE outbox_id IS NOT NULL
    """)
    for role in ('anon','authenticated','PUBLIC'):
        check = 'true' if role=='PUBLIC' else f"EXISTS(SELECT FROM pg_roles WHERE rolname='{role}')"
        op.execute(f"""DO $$ BEGIN IF {check} THEN REVOKE ALL ON user_verification_codes,notification_deliveries
            FROM {role}; END IF; END $$""")


def downgrade():
    raise RuntimeError('Restore the verified pre-consolidation database backup.')

