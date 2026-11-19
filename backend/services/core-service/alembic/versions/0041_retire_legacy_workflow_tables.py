"""Retire seven unused workflow tables after confirming they are empty."""

from alembic import op
import sqlalchemy as sa

revision = "0041_retire_legacy_tables"
down_revision = "0040_merge_tools_and_retirement"
branch_labels = None
depends_on = None

TABLES = (
    "artifact_embeddings",
    "assignment_questions",
    "chat_messages",
    "chat_sessions",
    "concept_vocabulary",
    "prompt_injection_logs",
    "topic_multimedia",
)


def upgrade():
    connection = op.get_bind()
    op.execute("SET LOCAL lock_timeout = '5s'")
    qualified = ", ".join(f"public.{table}" for table in TABLES)
    op.execute(f"LOCK TABLE {qualified} IN ACCESS EXCLUSIVE MODE")
    for table in TABLES:
        if connection.scalar(sa.text(f"SELECT EXISTS (SELECT 1 FROM public.{table})")):
            raise RuntimeError(f"Cannot retire {table}: table contains records.")
    # Drop the related chat tables in the same statement. RESTRICT protects external dependencies.
    op.execute(f"DROP TABLE {qualified} RESTRICT")


def downgrade():
    raise RuntimeError("Restore the seven table definitions from the pre-migration schema backup.")
