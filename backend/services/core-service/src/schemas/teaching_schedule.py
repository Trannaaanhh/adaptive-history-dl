from datetime import date,time,timedelta
from uuid import UUID
from typing import Literal,Annotated
from pydantic import Field,model_validator,StringConstraints
from src.schemas.lesson_plans import Input,Title,Revision
Reason=Annotated[str,StringConstraints(strip_whitespace=True,min_length=5,max_length=2000)]
class SlotLinks(Input):
    lesson_plan_id:UUID|None=None
    deck_id:UUID|None=None
    live_room_id:UUID|None=None
    assignment_id:UUID|None=None
class SlotInput(Input):
    classroom_id:UUID
    title:Title
    room:str=Field(min_length=1,max_length=100)
    start_date:date
    end_date:date
    weekday:int=Field(ge=0,le=6)
    start_time:time
    end_time:time
    links:SlotLinks=Field(default_factory=SlotLinks)
    @model_validator(mode='after')
    def dates(self):
        self.room=' '.join(self.room.split()).casefold()
        if not self.room:raise ValueError('Nhập phòng học')
        if self.start_date>self.end_date or (self.end_date-self.start_date).days>366:raise ValueError('Khoảng lặp tối đa 366 ngày và ngày kết thúc không trước ngày bắt đầu')
        if self.start_time.tzinfo or self.end_time.tzinfo or self.start_time>=self.end_time:raise ValueError('Giờ học phải hợp lệ theo giờ Việt Nam, trong cùng ngày')
        first=self.start_date+timedelta(days=(self.weekday-self.start_date.weekday())%7)
        if first>self.end_date:raise ValueError('Khoảng ngày không có thứ đã chọn')
        return self
class ScheduleCreate(Input):
    kind:Literal['REGISTER','MOVE','MAKEUP','CANCEL']
    source_slot_id:UUID|None=None
    occurrence_date:date|None=None
    proposal:SlotInput|None=None
    reason:Reason
    @model_validator(mode='after')
    def request(self):
        if self.kind=='REGISTER' and (self.source_slot_id or self.occurrence_date):raise ValueError('Đăng ký mới không có tiết gốc')
        if self.kind!='REGISTER' and (not self.source_slot_id or not self.occurrence_date):raise ValueError('Chọn tiết gốc và ngày cần điều chỉnh')
        if self.kind=='CANCEL' and self.proposal:raise ValueError('Hủy tiết không có lịch mới')
        if self.kind!='CANCEL' and not self.proposal:raise ValueError('Nhập lịch đề xuất')
        if self.kind in ('MOVE','MAKEUP') and self.proposal.start_date!=self.proposal.end_date:raise ValueError('Đổi tiết/dạy bù phải chọn một ngày cụ thể')
        return self
class ScheduleDecision(Input):
    revision:Revision
    decision:Literal['APPROVED','REJECTED']
    note:Reason
class HolidayInput(Input):
    classroom_id:UUID|None=None
    start_date:date
    end_date:date
    title:Title
    @model_validator(mode='after')
    def dates(self):
        if self.start_date>self.end_date or (self.end_date-self.start_date).days>366:raise ValueError('Khoảng ngày nghỉ không hợp lệ')
        return self
class HolidayToggle(Input):
    revision:Revision
    active:bool
