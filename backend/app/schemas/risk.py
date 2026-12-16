"""
ROADGUARD 360 - Risk Assessment Schemas (Build 2/5)

Pydantic schemas for risk assessment API.
"""

from typing import Optional, List, Dict, Any
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict
from enum import Enum


class RiskLevel(str, Enum):
    SAFE = "safe"
    CAUTION = "caution"
    WARNING = "warning"
    DANGER = "danger"


class RiskCategory(str, Enum):
    SPEED = "speed"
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