from typing import Literal
from uuid import UUID
from pydantic import Field,model_validator
from src.schemas.lesson_plans import Input,Title,Revision
class RoomCreate(Input):
    classroom_id:UUID
    title:Title
    deck_id:UUID|None=None
class RoomControl(Input):
    revision:Revision
    action:Literal['LOCK','UNLOCK','CLOSE','REOPEN','STOP','RESULTS','HIDE_RESULTS']
class StudentJoin(Input):
    code:str=Field(min_length=8,max_length=12,pattern='^[A-Z0-9]+$')
class GuestJoin(StudentJoin):
    display_name:str=Field(min_length=1,max_length=100)
    @model_validator(mode='after')
    def name(self):
        self.display_name=self.display_name.strip()
        if not self.display_name:raise ValueError('Nhập tên hiển thị')
        return self
class ParticipantReview(Input):
    status:Literal['APPROVED','REJECTED']
class LiveQuestion(Input):
    revision:Revision
    kind:Literal['MCQ','SHORT']
    prompt:str=Field(min_length=1,max_length=5000)
    options:list[str]=Field(default_factory=list,max_length=8)
    correct_index:int|None=Field(default=None,ge=0,le=7)
    @model_validator(mode='after')
    def validate_options(self):
        if not self.prompt.strip():raise ValueError('Nhập câu hỏi')
        if self.kind=='MCQ' and (len(self.options)<2 or self.correct_index is None or self.correct_index>=len(self.options)):raise ValueError('Trắc nghiệm cần 2–8 phương án và đáp án hợp lệ')
        if any(not x.strip() or len(x)>1000 for x in self.options):raise ValueError('Phương án không hợp lệ')
        if self.kind=='SHORT' and (self.options or self.correct_index is not None):raise ValueError('Trả lời ngắn không có phương án trắc nghiệm')
        return self
class GuestAnswer(Input):
    question_id:str=Field(min_length=1,max_length=64)
    answer:str=Field(min_length=1,max_length=2000)
