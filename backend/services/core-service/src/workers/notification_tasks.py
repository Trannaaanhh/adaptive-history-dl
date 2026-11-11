"""Bounded, retry-safe reminders; no broker dispatch from business requests."""
from sqlalchemy import text
from src.workers.celery_app import celery_app
from src.workers.interaction_tasks import session_factory


@celery_app.task(name='tasks.deliver_pending_notifications', autoretry_for=(Exception,),
                 retry_backoff=True, max_retries=5, acks_late=True)
def deliver_pending():
    from src.services.notifications import DELIVER_SQL
    with session_factory().begin() as db:
        result = db.execute(text(DELIVER_SQL), {'event_key': None})
        delivered = result.rowcount
    from src.services.family_mail import deliver_family_mail
    return {'delivered': delivered, 'email': deliver_family_mail(session_factory())}


def remind_due_assignments(factory=None):
    factory = factory or session_factory()
    with factory.begin() as db:
        result = db.execute(text("""
        WITH due AS (
          SELECT t.id, t.student_id, a.id AS assignment_id, a.title,
                 coalesce(t.deadline_at,a.due_date) AS cutoff
          FROM assignment_targets t JOIN learning_assignments a ON a.id=t.assignment_id
          JOIN assignment_quizzes q ON q.assignment_id=a.id
          JOIN classroom_students m ON m.classroom_id=a.classroom_id AND m.student_id=t.student_id AND m.is_active
          JOIN users u ON u.id=t.student_id
          WHERE t.status NOT IN ('SUBMITTED','COMPLETED','GRADED','CANCELLED','REVOKED') AND a.status='PUBLISHED'
            AND u.role='STUDENT' AND u.is_active AND u.is_verified AND u.status <> 'LOCKED'
            AND coalesce(t.deadline_at,a.due_date) > now()
            AND coalesce(t.deadline_at,a.due_date) <= now()+interval '24 hours'
        ), candidates AS (
          SELECT *, 'assignment-due:' || id::text || ':' || extract(epoch FROM cutoff)::text AS event_key
          FROM due
        )
        INSERT INTO notifications(id,recipient_id,event_key,kind,title,body,entity_type,entity_id,workspace)
        SELECT gen_random_uuid(), c.student_id, c.event_key, 'ASSIGNMENT_DUE',
               'Bài tập sắp đến hạn', c.title, 'assignment', c.assignment_id, 'STUDENT'
        FROM candidates c WHERE NOT EXISTS (
          SELECT 1 FROM notifications n WHERE n.recipient_id=c.student_id AND n.event_key=c.event_key)
        ORDER BY c.cutoff,c.id LIMIT 500
        ON CONFLICT ON CONSTRAINT uq_notification_recipient_event DO NOTHING
        """))
        return {'created': result.rowcount}


@celery_app.task(name='tasks.remind_due_assignments', autoretry_for=(Exception,),
                 retry_backoff=True, max_retries=3, acks_late=True)
def reminders():
    return remind_due_assignments()


@celery_app.task(name='tasks.notification_digests', autoretry_for=(Exception,),
                 retry_backoff=True, max_retries=3, acks_late=True)
def digests():
    """One overdue summary per assignment/day and important audit/action/hour."""
    with session_factory().begin() as db:
        overdue = db.execute(text("""
        WITH gaps AS (
          SELECT a.id,a.title,a.classroom_id,count(*) AS missing
          FROM learning_assignments a JOIN assignment_targets t ON t.assignment_id=a.id
          JOIN classroom_students m ON m.student_id=t.student_id AND m.classroom_id=a.classroom_id AND m.is_active
          WHERE a.status='PUBLISHED' AND t.status NOT IN ('SUBMITTED','COMPLETED','GRADED','CANCELLED','REVOKED')
            AND coalesce(t.deadline_at,a.due_date) < now()
          GROUP BY a.id,a.title,a.classroom_id
        ), recipients AS (
          SELECT DISTINCT g.*,s.user_id,'overdue:'||g.id::text||':'||(now() AT TIME ZONE 'UTC')::date::text AS event_key
          FROM gaps g JOIN classrooms c ON c.id=g.classroom_id
          JOIN staff_assignments s ON s.classroom_id=c.id AND s.academic_year=c.school_year AND s.is_active AND s.role_scope='SUBJECT_TEACHER'
          JOIN users u ON u.id=s.user_id AND u.role='TEACHER' AND u.is_active AND u.is_verified AND u.status <> 'LOCKED'
        )
        INSERT INTO notifications(id,recipient_id,event_key,kind,title,body,entity_type,entity_id,workspace)
        SELECT gen_random_uuid(),r.user_id,r.event_key,'ASSIGNMENT_OVERDUE','Bài tập còn học sinh chưa nộp',
          r.title||' · '||r.missing::text||' học sinh quá hạn','assignment',r.id,'SUBJECT_TEACHER'
        FROM recipients r WHERE NOT EXISTS(SELECT 1 FROM notifications n WHERE n.recipient_id=r.user_id AND n.event_key=r.event_key)
        ORDER BY r.id,r.user_id LIMIT 500 ON CONFLICT ON CONSTRAINT uq_notification_recipient_event DO NOTHING
        """)).rowcount
        alerts = db.execute(text("""
        WITH incidents AS (
          SELECT action,date_trunc('hour',created_at) AS hour,count(*) AS incidents
          FROM system_audit_logs WHERE created_at>now()-interval '24 hours'
            AND (status_code>=500 OR action LIKE 'SECURITY_%' OR action='AUTH_ACCOUNT_LOCKED')
          GROUP BY action,date_trunc('hour',created_at)
        ), events AS (
          SELECT *, 'audit:'||action||':'||extract(epoch FROM hour)::text AS event_key FROM incidents
        )
        INSERT INTO notifications(id,recipient_id,event_key,kind,title,body,entity_type,entity_id,workspace)
        SELECT gen_random_uuid(),u.id,e.event_key,'SYSTEM_ALERT','Có sự kiện hệ thống cần kiểm tra',
          e.action||' · '||e.incidents::text||' bản ghi; xem nhật ký để đối chiếu','audit',md5(e.event_key)::uuid,'ADMIN'
        FROM events e CROSS JOIN users u WHERE u.role='ADMIN' AND u.is_active AND u.status <> 'LOCKED' AND u.is_verified
          AND NOT EXISTS(SELECT 1 FROM notifications n WHERE n.recipient_id=u.id AND n.event_key=e.event_key)
        ORDER BY e.hour,u.id LIMIT 500 ON CONFLICT ON CONSTRAINT uq_notification_recipient_event DO NOTHING
        """)).rowcount
        return {'overdue': overdue, 'alerts': alerts}
