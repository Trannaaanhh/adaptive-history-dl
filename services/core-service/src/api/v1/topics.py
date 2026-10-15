from collections import defaultdict
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import selectinload

from src.core.database import get_db
from src.core.graph_cache import GRAPH_CACHE_PREFIX, get_cached_graph, invalidate_graph_cache, set_cached_graph
from src.core.security import require_teacher
from src.models.entities import HistoricalPeriod, HistoricalTopic, TopicRelation, User
from src.schemas.dtos import (
    GraphEdgeContract,
    GraphNodeContract,
    KnowledgeGraphContract,
    PeriodResponse,
    PeriodWrite,
    RelationResponse,
    RelationWrite,
    TopicPositionWrite,
    TopicResponse,
    TopicWrite,
)

router = APIRouter(prefix="/topics", tags=["Content & Knowledge Graph"])
chapter_router = APIRouter(prefix="/chapters", tags=["Content & Knowledge Graph"])
lesson_router = APIRouter(prefix="/lessons", tags=["Content & Knowledge Graph"])
RELATION_TYPES = {"PREREQUISITE"}


def _http_error(code: int, message: str) -> HTTPException:
    return HTTPException(status_code=code, detail=message)


def _period_out(period: HistoricalPeriod) -> PeriodResponse:
    return PeriodResponse(
        id=period.public_id,
        name=period.name,
        slug=period.slug,
        start_year=period.start_year,
        end_year=period.end_year,
        description=period.description,
        order_index=period.order_index,
    )


def _topic_out(topic: HistoricalTopic, period: HistoricalPeriod | None = None) -> TopicResponse:
    return TopicResponse(
        id=topic.public_id,
        code=topic.code,
        title=topic.title,
        period_id=period.public_id if period else topic.period.public_id,
        coordinate_x=topic.coordinate_x or 0,
        coordinate_y=topic.coordinate_y or 0,
        summary=topic.summary or "",
        content_markdown=topic.content_markdown,
        event_date=topic.event_date or topic.historical_date,
        location=topic.location,
    )


def _relation_out(edge: TopicRelation, public_ids: dict[UUID, str]) -> RelationResponse:
    return RelationResponse(
        id=edge.public_id,
        source=public_ids[edge.source_topic_id],
        target=public_ids[edge.target_topic_id],
        relation_type=edge.relation_type,
        min_mastery_required=edge.min_mastery_required,
        description=edge.description,
    )


async def _find_period(db: AsyncSession, key: str) -> HistoricalPeriod:
    period = await db.scalar(select(HistoricalPeriod).where(
        (HistoricalPeriod.public_id == key) | (HistoricalPeriod.slug == key)
    ))
    if period is None:
        try:
            period = await db.get(HistoricalPeriod, UUID(key))
        except ValueError:
            pass
    if period is None:
        raise _http_error(404, "Không tìm thấy thời kỳ.")
    return period


async def _find_topic(db: AsyncSession, key: str) -> HistoricalTopic:
    topic = await db.scalar(select(HistoricalTopic).options(selectinload(HistoricalTopic.period)).where(
        (HistoricalTopic.public_id == key) | (HistoricalTopic.code == key)
    ))
    if topic is None:
        try:
            topic = await db.scalar(select(HistoricalTopic).options(selectinload(HistoricalTopic.period)).where(HistoricalTopic.id == UUID(key)))
        except ValueError:
            pass
    if topic is None:
        raise _http_error(404, "Không tìm thấy chủ đề.")
    return topic


async def _find_relation(db: AsyncSession, key: str) -> TopicRelation:
    relation = await db.scalar(select(TopicRelation).where(TopicRelation.public_id == key))
    if relation is None:
        try:
            relation = await db.get(TopicRelation, UUID(key))
        except ValueError:
            pass
    if relation is None:
        raise _http_error(404, "Không tìm thấy quan hệ.")
    return relation


