"""
ROADGUARD 360 - Telemetry Database Models

SQLAlchemy models for vehicle telemetry.
"""

import uuid
from datetime import datetime
from typing import Optional, Dict, Any

from sqlalchemy import String, DateTime, Float, Integer, Boolean, JSON, ForeignKey, Index, func
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class VehicleTelemetry(Base):
    """Vehicle telemetry record."""

    __tablename__ = "vehicle_telemetry"

    # Primary key
    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )

    # Vehicle reference
    vehicle_id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("vehicles.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    # Timestamp of the telemetry reading
    timestamp: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        index=True,
    )

    # Location (GeoJSON Point)
    location: Mapped[Dict[str, Any]] = mapped_column(
        JSON,
        nullable=False,
    )

    # Speed in km/h
    speed_kph: Mapped[float] = mapped_column(
        Float,
        nullable=False,
    )

    # Heading in degrees (0-360)
    heading: Mapped[float] = mapped_column(
        Float,
        nullable=False,
    )

    # Acceleration data (m/s²)
    acceleration: Mapped[Optional[Dict[str, Any]]] = mapped_column(
        JSON,
        nullable=True,
    )

    # Engine RPM
    engine_rpm: Mapped[Optional[int]] = mapped_column(
        Integer,
        nullable=True,
    )

    # Fuel level percentage
    fuel_level: Mapped[Optional[float]] = mapped_column(
        Float,
        nullable=True,
    )

    # Brake applied
    brake_applied: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=False,
    )

    # Turn signal state
    turn_signal: Mapped[Optional[str]] = mapped_column(
        String(10),
        nullable=True,
    )

    # Data source
    source: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="simulated",
    )

    # Is simulated data
    is_simulated: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
    )

    # Timestamps
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=datetime.utcnow,
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=datetime.utcnow,
        onupdate=datetime.utcnow,
    )

    # Relationships
    vehicle = relationship(
        "Vehicle",
        back_populates="telemetry",
    )

    # Indexes for common queries
    __table_args__ = (
        Index("ix_telemetry_vehicle_timestamp", "vehicle_id", "timestamp"),
        Index("ix_telemetry_timestamp_source", "timestamp", "source"),
        Index("ix_telemetry_vehicle_speed", "vehicle_id", "speed_kph"),
    )

    def __repr__(self) -> str:
        return f"<VehicleTelemetry(id={self.id}, vehicle_id={self.vehicle_id}, speed={self.speed_kph}km/h)>"