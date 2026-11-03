"""Personal inbox entries, committed atomically with their business event."""
import uuid
from sqlalchemy import Column, String, Text, DateTime, ForeignKey, UniqueConstraint, Index, func, text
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
    __table_args__ = (
        UniqueConstraint('recipient_id', 'event_key', name='uq_notification_recipient_event'),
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
        UniqueConstraint('recipient_id', 'event_key', name='uq_notification_delivery_event'),
        Index('ix_notification_delivery_pending', 'created_at', 'id', postgresql_where=text('delivered_at IS NULL')),
    )