def _clean_required(value: str, label: str, max_length: int) -> str:
    value = value.strip()
    if not value:
        raise _http_error(422, f"{label} là bắt buộc.")
    if len(value) > max_length:
        raise _http_error(422, f"{label} không được vượt quá {max_length} ký tự.")
    return value


def _topic_public_id(code: str) -> str:
    suffix = code.removeprefix("TOPIC_").lower().replace("_", "-")
    return f"topic-{suffix}"


async def _commit_or_conflict(db: AsyncSession, message: str) -> None:
    try:
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise _http_error(409, message)


@router.get("/periods", response_model=list[PeriodResponse])
@chapter_router.get("", response_model=list[PeriodResponse])
async def list_periods(db: AsyncSession = Depends(get_db)):
    periods = (await db.scalars(select(HistoricalPeriod).order_by(
        HistoricalPeriod.order_index, HistoricalPeriod.start_year, HistoricalPeriod.id
    ))).all()
    return [_period_out(period) for period in periods]


@router.post("/periods", response_model=PeriodResponse, status_code=status.HTTP_201_CREATED)
@chapter_router.post("", response_model=PeriodResponse, status_code=status.HTTP_201_CREATED)
async def create_period(
    payload: PeriodWrite,
    db: AsyncSession = Depends(get_db),
    _teacher: User = Depends(require_teacher),
):
    name = _clean_required(payload.name, "Tên thời kỳ", 150)
    slug = _clean_required(payload.slug, "Slug", 150)
    if payload.start_year > payload.end_year:
        raise _http_error(422, "Năm kết thúc không được nhỏ hơn năm bắt đầu.")
    if await db.scalar(select(HistoricalPeriod.id).where(HistoricalPeriod.slug == slug)):
        raise _http_error(409, "Slug thời kỳ đã tồn tại.")
    period = HistoricalPeriod(
        public_id=f"period-{slug}", name=name, slug=slug,
        start_year=payload.start_year, end_year=payload.end_year,
        description=payload.description, order_index=payload.order_index,
    )
    db.add(period)
    await _commit_or_conflict(db, "Slug thời kỳ đã tồn tại.")
    await invalidate_graph_cache()
    await db.refresh(period)
    return _period_out(period)


@router.put("/periods/{period_id}", response_model=PeriodResponse)
@chapter_router.put("/{period_id}", response_model=PeriodResponse)
async def update_period(
    period_id: str,
    payload: PeriodWrite,
    db: AsyncSession = Depends(get_db),
    _teacher: User = Depends(require_teacher),
):
    period = await _find_period(db, period_id)
    name = _clean_required(payload.name, "Tên thời kỳ", 150)
    slug = _clean_required(payload.slug, "Slug", 150)
    if payload.start_year > payload.end_year:
        raise _http_error(422, "Năm kết thúc không được nhỏ hơn năm bắt đầu.")
    duplicate = await db.scalar(select(HistoricalPeriod.id).where(
        HistoricalPeriod.slug == slug, HistoricalPeriod.id != period.id
    ))
    if duplicate:
        raise _http_error(409, "Slug thời kỳ đã tồn tại.")
    period.name, period.slug = name, slug
    period.start_year, period.end_year = payload.start_year, payload.end_year
    period.description, period.order_index = payload.description, payload.order_index
    await _commit_or_conflict(db, "Slug thời kỳ hoặc ID công khai đã tồn tại.")
    await invalidate_graph_cache()
    await db.refresh(period)
    return _period_out(period)


@router.delete("/periods/{period_id}", status_code=status.HTTP_204_NO_CONTENT)
@chapter_router.delete("/{period_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_period(
    period_id: str,
    db: AsyncSession = Depends(get_db),
    _teacher: User = Depends(require_teacher),
):
    period = await _find_period(db, period_id)
    if await db.scalar(select(HistoricalTopic.id).where(HistoricalTopic.period_id == period.id).limit(1)):
        raise _http_error(409, "Không thể xóa thời kỳ vì vẫn còn chủ đề liên quan.")
    await db.delete(period)
    await _commit_or_conflict(db, "Không thể xóa thời kỳ vì vẫn còn chủ đề liên quan.")
    await invalidate_graph_cache()


