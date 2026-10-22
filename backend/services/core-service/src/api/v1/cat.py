import math
from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload
from uuid import UUID
from datetime import datetime, timezone

from src.core.database import get_db
from src.core.security import require_role
from src.models.entities import User
from src.models.entities import CATSession, UserInteraction, Question, QuestionOption, StudentTopicMastery
from src.schemas.dtos import (
    StartCATRequest, CATNextQuestionResponse, SubmitAnswerRequest, 
    SubmitAnswerResponse, QuestionDTO, OptionDTO
)

router = APIRouter(prefix="/cat", tags=["Computerized Adaptive Testing (CAT)"])

def calculate_3pl_prob(theta: float, a: float, b: float, c: float) -> float:
    """Tính xác suất làm đúng theo mô hình 3PL IRT"""
    exponent = -1.7 * a * (theta - b)
    exponent = max(min(exponent, 20.0), -20.0) # Tránh tràn số
    return c + (1.0 - c) / (1.0 + math.exp(exponent))

@router.post("/start", response_model=CATNextQuestionResponse)
async def start_cat_session(
    student_id: UUID,
    payload: StartCATRequest,
    db: AsyncSession = Depends(get_db),
    student: User = Depends(require_role(["STUDENT"]))
):
    if student.id != student_id:
        raise HTTPException(status_code=403, detail="Chỉ được tạo bài thi của chính mình")
    # Khởi tạo phiên thi thích ứng
    session = CATSession(
        student_id=student_id,
        target_topic_id=payload.topic_id,
        initial_theta=0.0,
        status="IN_PROGRESS"
    )
    db.add(session)
    await db.commit()
    await db.refresh(session)

    # Lấy câu hỏi đầu tiên mức độ Trung bình (b gần 0.0)
    query = select(Question).options(selectinload(Question.options))
    if payload.topic_id:
        query = query.where(Question.topic_id == payload.topic_id)
    
    res = await db.execute(query.order_by(Question.irt_b.asc()).limit(5))
    questions = res.scalars().all()
    if not questions:
        raise HTTPException(status_code=404, detail="Chưa có câu hỏi nào trong ngân hàng đề")

    first_q = questions[0]
    q_dto = QuestionDTO(
        id=first_q.id,
        content=first_q.content,
        difficulty_level=first_q.difficulty_level,
        options=[OptionDTO(id=o.id, option_key=o.option_key, content=o.content) for o in first_q.options]
    )

    return CATNextQuestionResponse(
        session_id=session.id,
        step_number=1,
        current_theta=0.0,
        question=q_dto,
        is_completed=False,
        message="Phiên làm bài thích ứng CAT đã bắt đầu"
    )

