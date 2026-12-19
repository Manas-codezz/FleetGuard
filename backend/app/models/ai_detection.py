"""
ROADGUARD 360 - AI Detection Model

SQLAlchemy model for AI detection records matching migration schema.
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
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class AIDetection(Base):
    """
    AI Detection record model.

    Matches the ai_detections table from migration 001.
    """
    __tablename__ = "ai_detections"

    # Primary key
    id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        primary_key=True,
        default=uuid4,
    )

    # Human-readable detection ID
    detection_id: Mapped[str] = mapped_column(
        String(50),
        unique=True,
        nullable=False,
        index=True,
    )

    # Foreign keys
    vehicle_id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("vehicles.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    camera_id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        nullable=False,
        index=True,
    )

    # Timestamp of detection
    timestamp: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        index=True,
    )

    # Optional image URL
    image_url: Mapped[str | None] = mapped_column(
        String(500),
        nullable=True,
    )
    location: Mapped[dict | None] = mapped_column(JSONB(), nullable=True)

    # Detections as JSONB array
    detections: Mapped[list] = mapped_column(
        JSONB(),
        nullable=False,
        default=list,
        server_default="[]",
    )

    # Processing time in milliseconds
    processing_time_ms: Mapped[float] = mapped_column(
        Float(),
        nullable=False,
    )

    # Model version used
    model_version: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
    )

    # Source of detection
    source: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="ai_detection",
        server_default="ai_detection",
    )

    # Created timestamp
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now(timezone.utc),
        server_default=func.now(),
    )

    # Relationships
    vehicle = relationship("Vehicle", back_populates="ai_detections")

    # Table constraints
    __table_args__ = (
        UniqueConstraint("detection_id", name="uq_ai_detections_detection_id"),
        Index("ix_ai_detections_vehicle_id", "vehicle_id"),
        Index("ix_ai_detections_timestamp", "timestamp"),
    )

    def __repr__(self) -> str:
        return f"<AIDetection(id={self.id}, detection_id={self.detection_id}, vehicle_id={self.vehicle_id})>"

    def to_dict(self) -> dict:
        """Convert to dictionary for API responses."""
        return {
            "id": str(self.id),
            "detection_id": self.detection_id,
            "vehicle_id": str(self.vehicle_id),
            "camera_id": str(self.camera_id),
            "timestamp": self.timestamp.isoformat() if self.timestamp else None,
            "image_url": self.image_url,
            "location": self.location,
            "detections": self.detections,
            "processing_time_ms": self.processing_time_ms,
            "model_version": self.model_version,
            "source": self.source,
            "created_at": self.created_at.isoformat() if self.created_at else None,
        }


# Add back-reference to Vehicle model
# This will be added to the Vehicle model in vehicle.py
# vehicle.ai_detections = relationship("AIDetection", back_populates="vehicle", cascade="all, delete-orphan")
