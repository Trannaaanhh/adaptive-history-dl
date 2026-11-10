"""Merge teacher/student workspace and visual cloud storage heads."""

revision = '0032_merge_visual_cloud_storage'
down_revision = ('0031_merge_student_teacher', '0026_visual_cloud_storage')
branch_labels = None
depends_on = None


def upgrade():
    pass


def downgrade():
    raise RuntimeError('Downgrade is disabled to preserve historical application data.')
