"""
ROADGUARD 360 - Vehicle Routes

Vehicle management endpoints.
"""

from typing import List, Optional
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.routes.auth import get_current_active_user
from app.core.database import get_db
from app.core.logging import get_logger
from app.models.vehicle import Vehicle as VehicleModel
from app.models.user import User
from app.schemas.vehicle import VehicleCreate, VehicleRead, VehicleUpdate, VehicleListResponse

logger = get_logger(__name__)

router = APIRouter()


@router.post(
    "",
    response_model=VehicleRead,
    status_code=status.HTTP_201_CREATED,
    summary="Create a new vehicle",
)
async def create_vehicle(
    vehicle_data: VehicleCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    """Register a new vehicle in the system."""
    # Check if vehicle_id already exists
    existing = await db.execute(
        select(VehicleModel).where(VehicleModel.vehicle_id == vehicle_data.vehicle_id)
    )
    if existing.scalar_one_or_none():
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail=f"Vehicle with ID '{vehicle_data.vehicle_id}' already exists",
        )

    vehicle = VehicleModel(
        **vehicle_data.model_dump(exclude={"owner_id"}), owner_id=user.id,
    )
    db.add(vehicle)
    await db.commit()
    await db.refresh(vehicle)

    logger.info("vehicle_created", vehicle_id=vehicle.vehicle_id, db_id=str(vehicle.id))
    return vehicle


@router.get(
    "",
    response_model=VehicleListResponse,
    summary="List vehicles with pagination",
)
async def list_vehicles(
    page: int = Query(1, ge=1, description="Page number"),
    page_size: int = Query(20, ge=1, le=100, description="Items per page"),
    status_filter: Optional[str] = Query(None, description="Filter by vehicle status"),
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    """Get paginated list of vehicles."""
    query = select(VehicleModel)
    count_query = select(func.count(VehicleModel.id))
    if user.role not in {"authority", "admin"}:
        query = query.where(VehicleModel.owner_id == user.id)
        count_query = count_query.where(VehicleModel.owner_id == user.id)

    if status_filter:
        query = query.where(VehicleModel.status == status_filter)
        count_query = count_query.where(VehicleModel.status == status_filter)

    total = (await db.execute(count_query)).scalar_one()

    query = query.offset((page - 1) * page_size).limit(page_size).order_by(VehicleModel.created_at.desc())
    result = await db.execute(query)
    vehicles = result.scalars().all()

    return VehicleListResponse(
        data=vehicles,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=(total + page_size - 1) // page_size,
    )


@router.get(
    "/{vehicle_id}",
    response_model=VehicleRead,
    summary="Get vehicle by ID",
)
async def get_vehicle(
    vehicle_id: UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    """Get vehicle details by UUID."""
    vehicle = await db.get(VehicleModel, vehicle_id)
    if not vehicle or (vehicle.owner_id != user.id and user.role not in {"authority", "admin"}):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Vehicle not found",
        )
    return vehicle


@router.get(
    "/by-vehicle-id/{vehicle_id}",
    response_model=VehicleRead,
    summary="Get vehicle by human-readable vehicle ID",
)
async def get_vehicle_by_vehicle_id(
    vehicle_id: str,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    """Get vehicle details by human-readable vehicle ID (e.g., RG-001)."""
    result = await db.execute(
        select(VehicleModel).where(VehicleModel.vehicle_id == vehicle_id)
    )
    vehicle = result.scalar_one_or_none()
    if not vehicle or (vehicle.owner_id != user.id and user.role not in {"authority", "admin"}):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Vehicle not found",
        )
    return vehicle


@router.patch(
    "/{vehicle_id}",
    response_model=VehicleRead,
    summary="Update vehicle",
)
async def update_vehicle(
    vehicle_id: UUID,
    vehicle_data: VehicleUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    """Update vehicle information."""
    vehicle = await db.get(VehicleModel, vehicle_id)
    if not vehicle or (vehicle.owner_id != user.id and user.role != "admin"):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Vehicle not found",
        )

    update_data = vehicle_data.model_dump(exclude_unset=True)
    for field, value in update_data.items():
        setattr(vehicle, "extra_metadata" if field == "metadata" else field, value)

    await db.commit()
    await db.refresh(vehicle)

    logger.info("vehicle_updated", vehicle_id=str(vehicle_id))
    return vehicle


@router.delete(
    "/{vehicle_id}",
    status_code=status.HTTP_204_NO_CONTENT,
    summary="Delete vehicle",
)
async def delete_vehicle(
    vehicle_id: UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    """Delete a vehicle (soft delete by setting status to inactive)."""
    vehicle = await db.get(VehicleModel, vehicle_id)
    if not vehicle or (vehicle.owner_id != user.id and user.role != "admin"):
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Vehicle not found",
        )

    # Soft delete - just mark as inactive
    vehicle.status = "inactive"
    await db.commit()

    logger.info("vehicle_deleted", vehicle_id=str(vehicle_id))
