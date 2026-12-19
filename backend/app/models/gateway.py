"""Server-side gateway identity, deduplication receipts, and pending deliveries."""

from datetime import datetime
from uuid import UUID

from sqlalchemy import DateTime, ForeignKey, Index, LargeBinary, String
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class GatewayCredential(Base):
    __tablename__ = "gateway_credentials"

    id: Mapped[UUID] = mapped_column(ForeignKey("devices.id", ondelete="CASCADE"), primary_key=True)
    token_hash: Mapped[str] = mapped_column(String(64), unique=True)
    nodes: Mapped[dict] = mapped_column(JSONB)


class GatewayEventRecord(Base):
    __tablename__ = "gateway_events"

    device_id: Mapped[UUID] = mapped_column(ForeignKey("devices.id", ondelete="CASCADE"), primary_key=True)
    event_id: Mapped[UUID] = mapped_column(primary_key=True)
    gateway_id: Mapped[UUID] = mapped_column(ForeignKey("devices.id", ondelete="CASCADE"))
    fingerprint: Mapped[str] = mapped_column(String(64))
    telemetry_id: Mapped[UUID | None] = mapped_column(ForeignKey("vehicle_telemetry.id", ondelete="SET NULL"))
    recorded_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    result: Mapped[dict] = mapped_column(JSONB)

    __table_args__ = (Index("ix_gateway_event_latest", "gateway_id", "device_id", "recorded_at"),)


class GatewayCameraFrame(Base):
    __tablename__ = "gateway_camera_frames"

    device_id: Mapped[UUID] = mapped_column(ForeignKey("devices.id", ondelete="CASCADE"), primary_key=True)
    vehicle_id: Mapped[UUID] = mapped_column(ForeignKey("vehicles.id", ondelete="CASCADE"))
    capture_id: Mapped[UUID]
    captured_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    received_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    jpeg: Mapped[bytes] = mapped_column(LargeBinary, deferred=True)
    analysis_status: Mapped[str] = mapped_column(String(20))
    last_analysis_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
    last_detection_id: Mapped[UUID | None] = mapped_column(ForeignKey("ai_detections.id", ondelete="SET NULL"))


class GatewayDelivery(Base):
    __tablename__ = "gateway_deliveries"

    message_id: Mapped[UUID] = mapped_column(ForeignKey("v2v_messages.id", ondelete="CASCADE"), primary_key=True)
    gateway_id: Mapped[UUID] = mapped_column(ForeignKey("devices.id", ondelete="CASCADE"))
    device_id: Mapped[UUID] = mapped_column(ForeignKey("devices.id", ondelete="CASCADE"))
    acknowledged_at: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))

    __table_args__ = (
        Index("ix_gateway_pending_deliveries", "gateway_id", postgresql_where=acknowledged_at.is_(None)),
    )
