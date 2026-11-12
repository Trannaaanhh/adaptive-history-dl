"""Transactional family mail outbox. Web notifications never depend on provider uptime."""
from datetime import datetime, timedelta, timezone
import json
import urllib.request
import urllib.error
from sqlalchemy import select, or_, update
from sqlalchemy.dialects.postgresql import insert
from src.core.config import settings
from src.models.notification import FamilyEmailDelivery
from src.models.school import ParentLink, SchoolNotice
from src.models.user import User, ClassroomStudent


def email_ready():
    return bool(settings.BREVO_API_KEY.strip() and settings.BREVO_SENDER_EMAIL.strip())


def notice_targets(notice, student_id):
    if notice.target_student_ids is not None:
        return str(student_id) in notice.target_student_ids
    return notice.student_id is None or notice.student_id == student_id


async def recipient_links(db, classroom_id, students):
    classroom_ids = classroom_id if isinstance(classroom_id, list) else [classroom_id]
    return (await db.execute(select(ParentLink, User).join(User, User.id == ParentLink.parent_id)
        .join(ClassroomStudent, (ClassroomStudent.classroom_id == ParentLink.classroom_id) &
              (ClassroomStudent.student_id == ParentLink.student_id))
        .where(ParentLink.classroom_id.in_(classroom_ids), ParentLink.student_id.in_(students),
               ParentLink.status == 'APPROVED', ClassroomStudent.is_active.is_(True),
               User.is_active.is_(True), User.is_verified.is_(True), User.status != 'LOCKED'))).all()


def distinct_emails(links):
    recipients = {}
    for link, user in sorted(links, key=lambda pair: str(pair[0].id)):
        if user.email and '@' in user.email:
            recipients.setdefault(user.email.strip().casefold(), user)
    return recipients


async def queue_mail(db, *, event_key, user, entity_type, entity_id, title, body, expected_status=None):
    if not user.email or '@' not in user.email:
        return False
    await db.execute(insert(FamilyEmailDelivery).values(event_key=event_key,
        recipient_id=user.id, email=user.email.strip().casefold(), entity_type=entity_type,
        entity_id=entity_id, expected_status=expected_status, title=title, body=body,
        status='PENDING' if email_ready() else 'SKIPPED',
        error_code=None if email_ready() else 'EMAIL_NOT_CONFIGURED')
        .on_conflict_do_nothing(constraint='uq_family_email_event'))
    return True


async def queue_notice_mail(db, notice, students, links=None):
    if links is None:links = await recipient_links(db, notice.classroom_id, students)
    recipients = distinct_emails(links)
    if notice.email_requested:
        for user in recipients.values():
            await queue_mail(db, event_key=f'notice:{notice.id}', user=user,
                entity_type='school_notice', entity_id=notice.id, title=notice.title, body=notice.body)
    return {'parents': len({link.parent_id for link, _ in links}),
            'email_recipients': len(recipients), 'email_ready': email_ready(),
            'without_email': len({user.id for _, user in links if not user.email})}


def send_mail(email, title, body, event_key):
    """ACCEPTED means provider accepted, never proof of delivery to a Gmail inbox."""
    if not email_ready():
        return 'SKIPPED', None, 'EMAIL_NOT_CONFIGURED'
    payload = {'sender': {'name': settings.BREVO_SENDER_NAME, 'email': settings.BREVO_SENDER_EMAIL},
               'to': [{'email': email}], 'subject': title, 'textContent': body,
               'headers': {'idempotencyKey': event_key}}
    request = urllib.request.Request('https://api.brevo.com/v3/smtp/email',
        data=json.dumps(payload, ensure_ascii=False).encode('utf-8'),
        headers={'api-key': settings.BREVO_API_KEY, 'Content-Type': 'application/json', 'Accept': 'application/json'},
        method='POST')
    try:
        with urllib.request.urlopen(request, timeout=10) as response:
            result = json.loads(response.read())
            return 'ACCEPTED', str(result.get('messageId', ''))[:255], None
    except urllib.error.HTTPError as error:
        # Only an explicit rejection is safe to retry automatically.
        return ('PENDING' if error.code == 429 else 'FAILED'), None, f'HTTP_{error.code}'
    except Exception:
        return 'UNKNOWN', None, 'PROVIDER_RESULT_UNKNOWN'


def recipient_still_allowed(db, row):
    user = db.get(User, row.recipient_id)
    if not user or not user.is_active or not user.is_verified or user.status == 'LOCKED':
        return False
    if not user.email or user.email.strip().casefold() != row.email:
        return False
    if row.entity_type == 'family_request':
        link = db.get(ParentLink, row.entity_id)
        return bool(link and link.parent_id == user.id and link.status == row.expected_status)
    notice = db.get(SchoolNotice, row.entity_id)
    if not notice or not notice.email_requested:
        return False
    links = db.scalars(select(ParentLink).join(ClassroomStudent,
        (ClassroomStudent.classroom_id == ParentLink.classroom_id) &
        (ClassroomStudent.student_id == ParentLink.student_id)).where(
        ParentLink.parent_id == user.id, ParentLink.classroom_id == notice.classroom_id,
        ParentLink.status == 'APPROVED', ClassroomStudent.is_active.is_(True))).all()
    return any(notice_targets(notice, link.student_id) for link in links)


def deliver_family_mail(factory, limit=20, sender=send_mail):
    now = datetime.now(timezone.utc)
    with factory.begin() as db:
        db.execute(update(FamilyEmailDelivery).where(FamilyEmailDelivery.status == 'SENDING',
            FamilyEmailDelivery.claimed_at < now - timedelta(minutes=10))
            .values(status='UNKNOWN', error_code='INTERRUPTED_SEND'))
        ids = db.scalars(select(FamilyEmailDelivery.id).where(FamilyEmailDelivery.status == 'PENDING',
            FamilyEmailDelivery.next_attempt_at <= now).order_by(FamilyEmailDelivery.created_at)
            .limit(limit)).all()
    counts = {}
    for id in ids:
        with factory.begin() as db:
            row = db.scalar(select(FamilyEmailDelivery).where(FamilyEmailDelivery.id == id,
                FamilyEmailDelivery.status == 'PENDING').with_for_update(skip_locked=True))
            if row is None:
                continue
            if not recipient_still_allowed(db, row):
                row.status, row.error_code = 'SKIPPED', 'RECIPIENT_NO_LONGER_AUTHORIZED'
                counts['SKIPPED'] = counts.get('SKIPPED', 0) + 1
                continue
            row.status, row.claimed_at = 'SENDING', now
            row.attempts += 1
            args = row.email, row.title, row.body, f'family-mail:{row.id}'
        # The claim has committed. A crash cannot blindly resend an accepted message.
        status, provider_id, error = sender(*args)
        with factory.begin() as db:
            row = db.get(FamilyEmailDelivery, id)
            if row.status != 'SENDING':
                continue
            row.status = 'FAILED' if status == 'PENDING' and row.attempts >= 5 else status
            row.provider_id, row.error_code = provider_id, error
            row.next_attempt_at = now + timedelta(seconds=min(3600, 30 * 2 ** row.attempts))
            counts[row.status] = counts.get(row.status, 0) + 1
    return counts
