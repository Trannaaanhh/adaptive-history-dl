from datetime import datetime
from typing import Annotated, ClassVar
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

Code = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)]
Title = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Summary = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1)]
Order = Annotated[int, Field(ge=-(2**31), le=2**31 - 1)]
Coordinate = Annotated[float, Field(allow_inf_nan=False)]


class Request(BaseModel):
    model_config = ConfigDict(extra="forbid")


class UpdateRequest(Request):
    nullable_fields: ClassVar[set[str]] = {"summary", "description"}

    @model_validator(mode="after")
    def reject_null_required_fields(self):
        for name in self.model_fields_set - self.nullable_fields:
            if getattr(self, name) is None:
                raise ValueError(f"{name} cannot be null")
        return self


class TopicCreate(Request):
    code: Code
    title: Title
    summary: str | None = None
    description: str | None = None
    order_index: Order = 0


class TopicUpdate(UpdateRequest):
    code: Code | None = None
    title: Title | None = None
    summary: str | None = None
    description: str | None = None
    order_index: Order | None = None


class ChapterCreate(TopicCreate):
    topic_id: UUID


class ChapterUpdate(TopicUpdate):
    topic_id: UUID | None = None


class LessonCreate(Request):
    chapter_id: UUID
    code: Code
    title: Title
    summary: Summary
    content_markdown: str | None = None
    event_date: Annotated[str, Field(max_length=50)] | None = None
    location: Annotated[str, Field(max_length=150)] | None = None
    coordinate_x: Coordinate = 0
    coordinate_y: Coordinate = 0
    order_index: Order = 0


class LessonUpdate(UpdateRequest):
    nullable_fields: ClassVar[set[str]] = {"content_markdown", "event_date", "location"}
    chapter_id: UUID | None = None
    code: Code | None = None
    title: Title | None = None
    summary: Summary | None = None
    content_markdown: str | None = None
    event_date: Annotated[str, Field(max_length=50)] | None = None
    location: Annotated[str, Field(max_length=150)] | None = None
    coordinate_x: Coordinate | None = None
    coordinate_y: Coordinate | None = None
    order_index: Order | None = None


class TopicResponse(TopicCreate):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    created_at: datetime
    updated_at: datetime


class ChapterResponse(TopicResponse):
    topic_id: UUID


class LessonResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    chapter_id: UUID
    code: str
    title: str
    summary: str
    event_date: str | None
    location: str | None
    coordinate_x: float
    coordinate_y: float
    order_index: int
    created_by: UUID | None
    created_at: datetime
    updated_at: datetime


class LessonDetailResponse(LessonResponse):
    content_markdown: str | None
