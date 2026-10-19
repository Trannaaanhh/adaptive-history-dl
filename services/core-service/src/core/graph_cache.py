"""Redis helpers for the topic graph response cache."""

import logging

from redis.asyncio import Redis

from src.core.config import settings

logger = logging.getLogger(__name__)
GRAPH_CACHE_PREFIX = "topics:graph:v2:"
GRAPH_CACHE_TTL_SECONDS = 60 * 60


async def get_cached_graph(key: str) -> str | None:
    try:
        async with Redis.from_url(settings.REDIS_URL, decode_responses=True) as redis:
            return await redis.get(key)
    except Exception:
        logger.exception("Unable to read topic graph cache")
        return None


async def set_cached_graph(key: str, value: str) -> None:
    try:
        async with Redis.from_url(settings.REDIS_URL, decode_responses=True) as redis:
            await redis.set(key, value, ex=GRAPH_CACHE_TTL_SECONDS)
    except Exception:
        logger.exception("Unable to write topic graph cache")


async def invalidate_graph_cache() -> None:
    try:
        async with Redis.from_url(settings.REDIS_URL, decode_responses=True) as redis:
            keys = [key async for key in redis.scan_iter(match=f"{GRAPH_CACHE_PREFIX}*")]
            if keys:
                await redis.delete(*keys)
    except Exception:
        logger.exception("Unable to invalidate topic graph cache")
