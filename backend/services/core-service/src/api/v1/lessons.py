from uuid import UUID

from fastapi import APIRouter, Depends, Response
from sqlalchemy.ext.asyncio import AsyncSession

from src.api.dependencies import require_role
from src.core.database import get_db
from src.models.entities import User
from src.schemas.curriculum import LessonCreate, LessonUpdate, LessonResponse, LessonDetailResponse
from src.services.lesson_service import LessonService

router = APIRouter(prefix="/lessons", tags=["Lessons"])
reader = require_role("STUDENT", "TEACHER", "ADMIN")
teacher = require_role("TEACHER", "ADMIN")


@router.get("", response_model=list[LessonResponse])
async def list_lessons(
    chapter_id: UUID | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(reader),
):
    return await LessonService(db).list(chapter_id)


@router.get("/{item_id}", response_model=LessonDetailResponse)
async def get_lesson(item_id: UUID, db: AsyncSession = Depends(get_db), user: User = Depends(reader)):
    return await LessonService(db).get(item_id)


@router.post("", response_model=LessonDetailResponse, status_code=201)
async def create_lesson(payload: LessonCreate, db: AsyncSession = Depends(get_db), user: User = Depends(teacher)):
    return await LessonService(db).create(payload, created_by=user.id)


@router.patch("/{item_id}", response_model=LessonDetailResponse)
async def update_lesson(item_id: UUID, payload: LessonUpdate, db: AsyncSession = Depends(get_db), user: User = Depends(teacher)):
    return await LessonService(db).update(item_id, payload)


@router.delete("/{item_id}", status_code=204)
async def delete_lesson(item_id: UUID, db: AsyncSession = Depends(get_db), user: User = Depends(teacher)):
    await LessonService(db).delete(item_id)
    return Response(status_code=204)
