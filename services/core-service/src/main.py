from fastapi import FastAPI, Request
from fastapi.exceptions import RequestValidationError
from fastapi.exception_handlers import request_validation_exception_handler
from fastapi.middleware.cors import CORSMiddleware
from src.core.config import settings
from src.api.v1.auth import router as auth_router
from src.api.v1.topics import router as topics_router, chapter_router, lesson_router
from src.api.v1.cat import router as cat_router
from src.api.v1.personas import router as personas_router
from src.api.v1.artifacts import router as artifacts_router
from fastapi.responses import JSONResponse
from sqlalchemy import text
from redis.asyncio import Redis
from src.core.database import engine
import asyncio

app = FastAPI(
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Backend API Lõi phục vụ Nền tảng Học tập Thích ứng Môn Lịch sử Việt Nam (Đồ án PTIT)",
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    docs_url=f"{settings.API_V1_STR}/docs",
    redoc_url=f"{settings.API_V1_STR}/redoc",
)


@app.exception_handler(RequestValidationError)
async def module_two_validation_error(request: Request, exc: RequestValidationError):
    module_two_paths = tuple(f"{settings.API_V1_STR}/{prefix}" for prefix in ("topics", "chapters", "lessons"))
    if not request.url.path.startswith(module_two_paths):
        return await request_validation_exception_handler(request, exc)
    fields = {
        "name": "Tên thời kỳ", "slug": "Slug", "start_year": "Năm bắt đầu",
        "end_year": "Năm kết thúc", "title": "Tên bài học", "code": "Mã chủ đề",
        "period_id": "Thời kỳ", "summary": "Tóm tắt", "content_markdown": "Nội dung Markdown",
        "event_date": "Niên đại", "location": "Địa điểm", "coordinate_x": "Tọa độ X",
        "coordinate_y": "Tọa độ Y", "source": "Chủ đề nguồn", "target": "Chủ đề đích",
        "relation_type": "Loại quan hệ", "min_mastery_required": "Ngưỡng mastery",
    }
    issue = exc.errors()[0] if exc.errors() else {}
    field = issue.get("loc", [None])[-1]
    label = fields.get(str(field), "Dữ liệu")
    error_type = issue.get("type")
    if error_type == "missing" or (error_type == "string_too_short" and issue.get("ctx", {}).get("min_length") == 1):
        message = f"{label} là bắt buộc."
    elif error_type == "string_too_long":
        limit = issue.get("ctx", {}).get("max_length")
        message = f"{label} không được vượt quá {limit} ký tự." if limit else f"{label} quá dài."
    elif error_type in ("greater_than_equal", "less_than_equal", "finite_number"):
        message = f"{label} không hợp lệ."
    else:
        message = f"{label} không hợp lệ."
    from fastapi.responses import JSONResponse
    return JSONResponse(status_code=422, content={"detail": message, "field": str(field) if field else None})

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
app.include_router(topics_router, prefix=settings.API_V1_STR)
app.include_router(chapter_router, prefix=settings.API_V1_STR)
app.include_router(lesson_router, prefix=settings.API_V1_STR)
app.include_router(cat_router, prefix=settings.API_V1_STR)
app.include_router(personas_router, prefix=settings.API_V1_STR)
app.include_router(artifacts_router, prefix=settings.API_V1_STR)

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