@router.get("", response_model=list[GraphNodeContract])
@lesson_router.get("", response_model=list[GraphNodeContract])
async def list_topics(period_id: str | None = Query(default=None), db: AsyncSession = Depends(get_db)):
    query = select(HistoricalTopic).options(selectinload(HistoricalTopic.period)).join(HistoricalPeriod).order_by(HistoricalTopic.created_at)
    if period_id is not None:
        period = await _find_period(db, period_id)
        query = query.where(HistoricalTopic.period_id == period.id)
    topics = (await db.scalars(query)).all()
    return [GraphNodeContract(
        id=topic.public_id, code=topic.code, title=topic.title,
        period_id=topic.period.public_id, coordinate_x=topic.coordinate_x or 0,
        coordinate_y=topic.coordinate_y or 0,
    ) for topic in topics]


@router.get("/graph", response_model=KnowledgeGraphContract)
async def get_knowledge_graph(period_id: str | None = Query(default=None), db: AsyncSession = Depends(get_db)):
    cache_key = f"{GRAPH_CACHE_PREFIX}{period_id or 'all'}"
    cached = await get_cached_graph(cache_key)
    if cached is not None:
        return KnowledgeGraphContract.model_validate_json(cached)
    query = select(HistoricalTopic).options(selectinload(HistoricalTopic.period)).join(HistoricalPeriod).order_by(HistoricalTopic.created_at)
    if period_id is not None:
        period = await _find_period(db, period_id)
        query = query.where(HistoricalTopic.period_id == period.id)
    topics = (await db.scalars(query)).all()
    by_id = {topic.id: topic for topic in topics}
    edges = (await db.scalars(select(TopicRelation).order_by(TopicRelation.created_at))).all()
    public_ids = {topic.id: topic.public_id for topic in topics}
    graph = KnowledgeGraphContract(
        nodes=[GraphNodeContract(
            id=topic.public_id, code=topic.code, title=topic.title,
            period_id=topic.period.public_id, coordinate_x=topic.coordinate_x or 0,
            coordinate_y=topic.coordinate_y or 0,
        ) for topic in topics],
        edges=[GraphEdgeContract(
            id=edge.public_id, source=public_ids[edge.source_topic_id],
            target=public_ids[edge.target_topic_id], relation_type=edge.relation_type,
            min_mastery_required=edge.min_mastery_required, description=edge.description,
        ) for edge in edges if edge.source_topic_id in by_id and edge.target_topic_id in by_id],
    )
    await set_cached_graph(cache_key, graph.model_dump_json())
    return graph


@router.get("/relations", response_model=list[RelationResponse])
async def list_relations(db: AsyncSession = Depends(get_db)):
    edges = (await db.scalars(select(TopicRelation).order_by(TopicRelation.created_at))).all()
    topics = (await db.scalars(select(HistoricalTopic))).all()
    public_ids = {topic.id: topic.public_id for topic in topics}
    return [_relation_out(edge, public_ids) for edge in edges]


