"""Join the auth and content/CAT migration histories after branch merge."""

revision = "0005_merge_auth_content"
down_revision = ("0002_auth_existing_users", "0004_irt_cat")
branch_labels = None
depends_on = None


def upgrade():
    pass


def downgrade():
    raise RuntimeError("Migration downgrade is disabled to preserve existing data.")
