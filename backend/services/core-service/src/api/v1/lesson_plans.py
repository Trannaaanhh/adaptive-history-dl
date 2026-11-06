from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, Depends, Path, Query
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.database import get_db
from src.models.user import User
from src.schemas.lesson_plans import (
    LessonPlanCreate, LessonPlanList, LessonPlanResponse, LessonPlanRestore,
    LessonPlanUpdate, LessonPlanVersionList, LessonPlanVersionResponse,
)
from src.services.lesson_plans import LessonPlanService
from src.services.workspaces import workspace

router = APIRouter(prefix='/teacher/lesson-plans', tags=['Teacher lesson plans'])
teacher = workspace('SUBJECT_TEACHER')
Limit = Annotated[int, Query(ge=1, le=100)]
Offset = Annotated[int, Query(ge=0)]
Version = Annotated[int, Path(ge=1)]


def service(user: User = Depends(teacher), db: AsyncSession = Depends(get_db)):
    return LessonPlanService(db, user)


@router.post('', response_model=LessonPlanResponse, status_code=201)
async def create_plan(payload: LessonPlanCreate, plans: LessonPlanService = Depends(service)):
    return await plans.create(payload)


@router.get('', response_model=LessonPlanList)
async def list_plans(classroom_id: UUID | None = None, lesson_id: UUID | None = None,
                     limit: Limit = 20, offset: Offset = 0, q: str = Query('', max_length=200),
                     plans: LessonPlanService = Depends(service)):
    return await plans.list(classroom_id, lesson_id, limit, offset, q)


@router.get('/{plan_id}', response_model=LessonPlanResponse)
async def get_plan(plan_id: UUID, plans: LessonPlanService = Depends(service)):
    return await plans.get(plan_id)


@router.patch('/{plan_id}', response_model=LessonPlanResponse)
async def save_draft(plan_id: UUID, payload: LessonPlanUpdate, plans: LessonPlanService = Depends(service)):
    return await plans.update(plan_id, payload)


@router.get('/{plan_id}/versions', response_model=LessonPlanVersionList)
async def list_versions(plan_id: UUID, limit: Limit = 20, offset: Offset = 0,
                        plans: LessonPlanService = Depends(service)):
    return await plans.versions(plan_id, limit, offset)


@router.get('/{plan_id}/versions/{version}', response_model=LessonPlanVersionResponse)
async def get_version(plan_id: UUID, version: Version, plans: LessonPlanService = Depends(service)):
    return await plans.version(plan_id, version)


@router.post('/{plan_id}/versions/{version}/restore', response_model=LessonPlanResponse)
async def restore_version(plan_id: UUID, version: Version, payload: LessonPlanRestore,
                          plans: LessonPlanService = Depends(service)):
    return await plans.restore(plan_id, version, payload)
