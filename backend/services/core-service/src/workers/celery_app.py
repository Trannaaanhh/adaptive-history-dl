import os
from celery import Celery

REDIS_BROKER = os.getenv("CELERY_BROKER_URL", "redis://localhost:6379/1")
REDIS_BACKEND = os.getenv("CELERY_RESULT_BACKEND", "redis://localhost:6379/2")

celery_app = Celery(
    "adaptive_history_tasks",
    broker=REDIS_BROKER,
    backend=REDIS_BACKEND,
    include=['src.workers.interaction_tasks'],
)

celery_app.conf.update(
    task_serializer="json",
    accept_content=["json"],
    result_serializer="json",
    timezone="Asia/Ho_Chi_Minh",
    enable_utc=True,
    task_track_started=True,
    task_acks_late=True,
    task_reject_on_worker_lost=True,
    worker_prefetch_multiplier=1,
    broker_connection_retry_on_startup=True,
    broker_transport_options={'visibility_timeout': 300},
    result_expires=86400,
    beat_schedule={
        'encode-pending-interactions': {
            'task': 'tasks.dispatch_interaction_encoding', 'schedule': 10.0,
        },
    },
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
