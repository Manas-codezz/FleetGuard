"""Initial schema

Revision ID: 001
Revises:
Create Date: 2024-12-14 00:00:00

"""
from typing import Sequence, Union
from alembic import op
import sqlalchemy as sa
from sqlalchemy.dialects import postgresql

# revision identifiers, used by Alembic.
revision: str = '001'
down_revision: Union[str, None] = None
branch_labels: Union[str, Sequence[str], None] = None
depends_on: Union[str, Sequence[str], None] = None


def upgrade() -> None:
    # Create users table
    op.create_table(
        'users',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('email', sa.String(255), nullable=False),
        sa.Column('password_hash', sa.String(255), nullable=False),
        sa.Column('full_name', sa.String(255), nullable=True),
        sa.Column('role', sa.String(20), nullable=False, server_default='driver'),
        sa.Column('is_active', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('last_login_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('email'),
    )
    op.create_index('ix_users_email', 'users', ['email'], unique=True)
    op.create_index('ix_users_role_active', 'users', ['role', 'is_active'])

    # Create vehicles table
    op.create_table(
        'vehicles',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('vehicle_id', sa.String(50), nullable=False),
        sa.Column('license_plate', sa.String(20), nullable=True),
        sa.Column('vehicle_type', sa.String(20), nullable=False, server_default='car'),
        sa.Column('owner_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('status', sa.String(20), nullable=False, server_default='active'),
        sa.Column('capabilities', postgresql.JSONB(), nullable=False, server_default='{}'),
        sa.Column('last_known_location', postgresql.JSONB(), nullable=True),
        sa.Column('last_seen_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('metadata', postgresql.JSONB(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('vehicle_id'),
        sa.ForeignKeyConstraint(['owner_id'], ['users.id'], ondelete='SET NULL'),
    )
    op.create_index('ix_vehicles_vehicle_id', 'vehicles', ['vehicle_id'], unique=True)
    op.create_index('ix_vehicles_license_plate', 'vehicles', ['license_plate'])
    op.create_index('ix_vehicles_status', 'vehicles', ['status'])
    op.create_index('ix_vehicles_owner_id', 'vehicles', ['owner_id'])
    op.create_index('ix_vehicles_status_created', 'vehicles', ['status', 'created_at'])
    op.create_index('ix_vehicles_owner_status', 'vehicles', ['owner_id', 'status'])

    # Create vehicle_telemetry table
    op.create_table(
        'vehicle_telemetry',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('vehicle_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('timestamp', sa.DateTime(timezone=True), nullable=False),
        sa.Column('location', postgresql.JSONB(), nullable=False),
        sa.Column('speed_kph', sa.Float(), nullable=False),
        sa.Column('heading', sa.Float(), nullable=False),
        sa.Column('acceleration', postgresql.JSONB(), nullable=True),
        sa.Column('engine_rpm', sa.Integer(), nullable=True),
        sa.Column('fuel_level', sa.Float(), nullable=True),
        sa.Column('brake_applied', sa.Boolean(), nullable=False, server_default='false'),
        sa.Column('turn_signal', sa.String(10), nullable=True),
        sa.Column('source', sa.String(20), nullable=False, server_default='simulated'),
        sa.Column('is_simulated', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.PrimaryKeyConstraint('id'),
        sa.ForeignKeyConstraint(['vehicle_id'], ['vehicles.id'], ondelete='CASCADE'),
    )
    op.create_index('ix_telemetry_vehicle_id', 'vehicle_telemetry', ['vehicle_id'])
    op.create_index('ix_telemetry_timestamp', 'vehicle_telemetry', ['timestamp'])
    op.create_index('ix_telemetry_vehicle_timestamp', 'vehicle_telemetry', ['vehicle_id', 'timestamp'])
    op.create_index('ix_telemetry_timestamp_source', 'vehicle_telemetry', ['timestamp', 'source'])
    op.create_index('ix_telemetry_vehicle_speed', 'vehicle_telemetry', ['vehicle_id', 'speed_kph'])

    # Create infrastructure_reports table
    op.create_table(
        'infrastructure_reports',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('report_id', sa.String(50), nullable=False),
        sa.Column('type', sa.String(50), nullable=False),
        sa.Column('severity', sa.String(20), nullable=False),
        sa.Column('location', postgresql.JSONB(), nullable=False),
        sa.Column('road_segment_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('reported_by', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('description', sa.Text(), nullable=False),
        sa.Column('images', postgresql.JSONB(), nullable=False, server_default='[]'),
        sa.Column('status', sa.String(20), nullable=False, server_default='reported'),
        sa.Column('assigned_to', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('verified_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('verified_by', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('resolved_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('resolution_notes', sa.Text(), nullable=True),
        sa.Column('metadata', postgresql.JSONB(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('report_id'),
        sa.ForeignKeyConstraint(['reported_by'], ['users.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['assigned_to'], ['users.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['verified_by'], ['users.id'], ondelete='SET NULL'),
    )
    op.create_index('ix_infrastructure_reports_report_id', 'infrastructure_reports', ['report_id'], unique=True)
    op.create_index('ix_infrastructure_reports_type', 'infrastructure_reports', ['type'])
    op.create_index('ix_infrastructure_reports_status', 'infrastructure_reports', ['status'])
    op.create_index('ix_infrastructure_reports_reported_by', 'infrastructure_reports', ['reported_by'])
    op.create_index('ix_infrastructure_reports_assigned_to', 'infrastructure_reports', ['assigned_to'])

    # Create authority_actions table
    op.create_table(
        'authority_actions',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('action_id', sa.String(50), nullable=False),
        sa.Column('type', sa.String(50), nullable=False),
        sa.Column('title', sa.String(255), nullable=False),
        sa.Column('description', sa.Text(), nullable=False),
        sa.Column('location', postgresql.JSONB(), nullable=False),
        sa.Column('road_segment_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('related_report_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('requested_by', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('status', sa.String(20), nullable=False, server_default='pending'),
        sa.Column('priority', sa.String(20), nullable=False, server_default='medium'),
        sa.Column('approved_by', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('approved_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('completed_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('metadata', postgresql.JSONB(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('action_id'),
        sa.ForeignKeyConstraint(['requested_by'], ['users.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['approved_by'], ['users.id'], ondelete='SET NULL'),
        sa.ForeignKeyConstraint(['related_report_id'], ['infrastructure_reports.id'], ondelete='SET NULL'),
    )
    op.create_index('ix_authority_actions_action_id', 'authority_actions', ['action_id'], unique=True)
    op.create_index('ix_authority_actions_status', 'authority_actions', ['status'])
    op.create_index('ix_authority_actions_requested_by', 'authority_actions', ['requested_by'])

    # Create road_segments table
    op.create_table(
        'road_segments',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('name', sa.String(255), nullable=False),
        sa.Column('geometry', postgresql.JSONB(), nullable=False),
        sa.Column('length_meters', sa.Float(), nullable=False),
        sa.Column('speed_limit_kph', sa.Integer(), nullable=False),
        sa.Column('road_class', sa.String(20), nullable=False),
        sa.Column('lanes', sa.Integer(), nullable=False),
        sa.Column('is_two_way', sa.Boolean(), nullable=False, server_default='true'),
        sa.Column('curvature', postgresql.JSONB(), nullable=True),
        sa.Column('surface_type', sa.String(20), nullable=False, server_default='asphalt'),
        sa.Column('metadata', postgresql.JSONB(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.PrimaryKeyConstraint('id'),
    )
    op.create_index('ix_road_segments_road_class', 'road_segments', ['road_class'])

    # Create hazard_events table
    op.create_table(
        'hazard_events',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('hazard_id', sa.String(50), nullable=False),
        sa.Column('type', sa.String(50), nullable=False),
        sa.Column('severity', sa.String(20), nullable=False),
        sa.Column('location', postgresql.JSONB(), nullable=False),
        sa.Column('road_segment_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('detected_by', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('detection_method', sa.String(20), nullable=False),
        sa.Column('description', sa.Text(), nullable=False),
        sa.Column('confidence', sa.Float(), nullable=False),
        sa.Column('metadata', postgresql.JSONB(), nullable=False, server_default='{}'),
        sa.Column('status', sa.String(20), nullable=False, server_default='active'),
        sa.Column('expires_at', sa.DateTime(timezone=True), nullable=False),
        sa.Column('related_vehicles', postgresql.JSONB(), nullable=False, server_default='[]'),
        sa.Column('related_reports', postgresql.JSONB(), nullable=False, server_default='[]'),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('hazard_id'),
        sa.ForeignKeyConstraint(['road_segment_id'], ['road_segments.id'], ondelete='SET NULL'),
    )
    op.create_index('ix_hazard_events_hazard_id', 'hazard_events', ['hazard_id'], unique=True)
    op.create_index('ix_hazard_events_type', 'hazard_events', ['type'])
    op.create_index('ix_hazard_events_severity', 'hazard_events', ['severity'])
    op.create_index('ix_hazard_events_status', 'hazard_events', ['status'])
    op.create_index('ix_hazard_events_detected_by', 'hazard_events', ['detected_by'])
    op.create_index('ix_hazard_events_expires_at', 'hazard_events', ['expires_at'])

    # Create ai_detections table
    op.create_table(
        'ai_detections',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('detection_id', sa.String(50), nullable=False),
        sa.Column('vehicle_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('camera_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('timestamp', sa.DateTime(timezone=True), nullable=False),
        sa.Column('image_url', sa.String(500), nullable=True),
        sa.Column('detections', postgresql.JSONB(), nullable=False, server_default='[]'),
        sa.Column('processing_time_ms', sa.Float(), nullable=False),
        sa.Column('model_version', sa.String(50), nullable=False),
        sa.Column('source', sa.String(20), nullable=False, server_default='ai_detection'),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('detection_id'),
        sa.ForeignKeyConstraint(['vehicle_id'], ['vehicles.id'], ondelete='CASCADE'),
    )
    op.create_index('ix_ai_detections_detection_id', 'ai_detections', ['detection_id'], unique=True)
    op.create_index('ix_ai_detections_vehicle_id', 'ai_detections', ['vehicle_id'])
    op.create_index('ix_ai_detections_timestamp', 'ai_detections', ['timestamp'])

    # Create v2v_messages table
    op.create_table(
        'v2v_messages',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('message_id', sa.String(50), nullable=False),
        sa.Column('message_type', sa.String(50), nullable=False),
        sa.Column('sender_vehicle_id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('recipient_vehicle_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('location', postgresql.JSONB(), nullable=False),
        sa.Column('payload', postgresql.JSONB(), nullable=False),
        sa.Column('priority', sa.String(20), nullable=False, server_default='normal'),
        sa.Column('ttl', sa.Integer(), nullable=False, server_default='3'),
        sa.Column('hop_count', sa.Integer(), nullable=False, server_default='0'),
        sa.Column('is_encrypted', sa.Boolean(), nullable=False, server_default='false'),
        sa.Column('source', sa.String(20), nullable=False, server_default='simulated'),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('message_id'),
        sa.ForeignKeyConstraint(['sender_vehicle_id'], ['vehicles.id'], ondelete='CASCADE'),
        sa.ForeignKeyConstraint(['recipient_vehicle_id'], ['vehicles.id'], ondelete='CASCADE'),
    )
    op.create_index('ix_v2v_messages_message_id', 'v2v_messages', ['message_id'], unique=True)
    op.create_index('ix_v2v_messages_sender', 'v2v_messages', ['sender_vehicle_id'])
    op.create_index('ix_v2v_messages_recipient', 'v2v_messages', ['recipient_vehicle_id'])
    op.create_index('ix_v2v_messages_type', 'v2v_messages', ['message_type'])
    op.create_index('ix_v2v_messages_priority', 'v2v_messages', ['priority'])

    # Create devices table
    op.create_table(
        'devices',
        sa.Column('id', postgresql.UUID(as_uuid=True), nullable=False),
        sa.Column('device_id', sa.String(50), nullable=False),
        sa.Column('device_type', sa.String(50), nullable=False),
        sa.Column('vehicle_id', postgresql.UUID(as_uuid=True), nullable=True),
        sa.Column('status', sa.String(20), nullable=False, server_default='offline'),
        sa.Column('firmware_version', sa.String(50), nullable=False, server_default='1.0.0'),
        sa.Column('last_heartbeat_at', sa.DateTime(timezone=True), nullable=True),
        sa.Column('configuration', postgresql.JSONB(), nullable=False, server_default='{}'),
        sa.Column('metadata', postgresql.JSONB(), nullable=True),
        sa.Column('created_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.Column('updated_at', sa.DateTime(timezone=True), nullable=False, server_default=sa.func.now()),
        sa.PrimaryKeyConstraint('id'),
        sa.UniqueConstraint('device_id'),
        sa.ForeignKeyConstraint(['vehicle_id'], ['vehicles.id'], ondelete='SET NULL'),
    )
    op.create_index('ix_devices_device_id', 'devices', ['device_id'], unique=True)
    op.create_index('ix_devices_type', 'devices', ['device_type'])
    op.create_index('ix_devices_status', 'devices', ['status'])
    op.create_index('ix_devices_vehicle_id', 'devices', ['vehicle_id'])


def downgrade() -> None:
    op.drop_table('devices')
    op.drop_table('v2v_messages')
    op.drop_table('ai_detections')
    op.drop_table('hazard_events')
    op.drop_table('road_segments')
    op.drop_table('authority_actions')
    op.drop_table('infrastructure_reports')
    op.drop_table('vehicle_telemetry')
    op.drop_table('vehicles')
    op.drop_table('users')