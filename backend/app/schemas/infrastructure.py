"""
ROADGUARD 360 - Infrastructure Report Schemas (Build 4)

Pydantic schemas for infrastructure report API.
"""

from typing import Optional, List, Dict, Any
from uuid import UUID
from datetime import datetime
from pydantic import AliasChoices, BaseModel, Field, ConfigDict
from enum import Enum


class InfrastructureIssueType(str, Enum):
    POTHOLE = "pothole"
    DAMAGED_SIGN = "damaged_sign"
    MISSING_REFLECTOR = "missing_reflector"
    BROKEN_STREETLIGHT = "broken_streetlight"
    DAMAGED_BARRIER = "damaged_barrier"
    POOR_ROAD_MARKINGS = "poor_road_markings"
    DANGEROUS_CURVE = "dangerous_curve"
    BLOCKED_DRAINAGE = "blocked_drainage"
    ERODED_SHOULDER = "eroded_shoulder"
    OTHER = "other"


class InfrastructureIssueStatus(str, Enum):
    REPORTED = "reported"
    VERIFIED = "verified"
    ASSIGNED = "assigned"
    IN_PROGRESS = "in_progress"
    RESOLVED = "resolved"
    REJECTED = "rejected"


class HazardSeverity(str, Enum):
    LOW = "low"
    MEDIUM = "medium"
    HIGH = "high"
    CRITICAL = "critical"


class InfrastructureReportBase(BaseModel):
    """Base infrastructure report schema."""
    report_id: str = Field(..., description="Human-readable report ID")
    type: InfrastructureIssueType
    severity: HazardSeverity
    location: Dict[str, Any] = Field(..., description="GeoJSON Point")
    road_segment_id: Optional[UUID] = None
    reported_by: UUID
    description: str
    images: List[str] = Field(default_factory=list)
    status: InfrastructureIssueStatus = InfrastructureIssueStatus.REPORTED
    assigned_to: Optional[UUID] = None
    verified_at: Optional[datetime] = None
    verified_by: Optional[UUID] = None
    resolved_at: Optional[datetime] = None
    resolution_notes: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None


class InfrastructureReportCreate(InfrastructureReportBase):
    """Schema for creating an infrastructure report."""
    pass


class InfrastructureReportUpdate(BaseModel):
    """Schema for updating an infrastructure report."""
    type: Optional[InfrastructureIssueType] = None
    severity: Optional[HazardSeverity] = None
    status: Optional[InfrastructureIssueStatus] = None
    assigned_to: Optional[UUID] = None
    verified_at: Optional[datetime] = None
    verified_by: Optional[UUID] = None
    resolved_at: Optional[datetime] = None
    resolution_notes: Optional[str] = None
    metadata: Optional[Dict[str, Any]] = None


class InfrastructureReportRead(InfrastructureReportBase):
    """Schema for infrastructure report response."""
    model_config = ConfigDict(from_attributes=True)
    metadata: Optional[Dict[str, Any]] = Field(
        default=None, validation_alias=AliasChoices("extra_metadata", "metadata")
    )

    id: UUID
    created_at: datetime
    updated_at: datetime


class InfrastructureReport(InfrastructureReportRead):
    """Full infrastructure report with all details."""
    pass


class InfrastructureReportListResponse(BaseModel):
    """Paginated infrastructure report list response."""
    data: List[InfrastructureReportRead]
    total: int
    page: int
    page_size: int
    total_pages: int
