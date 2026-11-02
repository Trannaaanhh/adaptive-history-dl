from datetime import datetime
from typing import Literal
from uuid import UUID
from pydantic import BaseModel, ConfigDict


class NotificationView(BaseModel):
    model_config = ConfigDict(from_attributes=True)
    id: UUID
    kind: str
    title: str
    body: str
    read_at: datetime | None
    created_at: datetime


class NotificationPage(BaseModel):
    items: list[NotificationView]
    total: int
    unread_count: int
    page: int
    page_size: int


class NotificationTarget(BaseModel):
    workspace: Literal['STUDENT', 'SUBJECT_TEACHER', 'HOMEROOM_TEACHER', 'HEAD_OF_DEPARTMENT', 'ADMIN', 'PARENT']
    tab: str
    params: dict[str, str]
