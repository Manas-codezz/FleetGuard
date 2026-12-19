"""
ROADGUARD 360 - Hazard Routes (Build 3/4)

Hazard event management endpoints.
Full implementation planned for Build 3 (detection) and Build 4 (authority dashboard).
"""

from typing import Optional, List
from uuid import UUID
from datetime import datetime, timezone

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy import and_, case, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.routes.auth import get_current_active_user
from app.core.database import get_db
from app.core.logging import get_logger
from app.models.hazard import HazardEvent as HazardModel
from app.models.user import User
from app.models.vehicle import Vehicle
from app.services.risk_history import record_nearby_hazard_change
from app.schemas.hazard import (
    HazardEvent,
    HazardCreate,
    HazardUpdate,
    HazardListResponse,
    HazardType,
    HazardSeverity,
    HazardStatus,
)

logger = get_logger(__name__)

router = APIRouter()


def hazard_response(hazard: HazardModel) -> HazardEvent:
    data = hazard.to_dict()
    if hazard.status in {"active", "acknowledged"} and hazard.expires_at <= datetime.now(timezone.utc):
        data["status"] = HazardStatus.EXPIRED
    return HazardEvent.model_validate(data)


async def transition_hazard(
    hazard_id: UUID, next_status: HazardStatus, user: User, db: AsyncSession
) -> HazardEvent:
    hazard = await db.scalar(select(HazardModel).where(HazardModel.id == hazard_id).with_for_update())
    if hazard is None:
        raise HTTPException(404, "Hazard not found")
    if user.role not in {"authority", "admin"}:
        vehicle = await db.get(Vehicle, hazard.detected_by)
        owns_detection = vehicle is not None and vehicle.owner_id == user.id
        owns_report = hazard.detection_method == "user_report" and hazard.detected_by == user.id
        if not (owns_detection or owns_report):
            raise HTTPException(403, "Only the reporting driver or road authority can update this hazard")
    current = hazard_response(hazard)
    if current.status == next_status:
        return current
    if current.status not in {HazardStatus.ACTIVE, HazardStatus.ACKNOWLEDGED}:
        raise HTTPException(409, f"This hazard is already {current.status.value}")
    hazard.status = next_status.value
    await db.flush()
    await db.refresh(hazard)
    await record_nearby_hazard_change(
        db, [hazard.location] if hazard.detection_method == "ai_detection" else [],
        shared_hazard_id=hazard.id,
    )
    return hazard_response(hazard)


@router.get(
    "",
    response_model=HazardListResponse,
    summary="List hazards with filtering and pagination",
)
async def list_hazards(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    type: Optional[str] = Query(None),
    severity: Optional[str] = Query(None),
    status: Optional[str] = Query(None),
    vehicle_id: Optional[UUID] = Query(None),
    start_time: Optional[datetime] = Query(None),
    end_time: Optional[datetime] = Query(None),
    open_only: bool = False,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_active_user),
):
    """Get paginated list of hazards with optional filters."""
    logger.info("hazards_listed", page=page, page_size=page_size)

    active_status = HazardModel.status.in_(["active", "acknowledged"])
    expires_at = HazardModel.expires_at
    now = datetime.now(timezone.utc)
    effective_status = case((and_(active_status, expires_at <= now), "expired"), else_=HazardModel.status)
    filters = []
    if open_only:
        filters.extend((active_status, expires_at > now))
    if status:
        filters.append(effective_status == status)
    if type:
        filters.append(HazardModel.type == type)
    if severity:
        filters.append(HazardModel.severity == severity)
    if vehicle_id:
        filters.append(or_(HazardModel.detected_by == vehicle_id, HazardModel.related_vehicles.contains([str(vehicle_id)])))
    if start_time:
        filters.append(HazardModel.created_at >= start_time)
    if end_time:
        filters.append(HazardModel.created_at <= end_time)
    total = await db.scalar(select(func.count(HazardModel.id)).where(*filters))
    hazards = await db.scalars(
        select(HazardModel).where(*filters).order_by(HazardModel.created_at.desc(), HazardModel.id.desc())
        .offset((page - 1) * page_size).limit(page_size)
    )
    return HazardListResponse(
        data=[hazard_response(hazard) for hazard in hazards],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=(total + page_size - 1) // page_size,
    )


@router.get(
    "/{hazard_id}",
    response_model=HazardEvent,
    summary="Get hazard by ID",
)
async def get_hazard(
    hazard_id: UUID,
    db: AsyncSession = Depends(get_db),
    _user: User = Depends(get_current_active_user),
):
    """Get hazard details by UUID."""
    logger.info("hazard_requested", hazard_id=str(hazard_id))

    hazard = await db.get(HazardModel, hazard_id)
    if hazard is None:
        raise HTTPException(404, "Hazard not found")
    return hazard_response(hazard)


@router.post(
    "",
    response_model=HazardEvent,
    status_code=status.HTTP_201_CREATED,
    summary="Report a new hazard",
)
async def report_hazard(
    hazard_data: HazardCreate,
    db: AsyncSession = Depends(get_db),
):
    """Report a new hazard event."""
    logger.info("hazard_reported", hazard_type=hazard_data.type)

    # TODO: Build 3/4 - Create hazard in database
    raise HTTPException(
        status_code=status.HTTP_501_NOT_IMPLEMENTED,
        detail="Hazard reporting not yet implemented (Build 3)",
    )


@router.patch(
    "/{hazard_id}",
    response_model=HazardEvent,
    summary="Update hazard",
)
async def update_hazard(
    hazard_id: UUID,
    hazard_data: HazardUpdate,
    db: AsyncSession = Depends(get_db),
):
    """Update hazard information."""
    logger.info("hazard_updated", hazard_id=str(hazard_id))

    # TODO: Build 3/4 - Update hazard in database
    raise HTTPException(
        status_code=status.HTTP_501_NOT_IMPLEMENTED,
        detail="Hazard update not yet implemented (Build 3)",
    )


@router.post(
    "/{hazard_id}/acknowledge",
    response_model=HazardEvent,
    summary="Acknowledge hazard",
)
async def acknowledge_hazard(
    hazard_id: UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    """Acknowledge a hazard (mark as seen by driver/authority)."""
    logger.info("hazard_acknowledged", hazard_id=str(hazard_id))

    return await transition_hazard(hazard_id, HazardStatus.ACKNOWLEDGED, user, db)


@router.post(
    "/{hazard_id}/resolve",
    response_model=HazardEvent,
    summary="Resolve hazard",
)
async def resolve_hazard(
    hazard_id: UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    """Resolve a hazard (mark as no longer active)."""
    logger.info("hazard_resolved", hazard_id=str(hazard_id))

    return await transition_hazard(hazard_id, HazardStatus.RESOLVED, user, db)


@router.get(
    "/types/list",
    response_model=List[str],
    summary="List all hazard types",
)
async def list_hazard_types():
    """Get list of all hazard types."""
    return [t.value for t in HazardType]


@router.get(
    "/severities/list",
    response_model=List[str],
    summary="List all hazard severities",
)
async def list_hazard_severities():
    """Get list of all hazard severities."""
    return [s.value for s in HazardSeverity]
