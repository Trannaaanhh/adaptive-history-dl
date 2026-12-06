from uuid import UUID

from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from src.api.dependencies import require_role
from src.core.database import get_db
from src.models.entities import User
from src.schemas.curriculum import ChapterCreate, ChapterUpdate, ChapterResponse
from src.services.chapter_service import ChapterService

router = APIRouter(prefix="/chapters", tags=["Chapters"])
reader = require_role("STUDENT", "TEACHER", "ADMIN")
teacher = require_role("TEACHER", "ADMIN")


@router.get("", response_model=list[ChapterResponse])
async def list_chapters(
    topic_id: UUID | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(reader),
):
    return await ChapterService(db).list(topic_id)


@router.get("/{item_id}", response_model=ChapterResponse)
async def get_chapter(item_id: UUID, db: AsyncSession = Depends(get_db), user: User = Depends(reader)):
    return await ChapterService(db).get(item_id)


@router.post("", response_model=ChapterResponse, status_code=201)
async def create_chapter(payload: ChapterCreate, db: AsyncSession = Depends(get_db), user: User = Depends(teacher)):
    return await ChapterService(db).create(payload)


@router.patch("/{item_id}", response_model=ChapterResponse)
async def update_chapter(item_id: UUID, payload: ChapterUpdate, db: AsyncSession = Depends(get_db), user: User = Depends(teacher)):
    return await ChapterService(db).update(item_id, payload)


@router.delete("/{item_id}", status_code=204)
async def delete_chapter(item_id: UUID, db: AsyncSession = Depends(get_db), user: User = Depends(teacher)):
    await ChapterService(db).delete(item_id)
    return Response(status_code=204)
