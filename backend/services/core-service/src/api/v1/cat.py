from src.services.workspace_grants import feature_user
"""Authenticated CAT API. Row locks cover validate -> AI -> append -> next item."""
import logging
from datetime import datetime, timezone
from uuid import UUID

logger = logging.getLogger(__name__)

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select, or_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.exc import IntegrityError

from src.core.database import get_db
from src.core.security import get_current_user
from src.models.entities import CATSession, UserInteraction, User, HistoricalTopic, Question
from src.models.encoding import InteractionEncodingState
from src.services.interaction_logger import request_encoding
from src.services.publication import available_question
from src.schemas.cat import (
    StartCATRequest, CATNextQuestionResponse, SubmitAnswerRequest, SubmitAnswerResponse,
    CATResultResponse, CATResultItem, FinishCATRequest,
)
from src.services.cat_ai import CATAIClient, get_cat_ai
from src.services.cat_service import (
    ENGINE_VERSION, owned_session, state, candidates, calculation_payload, submit_response,
)

router = APIRouter(prefix="/cat", tags=["Computerized Adaptive Testing (CAT)"])


def selected_answer(row):
    return (row.question_snapshot or {}).get('selected_option_id') or str(row.selected_option_id)


async def pending_question_available(db, session):
    if not session or not session.pending_question_id:
        return True
    return bool(await db.scalar(select(Question.id).where(
        Question.id == session.pending_question_id, available_question())))


async def resolve_topic(db, identifier):
    if identifier is None:
        return None
    try:
        topic_uuid = UUID(identifier)
        condition = HistoricalTopic.id == topic_uuid
    except ValueError:
        # Public URLs use topic-... while assessment FKs use the canonical UUID.
        code = "TOPIC_" + identifier.removeprefix("topic-").replace("-", "_").upper()
        condition = or_(HistoricalTopic.code == identifier, HistoricalTopic.code == code)
    topic = (await db.execute(select(HistoricalTopic).where(condition))).scalars().first()
    if topic is None:
        raise HTTPException(404, "Không tìm thấy chủ đề kiểm tra")
    return topic.id


@router.post("/start", response_model=CATNextQuestionResponse)
async def start_cat_session(
    payload: StartCATRequest,
    student_id: UUID | None = None,  # legacy query accepted; identity always comes from JWT
    user: User = Depends(feature_user('cat')),
    db: AsyncSession = Depends(get_db),
    ai: CATAIClient = Depends(get_cat_ai),
):
    if payload.document_id is None:
        raise HTTPException(422, "Hãy mở một tài liệu trong Tự học để bắt đầu CAT")
    if student_id is not None and student_id != user.id:
        raise HTTPException(403, "Không được tạo phiên cho học sinh khác")
    try:
        # Serializes duplicate starts for the same student across all workers.
        await db.execute(select(User.id).where(User.id == user.id).with_for_update())
        if payload.document_id:
            from src.api.v1.learning_library import published
            doc=await published(db,payload.document_id)
            from src.services.library_workspace import configuration,version
            if payload.library_version!=version(doc,await configuration(db,doc)):raise HTTPException(409,'Tài liệu đã đổi phiên bản; mở lại thư viện')
            if payload.grade!=doc.grade or payload.textbook!=doc.textbook:raise HTTPException(422,'Phạm vi CAT phải khớp tài liệu')
        topic_id = await resolve_topic(db, payload.topic_id)
        if payload.request_id:
            existing = (await db.execute(select(CATSession).where(
                CATSession.student_id == user.id, CATSession.start_request_id == payload.request_id
            ))).scalars().first()
            if existing:
                if (existing.library_version != payload.library_version or existing.document_id != payload.document_id or existing.grade != payload.grade or existing.textbook != payload.textbook or existing.target_topic_id != topic_id or existing.irt_model != payload.irt_model
                        or existing.min_questions != payload.min_questions or existing.max_questions != payload.max_questions
                        or existing.precision_threshold != payload.precision_threshold):
                    raise HTTPException(409, "Mã bắt đầu phiên đã được dùng với cấu hình khác")
                if not await pending_question_available(db,existing):
                    raise HTTPException(409,'Phiên cũ chứa câu hỏi bị thu hồi; hãy bắt đầu phiên mới')
                return state(existing)
        bank = await candidates(db, topic_id, [], payload.irt_model, payload.grade, payload.textbook, payload.document_id)
        if len(bank) < payload.min_questions:
            raise HTTPException(422, f"Ngân hàng chỉ có {len(bank)} câu hợp lệ trong phạm vi này; cần tối thiểu {payload.min_questions} câu.")
        session = CATSession(
            student_id=user.id, target_topic_id=topic_id, initial_theta=0.0, final_theta=0.0,
            grade=payload.grade, textbook=payload.textbook, document_id=payload.document_id, library_version=payload.library_version,
            standard_error=1.0, total_questions_answered=0, status="IN_PROGRESS",
            engine_version=ENGINE_VERSION, start_request_id=payload.request_id,
            irt_model=payload.irt_model, min_questions=payload.min_questions,
            max_questions=payload.max_questions, precision_threshold=payload.precision_threshold,
            prior_mean=0.0, prior_std=1.0,
        )
        calculation = await ai.step(calculation_payload(session, [], bank))
        if calculation.stop_reason is not None:
            raise HTTPException(502, "AI Engine trả trạng thái khởi tạo không hợp lệ")
        session.pending_question_id = UUID(calculation.selected_question_id)
        session.pending_snapshot = bank[calculation.selected_question_id]
        db.add(session)
        await db.flush()
        result = state(session)
        await db.commit()
        return result
    except Exception:
        await db.rollback()
        raise


