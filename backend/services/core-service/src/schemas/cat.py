from src.services.document_studio import Book
"""Public CAT contract. Answer keys are available only in completed results."""
from datetime import datetime
from typing import Literal
from uuid import UUID

from pydantic import BaseModel, ConfigDict, Field, model_validator

StopReason = Literal['PRECISION_REACHED', 'MAX_QUESTIONS', 'BANK_EXHAUSTED', 'USER_FINISHED', 'MANUAL_FINISH']


class CATConfig(BaseModel):
    library_version: str | None = Field(default=None,max_length=100)
    document_id: UUID | None = None
    model_config = ConfigDict(allow_inf_nan=False)
    irt_model: Literal['2PL', '3PL'] = '3PL'
    min_questions: int = Field(default=5, ge=1, le=100, strict=True)
    max_questions: int = Field(default=20, ge=1, le=100, strict=True)
    precision_threshold: float = Field(default=0.35, gt=0, le=3)
    grade: int | None = Field(default=None, ge=6, le=12)
    textbook: Book | None = None

    @model_validator(mode='after')
    def valid_limits(self):
        if self.min_questions > self.max_questions:
            raise ValueError('Số câu tối thiểu phải nhỏ hơn hoặc bằng số câu tối đa')
        return self


class StartCATRequest(CATConfig):
    grade: int | None = Field(default=None, ge=6, le=12)
    textbook: Book | None = None
    @model_validator(mode='after')
    def complete_context(self):
        if (self.grade is None) != (self.textbook is None): raise ValueError('Chọn cả khối và bộ sách')
        return self
    topic_id: str | None = Field(default=None, max_length=180)
    request_id: UUID | None = None


class OptionDTO(BaseModel):
    id: UUID
    option_key: str
    content: str


class QuestionDTO(BaseModel):
    cognitive_level: str | None = None
    id: UUID
    content: str
    difficulty_level: str
    options: list[OptionDTO]


class CATNextQuestionResponse(BaseModel):
    session_id: UUID
    step_number: int
    current_theta: float | None = None
    posterior_sd: float | None = None
    standard_error: float | None = None  # compatibility alias; completed results only
    total_questions_answered: int
    status: str
    question: QuestionDTO | None = None
    is_completed: bool
    stop_reason: StopReason | None = None
    precision_reached: bool
    config: CATConfig
    topic_id: UUID | None = None
    engine_version: str
    message: str | None = None


class SubmitAnswerRequest(BaseModel):
    model_config = ConfigDict(extra='forbid')
    session_id: UUID
    question_id: UUID
    selected_option_id: UUID
    response_time_seconds: int = Field(ge=0, le=86400, strict=True)
    submission_id: UUID | None = None


class FinishCATRequest(BaseModel):
    model_config = ConfigDict(extra='forbid')
    session_id: UUID


class SubmitAnswerResponse(BaseModel):
    # Retained as null for old clients; do not reveal correctness during CAT.
    is_correct: bool | None = None
    explanation: str | None = None
    new_theta_estimate: float | None = None
    posterior_sd: float | None = None
    is_finished: bool
    next_question: QuestionDTO | None = None
    stop_reason: StopReason | None = None
    precision_reached: bool
    total_questions_answered: int
    session: CATNextQuestionResponse


class CATResultItem(BaseModel):
    step_number: int
    question: QuestionDTO
    topic_title: str | None = None
    selected_option_id: UUID | None
    correct_option_id: UUID
    is_correct: bool
    explanation: str | None = None
    response_time_seconds: int
    theta: float
    posterior_sd: float
    irt_parameters: dict


class CATResultResponse(BaseModel):
    session: CATNextQuestionResponse
    started_at: datetime
    completed_at: datetime | None
    correct_count: int
    total_response_time_seconds: int
    items: list[CATResultItem]
