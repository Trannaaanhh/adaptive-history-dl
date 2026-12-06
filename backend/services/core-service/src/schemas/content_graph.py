from typing import Literal
from datetime import datetime
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


RelationType = Literal["PREREQUISITE", "CAUSAL", "CHRONOLOGICAL"]


class DTO(BaseModel):
    model_config = ConfigDict(from_attributes=True, extra="forbid", str_strip_whitespace=True, allow_inf_nan=False)


class PeriodFields(DTO):
    name: str = Field(min_length=1, max_length=150)
    slug: str = Field(min_length=1, max_length=150)
    start_year: int
    end_year: int
    description: str | None = None
    order_index: int = 0

    @model_validator(mode="after")
    def validate_year_range(self):
        if self.start_year > self.end_year:
            raise ValueError("Năm bắt đầu phải nhỏ hơn hoặc bằng năm kết thúc")
        return self


class PeriodCreate(PeriodFields):
    pass


class PeriodUpdate(PeriodFields):
    pass


class PeriodResponse(PeriodFields):
    id: str

    @field_validator("id", mode="before")
    @classmethod
    def stringify_id(cls, value):
        return str(value)


class TopicFields(DTO):
    period_id: UUID
    code: str = Field(min_length=1, max_length=50)
    title: str = Field(min_length=1, max_length=200)
    summary: str = Field(min_length=1, max_length=10000)
    content_markdown: str | None = Field(default=None,max_length=100000)
    source_reference: str | None = Field(default=None, max_length=2000)
    event_date: str | None = Field(default=None, max_length=50)
    location: str | None = Field(default=None, max_length=150)
    coordinate_x: float = 0.0
    coordinate_y: float = 0.0


class TopicCreate(TopicFields):
    pass


class TopicUpdate(TopicFields):
    pass


class TopicPositionPatch(DTO):
    model_config = ConfigDict(from_attributes=True, extra="forbid", allow_inf_nan=False)
    coordinate_x: float
    coordinate_y: float


class TopicListItem(DTO):
    id: str
    period_id: str
    code: str
    title: str
    summary: str
    event_date: str | None = None
    location: str | None = None
    coordinate_x: float
    coordinate_y: float

    @field_validator("id", "period_id", mode="before")
    @classmethod
    def stringify_id(cls, value):
        return str(value)


class TopicDetail(TopicFields):
    id: str
    created_by: str | None = None

    @field_validator("id", "created_by", mode="before")
    @classmethod
    def stringify_ids(cls, value):
        return str(value) if value is not None else None


class RelationFields(DTO):
    source_topic_id: UUID
    target_topic_id: UUID
    relation_type: RelationType = "PREREQUISITE"
    min_mastery_required: float = Field(default=0.60, ge=0.0, le=1.0)
    description: str | None = None

    @model_validator(mode="after")
    def validate_endpoints(self):
        if self.source_topic_id == self.target_topic_id:
            raise ValueError("Chủ đề nguồn và đích phải khác nhau")
        return self


class RelationCreate(RelationFields):
    pass


class RelationUpdate(RelationFields):
    pass


class RelationResponse(DTO):
    id: str
    source_topic_id: str
    target_topic_id: str
    relation_type: RelationType
    min_mastery_required: float
    description: str | None = None

    @field_validator("id", "source_topic_id", "target_topic_id", mode="before")
    @classmethod
    def stringify_ids(cls, value):
        return str(value)


class GraphNode(DTO):
    id: str
    code: str
    title: str
    period_id: str
    coordinate_x: float
    coordinate_y: float
    event_date: str | None = None
    historical_date: str | None = None
    summary: str | None = None
    mastery_score: float | None = None
    color_status: str | None = None
    learning_state: str | None = None
    locked_by: list[str] = []
    mastery_updated_at: datetime | None = None

    @field_validator("id", "period_id", mode="before")
    @classmethod
    def stringify_ids(cls, value):
        return str(value)


class GraphEdge(DTO):
    id: str
    source: str
    target: str
    relation_type: RelationType
    min_mastery_required: float
    description: str | None = None

    @field_validator("id", "source", "target", mode="before")
    @classmethod
    def stringify_ids(cls, value):
        return str(value)


class KnowledgeGraphResponse(DTO):
    nodes: list[GraphNode]
    edges: list[GraphEdge]
