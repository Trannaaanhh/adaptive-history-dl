"""Optional email and hashed registration challenges."""
from alembic import op
revision='0019_registration_channels'
down_revision='0018_onboarding_reset'
branch_labels=None
depends_on=None
def upgrade():
    op.execute('ALTER TABLE users ALTER COLUMN email DROP NOT NULL')
    op.execute('CREATE TABLE registration_challenges(user_id uuid PRIMARY KEY REFERENCES users(id) ON DELETE CASCADE,digest varchar(64) NOT NULL,expires_at timestamptz NOT NULL,issued_at timestamptz NOT NULL DEFAULT now(),attempts integer NOT NULL DEFAULT 0,used boolean NOT NULL DEFAULT false)')
def downgrade():
    raise RuntimeError('Review phone-only accounts before rollback')
