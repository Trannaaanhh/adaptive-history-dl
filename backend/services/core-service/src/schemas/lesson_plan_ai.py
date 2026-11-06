from typing import Literal
from uuid import UUID
from pydantic import Field, model_validator
from src.schemas.lesson_plans import Input, Title, Duration, Objectives, LessonPlanContent

class OutlineSection(Input):
    title: Title
    duration_minutes: Duration
    goal: str = Field(default='', max_length=2000)

class PlanOutline(Input):
    sections: list[OutlineSection] = Field(min_length=1, max_length=30)

class PlanAIInput(Input):
    classroom_id: UUID
    lesson_id: UUID
    objectives: Objectives
    duration_minutes: Duration
    document_ids: list[UUID] = Field(default_factory=list, max_length=8)
    source_text: str = Field(default='', max_length=32000)

class PlanContentInput(PlanAIInput):
    outline: PlanOutline
    confirmed: Literal[True]

    @model_validator(mode='after')
    def minutes(self):
        if sum(s.duration_minutes for s in self.outline.sections) > self.duration_minutes:
            raise ValueError('Dàn ý vượt thời lượng bài dạy')
        return self

class AIOutlineResult(Input):
    outline: PlanOutline
    model: str
    sources: list[str]

class AIContentResult(Input):
    content: LessonPlanContent
    model: str
    sources: list[str]
