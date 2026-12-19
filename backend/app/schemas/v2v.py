"""
ROADGUARD 360 - V2V Communication Schemas (Build 5)

Pydantic schemas for V2V communication API.
"""

from typing import Optional, List, Dict, Any
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict
from enum import Enum

from app.schemas.hazard import HazardPoint


class V2VMessageType(str, Enum):
    HEARTBEAT = "heartbeat"
    HAZARD_ALERT = "hazard_alert"
    EMERGENCY_BRAKE = "emergency_brake"
    SPEED_WARNING = "speed_warning"
    LANE_CHANGE = "lane_change"
    INTERSECTION_WARNING = "intersection_warning"
    WEATHER_ALERT = "weather_alert"


class V2VPriority(str, Enum):
    LOW = "low"
    NORMAL = "normal"
    HIGH = "high"
    CRITICAL = "critical"


class DataSource(str, Enum):
    SIMULATED = "simulated"
    HARDWARE = "hardware"
    USER_REPORT = "user_report"
    AUTHORITY = "authority"
    AI_DETECTION = "ai_detection"
    V2V = "v2v"


class VehicleStatus(str, Enum):
    ACTIVE = "active"
    INACTIVE = "inactive"
    EMERGENCY = "emergency"
    MAINTENANCE = "maintenance"


class V2VPayload(BaseModel):
    """V2V message payload - varies by message type."""
    model_config = ConfigDict(extra="allow")

    # Heartbeat
    speed_kph: Optional[float] = None
    heading: Optional[float] = None
    vehicle_status: Optional[VehicleStatus] = None

    # Hazard Alert
    hazard_type: Optional[str] = None
    hazard_severity: Optional[str] = None
    hazard_location: Optional[Dict[str, Any]] = None
    hazard_description: Optional[str] = None
    hazard_id: str | None = None
    sender_label: str | None = None
    recipient_label: str | None = None
    distance_m: int | None = None

    # Emergency Brake
    deceleration_rate: Optional[float] = None

    # Speed Warning
    recommended_speed_kph: Optional[float] = None
    reason: Optional[str] = None

    # Lane Change
    target_lane: Optional[int] = None
    lane_change_direction: Optional[str] = None

    # Intersection Warning
    intersection_id: Optional[str] = None
    time_to_intersection_seconds: Optional[float] = None

    # Weather Alert
    weather_condition: Optional[str] = None
    visibility_meters: Optional[float] = None


class V2VMessageBase(BaseModel):
    """Base V2V message schema."""
    message_id: str = Field(..., description="Human-readable message ID")
    message_type: V2VMessageType
    sender_vehicle_id: UUID
    recipient_vehicle_id: Optional[UUID] = None  # None = broadcast
    location: Dict[str, Any] = Field(..., description="GeoJSON Point")
    payload: V2VPayload
    priority: V2VPriority = V2VPriority.NORMAL
    ttl: int = Field(default=3, ge=1, le=10, description="Time to live in hops")
    hop_count: int = Field(default=0, ge=0)
    is_encrypted: bool = False
    source: DataSource = DataSource.SIMULATED


class V2VMessageCreate(V2VMessageBase):
    """Schema for creating a V2V message."""
    pass


class V2VMessageRead(V2VMessageBase):
    """Schema for V2V message response."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    created_at: datetime
    expires_at: datetime | None = None
    hazard_event_id: UUID | None = None
    is_active: bool = False


class V2VMessage(V2VMessageRead):
    """Full V2V message with all details."""
    pass


class V2VMessageListResponse(BaseModel):
    """Paginated V2V message list response."""
    data: List[V2VMessageRead]
    total: int
    page: int
    page_size: int
    total_pages: int


class HazardBroadcast(BaseModel):
    sender_vehicle_id: UUID
    hazard_id: UUID


class DirectHazardMessage(HazardBroadcast):
    recipient_vehicle_id: UUID


class HazardBroadcastResult(BaseModel):
    sent: int
    already_delivered: int


class V2VPeer(BaseModel):
    vehicle_id: UUID
    label: str
    distance_m: int


class ShareableHazard(BaseModel):
    id: UUID
    hazard_id: str
    description: str
    severity: str
    distance_m: int


class SimulationV2VContext(BaseModel):
    location: HazardPoint
    range_m: int
    peers: list[V2VPeer]
    hazards: list[ShareableHazard]
