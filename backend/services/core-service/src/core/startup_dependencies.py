"""Warm the real database pool before serving short readiness probes."""
import asyncio
from contextlib import asynccontextmanager
from redis.asyncio import Redis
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


@asynccontextmanager
async def readiness_redis(redis_url, client_factory=None, warm_timeout_seconds=10):
    """Reuse a pool across probes instead of paying external TLS setup every time."""
    factory = client_factory or Redis.from_url
    client = factory(redis_url, socket_connect_timeout=5, socket_timeout=3,
                     health_check_interval=30, max_connections=5)
    try:
        logger.info('Startup: warming Redis connection')
        try:
            async with asyncio.timeout(warm_timeout_seconds):
                if await client.ping():
                    logger.info('Startup: Redis connection ready')
        except Exception as exc:
            log_dependency_failure('redis', exc, redis_url)
        yield client
    finally:
        await client.aclose()


async def check_redis(client, timeout_seconds=3):
    async with asyncio.timeout(timeout_seconds):
        return bool(await client.ping())
