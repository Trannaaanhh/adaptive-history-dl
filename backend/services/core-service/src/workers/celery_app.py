import os
from celery import Celery
from src.core.config import settings
from src.services.interaction_batches import build_student_batches

REDIS_BROKER = os.getenv("CELERY_BROKER_URL", "redis://localhost:6379/1")
REDIS_BACKEND = os.getenv("CELERY_RESULT_BACKEND", "redis://localhost:6379/2")

celery_app = Celery(
    "adaptive_history_tasks",
    broker=REDIS_BROKER,
    backend=REDIS_BACKEND
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="Asia/Ho_Chi_Minh",
    enable_utc=True,
)

@celery_app.task(name="tasks.recalculate_student_mastery")
def recalculate_student_mastery(student_id: str, topic_id: str):
    """
    Task chạy ngầm: Gom toàn bộ log tương tác của học sinh để cập nhật
    điểm số thành thạo bằng mô hình Deep Knowledge Tracing (PyTorch)
    """
    raise NotImplementedError('Knowledge Tracing được triển khai ở Tuần 6; chưa tính mastery.')

@celery_app.task(name='tasks.ping')
def ping(marker: str):
    return {'status': 'OK', 'marker': marker}


@celery_app.task(name='tasks.encode_interaction_batches', autoretry_for=(OSError,),
                 retry_backoff=True, retry_kwargs={'max_retries': 3})
def encode_interaction_batches(student_id: str):
    """Store the student's current CAT sequences as padded integer batches."""
    return build_student_batches(student_id, settings.SYNC_DATABASE_URL)
