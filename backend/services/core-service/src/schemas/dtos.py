from typing import List, Optional, Dict, Any
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel, EmailStr, Field

# ==============================================================================
# AUTH & USER DTOS
# ==============================================================================

class UserBase(BaseModel):
    username: str
    email: EmailStr
    full_name: str
    role: str = "STUDENT"

class UserCreate(UserBase):
    password: str

class RegisterRequest(BaseModel):
    username: str = Field(..., min_length=3, max_length=50)
    email: EmailStr
    password: str = Field(..., min_length=6)
    full_name: str = Field(..., min_length=2, max_length=100)

class VerifyEmailRequest(BaseModel):
    email: EmailStr
    otp_code: str = Field(..., min_length=6, max_length=10)

class ResendOtpRequest(BaseModel):
    email: EmailStr

class UserLogin(BaseModel):
    username: str
    password: str

class RefreshTokenRequest(BaseModel):
    refresh_token: str

class UserResponse(UserBase):
    id: UUID
    avatar_url: Optional[str] = None
    is_active: bool
    is_verified: bool = False
    permissions: Optional[Dict[str, Any]] = None
    status: Optional[str] = "ACTIVE"
    created_at: datetime

    class Config:
        from_attributes = True

class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserResponse

class UpdateUserRoleRequest(BaseModel):
    role: str = Field(..., pattern="^(STUDENT|TEACHER|ADMIN)$")
    permissions: Optional[Dict[str, Any]] = None
    status: Optional[str] = Field("ACTIVE", pattern="^(ACTIVE|LOCKED|INACTIVE)$")

# ==============================================================================
# KNOWLEDGE MAP & CONTENT DTOS
# ==============================================================================

class HistoricalPeriodResponse(BaseModel):
    id: UUID
    name: str
    start_year: int
    end_year: int
    description: Optional[str] = None
    order_index: int = 1

    class Config:
        from_attributes = True

class PrerequisiteInfo(BaseModel):
    id: UUID
    code: str
    title: str
    relation_type: str = "PREREQUISITE"

class TopicDetailResponse(BaseModel):
    id: UUID
    period_id: UUID
    code: str
    title: str
    summary: Optional[str] = None
    content_markdown: Optional[str] = None
    historical_date: Optional[str] = None
    importance_weight: float = 1.0
    pos_x: float = 0.0
    pos_y: float = 0.0
    prerequisites: List[PrerequisiteInfo] = []
    questions_count: int = 0

    class Config:
        from_attributes = True

class TopicCreateRequest(BaseModel):
    period_id: UUID
    code: str
    title: str
    summary: str
    content_markdown: Optional[str] = None
    historical_date: Optional[str] = None
    importance_weight: float = 1.0
    pos_x: float = 100.0
    pos_y: float = 100.0

class TopicUpdateRequest(BaseModel):
    title: Optional[str] = None
    summary: Optional[str] = None
    content_markdown: Optional[str] = None
    historical_date: Optional[str] = None
    importance_weight: Optional[float] = None
    pos_x: Optional[float] = None
    pos_y: Optional[float] = None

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

# ==============================================================================
# CAT SCHEMAS
# ==============================================================================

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
