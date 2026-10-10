from typing import List, Optional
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
