"""
ROADGUARD 360 - AI Detection Schemas (Build 3)

Pydantic schemas for AI detection API.
"""

from typing import Optional, List, Dict, Any
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict
from enum import Enum

from app.schemas.hazard import HazardEvent, HazardPoint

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


class BoundingBox(BaseModel):
    """Bounding box for detected object."""
    model_config = ConfigDict(extra="allow")

    x: float
    y: float
    width: float
    height: float
    normalized: bool = True


class VelocityVector(BaseModel):
    """Velocity vector for detected object."""
    model_config = ConfigDict(extra="allow")

    speed_kph: float
    heading_degrees: float


class DetectionResult(BaseModel):
    """Single detection result from AI model."""
    model_config = ConfigDict(extra="allow")

    class_id: int
    class_name: str
    confidence: float = Field(..., ge=0.0, le=1.0)
    bounding_box: BoundingBox
    hazard_type: Optional[HazardType] = None
    hazard_severity: Optional[HazardSeverity] = None
    estimated_distance_meters: Optional[float] = None
    relative_velocity: Optional[VelocityVector] = None


class DataSource(str, Enum):
    SIMULATED = "simulated"
    HARDWARE = "hardware"
    USER_REPORT = "user_report"
    AUTHORITY = "authority"
    AI_DETECTION = "ai_detection"
    V2V = "v2v"


class AIDetectionBase(BaseModel):
    """Base AI detection schema."""
    detection_id: str = Field(max_length=50)
    vehicle_id: UUID
    camera_id: UUID
    timestamp: datetime
    image_url: Optional[str] = None
    location: Optional[HazardPoint] = None
    detections: List[DetectionResult] = Field(default_factory=list)
    processing_time_ms: float
    model_version: str = Field(max_length=50)
    source: DataSource = DataSource.AI_DETECTION


class AIDetectionCreate(AIDetectionBase):
    """Schema for creating an AI detection."""
    pass


class AIDetectionRead(AIDetectionBase):
    """Schema for AI detection response."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    created_at: datetime


class AIDetection(AIDetectionRead):
    """Full AI detection with all details."""
    pass


class AIDetectionListResponse(BaseModel):
    """Paginated AI detection list response."""
    data: List[AIDetectionRead]
    total: int
    page: int
    page_size: int
    total_pages: int


class VideoAnalysis(BaseModel):
    frames_analyzed: int
    detections: list[AIDetectionRead]
    hazards: list[HazardEvent]


class CaptureVehicle(BaseModel):
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    vehicle_id: str
