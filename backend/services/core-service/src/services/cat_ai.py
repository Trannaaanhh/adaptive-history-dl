"""Bounded retries for the stateless AI calculation; never invent a fallback score."""
import asyncio
from typing import Literal

import httpx
from fastapi import HTTPException
from pydantic import BaseModel, ConfigDict, Field, ValidationError

from src.core.config import settings


class CATCalculation(BaseModel):
    model_config = ConfigDict(allow_inf_nan=False)
    theta_estimate: float
    posterior_sd: float = Field(gt=0)
    stop_reason: Literal['PRECISION_REACHED', 'MAX_QUESTIONS', 'BANK_EXHAUSTED'] | None
    selected_question_id: str | None


class CATAIClient:
    def __init__(self, transport=None):
        self.transport = transport

    async def step(self, payload: dict) -> CATCalculation:
        attempts = min(max(settings.CAT_AI_RETRIES, 0), 2) + 1
        async with httpx.AsyncClient(base_url=settings.AI_ENGINE_URL.rstrip('/'),
                                    headers={'X-Studio-Token': settings.STUDIO_INTERNAL_TOKEN},
                                    timeout=httpx.Timeout(settings.CAT_AI_TIMEOUT_SECONDS),
                                    transport=self.transport) as client:
            for attempt in range(attempts):
                try:
                    response = await client.post('/irt/cat-step', json=payload)
                    response.raise_for_status()
                    result = CATCalculation.model_validate(response.json())
                    candidates = {str(q['id']) for q in payload['candidate_questions']}
                    if ((result.stop_reason is None and result.selected_question_id not in candidates)
                            or (result.stop_reason is not None and result.selected_question_id is not None)):
                        raise ValueError('Inconsistent CAT calculation')
                    count = len(payload['history'])
                    expected = ('PRECISION_REACHED' if count >= payload['min_questions'] and result.posterior_sd <= payload['precision_threshold']
                                else 'MAX_QUESTIONS' if count >= payload['max_questions']
                                else 'BANK_EXHAUSTED' if not candidates else None)
                    if result.stop_reason != expected:
                        raise ValueError('Inconsistent CAT stopping condition')
                    return result
                except httpx.HTTPStatusError as exc:
                    if exc.response.status_code < 500:
                        raise HTTPException(502, 'AI Engine từ chối dữ liệu CAT; phiên chưa thay đổi.') from exc
                    if attempt + 1 == attempts:
                        raise HTTPException(503, 'AI Engine tạm thời không sẵn sàng. Vui lòng thử lại.') from exc
                except (httpx.TimeoutException, httpx.TransportError) as exc:
                    if attempt + 1 == attempts:
                        raise HTTPException(503, 'Không kết nối được AI Engine. Đáp án chưa được ghi; vui lòng thử lại.') from exc
                except (ValidationError, ValueError, KeyError) as exc:
                    raise HTTPException(502, 'AI Engine trả kết quả không hợp lệ; phiên chưa thay đổi.') from exc
                await asyncio.sleep(0.1 * (attempt + 1))
        raise HTTPException(503, 'AI Engine không sẵn sàng')


def get_cat_ai():
    return CATAIClient()
