from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import func

from src.core.database import get_db
from src.core.security import require_role
from src.models.entities import (
    HistoricalPeriod, HistoricalTopic, TopicRelation, 
    StudentTopicMastery, Question, User
)
from src.schemas.dtos import (
    KnowledgeGraphResponse, TopicNodeResponse, TopicRelationResponse,
    HistoricalPeriodResponse, TopicDetailResponse, PrerequisiteInfo,
    TopicCreateRequest, TopicUpdateRequest
)

router = APIRouter(prefix="/topics", tags=["Knowledge Graph & Map"])

@router.get("/periods", response_model=List[HistoricalPeriodResponse])
async def list_historical_periods(db: AsyncSession = Depends(get_db)):
    """Lấy danh sách các thời kỳ lịch sử (1945–1954 và 1954–1975)."""
    result = await db.execute(select(HistoricalPeriod).order_by(HistoricalPeriod.order_index))
    return result.scalars().all()

@router.get("", response_model=List[TopicNodeResponse])
async def list_topics(
    period_id: Optional[UUID] = Query(None, description="Lọc theo thời kỳ lịch sử"),
    db: AsyncSession = Depends(get_db)
):
    """Lấy danh sách các chủ đề lịch sử."""
    stmt = select(HistoricalTopic).order_by(HistoricalTopic.pos_y, HistoricalTopic.pos_x)
    if period_id:
        stmt = stmt.where(HistoricalTopic.period_id == period_id)
    result = await db.execute(stmt)
    topics = result.scalars().all()
    return [
        TopicNodeResponse(
            id=t.id,
            code=t.code,
            title=t.title,
            summary=t.summary,
            historical_date=t.historical_date,
            pos_x=t.pos_x,
            pos_y=t.pos_y,
            period_id=t.period_id,
            mastery_score=0.0,
            color_status="GRAY"
        )
        for t in topics
    ]

@router.get("/graph", response_model=KnowledgeGraphResponse)
async def get_knowledge_graph(
    period_id: Optional[UUID] = Query(None, description="Lọc đồ thị theo thời kỳ"),
    student_id: Optional[UUID] = Query(None, description="UUID của học sinh để lấy màu sắc bản đồ"),
    db: AsyncSession = Depends(get_db)
):
    """Lấy nodes và edges của Cây tri thức DAG, kết hợp điểm mastery score nếu có."""
    # Lấy topics
    stmt = select(HistoricalTopic).order_by(HistoricalTopic.pos_y, HistoricalTopic.pos_x)
    if period_id:
        stmt = stmt.where(HistoricalTopic.period_id == period_id)
    topic_res = await db.execute(stmt)
    topics = topic_res.scalars().all()
    topic_ids = {t.id for t in topics}

    # Lấy relations (edges)
    rel_res = await db.execute(select(TopicRelation))
    all_relations = rel_res.scalars().all()
    # Chỉ giữ các cạnh có cả source và target nằm trong danh sách topics đang truy vấn
    filtered_relations = [
        r for r in all_relations
        if r.source_topic_id in topic_ids and r.target_topic_id in topic_ids
    ]

    # Lấy mastery scores nếu có student_id
    mastery_dict = {}
    if student_id:
        mastery_res = await db.execute(
            select(StudentTopicMastery).where(StudentTopicMastery.student_id == student_id)
        )
        for m in mastery_res.scalars().all():
            mastery_dict[m.topic_id] = (m.mastery_score, m.color_status)

    nodes = []
    for t in topics:
        score, color = mastery_dict.get(t.id, (0.0, "GRAY"))
        nodes.append(TopicNodeResponse(
            id=t.id,
            code=t.code,
            title=t.title,
            summary=t.summary,
            historical_date=t.historical_date,
            pos_x=t.pos_x,
            pos_y=t.pos_y,
            period_id=t.period_id,
            mastery_score=score,
            color_status=color
        ))

    edges = [
        TopicRelationResponse(
            source_topic_id=r.source_topic_id,
            target_topic_id=r.target_topic_id,
            relation_type=r.relation_type,
            weight=r.weight
        )
        for r in filtered_relations
    ]

    return KnowledgeGraphResponse(nodes=nodes, edges=edges)

