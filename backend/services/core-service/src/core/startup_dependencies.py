"""Warm the real database pool before serving short readiness probes."""
import asyncio
from sqlalchemy import text
from src.core.readiness_logging import logger, log_dependency_failure


async def warm_database(engine, timeout_seconds=15):
    logger.info('Startup: warming database connection (timeout=%ss)', timeout_seconds)
    try:
        async with asyncio.timeout(timeout_seconds):
            async with engine.connect() as connection:
                await connection.execute(text('SELECT 1 FROM users LIMIT 1'))
        logger.info('Startup: database connection ready')
        return True
    except Exception as exc:
        log_dependency_failure('database', exc)
        # Serve diagnostics; /ready continues returning 503 until checks pass.
        return False
