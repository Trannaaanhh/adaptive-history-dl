from urllib.parse import parse_qs, urlsplit
from celery import Celery
from src.core.config import settings
from src.services.interaction_batches import build_student_batches

def redis_tls_url(url):
    """Celery requires an explicit certificate policy for Redis over TLS."""
    parsed = urlsplit(url)
    if parsed.scheme == 'rediss' and 'ssl_cert_reqs' not in parse_qs(parsed.query, keep_blank_values=True):
        separator = '&' if parsed.query else '?'
        return url + separator + 'ssl_cert_reqs=required'
    return url


REDIS_BROKER = redis_tls_url(settings.CELERY_BROKER_URL)
REDIS_BACKEND = redis_tls_url(settings.CELERY_RESULT_BACKEND)

celery_app = Celery(
    "adaptive_history_tasks",
    broker=REDIS_BROKER,
    backend=REDIS_BACKEND,
    include=['src.workers.interaction_tasks','src.workers.assistant_tasks','src.workers.notification_tasks','src.workers.document_tasks'],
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
    broker_connection_timeout=5,
    broker_transport_options={'visibility_timeout': 300, 'socket_connect_timeout': 5, 'socket_timeout': 5},
    redis_socket_connect_timeout=5,
    redis_socket_timeout=5,
    result_expires=86400,
    beat_schedule={
        'notification-outbox-delivery': {'task':'tasks.deliver_pending_notifications','schedule':10.0},
        'notification-digests': {'task':'tasks.notification_digests','schedule':60.0},
        'assignment-deadline-notifications': {'task':'tasks.remind_due_assignments','schedule':60.0},
        'assistant-deadlines-and-retention': {'task':'tasks.assistant_maintenance','schedule':10.0},
        'encode-pending-interactions': {
            'task': 'tasks.dispatch_interaction_encoding', 'schedule': 10.0,
        },
    },
)

# recalculate_student_mastery được triển khai đầy đủ trong src.workers.interaction_tasks

@celery_app.task(name='tasks.ping')
def ping(marker: str):
    return {'status': 'OK', 'marker': marker}


@celery_app.task(name='tasks.encode_interaction_batches', autoretry_for=(OSError,),
                 retry_backoff=True, retry_kwargs={'max_retries': 3})
def encode_interaction_batches(student_id: str):
    """Store the student's current CAT sequences as padded integer batches."""
    return build_student_batches(student_id, settings.SYNC_DATABASE_URL)