@router.post('/submit-answer', response_model=SubmitAnswerResponse)
@router.post("/submit-answer", response_model=SubmitAnswerResponse, include_in_schema=False)
@router.post("/submit", response_model=SubmitAnswerResponse)
async def submit_cat_answer(
    payload: SubmitAnswerRequest,
    user: User = Depends(feature_user('cat')),
    db: AsyncSession = Depends(get_db),
    ai: CATAIClient = Depends(get_cat_ai),
):
    try:
        # Serialize all sessions of a student so their interaction IDs form a
        # committed order. Always acquire User before CATSession, as start does.
        await db.execute(select(User.id).where(User.id == user.id).with_for_update())
        session = await owned_session(db, payload.session_id, user.id, lock=True)
        history_rows = (await db.execute(select(UserInteraction).where(
            UserInteraction.session_id == session.id
        ).order_by(UserInteraction.step_number))).scalars().all()
        # Check idempotency before completion: retrying the final answer is safe.
        if payload.submission_id:
            reused = next((row for row in history_rows if row.submission_id == payload.submission_id), None)
            if reused and (reused.question_id != payload.question_id or selected_answer(reused) != str(payload.selected_option_id)):
                raise HTTPException(409, "Mã nộp bài đã được dùng cho đáp án khác")
        previous = next((row for row in history_rows if row.question_id == payload.question_id), None)
        if previous:
            if selected_answer(previous) != str(payload.selected_option_id):
                raise HTTPException(409, "Câu hỏi đã được trả lời; không thể đổi đáp án")
            if session.status == 'COMPLETED':
                return submit_response(session)
            replay = SubmitAnswerResponse.model_validate(previous.response_snapshot)
            # Stored responses made before interim-score redaction must not leak
            # an old theta/SD when a student retries an existing submission.
            if not replay.is_finished:
                replay.new_theta_estimate = replay.posterior_sd = None
                replay.session.current_theta = replay.session.posterior_sd = replay.session.standard_error = None
                replay.precision_reached = replay.session.precision_reached = False
            return replay
        if session.status != "IN_PROGRESS":
            raise HTTPException(409, "Phiên CAT đã kết thúc")
        if session.pending_question_id != payload.question_id or not session.pending_snapshot:
            raise HTTPException(409, "Chỉ được nộp câu hỏi đang được giao trong phiên")
        eligible = await db.scalar(select(Question.id).where(
            Question.id == payload.question_id, available_question()))
        if eligible is None:
            raise HTTPException(409, 'Câu hỏi chờ duyệt hoặc đã bị thu hồi; hãy bắt đầu phiên CAT mới')
        snapshot = {**session.pending_snapshot, 'selected_option_id': str(payload.selected_option_id)}
        # In-flight sessions from before Module 5 have no frozen concept yet.
        concept_id = snapshot.get('concept_id') or await db.scalar(
            select(Question.topic_id).where(Question.id == payload.question_id))
        if concept_id is None:
            raise HTTPException(409, 'Câu hỏi không còn chủ đề hợp lệ')
        snapshot['concept_id'] = str(concept_id)
        if str(payload.selected_option_id) not in {option['id'] for option in snapshot['question']['options']}:
            raise HTTPException(422, "Phương án không thuộc câu hỏi đang làm")
        correct = str(payload.selected_option_id) == snapshot['correct_option_id']
        history = [(row.question_snapshot['irt_parameters'], row.is_correct) for row in history_rows]
        history.append((snapshot['irt_parameters'], correct))
        answered_ids = [row.question_id for row in history_rows] + [payload.question_id]
        bank = await candidates(db, session.target_topic_id, answered_ids, session.irt_model, session.grade, session.textbook, session.document_id)
        # No DB mutation before the remote call succeeds; timeout leaves the pending item intact.
        calculation = await ai.step(calculation_payload(session, history, bank))
        interaction = UserInteraction(
            session_id=session.id, student_id=user.id, question_id=payload.question_id,
            selected_option_id=payload.selected_option_id, is_correct=correct,
            response_time_seconds=payload.response_time_seconds, current_theta_estimate=calculation.theta_estimate,
            step_number=len(history), engine_version=ENGINE_VERSION, submission_id=payload.submission_id,
            posterior_sd=calculation.posterior_sd, question_snapshot=snapshot,
            concept_id=UUID(str(concept_id)),
        )
        session.total_questions_answered = len(history)
        session.final_theta = calculation.theta_estimate
        session.standard_error = calculation.posterior_sd
        session.stop_reason = calculation.stop_reason
        if calculation.stop_reason:
            session.status = "COMPLETED"
            session.completed_at = datetime.now(timezone.utc)
            session.pending_question_id = None
            session.pending_snapshot = None
        else:
            session.pending_question_id = UUID(calculation.selected_question_id)
            session.pending_snapshot = bank[calculation.selected_question_id]
        response = submit_response(session)
        interaction.response_snapshot = response.model_dump(mode='json')
        db.add(interaction)
        await request_encoding(db, interaction)
        await db.commit()

        # Tuần 6: Khi phiên CAT kết thúc, tự động kích hoạt tính lại độ thành thạo 16 chuyên đề
        if calculation.stop_reason:
            try:
                from src.workers.celery_app import celery_app
                celery_app.send_task("tasks.recalculate_student_mastery", args=[str(user.id)])
                logger.info("Đã kích hoạt ngầm recalculate_student_mastery cho student=%s", user.id)
            except Exception as exc:
                logger.warning("Không thể gửi task recalculate_student_mastery: %s", exc)

        return response
    except IntegrityError as exc:
        await db.rollback()
        raise HTTPException(409, "Đáp án đang hoặc đã được ghi nhận. Vui lòng tải lại phiên.") from exc
    except Exception:
        await db.rollback()
        raise


