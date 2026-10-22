"""Add auth fields to databases created before email verification was added.

Existing accounts predate verification, so mark them verified while keeping
newly registered accounts unverified until they complete the OTP flow.
"""

from alembic import op
from sqlalchemy import text


revision = "0002_auth_existing_users"
down_revision = "0001_week3"
branch_labels = None
depends_on = None


def upgrade():
    connection = op.get_bind()
    columns = set(connection.execute(text("""
        SELECT column_name FROM information_schema.columns
        WHERE table_schema = 'public' AND table_name = 'users'
    """)).scalars())

    if "is_verified" not in columns:
        # This default backfills existing users. New registrations use FALSE.
        connection.exec_driver_sql(
            "ALTER TABLE users ADD COLUMN is_verified BOOLEAN DEFAULT TRUE"
        )
        connection.exec_driver_sql(
            "ALTER TABLE users ALTER COLUMN is_verified SET DEFAULT FALSE"
        )

    if "permissions" not in columns:
        connection.exec_driver_sql(
            "ALTER TABLE users ADD COLUMN permissions JSONB DEFAULT '{}'::jsonb"
        )

    connection.exec_driver_sql("""
        CREATE TABLE IF NOT EXISTS user_verification_codes (
            id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
            user_id UUID NOT NULL REFERENCES users(id) ON DELETE CASCADE,
            code VARCHAR(10) NOT NULL,
            type VARCHAR(20) DEFAULT 'REGISTER_OTP'
                CHECK (type IN ('REGISTER_OTP', 'RESET_PASSWORD')),
            expires_at TIMESTAMPTZ NOT NULL,
            is_used BOOLEAN DEFAULT FALSE,
            created_at TIMESTAMPTZ DEFAULT NOW()
        )
    """)
    connection.exec_driver_sql(
        "CREATE INDEX IF NOT EXISTS idx_verification_user "
        "ON user_verification_codes(user_id)"
    )
    connection.exec_driver_sql(
        "CREATE INDEX IF NOT EXISTS idx_verification_code "
        "ON user_verification_codes(code)"
    )


def downgrade():
    raise RuntimeError("Auth migration downgrade is disabled to protect existing data.")
