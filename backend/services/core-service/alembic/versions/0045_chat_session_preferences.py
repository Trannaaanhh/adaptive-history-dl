"""Store chat titles and pins on their owning session."""
from alembic import op
import sqlalchemy as sa

revision = "0045_chat_session_preferences"
down_revision = "0044_retire_student_battles"
branch_labels = None
depends_on = None

def upgrade():
    columns = {c["name"] for c in sa.inspect(op.get_bind()).get_columns("assistant_sessions")}
    if "custom_title" not in columns:
        op.add_column("assistant_sessions", sa.Column("custom_title", sa.String(96)))
    if "pinned" not in columns:
        op.add_column("assistant_sessions", sa.Column("pinned", sa.Boolean(), nullable=False, server_default=sa.false()))

def downgrade():
    op.drop_column("assistant_sessions", "pinned")
    op.drop_column("assistant_sessions", "custom_title")
