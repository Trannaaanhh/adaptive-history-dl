from fastapi import FastAPI, HTTPException
from pydantic import BaseModel
from typing import List, Dict, Any, Tuple, Literal
from pydantic import Field, ConfigDict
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
    model_config = ConfigDict(allow_inf_nan=False)
    current_theta: float
    candidate_questions: List[Dict[str, Any]] = Field(max_length=10000)
    model: Literal['2PL', '3PL'] = '3PL'

class UpdateThetaRequest(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False)
    history: List[Tuple[Dict[str, float], bool]] = Field(max_length=500)
    prior_mean: float = 0.0
    prior_std: float = Field(default=1.0, gt=0, le=3)
    model: Literal['2PL', '3PL'] = '3PL'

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
    best_q = IRTEngine3PL.select_next_question(payload.current_theta, payload.candidate_questions, model=payload.model)
    if best_q is None:
        raise HTTPException(status_code=422, detail='Không có câu hỏi IRT hợp lệ')
    return {"selected_question": best_q}

@app.post("/irt/estimate-ability")
async def estimate_ability(payload: UpdateThetaRequest):
    """Ước lượng năng lực học sinh bằng phương pháp Bayes EAP"""
    try:
        theta, se = IRTEngine3PL.update_ability_eap(payload.history, prior_mean=payload.prior_mean,
                                                  prior_std=payload.prior_std, model=payload.model)
    except (ValueError, KeyError, TypeError) as exc:
        raise HTTPException(status_code=422, detail='Lịch sử hoặc tham số IRT không hợp lệ') from exc
    return {"theta_estimate": theta, "posterior_sd": se, "standard_error": se}


class CATStepRequest(UpdateThetaRequest):
    candidate_questions: List[Dict[str, Any]] = Field(default_factory=list, max_length=10000)
    min_questions: int = Field(default=5, ge=1, le=100)
    max_questions: int = Field(default=20, ge=1, le=100)
    precision_threshold: float = Field(default=0.35, gt=0, le=3)


@app.post('/irt/cat-step')
async def cat_step(payload: CATStepRequest):
    """One stateless estimate/stop/select call; safe for bounded HTTP retries."""
    try:
        theta, sd = IRTEngine3PL.update_ability_eap(payload.history, payload.prior_mean,
                                                   payload.prior_std, model=payload.model)
        selected = IRTEngine3PL.select_next_question(theta, payload.candidate_questions, model=payload.model)
        reason = IRTEngine3PL.stopping_reason(len(payload.history), sd, int(selected is not None),
                                             payload.min_questions, payload.max_questions, payload.precision_threshold)
    except (ValueError, KeyError, TypeError, OverflowError) as exc:
        raise HTTPException(status_code=422, detail='Cấu hình, lịch sử hoặc tham số IRT không hợp lệ') from exc
    return {'theta_estimate': theta, 'posterior_sd': sd, 'stop_reason': reason,
            'selected_question_id': str(selected['id']) if selected is not None and reason is None else None}

@app.post("/guardrails/check")
async def check_guardrails(payload: GuardrailCheckRequest):
    """Kiểm tra độ an toàn văn bản đầu vào"""
    is_safe, reason = HistoricalSafetyGuardrails.check_input_safety(payload.text)
    return {"is_safe": is_safe, "reason": reason}
