from src.services.workspace_grants import feature_user
import logging
from src.services.publication import available_question
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, Response, status
from sqlalchemy import column, delete, exists, inspect, or_, select, table
from sqlalchemy.exc import IntegrityError
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.database import get_db
from src.core.security import require_role, get_current_user
from src.models.entities import HistoricalPeriod, HistoricalTopic, TopicRelation, User, Question
from src.models.assessment import StudentTopicMastery
from src.services.recommendation_service import learning_path, load_learning_data
from src.schemas.content_graph import (
    GraphEdge,
    GraphNode,
    KnowledgeGraphResponse,
    PeriodCreate,
    PeriodResponse,
    PeriodUpdate,
    RelationCreate,
    RelationResponse,
    RelationUpdate,
    TopicCreate,
    TopicDetail,
    TopicListItem,
    TopicPositionPatch,
    TopicUpdate,
)
from src.services.content_graph import (
    build_graph,
    ensure_acyclic,
    get_graph_cache,
    invalidate_graph_cache,
    read_graph_cache,
    write_graph_cache,
)

logger = logging.getLogger(__name__)
router = APIRouter(prefix="/topics", tags=["Content & Knowledge Graph"])


async def _commit(db: AsyncSession, detail: str = "Dữ liệu bị trùng hoặc đang được tham chiếu") -> None:
    try:
        await db.commit()
    except IntegrityError as exc:
        await db.rollback()
        logger.info("Content graph integrity conflict: %s", type(exc).__name__)
        raise HTTPException(status_code=409, detail=detail) from exc


