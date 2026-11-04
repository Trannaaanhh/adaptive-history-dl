"""Progressive profiles and purpose-bound password recovery."""
from alembic import op
revision='0018_onboarding_reset'
down_revision='0017_library_version'
branch_labels=None
depends_on=None
def upgrade():
    op.execute("ALTER TABLE users ADD COLUMN phone_number varchar(20) UNIQUE, ADD COLUMN profile_completed boolean NOT NULL DEFAULT true")
    op.execute("CREATE TABLE user_profiles(user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE, data jsonb NOT NULL DEFAULT '{}',updated_at timestamptz NOT NULL DEFAULT now())")
    op.execute("CREATE TABLE password_reset_challenges(user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,digest varchar(64) NOT NULL,expires_at timestamptz NOT NULL,issued_at timestamptz NOT NULL DEFAULT now(),attempts integer NOT NULL DEFAULT 0,used boolean NOT NULL DEFAULT false)")
def downgrade():
    raise RuntimeError('Export profiles before a reviewed rollback')
