from src.services.workspace_grants import feature_user,native_admin,authorize_feature
from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query, Header
from pydantic import BaseModel, ConfigDict, Field, model_validator
from typing import Literal
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import or_, String, cast, func
from sqlalchemy.orm import selectinload

from src.core.database import get_db
from src.core.security import get_current_user, require_role
from src.services.publication import available_question
from src.models.entities import Question, QuestionOption, HistoricalTopic, User, CATSession, UserInteraction

router = APIRouter(prefix="/questions", tags=["Question Bank Management"])


question_manager=feature_user('questions')

class OptionInput(BaseModel):
    option_key: str
    content: str
    is_correct: bool = False

class QuestionInput(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False)
    topic_id: UUID
    content: str
    difficulty_level: str = "MEDIUM" # EASY, MEDIUM, HARD
    irt_a: float = Field(default=1.0, gt=0, le=10)
    irt_b: float = Field(default=0.0, ge=-8, le=8)
    irt_c: float = Field(default=0.25, ge=0, lt=1)
    irt_parameter_status: Literal['ASSUMED', 'CALIBRATED'] = 'ASSUMED'
    irt_calibration_note: str | None = None
    explanation: Optional[str] = None
    source_reference: Optional[str] = None
    options: List[OptionInput] = Field(min_length=2, max_length=8)

    @model_validator(mode='after')
    def validate_item(self):
        if not self.content.strip() or any(not option.content.strip() for option in self.options):
            raise ValueError('Nội dung câu hỏi và phương án không được rỗng')
        if sum(option.is_correct for option in self.options) != 1:
            raise ValueError('Mỗi câu hỏi phải có đúng một đáp án đúng')
        if len({option.option_key.strip().upper() for option in self.options}) != len(self.options):
            raise ValueError('Ký hiệu phương án không được trùng')
        if self.irt_parameter_status == 'CALIBRATED' and not (self.irt_calibration_note or '').strip():
            raise ValueError('Tham số đã hiệu chỉnh cần ghi rõ nguồn hiệu chỉnh')
        return self

async def question_list_actor(assignable: bool = False, user=Depends(get_current_user),
                              db=Depends(get_db), active: str | None = Header(None, alias='X-Active-Role')):
    workspace = active or ('SUBJECT_TEACHER' if user.role == 'TEACHER' else user.role)
    if assignable:
        return await authorize_feature(db, user, workspace, 'assignments', ('SUBJECT_TEACHER', 'ADMIN'))
    return await authorize_feature(db, user, workspace, 'questions')


