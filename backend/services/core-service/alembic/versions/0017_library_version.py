"""Bind CAT completion to the reviewed library version."""
from alembic import op
revision='0017_library_version'
down_revision='0016_library_workspace'
branch_labels=None
depends_on=None
def upgrade():
    op.execute("ALTER TABLE cat_sessions ADD COLUMN IF NOT EXISTS library_version varchar(100)")
    op.execute("ALTER TABLE library_marks DROP CONSTRAINT IF EXISTS library_marks_note_id_fkey")
    op.execute("ALTER TABLE library_marks ADD CONSTRAINT library_marks_note_id_fkey FOREIGN KEY(note_id) REFERENCES student_notebook_notes(id) ON DELETE CASCADE")
def downgrade():
    raise RuntimeError('Export learner records before a reviewed rollback.')
