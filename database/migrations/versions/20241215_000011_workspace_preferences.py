"""Persist each operator's workspace appearance and language."""

import sqlalchemy as sa
from alembic import op

revision = "011"
down_revision = "010"
branch_labels = None
depends_on = None


def upgrade():
    op.add_column("users", sa.Column("workspace_theme", sa.String(5), nullable=True))
    op.add_column("users", sa.Column("workspace_language", sa.String(2), nullable=True))
    op.create_check_constraint("ck_users_workspace_theme", "users", "workspace_theme IN ('dark', 'light')")
    op.create_check_constraint("ck_users_workspace_language", "users", "workspace_language IN ('en', 'hi')")


def downgrade():
    op.drop_constraint("ck_users_workspace_language", "users", type_="check")
    op.drop_constraint("ck_users_workspace_theme", "users", type_="check")
    op.drop_column("users", "workspace_language")
    op.drop_column("users", "workspace_theme")
