"""Add speed_recommendations table

Revision ID: 002
Revises: 001
Create Date: 2024-12-14 00:00:00

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = '002'
down_revision: Union[str, None] = '001'
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Create speed_recommendations table
    op.create_table(
        'speed_recommendations',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('vehicle_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('road_segment_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('location', postgresql.JSONB(), nullable=False),
        sa.Column('current_speed_kph', sa.Float(), nullable=False),
        sa.Column('recommended_speed_kph', sa.Float(), nullable=False),
        sa.Column('posted_speed_limit_kph', sa.Float(), nullable=False),
        sa.Column('risk_level', sa.String(20), nullable=False),
        sa.Column('factors', postgresql.JSONB(), nullable=False),
        sa.Column('valid_until', sa.DateTime(timezone=True), nullable=False),
        sa.Column('source', sa.String(20), nullable=False, server_default='simulated'),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.PrimaryKeyConstraint('id'),
        sa.ForeignKeyConstraint(['vehicle_id'], ['vehicles.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['road_segment_id'], ['road_segments.id'], ondelete='SET NULL'),
    )
    op.create_index('ix_speed_rec_vehicle_created', 'speed_recommendations', ['vehicle_id', 'created_at'])
    op.create_index('ix_speed_rec_segment_created', 'speed_recommendations', ['road_segment_id', 'created_at'])
    op.create_index('ix_speed_rec_vehicle_speed', 'speed_recommendations', ['vehicle_id', 'current_speed_kph'])


def downgrade() -> None:
    op.drop_index('ix_speed_rec_vehicle_speed', table_name='speed_recommendations')
    op.drop_index('ix_speed_rec_segment_created', table_name='speed_recommendations')
    op.drop_index('ix_speed_rec_vehicle_created', table_name='speed_recommendations')
    op.drop_table('speed_recommendations')