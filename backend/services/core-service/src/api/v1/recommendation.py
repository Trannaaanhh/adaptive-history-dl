from src.services.workspace_grants import feature_user
from datetime import datetime, timezone
import asyncio
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from src.core.database import get_db
from src.core.security import require_role
from src.models.assessment import CATSession
from src.models.user import User
from src.services.recommendation_service import learning_path, load_learning_data

router = APIRouter(prefix='/recommendation', tags=['Adaptive Learning'])


async def completed_session(db, session_id, user_id):
    session = await db.get(CATSession, session_id)
    if session is None or session.student_id != user_id:
        raise HTTPException(404, 'Không tìm thấy phiên CAT của bạn')
    if session.status != 'COMPLETED' or session.completed_at is None:
        raise HTTPException(409, 'Phiên CAT chưa kết thúc')
    return session


@router.post('/retry', status_code=202)
async def retry_recommendation(after_session_id: UUID,
                               user: User = Depends(feature_user('student')),
                               db: AsyncSession = Depends(get_db)):
    await completed_session(db, after_session_id, user.id)
    from src.workers.celery_app import celery_app
    try:
        job = await asyncio.to_thread(celery_app.send_task, 'tasks.recalculate_student_mastery',
                                args=[str(user.id)], retry=False)
    except Exception as exc:
        raise HTTPException(503, 'Chưa kết nối được hàng đợi cập nhật mastery. Hãy thử lại sau.') from exc
    return {'status': 'QUEUED', 'after_session_id': after_session_id, 'task_id': job.id}


@router.get('/path')
async def recommendation_path(after_session_id: UUID | None = None,
                              user: User = Depends(feature_user('student')),
                              db: AsyncSession = Depends(get_db)):
    session = None
    if after_session_id:
        session = await completed_session(db, after_session_id, user.id)
    topics, edges, scores, rows = await load_learning_data(db, user.id)
    tracked = [t for t in topics if not str(t.get('code', '')).startswith('CUSTOM_')]
    pending = bool(session and (not tracked or any(
        t['id'] not in rows or rows[t['id']].last_assessment_at < session.completed_at for t in tracked)))
    updated_at = min((row.last_assessment_at for row in rows.values()), default=None)
    if pending:
        return {'status': 'PENDING', 'experimental': True, 'items': [], 'retry_after_ms': 1000,
                'mastery_updated_at': updated_at, 'after_session_id': after_session_id}
    try:
        _, items = learning_path(topics, edges, scores)
    except ValueError as exc:
        raise HTTPException(409, str(exc)) from exc
    return {'status': 'READY', 'experimental': True, 'items': items,
            'mastery_updated_at': updated_at, 'generated_at': datetime.now(timezone.utc),
            'after_session_id': after_session_id, 'unassessed_count': len(topics) - len(rows)}
