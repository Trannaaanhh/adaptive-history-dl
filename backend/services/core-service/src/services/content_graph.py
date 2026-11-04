import json
import logging
from collections import defaultdict

from redis.asyncio import Redis
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.config import settings
from src.models.entities import HistoricalPeriod, HistoricalTopic, TopicRelation

logger = logging.getLogger(__name__)
GRAPH_CACHE_KEY = "content-graph:v1"
GRAPH_CACHE_TTL = 3600


async def get_graph_cache():
    client = Redis.from_url(settings.REDIS_URL, decode_responses=True, socket_connect_timeout=1, socket_timeout=1)
    try:
        yield client
    finally:
        try:
            await client.aclose()
        except Exception:
            logger.warning("Unable to close graph cache connection", exc_info=True)


async def invalidate_graph_cache(cache: Redis | None) -> None:
    if cache is None:
        return
    try:
        await cache.delete(GRAPH_CACHE_KEY)
    except Exception:
        logger.warning("Unable to invalidate knowledge graph cache", exc_info=True)


async def read_graph_cache(cache: Redis | None):
    if cache is None:
        return None
    try:
        value = await cache.get(GRAPH_CACHE_KEY)
        return json.loads(value) if value else None
    except Exception:
        logger.warning("Knowledge graph cache read failed; falling back to PostgreSQL", exc_info=True)
        return None


async def write_graph_cache(cache: Redis | None, value: dict) -> None:
    if cache is None:
        return
    try:
        await cache.set(GRAPH_CACHE_KEY, json.dumps(value, ensure_ascii=False), ex=GRAPH_CACHE_TTL)
    except Exception:
        logger.warning("Knowledge graph cache write failed", exc_info=True)


async def build_graph(db: AsyncSession) -> dict:
    result = await db.execute(
        select(HistoricalTopic, HistoricalPeriod.order_index)
        .join(HistoricalPeriod, HistoricalTopic.period_id == HistoricalPeriod.id)
        .order_by(HistoricalPeriod.order_index, HistoricalTopic.code)
    )
    topics = result.all()
    relations = (await db.execute(select(TopicRelation).order_by(TopicRelation.id))).scalars().all()
    return {
        "nodes": [
            {
                "id": str(topic.id),
                "code": topic.code,
                "title": topic.title,
                "period_id": str(topic.period_id),
                "coordinate_x": topic.coordinate_x,
                "coordinate_y": topic.coordinate_y,
                "event_date": topic.event_date,
                "historical_date": topic.historical_date,
                "summary": topic.summary,
            }
            for topic, _order in topics
        ],
        "edges": [
            {
                "id": str(edge.id),
                "source": str(edge.source_topic_id),
                "target": str(edge.target_topic_id),
                "relation_type": edge.relation_type,
                "min_mastery_required": edge.min_mastery_required,
                "description": edge.description,
            }
            for edge in relations
        ],
    }


def ensure_acyclic(edges: list[tuple[object, object]], source: object, target: object) -> None:
    adjacency: dict[object, list[object]] = defaultdict(list)
    for left, right in edges:
        adjacency[left].append(right)
    if source == target:
        raise ValueError("Quan hệ không được nối một chủ đề với chính nó")
    stack = [target]
    visited = set()
    while stack:
        current = stack.pop()
        if current == source:
            raise ValueError("Quan hệ này tạo thành chu trình trong đồ thị")
        if current in visited:
            continue
        visited.add(current)
        stack.extend(adjacency[current])
