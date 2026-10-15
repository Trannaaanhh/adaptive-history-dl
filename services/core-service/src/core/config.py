import os
from pydantic_settings import BaseSettings
from pydantic import model_validator
from typing import List
from sqlalchemy.engine import URL

def database_url(driver: str) -> str:
    return URL.create(driver,
        username=os.getenv('POSTGRES_USER', 'adaptive_admin'),
        password=os.getenv('POSTGRES_PASSWORD', 'AdaptiveHistory@2026'),
        host=os.getenv('POSTGRES_HOST', 'localhost'),
        port=int(os.getenv('POSTGRES_PORT', '5432')),
        database=os.getenv('POSTGRES_DB', 'adaptive_history_db')
    ).render_as_string(hide_password=False)

class Settings(BaseSettings):
    PROJECT_NAME: str = "Adaptive History DL - Core API Service"
    VERSION: str = "1.0.0"
    API_V1_STR: str = "/api/v1"
    
    # Environment
    ENVIRONMENT: str = os.getenv("ENVIRONMENT", "development")
    
    # Database
    DATABASE_URL: str = os.getenv(
        "DATABASE_URL", 
<<<<<<< HEAD
        "postgresql+asyncpg://adaptive_admin:AdaptiveHistory%402026@localhost:5432/adaptive_history_db"
    )
    SYNC_DATABASE_URL: str = os.getenv(
        "SYNC_DATABASE_URL", 
        "postgresql://adaptive_admin:AdaptiveHistory%402026@localhost:5432/adaptive_history_db"
=======
        database_url('postgresql+asyncpg')
    )
    SYNC_DATABASE_URL: str = os.getenv(
        "SYNC_DATABASE_URL", 
        database_url('postgresql+psycopg2')
>>>>>>> ed48c28f4f4389857470c8a511c1743982f658b8
    )
    
    # Redis & Celery
    REDIS_URL: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")
    CELERY_BROKER_URL: str = os.getenv("CELERY_BROKER_URL", "redis://localhost:6379/1")
    CELERY_RESULT_BACKEND: str = os.getenv("CELERY_RESULT_BACKEND", "redis://localhost:6379/2")
    
    # JWT Security
    JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY", "ptit_adaptive_history_super_secret_jwt_key_2026")
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    
    # AI Engine URL
    AI_ENGINE_URL: str = os.getenv("AI_ENGINE_URL", "http://localhost:8001")
    
    # CORS
    BACKEND_CORS_ORIGINS: List[str] = [
        "http://localhost:3000",
        "http://localhost:3001",
        "http://localhost:3002",
        "http://localhost:3003",
        "http://127.0.0.1:3000",
        "http://127.0.0.1:3001",
        "http://127.0.0.1:3002",
        "http://127.0.0.1:3003",
    ]

    class Config:
        case_sensitive = True

    @model_validator(mode="after")
    def require_production_secret(self):
        if self.ENVIRONMENT.lower() == "production" and self.JWT_SECRET_KEY == "ptit_adaptive_history_super_secret_jwt_key_2026":
            raise ValueError("JWT_SECRET_KEY phải được đặt riêng trên production")
        return self

settings = Settings()
