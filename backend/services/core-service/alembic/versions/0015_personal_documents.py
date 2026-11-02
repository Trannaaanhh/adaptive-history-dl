"""Private learner copies; published sources remain immutable."""
from alembic import op
revision='0015_personal_documents'
down_revision='0014_catalog_permissions'
branch_labels=None
depends_on=None
def upgrade():
    op.execute('''CREATE TABLE personal_documents (
      student_id uuid REFERENCES users(id) ON DELETE CASCADE,
      document_id uuid REFERENCES teaching_documents(id) ON DELETE CASCADE,
      source_sha256 varchar(64) NOT NULL,
      content text NOT NULL,
      revision integer NOT NULL DEFAULT 1,
      updated_at timestamptz NOT NULL DEFAULT now(),
      PRIMARY KEY(student_id,document_id))''')
def downgrade():
    raise RuntimeError('Export learner copies before removing this table.')
