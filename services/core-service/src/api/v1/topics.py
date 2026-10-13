from fastapi import APIRouter, Depends, Query, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from typing import Optional
from uuid import UUID
from src.core.database import get_db
from src.core.security import get_current_user
from src.models.entities import User
from src.models.entities import HistoricalTopic, TopicRelation, StudentTopicMastery, Classroom, ClassroomStudent
from src.schemas.dtos import KnowledgeGraphResponse, TopicNodeResponse, TopicRelationResponse

router = APIRouter(prefix="/topics", tags=["Knowledge Graph & Map"])

@router.get("/graph", response_model=KnowledgeGraphResponse)
async def get_knowledge_graph(
    student_id: Optional[UUID] = Query(None, description="UUID của học sinh để lấy màu sắc bản đồ"),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_user)
):
    if user.role == "STUDENT" and student_id and student_id != user.id:
        raise HTTPException(status_code=403, detail="Không có quyền xem kết quả học sinh khác")
    if user.role == "STUDENT":
        student_id = user.id
    if user.role == "TEACHER" and student_id:
        membership = (await db.execute(
            select(ClassroomStudent.id).join(Classroom, Classroom.id == ClassroomStudent.classroom_id).where(
                Classroom.teacher_id == user.id, ClassroomStudent.student_id == student_id
            )
        )).first()
        if not membership:
            raise HTTPException(status_code=403, detail="Học sinh không thuộc lớp của giáo viên")
    # Lấy toàn bộ topics
    topic_res = await db.execute(select(HistoricalTopic).order_by(HistoricalTopic.created_at))
    topics = topic_res.scalars().all()

    # Lấy toàn bộ relations (edges)
    rel_res = await db.execute(select(TopicRelation))
    relations = rel_res.scalars().all()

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
        for r in relations
    ]

    return KnowledgeGraphResponse(nodes=nodes, edges=edges)
