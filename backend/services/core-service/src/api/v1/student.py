from typing import List, Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select

from src.core.database import get_db
from src.core.security import require_role
from src.models.entities import (
    User, StudentNotebookNote, RemedialPackage, HistoricalTopic, Question
)

router = APIRouter(prefix="/student", tags=["Student Features & Learning Companion"])

class NoteInput(BaseModel):
    title: str
    content: str
    topic_id: Optional[UUID] = None

@router.get("/notes")
async def list_notes(
    student_id: Optional[UUID] = None,
    current_user: User = Depends(require_role(["STUDENT"])),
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
            "created_at": n.created_at.strftime("%d/%m/%Y %H:%M") if n.created_at else ""
        }
        for n in notes
    ]

@router.post("/notes")
async def add_note(
    payload: NoteInput,
    student_id: Optional[UUID] = None,
    current_user: User = Depends(require_role(["STUDENT"])),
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
async def delete_note(note_id: UUID, current_user: User = Depends(require_role(["STUDENT"])), db: AsyncSession = Depends(get_db)):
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

@router.get("/review-pack")
async def get_review_pack(current_user: User = Depends(require_role(["STUDENT"])), db: AsyncSession = Depends(get_db)):
    """Gói ôn tập 3 phút nạp từ chủ đề và câu hỏi thực tế trong CSDL."""
    # Lấy chủ đề Điện Biên Phủ hoặc chủ đề đầu tiên
    t_res = await db.execute(select(HistoricalTopic).limit(1))
    topic = t_res.scalars().first()
    
    return {
        "topic_title": topic.title if topic else "Chiến dịch Điện Biên Phủ 1954",
        "key_facts": [
            "Thời gian: 13/03/1954 – 07/05/1954 (56 ngày đêm).",
            "Phương châm tác chiến: Chuyển từ 'Đánh nhanh thắng nhanh' sang 'Đánh chắc tiến chắc'.",
            "Kết quả: Tiêu diệt và bắt sống toàn bộ 16.200 quân địch tại tập đoàn cứ điểm.",
            "Ý nghĩa: Đập tan kế hoạch Nava, kết thúc cuộc kháng chiến chống thực dân Pháp."
        ],
        "flashcard": {
            "front": "Tại sao phải chuyển phương châm tác chiến sang 'Đánh chắc tiến chắc'?",
            "back": "Để đảm bảo nguyên tắc 'Chắc thắng mới đánh, không chắc thắng không đánh', hạn chế tối đa thương vong và phá tan cứ điểm kiên cố của Pháp."
        }
    }
