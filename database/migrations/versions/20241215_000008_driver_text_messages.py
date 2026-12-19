"""Store driver text messages and recipient receipts."""

import sqlalchemy as sa
from alembic import op

revision = "008"
down_revision = "007"
branch_labels = None
depends_on = None


def upgrade():
    op.create_table(
        "driver_text_messages",
        sa.Column("id", sa.Uuid(), primary_key=True),
        sa.Column("client_message_id", sa.Uuid(), nullable=False),
        sa.Column("sender_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("recipient_id", sa.Uuid(), sa.ForeignKey("users.id", ondelete="CASCADE"), nullable=False),
        sa.Column("body", sa.String(2000), nullable=False),
        sa.Column("created_at", sa.DateTime(timezone=True), nullable=False),
        sa.Column("delivered_at", sa.DateTime(timezone=True)),
        sa.Column("read_at", sa.DateTime(timezone=True)),
        sa.UniqueConstraint("sender_id", "client_message_id", name="uq_driver_text_sender_request"),
        sa.CheckConstraint("sender_id <> recipient_id", name="ck_driver_text_distinct_participants"),
    )
    op.create_index("ix_driver_text_sender_recipient_time", "driver_text_messages",
                    ["sender_id", "recipient_id", "created_at", "id"])
    op.create_index("ix_driver_text_recipient_time", "driver_text_messages",
                    ["recipient_id", "created_at", "id"])
    op.create_index("ix_driver_text_unread", "driver_text_messages", ["recipient_id", "sender_id"],
                    postgresql_where=sa.text("read_at IS NULL"))


def downgrade():
    op.drop_table("driver_text_messages")