@router.post("/submit", response_model=SubmitAnswerResponse)
async def submit_cat_answer(
    payload: SubmitAnswerRequest,
    db: AsyncSession = Depends(get_db),
    student: User = Depends(require_role(["STUDENT"]))
):
    # Kiểm tra session
    s_res = await db.execute(select(CATSession).where(CATSession.id == payload.session_id))
    session = s_res.scalars().first()
    if not session or session.status != "IN_PROGRESS":
        raise HTTPException(status_code=400, detail="Phiên làm bài không hợp lệ hoặc đã kết thúc")
    if session.student_id != student.id:
        raise HTTPException(status_code=403, detail="Không có quyền với phiên thi này")

    # Kiểm tra đáp án
    opt_res = await db.execute(select(QuestionOption).where(QuestionOption.id == payload.selected_option_id))
    option = opt_res.scalars().first()
    if not option:
        raise HTTPException(status_code=404, detail="Không tìm thấy phương án đã chọn")
    if option.question_id != payload.question_id:
        raise HTTPException(status_code=400, detail="Đáp án không thuộc câu hỏi")

    is_correct = option.is_correct

    # Lấy thông tin câu hỏi
    q_res = await db.execute(
        select(Question).options(selectinload(Question.options)).where(Question.id == payload.question_id)
    )
    question = q_res.scalars().first()
    if not question:
        raise HTTPException(status_code=404, detail="Không tìm thấy câu hỏi")
    if session.target_topic_id and question.topic_id != session.target_topic_id:
        raise HTTPException(status_code=400, detail="Câu hỏi không thuộc chủ đề của phiên thi")
    if (await db.execute(select(UserInteraction.id).where(UserInteraction.session_id == session.id, UserInteraction.question_id == question.id))).first():
        raise HTTPException(status_code=409, detail="Câu hỏi đã được trả lời")

    # Cập nhật ước lượng năng lực theta thích ứng đơn giản
    current_theta = session.final_theta if session.final_theta is not None else session.initial_theta
    delta = 0.4 if is_correct else -0.4
    new_theta = max(min(current_theta + delta, 3.0), -3.0)

    # Ghi log tương tác
    interaction = UserInteraction(
        session_id=session.id,
        student_id=session.student_id,
        question_id=payload.question_id,
        selected_option_id=payload.selected_option_id,
        is_correct=is_correct,
        response_time_seconds=payload.response_time_seconds,
        current_theta_estimate=new_theta,
        step_number=session.total_questions_answered + 1
    )
    db.add(interaction)

    session.total_questions_answered += 1
    session.final_theta = new_theta

    # Điều kiện dừng CAT: làm đủ 5 câu
    is_finished = session.total_questions_answered >= 5
    next_q_dto = None

    if is_finished:
        session.status = "COMPLETED"
        session.completed_at = datetime.now(timezone.utc)
        
        # Cập nhật mastery score cho topic nếu có
        if session.target_topic_id:
            mastery_percent = max(min((new_theta + 3.0) / 6.0, 1.0), 0.0)
            color = "GREEN" if mastery_percent >= 0.8 else ("YELLOW" if mastery_percent >= 0.6 else "RED")
            
            m_res = await db.execute(
                select(StudentTopicMastery).where(
                    (StudentTopicMastery.student_id == session.student_id) &
                    (StudentTopicMastery.topic_id == session.target_topic_id)
                )
            )
            mastery = m_res.scalars().first()
            if not mastery:
                mastery = StudentTopicMastery(
                    student_id=session.student_id,
                    topic_id=session.target_topic_id,
                    mastery_score=mastery_percent,
                    color_status=color
                )
                db.add(mastery)
            else:
                mastery.mastery_score = mastery_percent
                mastery.color_status = color
    else:
        # Chọn câu tiếp theo có độ khó b gần với new_theta nhất mà chưa làm
        done_q_ids_res = await db.execute(
            select(UserInteraction.question_id).where(UserInteraction.session_id == session.id)
        )
        done_ids = done_q_ids_res.scalars().all()

        next_q_query = select(Question).options(selectinload(Question.options)).where(
            ~Question.id.in_(done_ids)
        )
        if session.target_topic_id:
            next_q_query = next_q_query.where(Question.topic_id == session.target_topic_id)

        next_res = await db.execute(next_q_query.limit(10))
        available_questions = next_res.scalars().all()
        if available_questions:
            # Sắp xếp theo khoảng cách tới new_theta
            best_q = min(available_questions, key=lambda q: abs(q.irt_b - new_theta))
            next_q_dto = QuestionDTO(
                id=best_q.id,
                content=best_q.content,
                difficulty_level=best_q.difficulty_level,
                options=[OptionDTO(id=o.id, option_key=o.option_key, content=o.content) for o in best_q.options]
            )
        else:
            is_finished = True
            session.status = "COMPLETED"

    await db.commit()

    return SubmitAnswerResponse(
        is_correct=is_correct,
        explanation=question.explanation if question else None,
        new_theta_estimate=new_theta,
        is_finished=is_finished,
        next_question=next_q_dto
    )
