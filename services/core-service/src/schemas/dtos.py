from typing import List, Optional, Literal
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel, EmailStr, Field

# User Schemas
class UserBase(BaseModel):
    username: str
    email: EmailStr
    full_name: str
    role: str = "STUDENT"

class UserCreate(UserBase):
    password: str

class UserLogin(BaseModel):
    username: str
    password: str

class UserResponse(UserBase):
    id: UUID
    is_active: bool
    created_at: datetime

    class Config:
        from_attributes = True

class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserResponse

# Knowledge Map Schemas
class TopicRelationResponse(BaseModel):
    source_topic_id: UUID
    target_topic_id: UUID
    relation_type: str
    weight: float

class TopicNodeResponse(BaseModel):
    id: UUID
    code: str
    title: str
    summary: Optional[str] = None
    historical_date: Optional[str] = None
    pos_x: float
    pos_y: float
    period_id: UUID
    mastery_score: Optional[float] = 0.0
    color_status: Optional[str] = "GRAY"

    class Config:
        from_attributes = True

class KnowledgeGraphResponse(BaseModel):
    nodes: List[TopicNodeResponse]
    edges: List[TopicRelationResponse]


# Module 2: Content & Knowledge Graph contract
from pydantic import ConfigDict


class PeriodWrite(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    name: str = Field(min_length=1, max_length=150)
    slug: str = Field(min_length=1, max_length=150)
    start_year: int
    end_year: int
    description: Optional[str] = None
    order_index: int = 0

class PeriodResponse(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: str
    name: str
    slug: str
    start_year: int
    end_year: int
    description: Optional[str] = None
    order_index: int


class TopicWrite(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    code: str = Field(min_length=1, max_length=50)
    title: str = Field(min_length=1, max_length=200)
    period_id: str = Field(min_length=1)
    summary: str = Field(min_length=1)
    content_markdown: Optional[str] = None
    event_date: Optional[str] = Field(default=None, max_length=50)
    location: Optional[str] = Field(default=None, max_length=150)
    coordinate_x: Optional[float] = Field(default=None, allow_inf_nan=False)
    coordinate_y: Optional[float] = Field(default=None, allow_inf_nan=False)


class TopicResponse(BaseModel):
    id: str
    code: str
    title: str
    period_id: str
    coordinate_x: float
    coordinate_y: float
    summary: str
    content_markdown: Optional[str] = None
    event_date: Optional[str] = None
    location: Optional[str] = None


class GraphNodeContract(BaseModel):
    id: str
    code: str
    title: str
    period_id: str
    coordinate_x: float
    coordinate_y: float


class GraphEdgeContract(BaseModel):
    id: str
    source: str
    target: str
    relation_type: Literal["PREREQUISITE"]
    min_mastery_required: float
    description: Optional[str] = None


class KnowledgeGraphContract(BaseModel):
    nodes: List[GraphNodeContract]
    edges: List[GraphEdgeContract]


class RelationWrite(BaseModel):
    model_config = ConfigDict(str_strip_whitespace=True, extra="forbid")
    source: str = Field(min_length=1)
    target: str = Field(min_length=1)
    relation_type: Literal["PREREQUISITE"]
    min_mastery_required: float = Field(default=0.6, ge=0, le=1, allow_inf_nan=False)
    description: Optional[str] = None


class RelationResponse(BaseModel):
    id: str
    source: str
    target: str
    relation_type: Literal["PREREQUISITE"]
    min_mastery_required: float
    description: Optional[str] = None


class TopicPositionWrite(BaseModel):
    coordinate_x: float = Field(allow_inf_nan=False)
    coordinate_y: float = Field(allow_inf_nan=False)

# CAT Schemas
class StartCATRequest(BaseModel):
    topic_id: Optional[UUID] = None

class OptionDTO(BaseModel):
    id: UUID
    option_key: str
    content: str

class QuestionDTO(BaseModel):
    id: UUID
    content: str
    difficulty_level: str
    options: List[OptionDTO]

class CATNextQuestionResponse(BaseModel):
    session_id: UUID
    step_number: int
    current_theta: float
    question: Optional[QuestionDTO] = None
    is_completed: bool = False
    message: Optional[str] = None

class SubmitAnswerRequest(BaseModel):
    session_id: UUID
    question_id: UUID
    selected_option_id: UUID
    response_time_seconds: int

class SubmitAnswerResponse(BaseModel):
    is_correct: bool
    explanation: Optional[str] = None
    new_theta_estimate: float
    is_finished: bool
    next_question: Optional[QuestionDTO] = None
