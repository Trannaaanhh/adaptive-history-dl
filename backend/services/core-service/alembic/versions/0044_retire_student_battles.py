"""Retire the two tables dedicated to student quiz battles."""

from alembic import op
from sqlalchemy import text

revision = "0044_retire_student_battles"
down_revision = "0043_retire_essay_grade_audit"
branch_labels = None
depends_on = None


def upgrade():
    connection = op.get_bind()
    op.execute("SET LOCAL lock_timeout = '5s'")
    op.execute("LOCK TABLE public.quiz_battles, public.battle_ratings IN ACCESS EXCLUSIVE MODE")
    has_history = connection.scalar(text("""
        SELECT EXISTS (SELECT 1 FROM public.quiz_battles)
            OR EXISTS (SELECT 1 FROM public.battle_ratings)
    """))
    if has_history:
        raise RuntimeError("Student battle tables contain history. Archive it before retiring the tables.")
    op.execute("DROP TABLE public.quiz_battles, public.battle_ratings RESTRICT")


def downgrade():
    raise RuntimeError("Restore student battle tables from the pre-migration backup.")
