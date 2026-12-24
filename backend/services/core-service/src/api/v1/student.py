from src.services.workspace_grants import feature_user
from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException, Query
from pydantic import BaseModel, Field
from sqlalchemy import func, or_, not_
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload

from src.core.database import get_db
from src.core.security import require_role
from src.models.assignment import NotebookGroup
from src.models.entities import (
    User, StudentNotebookNote, RemedialPackage, HistoricalTopic, Question, LearningAssignment, AssignmentTarget
)

router = APIRouter(prefix="/student", tags=["Student Features & Learning Companion"])

class NoteInput(BaseModel):
    title: str
    content: str
    topic_id: Optional[UUID] = None
    group_id: Optional[UUID] = None

class NotebookGroupInput(BaseModel):
    title: str = Field(min_length=1,max_length=120)


def notebook_group_title(payload):
    title=payload.title.strip()
    if not title:
        raise HTTPException(422,'Nhập tên nhóm ghi chú.')
    return title


async def own_notebook_group(db,user_id,group_id):
    group=await db.scalar(select(NotebookGroup).where(NotebookGroup.id==group_id,NotebookGroup.student_id==user_id).with_for_update())
    if group is None:
        raise HTTPException(404,'Không tìm thấy nhóm ghi chú của bạn.')
    return group


@router.get('/notebook-groups')
async def list_notebook_groups(user=Depends(feature_user('student')),db=Depends(get_db)):
    return (await db.scalars(select(NotebookGroup).where(NotebookGroup.student_id==user.id).order_by(NotebookGroup.title,NotebookGroup.id))).all()


@router.post('/notebook-groups',status_code=201)
async def create_notebook_group(payload:NotebookGroupInput,user=Depends(feature_user('student')),db=Depends(get_db)):
    group=NotebookGroup(student_id=user.id,title=notebook_group_title(payload))
    db.add(group)
    await db.commit()
    await db.refresh(group)
    return group


@router.put('/notebook-groups/{group_id}')
async def rename_notebook_group(group_id:UUID,payload:NotebookGroupInput,user=Depends(feature_user('student')),db=Depends(get_db)):
    group=await own_notebook_group(db,user.id,group_id)
    group.title=notebook_group_title(payload)
    await db.commit()
    return {'success':True}


@router.delete('/notebook-groups/{group_id}')
async def delete_notebook_group(group_id:UUID,user=Depends(feature_user('student')),db=Depends(get_db)):
    group=await own_notebook_group(db,user.id,group_id)
    await db.delete(group)
    await db.commit()
    return {'success':True}


@router.get("/notes")
async def list_notes(
    student_id: Optional[UUID] = None,
    page: Optional[int] = Query(default=None, ge=1),
    page_size: int = Query(default=6, ge=1, le=50),
    group_id: Optional[str] = Query(default=None),
    q: Optional[str] = Query(default=None),
    kind: Optional[str] = Query(default=None),
    current_user: User = Depends(feature_user('student')),
    db: AsyncSession = Depends(get_db)
):
    """Lấy danh sách các ghi chú sổ tay học tập từ CSDL (hỗ trợ phân trang server-side)."""
    if student_id is not None and student_id != current_user.id:
        raise HTTPException(status_code=403, detail="Không thể xem ghi chú của học sinh khác")

    def serialize(n: StudentNotebookNote) -> dict:
        return {
            "id": str(n.id),
            "title": n.title,
            "content": n.note_content,
            "created_at": n.created_at.isoformat() if n.created_at else None,
            "topic_id": str(n.topic_id) if n.topic_id else None,
            "group_id": str(n.group_id) if n.group_id else None,
        }

    base_conds = [StudentNotebookNote.student_id == current_user.id]
    if page is None:
        stmt = select(StudentNotebookNote).where(*base_conds).order_by(StudentNotebookNote.created_at.desc())
        notes = (await db.execute(stmt)).scalars().all()
        return [serialize(n) for n in notes]

    plain_conds = [
        *base_conds,
        not_(StudentNotebookNote.title.startswith("[Mốc] ")),
        not_(StudentNotebookNote.title.startswith("[Ôn lại] ")),
        not_(StudentNotebookNote.title.contains(" · Trang ")),
    ]
    total_all = int(await db.scalar(select(func.count(StudentNotebookNote.id)).where(*plain_conds)) or 0)

    conds = list(base_conds)
    if kind == "timeline":
        conds.append(StudentNotebookNote.title.startswith("[Mốc] "))
    elif kind == "sources":
        conds.append(StudentNotebookNote.title.contains(" · Trang "))
    else:
        conds.extend(plain_conds[1:])

    if group_id and group_id != "all":
        if group_id == "unassigned":
            conds.append(StudentNotebookNote.group_id.is_(None))
        else:
            conds.append(StudentNotebookNote.group_id == group_id)

    clean_q = (q or "").strip()
    if clean_q:
        pattern = f"%{clean_q}%"
        conds.append(or_(StudentNotebookNote.title.ilike(pattern), StudentNotebookNote.note_content.ilike(pattern)))

    total = int(await db.scalar(select(func.count(StudentNotebookNote.id)).where(*conds)) or 0)
    pages = max(1, (total + page_size - 1) // page_size)
    safe_page = min(page, pages)
    stmt = (
        select(StudentNotebookNote)
        .where(*conds)
        .order_by(StudentNotebookNote.created_at.desc())
        .offset((safe_page - 1) * page_size)
        .limit(page_size)
    )
    items = (await db.execute(stmt)).scalars().all()
    return {
        "items": [serialize(n) for n in items],
        "total": total,
        "total_all": total_all,
        "page": safe_page,
        "page_size": page_size,
        "pages": pages,
    }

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

    if payload.group_id is not None:
        await own_notebook_group(db,current_user.id,payload.group_id)
    note = StudentNotebookNote(
        student_id=current_user.id,
        topic_id=payload.topic_id,
        title=payload.title,
        group_id=payload.group_id,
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
    if 'group_id' in payload.model_fields_set:
        if payload.group_id is not None:
            await own_notebook_group(db,user.id,payload.group_id)
        note.group_id=payload.group_id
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
        TeachingDocument.source_url.is_not(None)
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