@router.post('/finish', response_model=CATResultResponse)
async def finish_cat_session(payload: FinishCATRequest, user: User = Depends(feature_user('cat')),
                             db: AsyncSession = Depends(get_db)):
    try:
        # Same lock as submit: the winner commits before the other validates.
        session = await owned_session(db, payload.session_id, user.id, lock=True)
        if session.status == 'COMPLETED':
            return await get_result(session.id, user, db)
        if session.status != 'IN_PROGRESS':
            raise HTTPException(409, 'Phiên CAT không còn hợp lệ để kết thúc')
        # Manual finish preserves the existing minimum evidence requirement.
        if session.total_questions_answered < session.min_questions:
            raise HTTPException(422, f'Cần trả lời tối thiểu {session.min_questions} câu trước khi kết thúc bài. '
                                f'Bạn đã trả lời {session.total_questions_answered} câu.')
        session.status = 'COMPLETED'
        session.stop_reason = 'USER_FINISHED'
        session.completed_at = datetime.now(timezone.utc)
        # Never grade the unanswered pending item as incorrect.
        session.pending_question_id = None
        session.pending_snapshot = None
        result = await get_result(session.id, user, db)
        await db.commit()

        # Tuần 6: Khi phiên CAT kết thúc, tự động kích hoạt tính lại độ thành thạo 16 chuyên đề
        try:
            from src.workers.celery_app import celery_app
            celery_app.send_task("tasks.recalculate_student_mastery", args=[str(user.id)])
            logger.info("Đã kích hoạt ngầm recalculate_student_mastery sau khi finish bài cho student=%s", user.id)
        except Exception as exc:
            logger.warning("Không thể gửi task recalculate_student_mastery: %s", exc)

        return result
    except Exception:
        await db.rollback()
        raise


