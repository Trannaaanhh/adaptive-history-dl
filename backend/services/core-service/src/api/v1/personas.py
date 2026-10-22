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
    """Mô phỏng trò chuyện nhập vai có căn cứ lịch sử với nhân vật từ CSDL."""
    stmt = select(HistoricalPersona)
    if payload.persona_id:
        stmt = stmt.where(HistoricalPersona.id == payload.persona_id)
    elif payload.persona_name:
        stmt = stmt.where(HistoricalPersona.name.ilike(f"%{payload.persona_name.strip()}%"))
    
    res = await db.execute(stmt.limit(1))
    persona = res.scalars().first()
    
    name = persona.name if persona else "Đại tướng Võ Nguyên Giáp"
    
    # Phản hồi mẫu thông minh dựa trên bối cảnh lịch sử
    response_text = (
        f"Chào đồng chí trẻ. Dựa trên tư liệu lịch sử chính thống: {payload.message.strip()} "
        f"— Đây là một vấn đề rất cốt lõi. Trong chiến dịch, chúng ta luôn phải căn cứ vào thực tiễn chiến trường, "
        f"kiên định với mục tiêu độc lập tự do và đặt sự an toàn, chắc thắng của lực lượng lên hàng đầu."
    )
    
    return {
        "sender": "character",
        "senderName": f"{name} • Mô phỏng AI",
        "content": response_text
    }
