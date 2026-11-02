"""Assistant sessions/tasks and server-authoritative timed quizzes."""
from alembic import op
revision='0021_assistant_realtime'
down_revision='0020_visual_assets'
branch_labels=None
depends_on=None

def upgrade():
    op.execute("""
    CREATE TABLE assistant_sessions (
      id uuid PRIMARY KEY, user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE,
      workspace varchar(40) NOT NULL, token_version integer NOT NULL,
      created_at timestamptz NOT NULL, expires_at timestamptz NOT NULL,
      history jsonb NOT NULL DEFAULT '[]', confirmation jsonb, pending_id uuid);
    CREATE INDEX ix_assistant_sessions_user_id ON assistant_sessions(user_id);
    CREATE TABLE assistant_tasks (
      id uuid PRIMARY KEY, session_id uuid NOT NULL REFERENCES assistant_sessions(id) ON DELETE CASCADE,
      user_id uuid NOT NULL REFERENCES users(id) ON DELETE CASCADE, request_id varchar(100) NOT NULL,
      kind varchar(40) NOT NULL, status varchar(32) NOT NULL,
      payload jsonb NOT NULL DEFAULT '{}', result jsonb, error text,
      created_at timestamptz NOT NULL, updated_at timestamptz NOT NULL,
      UNIQUE(session_id, request_id));
    CREATE INDEX ix_assistant_tasks_session_id ON assistant_tasks(session_id);
    ALTER TABLE assignment_quizzes ADD COLUMN duration_minutes integer
      CHECK (duration_minutes BETWEEN 1 AND 180);
    ALTER TABLE assignment_targets ADD COLUMN started_at timestamptz;
    ALTER TABLE assignment_targets ADD COLUMN deadline_at timestamptz;
    ALTER TABLE assignment_targets ADD COLUMN saved_answers jsonb NOT NULL DEFAULT '{}';
    """)
def downgrade():
    op.execute("""ALTER TABLE assignment_targets DROP COLUMN saved_answers, DROP COLUMN deadline_at, DROP COLUMN started_at;
    ALTER TABLE assignment_quizzes DROP COLUMN duration_minutes;
    DROP TABLE assistant_tasks; DROP TABLE assistant_sessions;""")
