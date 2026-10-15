"""Protect topic media rows from cascading topic deletes."""
from alembic import op

revision = "0003_topic_media_restrict"
down_revision = "0002_content_graph_contract"
branch_labels = None
depends_on = None


def upgrade():
    op.drop_constraint("topic_multimedia_topic_id_fkey", "topic_multimedia", type_="foreignkey")
    op.create_foreign_key(
        "fk_topic_multimedia_topic_restrict",
        "topic_multimedia",
        "historical_topics",
        ["topic_id"],
        ["id"],
        ondelete="RESTRICT",
    )


def downgrade():
    raise RuntimeError("Module 2 migrations are forward-only to protect existing content.")
