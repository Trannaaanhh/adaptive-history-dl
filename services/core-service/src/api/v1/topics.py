from uuid import UUID

from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from src.api.dependencies import require_role
from src.core.database import get_db
from src.models.entities import User
from src.schemas.topic_graph import (
    GraphEdgeResponse,
    GraphNodeResponse,
    TopicGraphResponse,
    TopicPositionUpdate,
    TopicRelationCreate,
    TopicRelationResponse,
    TopicRelationUpdate,
)
from src.services.topic_graph_service import TopicGraphService

router = APIRouter(prefix="/topics", tags=["Knowledge Graph"])
reader = require_role("STUDENT", "TEACHER")
teacher = require_role("TEACHER")


def edge_response(relation) -> TopicRelationResponse:
    return TopicRelationResponse(
        id=relation.id,
        source=relation.source_topic_id,
        target=relation.target_topic_id,
        relation_type=relation.relation_type,
    )


@router.get("/graph", response_model=TopicGraphResponse)
async def get_topic_graph(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(reader),
):
    nodes, relations = await TopicGraphService(db).graph()
    return TopicGraphResponse(
        nodes=[GraphNodeResponse.model_validate(topic) for topic in nodes],
        edges=[
            GraphEdgeResponse(
                id=relation.id,
                source=relation.source_topic_id,
                target=relation.target_topic_id,
                relation_type=relation.relation_type,
            )
            for relation in relations
        ],
    )


@router.get("/relations", response_model=list[TopicRelationResponse])
async def list_topic_relations(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(reader),
):
    relations = await TopicGraphService(db).list_relations()
    return [edge_response(relation) for relation in relations]


@router.post("/relations", response_model=TopicRelationResponse, status_code=201)
async def create_topic_relation(
    payload: TopicRelationCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(teacher),
):
    relation = await TopicGraphService(db).create_relation(payload)
    return edge_response(relation)


@router.patch("/relations/{relation_id}", response_model=TopicRelationResponse)
async def update_topic_relation(
    relation_id: UUID,
    payload: TopicRelationUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(teacher),
):
    relation = await TopicGraphService(db).update_relation(relation_id, payload)
    return edge_response(relation)


@router.delete("/relations/{relation_id}", status_code=204)
async def delete_topic_relation(
    relation_id: UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(teacher),
):
    await TopicGraphService(db).delete_relation(relation_id)
    return Response(status_code=204)


@router.patch("/{topic_id}/position", response_model=GraphNodeResponse)
async def update_topic_position(
    topic_id: UUID,
    payload: TopicPositionUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(teacher),
):
    topic = await TopicGraphService(db).update_position(
        topic_id,
        payload.coordinate_x,
        payload.coordinate_y,
    )
    return GraphNodeResponse.model_validate(topic)
