import uuid
from datetime import datetime, timezone
from sqlalchemy import (
    Column, String, Boolean, Integer, Text, ForeignKey, DateTime, BigInteger
)
from sqlalchemy.dialects.postgresql import UUID
from src.core.database import Base

class ContentSafetyRule(Base):
    __tablename__ = "content_safety_rules"

    id = Column(UUID(as_uuid=True), primary_key=True, default=uuid.uuid4)
    rule_name = Column(String(150), nullable=False)
    category = Column(String(50), nullable=False)
    canonical_source = Column(Text, nullable=False)
    regex_pattern = Column(String(255), nullable=True)
    is_active = Column(Boolean, default=True)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))

class SystemAuditLog(Base):
    __tablename__ = "system_audit_logs"

    id = Column(BigInteger, primary_key=True, autoincrement=True)
    user_id = Column(UUID(as_uuid=True), ForeignKey("users.id", ondelete="SET NULL"), nullable=True)
    action = Column(String(100), nullable=False)
    endpoint = Column(String(200), nullable=False)
    ip_address = Column(String(50), nullable=True)
    response_time_ms = Column(Integer, nullable=False, default=0)
    status_code = Column(Integer, nullable=False, default=200)
    created_at = Column(DateTime(timezone=True), default=lambda: datetime.now(timezone.utc))
