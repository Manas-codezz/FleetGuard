"""
ROADGUARD 360 - Hazard Event Model

SQLAlchemy model for hazard events matching migration schema.
"""

from datetime import datetime, timezone
from uuid import UUID, uuid4
from sqlalchemy import (
    String,
    DateTime,
    Float,
    ForeignKey,
    Index,
    UniqueConstraint,
    func,
)
from sqlalchemy.dialects.postgresql import UUID as PG_UUID, JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class HazardEvent(Base):
    """
    Hazard Event model.

    Matches the hazard_events table from migration 001.
    """
    __tablename__ = "hazard_events"

    # Primary key
    id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        primary_key=True,
        default=uuid4,
    )

    # Human-readable hazard ID
    hazard_id: Mapped[str] = mapped_column(
        String(50),
        unique=True,
        nullable=False,
        index=True,
    )

    # Hazard type and severity
    type: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
        index=True,
    )

    severity: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        index=True,
    )

    # Location as GeoJSON Point
    location: Mapped[dict] = mapped_column(
        JSONB(),
        nullable=False,
    )

    # Optional road segment reference
    road_segment_id: Mapped[UUID | None] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("road_segments.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )
    ai_detection_id: Mapped[UUID | None] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("ai_detections.id", ondelete="SET NULL", name="fk_hazard_events_ai_detection_id"),
        index=True,
        nullable=True,
    )

    # Detection info
    detected_by: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        nullable=False,
        index=True,
    )

    detection_method: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
    )

    description: Mapped[str] = mapped_column(
        String(1000),
        nullable=False,
    )

    confidence: Mapped[float] = mapped_column(
        Float(),
        nullable=False,
    )

    # Metadata as JSONB
    extra_metadata: Mapped[dict] = mapped_column(
        "metadata",
        JSONB(),
        nullable=False,
        default=dict,
        server_default="{}",
    )

    # Status
    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="active",
        server_default="active",
        index=True,
    )

    # Expiration
    expires_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        index=True,
    )

    # Related entities
    related_vehicles: Mapped[list] = mapped_column(
        JSONB(),
        nullable=False,
        default=list,
        server_default="[]",
    )

    related_reports: Mapped[list] = mapped_column(
        JSONB(),
        nullable=False,
        default=list,
        server_default="[]",
    )

    # Timestamps
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        server_default=func.now(),
    )

    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        server_default=func.now(),
        onupdate=lambda: datetime.now(timezone.utc),
    )

    # Table constraints
    __table_args__ = (
        UniqueConstraint("hazard_id", name="uq_hazard_events_hazard_id"),
        Index("ix_hazard_events_type", "type"),
        Index("ix_hazard_events_severity", "severity"),
        Index("ix_hazard_events_status", "status"),
        Index("ix_hazard_events_detected_by", "detected_by"),
        Index("ix_hazard_events_expires_at", "expires_at"),
    )

    def __repr__(self) -> str:
        return f"<HazardEvent(id={self.id}, hazard_id={self.hazard_id}, type={self.type}, severity={self.severity})>"

    def to_dict(self) -> dict:
        """Convert to dictionary for API responses."""
        return {
            "id": str(self.id),
            "hazard_id": self.hazard_id,
            "type": self.type,
            "severity": self.severity,
            "location": self.location,
            "road_segment_id": str(self.road_segment_id) if self.road_segment_id else None,
            "ai_detection_id": str(self.ai_detection_id) if self.ai_detection_id else None,
            "detected_by": str(self.detected_by),
            "detection_method": self.detection_method,
            "description": self.description,
            "confidence": self.confidence,
            "metadata": self.extra_metadata,
            "status": self.status,
            "expires_at": self.expires_at.isoformat() if self.expires_at else None,
            "related_vehicles": self.related_vehicles,
            "related_reports": self.related_reports,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
