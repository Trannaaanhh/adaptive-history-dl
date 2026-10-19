"""Week 3 baseline: compare catalog structure before adopting an existing schema."""
from pathlib import Path
import re
import uuid
from alembic import op
from sqlalchemy import text

revision = '0001_week3'
down_revision = None
branch_labels = None
depends_on = None

def signature(connection, schema, table):
    columns = connection.execute(text('''
        SELECT a.attname, format_type(a.atttypid,a.atttypmod), a.attnotnull,
               coalesce(pg_get_expr(d.adbin,d.adrelid),'')
        FROM pg_attribute a JOIN pg_class c ON c.oid=a.attrelid
        JOIN pg_namespace n ON n.oid=c.relnamespace
        LEFT JOIN pg_attrdef d ON d.adrelid=a.attrelid AND d.adnum=a.attnum
        WHERE n.nspname=:schema AND c.relname=:table AND a.attnum>0 AND NOT a.attisdropped
        ORDER BY a.attnum
    '''), dict(schema=schema, table=table)).all()
    constraints = connection.execute(text('''
        SELECT pg_get_constraintdef(k.oid) FROM pg_constraint k
        JOIN pg_class c ON c.oid=k.conrelid JOIN pg_namespace n ON n.oid=c.relnamespace
        WHERE n.nspname=:schema AND c.relname=:table ORDER BY 1
    '''), dict(schema=schema, table=table)).scalars().all()
    indexes = connection.execute(text('''
        SELECT indexdef FROM pg_indexes WHERE schemaname=:schema AND tablename=:table ORDER BY indexname
    '''), dict(schema=schema, table=table)).scalars().all()
    def normalize(value):
        return str(value).replace(schema + '.', '').replace('public.', '')
    return ([tuple(normalize(v) for v in row) for row in columns],
            sorted(map(normalize,constraints)), sorted(map(normalize,indexes)))

def upgrade():
    connection = op.get_bind()
    path = Path(__file__).resolve().parents[4] / 'data/init-scripts/01_init_database.sql'
    sql = path.read_text(encoding='utf-8')
    tables = re.findall(r'CREATE TABLE IF NOT EXISTS (\w+)', sql)
    existing = set(connection.execute(text("SELECT tablename FROM pg_tables WHERE schemaname='public'")).scalars())
    present = existing.intersection(tables)
    if not present:
        connection.exec_driver_sql(sql)
        return
    if present != set(tables):
        raise RuntimeError('Existing database has an incomplete baseline; migration stopped.')
    extensions = set(connection.execute(text('SELECT extname FROM pg_extension')).scalars())
    if not {'uuid-ossp','postgis','vector'} <= extensions:
        raise RuntimeError('Required extensions missing; baseline was not adopted.')
    reference = 'baseline_check_' + uuid.uuid4().hex
    connection.exec_driver_sql(f'CREATE SCHEMA {reference}')
    connection.exec_driver_sql(f'SET LOCAL search_path TO {reference}, public')
    connection.exec_driver_sql(sql)
    mismatches = [t for t in tables if signature(connection,'public',t) != signature(connection,reference,t)]
    connection.exec_driver_sql('SET LOCAL search_path TO public')
    connection.exec_driver_sql(f'DROP SCHEMA {reference} CASCADE')
    if mismatches:
        raise RuntimeError('Baseline incompatible; no version recorded: ' + ', '.join(mismatches))

def downgrade():
    raise RuntimeError('Baseline downgrade is disabled to protect existing data.')
