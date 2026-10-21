from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload

from src.core.database import get_db
from src.core.security import require_role
from src.models.entities import Question, QuestionOption, HistoricalTopic, User

router = APIRouter(prefix="/questions", tags=["Question Bank Management"])

class OptionInput(BaseModel):
    option_key: str
    content: str
    is_correct: bool = False

class QuestionInput(BaseModel):
    topic_id: UUID
    content: str
    difficulty_level: str = "MEDIUM" # EASY, MEDIUM, HARD
    irt_a: float = 1.0
    irt_b: float = 0.0
    irt_c: float = 0.25
    explanation: Optional[str] = None
    source_reference: Optional[str] = None
    options: List[OptionInput]

@router.get("")
async def list_questions(
    topic_id: Optional[UUID] = Query(None),
    difficulty: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=100),
    db: AsyncSession = Depends(get_db)
):
    """Lấy danh sách câu hỏi ngân hàng kèm các đáp án và thông số IRT."""
    stmt = select(Question).options(selectinload(Question.options), selectinload(Question.topic))
    if topic_id:
        stmt = stmt.where(Question.topic_id == topic_id)
    if difficulty and difficulty.upper() != "ALL":
        stmt = stmt.where(Question.difficulty_level == difficulty.upper())
    if search:
        stmt = stmt.where(Question.content.ilike(f"%{search.strip()}%"))

    stmt = stmt.order_by(Question.created_at.desc()).limit(limit)
    res = await db.execute(stmt)
    questions = res.scalars().all()

    return [
        {
            "id": str(q.id),
            "code": f"Q-{str(q.id)[:6].upper()}",
            "topic_id": str(q.topic_id),
            "topic_title": q.topic.title if q.topic else "",
            "content": q.content,
            "difficulty_level": q.difficulty_level,
            "irt_a": q.irt_a,
            "irt_b": q.irt_b,
            "irt_c": q.irt_c,
            "explanation": q.explanation,
            "source_reference": q.source_reference,
            "options": [
                {
                    "id": str(o.id),
                    "option_key": o.option_key,
                    "content": o.content,
                    "is_correct": o.is_correct
                }
                for o in q.options
            ]
        }
        for q in questions
    ]

@router.post("")
async def create_question(
    payload: QuestionInput,
    current_user: User = Depends(require_role(["TEACHER", "ADMIN"])),
    db: AsyncSession = Depends(get_db)
):
    """Giáo viên hoặc Admin thêm câu hỏi mới vào ngân hàng đề."""
    q = Question(
        topic_id=payload.topic_id,
        content=payload.content,
        difficulty_level=payload.difficulty_level.upper(),
        irt_a=payload.irt_a,
        irt_b=payload.irt_b,
        irt_c=payload.irt_c,
        explanation=payload.explanation,
        source_reference=payload.source_reference
    )
    db.add(q)
    await db.flush()

    for idx, opt in enumerate(payload.options):
        db.add(QuestionOption(
            question_id=q.id,
            option_key=opt.option_key.upper(),
            content=opt.content,
            is_correct=opt.is_correct,
            order_index=idx + 1
        ))

    await db.commit()
    return {"success": True, "id": str(q.id), "message": "Thêm câu hỏi thành công"}

@router.delete("/{question_id}")
async def delete_question(
    question_id: UUID,
    current_user: User = Depends(require_role(["TEACHER", "ADMIN"])),
    db: AsyncSession = Depends(get_db)
):
    res = await db.execute(select(Question).where(Question.id == question_id))
    q = res.scalars().first()
    if not q:
        raise HTTPException(status_code=404, detail="Không tìm thấy câu hỏi")
    await db.delete(q)
    await db.commit()
    return {"success": True, "message": "Đã xóa câu hỏi"}
