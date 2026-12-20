"""Expired records are pruned on sign-out. Only token digests are stored."""

from datetime import datetime

from sqlalchemy import DateTime
from sqlalchemy.orm import Mapped, mapped_column

from app.core.database import Base


class RevokedAccessToken(Base):
    __tablename__ = "revoked_access_tokens"

    fingerprint: Mapped[bytes] = mapped_column(primary_key=True)
    expires_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), index=True)
