from fastapi import APIRouter, Depends
from src.api.v1.lesson_plans import teacher
from src.core.database import get_db
from src.schemas.lesson_plan_ai import PlanAIInput, PlanContentInput, AIOutlineResult, AIContentResult
from src.services import teacher_ai

router=APIRouter(prefix='/teacher/lesson-plan-ai',tags=['Teacher lesson plan AI'])

@router.post('/outline',response_model=AIOutlineResult)
async def outline(payload:PlanAIInput,user=Depends(teacher),db=Depends(get_db)):
    return await teacher_ai.outline(db,user,payload)

@router.post('/content',response_model=AIContentResult)
async def content(payload:PlanContentInput,user=Depends(teacher),db=Depends(get_db)):
    return await teacher_ai.content(db,user,payload)
