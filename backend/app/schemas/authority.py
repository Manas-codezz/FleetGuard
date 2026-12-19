"""
ROADGUARD 360 - Authority Action Schemas (Build 4)

Pydantic schemas for authority action API.
"""

from typing import Optional, List, Dict, Any
from uuid import UUID
from datetime import datetime
from pydantic import AliasChoices, BaseModel, Field, ConfigDict
from enum import Enum


class AuthorityActionStatus(str, Enum):
    PENDING = "pending"
    APPROVED = "approved"
    REJECTED = "rejected"
    COMPLETED = "completed"


class AuthorityActionBase(BaseModel):
    """Base authority action schema."""
    action_id: str = Field(..., description="Human-readable action ID")
    type: str = Field(..., pattern="^(speed_limit_change|road_closure|signage_update|maintenance_request|hazard_mitigation|curve_warning_install|other)$")
    title: str
    description: str
    location: Dict[str, Any] = Field(..., description="GeoJSON Point")
    road_segment_id: Optional[UUID] = None
    related_report_id: Optional[UUID] = None
    requested_by: UUID
    status: AuthorityActionStatus = AuthorityActionStatus.PENDING
    priority: str = Field(default="medium", pattern="^(low|medium|high|urgent)$")
    approved_by: Optional[UUID] = None
    approved_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    metadata: Optional[Dict[str, Any]] = None


class AuthorityActionCreate(AuthorityActionBase):
    """Schema for creating an authority action."""
    pass


class AuthorityActionUpdate(BaseModel):
    """Schema for updating an authority action."""
    type: Optional[str] = None
    title: Optional[str] = None
    description: Optional[str] = None
    status: Optional[AuthorityActionStatus] = None
    priority: Optional[str] = None
    approved_by: Optional[UUID] = None
    approved_at: Optional[datetime] = None
    completed_at: Optional[datetime] = None
    metadata: Optional[Dict[str, Any]] = None


class AuthorityActionRead(AuthorityActionBase):
    """Schema for authority action response."""
    model_config = ConfigDict(from_attributes=True)
    metadata: Optional[Dict[str, Any]] = Field(
        default=None, validation_alias=AliasChoices("extra_metadata", "metadata")
    )

    id: UUID
    created_at: datetime
    updated_at: datetime


class AuthorityAction(AuthorityActionRead):
    """Full authority action with all details."""
    pass


class AuthorityActionListResponse(BaseModel):
    """Paginated authority action list response."""
    data: List[AuthorityActionRead]
    total: int
    page: int
    page_size: int
    total_pages: int
