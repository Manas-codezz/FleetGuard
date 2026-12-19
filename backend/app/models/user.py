"""
ROADGUARD 360 - User Database Models

SQLAlchemy models for user authentication and authorization.
"""

import uuid
from datetime import datetime
from typing import Optional

from sqlalchemy import String, DateTime, Enum as SQLEnum, Boolean, ForeignKey, Index, UniqueConstraint
from sqlalchemy.dialects.postgresql import UUID as PG_UUID
from sqlalchemy.orm import Mapped, mapped_column, relationship

from app.core.database import Base


class User(Base):
    """User entity for authentication and authorization."""

    __tablename__ = "users"

    # Primary key
    id: Mapped[uuid.UUID] = mapped_column(
        PG_UUID(as_uuid=True),
        primary_key=True,
        default=uuid.uuid4,
    )

    # Email (unique)
    email: Mapped[str] = mapped_column(
        String(255),
        unique=True,
        nullable=False,
        index=True,
    )

    # Hashed password
    password_hash: Mapped[str] = mapped_column(
        String(255),
        nullable=False,
    )

    # Full name
    full_name: Mapped[Optional[str]] = mapped_column(
        String(255),
        nullable=True,
    )
    organization: Mapped[str | None] = mapped_column(String(120))
    contact_phone: Mapped[str | None] = mapped_column(String(40))
    workspace_theme: Mapped[str | None] = mapped_column(String(5))
    workspace_language: Mapped[str | None] = mapped_column(String(2))

    # Role: driver, authority, admin
    role: Mapped[str] = mapped_column(
        String(20),
        nullable=False,
        default="driver",
        index=True,
    )

    # Account status
    is_active: Mapped[bool] = mapped_column(
        Boolean,
        nullable=False,
        default=True,
    )

    # Last login
    last_login_at: Mapped[Optional[datetime]] = mapped_column(
        DateTime(timezone=True),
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
    vehicles = relationship(
        "Vehicle",
        back_populates="owner",
        lazy="dynamic",
    )

    infrastructure_reports = relationship(
        "InfrastructureReport",
        foreign_keys="InfrastructureReport.reported_by",
        lazy="dynamic",
    )

    assigned_reports = relationship(
        "InfrastructureReport",
        foreign_keys="InfrastructureReport.assigned_to",
        lazy="dynamic",
    )

    authority_actions = relationship(
        "AuthorityAction",
        foreign_keys="AuthorityAction.requested_by",
        lazy="dynamic",
    )

    # Indexes
    __table_args__ = (
        Index("ix_users_role_active", "role", "is_active"),
    )

    def __repr__(self) -> str:
        return f"<User(id={self.id}, email='{self.email}', role='{self.role}')>"
