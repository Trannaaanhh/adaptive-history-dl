"""Teacher results for both legacy assignments and online quiz assignments."""
from datetime import datetime
from typing import Any
from uuid import UUID

from pydantic import BaseModel


class AssignmentStudentResult(BaseModel):
    id: UUID
    name: str
    status: str
    score: float | None
    score_max: int
    submitted_at: datetime | None
    answers: dict[str, int] | None


class AssignmentResults(BaseModel):
    id: UUID
    title: str
    classroom_id: UUID
    has_online_quiz: bool
    question_count: int
    recipients: int
    submitted: int
    questions: list[dict[str, Any]]
    students: list[AssignmentStudentResult]