@router.get("/{topic_id}", response_model=TopicDetailResponse)
async def get_topic_detail(topic_id: UUID, db: AsyncSession = Depends(get_db)):
    """Lấy toàn bộ chi tiết bài học Markdown, các điều kiện tiên quyết và số lượng câu hỏi."""
    result = await db.execute(select(HistoricalTopic).where(HistoricalTopic.id == topic_id))
    topic = result.scalars().first()
    if not topic:
        raise HTTPException(status_code=404, detail="Không tìm thấy chủ đề lịch sử này")

    # Lấy danh sách các chủ đề tiên quyết (prerequisites)
    prereq_stmt = (
        select(HistoricalTopic.id, HistoricalTopic.code, HistoricalTopic.title, TopicRelation.relation_type)
        .join(TopicRelation, TopicRelation.source_topic_id == HistoricalTopic.id)
        .where(TopicRelation.target_topic_id == topic_id)
    )
    prereq_res = await db.execute(prereq_stmt)
    prerequisites = [
        PrerequisiteInfo(
            id=row[0],
            code=row[1],
            title=row[2],
            relation_type=row[3]
        )
        for row in prereq_res.all()
    ]

    # Đếm số lượng câu hỏi liên quan
    q_count_stmt = select(func.count(Question.id)).where(Question.topic_id == topic_id)
    q_count_res = await db.execute(q_count_stmt)
    questions_count = q_count_res.scalar() or 0

    return TopicDetailResponse(
        id=topic.id,
        period_id=topic.period_id,
        code=topic.code,
        title=topic.title,
        summary=topic.summary,
        content_markdown=topic.content_markdown,
        historical_date=topic.historical_date,
        importance_weight=topic.importance_weight,
        pos_x=topic.pos_x,
        pos_y=topic.pos_y,
        prerequisites=prerequisites,
        questions_count=questions_count
    )

@router.post("", response_model=TopicNodeResponse)
async def create_topic(
    req: TopicCreateRequest,
    current_user: User = Depends(require_role(["TEACHER", "ADMIN"])),
    db: AsyncSession = Depends(get_db)
):
    """Giáo viên hoặc Admin tạo mới chủ đề lịch sử."""
    existing = await db.execute(select(HistoricalTopic).where(HistoricalTopic.code == req.code))
    if existing.scalars().first():
        raise HTTPException(status_code=400, detail="Mã chủ đề đã tồn tại")

    topic = HistoricalTopic(
        period_id=req.period_id,
        code=req.code,
        title=req.title,
        summary=req.summary,
        content_markdown=req.content_markdown,
        historical_date=req.historical_date,
        importance_weight=req.importance_weight,
        pos_x=req.pos_x,
        pos_y=req.pos_y
    )
    db.add(topic)
    await db.commit()
    await db.refresh(topic)

    return TopicNodeResponse(
        id=topic.id,
        code=topic.code,
        title=topic.title,
        summary=topic.summary,
        historical_date=topic.historical_date,
        pos_x=topic.pos_x,
        pos_y=topic.pos_y,
        period_id=topic.period_id,
        mastery_score=0.0,
        color_status="GRAY"
    )

@router.put("/{topic_id}", response_model=TopicDetailResponse)
async def update_topic(
    topic_id: UUID,
    req: TopicUpdateRequest,
    current_user: User = Depends(require_role(["TEACHER", "ADMIN"])),
    db: AsyncSession = Depends(get_db)
):
    """Cập nhật thông tin chủ đề / vị trí node trên đồ thị."""
    result = await db.execute(select(HistoricalTopic).where(HistoricalTopic.id == topic_id))
    topic = result.scalars().first()
    if not topic:
        raise HTTPException(status_code=404, detail="Không tìm thấy chủ đề")

    if req.title is not None: topic.title = req.title
    if req.summary is not None: topic.summary = req.summary
    if req.content_markdown is not None: topic.content_markdown = req.content_markdown
    if req.historical_date is not None: topic.historical_date = req.historical_date
    if req.importance_weight is not None: topic.importance_weight = req.importance_weight
    if req.pos_x is not None: topic.pos_x = req.pos_x
    if req.pos_y is not None: topic.pos_y = req.pos_y

    await db.commit()
    await db.refresh(topic)
    return await get_topic_detail(topic_id, db)

@router.delete("/{topic_id}")
async def delete_topic(
    topic_id: UUID,
    current_user: User = Depends(require_role(["TEACHER", "ADMIN"])),
    db: AsyncSession = Depends(get_db)
):
    """Xóa chủ đề khỏi hệ thống."""
    result = await db.execute(select(HistoricalTopic).where(HistoricalTopic.id == topic_id))
    topic = result.scalars().first()
    if not topic:
        raise HTTPException(status_code=404, detail="Không tìm thấy chủ đề")

    await db.delete(topic)
    await db.commit()
    return {"success": True, "message": "Đã xóa chủ đề thành công"}
