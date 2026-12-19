"""Authenticated camera uploads and owner-scoped latest-frame previews."""

from datetime import datetime, timedelta, timezone
from typing import Annotated
from uuid import UUID

from fastapi import APIRouter, BackgroundTasks, Depends, HTTPException, Request, Response
from fastapi.security import HTTPAuthorizationCredentials
from pydantic import AwareDatetime, BaseModel
from sqlalchemy import and_, select
from sqlalchemy.ext.asyncio import AsyncSession
from sqlalchemy.orm import undefer
from starlette.concurrency import run_in_threadpool

from app.api.v1.routes.auth import get_current_active_user
from app.api.v1.routes.gateway import CAMERA_TYPE, gateway_bearer, resolve_gateway
from app.core.database import get_db
from app.models.device import DeviceRecord
from app.models.gateway import GatewayCameraFrame
from app.models.user import User
from app.models.vehicle import Vehicle
from app.schemas.gateway import MacAddress
from app.services.device_service import PAUSED_STATUSES
from app.services.gateway_camera import (
    FEED_TIMEOUT, MAX_JPEG_BYTES, camera_source, decode_frame, process_frame, refresh_camera_risk,
)
from app.services.gateway_service import CLOCK_SKEW, pulse

router = APIRouter()
DB = Annotated[AsyncSession, Depends(get_db)]
Owner = Annotated[User, Depends(get_current_active_user)]
GatewayBearer = Annotated[HTTPAuthorizationCredentials | None, Depends(gateway_bearer)]


class CameraFeed(BaseModel):
    device_id: UUID
    device_label: str
    vehicle_id: UUID
    vehicle_label: str
    source: str
    status: str
    capture_id: UUID | None
    captured_at: datetime | None
    received_at: datetime | None
    analysis_status: str
    last_detection_id: UUID | None


@router.post("/camera/frames", status_code=201)
async def upload_frame(
    request: Request, background: BackgroundTasks, mac: MacAddress, capture_id: UUID, captured_at: AwareDatetime,
    db: DB, bearer: GatewayBearer,
):
    credential, gateway = await resolve_gateway(bearer, db)
    node_id = credential.nodes.get(mac)
    if node_id is None:
        raise HTTPException(404, "Camera is not enrolled")
    if request.headers.get("content-type", "").split(";")[0].strip().lower() != "image/jpeg":
        raise HTTPException(415, "Send a binary JPEG with Content-Type image/jpeg")
    jpeg = bytearray()
    async for chunk in request.stream():
        if len(jpeg) + len(chunk) > MAX_JPEG_BYTES:
            raise HTTPException(413, "Frame must be at most 512 KiB")
        jpeg.extend(chunk)
    received_at = datetime.now(timezone.utc)
    if not received_at - timedelta(seconds=30) <= captured_at <= received_at + CLOCK_SKEW:
        raise HTTPException(422, "Frame timestamp is outside the accepted window")
    pairing = select(Vehicle.id).join(DeviceRecord, DeviceRecord.vehicle_id == Vehicle.id).where(
        DeviceRecord.id == UUID(node_id), DeviceRecord.owner_id == gateway.owner_id,
        DeviceRecord.device_type == CAMERA_TYPE, DeviceRecord.status.not_in(PAUSED_STATUSES),
        Vehicle.owner_id == gateway.owner_id, Vehicle.status == "active",
    )
    vehicle_id = await db.scalar(pairing.with_for_update(of=Vehicle, read=True, key_share=True))
    camera = await db.scalar(select(DeviceRecord).where(
        DeviceRecord.id == UUID(node_id), DeviceRecord.vehicle_id == vehicle_id,
        DeviceRecord.owner_id == gateway.owner_id, DeviceRecord.device_type == CAMERA_TYPE,
        DeviceRecord.status.not_in(PAUSED_STATUSES),
    ).with_for_update()) if vehicle_id is not None else None
    if camera is None:
        raise HTTPException(409, "Camera needs an active paired vehicle")
    existing = await db.get(GatewayCameraFrame, camera.id, options=[undefer(GatewayCameraFrame.jpeg)])
    current = existing if existing and existing.vehicle_id == camera.vehicle_id else None
    if current is not None:
        if capture_id == current.capture_id:
            if captured_at != current.captured_at or jpeg != current.jpeg:
                raise HTTPException(409, "Capture ID was reused with different frame data")
            return {"capture_id": capture_id, "duplicate": True}
        if captured_at <= current.captured_at:
            raise HTTPException(409, "Frame is older than the current preview")
        if received_at - current.received_at < timedelta(milliseconds=500):
            raise HTTPException(429, "Camera can publish up to two frames per second", headers={"Retry-After": "1"})
    try:
        image = await run_in_threadpool(decode_frame, bytes(jpeg))
    except ImportError as error:
        raise HTTPException(503, "Install the AI engine dependencies to receive camera frames") from error
    except ValueError as error:
        raise HTTPException(422, str(error)) from error
    snapshot = existing if existing is not None else GatewayCameraFrame(device_id=camera.id)
    if current is None:
        snapshot.last_analysis_at = None
        snapshot.last_detection_id = None
        snapshot.analysis_status = "waiting"
    snapshot.vehicle_id = camera.vehicle_id
    snapshot.capture_id = capture_id
    snapshot.captured_at = captured_at
    snapshot.received_at = received_at
    snapshot.jpeg = bytes(jpeg)
    db.add(snapshot)
    pulse(camera, received_at)
    locations = await process_frame(db, camera, snapshot, image)
    await db.commit()
    if locations:
        background.add_task(refresh_camera_risk, locations)
    return {"capture_id": capture_id, "duplicate": False}


