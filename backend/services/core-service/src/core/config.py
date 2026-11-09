import os
from pathlib import Path
from dotenv import load_dotenv

_env_file = Path(__file__).resolve().parents[5] / '.env'
if _env_file.exists():
    load_dotenv(_env_file)
else:
    load_dotenv()
from pydantic_settings import BaseSettings
from pydantic import Field, SecretStr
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
    
    DB_POOL_SIZE: int = Field(default=5, ge=1, le=10)
    DB_MAX_OVERFLOW: int = Field(default=0, ge=0, le=5)
    DB_POOL_TIMEOUT: float = Field(default=20, gt=0, le=60)

    # Redis & Celery
    REDIS_URL: str = os.getenv("REDIS_URL", "redis://localhost:6379/0")
    CELERY_BROKER_URL: str = os.getenv("CELERY_BROKER_URL", "redis://localhost:6379/1")
    CELERY_RESULT_BACKEND: str = os.getenv("CELERY_RESULT_BACKEND", "redis://localhost:6379/2")
    ENCODING_OUTPUT_DIR: str = 'data/encoding'
    ENCODING_SEQUENCE_LENGTH: int = Field(default=200, ge=2, le=4096)
    
    # JWT Security
    JWT_SECRET_KEY: str = os.getenv("JWT_SECRET_KEY", "ptit_adaptive_history_super_secret_jwt_key_2026")
    JWT_ALGORITHM: str = "HS256"
    ACCESS_TOKEN_EXPIRE_MINUTES: int = 60 * 24  # 1 day for dev convenience
    REFRESH_TOKEN_EXPIRE_DAYS: int = 7
    
    # External image storage: backend only; never exposed through VITE variables.
    VISUAL_STORAGE_PROVIDER: str = 'local'
    CLOUDINARY_CLOUD_NAME: str = ''
    CLOUDINARY_API_KEY: SecretStr = SecretStr('')
    CLOUDINARY_API_SECRET: SecretStr = SecretStr('')

    # AI Engine URL
    AI_ENGINE_URL: str = os.getenv("AI_ENGINE_URL", "http://localhost:8001")
    STUDIO_INTERNAL_TOKEN: str = os.getenv("STUDIO_INTERNAL_TOKEN", "")
    CAT_AI_TIMEOUT_SECONDS: float = Field(default=5.0, gt=0, le=30)
    CAT_AI_RETRIES: int = Field(default=1, ge=0, le=2)

    
    # Brevo Transactional Email
    BREVO_API_KEY: str = os.getenv("BREVO_API_KEY", "")
    BREVO_SENDER_EMAIL: str = os.getenv("BREVO_SENDER_EMAIL", "")
    BREVO_SENDER_NAME: str = os.getenv("BREVO_SENDER_NAME", "Adaptive History LMS - Vietnam")
    # auto preserves an explicitly configured legacy SMS gateway; otherwise Brevo.
    SMS_PROVIDER: str = 'auto'
    BREVO_SMS_SENDER: str = ''
    EMAIL_VERIFICATION_EXPIRY_MINUTES: int = 15
    DEV_ALLOW_DEFAULT_OTP: bool = os.getenv("DEV_ALLOW_DEFAULT_OTP", "false").lower() == "true"
    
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

settings = Settings()
