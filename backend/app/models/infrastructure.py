"""
ROADGUARD 360 - Infrastructure Report Model

SQLAlchemy model for infrastructure reports matching migration schema.
"""

from datetime import datetime
from uuid import UUID, uuid4
from typing import Optional, Dict, Any, List

from sqlalchemy import String, DateTime, Text, ForeignKey, Index, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import UUID as PG_UUID, JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class InfrastructureReport(Base):
    """
    Infrastructure Report model.

    Matches the infrastructure_reports table from migration 001.
    """

    __tablename__ = "infrastructure_reports"

    # Primary key
    id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        primary_key=True,
        default=uuid4,
    )

    # Human-readable report ID
    report_id: Mapped[str] = mapped_column(
        String(50),
        unique=True,
        nullable=False,
        index=True,
    )

    # Issue type and severity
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
    location: Mapped[Dict[str, Any]] = mapped_column(
        JSONB(),
        nullable=False,
    )

    # Optional road segment reference
    road_segment_id: Mapped[Optional[UUID]] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("road_segments.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    # Reporter
    reported_by: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    # Description
    description: Mapped[str] = mapped_column(
        Text(),
        nullable=False,
    )

    # Images as JSON array of URLs
    images: Mapped[List[str]] = mapped_column(
        JSONB(),
        nullable=False,
        default=list,
        server_default="[]",
    )

    # Status
    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="reported",
        server_default="reported",
        index=True,
    )

    # Assignment
    assigned_to: Mapped[Optional[UUID]] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    # Verification
    verified_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    verified_by: Mapped[Optional[UUID]] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )

    # Resolution
    resolved_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )
    resolution_notes: Mapped[Optional[str]] = mapped_column(
        Text(),
        nullable=True,
    )

    # Metadata
    extra_metadata: Mapped[Optional[Dict[str, Any]]] = mapped_column(
        "metadata",
        JSONB(),
        nullable=True,
    )

    # Timestamps
    created_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now().replace(tzinfo=None),
        server_default=func.now(),
    )
    updated_at: Mapped[datetime] = mapped_column(
        DateTime(timezone=True),
        nullable=False,
        default=lambda: datetime.now().replace(tzinfo=None),
        server_default=func.now(),
        onupdate=lambda: datetime.now().replace(tzinfo=None),
    )

    # Table constraints
    __table_args__ = (
        UniqueConstraint("report_id", name="uq_infrastructure_reports_report_id"),
        Index("ix_infrastructure_reports_type", "type"),
        Index("ix_infrastructure_reports_status", "status"),
        Index("ix_infrastructure_reports_reported_by", "reported_by"),
        Index("ix_infrastructure_reports_assigned_to", "assigned_to"),
    )

    def __repr__(self) -> str:
        return f"<InfrastructureReport(id={self.id}, report_id={self.report_id}, type={self.type}, status={self.status})>"

    def to_dict(self) -> dict:
        """Convert to dictionary for API responses."""
        return {
            "id": str(self.id),
            "report_id": self.report_id,
            "type": self.type,
            "severity": self.severity,
            "location": self.location,
            "road_segment_id": str(self.road_segment_id) if self.road_segment_id else None,
            "reported_by": str(self.reported_by),
            "description": self.description,
            "images": self.images,
            "status": self.status,
            "assigned_to": str(self.assigned_to) if self.assigned_to else None,
            "verified_at": self.verified_at.isoformat() if self.verified_at else None,
            "verified_by": str(self.verified_by) if self.verified_by else None,
            "resolved_at": self.resolved_at.isoformat() if self.resolved_at else None,
            "resolution_notes": self.resolution_notes,
            "metadata": self.extra_metadata,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
