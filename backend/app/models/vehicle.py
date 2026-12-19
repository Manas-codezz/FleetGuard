"""
ROADGUARD 360 - Vehicle Database Models

SQLAlchemy models for vehicle entities.
"""

import uuid
from datetime import datetime
from typing import Optional, Dict, Any

from sqlalchemy import String, DateTime, Enum as SQLEnum, JSON, ForeignKey, Index
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base
from app.models.ai_detection import AIDetection


class Vehicle(Base):
    """Vehicle entity."""

    __tablename__ = "vehicles"

    # Primary key
    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )

    # Human-readable vehicle ID
    vehicle_id: Mapped[str] = mapped_column(
        String(50),
        unique=True,
        nullable=False,
        index=True,
    )

    # Optional license plate
    license_plate: Mapped[Optional[str]] = mapped_column(
        String(20),
        nullable=True,
        index=True,
    )

    # Vehicle type
    vehicle_type: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="car",
    )

    # Owner reference
    owner_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("users.id"),
        nullable=True,
    )

    # Vehicle status
    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="active",
        index=True,
    )

    # Capabilities as JSON
    capabilities: Mapped[Dict[str, Any]] = mapped_column(
        JSON,
        nullable=False,
        default=dict,
    )

    # Last known location (GeoJSON Point)
    last_known_location: Mapped[Optional[Dict[str, Any]]] = mapped_column(
        JSON,
        nullable=True,
    )

    # Last seen timestamp
    last_seen_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    # Additional metadata
    extra_metadata: Mapped[Optional[Dict[str, Any]]] = mapped_column(
        "metadata",
        JSON,
        nullable=True,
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
    owner = relationship(
        "User",
        back_populates="vehicles",
        lazy="selectin",
    )
    telemetry = relationship(
        "VehicleTelemetry",
        back_populates="vehicle",
        lazy="dynamic",
    )
    speed_recommendations = relationship(
        "SpeedRecommendationModel",
        back_populates="vehicle",
        lazy="dynamic",
    )
    ai_detections = relationship(
        "AIDetection",
        back_populates="vehicle",
        lazy="dynamic",
        cascade="all, delete-orphan",
    )

    # Indexes
    __table_args__ = (
        Index("ix_vehicles_status_created", "status", "created_at"),
        Index("ix_vehicles_owner_status", "owner_id", "status"),
    )

    def __repr__(self) -> str:
        return f"<Vehicle(id={self.id}, vehicle_id='{self.vehicle_id}', status='{self.status}')>"
