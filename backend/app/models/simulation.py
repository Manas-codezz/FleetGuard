"""Saved position, configuration, and running state of a driver simulator."""

from datetime import datetime
from uuid import UUID

from sqlalchemy import DateTime, ForeignKey
from sqlalchemy.dialects.postgresql import JSONB
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class SimulationState(Base):
    __tablename__ = "simulation_states"

    user_id: Mapped[UUID] = mapped_column(ForeignKey("users.id", ondelete="CASCADE"), primary_key=True)
    configuration: Mapped[dict] = mapped_column(JSONB)
    vehicles: Mapped[list[dict]] = mapped_column(JSONB)
    last_update: Mapped[datetime | None] = mapped_column(DateTime(timezone=True))
