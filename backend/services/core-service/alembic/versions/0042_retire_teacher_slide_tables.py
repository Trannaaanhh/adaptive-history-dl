"""Retire teacher slide decks while preserving interactive rooms."""

import sqlalchemy as sa
from alembic import op

revision = "0042_retire_teacher_slides"
down_revision = "0041_retire_legacy_tables"
branch_labels = None
depends_on = None


def upgrade():
    connection = op.get_bind()
    op.execute("SET LOCAL lock_timeout = '5s'")
    op.execute(
        "LOCK TABLE public.teacher_live_rooms, public.teacher_slide_decks, "
        "public.teacher_slide_deck_versions IN ACCESS EXCLUSIVE MODE"
    )
    room_keys = sa.inspect(connection).get_foreign_keys("teacher_live_rooms", schema="public")
    slide_links = [
        key["name"] for key in room_keys
        if key["constrained_columns"] == ["deck_id"]
        and key["referred_table"] == "teacher_slide_decks"
        and key["referred_schema"] in (None, "public")
        and key["referred_columns"] == ["id"]
    ]
    if len(slide_links) != 1:
        raise RuntimeError("Expected one room-to-slide foreign key.")
    op.execute("UPDATE public.teacher_live_rooms SET deck_id = NULL WHERE deck_id IS NOT NULL")
    op.drop_constraint(slide_links[0], "teacher_live_rooms", schema="public", type_="foreignkey")
    # Leave the now-unused nullable column available to older room API processes.
    op.execute("DROP TABLE public.teacher_slide_deck_versions, public.teacher_slide_decks RESTRICT")


def downgrade():
    raise RuntimeError("Restore the slide archive and room links from the pre-migration backup.")
