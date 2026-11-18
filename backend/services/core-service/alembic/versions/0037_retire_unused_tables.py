from alembic import op
import sqlalchemy as sa

revision = '0037_retire_unused_tables'
down_revision = '0036_learning_path'
branch_labels = None
depends_on = None

TABLES = (
    'campaign_events',
    'content_safety_rules',
    'teacher_lesson_plan_versions',
    'teacher_lesson_plans',
    'teacher_schedule_requests',
    'teacher_schedule_slots',
    'teacher_schedule_holidays',
)


def upgrade():
    connection = op.get_bind()
    op.execute("SET LOCAL lock_timeout = '5s'")
    qualified = ', '.join(f'public.{table}' for table in sorted((*TABLES, 'teacher_slide_decks')))
    op.execute(f'LOCK TABLE {qualified} IN ACCESS EXCLUSIVE MODE')
    for table in TABLES:
        if connection.scalar(sa.text(f'SELECT EXISTS (SELECT 1 FROM public.{table})')):
            raise RuntimeError(f'Cannot retire {table}: records exist; review and back up first.')
    if connection.scalar(sa.text('SELECT EXISTS (SELECT 1 FROM public.teacher_slide_decks WHERE lesson_plan_id IS NOT NULL)')):
        raise RuntimeError('Cannot retire lesson plans: slide decks still reference them.')
    for foreign_key in sa.inspect(connection).get_foreign_keys('teacher_slide_decks', schema='public'):
        if (foreign_key['constrained_columns'] == ['lesson_plan_id']
                and foreign_key['referred_table'] == 'teacher_lesson_plans'
                and foreign_key['referred_schema'] in (None, 'public')):
            op.drop_constraint(foreign_key['name'], 'teacher_slide_decks', schema='public', type_='foreignkey')
    for table in TABLES:
        op.drop_table(table, schema='public')


def downgrade():
    raise RuntimeError('Restore the pre-migration schema from the reviewed backup.')