def paired_cameras(owner_id: UUID):
    return (
        select(DeviceRecord, Vehicle, GatewayCameraFrame)
        .join(Vehicle, Vehicle.id == DeviceRecord.vehicle_id)
        .outerjoin(GatewayCameraFrame, and_(
            GatewayCameraFrame.device_id == DeviceRecord.id, GatewayCameraFrame.vehicle_id == Vehicle.id,
        ))
        .where(DeviceRecord.owner_id == owner_id, Vehicle.owner_id == owner_id,
               DeviceRecord.device_type == CAMERA_TYPE, Vehicle.status == "active")
    )


@router.get("/camera/feeds", response_model=list[CameraFeed])
async def camera_feeds(db: DB, owner: Owner):
    now = datetime.now(timezone.utc)
    rows = await db.execute(paired_cameras(owner.id).order_by(DeviceRecord.device_id))
    feeds = []
    for camera, vehicle, snapshot in rows:
        if camera.status in PAUSED_STATUSES:
            status = "paused"
        elif snapshot is None:
            status = "waiting"
        else:
            status = "live" if now - snapshot.received_at < FEED_TIMEOUT else "offline"
        feeds.append(CameraFeed(
            device_id=camera.id, device_label=camera.device_id, vehicle_id=vehicle.id,
            vehicle_label=vehicle.vehicle_id, source=camera_source(camera).value, status=status,
            capture_id=snapshot.capture_id if snapshot else None,
            captured_at=snapshot.captured_at if snapshot else None,
            received_at=snapshot.received_at if snapshot else None,
            analysis_status=snapshot.analysis_status if snapshot else "waiting",
            last_detection_id=snapshot.last_detection_id if snapshot else None,
        ))
    return feeds


@router.get("/camera/feeds/{device_id}/frame")
async def camera_frame(device_id: UUID, capture_id: UUID, db: DB, owner: Owner):
    row = (await db.execute(
        paired_cameras(owner.id).options(undefer(GatewayCameraFrame.jpeg)).where(
            DeviceRecord.id == device_id, GatewayCameraFrame.capture_id == capture_id,
        )
    )).one_or_none()
    if row is None:
        raise HTTPException(404, "Camera frame not found")
    return Response(row[2].jpeg, media_type="image/jpeg", headers={
        "Cache-Control": "private, no-store", "X-Content-Type-Options": "nosniff",
    })
