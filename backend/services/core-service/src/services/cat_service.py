"""CAT orchestration and frozen item data. Core owns auth, grading and persistence."""
import math
from uuid import UUID

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.orm import selectinload

from src.models.entities import CATSession, Question
from src.schemas.cat import CATConfig, CATNextQuestionResponse, QuestionDTO, SubmitAnswerResponse

ENGINE_VERSION = 'IRT_CAT_V1'


def ensure_v1(session: CATSession):
    if session.engine_version != ENGINE_VERSION:
        raise HTTPException(409, 'Phiên này dùng thuật toán cũ và được giữ nguyên. Vui lòng bắt đầu phiên IRT mới.')


def session_config(session: CATSession) -> CATConfig:
    return CATConfig(irt_model=session.irt_model, min_questions=session.min_questions,
                     max_questions=session.max_questions, precision_threshold=session.precision_threshold,
                     grade=session.grade,textbook=session.textbook,document_id=session.document_id,library_version=session.library_version)


def public_question(snapshot: dict | None):
    return QuestionDTO.model_validate(snapshot['question']) if snapshot else None


def state(session: CATSession) -> CATNextQuestionResponse:
    ensure_v1(session)
    complete = session.status == 'COMPLETED'
    return CATNextQuestionResponse(
        session_id=session.id, step_number=session.total_questions_answered + (0 if complete else 1),
        # Interim ability updates reveal correctness through their direction.
        current_theta=session.final_theta if complete else None,
        posterior_sd=session.standard_error if complete else None,
        standard_error=session.standard_error if complete else None,
        total_questions_answered=session.total_questions_answered, status=session.status,
        question=None if complete else public_question(session.pending_snapshot), is_completed=complete,
        stop_reason=session.stop_reason, precision_reached=(complete and session.total_questions_answered >= session.min_questions
            and session.standard_error <= session.precision_threshold), config=session_config(session),
        topic_id=session.target_topic_id, engine_version=session.engine_version,
    )


def submit_response(session: CATSession) -> SubmitAnswerResponse:
    current = state(session)
    return SubmitAnswerResponse(new_theta_estimate=current.current_theta, posterior_sd=current.posterior_sd,
        is_finished=current.is_completed, next_question=current.question, stop_reason=current.stop_reason,
        precision_reached=current.precision_reached, total_questions_answered=current.total_questions_answered,
        session=current)


async def owned_session(db, session_id: UUID, user_id: UUID, lock=False):
    statement = select(CATSession).where(CATSession.id == session_id)
    if lock:
        statement = statement.with_for_update()
    session = (await db.execute(statement)).scalars().first()
    if session is None:
        raise HTTPException(404, 'Không tìm thấy phiên CAT')
    if session.student_id != user_id:
        raise HTTPException(403, 'Bạn không có quyền truy cập phiên CAT này')
    ensure_v1(session)
    return session


async def candidates(db, topic_id, answered_ids, model, grade=None, textbook=None, document_id=None):
    statement = select(Question).options(selectinload(Question.options), selectinload(Question.topic)).where(available_question())
    if grade is not None:
        from src.models.workflows import QuestionProvenance
        statement = statement.join(QuestionProvenance).where(QuestionProvenance.grade==grade,QuestionProvenance.textbook==textbook)
    if document_id is not None:
        from src.models.workflows import QuestionProvenance
        statement=statement.where(Question.id.in_(select(QuestionProvenance.question_id).where(QuestionProvenance.document_id==document_id)))
    if topic_id is not None:
        statement = statement.where(Question.topic_id == topic_id)
    if answered_ids:
        statement = statement.where(Question.id.notin_(answered_ids))
    questions = (await db.execute(statement.order_by(Question.id))).scalars().all()
    from src.models.workflows import QuestionProvenance
    levels=dict((await db.execute(select(QuestionProvenance.question_id,QuestionProvenance.cognitive_level).where(QuestionProvenance.question_id.in_([q.id for q in questions])))).all()) if questions else {}
    valid = {}
    for question in questions:
        try:
            a, b, c = question.irt_a, question.irt_b, question.irt_c
            if not all(math.isfinite(x) for x in (a, b, c)) or not (0 < a <= 10 and -8 <= b <= 8 and 0 <= c < 1):
                continue
        except (ValueError, TypeError):
            continue
        options = sorted(question.options, key=lambda o: (o.order_index, o.option_key))
        if (not 2 <= len(options) <= 8 or sum(o.is_correct for o in options) != 1
                or len({o.option_key for o in options}) != len(options)
                or not question.content.strip() or any(not o.content.strip() for o in options)):
            continue
        if question.irt_parameter_status not in ('ASSUMED', 'CALIBRATED'):
            continue
        valid[str(question.id)] = {
            'question': {'id': str(question.id), 'content': question.content, 'difficulty_level': question.difficulty_level, 'cognitive_level': levels.get(question.id),
                         'options': [{'id': str(o.id), 'option_key': o.option_key, 'content': o.content} for o in options]},
            'correct_option_id': str(next(o.id for o in options if o.is_correct)),
            'concept_id': str(question.topic_id),
            'explanation': question.explanation,
            'topic_title': question.topic.title if question.topic else None,
            'irt_parameters': {'a': a, 'b': b, 'c': 0.0 if model == '2PL' else c, 'source_c': c,
                               'model': model,
                               'status': question.irt_parameter_status if model == '3PL' or c == 0 else 'ASSUMED',
                               'source_status': question.irt_parameter_status,
                               'c_overridden': model == '2PL' and c != 0,
                               'calibration_note': question.irt_calibration_note},
        }
    return valid


def calculation_payload(session, history, bank):
    return {
        'history': [({key: params[key] for key in ('a', 'b', 'c')}, correct) for params, correct in history],
        'prior_mean': session.prior_mean, 'prior_std': session.prior_std,
        'model': session.irt_model, 'min_questions': session.min_questions, 'max_questions': session.max_questions,
        'precision_threshold': session.precision_threshold,
        'candidate_questions': [{'id': question_id, 'irt_a': item['irt_parameters']['a'],
                                'irt_b': item['irt_parameters']['b'], 'irt_c': item['irt_parameters']['c']}
                               for question_id, item in bank.items()],
    }
from src.services.publication import available_question
