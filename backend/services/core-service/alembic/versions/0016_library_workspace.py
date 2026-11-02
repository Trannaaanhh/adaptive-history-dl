"""Versioned learning resources, progress, activities and teacher grading."""
from alembic import op
revision='0016_library_workspace'
down_revision='0015_personal_documents'
branch_labels=None
depends_on=None
def upgrade():
    op.execute("ALTER TABLE cat_sessions ADD COLUMN document_id uuid REFERENCES teaching_documents(id)")
    op.execute("CREATE TABLE library_metadata(document_id uuid PRIMARY KEY REFERENCES teaching_documents(id),version integer NOT NULL DEFAULT 1,metadata jsonb NOT NULL DEFAULT '{}',activities jsonb NOT NULL DEFAULT '[]')")
    op.execute("CREATE TABLE library_manifests(document_id uuid REFERENCES teaching_documents(id),source_sha varchar(64),pages jsonb NOT NULL,PRIMARY KEY(document_id,source_sha))")
    op.execute("CREATE TABLE library_progress(student_id uuid REFERENCES users(id),document_id uuid REFERENCES teaching_documents(id),version varchar(100),read_pages jsonb NOT NULL DEFAULT '[]',page_started jsonb NOT NULL DEFAULT '{}',last_page integer NOT NULL DEFAULT 1,updated_at timestamptz NOT NULL DEFAULT now(),PRIMARY KEY(student_id,document_id,version))")
    op.execute("CREATE TABLE library_attempts(id uuid PRIMARY KEY,student_id uuid REFERENCES users(id),document_id uuid REFERENCES teaching_documents(id),version varchar(100) NOT NULL,activity_id varchar(60) NOT NULL,classroom_id uuid REFERENCES classrooms(id),body jsonb NOT NULL DEFAULT '{}',result jsonb,status varchar(30) NOT NULL DEFAULT 'DRAFT',revision integer NOT NULL DEFAULT 0,updated_at timestamptz NOT NULL DEFAULT now(),UNIQUE(student_id,document_id,version,activity_id))")
    op.execute("CREATE TABLE library_marks(id uuid PRIMARY KEY,student_id uuid REFERENCES users(id),document_id uuid REFERENCES teaching_documents(id),source_sha varchar(64),page integer NOT NULL,quote text NOT NULL,note_id uuid REFERENCES student_notebook_notes(id),created_at timestamptz NOT NULL DEFAULT now())")
    op.execute("CREATE TABLE library_grade_audit(id bigserial PRIMARY KEY,attempt_id uuid REFERENCES library_attempts(id),teacher_id uuid REFERENCES users(id),result jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now())")
def downgrade():
    raise RuntimeError('Export learner records before a reviewed rollback.')
