import asyncio
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text
from redis.asyncio import Redis

from src.core.config import settings
from src.core.database import engine
from src.api.v1.auth import router as auth_router
from src.api.v1.admin import router as admin_router
from src.api.v1.topics import router as topics_router
from src.api.v1.curriculum_topics import router as curriculum_topics_router
from src.api.v1.chapters import router as chapters_router
from src.api.v1.lessons import router as lessons_router
from src.api.v1.cat import router as cat_router
from src.api.v1.personas import router as personas_router
from src.api.v1.artifacts import router as artifacts_router
from src.api.v1.questions import router as questions_router
from src.api.v1.teacher import router as teacher_router
from src.api.v1.student import router as student_router
from src.services.crud import ServiceError

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Backend API Lõi phục vụ Nền tảng Học tập Thích ứng Môn Lịch sử Việt Nam (Đồ án PTIT)",
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    docs_url=f"{settings.API_V1_STR}/docs",
    redoc_url=f"{settings.API_V1_STR}/redoc",
)

# Cấu hình CORS cho 4 Micro-frontends (Shell, Portal, Teacher, Admin)
app.add_middleware(
    CORSMiddleware,
    allow_origins=settings.BACKEND_CORS_ORIGINS,
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

# Đăng ký các Router API
app.include_router(auth_router, prefix=settings.API_V1_STR)
app.include_router(admin_router, prefix=settings.API_V1_STR)
app.include_router(topics_router, prefix=settings.API_V1_STR)
app.include_router(curriculum_topics_router, prefix=settings.API_V1_STR)
app.include_router(chapters_router, prefix=settings.API_V1_STR)
app.include_router(lessons_router, prefix=settings.API_V1_STR)
app.include_router(cat_router, prefix=settings.API_V1_STR)
app.include_router(cat_router, include_in_schema=False)  # /cat/* compatibility aliases
app.include_router(personas_router, prefix=settings.API_V1_STR)
app.include_router(artifacts_router, prefix=settings.API_V1_STR)
app.include_router(questions_router, prefix=settings.API_V1_STR)
app.include_router(teacher_router, prefix=settings.API_V1_STR)
app.include_router(student_router, prefix=settings.API_V1_STR)


@app.exception_handler(ServiceError)
async def handle_service_error(request, exc: ServiceError):
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.message})

@app.get("/health", tags=["Health Check"])
async def health_check():
    return {
        "status": "HEALTHY",
        "service": "core-service",
        "environment": settings.ENVIRONMENT,
        "version": settings.VERSION
    }

@app.get('/ready', tags=['Health Check'])
async def readiness():
    checks = {}
    try:
        async with asyncio.timeout(3):
            async with engine.connect() as connection:
                await connection.execute(text('SELECT 1 FROM users LIMIT 1'))
        checks['database'] = True
    except Exception:
        checks['database'] = False
    try:
        async with Redis.from_url(settings.REDIS_URL, socket_connect_timeout=2, socket_timeout=2) as redis:
            checks['redis'] = bool(await redis.ping())
    except Exception:
        checks['redis'] = False
    ready = all(checks.values())
    return JSONResponse({'status': 'READY' if ready else 'NOT_READY', 'checks': checks}, status_code=200 if ready else 503)
