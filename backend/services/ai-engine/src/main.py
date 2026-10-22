from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import List, Dict, Any, Tuple, Optional
from src.irt.cat_engine import IRTEngine3PL
from src.guardrails.safety_checker import HistoricalSafetyGuardrails
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
import math

app = FastAPI(
    title="Adaptive History DL - AI & Deep Learning Engine",
    version="1.0.0",
    description="Microservice AI: Động cơ IRT 3PL CAT, Deep Knowledge Tracing, Visual RAG & Guardrails (PTIT)"
)

app.add_middleware(CORSMiddleware, allow_origins=[
    f'http://{host}:{port}' for host in ('localhost','127.0.0.1') for port in range(3000,3004)
], allow_methods=['GET'], allow_headers=['*'])

@app.get('/ready')
async def readiness():
    # IRT and regex guardrails do not currently depend on a database or GPU.
    try:
        theta, se = IRTEngine3PL.update_ability_eap([])
        ready = math.isfinite(theta) and math.isfinite(se)
    except Exception:
        ready = False
    return JSONResponse({'status': 'READY' if ready else 'NOT_READY', 'checks': {'irt': ready}}, status_code=200 if ready else 503)

class EvaluateIRTRequest(BaseModel):
    current_theta: float
    candidate_questions: List[Dict[str, Any]]

class UpdateThetaRequest(BaseModel):
    history: List[Tuple[Dict[str, float], bool]] # [({a, b, c}, is_correct)]
    prior_mean: Optional[float] = 0.0

class GuardrailCheckRequest(BaseModel):
    text: str

@app.get("/health")
async def health():
    return {"status": "HEALTHY", "service": "ai-engine", "gpu_available": False}

@app.post("/irt/next-question")
async def select_next_question(payload: EvaluateIRTRequest):
    """Lựa chọn câu hỏi tiếp theo có Fisher Information cực đại"""
    if not payload.candidate_questions:
        raise HTTPException(status_code=400, detail="Danh sách câu hỏi ứng viên rỗng")
    best_q = IRTEngine3PL.select_next_question(payload.current_theta, payload.candidate_questions)
    return {"selected_question": best_q}

@app.post("/irt/estimate-ability")
async def estimate_ability(payload: UpdateThetaRequest):
    """Ước lượng năng lực học sinh bằng phương pháp Bayes EAP"""
    theta, se = IRTEngine3PL.update_ability_eap(payload.history, prior_mean=payload.prior_mean)
    return {"theta_estimate": theta, "standard_error": se}

@app.post("/guardrails/check")
async def check_guardrails(payload: GuardrailCheckRequest):
    """Kiểm tra độ an toàn văn bản đầu vào"""
    is_safe, reason = HistoricalSafetyGuardrails.check_input_safety(payload.text)
    return {"is_safe": is_safe, "reason": reason}