async def _validate_relation(db: AsyncSession, payload: RelationWrite, current: TopicRelation | None = None):
    if payload.relation_type not in RELATION_TYPES:
        raise _http_error(422, "Loại quan hệ phải là PREREQUISITE, CAUSAL hoặc CHRONOLOGICAL.")
    source = await _find_topic(db, payload.source)
    target = await _find_topic(db, payload.target)
    if source.id == target.id:
        raise _http_error(422, "Không thể tạo quan hệ từ một chủ đề đến chính nó.")
    duplicate = await db.scalar(select(TopicRelation.id).where(
        TopicRelation.source_topic_id == source.id,
        TopicRelation.target_topic_id == target.id,
        TopicRelation.id != current.id if current else True,
    ))
    if duplicate:
        raise _http_error(409, "Quan hệ giữa hai chủ đề này đã tồn tại.")
    edges = (await db.scalars(select(TopicRelation))).all()
    adjacency: dict[UUID, list[UUID]] = defaultdict(list)
    for edge in edges:
        if current and edge.id == current.id:
            continue
        adjacency[edge.source_topic_id].append(edge.target_topic_id)
    stack = [target.id]
    seen: set[UUID] = set()
    while stack:
        node = stack.pop()
        if node == source.id:
            raise _http_error(422, "Không thể tạo quan hệ vì gây ra chu trình lặp trong cây tri thức.")
        if node not in seen:
            seen.add(node)
            stack.extend(adjacency[node])
    return source, target


@router.post("/relations", response_model=RelationResponse, status_code=status.HTTP_201_CREATED)
async def create_relation(
    payload: RelationWrite,
    db: AsyncSession = Depends(get_db),
    _teacher: User = Depends(require_teacher),
):
    source, target = await _validate_relation(db, payload)
    edge = TopicRelation(
        public_id=f"relation-{uuid4()}", source_topic_id=source.id, target_topic_id=target.id,
        relation_type=payload.relation_type,
        min_mastery_required=payload.min_mastery_required, description=payload.description,
        weight=1.0,
    )
    db.add(edge)
    await _commit_or_conflict(db, "Quan hệ giữa hai chủ đề này đã tồn tại.")
    await invalidate_graph_cache()
    await db.refresh(edge)
    return _relation_out(edge, {source.id: source.public_id, target.id: target.public_id})


@router.put("/relations/{relation_id}", response_model=RelationResponse)
async def update_relation(
    relation_id: str,
    payload: RelationWrite,
    db: AsyncSession = Depends(get_db),
    _teacher: User = Depends(require_teacher),
):
    edge = await _find_relation(db, relation_id)
    source, target = await _validate_relation(db, payload, edge)
    edge.source_topic_id, edge.target_topic_id = source.id, target.id
    edge.relation_type = payload.relation_type
    edge.min_mastery_required, edge.description = payload.min_mastery_required, payload.description
    await _commit_or_conflict(db, "Quan hệ giữa hai chủ đề này đã tồn tại.")
    await invalidate_graph_cache()
    await db.refresh(edge)
    return _relation_out(edge, {source.id: source.public_id, target.id: target.public_id})


@router.delete("/relations/{relation_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_relation(
    relation_id: str,
    db: AsyncSession = Depends(get_db),
    _teacher: User = Depends(require_teacher),
):
    edge = await _find_relation(db, relation_id)
    await db.delete(edge)
    await db.commit()
    await invalidate_graph_cache()


@router.patch("/{topic_id}/position", response_model=GraphNodeContract)
async def update_topic_position(
    topic_id: str,
    payload: TopicPositionWrite,
    db: AsyncSession = Depends(get_db),
    _teacher: User = Depends(require_teacher),
):
    topic = await _find_topic(db, topic_id)
    topic.coordinate_x, topic.coordinate_y = payload.coordinate_x, payload.coordinate_y
    topic.pos_x, topic.pos_y = payload.coordinate_x, payload.coordinate_y
    await db.commit()
    await invalidate_graph_cache()
    await db.refresh(topic)
    return GraphNodeContract(
        id=topic.public_id, code=topic.code, title=topic.title,
        period_id=topic.period.public_id, coordinate_x=topic.coordinate_x or 0,
        coordinate_y=topic.coordinate_y or 0,
    )


