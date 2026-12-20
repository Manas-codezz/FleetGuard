"""Persist each driver's active simulation across backend instances."""

import sqlalchemy as sa
from alembic import op
from sqlalchemy.dialects.postgresql import JSONB

revision = "012"
down_revision = "011"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "simulation_states",
        sa.Column("user_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), primary_key=True),
        sa.Column("configuration", JSONB(), nullable=False),
        sa.Column("vehicles", JSONB(), nullable=False),
        sa.Column("last_update", sa.DateTime(timezone=True), nullable=True),
    )


def downgrade():
    op.drop_table("simulation_states")
