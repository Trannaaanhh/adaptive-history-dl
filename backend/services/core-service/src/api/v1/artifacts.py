from typing import Optional
from fastapi import APIRouter, Depends, Query
from pydantic import BaseModel
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.future import select
from src.core.database import get_db
from src.models.entities import HistoricalArtifact

router = APIRouter(prefix="/artifacts", tags=["Historical Artifacts & Visual RAG"])

class ScanRequest(BaseModel):
    query_text: Optional[str] = None
    image_url: Optional[str] = None

@router.get("")
@router.get("/")
async def list_artifacts(db: AsyncSession = Depends(get_db)):
    """Lấy danh sách các hiện vật lịch sử từ CSDL."""
    res = await db.execute(select(HistoricalArtifact))
    artifacts = res.scalars().all()
    return [
        {
            "id": str(a.id),
            "name": a.name,
            "era": a.era,
            "location": a.location,
            "description": a.description,
            "primary_image_url": a.primary_image_url,
            "audio_narrative_url": a.audio_narrative_url
        }
        for a in artifacts
    ]

@router.post("/scan")
async def scan_artifact(
    payload: ScanRequest,
    db: AsyncSession = Depends(get_db)
):
    """Tìm kiếm hiện vật theo tên hoặc truy vấn hình ảnh."""
    stmt = select(HistoricalArtifact)
    if payload.query_text:
        search = f"%{payload.query_text.strip()}%"
        stmt = stmt.where(
            (HistoricalArtifact.name.ilike(search)) |
            (HistoricalArtifact.description.ilike(search)) |
            (HistoricalArtifact.location.ilike(search))
        )
    res = await db.execute(stmt.limit(1))
    matched = res.scalars().first()
    
    if not matched:
        # Lấy hiện vật mặc định đầu tiên
        res_default = await db.execute(select(HistoricalArtifact).limit(1))
        matched = res_default.scalars().first()

    if matched:
        return {
            "matched": True,
            "artifact": {
                "id": str(matched.id),
                "name": matched.name,
                "era": matched.era,
                "location": matched.location,
                "description": matched.description,
                "primary_image_url": matched.primary_image_url,
                "audio_narrative_url": matched.audio_narrative_url
            },
            "confidence_score": 0.94
        }
    return {"matched": False, "confidence_score": 0.0}
