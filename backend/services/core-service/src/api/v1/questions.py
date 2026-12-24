from src.services.workspace_grants import feature_user,native_admin,authorize_feature
from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query, Header
from pydantic import BaseModel, ConfigDict, Field, model_validator
from typing import Literal
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import or_, String, cast, func, text
from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import selectinload

from src.core.database import get_db
from src.core.security import get_current_user, require_role
from src.services.publication import available_question
from src.services.crud import literal_search
from src.models.entities import Question, QuestionOption, HistoricalTopic, User, CATSession, UserInteraction

router = APIRouter(prefix="/questions", tags=["Question Bank Management"])


question_manager=feature_user('questions')

class OptionInput(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True)
    option_key: Literal["A", "B", "C", "D"]
    content: str = Field(min_length=1, max_length=10000)
    is_correct: bool = False

class QuestionInput(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False, str_strip_whitespace=True)
    topic_id: UUID
    content: str
    difficulty_level: Literal["EASY", "MEDIUM", "HARD"] = "MEDIUM" # EASY, MEDIUM, HARD
    irt_a: float = Field(default=1.0, gt=0, le=10)
    irt_b: float = Field(default=0.0, ge=-8, le=8)
    irt_c: float = Field(default=0.25, ge=0, lt=1)
    irt_parameter_status: Literal['ASSUMED', 'CALIBRATED'] = 'ASSUMED'
    irt_calibration_note: str | None = None
    explanation: Optional[str] = None
    source_reference: Optional[str] = Field(default=None, max_length=255)
    options: List[OptionInput] = Field(min_length=4, max_length=4)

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
    search: Optional[str] = Query(None, max_length=200),
    limit: int = Query(50, ge=1, le=100),
    offset: int = Query(0, ge=0),
    assignable: bool = False,
    ids: list[UUID] | None = Query(None, max_length=100),
    db: AsyncSession = Depends(get_db)
):
    """Lấy danh sách câu hỏi ngân hàng kèm các đáp án và thông số IRT."""
    from src.models.workflows import QuestionProvenance, TeachingDocument
    stmt = select(Question).where(Question.review_status != 'DELETED').options(selectinload(Question.options), selectinload(Question.topic))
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
        term = literal_search(search)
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

async def assert_question_unused(db,question_id):
    from src.models.workflows import AssignmentQuiz
    from src.models.assignment import RemedialPackage
    used=await db.scalar(select(UserInteraction.id).where(UserInteraction.question_id==question_id).limit(1))
    pending=await db.scalar(select(CATSession.id).where(CATSession.pending_question_id==question_id).limit(1))
    assigned=await db.scalar(select(AssignmentQuiz.assignment_id).where(AssignmentQuiz.questions.contains([{'id':str(question_id)}])).limit(1))
    in_path=await db.scalar(text("SELECT document_id FROM library_metadata WHERE CAST(activities AS text) LIKE :id LIMIT 1"),{'id':'%'+str(question_id)+'%'})
    remedial=await db.scalar(select(RemedialPackage.id).where(RemedialPackage.mini_quiz_question_ids.contains([str(question_id)])).limit(1))
    if used or pending or assigned or in_path or remedial:
        raise HTTPException(409,'Câu hỏi đang được dùng trong bài giao, hoạt động học hoặc lịch sử làm bài; dữ liệu được giữ nguyên.')


@router.put('/{question_id}')
async def update_question(question_id:UUID,payload:QuestionInput,current_user=Depends(question_manager),db=Depends(get_db)):
    q=await db.scalar(select(Question).options(selectinload(Question.options)).where(Question.id==question_id).with_for_update())
    if not q or q.review_status=='DELETED':raise HTTPException(404,'Không tìm thấy câu hỏi')
    if not native_admin(current_user) and q.created_by!=current_user.id:raise HTTPException(403,'Chỉ tác giả hoặc quản trị viên được sửa câu hỏi')
    if q.review_status not in ('PENDING','REJECTED') or q.is_active:
        raise HTTPException(409,'Chỉ sửa câu đang chờ duyệt hoặc bị từ chối; câu đã duyệt được giữ nguyên.')
    await assert_question_unused(db,question_id)
    from src.models.workflows import QuestionProvenance
    if await db.get(QuestionProvenance,question_id):raise HTTPException(409,'Câu có trích dẫn tài liệu cần chỉnh trong bản thảo để giữ thông tin nguồn.')
    if not await db.get(HistoricalTopic,payload.topic_id):raise HTTPException(404,'Không tìm thấy chủ đề câu hỏi')
    for key,value in payload.model_dump(exclude={'options'}).items():setattr(q,key,value)
    by_key={option.option_key:option for option in q.options}
    for i,item in enumerate(payload.options):
        option=by_key.get(item.option_key)
        if option is None:
            option=QuestionOption(question_id=q.id,option_key=item.option_key)
            db.add(option)
        option.content=item.content;option.is_correct=item.is_correct;option.order_index=i+1
    for option in q.options:
        if option.option_key not in {item.option_key for item in payload.options}:await db.delete(option)
    q.review_status='PENDING';q.is_active=False
    from src.services.school import audit
    audit(db,current_user,'UPDATE_QUESTION',q.id)
    await db.commit()
    return {'success':True,'id':str(q.id),'message':'Đã lưu chỉnh sửa và chờ duyệt lại'}


@router.delete("/{question_id}")
async def delete_question(
    question_id: UUID,
    current_user: User = Depends(question_manager),
    db: AsyncSession = Depends(get_db)
):
    res = await db.execute(select(Question).where(Question.id == question_id).with_for_update())
    q = res.scalars().first()
    if not q:
        raise HTTPException(status_code=404, detail="Không tìm thấy câu hỏi")
    if not native_admin(current_user) and q.created_by != current_user.id:
        raise HTTPException(403, 'Chỉ tác giả hoặc quản trị viên được xóa câu hỏi')
    if native_admin(current_user):
        from src.services.content_review import retire_question
        return await retire_question(db, q, current_user)
    await assert_question_unused(db,question_id)
    from src.services.school import audit
    audit(db,current_user,'DELETE_QUESTION',q.id)
    try:
        await db.delete(q)
        await db.commit()
    except IntegrityError:
        await db.rollback()
        raise HTTPException(409,'Câu hỏi còn được dữ liệu khác tham chiếu; không xóa lịch sử liên quan.') from None
    return {"success": True, "message": "Đã xóa câu hỏi"}
