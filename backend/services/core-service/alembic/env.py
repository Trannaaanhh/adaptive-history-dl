from alembic import context
from sqlalchemy import create_engine
from src.core.config import settings

if context.is_offline_mode():
    raise RuntimeError('Baseline requires a live PostgreSQL connection for compatibility checks.')

engine = create_engine(settings.SYNC_DATABASE_URL)
with engine.connect() as connection:
    context.configure(connection=connection, target_metadata=None)
    with context.begin_transaction():
        context.run_migrations()
