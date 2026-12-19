"""Scope device registration and pairing to the registering account.

Revision ID: 006
Revises: 005
"""

from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

revision = "006"
down_revision = "005"
branch_labels = None
depends_on = None


def upgrade() -> None:
    op.add_column("devices", sa.Column("owner_id", postgresql.UUID(as_uuid=True)))
    op.execute("""
        UPDATE devices SET owner_id = vehicles.owner_id
        FROM vehicles WHERE devices.vehicle_id = vehicles.id
    """)
    op.create_foreign_key(
        "fk_devices_owner", "devices", "users", ["owner_id"], ["id"], ondelete="SET NULL",
    )
    op.create_index("ix_devices_owner_id", "devices", ["owner_id"])


def downgrade() -> None:
    op.drop_index("ix_devices_owner_id", table_name="devices")
    op.drop_constraint("fk_devices_owner", "devices", type_="foreignkey")
    op.drop_column("devices", "owner_id")
