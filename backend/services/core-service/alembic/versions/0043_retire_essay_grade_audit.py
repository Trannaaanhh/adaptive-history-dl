"""Retire the audit table dedicated to library essay grading."""

import sqlalchemy as sa
from alembic import op

revision = "0043_retire_essay_grade_audit"
down_revision = "0042_retire_teacher_slides"
branch_labels = None
depends_on = None


def upgrade():
    connection = op.get_bind()
    op.execute("SET LOCAL lock_timeout = '5s'")
    op.execute("LOCK TABLE public.library_grade_audit IN ACCESS EXCLUSIVE MODE")
    if connection.scalar(sa.text("SELECT EXISTS (SELECT 1 FROM public.library_grade_audit)")):
        raise RuntimeError("Cannot retire library_grade_audit: table contains grading history.")
    op.execute("DROP TABLE public.library_grade_audit RESTRICT")


def downgrade():
    raise RuntimeError("Restore library_grade_audit from the pre-migration schema backup.")
