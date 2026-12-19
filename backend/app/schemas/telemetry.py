"""
ROADGUARD 360 - Telemetry Schemas

Pydantic schemas for vehicle telemetry API.
"""

from typing import Optional, List, Literal
from uuid import UUID
from datetime import datetime
from enum import Enum
from pydantic import BaseModel, Field, ConfigDict


class DataSource(str, Enum):
    SIMULATED = "simulated"
    HARDWARE = "hardware"
    USER_REPORT = "user_report"
    AUTHORITY = "authority"
    AI_DETECTION = "ai_detection"
    V2V = "v2v"


class AccelerationData(BaseModel):
    """Vehicle acceleration data."""
    x: float = Field(..., description="Acceleration X (m/s²)")
    y: float = Field(..., description="Acceleration Y (m/s²)")
    z: float = Field(..., description="Acceleration Z (m/s²)")


class GeoLocation(BaseModel):
    """Geographic location."""
    latitude: float = Field(..., ge=-90, le=90)
    longitude: float = Field(..., ge=-180, le=180)
    altitude: Optional[float] = None
    accuracy: Optional[float] = Field(None, ge=0, description="Accuracy in meters")
    speed: Optional[float] = Field(None, ge=0, description="Speed in m/s")
    heading: Optional[float] = Field(None, ge=0, le=360, description="Heading in degrees")
    timestamp: datetime


class VehicleTelemetryBase(BaseModel):
    """Base telemetry schema."""
    timestamp: datetime
    location: GeoLocation
    speed_kph: float = Field(..., ge=0, description="Speed in km/h")
    heading: float = Field(..., ge=0, le=360, description="Heading in degrees")
    acceleration: Optional[AccelerationData] = None
    engine_rpm: Optional[int] = Field(None, ge=0)
    fuel_level: Optional[float] = Field(None, ge=0, le=100)
    brake_applied: bool = False
    turn_signal: Optional[Literal["left", "right", "hazard", "none"]] = "none"
    source: DataSource = DataSource.SIMULATED
    is_simulated: bool = True


class TelemetryCreate(VehicleTelemetryBase):
    """Schema for creating telemetry record."""
    pass


class TelemetryRead(VehicleTelemetryBase):
    """Schema for telemetry response."""
    model_config = ConfigDict(from_attributes=True)
    location: GeoLocation | dict

    id: UUID
    vehicle_id: UUID
    created_at: datetime
    updated_at: datetime


class TelemetryIngestRequest(BaseModel):
    """Batch telemetry ingestion request."""
    vehicle_id: UUID
    telemetry: List[TelemetryCreate]


class TelemetryIngestResponse(BaseModel):
    """Telemetry ingestion response."""
    ingested: int
