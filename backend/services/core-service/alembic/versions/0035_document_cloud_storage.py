"""Protected external document references; legacy bytes remain readable."""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects.postgresql import JSONB
revision='0035_document_cloud_storage'
down_revision='0034_workspace_feature_grants'
branch_labels=None
depends_on=None

def upgrade():
    op.add_column('teaching_documents',sa.Column('storage_metadata',JSONB(),nullable=False,server_default=sa.text("'{}'::jsonb")))

def downgrade():
    # Rollback must not remove the only reference to externally stored originals.
    conn=op.get_bind()
    if conn.execute(sa.text("SELECT count(*) FROM teaching_documents WHERE octet_length(file_bytes)=0 AND storage_metadata ? 'original'")).scalar():
        raise RuntimeError('Restore original bytes before removing document storage references')
    op.drop_column('teaching_documents','storage_metadata')
