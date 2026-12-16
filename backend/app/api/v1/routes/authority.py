"""
ROADGUARD 360 - Authority Action Routes (Build 4)

Authority action management endpoints.
Full implementation for Build 4.
"""

from typing import Optional, List
from uuid import UUID
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.logging import get_logger
from app.schemas.authority import (
    AuthorityAction,
    AuthorityActionCreate,
    AuthorityActionUpdate,
    AuthorityActionListResponse,
    AuthorityActionStatus,
)
from app.services.authority_service import AuthorityActionService, get_authority_service

logger = get_logger(__name__)

router = APIRouter()


@router.get(
    "/actions",
    response_model=AuthorityActionListResponse,
    summary="List authority actions with filtering and pagination",
)
async def list_authority_actions(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    status: Optional[str] = Query(None),
    type: Optional[str] = Query(None),
    service: AuthorityActionService = Depends(get_authority_service),
):
    """Get paginated list of authority actions with optional filters."""
    logger.info("authority_actions_listed", page=page, page_size=page_size)

    actions, total = await service.list_actions(
        page=page,
        page_size=page_size,
        status=status,
        type=type,
    )

    total_pages = (total + page_size - 1) // page_size if total > 0 else 0

    return AuthorityActionListResponse(
        data=[AuthorityAction.model_validate(a, from_attributes=True) for a in actions],
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get(
    "/actions/{action_id}",
    response_model=AuthorityAction,
    summary="Get authority action by ID",
)
async def get_authority_action(
    action_id: UUID,
    service: AuthorityActionService = Depends(get_authority_service),
):
    """Get authority action details by UUID."""
    logger.info("authority_action_requested", action_id=str(action_id))

    action = await service.get_action(action_id)
    if not action:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Authority action {action_id} not found",
        )

    return AuthorityAction.model_validate(action, from_attributes=True)


@router.post(
    "/actions",
    response_model=AuthorityAction,
    status_code=status.HTTP_201_CREATED,
    summary="Create new authority action",
)
async def create_authority_action(
    action_data: AuthorityActionCreate,
    service: AuthorityActionService = Depends(get_authority_service),
):
    """Create a new authority action."""
    logger.info("authority_action_created", action_type=action_data.type)

    action = await service.create_action(action_data)
    return AuthorityAction.model_validate(action, from_attributes=True)


@router.patch(
    "/actions/{action_id}",
    response_model=AuthorityAction,
    summary="Update authority action",
)
async def update_authority_action(
    action_id: UUID,
    action_data: AuthorityActionUpdate,
    service: AuthorityActionService = Depends(get_authority_service),
):
    """Update authority action information."""
    logger.info("authority_action_updated", action_id=str(action_id))

    action = await service.update_action(action_id, action_data)
    if not action:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Authority action {action_id} not found",
        )

    return AuthorityAction.model_validate(action, from_attributes=True)


@router.get(
    "/action-types",
    response_model=List[str],
    summary="List authority action types",
)
async def list_action_types():
    """Get list of all authority action types."""
    return [
        "speed_limit_change",
        "road_closure",
        "signage_update",
        "maintenance_request",
        "hazard_mitigation",
        "curve_warning_install",
        "other",
    ]


@router.get(
    "/action-statuses",
    response_model=List[str],
    summary="List authority action statuses",
)
async def list_action_statuses():
    """Get list of all authority action statuses."""
    return [s.value for s in AuthorityActionStatus]


@router.get(
    "/statistics",
    summary="Get authority action statistics",
)
async def get_authority_statistics(
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    service: AuthorityActionService = Depends(get_authority_service),
):
    """Get authority action statistics."""
    logger.info("authority_statistics_requested")
    return await service.get_statistics(start_date=start_date, end_date=end_date)