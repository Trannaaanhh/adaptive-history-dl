from src.services.workspace_grants import feature_room
from fastapi import HTTPException
from sqlalchemy import select

from src.models.assignment import AssignmentTarget, LearningAssignment
from src.models.user import User
from src.models.workflows import AssignmentAnswer, AssignmentQuiz
from src.services.school import owned_class


async def assignment_results(db, user, assignment_id):
    assignment = await db.get(LearningAssignment, assignment_id)
    if assignment is None:
        raise HTTPException(404, 'Không tìm thấy bài tập')
    await feature_room(db, user, assignment.classroom_id)
    quiz = await db.get(AssignmentQuiz, assignment_id)
    rows = (await db.execute(
        select(AssignmentTarget, User, AssignmentAnswer)
        .join(User, User.id == AssignmentTarget.student_id)
        .outerjoin(AssignmentAnswer, (AssignmentAnswer.student_id == AssignmentTarget.student_id)
                   & (AssignmentAnswer.assignment_id == assignment_id))
        .where(AssignmentTarget.assignment_id == assignment_id).order_by(User.full_name, User.id)
    )).all()
    return {
        'id': assignment.id, 'title': assignment.title, 'classroom_id': assignment.classroom_id,
        'has_online_quiz': quiz is not None, 'question_count': len(quiz.questions) if quiz else 0,
        'recipients': len(rows), 'submitted': sum(t.status in ('SUBMITTED', 'COMPLETED', 'GRADED') for t, _, _ in rows),
        'questions': quiz.questions if quiz else [],
        'students': [{
            'id': u.id, 'name': u.full_name,
            'status': 'COMPLETED' if t.status in ('SUBMITTED', 'COMPLETED', 'GRADED') else t.status,
            'score': t.score, 'score_max': 100 if a or (quiz and t.status not in ('SUBMITTED','GRADED')) else 10,
            'submitted_at': t.submitted_at, 'answers': a.answers if quiz and a else None,
        } for t, u, a in rows],
    }