@router.post("", response_model=TopicResponse, status_code=status.HTTP_201_CREATED)
@lesson_router.post("", response_model=TopicResponse, status_code=status.HTTP_201_CREATED)
async def create_topic(
    payload: TopicWrite,
    db: AsyncSession = Depends(get_db),
    _teacher: User = Depends(require_teacher),
):
    code = _clean_required(payload.code, "Mã chủ đề", 50)
    title = _clean_required(payload.title, "Tên bài học", 200)
    summary = _clean_required(payload.summary, "Tóm tắt", 1_000_000)
    period = await _find_period(db, payload.period_id)
    if await db.scalar(select(HistoricalTopic.id).where(HistoricalTopic.code == code)):
        raise _http_error(409, "Mã chủ đề đã tồn tại.")
    topic = HistoricalTopic(
        public_id=_topic_public_id(code), period_id=period.id, code=code, title=title,
        summary=summary, content_markdown=payload.content_markdown,
        event_date=payload.event_date, historical_date=payload.event_date,
        location=payload.location, coordinate_x=payload.coordinate_x or 0,
        coordinate_y=payload.coordinate_y or 0, pos_x=payload.coordinate_x or 0, pos_y=payload.coordinate_y or 0,
    )
    db.add(topic)
    await _commit_or_conflict(db, "Mã chủ đề đã tồn tại hoặc ID chủ đề đã được sử dụng.")
    await invalidate_graph_cache()
    await db.refresh(topic)
    return _topic_out(topic, period)


@router.get("/{topic_id}", response_model=TopicResponse)
@lesson_router.get("/{topic_id}", response_model=TopicResponse)
async def get_topic(topic_id: str, db: AsyncSession = Depends(get_db)):
    topic = await _find_topic(db, topic_id)
    return _topic_out(topic)


@router.put("/{topic_id}", response_model=TopicResponse)
@lesson_router.put("/{topic_id}", response_model=TopicResponse)
async def update_topic(
    topic_id: str,
    payload: TopicWrite,
    db: AsyncSession = Depends(get_db),
    _teacher: User = Depends(require_teacher),
):
    topic = await _find_topic(db, topic_id)
    code = _clean_required(payload.code, "Mã chủ đề", 50)
    title = _clean_required(payload.title, "Tên bài học", 200)
    summary = _clean_required(payload.summary, "Tóm tắt", 1_000_000)
    period = await _find_period(db, payload.period_id)
    duplicate = await db.scalar(select(HistoricalTopic.id).where(
        HistoricalTopic.code == code, HistoricalTopic.id != topic.id
    ))
    if duplicate:
        raise _http_error(409, "Mã chủ đề đã tồn tại.")
    topic.code, topic.title, topic.period_id = code, title, period.id
    topic.summary, topic.content_markdown = summary, payload.content_markdown
    topic.event_date = topic.historical_date = payload.event_date
    topic.location = payload.location
    topic.coordinate_x = payload.coordinate_x if payload.coordinate_x is not None else topic.coordinate_x
    topic.coordinate_y = payload.coordinate_y if payload.coordinate_y is not None else topic.coordinate_y
    topic.pos_x, topic.pos_y = topic.coordinate_x, topic.coordinate_y
    await _commit_or_conflict(db, "Mã chủ đề đã tồn tại hoặc ID chủ đề đã được sử dụng.")
    await invalidate_graph_cache()
    await db.refresh(topic)
    return _topic_out(topic, period)


@router.delete("/{topic_id}", status_code=status.HTTP_204_NO_CONTENT)
@lesson_router.delete("/{topic_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_topic(
    topic_id: str,
    db: AsyncSession = Depends(get_db),
    _teacher: User = Depends(require_teacher),
):
    topic = await _find_topic(db, topic_id)
    if await db.scalar(select(TopicRelation.id).where(
        (TopicRelation.source_topic_id == topic.id) | (TopicRelation.target_topic_id == topic.id)
    ).limit(1)):
        raise _http_error(409, "Không thể xóa chủ đề vì vẫn còn cạnh quan hệ. Hãy gỡ các cạnh liên quan trước.")
    await db.delete(topic)
    await _commit_or_conflict(db, "Không thể xóa chủ đề vì vẫn còn dữ liệu phụ thuộc.")
    await invalidate_graph_cache()
