from src.services.workspace_grants import feature_user, feature_room, feature_class_query
from src.services.school import teaching_class_ids,owned_class
from typing import List, Optional
from uuid import UUID
from datetime import datetime, timezone
from fastapi import APIRouter, Depends, HTTPException, Header
from pydantic import BaseModel, ConfigDict, Field
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from sqlalchemy import or_
from sqlalchemy.orm import selectinload

from src.core.database import get_db
from src.core.security import require_role, get_current_user
from src.models.entities import (
    User, Classroom, ClassroomStudent, StudentTopicMastery, 
    HistoricalTopic, Question, LearningAssignment, AssignmentTarget
)

router = APIRouter(prefix="/teacher", tags=["Teacher Class Management & Analytics"])

class AssignmentInput(BaseModel):
    model_config=ConfigDict(str_strip_whitespace=True)
    classroom_id: UUID
    title: str = Field(min_length=1,max_length=200)
    description: Optional[str] = None
    due_date: Optional[str] = None
    target_type: str = "ALL"

@router.get("/overview")
async def get_teacher_overview(
    class_id: Optional[UUID] = None,
    current_teacher: User = Depends(get_current_user),
    db: AsyncSession = Depends(get_db),
    active: Optional[str] = Header(None,alias='X-Active-Role')
):
    """Owned classroom heatmap; null means no assessment, never zero."""
    from src.services.workspace_grants import report_classes
    allowed_classes = await report_classes(db,current_teacher,active)
    classrooms = (await db.execute(select(Classroom).where(
        Classroom.id.in_(allowed_classes)
    ).order_by(Classroom.name, Classroom.id))).scalars().all()
    if class_id is not None and class_id not in {room.id for room in classrooms}:
        raise HTTPException(404, 'Không tìm thấy lớp học của bạn')
    selected = next((room for room in classrooms if room.id == class_id), classrooms[0] if classrooms else None)
    students_res = await db.execute(select(User).join(
        ClassroomStudent, ClassroomStudent.student_id == User.id
    ).where(ClassroomStudent.classroom_id == (selected.id if selected else None),
            ClassroomStudent.is_active.is_(True), User.role == "STUDENT")
        .distinct().order_by(User.full_name))
    students = students_res.scalars().all()

    from src.models.workflows import QuestionProvenance
    measured_topics=select(StudentTopicMastery.topic_id).where(StudentTopicMastery.student_id.in_([s.id for s in students]))
    curriculum_topics=select(Question.topic_id).join(QuestionProvenance).where(QuestionProvenance.grade==selected.grade,QuestionProvenance.textbook==selected.textbook) if selected else select(HistoricalTopic.id).where(False)
    topic_res = await db.execute(select(HistoricalTopic).where(or_(HistoricalTopic.id.in_(measured_topics),HistoricalTopic.id.in_(curriculum_topics))).order_by(HistoricalTopic.code))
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
            "topic_scores": {str(t.id): score for t, score in zip(topics, scores)},
        }
        heatmap.append(row)

        measured = [score for score in scores if score is not None]
        if not measured:
            continue
        avg_score = sum(measured) / len(measured)
        gaps = [t.title for t, score in zip(topics, scores) if score is not None and score < 60]
        reviews = [t.title for t, score in zip(topics, scores) if score is not None and 60 <= score < 80]
        if gaps or reviews:
            support_students.append({
                "id": str(s.id),
                "name": s.full_name,
                "score": f"{avg_score:.0f}%",
                "tier": "red" if gaps else "yellow",
                "diagnosis": f'{len(gaps)} chủ đề dưới 60%; {len(reviews)} chủ đề cần củng cố.',
                "recommendation": 'Ôn: ' + '; '.join((gaps + reviews)[:3]),
                "gap_topics": gaps,
                "review_topics": reviews,
            })

    return {
        "class_id": str(selected.id) if selected else None,
        "class_name": selected.name if selected else None,
        "classes": [{"id": str(room.id), "name": room.name} for room in classrooms],
        "experimental": True,
        "total_students": len(students),
        "topics": [{"id": str(t.id), "title": t.title} for t in topics],
        "heatmap": heatmap,
        "support_students": support_students
    }

@router.get("/assignments")
async def list_assignments(current_teacher: User = Depends(feature_user('assignments',('SUBJECT_TEACHER','ADMIN'))), db: AsyncSession = Depends(get_db)):
    """Lấy danh sách các bài tập đã giao từ CSDL."""
    res = await db.execute(
        select(LearningAssignment).where(LearningAssignment.classroom_id.in_(feature_class_query(current_teacher)))
        .order_by(LearningAssignment.created_at.desc())
    )
    assignments = res.scalars().all()
    return [
        {
            "id": str(a.id),
            "title": a.title,
            "description": a.description,
            "classroom_id": str(a.classroom_id),
            "due_date": a.due_date.isoformat() if a.due_date else None,
            "target_type": a.target_type,
            "status": a.status,
            "created_at": a.created_at.isoformat() if a.created_at else None
        }
        for a in assignments
    ]

@router.post("/assignments")
async def create_assignment(
    payload: AssignmentInput,
    current_teacher: User = Depends(feature_user('assignments',('SUBJECT_TEACHER','ADMIN'))),
    db: AsyncSession = Depends(get_db)
):
    classroom = await db.get(Classroom, payload.classroom_id)
    await feature_room(db,current_teacher,payload.classroom_id)
    if payload.target_type != 'ALL':
        raise HTTPException(422, 'Chỉ hỗ trợ giao cho toàn bộ lớp ở phiên bản hiện tại')
    if not payload.title.strip():
        raise HTTPException(422, 'Tiêu đề bài tập không được trống')
    try:
        due_date = datetime.fromisoformat(payload.due_date.replace('Z', '+00:00')) if payload.due_date else None
    except ValueError as exc:
        raise HTTPException(422, 'Hạn nộp không hợp lệ') from exc

    if due_date is not None and (due_date.tzinfo is None or due_date<=datetime.now(timezone.utc)):
        raise HTTPException(422,'Hạn nộp phải có múi giờ và ở tương lai')
    students = (await db.execute(select(ClassroomStudent.student_id).where(
        ClassroomStudent.classroom_id == classroom.id, ClassroomStudent.is_active.is_(True)))).scalars().all()
    if not students:raise HTTPException(422,'Lớp chưa có học sinh đang học')

    assign = LearningAssignment(
        teacher_id=current_teacher.id,
        classroom_id=classroom.id,
        title=payload.title,
        description=payload.description,
        target_type=payload.target_type,
        due_date=due_date,
    )
    db.add(assign)
    await db.flush()
    for student_id in students:
        db.add(AssignmentTarget(assignment_id=assign.id, student_id=student_id, status='PENDING'))
    from src.services.notifications import assignment_created
    await assignment_created(db,assign,students)
    await db.commit()
    await db.refresh(assign)
    return {"success": True, "id": str(assign.id), "message": "Giao bài tập thành công"}
