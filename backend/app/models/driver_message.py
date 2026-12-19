"""Private text messages between driver accounts."""

from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import CheckConstraint, DateTime, ForeignKey, Index, String, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class DriverTextMessage(Base):
    __tablename__ = "driver_text_messages"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    client_message_id: Mapped[UUID] = mapped_column()
    sender_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    recipient_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"))
    body: Mapped[str] = mapped_column(String(2000))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    delivered_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    read_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    __table_args__ = (
        UniqueConstraint("sender_id", "client_message_id", name="uq_driver_text_sender_request"),
        CheckConstraint("sender_id <> recipient_id", name="ck_driver_text_distinct_participants"),
        Index("ix_driver_text_sender_recipient_time", "sender_id", "recipient_id", "created_at", "id"),
        Index("ix_driver_text_recipient_time", "recipient_id", "created_at", "id"),
        Index("ix_driver_text_unread", "recipient_id", "sender_id", postgresql_where=read_at.is_(None)),
    )
