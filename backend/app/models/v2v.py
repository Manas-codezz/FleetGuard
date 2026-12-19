"""Saved V2V deliveries, one row for each recipient."""

from datetime import datetime
from uuid import UUID

from sqlalchemy import DateTime, ForeignKey, String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class V2VMessageRecord(Base):
    __tablename__ = "v2v_messages"

    id: Mapped[UUID] = mapped_column(primary_key=True)
    message_id: Mapped[str] = mapped_column(String(50), unique=True)
    message_type: Mapped[str] = mapped_column(String(50))
    sender_vehicle_id: Mapped[UUID] = mapped_column(ForeignKey("vehicles.id", ondelete="CASCADE"))
    recipient_vehicle_id: Mapped[UUID | None] = mapped_column(ForeignKey("vehicles.id", ondelete="CASCADE"))
    location: Mapped[dict] = mapped_column(JSONB)
    payload: Mapped[dict] = mapped_column(JSONB)
    priority: Mapped[str] = mapped_column(String(20))
    ttl: Mapped[int]
    hop_count: Mapped[int]
    is_encrypted: Mapped[bool]
    source: Mapped[str] = mapped_column(String(20))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    expires_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    hazard_event_id: Mapped[UUID | None] = mapped_column(
        ForeignKey("hazard_events.id", name="fk_v2v_messages_hazard", ondelete="SET NULL"),
        index=True,
    )
