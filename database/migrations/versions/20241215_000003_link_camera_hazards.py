"""Store camera detection locations and link resulting hazards.

Revision ID: 003
Revises: 002
"""
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "003"
down_revision = "002"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("ai_detections", sa.Column("location", postgresql.JSONB(), nullable=True))
    op.add_column("hazard_events", sa.Column("ai_detection_id", postgresql.UUID(as_uuid=True), nullable=True))
    op.create_foreign_key(
        "fk_hazard_events_ai_detection_id", "hazard_events", "ai_detections",
        ["ai_detection_id"], ["id"], ondelete="SET NULL",
    )
    op.create_index("ix_hazard_events_ai_detection_id", "hazard_events", ["ai_detection_id"])


def downgrade() -> None:
    op.drop_index("ix_hazard_events_ai_detection_id", table_name="hazard_events")
    op.drop_constraint("fk_hazard_events_ai_detection_id", "hazard_events", type_="foreignkey")
    op.drop_column("hazard_events", "ai_detection_id")
    op.drop_column("ai_detections", "location")
