"""
ROADGUARD 360 - Road Segment Database Models

SQLAlchemy models for road segment entities (Build 2).
"""

import uuid
from datetime import datetime
from typing import Optional, Dict, Any

from sqlalchemy import String, DateTime, Float, Integer, Boolean, JSON, ForeignKey, Index
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class RoadSegment(Base):
    """Road segment entity with geometry and speed profile data."""

    __tablename__ = "road_segments"

    # Primary key
    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )

    # Human-readable name
    name: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )

    # Geometry (GeoJSON LineString)
    geometry: Mapped[Dict[str, Any]] = mapped_column(
        JSON,
        nullable=False,
    )

    # Length in meters
    length_meters: Mapped[float] = mapped_column(
        Float,
        nullable=False,
    )

    # Posted speed limit in km/h
    speed_limit_kph: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    # Road classification
    road_class: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
    )

    # Number of lanes
    lanes: Mapped[int] = mapped_column(
        Integer,
        nullable=False,
    )

    # Is two-way traffic
    is_two_way: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
    )

    # Curvature data (JSON with CurvePoint array, max/avg curvature)
    curvature: Mapped[Optional[Dict[str, Any]]] = mapped_column(
        JSON,
        nullable=True,
    )

    # Surface type
    surface_type: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="asphalt",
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
    speed_recommendations = relationship(
        "SpeedRecommendationModel",
        back_populates="road_segment",
        lazy="dynamic",
    )

    # Indexes
    __table_args__ = (
        Index("ix_road_segments_road_class", "road_class"),
        Index("ix_road_segments_speed_limit", "speed_limit_kph"),
    )

    def __repr__(self) -> str:
        return f"<RoadSegment(id={self.id}, name='{self.name}', class='{self.road_class}', limit={self.speed_limit_kph}km/h)>"


class SpeedRecommendationModel(Base):
    """Speed recommendation history for vehicles."""

    __tablename__ = "speed_recommendations"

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

    # Road segment reference (optional)
    road_segment_id: Mapped[Optional[uuid.UUID]] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("road_segments.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    # Location (GeoJSON Point)
    location: Mapped[Dict[str, Any]] = mapped_column(
        JSON,
        nullable=False,
    )

    # Current vehicle speed in km/h
    current_speed_kph: Mapped[float] = mapped_column(
        Float,
        nullable=False,
    )

    # Recommended speed in km/h
    recommended_speed_kph: Mapped[float] = mapped_column(
        Float,
        nullable=False,
    )

    # Posted speed limit in km/h
    posted_speed_limit_kph: Mapped[float] = mapped_column(
        Float,
        nullable=False,
    )

    # Risk level
    risk_level: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
    )

    # Speed factors as JSON
    factors: Mapped[Dict[str, Any]] = mapped_column(
        JSON,
        nullable=False,
    )

    # Valid until timestamp
    valid_until: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
    )

    # Data source
    source: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="simulated",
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
    vehicle = relationship("Vehicle", back_populates="speed_recommendations", lazy="selectin")
    road_segment = relationship("RoadSegment", back_populates="speed_recommendations", lazy="selectin")

    # Indexes
    __table_args__ = (
        Index("ix_speed_rec_vehicle_created", "vehicle_id", "created_at"),
        Index("ix_speed_rec_segment_created", "road_segment_id", "created_at"),
    )

    def __repr__(self) -> str:
        return f"<SpeedRecommendation(id={self.id}, vehicle={self.vehicle_id}, rec={self.recommended_speed_kph}km/h)>"
