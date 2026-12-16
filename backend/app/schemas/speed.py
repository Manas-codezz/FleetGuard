"""
ROADGUARD 360 - Speed Intelligence Schemas (Build 2)

Pydantic schemas for speed recommendation API.
"""

from typing import Optional, List, Dict, Any
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict
from enum import Enum


class SpeedFactorType(str, Enum):
    CURVE = "curve"
    WEATHER = "weather"
    VISIBILITY = "visibility"
    HAZARD = "hazard"
    TRAFFIC = "traffic"
    ROAD_CONDITION = "road_condition"
    SPEED_LIMIT = "speed_limit"


class SpeedFactorSeverity(str, Enum):
    MINOR = "minor"
    MODERATE = "moderate"
    MAJOR = "major"
    CRITICAL = "critical"


class SpeedFactor(BaseModel):
    """Individual factor affecting speed recommendation."""
    model_config = ConfigDict(extra="allow")

    type: SpeedFactorType
    description: str
    impact_kph: float = Field(..., description="Negative = reduction, Positive = increase")
    severity: SpeedFactorSeverity
    confidence: float = Field(..., ge=0.0, le=1.0)


class SpeedRecommendationRequest(BaseModel):
    """Request for speed recommendation."""
    vehicle_id: UUID
    location: Dict[str, Any] = Field(..., description="GeoJSON Point")
    current_speed_kph: float
    road_segment_id: Optional[UUID] = None


class SpeedRecommendation(BaseModel):
    """Speed recommendation response."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    vehicle_id: UUID
    road_segment_id: Optional[UUID] = None
    location: Dict[str, Any]
    current_speed_kph: float
    recommended_speed_kph: float
    posted_speed_limit_kph: float
    factors: List[SpeedFactor]
    risk_level: str
    valid_until: datetime
    source: str = "simulated"
    created_at: datetime


class SpeedRecommendationResponse(BaseModel):
    """Full speed recommendation response with metadata."""
    vehicle_id: UUID
    location: Dict[str, Any]
    current_speed_kph: float
    recommended_speed_kph: float
    posted_speed_limit_kph: float
    risk_level: str
    factors: List[SpeedFactor]
    valid_until: datetime


class RoadSegmentSpeedProfile(BaseModel):
    """Speed profile for a road segment."""
    model_config = ConfigDict(from_attributes=True, extra="allow")

    id: UUID
    name: str
    geometry: Dict[str, Any]
    length_meters: float
    speed_limit_kph: int
    road_class: str
    lanes: int
    curvature: Optional[Dict[str, Any]] = None
    surface_type: str
    recommended_speeds: Dict[str, float] = Field(
        default_factory=dict,
        description="Recommended speeds by condition (dry, wet, icy, etc.)"
    )