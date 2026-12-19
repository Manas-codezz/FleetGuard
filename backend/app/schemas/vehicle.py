"""
ROADGUARD 360 - Vehicle Schemas

Pydantic schemas for vehicle API requests and responses.
"""

from typing import Optional, Dict, Any
from uuid import UUID
from datetime import datetime
from pydantic import AliasChoices, BaseModel, Field, ConfigDict
from enum import Enum


class VehicleType(str, Enum):
    CAR = "car"
    TRUCK = "truck"
    MOTORCYCLE = "motorcycle"
    BUS = "bus"
    EMERGENCY = "emergency"
    OTHER = "other"


class VehicleStatus(str, Enum):
    ACTIVE = "active"
    INACTIVE = "inactive"
    EMERGENCY = "emergency"
    MAINTENANCE = "maintenance"


class VehicleCapabilities(BaseModel):
    """Vehicle capability flags."""
    model_config = ConfigDict(extra="allow")

    has_v2v: bool = False
    has_gps: bool = True
    has_camera: bool = False
    has_imu: bool = False
    max_speed_kph: float = 120.0


class VehicleBase(BaseModel):
    """Base vehicle schema."""
    vehicle_id: str = Field(..., min_length=1, max_length=50, description="Human-readable vehicle ID")
    license_plate: Optional[str] = Field(None, max_length=20)
    vehicle_type: VehicleType = VehicleType.CAR
    owner_id: Optional[UUID] = None
    capabilities: VehicleCapabilities = Field(default_factory=VehicleCapabilities)


class VehicleCreate(VehicleBase):
    """Schema for creating a vehicle."""
    pass


class VehicleUpdate(BaseModel):
    """Schema for updating a vehicle."""
    license_plate: Optional[str] = Field(None, max_length=20)
    vehicle_type: Optional[VehicleType] = None
    status: Optional[VehicleStatus] = None
    capabilities: Optional[VehicleCapabilities] = None
    metadata: Optional[Dict[str, Any]] = None


class VehicleRead(VehicleBase):
    """Schema for vehicle response."""
    model_config = ConfigDict(from_attributes=True)
    metadata: Optional[Dict[str, Any]] = Field(
        default=None, validation_alias=AliasChoices("extra_metadata", "metadata")
    )

    id: UUID
    status: VehicleStatus = VehicleStatus.ACTIVE
    last_known_location: Optional[Dict[str, Any]] = None
    last_seen_at: Optional[datetime] = None
    created_at: datetime
    updated_at: datetime


class VehicleListResponse(BaseModel):
    """Paginated vehicle list response."""
    data: list[VehicleRead]
    total: int
    page: int
    page_size: int
    total_pages: int
