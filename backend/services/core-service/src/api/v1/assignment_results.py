from src.services.workspace_grants import feature_user, feature_room, feature_class_query
from uuid import UUID

from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession

from src.core.database import get_db
from src.core.security import require_role
from src.models.user import User
from src.schemas.assignment_results import AssignmentResults
from src.services.assignment_results import assignment_results

router = APIRouter(prefix='/teacher/assignments', tags=['Teacher assignment results'])


@router.get('/{assignment_id}', response_model=AssignmentResults)
async def get_assignment_results(assignment_id: UUID,
                                 user: User = Depends(feature_user('assignments',('SUBJECT_TEACHER','ADMIN'))),
                                 db: AsyncSession = Depends(get_db)):
    return await assignment_results(db, user, assignment_id)
