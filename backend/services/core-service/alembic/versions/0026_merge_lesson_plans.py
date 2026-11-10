"""Merge the lesson-plan migration with the existing application heads."""
from alembic import op


revision = '0026_merge_lesson_plans'
down_revision = ('0025_merge_interaction_workflows', '0024_teacher_lesson_plans')
branch_labels = None
depends_on = None


def upgrade():
    pass


def downgrade():
    raise RuntimeError('Downgrade is disabled to preserve historical application data.')
