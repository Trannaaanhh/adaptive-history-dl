"""Consolidate profile, account challenge and permission history storage."""
from alembic import op

revision = "0047_consolidate_account_storage"
down_revision = "0046_topic_source_reference"
branch_labels = None
depends_on = None


def upgrade():
    op.execute("SET LOCAL lock_timeout = '10s'")
    op.execute("""
        LOCK TABLE user_profiles, users, registration_challenges, password_reset_challenges,
                   role_feature_audit, workspace_feature_grant_audit IN ACCESS EXCLUSIVE MODE
    """)
    op.execute("ALTER TABLE users ADD COLUMN profile_data jsonb, ADD COLUMN profile_updated_at timestamptz")
    op.execute("""
        UPDATE users u SET profile_data=p.data, profile_updated_at=p.updated_at
        FROM user_profiles p WHERE p.user_id=u.id
    """)
    op.drop_table("user_profiles")

    op.execute("ALTER TABLE registration_challenges RENAME TO account_challenges")
    op.execute("""
        ALTER TABLE account_challenges DROP CONSTRAINT registration_challenges_pkey,
          ADD COLUMN purpose text NOT NULL DEFAULT 'REGISTER_OTP'
    """)
    op.execute("""
        ALTER TABLE account_challenges ALTER COLUMN purpose DROP DEFAULT,
          ADD PRIMARY KEY (user_id, purpose),
          ADD CHECK (purpose IN ('REGISTER_OTP', 'RESET_PASSWORD'))
    """)
    op.execute("""
        INSERT INTO account_challenges (user_id,digest,expires_at,issued_at,attempts,used,purpose)
        SELECT user_id,digest,expires_at,issued_at,attempts,used,'RESET_PASSWORD'
        FROM password_reset_challenges
    """)
    op.drop_table("password_reset_challenges")

    op.execute("ALTER TABLE role_feature_audit RENAME TO permission_history")
    op.execute("ALTER TABLE permission_history RENAME COLUMN before_rules TO before_value")
    op.execute("ALTER TABLE permission_history RENAME COLUMN after_rules TO after_value")
    op.execute("""
        ALTER TABLE permission_history DROP CONSTRAINT role_feature_audit_pkey,
          ADD COLUMN kind text NOT NULL DEFAULT 'POLICY',
          ADD COLUMN user_id uuid REFERENCES users(id), ADD COLUMN workspace varchar(40),
          ADD COLUMN feature varchar(40), ADD COLUMN revision integer
    """)
    op.execute("""
        ALTER TABLE permission_history ALTER COLUMN kind DROP DEFAULT, ADD PRIMARY KEY(kind,id),
          ADD CHECK ((kind='POLICY' AND user_id IS NULL AND workspace IS NULL AND feature IS NULL AND revision IS NULL)
            OR (kind='SCOPE' AND user_id IS NOT NULL AND workspace IS NOT NULL AND feature IS NOT NULL
                AND revision IS NOT NULL AND actor_id IS NOT NULL))
    """)
    op.execute("""
        INSERT INTO permission_history(kind,id,user_id,workspace,feature,revision,actor_id,before_value,after_value,created_at)
        SELECT 'SCOPE',id,user_id,workspace,feature,revision,actor_id,before_scopes,after_scopes,created_at
        FROM workspace_feature_grant_audit
    """)
    op.execute("""
        SELECT setval(pg_get_serial_sequence('permission_history','id'),
            greatest((SELECT last_value FROM role_feature_audit_id_seq),
                     (SELECT last_value FROM workspace_feature_grant_audit_id_seq),
                     coalesce(max(id),1)),true) FROM permission_history
    """)
    op.drop_table("workspace_feature_grant_audit")


def downgrade():
    op.execute("SET LOCAL lock_timeout = '10s'")
    op.execute("LOCK TABLE users, account_challenges, permission_history IN ACCESS EXCLUSIVE MODE")
    op.execute("""
        CREATE TABLE user_profiles(user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
            data jsonb NOT NULL DEFAULT '{}', updated_at timestamptz NOT NULL DEFAULT now())
    """)
    op.execute("""
        INSERT INTO user_profiles SELECT id,profile_data,profile_updated_at FROM users WHERE profile_data IS NOT NULL
    """)
    op.execute("ALTER TABLE users DROP COLUMN profile_data, DROP COLUMN profile_updated_at")
    op.execute("""
        CREATE TABLE password_reset_challenges(user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,
            digest varchar(64) NOT NULL,expires_at timestamptz NOT NULL,issued_at timestamptz NOT NULL DEFAULT now(),
            attempts integer NOT NULL DEFAULT 0,used boolean NOT NULL DEFAULT false)
    """)
    op.execute("""
        INSERT INTO password_reset_challenges SELECT user_id,digest,expires_at,issued_at,attempts,used
        FROM account_challenges WHERE purpose='RESET_PASSWORD'
    """)
    op.execute("DELETE FROM account_challenges WHERE purpose='RESET_PASSWORD'")
    op.execute("ALTER TABLE account_challenges DROP COLUMN purpose")
    op.execute("ALTER TABLE account_challenges RENAME TO registration_challenges")
    op.execute("ALTER TABLE registration_challenges ADD PRIMARY KEY(user_id)")
    op.execute("""
        CREATE TABLE workspace_feature_grant_audit(
            id bigserial PRIMARY KEY,user_id uuid NOT NULL REFERENCES users(id), workspace varchar(40) NOT NULL,
            feature varchar(40) NOT NULL,revision integer NOT NULL,actor_id uuid NOT NULL REFERENCES users(id),
            before_scopes jsonb NOT NULL,after_scopes jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now())
    """)
    op.execute("""
        INSERT INTO workspace_feature_grant_audit SELECT id,user_id,workspace,feature,revision,actor_id,
            before_value,after_value,created_at FROM permission_history WHERE kind='SCOPE'
    """)
    op.execute("SELECT setval('workspace_feature_grant_audit_id_seq',(SELECT last_value FROM role_feature_audit_id_seq),true)")
    op.execute("DELETE FROM permission_history WHERE kind='SCOPE'")
    op.execute("ALTER TABLE permission_history DROP COLUMN kind,DROP COLUMN user_id,DROP COLUMN workspace,DROP COLUMN feature,DROP COLUMN revision")
    op.execute("ALTER TABLE permission_history RENAME TO role_feature_audit")
    op.execute("ALTER TABLE role_feature_audit RENAME COLUMN before_value TO before_rules")
    op.execute("ALTER TABLE role_feature_audit RENAME COLUMN after_value TO after_rules")
    op.execute("ALTER TABLE role_feature_audit ADD PRIMARY KEY(id)")

