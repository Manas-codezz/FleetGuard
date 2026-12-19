"""Keep the latest uploaded frame for each paired camera."""

import sqlalchemy as sa
from alembic import op

revision = "009"
down_revision = "008"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "gateway_camera_frames",
        sa.Column("device_id", sa.Uuid(), sa.ForeignKey("devices.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("vehicle_id", sa.Uuid(), sa.ForeignKey("vehicles.id", ondelete="CASCADE"), nullable=False),
        sa.Column("capture_id", sa.Uuid(), nullable=False),
        sa.Column("captured_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("received_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("jpeg", sa.LargeBinary(), nullable=False),
        sa.Column("analysis_status", sa.String(20), nullable=False),
        sa.Column("last_analysis_at", sa.DateTime(timezone=True)),
        sa.Column("last_detection_id", sa.Uuid(), sa.ForeignKey("ai_detections.id", ondelete="SET NULL")),
    )


def downgrade():
    op.drop_table("gateway_camera_frames")
