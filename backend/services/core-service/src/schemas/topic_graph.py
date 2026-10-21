from typing import Annotated, Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator


Coordinate = Annotated[float, Field(allow_inf_nan=False)]


class GraphNodeResponse(BaseModel):
    id: UUID
    code: str
    title: str
    coordinate_x: float
    coordinate_y: float

    model_config = ConfigDict(from_attributes=True)


class GraphEdgeResponse(BaseModel):
    id: UUID
    source: UUID
    target: UUID
    relation_type: Literal["PREREQUISITE"]


class TopicGraphResponse(BaseModel):
    nodes: list[GraphNodeResponse]
    edges: list[GraphEdgeResponse]


class TopicRelationCreate(BaseModel):
    source_topic_id: UUID
    target_topic_id: UUID
    relation_type: Literal["PREREQUISITE"] = "PREREQUISITE"

    model_config = ConfigDict(extra="forbid")


class TopicRelationUpdate(BaseModel):
    source_topic_id: UUID | None = None
    target_topic_id: UUID | None = None

    model_config = ConfigDict(extra="forbid")

    @model_validator(mode="after")
    def require_relation_endpoint(self):
        if not self.model_fields_set.intersection({"source_topic_id", "target_topic_id"}):
            raise ValueError("At least one relation endpoint must be provided")
        if self.source_topic_id is None and "source_topic_id" in self.model_fields_set:
            raise ValueError("source_topic_id cannot be null")
        if self.target_topic_id is None and "target_topic_id" in self.model_fields_set:
            raise ValueError("target_topic_id cannot be null")
        return self


class TopicRelationResponse(BaseModel):
    id: UUID
    source: UUID
    target: UUID
    relation_type: Literal["PREREQUISITE"]


class TopicPositionUpdate(BaseModel):
    coordinate_x: Coordinate
    coordinate_y: Coordinate

    model_config = ConfigDict(extra="forbid")
