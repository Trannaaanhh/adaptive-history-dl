"""Unify highlighted passages and both kinds of learning attempt."""
from alembic import op

revision = '0050_reading_attempts'
down_revision = '0049_embedded_records'
branch_labels = depends_on = None


def upgrade():
    op.execute("SET LOCAL lock_timeout='10s'")
    op.execute("""LOCK TABLE library_marks,reading_highlights,library_attempts,library_quiz_attempts
                  IN ACCESS EXCLUSIVE MODE""")
    op.execute("""
        ALTER TABLE library_marks ALTER COLUMN page DROP NOT NULL,
          ADD COLUMN start_offset integer, ADD COLUMN end_offset integer, ADD COLUMN color varchar(10),
          ADD CHECK ((page IS NOT NULL AND start_offset IS NULL AND end_offset IS NULL AND color IS NULL)
                 OR (page IS NULL AND start_offset IS NOT NULL AND end_offset IS NOT NULL AND color IS NOT NULL
                     AND document_id IS NOT NULL AND student_id IS NOT NULL AND note_id IS NOT NULL
                     AND start_offset>=0 AND end_offset>start_offset))
    """)
    cols = 'id,student_id,document_id,note_id,start_offset,end_offset,quote,color,created_at'
    op.execute(f'INSERT INTO library_marks({cols}) SELECT {cols} FROM reading_highlights')
    op.drop_table('reading_highlights')
    op.execute(f"""CREATE VIEW reading_highlights WITH(security_invoker=true) AS SELECT {cols}
             FROM library_marks WHERE page IS NULL WITH LOCAL CHECK OPTION""")
    op.execute("""
        ALTER TABLE library_attempts DROP CONSTRAINT library_attempts_student_id_document_id_version_activity_id_key,
          ADD COLUMN kind text NOT NULL DEFAULT 'activity',
          ADD COLUMN snapshot jsonb, ADD COLUMN answers jsonb DEFAULT '{}',
          ADD COLUMN created_at timestamptz DEFAULT now(), ADD COLUMN submitted_at timestamptz,
          ADD CHECK(kind='activity' OR (kind='quiz' AND snapshot IS NOT NULL AND answers IS NOT NULL
              AND created_at IS NOT NULL AND student_id IS NOT NULL AND document_id IS NOT NULL))
    """)
    key = 'student_id,document_id,version,activity_id'
    op.execute(f"CREATE UNIQUE INDEX library_attempt_activity ON library_attempts({key}) WHERE kind='activity'")
    op.execute(f"CREATE UNIQUE INDEX library_attempt_open_quiz ON library_attempts({key}) WHERE kind='quiz' AND submitted_at IS NULL")
    op.execute(f"CREATE INDEX library_attempt_quiz_history ON library_attempts({key},created_at DESC) WHERE kind='quiz'")
    quiz = 'id,'+key+',snapshot,answers,result,created_at,submitted_at'
    op.execute(f"INSERT INTO library_attempts({quiz},kind) SELECT {quiz},'quiz' FROM library_quiz_attempts")
    op.drop_table('library_quiz_attempts')
    op.execute(f"""CREATE VIEW library_quiz_attempts WITH(security_invoker=true) AS SELECT {quiz},kind
                   FROM library_attempts WHERE kind='quiz' WITH LOCAL CHECK OPTION""")
    op.execute("ALTER VIEW library_quiz_attempts ALTER COLUMN kind SET DEFAULT 'quiz'")
    op.execute(f"""CREATE VIEW library_activity_entries WITH(security_invoker=true) AS
        SELECT id,{key},classroom_id,body,result,status,revision,updated_at
        FROM library_attempts WHERE kind='activity'""")
    for role in ('anon','authenticated','PUBLIC'):
        check = 'true' if role=='PUBLIC' else f"EXISTS(SELECT FROM pg_roles WHERE rolname='{role}')"
        op.execute(f"""DO $$ BEGIN IF {check} THEN REVOKE ALL ON reading_highlights,library_quiz_attempts,
            library_activity_entries FROM {role}; END IF; END $$""")


def downgrade():
    raise RuntimeError('Restore the verified pre-consolidation database backup.')

