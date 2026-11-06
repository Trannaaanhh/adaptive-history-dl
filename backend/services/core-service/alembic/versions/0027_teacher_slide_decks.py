"""Private slide decks and append-only snapshots."""
from alembic import op
revision='0027_teacher_slide_decks'
down_revision='0026_merge_lesson_plans'
branch_labels=None
depends_on=None
def upgrade():
    op.execute('''CREATE TABLE teacher_slide_decks(id uuid PRIMARY KEY,owner_id uuid NOT NULL REFERENCES users(id),classroom_id uuid NOT NULL REFERENCES classrooms(id),lesson_plan_id uuid REFERENCES teacher_lesson_plans(id),title varchar(200) NOT NULL,content jsonb NOT NULL,revision integer NOT NULL CHECK(revision>=1),created_at timestamptz NOT NULL,updated_at timestamptz NOT NULL)''')
    op.execute('CREATE INDEX ix_teacher_slide_decks_owner_id ON teacher_slide_decks(owner_id)')
    op.execute('''CREATE TABLE teacher_slide_deck_versions(id uuid PRIMARY KEY,deck_id uuid NOT NULL REFERENCES teacher_slide_decks(id),version integer NOT NULL,snapshot jsonb NOT NULL,created_by uuid NOT NULL REFERENCES users(id),created_at timestamptz NOT NULL,UNIQUE(deck_id,version))''')
def downgrade():
    raise RuntimeError('Export teaching records before any reviewed rollback')
