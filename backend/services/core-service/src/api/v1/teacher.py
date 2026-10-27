from typing import List, Optional
from uuid import UUID
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy.orm import selectinload

from src.core.database import get_db
from src.core.security import require_role
from src.models.entities import (
    User, Classroom, ClassroomStudent, StudentTopicMastery, 
    HistoricalTopic, LearningAssignment, AssignmentTarget
)

router = APIRouter(prefix="/teacher", tags=["Teacher Class Management & Analytics"])

class AssignmentInput(BaseModel):
    title: str
    description: Optional[str] = None
    due_date: Optional[str] = None
    target_type: str = "ALL"

@router.get("/overview")
async def get_teacher_overview(
    current_teacher: User = Depends(require_role(["TEACHER", "ADMIN"])),
    db: AsyncSession = Depends(get_db)
):
    """Lấy ma trận Heatmap độ thuần thục của học sinh trong lớp từ CSDL."""
    classrooms = (await db.execute(select(Classroom).where(
        Classroom.teacher_id == current_teacher.id
    ))).scalars().all()
    classroom_ids = [room.id for room in classrooms]
    students_res = await db.execute(select(User).join(
        ClassroomStudent, ClassroomStudent.student_id == User.id
    ).where(ClassroomStudent.classroom_id.in_(classroom_ids), User.role == "STUDENT")
        .distinct().order_by(User.full_name))
    students = students_res.scalars().all()

    # Lấy 5 chủ đề cốt lõi
    topic_res = await db.execute(
        select(HistoricalTopic).order_by(HistoricalTopic.pos_y).limit(5)
    )
    topics = topic_res.scalars().all()

    # Lấy mastery scores
    mastery_res = await db.execute(select(StudentTopicMastery).where(
        StudentTopicMastery.student_id.in_([student.id for student in students])
    ))
    all_mastery = mastery_res.scalars().all()
    mastery_map = {(m.student_id, m.topic_id): m for m in all_mastery}

    heatmap = []
    support_students = []

    for s in students:
        scores = []
        for t in topics:
            m = mastery_map.get((s.id, t.id))
            score_pct = int(round(m.mastery_score * 100)) if m else None
            scores.append(score_pct)

        row = {
            "id": str(s.id),
            "name": s.full_name,
            "august": scores[0] if len(scores) > 0 else None,
            "border": scores[1] if len(scores) > 1 else None,
            "northwest": scores[2] if len(scores) > 2 else None,
            "nava": scores[3] if len(scores) > 3 else None,
            "dienBien": scores[4] if len(scores) > 4 else None,
        }
        heatmap.append(row)

        measured = [score for score in scores if score is not None]
        if not measured:
            continue
        avg_score = sum(measured) / len(measured)
        if avg_score < 60:
            support_students.append({
                "id": str(s.id),
                "name": s.full_name,
                "score": f"{int(avg_score)}% • Đỏ",
                "tier": "red",
                "diagnosis": "Cần củng cố kiến thức chiến thuật và bối cảnh",
                "recommendation": "Giao gói ôn 3 phút + làm lại bài test CAT"
            })
        elif avg_score < 75:
            support_students.append({
                "id": str(s.id),
                "name": s.full_name,
                "score": f"{int(avg_score)}% • Vàng",
                "tier": "yellow",
                "diagnosis": "Nắm vững sự kiện chính nhưng còn nhầm mốc thời gian",
                "recommendation": "Luyện tập sơ đồ tiến trình sự kiện"
            })

    return {
        "class_name": classrooms[0].name if classrooms else None,
        "total_students": len(students),
        "topics": [{"id": str(t.id), "title": t.title} for t in topics],
        "heatmap": heatmap,
        "support_students": support_students
    }

@router.get("/assignments")
async def list_assignments(current_teacher: User = Depends(require_role(["TEACHER", "ADMIN"])), db: AsyncSession = Depends(get_db)):
    """Lấy danh sách các bài tập đã giao từ CSDL."""
    res = await db.execute(
        select(LearningAssignment).where(LearningAssignment.teacher_id == current_teacher.id)
        .order_by(LearningAssignment.created_at.desc())
    )
    assignments = res.scalars().all()
    return [
        {
            "id": str(a.id),
            "title": a.title,
            "description": a.description,
            "target_type": a.target_type,
            "status": a.status,
            "created_at": a.created_at.isoformat() if a.created_at else None
        }
        for a in assignments
    ]

@router.post("/assignments")
async def create_assignment(
    payload: AssignmentInput,
    current_teacher: User = Depends(require_role(["TEACHER", "ADMIN"])),
    db: AsyncSession = Depends(get_db)
):
    # Tìm lớp học đầu tiên của giáo viên hoặc lớp mẫu
    class_res = await db.execute(select(Classroom).where(Classroom.teacher_id == current_teacher.id).limit(1))
    first_class = class_res.scalars().first()
    if not first_class:
        first_class = Classroom(
            name="Lớp 12A1 - Lịch sử",
            grade=12,
            school_year="2025-2026",
            class_code=current_teacher.id.hex[:10].upper(),
            teacher_id=current_teacher.id
        )
        db.add(first_class)
        await db.flush()

    assign = LearningAssignment(
        teacher_id=current_teacher.id,
        classroom_id=first_class.id,
        title=payload.title,
        description=payload.description,
        target_type=payload.target_type
    )
    db.add(assign)
    await db.commit()
    await db.refresh(assign)
    return {"success": True, "id": str(assign.id), "message": "Giao bài tập thành công"}
