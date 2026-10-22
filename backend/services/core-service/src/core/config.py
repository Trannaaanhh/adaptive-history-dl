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
        database_url('postgresql+asyncpg')
    )
    SYNC_DATABASE_URL: str = os.getenv(
        "SYNC_DATABASE_URL", 
        database_url('postgresql+psycopg2')
    )
    
    # Redis & Celery
    REDIS_URL: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")
    CELERY_BROKER_URL: str = os.getenv("CELERY_BROKER_URL", "redis://localhost:6379/1")
    CELERY_RESULT_BACKEND: str = os.getenv("CELERY_RESULT_BACKEND", "redis://localhost:6379/2")
    
    # JWT Security
    JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY", "local-week3-demo-change-before-deployment")
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 15
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    
    # AI Engine URL
    AI_ENGINE_URL: str = os.getenv("AI_ENGINE_URL", "http://localhost:8001")
    
    # Brevo Transactional Email
    BREVO_API_KEY: str = os.getenv("BREVO_API_KEY", "")
    BREVO_SENDER_EMAIL: str = os.getenv("BREVO_SENDER_EMAIL", "support@adaptivehistory.edu.vn")
    BREVO_SENDER_NAME: str = os.getenv("BREVO_SENDER_NAME", "Adaptive History LMS - Vietnam")
    EMAIL_VERIFICATION_EXPIRY_MINUTES: int = 15
    DEV_ALLOW_DEFAULT_OTP: bool = os.getenv("DEV_ALLOW_DEFAULT_OTP", "true").lower() == "true"
    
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
        if self.ENVIRONMENT.lower() == "production" and self.JWT_SECRET_KEY == "local-week3-demo-change-before-deployment":
            raise ValueError("JWT_SECRET_KEY phải được đặt riêng trên production")
        return self

settings = Settings()
