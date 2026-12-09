"""Personal inbox entries, committed atomically with their business event."""
import uuid
from sqlalchemy import Column, String, Text, DateTime, ForeignKey, UniqueConstraint, Index, Integer, Boolean, func, text
from sqlalchemy.dialects.postgresql import UUID
from src.core.database import Base


class Notification(Base):
    __tablename__ = 'notifications'
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    recipient_id = Column(UUID(as_uuid=True), ForeignKey('users.id', ondelete='CASCADE'), nullable=False)
    event_key = Column(String(200), nullable=False)
    kind = Column(String(40), nullable=False)
    title = Column(String(200), nullable=False)
    body = Column(Text, nullable=False)
    entity_type = Column(String(40), nullable=False)
    entity_id = Column(UUID(as_uuid=True), nullable=False)
    workspace = Column(String(40), nullable=False)
    read_at = Column(DateTime(timezone=True))
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    inbox_visible = Column(Boolean, nullable=False, server_default='true')
    outbox_id = Column(UUID(as_uuid=True), unique=True)
    outbox_created_at = Column(DateTime(timezone=True))
    delivered_at = Column(DateTime(timezone=True))
    __table_args__ = (
        UniqueConstraint('recipient_id', 'event_key', 'workspace', name='uq_notification_recipient_event'),
        Index('ix_notifications_inbox', 'recipient_id', created_at.desc(), id.desc()),
        Index('ix_notifications_unread', 'recipient_id', postgresql_where=text('read_at IS NULL')),
    )


class NotificationDelivery(Base):
    """Durable delivery intent; no external broker is needed during a request."""
    __tablename__ = 'notification_deliveries'
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    recipient_id = Column(UUID(as_uuid=True), ForeignKey('users.id', ondelete='CASCADE'), nullable=False)
    event_key = Column(String(200), nullable=False)
    kind = Column(String(40), nullable=False)
    title = Column(String(200), nullable=False)
    body = Column(Text, nullable=False)
    entity_type = Column(String(40), nullable=False)
    entity_id = Column(UUID(as_uuid=True), nullable=False)
    workspace = Column(String(40), nullable=False)
    created_at = Column(DateTime(timezone=True), nullable=False, server_default=func.now())
    delivered_at = Column(DateTime(timezone=True))
    __table_args__ = (
        UniqueConstraint('recipient_id', 'event_key', 'workspace', name='uq_notification_delivery_event'),
        Index('ix_notification_delivery_pending', 'created_at', 'id', postgresql_where=text('delivered_at IS NULL')),
    )


class FamilyEmailDelivery(Base):
    """Recipient snapshot; claimed before sending, ambiguous results never auto-retry."""
    __tablename__ = 'family_email_deliveries'
    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    event_key = Column(String(200), nullable=False)
    recipient_id = Column(UUID(as_uuid=True), ForeignKey('users.id'), nullable=False)
    email = Column(String(100), nullable=False)
    entity_type = Column(String(30), nullable=False)
    entity_id = Column(UUID(as_uuid=True), nullable=False)
    expected_status = Column(String(30))
    title = Column(String(200), nullable=False)
    body = Column(Text, nullable=False)
    status = Column(String(24), nullable=False, default='PENDING', server_default='PENDING')
    attempts = Column(Integer, nullable=False, default=0, server_default='0')
    next_attempt_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    claimed_at = Column(DateTime(timezone=True))
    provider_id = Column(String(255))
    error_code = Column(String(50))
    created_at = Column(DateTime(timezone=True), server_default=func.now(), nullable=False)
    __table_args__ = (UniqueConstraint('event_key', 'email', name='uq_family_email_event'),)
