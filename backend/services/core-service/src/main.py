import asyncio
import os
from contextlib import asynccontextmanager
from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware
from fastapi.responses import JSONResponse
from sqlalchemy import text

from src.core.config import settings
from src.core.database import engine
from src.core.readiness_logging import log_dependency_failure
from src.core.startup_dependencies import warm_database, readiness_redis, check_redis
from src.api.v1.auth import router as auth_router
from src.api.v1.admin import router as admin_router, operations_router, users_router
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
from src.api.v1.recommendation import router as recommendation_router
from src.services.crud import ServiceError

@asynccontextmanager
async def lifespan(app):
    try:
        async with readiness_redis(settings.REDIS_URL) as redis:
            app.state.readiness_redis = redis
            await warm_database(engine)
            yield
    finally:
        await engine.dispose()


app = FastAPI(
    lifespan=lifespan,
    title=settings.PROJECT_NAME,
    version=settings.VERSION,
    description="Backend API Lõi phục vụ Nền tảng Học tập Thích ứng Môn Lịch sử Việt Nam (Đồ án PTIT)",
    openapi_url=f"{settings.API_V1_STR}/openapi.json",
    docs_url=f"{settings.API_V1_STR}/docs",
    redoc_url=f"{settings.API_V1_STR}/redoc",
)

from sqlalchemy.exc import TimeoutError as PoolTimeoutError

@app.exception_handler(PoolTimeoutError)
async def pool_busy(request, exc):
    return JSONResponse(status_code=503,content={'detail':'Máy chủ đang bận xử lý. Vui lòng thử lại.'},headers={'Retry-After':'4'})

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
app.include_router(operations_router, prefix=settings.API_V1_STR)
app.include_router(users_router, prefix=settings.API_V1_STR)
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
app.include_router(recommendation_router, prefix=settings.API_V1_STR)
from src.api.v1.document_studio import router as document_studio_router
app.include_router(document_studio_router, prefix=settings.API_V1_STR)
from src.api.v1.learning_library import router as learning_library_router
from src.api.v1.workflow_admin import router as workflow_admin_router
app.include_router(learning_library_router, prefix=settings.API_V1_STR)
app.include_router(workflow_admin_router, prefix=settings.API_V1_STR)
from src.api.v1.quiz_assignments import router as quiz_assignments_router
app.include_router(quiz_assignments_router, prefix=settings.API_V1_STR)
from src.api.v1.quiz_battles import router as quiz_battles_router
app.include_router(quiz_battles_router, prefix=settings.API_V1_STR)
from src.api.v1.campaigns import router as campaigns_router
app.include_router(campaigns_router, prefix=settings.API_V1_STR)


@app.exception_handler(ServiceError)
async def handle_service_error(request, exc: ServiceError):
    return JSONResponse(status_code=exc.status_code, content={"detail": exc.message})

@app.get("/health", tags=["Health Check"])
async def health_check():
    return {
        "status": "HEALTHY",
        "service": "core-service",
        "environment": settings.ENVIRONMENT,
        "version": settings.VERSION,
        "commit": os.getenv("RENDER_GIT_COMMIT", "local")
    }

@app.get('/ready', tags=['Health Check'])
async def readiness():
    checks = {}
    async def database_check():
        try:
            async with asyncio.timeout(3):
                async with engine.connect() as connection:
                    await connection.execute(text('SELECT 1 FROM users LIMIT 1'))
            checks['database'] = True
        except Exception as exc:
            checks['database'] = False
            log_dependency_failure('database', exc)

    async def redis_check():
        try:
            checks['redis'] = await check_redis(app.state.readiness_redis)
        except Exception as exc:
            checks['redis'] = False
            log_dependency_failure('redis', exc, settings.REDIS_URL)

    # Bound both probes in parallel so their time budgets do not add together.
    await asyncio.gather(database_check(), redis_check())
    ready = all(checks.values())
    return JSONResponse({'status': 'READY' if ready else 'NOT_READY', 'checks': checks}, status_code=200 if ready else 503)

from src.api.v1.school import router as school_router
app.include_router(school_router,prefix=settings.API_V1_STR)
from src.api.v1.workspaces import router as workspaces_router
app.include_router(workspaces_router,prefix=settings.API_V1_STR)

from src.api.v1.catalog import router as catalog_router
from src.api.v1.role_permissions import router as permissions_router
app.include_router(catalog_router,prefix=settings.API_V1_STR)
app.include_router(permissions_router,prefix=settings.API_V1_STR)

from src.api.v1.library_workspace import router as library_workspace_router
app.include_router(library_workspace_router,prefix=settings.API_V1_STR)

from src.api.v1.account_onboarding import router as account_router
app.include_router(account_router,prefix=settings.API_V1_STR)

from src.api.v1.registration import router as registration_router
app.include_router(registration_router,prefix=settings.API_V1_STR)

from src.api.v1.class_roster import router as class_roster_router
app.include_router(class_roster_router,prefix=settings.API_V1_STR)

from src.api.v1.bulk_content_review import router as bulk_review_router
app.include_router(bulk_review_router,prefix=settings.API_V1_STR)

from src.api.v1.visual_rag import router as visual_rag_router
app.include_router(visual_rag_router,prefix=settings.API_V1_STR)

from src.api.v1.assistant import router as assistant_router
app.include_router(assistant_router,prefix=settings.API_V1_STR)
from src.api.v1.notifications import router as notifications_router
app.include_router(notifications_router, prefix=settings.API_V1_STR)

from src.api.v1.lesson_plans import router as lesson_plans_router
app.include_router(lesson_plans_router, prefix=settings.API_V1_STR)

from src.api.v1.assignment_results import router as assignment_results_router
app.include_router(assignment_results_router, prefix=settings.API_V1_STR)
from src.api.v1.lesson_plan_ai import router as lesson_plan_ai_router
app.include_router(lesson_plan_ai_router, prefix=settings.API_V1_STR)
from src.api.v1.slide_decks import router as slide_decks_router
app.include_router(slide_decks_router, prefix=settings.API_V1_STR)
from src.api.v1.teaching_rooms import router as teaching_rooms_router
app.include_router(teaching_rooms_router, prefix=settings.API_V1_STR)
from src.api.v1.teaching_schedule import router as teaching_schedule_router
app.include_router(teaching_schedule_router, prefix=settings.API_V1_STR)


from src.api.v1.library_path import router as library_path_router
app.include_router(library_path_router,prefix=settings.API_V1_STR)
