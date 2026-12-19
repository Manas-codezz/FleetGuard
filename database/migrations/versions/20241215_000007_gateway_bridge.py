"""Store gateway credentials, event receipts, and radio delivery acknowledgments."""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "007"
down_revision = "006"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "gateway_credentials",
        sa.Column("id", sa.Uuid(), sa.ForeignKey("devices.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("token_hash", sa.String(64), nullable=False, unique=True),
        sa.Column("nodes", postgresql.JSONB(), nullable=False),
    )
    op.create_table(
        "gateway_events",
        sa.Column("device_id", sa.Uuid(), sa.ForeignKey("devices.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("event_id", sa.Uuid(), primary_key=True),
        sa.Column("gateway_id", sa.Uuid(), sa.ForeignKey("devices.id", ondelete="CASCADE"), nullable=False),
        sa.Column("fingerprint", sa.String(64), nullable=False),
        sa.Column("telemetry_id", sa.Uuid(), sa.ForeignKey("vehicle_telemetry.id", ondelete="SET NULL")),
        sa.Column("recorded_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("result", postgresql.JSONB(), nullable=False),
    )
    op.create_index("ix_gateway_event_latest", "gateway_events", ["gateway_id", "device_id", "recorded_at"])
    op.create_table(
        "gateway_deliveries",
        sa.Column("message_id", sa.Uuid(), sa.ForeignKey("v2v_messages.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("gateway_id", sa.Uuid(), sa.ForeignKey("devices.id", ondelete="CASCADE"), nullable=False),
        sa.Column("device_id", sa.Uuid(), sa.ForeignKey("devices.id", ondelete="CASCADE"), nullable=False),
        sa.Column("acknowledged_at", sa.DateTime(timezone=True)),
    )
    op.create_index(
        "ix_gateway_pending_deliveries", "gateway_deliveries", ["gateway_id"],
        postgresql_where=sa.text("acknowledged_at IS NULL"),
    )


def downgrade():
    op.drop_table("gateway_deliveries")
    op.drop_table("gateway_events")
    op.drop_table("gateway_credentials")
