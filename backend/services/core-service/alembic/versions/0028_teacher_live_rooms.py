"""Persistent independent guest rooms; guest records never imply a user identity."""
from alembic import op
revision='0028_teacher_live_rooms'
down_revision='0027_teacher_slide_decks'
branch_labels=None
depends_on=None
def upgrade():
    op.execute('''CREATE TABLE teacher_live_rooms(id uuid PRIMARY KEY,owner_id uuid NOT NULL REFERENCES users(id),classroom_id uuid NOT NULL REFERENCES classrooms(id),deck_id uuid REFERENCES teacher_slide_decks(id),code varchar(12) NOT NULL UNIQUE,title varchar(200) NOT NULL,status varchar(20) NOT NULL,join_locked boolean NOT NULL,questions jsonb NOT NULL,current_question_id varchar(64),accepting_answers boolean NOT NULL,results_visible boolean NOT NULL,revision integer NOT NULL,created_at timestamptz NOT NULL)''')
    op.execute('CREATE INDEX ix_teacher_live_rooms_owner_id ON teacher_live_rooms(owner_id)')
    op.execute('''CREATE TABLE teacher_room_participants(id uuid PRIMARY KEY,room_id uuid NOT NULL REFERENCES teacher_live_rooms(id),display_name varchar(100) NOT NULL,token_hash varchar(64) NOT NULL UNIQUE,status varchar(20) NOT NULL,created_at timestamptz NOT NULL)''')
    op.execute('CREATE INDEX ix_teacher_room_participants_room_id ON teacher_room_participants(room_id)')
    op.execute('''CREATE TABLE teacher_room_answers(id uuid PRIMARY KEY,participant_id uuid NOT NULL REFERENCES teacher_room_participants(id),question_id varchar(64) NOT NULL,answer varchar(2000) NOT NULL,created_at timestamptz NOT NULL,UNIQUE(participant_id,question_id))''')
def downgrade():
    raise RuntimeError('A reviewed data-preserving rollback is required')
