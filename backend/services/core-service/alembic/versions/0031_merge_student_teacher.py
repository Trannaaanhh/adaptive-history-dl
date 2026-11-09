"""Merge student campaign preview image head and teacher workspace heads."""

from alembic import op


revision = '0031_merge_student_teacher'
down_revision = ('0026_campaign_preview_image', '0030_teacher_room_students')
branch_labels = None
depends_on = None


def upgrade():
    pass


def downgrade():
    raise RuntimeError('Downgrade is disabled to preserve historical application data.')
