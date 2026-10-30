from typing import Optional
from uuid import UUID
from fastapi import APIRouter, Depends, HTTPException
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from src.core.database import get_db
from src.models.entities import HistoricalPersona

router = APIRouter(prefix="/personas", tags=["Historical Personas & Roleplay"])

class PersonaChatRequest(BaseModel):
    persona_id: Optional[UUID] = None
    persona_name: Optional[str] = None
    message: str

@router.get("")
@router.get("/")
async def list_personas(db: AsyncSession = Depends(get_db)):
    """Lấy danh sách các nhân vật lịch sử từ CSDL."""
    res = await db.execute(select(HistoricalPersona).where(HistoricalPersona.is_active == True))
    personas = res.scalars().all()
    return [
        {
            "id": str(p.id),
            "name": p.name,
            "title": p.title,
            "avatar_url": p.avatar_url,
            "system_prompt": p.system_prompt
        }
        for p in personas
    ]

@router.post("/chat")
async def chat_with_persona(
    payload: PersonaChatRequest,
    db: AsyncSession = Depends(get_db)
):
    raise HTTPException(503, 'Dịch vụ gia sư và nhập vai AI chưa được tích hợp')
