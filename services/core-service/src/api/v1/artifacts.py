from fastapi import APIRouter, Depends
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from src.core.database import get_db
from src.core.security import get_current_user
from src.models.entities import HistoricalArtifact

router = APIRouter(prefix="/artifacts", tags=["Historical Artifacts & Visual RAG"])

@router.get("/")
async def list_artifacts(db: AsyncSession = Depends(get_db), _=Depends(get_current_user)):
    res = await db.execute(select(HistoricalArtifact))
    artifacts = res.scalars().all()
    return artifacts
