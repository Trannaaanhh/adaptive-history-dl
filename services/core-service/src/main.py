from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from src.core.config import settings
from src.api.v1.auth import router as auth_router
from src.api.v1.topics import router as topics_router
from src.api.v1.cat import router as cat_router
from src.api.v1.personas import router as personas_router
from src.api.v1.artifacts import router as artifacts_router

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
app.include_router(topics_router, prefix=settings.API_V1_STR)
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
