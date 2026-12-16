"""
ROADGUARD 360 - Road Segment Schemas (Build 2/4)

Pydantic schemas for road segment API.
"""

from typing import Optional, List, Dict, Any
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict
from enum import Enum


class RoadClass(str, Enum):
    HIGHWAY = "highway"
    ARTERIAL = "arterial"
    COLLECTOR = "collector"
    LOCAL = "local"
    RURAL = "rural"


class SurfaceType(str, Enum):
    ASPHALT = "asphalt"
    CONCRETE = "concrete"
    GRAVEL = "gravel"
    DIRT = "dirt"
    OTHER = "other"


class CurveSeverity(str, Enum):
    MILD = "mild"
    MODERATE = "moderate"
    SHARP = "sharp"
    EXTREME = "extreme"


class CurvePoint(BaseModel):
    """Curve point data."""
    model_config = ConfigDict(extra="allow")

    location: Dict[str, Any] = Field(..., description="GeoJSON Point")
    radius_meters: float
    angle_degrees: float
    recommended_speed_kph: float
    severity: CurveSeverity


class CurvatureData(BaseModel):
    """Road curvature data."""
    model_config = ConfigDict(extra="allow")

    max_curvature: float
    avg_curvature: float
    sharp_curves: List[CurvePoint] = Field(default_factory=list)


class RoadSegmentBase(BaseModel):
    """Base road segment schema."""
    name: str
    geometry: Dict[str, Any] = Field(..., description="GeoJSON LineString")
    length_meters: float
    speed_limit_kph: int
    road_class: RoadClass
    lanes: int
    is_two_way: bool
    curvature: Optional[CurvatureData] = None
    surface_type: SurfaceType = SurfaceType.ASPHALT
    metadata: Optional[Dict[str, Any]] = None


class RoadSegmentCreate(RoadSegmentBase):
    """Schema for creating a road segment."""
    pass


class RoadSegmentUpdate(BaseModel):
    """Schema for updating a road segment."""
    name: Optional[str] = None
    speed_limit_kph: Optional[int] = None
    road_class: Optional[RoadClass] = None
    lanes: Optional[int] = None
    is_two_way: Optional[bool] = None
    curvature: Optional[CurvatureData] = None
    surface_type: Optional[SurfaceType] = None
    metadata: Optional[Dict[str, Any]] = None


class RoadSegmentRead(RoadSegmentBase):
    """Schema for road segment response."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    created_at: datetime
    updated_at: datetime


class RoadSegment(RoadSegmentRead):
    """Full road segment with all details."""
    pass


class RoadSegmentListResponse(BaseModel):
    """Paginated road segment list response."""
    data: List[RoadSegmentRead]
    total: int
    page: int
    page_size: int
    total_pages: int


# Analytics schemas
class HazardHotspot(BaseModel):
    """Hazard hotspot for analytics."""
    model_config = ConfigDict(extra="allow")

    location: Dict[str, Any]
    radius_meters: float
    hazard_count: int
    dominant_type: str
    risk_score: float


class RiskTrend(BaseModel):
    """Risk trend data point."""
    model_config = ConfigDict(extra="allow")

    date: datetime
    avg_risk_score: float
    hazard_count: int
    speed_violation_count: int


class InfrastructureReportSummary(BaseModel):
    """Infrastructure report summary."""
    model_config = ConfigDict(extra="allow")

    total: int
    by_status: Dict[str, int]
    by_type: Dict[str, int]
    avg_resolution_time_hours: float


class RoadAnalytics(BaseModel):
    """Road analytics response."""
    model_config = ConfigDict(extra="allow")

    period: str
    start_date: datetime
    end_date: datetime
    total_hazards: int
    hazards_by_type: Dict[str, int]
    hazards_by_severity: Dict[str, int]
    top_hazard_locations: List[HazardHotspot]
    speed_violations: int
    avg_speed_kph: float
    risk_trends: List[RiskTrend]
    infrastructure_reports: InfrastructureReportSummary