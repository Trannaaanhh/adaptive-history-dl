from uuid import UUID

from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from src.api.dependencies import require_role
from src.core.database import get_db
from src.models.entities import User
from src.schemas.curriculum import TopicCreate, TopicUpdate, TopicResponse
from src.services.topic_service import TopicService

router = APIRouter(prefix="/curriculum-topics", tags=["Topics"])
reader = require_role("STUDENT", "TEACHER", "ADMIN")
teacher = require_role("TEACHER", "ADMIN")


@router.get("", response_model=list[TopicResponse])
async def list_topics(
    db: AsyncSession = Depends(get_db),
    user: User = Depends(reader),
):
    return await TopicService(db).list()


@router.get("/{item_id}", response_model=TopicResponse)
async def get_topic(item_id: UUID, db: AsyncSession = Depends(get_db), user: User = Depends(reader)):
    return await TopicService(db).get(item_id)


@router.post("", response_model=TopicResponse, status_code=201)
async def create_topic(payload: TopicCreate, db: AsyncSession = Depends(get_db), user: User = Depends(teacher)):
    return await TopicService(db).create(payload)


@router.patch("/{item_id}", response_model=TopicResponse)
async def update_topic(item_id: UUID, payload: TopicUpdate, db: AsyncSession = Depends(get_db), user: User = Depends(teacher)):
    return await TopicService(db).update(item_id, payload)


@router.delete("/{item_id}", status_code=204)
async def delete_topic(item_id: UUID, db: AsyncSession = Depends(get_db), user: User = Depends(teacher)):
    await TopicService(db).delete(item_id)
    return Response(status_code=204)
