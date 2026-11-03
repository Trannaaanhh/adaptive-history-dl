"""Attach an actual quiz to the pending 1945-1954 seed assignment.

Submitted legacy results are preserved. A fresh seven-day deadline is applied
only when the old assignment has no quiz and still has pending recipients.
"""
import asyncio
from datetime import datetime, timedelta, timezone
from pathlib import Path
import sys
from uuid import UUID, uuid5, NAMESPACE_URL

sys.path.insert(0, str(Path(__file__).resolve().parents[1] / 'services/core-service'))
from sqlalchemy import select
import src.models
from src.core.database import AsyncSessionLocal, engine
from src.models.assignment import LearningAssignment, AssignmentTarget
from src.models.workflows import AssignmentQuiz
from src.services.quiz_assignments import snapshot_questions
from src.services.notifications import assignment_created


async def main():
    async with AsyncSessionLocal() as db:
        async with db.begin():
            id = UUID('928f6fa8-36b8-45b3-876b-bc525ba13eef')
            assignment = await db.get(LearningAssignment, id, with_for_update=True)
            if assignment is None or await db.get(AssignmentQuiz, id):
                print('No repair needed.')
            else:
                pending = (await db.scalars(select(AssignmentTarget.student_id).where(
                    AssignmentTarget.assignment_id == id, AssignmentTarget.status == 'PENDING'))).all()
                if not pending:
                    print('No pending recipients; existing results preserved.')
                else:
                    ids = [uuid5(NAMESPACE_URL, f'workflow-notifications-20261103:question:{i}') for i in range(3)]
                    questions = await snapshot_questions(db, ids, assignment.teacher_id)
                    db.add(AssignmentQuiz(assignment_id=id, questions=questions, duration_minutes=None))
                    assignment.due_date = datetime.now(timezone.utc) + timedelta(days=7)
                    await assignment_created(db, assignment, pending)
                    print(f'Attached 3 source-backed questions for {len(pending)} pending recipients; submitted scores unchanged.')
    await engine.dispose()


if __name__ == '__main__':
    asyncio.run(main())
