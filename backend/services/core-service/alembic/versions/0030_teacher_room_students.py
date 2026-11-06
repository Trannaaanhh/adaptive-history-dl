"""Explicit authenticated student participation; existing guests stay anonymous."""
from alembic import op
revision='0030_teacher_room_students'
down_revision='0029_teacher_schedule'
branch_labels=None
depends_on=None
def upgrade():
    op.execute('ALTER TABLE teacher_room_participants ADD COLUMN user_id uuid REFERENCES users(id)')
    op.execute('CREATE UNIQUE INDEX uq_teacher_room_student ON teacher_room_participants(room_id,user_id) WHERE user_id IS NOT NULL')
def downgrade():raise RuntimeError('A reviewed data-preserving rollback is required')