@router.get('/encoding/status')
async def encoding_status(user: User = Depends(feature_user('cat')), db: AsyncSession = Depends(get_db)):
    row = await db.get(InteractionEncodingState, user.id)
    if row is None:
        return {'status': 'IDLE', 'requested_through': 0, 'encoded_through': 0}
    return {'status': 'PENDING' if row.requested_through > row.encoded_through and row.status == 'READY' else row.status,
            'requested_through': row.requested_through, 'encoded_through': row.encoded_through,
            'encoding_version': row.encoding_version, 'sequence_length': row.sequence_length,
            'failures': row.failures, 'last_error': row.last_error, 'updated_at': row.updated_at}


@router.get("/sessions/active", response_model=CATNextQuestionResponse | None)
async def active_session(topic_id: str | None = None, user: User = Depends(feature_user('cat')), db: AsyncSession = Depends(get_db)):
    topic_uuid = await resolve_topic(db, topic_id)
    statement = select(CATSession).where(CATSession.student_id == user.id, CATSession.status == 'IN_PROGRESS',
                                         CATSession.engine_version == ENGINE_VERSION)
    statement = statement.where(CATSession.target_topic_id == topic_uuid)
    session = (await db.execute(statement.order_by(CATSession.started_at.desc()).limit(1))).scalars().first()
    return state(session) if session and await pending_question_available(db,session) else None


@router.get("/sessions/latest", response_model=CATNextQuestionResponse | None)
async def latest_session(user: User = Depends(feature_user('cat')), db: AsyncSession = Depends(get_db)):
    session = (await db.execute(select(CATSession).where(
        CATSession.student_id == user.id, CATSession.status == 'COMPLETED', CATSession.engine_version == ENGINE_VERSION
    ).order_by(CATSession.completed_at.desc()).limit(1))).scalars().first()
    return state(session) if session else None


@router.get("/sessions/{session_id}", response_model=CATNextQuestionResponse)
async def get_session(session_id: UUID, user: User = Depends(feature_user('cat')), db: AsyncSession = Depends(get_db)):
    session=await owned_session(db, session_id, user.id)
    if not await pending_question_available(db,session):
        raise HTTPException(409,'Câu hỏi trong phiên đã bị thu hồi; hãy bắt đầu phiên mới')
    return state(session)


@router.get("/sessions/{session_id}/result", response_model=CATResultResponse)
async def get_result(session_id: UUID, user: User = Depends(feature_user('cat')), db: AsyncSession = Depends(get_db)):
    session = await owned_session(db, session_id, user.id)
    if session.status != 'COMPLETED':
        raise HTTPException(409, "Kết quả và đáp án chỉ hiển thị khi phiên CAT đã hoàn thành")
    rows = (await db.execute(select(UserInteraction).where(UserInteraction.session_id == session.id)
                            .order_by(UserInteraction.step_number))).scalars().all()
    items = [CATResultItem(
        step_number=row.step_number, question=row.question_snapshot['question'],
        topic_title=row.question_snapshot.get('topic_title'), selected_option_id=selected_answer(row),
        correct_option_id=row.question_snapshot['correct_option_id'], is_correct=row.is_correct,
        explanation=row.question_snapshot.get('explanation'), response_time_seconds=row.response_time_seconds,
        theta=row.current_theta_estimate, posterior_sd=row.posterior_sd,
        irt_parameters=row.question_snapshot['irt_parameters'],
    ) for row in rows]
    return CATResultResponse(session=state(session), started_at=session.started_at, completed_at=session.completed_at,
        correct_count=sum(row.is_correct for row in rows),
        total_response_time_seconds=sum(row.response_time_seconds for row in rows), items=items)
