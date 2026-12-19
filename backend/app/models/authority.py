"""
ROADGUARD 360 - Authority Action Model

SQLAlchemy model for authority actions matching migration schema.
"""

from datetime import datetime
from uuid import UUID, uuid4
from typing import Optional, Dict, Any

from sqlalchemy import String, DateTime, Text, ForeignKey, Index, UniqueConstraint, func
from sqlalchemy.dialects.postgresql import UUID as PG_UUID, JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class AuthorityAction(Base):
    """
    Authority Action model.

    Matches the authority_actions table from migration 001.
    """

    __tablename__ = "authority_actions"

    # Primary key
    id: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        primary_key=True,
        default=uuid4,
    )

    # Human-readable action ID
    action_id: Mapped[str] = mapped_column(
        String(50),
        unique=True,
        nullable=False,
        index=True,
    )

    # Action type
    type: Mapped[str] = mapped_column(
        String(50),
        nullable=False,
    )

    # Title and description
    title: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )
    description: Mapped[str] = mapped_column(
        Text(),
        nullable=False,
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

    # Related infrastructure report
    related_report_id: Mapped[Optional[UUID]] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("infrastructure_reports.id", ondelete="SET NULL"),
        nullable=True,
        index=True,
    )

    # Requester
    requested_by: Mapped[UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="CASCADE"),
        nullable=False,
        index=True,
    )

    # Status
    status: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="pending",
        server_default="pending",
        index=True,
    )

    # Priority
    priority: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="medium",
        server_default="medium",
    )

    # Approval
    approved_by: Mapped[Optional[UUID]] = mapped_column(
        PG_UUID(as_uuid=True),
        ForeignKey("users.id", ondelete="SET NULL"),
        nullable=True,
    )
    approved_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
        nullable=True,
    )

    # Completion
    completed_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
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
        UniqueConstraint("action_id", name="uq_authority_actions_action_id"),
        Index("ix_authority_actions_status", "status"),
        Index("ix_authority_actions_requested_by", "requested_by"),
    )

    def __repr__(self) -> str:
        return f"<AuthorityAction(id={self.id}, action_id={self.action_id}, type={self.type}, status={self.status})>"

    def to_dict(self) -> dict:
        """Convert to dictionary for API responses."""
        return {
            "id": str(self.id),
            "action_id": self.action_id,
            "type": self.type,
            "title": self.title,
            "description": self.description,
            "location": self.location,
            "road_segment_id": str(self.road_segment_id) if self.road_segment_id else None,
            "related_report_id": str(self.related_report_id) if self.related_report_id else None,
            "requested_by": str(self.requested_by),
            "status": self.status,
            "priority": self.priority,
            "approved_by": str(self.approved_by) if self.approved_by else None,
            "approved_at": self.approved_at.isoformat() if self.approved_at else None,
            "completed_at": self.completed_at.isoformat() if self.completed_at else None,
            "metadata": self.extra_metadata,
            "created_at": self.created_at.isoformat() if self.created_at else None,
            "updated_at": self.updated_at.isoformat() if self.updated_at else None,
        }
