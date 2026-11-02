"""Opt-in authentication when a local AI service is published through a tunnel."""
import hmac
import os
from fastapi import FastAPI, Request
from fastapi.responses import JSONResponse


def configure_internal_access(app: FastAPI):
    if os.getenv('AI_REQUIRE_INTERNAL_TOKEN', 'false').lower() != 'true':
        return
    expected = os.getenv('STUDIO_INTERNAL_TOKEN', '')
    if len(expected) < 32:
        raise RuntimeError('Tunnel mode requires STUDIO_INTERNAL_TOKEN of at least 32 characters')

    @app.middleware('http')
    async def internal_access(request: Request, call_next):
        # Container probes remain available; inference, docs and metadata require a token.
        if request.url.path not in ('/health', '/ready'):
            supplied = request.headers.get('X-Studio-Token', '')
            if not hmac.compare_digest(supplied.encode(), expected.encode()):
                return JSONResponse({'detail': 'Internal authentication required'}, status_code=401)
        return await call_next(request)
