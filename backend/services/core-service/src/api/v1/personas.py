from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from src.core.database import get_db
from src.models.entities import HistoricalPersona

router = APIRouter(prefix="/personas", tags=["Historical Personas & Roleplay"])

@router.get("/")
async def list_personas(db: AsyncSession = Depends(get_db)):
    res = await db.execute(select(HistoricalPersona).where(HistoricalPersona.is_active == True))
    personas = res.scalars().all()
    return personas
