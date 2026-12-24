from typing import List, Optional, Dict, Any, Literal
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel, EmailStr, Field, field_validator

# ==============================================================================
# AUTH & USER DTOS
# ==============================================================================

class UserBase(BaseModel):
    username: str
    email: EmailStr | None = None
    full_name: str
    role: str = "STUDENT"

class UserCreate(UserBase):
    password: str

class RegisterRequest(BaseModel):
    requested_role: Literal["STUDENT","TEACHER","PARENT"] = "STUDENT"
    school_name: str = Field(default="",max_length=200)
    introduction: str = Field(default="",max_length=2000)
    username: str = Field(..., min_length=3, max_length=50,pattern=r'^[A-Za-z0-9_]+$')
    email: EmailStr | None = None
    password: str = Field(..., min_length=8,max_length=72)
    full_name: str = Field(..., min_length=2, max_length=100)

    @field_validator('password')
    @classmethod
    def password_bytes(cls,value):
        if len(value.encode('utf-8'))>72:raise ValueError('Mật khẩu tối đa 72 byte UTF-8')
        return value

class VerifyEmailRequest(BaseModel):
    email: EmailStr | None = None
    otp_code: str = Field(..., min_length=6, max_length=10)

class ResendOtpRequest(BaseModel):
    email: EmailStr | None = None

class UserLogin(BaseModel):
    username: str
    password: str

class RefreshTokenRequest(BaseModel):
    refresh_token: str

class UserResponse(UserBase):
    # Read existing stored addresses without applying registration validation again.
    email: str | None = None
    profile_completed: bool = True
    available_roles: list[dict] = Field(default_factory=list)
    active_role: Optional[str] = None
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

from src.schemas.cat import (StartCATRequest, OptionDTO, QuestionDTO, CATNextQuestionResponse, SubmitAnswerRequest, SubmitAnswerResponse)


