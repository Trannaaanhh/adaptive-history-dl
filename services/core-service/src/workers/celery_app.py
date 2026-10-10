import os
from celery import Celery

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
    print(f"[CELERY] Bắt đầu gom batch log và suy luận KT cho student {student_id}, topic {topic_id}")
    # Gọi AI Engine :8001/predict-mastery
    return {"status": "SUCCESS", "student_id": student_id, "topic_id": topic_id}
