"""Device registration, pairing, and heartbeats for authenticated drivers."""

from datetime import datetime, timezone
from uuid import UUID, uuid4

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import delete, func, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.routes.auth import get_current_active_user
from app.core.config import settings
from app.core.database import get_db
from app.models.device import DeviceRecord
from app.models.gateway import GatewayCameraFrame
from app.models.user import User
from app.models.vehicle import Vehicle
from app.schemas.device import Device, DeviceCreate, DeviceListResponse, DeviceStatus, DeviceType, DeviceUpdate
from app.services.device_service import PAUSED_STATUSES, effective_status

router = APIRouter()
device = DeviceRecord


def device_response(record: DeviceRecord, live_status: str) -> Device:
    return Device(
        id=record.id, device_id=record.device_id, device_type=record.device_type,
        vehicle_id=record.vehicle_id, status=live_status, firmware_version=record.firmware_version,
        last_heartbeat_at=record.last_heartbeat_at, configuration=record.configuration,
        metadata=record.device_metadata, created_at=record.created_at, updated_at=record.updated_at,
    )


async def validate_pairing(db: AsyncSession, user: User, vehicle_id: UUID, device_type: str) -> None:
    # Lock the vehicle before any device row, in the same order as simulation ticks.
    query = select(Vehicle.id).where(Vehicle.id == vehicle_id, Vehicle.owner_id == user.id)
    if device_type == DeviceType.SIMULATED.value:
        query = query.where(Vehicle.vehicle_id.startswith(f"SIM-{user.id.hex}-"))
    vehicle = await db.scalar(query.with_for_update(read=True, key_share=True))
    if vehicle is None:
        raise HTTPException(404, "Vehicle not found")


async def read_owned_device(
    db: AsyncSession, user: User, device_id: UUID, *, lock: bool = False,
) -> tuple[DeviceRecord, str]:
    query = select(device, effective_status(datetime.now(timezone.utc))).where(
        device.id == device_id, device.owner_id == user.id,
    )
    result = (await db.execute(query.with_for_update() if lock else query)).one_or_none()
    if result is None:
        raise HTTPException(404, "Device not found")
    return result


@router.get("", response_model=DeviceListResponse)
async def list_devices(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    type: DeviceType | None = None,
    status: DeviceStatus | None = None,
    vehicle_id: UUID | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    state = effective_status(datetime.now(timezone.utc))
    filters = [device.owner_id == user.id]
    if type:
        filters.append(device.device_type == type.value)
    if status:
        filters.append(state == status.value)
    if vehicle_id:
        filters.append(device.vehicle_id == vehicle_id)
    total = await db.scalar(select(func.count()).select_from(device).where(*filters))
    rows = await db.execute(
        select(device, state).where(*filters).order_by(device.created_at.desc(), device.id.desc())
        .offset((page - 1) * page_size).limit(page_size)
    )
    return DeviceListResponse(
        data=[device_response(record, live_status) for record, live_status in rows],
        total=total, page=page, page_size=page_size, total_pages=(total + page_size - 1) // page_size,
    )


@router.get("/types", response_model=list[str])
async def list_device_types():
    return [kind.value for kind in DeviceType]


@router.get("/statuses", response_model=list[str])
async def list_device_statuses():
    return [state.value for state in DeviceStatus]


@router.get("/{device_id}", response_model=Device)
@router.get("/{device_id}/status", response_model=Device)
async def get_device(
    device_id: UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    record, live_status = await read_owned_device(db, user, device_id)
    return device_response(record, live_status)


@router.post("", response_model=Device, status_code=201)
async def register_device(
    request: DeviceCreate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    if request.vehicle_id is not None:
        await validate_pairing(db, user, request.vehicle_id, request.device_type.value)
    now = datetime.now(timezone.utc)
    row = await db.scalar(
        insert(device).values(
            id=uuid4(), device_id=request.device_id, owner_id=user.id, vehicle_id=request.vehicle_id,
            device_type=request.device_type.value, firmware_version=request.firmware_version,
            configuration=request.configuration.model_dump(mode="json"), device_metadata=request.metadata,
            status=DeviceStatus.OFFLINE.value, created_at=now, updated_at=now,
        ).on_conflict_do_nothing(index_elements=[device.device_id]).returning(device)
    )
    if row is None:
        raise HTTPException(409, "That device ID is already registered")
    return device_response(row, DeviceStatus.OFFLINE.value)


@router.patch("/{device_id}", response_model=Device)
async def update_device(
    device_id: UUID,
    request: DeviceUpdate,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    if request.vehicle_id is not None:
        existing, _ = await read_owned_device(db, user, device_id)
        await validate_pairing(db, user, request.vehicle_id, existing.device_type)
    row, live_status = await read_owned_device(db, user, device_id, lock=True)
    if "vehicle_id" in request.model_fields_set and request.vehicle_id != row.vehicle_id:
        if row.device_type == DeviceType.ESP32_CAM.value:
            await db.execute(delete(GatewayCameraFrame).where(GatewayCameraFrame.device_id == row.id))
        row.vehicle_id = request.vehicle_id
        row.status = live_status = DeviceStatus.OFFLINE.value
        row.last_heartbeat_at = None
    if request.status is not None:
        row.status = live_status = request.status
        if request.status == DeviceStatus.OFFLINE.value:
            row.last_heartbeat_at = None
    if request.firmware_version is not None:
        row.firmware_version = request.firmware_version
    if request.configuration is not None:
        row.configuration = request.configuration.model_dump(mode="json")
    if "metadata" in request.model_fields_set:
        row.device_metadata = request.metadata
    if db.is_modified(row):
        row.updated_at = datetime.now(timezone.utc)
    return device_response(row, live_status)


@router.post("/{device_id}/heartbeat", response_model=Device)
async def heartbeat(
    device_id: UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    if settings.ENVIRONMENT != "development" or not settings.SIMULATION_ENABLED:
        raise HTTPException(404, "Simulation is disabled")
    row, _ = await read_owned_device(db, user, device_id, lock=True)
    if row.device_type != DeviceType.SIMULATED.value or row.vehicle_id is None:
        raise HTTPException(409, "Heartbeat requires a paired simulated device")
    if row.status in PAUSED_STATUSES:
        raise HTTPException(409, "Device heartbeats are paused")
    row.last_heartbeat_at = row.updated_at = datetime.now(timezone.utc)
    row.status = DeviceStatus.ONLINE.value
    return device_response(row, row.status)
