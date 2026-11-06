"""Approved weekly teaching schedules and atomic occurrence change requests."""
from alembic import op
revision='0029_teacher_schedule'
down_revision='0028_teacher_live_rooms'
branch_labels=None
depends_on=None
def upgrade():
    op.execute('''CREATE TABLE teacher_schedule_slots(id uuid PRIMARY KEY,teacher_id uuid NOT NULL REFERENCES users(id),classroom_id uuid NOT NULL REFERENCES classrooms(id),title varchar(200) NOT NULL,room varchar(100) NOT NULL,start_date date NOT NULL,end_date date NOT NULL,weekday integer NOT NULL,start_time time NOT NULL,end_time time NOT NULL,links jsonb NOT NULL,excluded_dates jsonb NOT NULL,revision integer NOT NULL,created_at timestamptz NOT NULL,CHECK(start_date<=end_date AND start_time<end_time AND weekday>=0 AND weekday<=6))''')
    op.execute('CREATE INDEX ix_teacher_schedule_slots_teacher_id ON teacher_schedule_slots(teacher_id)')
    op.execute('''CREATE TABLE teacher_schedule_requests(id uuid PRIMARY KEY,requester_id uuid NOT NULL REFERENCES users(id),classroom_id uuid NOT NULL REFERENCES classrooms(id),kind varchar(20) NOT NULL,source_slot_id uuid REFERENCES teacher_schedule_slots(id),occurrence_date date,source_revision integer,proposal jsonb NOT NULL,reason text NOT NULL,status varchar(20) NOT NULL,revision integer NOT NULL,reviewed_by uuid REFERENCES users(id),review_note text,reviewed_at timestamptz,result_slot_id uuid REFERENCES teacher_schedule_slots(id),created_at timestamptz NOT NULL)''')
    op.execute('CREATE INDEX ix_teacher_schedule_requests_requester_id ON teacher_schedule_requests(requester_id)')
    op.execute('''CREATE TABLE teacher_schedule_holidays(id uuid PRIMARY KEY,classroom_id uuid REFERENCES classrooms(id),start_date date NOT NULL,end_date date NOT NULL,title varchar(200) NOT NULL,active boolean NOT NULL,revision integer NOT NULL,created_by uuid NOT NULL REFERENCES users(id),created_at timestamptz NOT NULL,CHECK(start_date<=end_date))''')
def downgrade():raise RuntimeError('A reviewed data-preserving rollback is required')