async def _period_or_404(db: AsyncSession, period_id: UUID) -> HistoricalPeriod:
    row = await db.get(HistoricalPeriod, period_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy thời kỳ")
    return row


async def _topic_or_404(db: AsyncSession, topic_id: UUID, *, lock: bool = False) -> HistoricalTopic:
    row = await db.scalar(select(HistoricalTopic).where(HistoricalTopic.id == topic_id).with_for_update()) if lock else await db.get(HistoricalTopic, topic_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy chủ đề")
    return row


async def _relation_or_404(db: AsyncSession, relation_id: UUID) -> TopicRelation:
    row = await db.get(TopicRelation, relation_id)
    if row is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy quan hệ")
    return row


async def _check_topic_exists(db: AsyncSession, topic_id: UUID) -> None:
    if await db.get(HistoricalTopic, topic_id) is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy chủ đề nguồn hoặc đích")


async def _topic_references(db: AsyncSession, topic_id: UUID) -> list[str]:
    # Inspect real FKs, including tables with CASCADE/SET NULL, before deleting.
    # This also covers newer workflow tables without ignoring database errors.
    connection = await db.connection()
    foreign_keys = await connection.run_sync(lambda conn: inspect(conn).get_multi_foreign_keys())
    targets = {
        (schema, name, constrained)
        for (schema, name), keys in foreign_keys.items()
        if name != TopicRelation.__tablename__
        for key in keys
        if key['referred_table'] == HistoricalTopic.__tablename__
        and key.get('referred_schema') in (None, HistoricalTopic.__table__.schema, connection.dialect.default_schema_name)
        for constrained, referred in zip(key['constrained_columns'], key['referred_columns'])
        if referred == 'id'
    }
    found = set()
    for schema, name, field in sorted(targets, key=lambda value: tuple(part or '' for part in value)):
        reference = table(name, column(field, HistoricalTopic.id.type), schema=schema)
        if await db.scalar(select(exists().where(reference.c[field] == topic_id))):
            found.add(name)
    return sorted(found)


async def _ensure_acyclic(
    db: AsyncSession, source: UUID, target: UUID, exclude_edge_id: UUID | None = None
) -> None:
    query = select(TopicRelation.source_topic_id, TopicRelation.target_topic_id)
    if exclude_edge_id is not None:
        query = query.where(TopicRelation.id != exclude_edge_id)
    edges = (await db.execute(query)).all()
    try:
        ensure_acyclic(edges, source, target)
    except ValueError as exc:
        raise HTTPException(status_code=422, detail=str(exc)) from exc


@router.get("/graph", response_model=KnowledgeGraphResponse)
async def get_knowledge_graph(
    db: AsyncSession = Depends(get_db),
    cache=Depends(get_graph_cache),
):
    cached = await read_graph_cache(cache)
    if cached is not None:
        return cached
    graph = await build_graph(db)
    await write_graph_cache(cache, graph)
    return graph


@router.get("/graph-with-mastery", response_model=KnowledgeGraphResponse)
async def get_knowledge_graph_with_mastery(
    user: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    grade: int | None = None,
    textbook: str | None = None,
):
    """
    Trả về cấu trúc cây tri thức kèm điểm mastery thực tế của học sinh đang đăng nhập
    từ bảng student_topic_mastery (được tính bằng mô hình Deep Knowledge Tracing).
    """
    base_graph = await build_graph(db)

    topics, edges, scores, rows = await load_learning_data(db, user.id)
    try:
        states, _ = learning_path(topics, edges, scores)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
    enriched_nodes = [GraphNode(**node, mastery_score=scores.get(node['id']),
                               mastery_updated_at=rows[node['id']].last_assessment_at if node['id'] in rows else None,
                               **states[node['id']]) for node in base_graph['nodes']]
    if grade is not None or textbook is not None:
        from src.models.workflows import TeachingDocument, QuestionProvenance
        if grade not in range(6,13) or not textbook or not textbook.strip() or len(textbook)>120:
            raise HTTPException(422,'Chọn khối và bộ sách hợp lệ')
        ids=set((await db.execute(select(TeachingDocument.topic_id).where(TeachingDocument.grade==grade,TeachingDocument.textbook==textbook,TeachingDocument.status=='PUBLISHED'))).scalars())
        ids.update((await db.execute(select(Question.topic_id).join(QuestionProvenance).where(
            QuestionProvenance.grade==grade,QuestionProvenance.textbook==textbook,
            available_question()))).scalars())
        enriched_nodes=[n for n in enriched_nodes if str(n.id) in {str(id) for id in ids}]
        included={str(n.id) for n in enriched_nodes}
        return KnowledgeGraphResponse(nodes=enriched_nodes,edges=[e for e in base_graph['edges'] if str(e['source']) in included and str(e['target']) in included])
    return KnowledgeGraphResponse(nodes=enriched_nodes, edges=base_graph['edges'])


@router.get("/periods", response_model=list[PeriodResponse])
async def list_periods(
    db: AsyncSession = Depends(get_db)
):
    return (await db.execute(select(HistoricalPeriod).order_by(HistoricalPeriod.order_index, HistoricalPeriod.start_year))).scalars().all()


@router.post("/periods", response_model=PeriodResponse, status_code=status.HTTP_201_CREATED)
async def create_period(
    payload: PeriodCreate,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(feature_user('curriculum')),
    cache=Depends(get_graph_cache),
):
    row = HistoricalPeriod(**payload.model_dump())
    db.add(row)
    await _commit(db, "Slug thời kỳ đã tồn tại")
    await db.refresh(row)
    await invalidate_graph_cache(cache)
    return row


@router.put("/periods/{period_id}", response_model=PeriodResponse)
async def update_period(
    period_id: UUID,
    payload: PeriodUpdate,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(feature_user('curriculum')),
    cache=Depends(get_graph_cache),
):
    row = await _period_or_404(db, period_id)
    for key, value in payload.model_dump().items():
        setattr(row, key, value)
    await _commit(db, "Slug thời kỳ đã tồn tại")
    await db.refresh(row)
    await invalidate_graph_cache(cache)
    return row


@router.delete("/periods/{period_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_period(
    period_id: UUID,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(feature_user('curriculum')),
    cache=Depends(get_graph_cache),
):
    row = await _period_or_404(db, period_id)
    has_topics = await db.scalar(select(exists().where(HistoricalTopic.period_id == period_id)))
    if has_topics:
        raise HTTPException(status_code=409, detail="Chưa thể xóa thời kỳ vì vẫn còn bài học. Hãy chuyển hoặc xử lý các bài học trước.")
    await db.delete(row)
    await _commit(db, "Không thể xóa thời kỳ do historical_topics đang tham chiếu")
    await invalidate_graph_cache(cache)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("/relations", response_model=list[RelationResponse])
async def list_relations(
    db: AsyncSession = Depends(get_db)
):
    return (await db.execute(select(TopicRelation).order_by(TopicRelation.id))).scalars().all()


@router.post("/relations", response_model=RelationResponse, status_code=status.HTTP_201_CREATED)
async def create_relation(
    payload: RelationCreate,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(feature_user('curriculum')),
    cache=Depends(get_graph_cache),
):
    await _check_topic_exists(db, payload.source_topic_id)
    await _check_topic_exists(db, payload.target_topic_id)
    await _ensure_acyclic(db, payload.source_topic_id, payload.target_topic_id)
    row = TopicRelation(**payload.model_dump())
    db.add(row)
    await _commit(db, "Cặp chủ đề này đã có quan hệ")
    await db.refresh(row)
    await invalidate_graph_cache(cache)
    return row


@router.put("/relations/{relation_id}", response_model=RelationResponse)
async def update_relation(
    relation_id: UUID,
    payload: RelationUpdate,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(feature_user('curriculum')),
    cache=Depends(get_graph_cache),
):
    row = await _relation_or_404(db, relation_id)
    await _check_topic_exists(db, payload.source_topic_id)
    await _check_topic_exists(db, payload.target_topic_id)
    await _ensure_acyclic(db, payload.source_topic_id, payload.target_topic_id, relation_id)
    for key, value in payload.model_dump().items():
        setattr(row, key, value)
    await _commit(db, "Cặp chủ đề này đã có quan hệ")
    await db.refresh(row)
    await invalidate_graph_cache(cache)
    return row


@router.delete("/relations/{relation_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_relation(
    relation_id: UUID,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(feature_user('curriculum')),
    cache=Depends(get_graph_cache),
):
    row = await _relation_or_404(db, relation_id)
    await db.delete(row)
    await _commit(db)
    await invalidate_graph_cache(cache)
    return Response(status_code=status.HTTP_204_NO_CONTENT)


@router.get("", response_model=list[TopicListItem])
async def list_topics(
    period_id: UUID | None = Query(None),
    db: AsyncSession = Depends(get_db),
):
    query = select(HistoricalTopic).join(HistoricalPeriod).order_by(HistoricalPeriod.order_index, HistoricalTopic.code)
    if period_id is not None:
        await _period_or_404(db, period_id)
        query = query.where(HistoricalTopic.period_id == period_id)
    return (await db.execute(query)).scalars().all()


@router.get("/{topic_id}", response_model=TopicDetail)
async def get_topic(
    topic_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    return await _topic_or_404(db, topic_id)


@router.post("", response_model=TopicDetail, status_code=status.HTTP_201_CREATED)
async def create_topic(
    payload: TopicCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(feature_user('curriculum')),
    cache=Depends(get_graph_cache),
):
    await _period_or_404(db, payload.period_id)
    row = HistoricalTopic(**payload.model_dump(), created_by=user.id)
    db.add(row)
    await _commit(db, "Mã chủ đề đã tồn tại")
    await db.refresh(row)
    await invalidate_graph_cache(cache)
    return row


@router.put("/{topic_id}", response_model=TopicDetail)
async def update_topic(
    topic_id: UUID,
    payload: TopicUpdate,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(feature_user('curriculum')),
    cache=Depends(get_graph_cache),
):
    row = await _topic_or_404(db, topic_id)
    await _period_or_404(db, payload.period_id)
    for key, value in payload.model_dump().items():
        setattr(row, key, value)
    await _commit(db, "Mã chủ đề đã tồn tại")
    await db.refresh(row)
    await invalidate_graph_cache(cache)
    return row


@router.patch("/{topic_id}/position", response_model=TopicDetail)
async def patch_topic_position(
    topic_id: UUID,
    payload: TopicPositionPatch,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(feature_user('curriculum')),
    cache=Depends(get_graph_cache),
):
    row = await _topic_or_404(db, topic_id)
    row.coordinate_x = payload.coordinate_x
    row.coordinate_y = payload.coordinate_y
    await _commit(db)
    await db.refresh(row)
    await invalidate_graph_cache(cache)
    return row


@router.delete("/{topic_id}", status_code=status.HTTP_204_NO_CONTENT)
async def delete_topic(
    topic_id: UUID,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(feature_user('curriculum')),
    cache=Depends(get_graph_cache),
):
    row = await _topic_or_404(db, topic_id, lock=True)
    references = await _topic_references(db, topic_id)
    if references:
        labels = {
            'questions': 'câu hỏi', 'teaching_documents': 'tài liệu nguồn',
            'cat_sessions': 'phiên kiểm tra', 'student_topic_mastery': 'mức độ nắm bài',
            'student_notebook_notes': 'ghi chú học sinh', 'remedial_packages': 'gói ôn tập',
            'campaign_events': 'mốc Timeline', 'historical_artifacts': 'tư liệu hiện vật',
            'topic_multimedia': 'học liệu đa phương tiện',
        }
        raise HTTPException(status_code=409, detail="Chưa thể xóa chủ đề vì đang được dùng trong: " + ", ".join(labels.get(name, name) for name in references) + ". Dữ liệu liên quan được giữ nguyên.")
    await db.execute(delete(TopicRelation).where(or_(
        TopicRelation.source_topic_id == topic_id,
        TopicRelation.target_topic_id == topic_id,
    )))
    await db.delete(row)
    await _commit(db)
    await invalidate_graph_cache(cache)
    return Response(status_code=status.HTTP_204_NO_CONTENT)
