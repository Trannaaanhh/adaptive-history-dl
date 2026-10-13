from typing import List, Optional
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel, EmailStr, Field, field_validator

# User Schemas
class UserBase(BaseModel):
    username: str
    email: EmailStr
    full_name: str
    role: str = "STUDENT"

class UserCreate(BaseModel):
    username: str = Field(min_length=3, max_length=50)
    email: EmailStr
    full_name: str = Field(min_length=2, max_length=100)
    password: str
    class_code: str = Field(min_length=1, max_length=20)

    @field_validator("password")
    @classmethod
    def valid_password(cls, value: str) -> str:
        if len(value) < 8 or not any(c.isalpha() for c in value) or not any(c.isdigit() for c in value):
            raise ValueError("Mật khẩu cần ít nhất 8 ký tự, gồm chữ và số")
        if len(value.encode("utf-8")) > 72:
            raise ValueError("Mật khẩu không được vượt quá 72 byte")
        return value

class UserLogin(BaseModel):
    username: str
    password: str

class UserResponse(UserBase):
    id: UUID
    is_active: bool
    created_at: datetime
    status: str = "ACTIVE"

    class Config:
        from_attributes = True

class TokenResponse(BaseModel):
    access_token: str
    refresh_token: str
    token_type: str = "bearer"
    user: UserResponse

class RefreshRequest(BaseModel):
    refresh_token: str

class ChangePasswordRequest(BaseModel):
    current_password: str
    new_password: str

    @field_validator("new_password")
    @classmethod
    def valid_password(cls, value: str) -> str:
        return UserCreate.valid_password(value)

class AdminUserCreate(UserBase):
    username: str = Field(min_length=3, max_length=50)
    full_name: str = Field(min_length=2, max_length=100)
    password: str

    @field_validator("password")
    @classmethod
    def valid_password(cls, value: str) -> str:
        return UserCreate.valid_password(value)

class AdminUserUpdate(BaseModel):
    role: Optional[str] = None
    status: Optional[str] = None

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
