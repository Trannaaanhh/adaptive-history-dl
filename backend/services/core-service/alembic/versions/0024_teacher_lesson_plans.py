"""Private lesson plans and immutable version snapshots; no data backfill.

The legacy curriculum DDL lived outside Alembic in migrations/001_curriculum.sql
and 002_topic_knowledge_graph.sql (Topic coordinates). Freeze the prerequisite
table definitions so fresh installs can resolve lessons.id. Existing tables and
rows are untouched.
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = '0024_teacher_lesson_plans'
down_revision = '0023_notification_delivery'
branch_labels = None
depends_on = None


def upgrade():
    op.execute("""
    CREATE TABLE IF NOT EXISTS topics (
      id uuid PRIMARY KEY DEFAULT uuid_generate_v4(), code varchar(50) NOT NULL,
      title varchar(200) NOT NULL, summary text, description text,
      coordinate_x double precision NOT NULL DEFAULT 0, coordinate_y double precision NOT NULL DEFAULT 0,
      order_index integer NOT NULL DEFAULT 0,
      created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT uq_topics_code UNIQUE(code)
    );
    CREATE TABLE IF NOT EXISTS chapters (
      id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
      topic_id uuid NOT NULL REFERENCES topics(id) ON DELETE RESTRICT,
      code varchar(50) NOT NULL, title varchar(200) NOT NULL, summary text, description text,
      order_index integer NOT NULL DEFAULT 0,
      created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT uq_chapters_topic_code UNIQUE(topic_id,code)
    );
    CREATE INDEX IF NOT EXISTS ix_chapters_topic_id ON chapters(topic_id);
    CREATE TABLE IF NOT EXISTS lessons (
      id uuid PRIMARY KEY DEFAULT uuid_generate_v4(),
      chapter_id uuid NOT NULL REFERENCES chapters(id) ON DELETE RESTRICT,
      code varchar(50) NOT NULL, title varchar(200) NOT NULL, summary text NOT NULL,
      content_markdown text, event_date varchar(50), location varchar(150),
      coordinate_x double precision NOT NULL DEFAULT 0, coordinate_y double precision NOT NULL DEFAULT 0,
      order_index integer NOT NULL DEFAULT 0, created_by uuid REFERENCES users(id) ON DELETE SET NULL,
      created_at timestamptz NOT NULL DEFAULT now(), updated_at timestamptz NOT NULL DEFAULT now(),
      CONSTRAINT uq_lessons_chapter_code UNIQUE(chapter_id,code)
    );
    CREATE INDEX IF NOT EXISTS ix_lessons_chapter_id ON lessons(chapter_id);
    """)
    op.create_table(
        'teacher_lesson_plans',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('owner_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id', ondelete='RESTRICT'), nullable=False),
        sa.Column('classroom_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('classrooms.id', ondelete='RESTRICT'), nullable=False),
        sa.Column('lesson_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('lessons.id', ondelete='RESTRICT'), nullable=False),
        sa.Column('title', sa.String(200), nullable=False),
        sa.Column('objectives', postgresql.JSONB(), nullable=False),
        sa.Column('duration_minutes', sa.Integer(), nullable=False),
        sa.Column('content', postgresql.JSONB(), nullable=False),
        sa.Column('status', sa.String(20), nullable=False, server_default='DRAFT'),
        sa.Column('revision', sa.Integer(), nullable=False, server_default='1'),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.CheckConstraint('duration_minutes BETWEEN 1 AND 600', name='ck_lesson_plan_duration'),
        sa.CheckConstraint('revision >= 1', name='ck_lesson_plan_revision'),
        sa.CheckConstraint("status = 'DRAFT'", name='ck_lesson_plan_status'),
    )
    op.create_index('ix_lesson_plan_owner_class_updated', 'teacher_lesson_plans', ['owner_id', 'classroom_id', 'updated_at', 'id'])
    op.create_index('ix_teacher_lesson_plans_lesson_id', 'teacher_lesson_plans', ['lesson_id'])
    op.create_table(
        'teacher_lesson_plan_versions',
        sa.Column('id', postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column('plan_id', postgresql.UUID(as_uuid=True), sa.ForeignKey('teacher_lesson_plans.id', ondelete='RESTRICT'), nullable=False),
        sa.Column('version', sa.Integer(), nullable=False),
        sa.Column('snapshot', postgresql.JSONB(), nullable=False),
        sa.Column('action', sa.String(20), nullable=False),
        sa.Column('note', sa.String(500), nullable=False, server_default=''),
        sa.Column('restored_from_version', sa.Integer(), nullable=True),
        sa.Column('created_by', postgresql.UUID(as_uuid=True), sa.ForeignKey('users.id', ondelete='RESTRICT'), nullable=False),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.UniqueConstraint('plan_id', 'version', name='uq_lesson_plan_version'),
        sa.CheckConstraint('version >= 1', name='ck_lesson_plan_version_number'),
        sa.CheckConstraint("action IN ('CREATED', 'UPDATED', 'RESTORED')", name='ck_lesson_plan_version_action'),
        sa.CheckConstraint(
            "(action = 'RESTORED' AND restored_from_version IS NOT NULL "
            "AND restored_from_version >= 1 AND restored_from_version < version) "
            "OR (action <> 'RESTORED' AND restored_from_version IS NULL)",
            name='ck_lesson_plan_restore_source',
        ),
    )


def downgrade():
    raise RuntimeError('Lesson plan history must be preserved; restore a reviewed backup instead.')
