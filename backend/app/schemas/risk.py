"""
ROADGUARD 360 - Risk Assessment Schemas (Build 2/5)

Pydantic schemas for risk assessment API.
"""

from typing import Optional, List, Dict, Any, Literal
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict
from enum import Enum
from app.schemas.simulation import SimulationMapVehicle


class RiskLevel(str, Enum):
    SAFE = "safe"
    CAUTION = "caution"
    WARNING = "warning"
    DANGER = "danger"


class RiskCategory(str, Enum):
    SPEED = "speed"
    SPEED_VIOLATIONS = "speed_violations"
    CURVE = "curve"
    WEATHER = "weather"
    VISIBILITY = "visibility"
    HAZARD = "hazard"
    TRAFFIC = "traffic"
    ROAD_CONDITION = "road_condition"
    V2V = "v2v"


class DataSource(str, Enum):
    SIMULATED = "simulated"
    HARDWARE = "hardware"
    USER_REPORT = "user_report"
    AUTHORITY = "authority"
    AI_DETECTION = "ai_detection"
    V2V = "v2v"


class RiskFactor(BaseModel):
    """Individual risk factor contributing to overall assessment."""
    model_config = ConfigDict(extra="allow")

    category: RiskCategory
    level: RiskLevel
    score: float = Field(..., ge=0.0, le=100.0)
    description: str
    weight: float = Field(..., ge=0.0, le=1.0)
    source: DataSource = DataSource.SIMULATED


class RiskAssessmentRequest(BaseModel):
    """Request for risk assessment."""
    vehicle_id: UUID
    location: Dict[str, Any] = Field(..., description="GeoJSON Point")
    road_segment_id: Optional[UUID] = None
    include_v2v: bool = True


class RiskAssessmentBase(BaseModel):
    """Base risk assessment schema."""
    vehicle_id: UUID
    location: Dict[str, Any]
    road_segment_id: Optional[UUID] = None
    overall_risk_level: RiskLevel
    risk_score: float = Field(..., ge=0.0, le=100.0)
    factors: List[RiskFactor]
    valid_until: datetime
    recommended_actions: List[str] = Field(default_factory=list)


class RiskAssessmentCreate(RiskAssessmentBase):
    """Schema for creating a risk assessment."""
    pass


class RiskAssessmentRead(RiskAssessmentBase):
    """Schema for risk assessment response."""
    model_config = ConfigDict(from_attributes=True)

    id: UUID
    created_at: datetime


class RiskAssessment(RiskAssessmentRead):
    """Full risk assessment with all details."""
    pass


class RiskAssessmentResponse(BaseModel):
    """Full risk assessment response with metadata."""
    vehicle_id: UUID
    location: Dict[str, Any]
    overall_risk_level: RiskLevel
    risk_score: float
    factors: List[RiskFactor]
    valid_until: datetime
    recommended_actions: List[str]


class NearbyCameraHazard(BaseModel):
    id: UUID
    hazard_id: str
    description: str
    severity: str
    status: str
    distance_m: int


class NearbyV2VHazard(NearbyCameraHazard):
    message_id: UUID
    sender_label: str
    expires_at: datetime


class SimulationRiskAssessment(RiskAssessmentResponse):
    vehicle: SimulationMapVehicle
    assessed_at: datetime
    recent_violation_count: int
    violation_window_minutes: int
    camera_hazard_radius_m: int
    nearby_camera_hazards: list[NearbyCameraHazard]
    nearby_v2v_hazards: list[NearbyV2VHazard] = Field(default_factory=list)


class DriverRiskAlert(BaseModel):
    kind: Literal["speeding", "camera_hazard", "v2v_hazard"]
    message: str
    expires_at: datetime
    hazard_id: UUID | None = None
    v2v_message_id: UUID | None = None


class SavedRiskAssessment(SimulationRiskAssessment):
    id: UUID
    created_at: datetime
    road_segment_id: UUID | None
    alert: DriverRiskAlert | None = None
