"""
ROADGUARD 360 - Hotspot Schemas (Build 4)

Pydantic schemas for hotspot/blackspot identification API.
"""

from typing import Optional, List, Dict, Any
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict
from enum import Enum


class HotspotSeverity(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class HotspotStatus(str, Enum):
    ACTIVE = "active"
    MONITORING = "monitoring"
    RESOLVED = "resolved"
    ARCHIVED = "archived"


class HotspotBase(BaseModel):
    """Base hotspot schema."""
    hotspot_id: str = Field(..., description="Human-readable hotspot ID")
    name: str
    center_location: Dict[str, Any] = Field(..., description="GeoJSON Point")
    radius_meters: float
    hazard_count: int
    dominant_hazard_type: str
    severity: HotspotSeverity
    risk_score: float = Field(..., ge=0, le=100)
    road_segment_ids: List[UUID] = Field(default_factory=list)
    status: HotspotStatus = HotspotStatus.ACTIVE
    first_detected_at: datetime
    last_updated_at: datetime
    metadata: Optional[Dict[str, Any]] = None


class HotspotCreate(HotspotBase):
    """Schema for creating a hotspot."""
    pass


class HotspotUpdate(BaseModel):
    """Schema for updating a hotspot."""
    name: Optional[str] = None
    status: Optional[HotspotStatus] = None
    severity: Optional[HotspotSeverity] = None
    risk_score: Optional[float] = None
    metadata: Optional[Dict[str, Any]] = None


class HotspotRead(HotspotBase):
    """Schema for hotspot response."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    created_at: datetime
    updated_at: datetime


class Hotspot(HotspotRead):
    """Full hotspot with all details."""
    pass


class HotspotListResponse(BaseModel):
    """Paginated hotspot list response."""
    data: List[HotspotRead]
    total: int
    page: int
    page_size: int
    total_pages: int


class GridCellHotspot(BaseModel):
    """Hotspot detected in a grid cell."""
    cell_id: str
    bounds: Dict[str, Any]  # GeoJSON Polygon
    center: Dict[str, Any]  # GeoJSON Point
    hazard_count: int
    hazard_types: Dict[str, int]
    severity: HotspotSeverity
    risk_score: float
    top_hazards: List[Dict[str, Any]]


class HotspotStatistics(BaseModel):
    """Hotspot statistics."""
    total_hotspots: int
    by_severity: Dict[HotspotSeverity, int]
    by_status: Dict[HotspotStatus, int]
    avg_risk_score: float
    total_hazards_in_hotspots: int
    top_hazard_types: Dict[str, int]
    most_dangerous_segment: Optional[Dict[str, Any]] = None