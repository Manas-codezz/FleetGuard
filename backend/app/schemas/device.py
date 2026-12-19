"""
ROADGUARD 360 - Device Management Schemas (Build 5)

Pydantic schemas for device management API.
"""

from typing import Optional, List, Dict, Any, Annotated, Literal
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict, StringConstraints
from enum import Enum


class DeviceType(str, Enum):
    SIMULATED = "simulated"
    ESP32_VEHICLE_A = "esp32_vehicle_a"
    ESP32_VEHICLE_B = "esp32_vehicle_b"
    ESP32_CAM = "esp32_cam"
    GPS_MODULE = "gps_module"
    ROADSIDE_SENSOR = "roadside_sensor"
    GATEWAY = "gateway"


class DeviceStatus(str, Enum):
    ONLINE = "online"
    OFFLINE = "offline"
    ERROR = "error"
    MAINTENANCE = "maintenance"


class DeviceConfiguration(BaseModel):
    """Device configuration."""
    model_config = ConfigDict(extra="allow")

    transmit_interval_ms: int = 1000
    receive_enabled: bool = True
    encryption_enabled: bool = False
    gps_update_rate_hz: int = 1
    camera_enabled: bool = False
    camera_resolution: Optional[str] = None  # "640x480", "1280x720", "1920x1080"
    camera_fps: Optional[int] = None
    detection_enabled: bool = False
    detection_confidence_threshold: float = 0.5
    v2v_enabled: bool = False
    v2v_channel: int = 1


class DeviceBase(BaseModel):
    """Base device schema."""
    device_id: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)]
    device_type: DeviceType
    vehicle_id: Optional[UUID] = None
    status: DeviceStatus = DeviceStatus.OFFLINE
    firmware_version: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)] = "1.0.0"
    last_heartbeat_at: Optional[datetime] = None
    configuration: DeviceConfiguration = Field(default_factory=DeviceConfiguration)
    metadata: Optional[Dict[str, Any]] = None


class DeviceCreate(BaseModel):
    """Schema for creating a device."""
    model_config = ConfigDict(extra="forbid")

    device_id: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)]
    device_type: DeviceType
    vehicle_id: UUID | None = None
    firmware_version: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)] = "1.0.0"
    configuration: DeviceConfiguration = Field(default_factory=DeviceConfiguration)
    metadata: dict[str, Any] | None = None


class DeviceUpdate(BaseModel):
    """Schema for updating a device."""
    model_config = ConfigDict(extra="forbid")

    vehicle_id: Optional[UUID] = None
    status: Literal["offline", "error", "maintenance"] | None = None
    firmware_version: Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=50)] | None = None
    configuration: Optional[DeviceConfiguration] = None
    metadata: Optional[Dict[str, Any]] = None


class DeviceRead(DeviceBase):
    """Schema for device response."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    created_at: datetime
    updated_at: datetime


class Device(DeviceRead):
    """Full device with all details."""
    pass


class DeviceListResponse(BaseModel):
    """Paginated device list response."""
    data: List[DeviceRead]
    total: int
    page: int
    page_size: int
    total_pages: int