@router.get("")
async def list_questions(
    current_user: User = Depends(question_list_actor),
    topic_id: Optional[UUID] = Query(None),
    difficulty: Optional[str] = Query(None),
    search: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    assignable: bool = False,
    ids: list[UUID] | None = Query(None, max_length=100),
    db: AsyncSession = Depends(get_db)
):
    """Lấy danh sách câu hỏi ngân hàng kèm các đáp án và thông số IRT."""
    from src.models.workflows import QuestionProvenance, TeachingDocument
    stmt = select(Question).options(selectinload(Question.options), selectinload(Question.topic))
    if assignable:
        from src.services.quiz_assignments import assignable_question
        stmt = stmt.where(assignable_question(current_user.id))
    elif not native_admin(current_user):
        stmt=stmt.where(or_(Question.created_by==current_user.id,available_question()))
    if ids is not None:
        stmt = stmt.where(Question.id.in_(ids))
    if topic_id:
        stmt = stmt.where(Question.topic_id == topic_id)
    if difficulty and difficulty.upper() != "ALL":
        stmt = stmt.where(Question.difficulty_level == difficulty.upper())
    if search:
        term = f"%{search.strip()}%"
        matches = Question.content.ilike(term)
        if assignable:
            source_match = select(QuestionProvenance.question_id).join(TeachingDocument).where(TeachingDocument.title.ilike(term))
            matches = or_(matches, Question.topic.has(HistoricalTopic.title.ilike(term)),
                          Question.id.in_(source_match), func.concat('Q-',func.substr(cast(Question.id,String),1,6)).ilike(term))
        stmt = stmt.where(matches)

    stmt = stmt.order_by(Question.created_at.desc(), Question.id).offset(offset).limit(limit)
    res = await db.execute(stmt)
    questions = res.scalars().all()
    metadata=(await db.execute(select(QuestionProvenance.question_id,TeachingDocument.title,QuestionProvenance.grade,QuestionProvenance.textbook,QuestionProvenance.cognitive_level)
        .outerjoin(TeachingDocument,TeachingDocument.id==QuestionProvenance.document_id)
        .where(QuestionProvenance.question_id.in_([q.id for q in questions])))).all()
    source_by_id={qid:{'source_title':title,'grade':grade,'textbook':book,'cognitive_level':level} for qid,title,grade,book,level in metadata}

    return [
        {
            "id": str(q.id),
            "source_title": source_by_id.get(q.id,{}).get('source_title'),
            "grade": source_by_id.get(q.id,{}).get('grade'),
            "textbook": source_by_id.get(q.id,{}).get('textbook'),
            "cognitive_level": source_by_id.get(q.id,{}).get('cognitive_level'),
            "code": f"Q-{str(q.id)[:6].upper()}",
            "topic_id": str(q.topic_id),
            "topic_title": q.topic.title if q.topic else "",
            "content": q.content,
            "difficulty_level": q.difficulty_level,
            "irt_a": q.irt_a,
            "irt_b": q.irt_b,
            "irt_c": q.irt_c,
            "irt_parameter_status": q.irt_parameter_status,
            "irt_calibration_note": q.irt_calibration_note,
            "explanation": q.explanation,
            "source_reference": q.source_reference,
            "review_status": q.review_status,
            "usage_scope": q.usage_scope,
            "is_active": q.is_active,
            "created_by": str(q.created_by) if q.created_by else None,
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
    current_user: User = Depends(question_manager),
    db: AsyncSession = Depends(get_db)
):
    """Giáo viên hoặc Admin thêm câu hỏi mới vào ngân hàng đề."""
    if await db.get(HistoricalTopic, payload.topic_id) is None:
        raise HTTPException(404, 'Không tìm thấy chủ đề câu hỏi')
    q = Question(
        topic_id=payload.topic_id,
        content=payload.content,
        difficulty_level=payload.difficulty_level.upper(),
        irt_a=payload.irt_a,
        irt_b=payload.irt_b,
        irt_c=payload.irt_c,
        irt_parameter_status=payload.irt_parameter_status,
        irt_calibration_note=payload.irt_calibration_note,
        explanation=payload.explanation,
        source_reference=payload.source_reference,
        created_by=current_user.id,
        review_status='PENDING',
        is_active=False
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

    from src.services.notifications import notify_admins
    await notify_admins(db,event_key=f'question-submitted:{q.id}',kind='REVIEW_REQUESTED',
        title='Câu hỏi mới cần phê duyệt',body=q.content[:300],entity_type='question',entity_id=q.id)
    await db.commit()
    return {"success": True, "id": str(q.id), "message": "Thêm câu hỏi thành công"}

@router.delete("/{question_id}")
async def delete_question(
    question_id: UUID,
    current_user: User = Depends(question_manager),
    db: AsyncSession = Depends(get_db)
):
    res = await db.execute(select(Question).where(Question.id == question_id))
    q = res.scalars().first()
    if not q:
        raise HTTPException(status_code=404, detail="Không tìm thấy câu hỏi")
    if not native_admin(current_user) and q.created_by != current_user.id:
        raise HTTPException(403, 'Chỉ tác giả hoặc quản trị viên được xóa câu hỏi')
    used = (await db.execute(select(UserInteraction.id).where(UserInteraction.question_id == question_id).limit(1))).first()
    pending = (await db.execute(select(CATSession.id).where(CATSession.pending_question_id == question_id).limit(1))).first()
    if used or pending:
        raise HTTPException(409, 'Câu hỏi đã được sử dụng trong CAT; hãy ngừng kích hoạt thay vì xóa lịch sử')
    await db.delete(q)
    await db.commit()
    return {"success": True, "message": "Đã xóa câu hỏi"}
