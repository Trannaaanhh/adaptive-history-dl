"""Editable textbook catalog and versioned feature access."""
from alembic import op
import sqlalchemy as sa
revision='0014_catalog_permissions'
down_revision='0013_question_usage_scope'
branch_labels=None
depends_on=None
def upgrade():
 op.execute("CREATE TABLE role_feature_policy (id integer PRIMARY KEY CHECK(id=1), version integer NOT NULL DEFAULT 1, rules jsonb NOT NULL DEFAULT '{}'::jsonb)")
 op.execute("INSERT INTO role_feature_policy(id) VALUES(1)")
 op.execute("CREATE TABLE role_feature_audit(id bigserial PRIMARY KEY,actor_id uuid REFERENCES users(id),before_rules jsonb NOT NULL,after_rules jsonb NOT NULL,created_at timestamptz NOT NULL DEFAULT now())")
 op.execute("CREATE TABLE textbook_catalog(value varchar(120) PRIMARY KEY,label varchar(120) NOT NULL)")
 op.execute("INSERT INTO textbook_catalog VALUES ('KNTT','Kết nối tri thức'),('CHAN_TROI','Chân trời sáng tạo'),('CANH_DIEU','Cánh Diều'),('EXTENDED','Tài liệu bổ trợ')")
 op.drop_constraint('ck_class_textbook','classrooms',type_='check')
 op.execute("ALTER TABLE classrooms DROP CONSTRAINT IF EXISTS classrooms_grade_check")
 op.execute("ALTER TABLE classrooms DROP CONSTRAINT IF EXISTS ck_class_grade")
 op.execute("ALTER TABLE classrooms ADD CONSTRAINT ck_class_grade CHECK (grade BETWEEN 6 AND 12)")
 for table in ['classrooms','teaching_documents','question_provenance','cat_sessions']:
  op.alter_column(table,'textbook',type_=sa.String(120),existing_type=sa.String(30))
  op.execute(f"INSERT INTO textbook_catalog SELECT DISTINCT textbook,textbook FROM {table} WHERE textbook IS NOT NULL AND btrim(textbook)<>'' ON CONFLICT DO NOTHING")
def downgrade():
 raise RuntimeError('Restore a reviewed backup; do not truncate custom textbook names.')
