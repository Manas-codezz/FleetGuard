"""Persisted assessment snapshots, including any alert raised by that change."""

from datetime import datetime
from uuid import UUID, uuid4

from sqlalchemy import Boolean, DateTime, ForeignKey, Index
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class RiskAssessmentRecord(Base):
    __tablename__ = "risk_assessments"

    id: Mapped[UUID] = mapped_column(primary_key=True, default=uuid4)
    vehicle_id: Mapped[UUID] = mapped_column(ForeignKey("vehicles.id", ondelete="CASCADE"))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    assessment: Mapped[dict] = mapped_column(JSONB)
    has_alert: Mapped[bool] = mapped_column(Boolean)

    __table_args__ = (
        Index("ix_risk_assessments_vehicle_created", "vehicle_id", created_at.desc(), id.desc()),
        Index(
            "ix_risk_alerts_vehicle_created", "vehicle_id", created_at.desc(), id.desc(),
            postgresql_where=has_alert.is_(True),
        ),
    )
