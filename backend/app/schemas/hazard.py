"""
ROADGUARD 360 - Hazard Schemas (Build 3/4)

Pydantic schemas for hazard event API.
"""

from typing import Annotated, Literal, Optional, List, Dict, Any
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict
from enum import Enum


class HazardType(str, Enum):
    VEHICLE = "vehicle"
    PEDESTRIAN = "pedestrian"
    BICYCLE = "bicycle"
    MOTORCYCLE = "motorcycle"
    ANIMAL = "animal"
    ROAD_DEBRIS = "road_debris"
    POTHOLE = "pothole"
    FALLEN_OBJECT = "fallen_object"
    CONSTRUCTION = "construction"
    WEATHER_HAZARD = "weather_hazard"
    POOR_VISIBILITY = "poor_visibility"
    SHARP_CURVE = "sharp_curve"
    OTHER = "other"


class HazardSeverity(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class HazardStatus(str, Enum):
    ACTIVE = "active"
    ACKNOWLEDGED = "acknowledged"
    RESOLVED = "resolved"
    EXPIRED = "expired"


class HazardPoint(BaseModel):
    type: Literal["Point"] = "Point"
    coordinates: tuple[
        Annotated[float, Field(ge=-180, le=180)],
        Annotated[float, Field(ge=-90, le=90)],
    ]


class BoundingBox(BaseModel):
    """Bounding box for detected object."""
    model_config = ConfigDict(extra="allow")

    x: float
    y: float
    width: float
    height: float
    normalized: bool = True


class HazardMetadata(BaseModel):
    """Additional hazard metadata."""
    model_config = ConfigDict(extra="allow")

    bounding_box: Optional[BoundingBox] = None
    class_id: Optional[int] = None
    class_name: Optional[str] = None
    detection_confidence: Optional[float] = None
    distance_meters: Optional[float] = None
    relative_speed_kph: Optional[float] = None
    direction: Optional[str] = None
    weather_at_detection: Optional[Dict[str, Any]] = None
    road_condition_at_detection: Optional[str] = None


class HazardBase(BaseModel):
    """Base hazard schema."""
    hazard_id: str = Field(..., description="Human-readable hazard ID")
    type: HazardType
    severity: HazardSeverity
    location: Dict[str, Any] = Field(..., description="GeoJSON Point")
    road_segment_id: Optional[UUID] = None
    detected_by: UUID
    detection_method: str
    description: str
    confidence: float = Field(..., ge=0.0, le=1.0)
    metadata: HazardMetadata = Field(default_factory=HazardMetadata)
    status: HazardStatus = HazardStatus.ACTIVE
    expires_at: datetime
    related_vehicles: List[UUID] = Field(default_factory=list)
    related_reports: List[UUID] = Field(default_factory=list)


class HazardCreate(HazardBase):
    """Schema for creating a hazard."""
    pass


class HazardUpdate(BaseModel):
    """Schema for updating a hazard."""
    severity: Optional[HazardSeverity] = None
    status: Optional[HazardStatus] = None
    description: Optional[str] = None
    metadata: Optional[HazardMetadata] = None
    expires_at: Optional[datetime] = None


class HazardRead(HazardBase):
    """Schema for hazard response."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    ai_detection_id: Optional[UUID] = None
    created_at: datetime
    updated_at: datetime


class HazardEvent(HazardRead):
    """Full hazard event with all details."""
    pass


class HazardListResponse(BaseModel):
    """Paginated hazard list response."""
    data: List[HazardRead]
    total: int
    page: int
    page_size: int
    total_pages: int
