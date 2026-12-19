"""Persist risk assessments and their driver alerts.

Revision ID: 004
Revises: 003
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "004"
down_revision = "003"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.create_table(
        "risk_assessments",
        sa.Column("id", postgresql.UUID(as_uuid=True), primary_key=True),
        sa.Column("vehicle_id", postgresql.UUID(as_uuid=True),
                  sa.ForeignKey("vehicles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("assessment", postgresql.JSONB(), nullable=False),
        sa.Column("has_alert", sa.Boolean(), nullable=False),
    )
    ordering = ["vehicle_id", sa.text("created_at DESC"), sa.text("id DESC")]
    op.create_index("ix_risk_assessments_vehicle_created", "risk_assessments", ordering)
    op.create_index(
        "ix_risk_alerts_vehicle_created", "risk_assessments", ordering,
        postgresql_where=sa.text("has_alert IS TRUE"),
    )


def downgrade() -> None:
    op.drop_table("risk_assessments")
