from uuid import uuid4
from fastapi import HTTPException
from sqlalchemy import select,func
from src.models.slide_decks import SlideDeck,SlideDeckVersion
from src.models.lesson_plans import now
from src.services.school import owned_class,teaching_class_ids
from src.services.teaching_common import check_revision
from src.schemas.slide_decks import DeckContent

class DeckService:
    def __init__(self,db,user): self.db,self.user=db,user
    async def get(self,id,lock=False):
        query=select(SlideDeck).where(SlideDeck.id==id,SlideDeck.owner_id==self.user.id)
        row=await self.db.scalar(query)
        if row is None: raise HTTPException(404,'Không tìm thấy bộ slide của bạn')
        await owned_class(self.db,self.user,row.classroom_id,lock=lock)
        if lock:
            await owned_class(self.db,self.user,row.classroom_id)
            row=await self.db.scalar(query.with_for_update().execution_options(populate_existing=True))
        return row
    def snapshot(self,row):
        self.db.add(SlideDeckVersion(id=uuid4(),deck_id=row.id,version=row.revision,created_by=self.user.id,snapshot={'title':row.title,'content':row.content}))
    async def create(self,payload,plan_id=None):
        await owned_class(self.db,self.user,payload.classroom_id,lock=True)
        await owned_class(self.db,self.user,payload.classroom_id)
        row=SlideDeck(id=uuid4(),owner_id=self.user.id,classroom_id=payload.classroom_id,lesson_plan_id=plan_id,title=payload.title,content=payload.content.model_dump(mode='json'),revision=1)
        self.db.add(row); self.snapshot(row); await self.db.commit(); return row
    async def save(self,id,payload):
        row=await self.get(id,True); check_revision(row,payload.revision)
        row.title=payload.title;row.content=payload.content.model_dump(mode='json');row.revision+=1;row.updated_at=now()
        self.snapshot(row);await self.db.commit();return row
    async def restore(self,id,version,revision):
        row=await self.get(id,True);check_revision(row,revision)
        old=await self.db.scalar(select(SlideDeckVersion).where(SlideDeckVersion.deck_id==id,SlideDeckVersion.version==version))
        if old is None:raise HTTPException(404,'Không tìm thấy phiên bản slide')
        row.title=old.snapshot['title'];row.content=DeckContent.model_validate(old.snapshot['content']).model_dump(mode='json');row.revision+=1;row.updated_at=now()
        self.snapshot(row);await self.db.commit();return row
