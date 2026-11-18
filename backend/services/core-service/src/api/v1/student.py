from src.services.workspace_grants import feature_user
from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload

from src.core.database import get_db
from src.core.security import require_role
from src.models.entities import (
    User, StudentNotebookNote, RemedialPackage, HistoricalTopic, Question, LearningAssignment, AssignmentTarget
)

router = APIRouter(prefix="/student", tags=["Student Features & Learning Companion"])

class NoteInput(BaseModel):
    title: str
    content: str
    topic_id: Optional[UUID] = None

@router.get("/notes")
async def list_notes(
    student_id: Optional[UUID] = None,
    current_user: User = Depends(feature_user('student')),
    db: AsyncSession = Depends(get_db)
):
    """Lấy danh sách các ghi chú sổ tay học tập từ CSDL."""
    if student_id is not None and student_id != current_user.id:
        raise HTTPException(status_code=403, detail="Không thể xem ghi chú của học sinh khác")
    stmt = select(StudentNotebookNote).where(
        StudentNotebookNote.student_id == current_user.id
    ).order_by(StudentNotebookNote.created_at.desc())
    res = await db.execute(stmt)
    notes = res.scalars().all()
    return [
        {
            "id": str(n.id),
            "title": n.title,
            "content": n.note_content,
            "created_at": n.created_at.isoformat() if n.created_at else None,
            "topic_id": str(n.topic_id) if n.topic_id else None,
        }
        for n in notes
    ]

@router.post("/notes")
async def add_note(
    payload: NoteInput,
    student_id: Optional[UUID] = None,
    current_user: User = Depends(feature_user('student')),
    db: AsyncSession = Depends(get_db)
):
    """Lưu ghi chú mới vào sổ tay."""
    if student_id is not None and student_id != current_user.id:
        raise HTTPException(status_code=403, detail="Không thể tạo ghi chú cho học sinh khác")
    if payload.topic_id is not None and await db.get(HistoricalTopic, payload.topic_id) is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy chủ đề")

    note = StudentNotebookNote(
        student_id=current_user.id,
        topic_id=payload.topic_id,
        title=payload.title,
        note_content=payload.content
    )
    db.add(note)
    await db.commit()
    await db.refresh(note)
    return {"success": True, "id": str(note.id), "message": "Đã lưu ghi chú vào sổ tay"}

@router.delete("/notes/{note_id}")
async def delete_note(note_id: UUID, current_user: User = Depends(feature_user('student')), db: AsyncSession = Depends(get_db)):
    res = await db.execute(select(StudentNotebookNote).where(
        StudentNotebookNote.id == note_id,
        StudentNotebookNote.student_id == current_user.id,
    ))
    note = res.scalars().first()
    if note is None:
        raise HTTPException(status_code=404, detail="Không tìm thấy ghi chú")
    await db.delete(note)
    await db.commit()
    return {"success": True, "message": "Đã xóa ghi chú"}


@router.put('/notes/{note_id}')
async def update_note(note_id: UUID, payload: NoteInput,
                      user: User = Depends(feature_user('student')), db: AsyncSession = Depends(get_db)):
    note = await db.get(StudentNotebookNote, note_id)
    if note is None or note.student_id != user.id:
        raise HTTPException(404, 'Không tìm thấy ghi chú của bạn')
    if payload.topic_id and await db.get(HistoricalTopic, payload.topic_id) is None:
        raise HTTPException(404, 'Không tìm thấy chủ đề')
    note.title, note.note_content, note.topic_id = payload.title, payload.content, payload.topic_id
    await db.commit()
    return {'success': True, 'id': note.id}


@router.get('/assignments')
async def student_assignments(user: User = Depends(require_role('STUDENT')), db: AsyncSession = Depends(get_db)):
    from src.models.workflows import AssignmentQuiz
    rows = (await db.execute(select(LearningAssignment, AssignmentTarget, AssignmentQuiz.assignment_id).join(
        AssignmentTarget, AssignmentTarget.assignment_id == LearningAssignment.id).outerjoin(
        AssignmentQuiz, AssignmentQuiz.assignment_id == LearningAssignment.id).where(
        AssignmentTarget.student_id == user.id).order_by(LearningAssignment.created_at.desc()))).all()
    return [{'id': str(a.id), 'classroom_id':str(a.classroom_id), 'title': a.title, 'description': a.description,
             'due_date': a.due_date, 'status': 'COMPLETED' if target.status in ('SUBMITTED','COMPLETED','GRADED') else target.status,
             'score': target.score, 'has_quiz': quiz_id is not None,
             'score_max': 10 if not quiz_id or target.status in ('SUBMITTED','GRADED') else 100,
             'submitted_at': target.submitted_at} for a, target, quiz_id in rows]

@router.get("/review-pack")
async def get_review_pack(topic_id: Optional[UUID] = None, current_user: User = Depends(feature_user('student')), db: AsyncSession = Depends(get_db)):
    if topic_id is None:
        raise HTTPException(422, 'Hãy chọn chủ đề cần ôn tập')
    topic = await db.get(HistoricalTopic, topic_id)
    if topic is None:
        raise HTTPException(404, 'Không tìm thấy chủ đề')
    from src.models.workflows import TeachingDocument
    source=(await db.execute(select(TeachingDocument).where(
        TeachingDocument.topic_id==topic_id,TeachingDocument.status=='PUBLISHED',
        TeachingDocument.source_url.is_not(None),TeachingDocument.usage_rights.is_not(None)
    ).order_by(TeachingDocument.created_at.desc()).limit(1))).scalar_one_or_none()
    questions = (await db.execute(select(Question).options(selectinload(Question.options)).where(
        Question.topic_id == topic_id, available_question()
    ).order_by(Question.id).limit(3))).scalars().all()
    return {'topic_id': topic.id, 'topic_title': topic.title,
            'summary': source.text[:1200] if source else None, 'content_markdown': source.text if source else None,
            'source_url':source.source_url if source else None,
            'historical_date': topic.event_date or topic.historical_date,
            'questions': [{'id': q.id, 'content': q.content, 'source_reference': q.source_reference,
                           'options': [{'id': o.id, 'key': o.option_key, 'content': o.content}
                                       for o in sorted(q.options, key=lambda o: o.order_index)]}
                          for q in questions], 'experimental': True}


class ReviewAnswerInput(BaseModel):
    question_id: UUID
    selected_option_id: UUID


@router.post('/review-answer')
async def review_answer(payload: ReviewAnswerInput,
                        current_user: User = Depends(feature_user('student')),
                        db: AsyncSession = Depends(get_db)):
    question = (await db.execute(select(Question).options(selectinload(Question.options)).where(
        Question.id == payload.question_id, available_question()))).scalar_one_or_none()
    if question is None:
        raise HTTPException(404, 'Không tìm thấy câu hỏi ôn tập')
    chosen = next((o for o in question.options if o.id == payload.selected_option_id), None)
    if chosen is None:
        raise HTTPException(422, 'Phương án không thuộc câu hỏi')
    # Practice feedback only: never persist CAT interactions or mastery here.
    return {'question_id': question.id, 'is_correct': chosen.is_correct,
            'explanation': question.explanation, 'source_reference': question.source_reference}
from src.services.publication import available_question
