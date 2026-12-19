"""Link V2V deliveries to hazards and record alert expiration.

Revision ID: 005
Revises: 004
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "005"
down_revision = "004"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("v2v_messages", sa.Column("hazard_event_id", postgresql.UUID(as_uuid=True)))
    op.add_column("v2v_messages", sa.Column("expires_at", sa.DateTime(timezone=True)))
    op.create_foreign_key(
        "fk_v2v_messages_hazard", "v2v_messages", "hazard_events",
        ["hazard_event_id"], ["id"], ondelete="SET NULL",
    )
    op.create_index("ix_v2v_messages_hazard", "v2v_messages", ["hazard_event_id"])


def downgrade() -> None:
    op.drop_index("ix_v2v_messages_hazard", table_name="v2v_messages")
    op.drop_constraint("fk_v2v_messages_hazard", "v2v_messages", type_="foreignkey")
    op.drop_column("v2v_messages", "expires_at")
    op.drop_column("v2v_messages", "hazard_event_id")
