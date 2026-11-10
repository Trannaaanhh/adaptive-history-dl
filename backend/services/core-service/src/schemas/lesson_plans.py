"""Versioned lesson content, independent of CAT questions and slide layouts."""
from datetime import datetime
from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Objective = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=2000)]
Objectives = Annotated[list[Objective], Field(min_length=1, max_length=50)]
Duration = Annotated[int, Field(strict=True, ge=1, le=600)]
Revision = Annotated[int, Field(strict=True, ge=1)]


class Input(BaseModel):
    model_config = ConfigDict(extra='forbid', from_attributes=True)


class LessonPlanActivity(Input):
    id: str = Field(min_length=1, max_length=64, pattern=r'^[a-zA-Z0-9_-]+$')
    title: Title
    duration_minutes: Duration
    teacher_activity: str = Field(default='', max_length=20000)
    student_activity: str = Field(default='', max_length=20000)
    assessment: str = Field(default='', max_length=10000)


class LessonPlanContent(Input):
    schema_version: Literal[1] = 1
    preparation: str = Field(default='', max_length=20000)
    activities: list[LessonPlanActivity] = Field(default_factory=list, max_length=100)
    conclusion: str = Field(default='', max_length=20000)

    @model_validator(mode='after')
    def unique_activity_ids(self):
        if len({a.id for a in self.activities}) != len(self.activities):
            raise ValueError('ID hoạt động không được trùng')
        return self


class LessonPlanSnapshot(Input):
    title: Title
    lesson_id: UUID
    objectives: Objectives
    duration_minutes: Duration
    content: LessonPlanContent = Field(default_factory=LessonPlanContent)

    @model_validator(mode='after')
    def activity_duration(self):
        if sum(a.duration_minutes for a in self.content.activities) > self.duration_minutes:
            raise ValueError('Tổng thời lượng hoạt động vượt quá thời lượng giáo án')
        return self


class LessonPlanCreate(LessonPlanSnapshot):
    classroom_id: UUID


class LessonPlanUpdate(Input):
    revision: Revision
    title: Title | None = None
    lesson_id: UUID | None = None
    objectives: Objectives | None = None
    duration_minutes: Duration | None = None
    content: LessonPlanContent | None = None
    note: str = Field(default='', max_length=500)

    @model_validator(mode='after')
    def changed_fields(self):
        fields = self.model_fields_set - {'revision', 'note'}
        if not fields:
            raise ValueError('Cần ít nhất một trường nội dung để lưu bản nháp')
        if any(getattr(self, name) is None for name in fields):
            raise ValueError('Các trường nội dung không được null')
        return self


class LessonPlanRestore(Input):
    revision: Revision
    note: str = Field(default='', max_length=500)


class LessonPlanSummary(Input):
    id: UUID
    owner_id: UUID
    classroom_id: UUID
    lesson_id: UUID
    title: str
    objectives: list[str]
    duration_minutes: int
    status: Literal['DRAFT']
    revision: int
    created_at: datetime
    updated_at: datetime


class LessonPlanResponse(LessonPlanSummary):
    content: LessonPlanContent


class LessonPlanList(Input):
    items: list[LessonPlanSummary]
    total: int
    limit: int
    offset: int


class LessonPlanVersionSummary(Input):
    id: UUID
    plan_id: UUID
    version: int
    action: Literal['CREATED', 'UPDATED', 'RESTORED']
    note: str
    restored_from_version: int | None
    created_by: UUID
    created_at: datetime


class LessonPlanVersionResponse(LessonPlanVersionSummary):
    snapshot: LessonPlanSnapshot


class LessonPlanVersionList(Input):
    items: list[LessonPlanVersionSummary]
    total: int
    limit: int
    offset: int
