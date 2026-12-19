"""Store optional operator contact and organization details."""

import sqlalchemy as sa
from alembic import op

revision = "010"
down_revision = "009"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("users", sa.Column("organization", sa.String(120), nullable=True))
    op.add_column("users", sa.Column("contact_phone", sa.String(40), nullable=True))


def downgrade():
    op.drop_column("users", "contact_phone")
    op.drop_column("users", "organization")
