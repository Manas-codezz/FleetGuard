"""Gateway provisioning and radio event transport."""

from secrets import token_urlsafe
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from fastapi.security import HTTPAuthorizationCredentials, HTTPBearer
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.routes.auth import get_current_active_user
from app.core.database import get_db
from app.models.device import DeviceRecord
from app.models.gateway import GatewayCredential
from app.models.user import User
from app.models.vehicle import Vehicle
from app.schemas.device import DeviceType
from app.schemas.gateway import GatewayEvent, GatewayKey, GatewayNodes, GatewayReceipt, PendingRadioAlert
from app.services.device_service import PAUSED_STATUSES
from app.services.gateway_service import NODE_TYPES, handle_radio_event, pending_radio_alerts, token_hash

router = APIRouter()
gateway_bearer = HTTPBearer(auto_error=False, scheme_name="GatewayToken")
CAMERA_TYPE = DeviceType.ESP32_CAM.value


@router.put("/{gateway_id}/credentials", response_model=GatewayKey)
async def provision_gateway(
    gateway_id: UUID, request: GatewayNodes,
    db: AsyncSession = Depends(get_db), user: User = Depends(get_current_active_user),
):
    gateway = await db.get(DeviceRecord, gateway_id)
    if gateway is None or gateway.owner_id != user.id or gateway.device_type != DeviceType.GATEWAY.value:
        raise HTTPException(404, "Gateway not found")
    node_ids = set(request.nodes.values())
    if len(node_ids) != len(request.nodes):
        raise HTTPException(422, "Assign each device a single radio address")
    nodes = (await db.scalars(select(DeviceRecord).join(Vehicle, Vehicle.id == DeviceRecord.vehicle_id).where(
        DeviceRecord.id.in_(node_ids), DeviceRecord.owner_id == user.id,
        Vehicle.owner_id == user.id, Vehicle.status == "active", DeviceRecord.device_type.in_(NODE_TYPES | {CAMERA_TYPE}),
    ))).all()
    radios = [node for node in nodes if node.device_type in NODE_TYPES]
    if len(nodes) != len(node_ids) or len({node.vehicle_id for node in radios}) != len(radios):
        raise HTTPException(422, "Enroll owned paired cameras or radios with distinct active vehicles")
    key = token_urlsafe(32)
    values = {"token_hash": token_hash(key), "nodes": {mac: str(node) for mac, node in request.nodes.items()}}
    await db.execute(insert(GatewayCredential).values(id=gateway_id, **values).on_conflict_do_update(
        index_elements=[GatewayCredential.id], set_=values,
    ))
    return GatewayKey(token=key)


async def authenticate_gateway(
    bearer: HTTPAuthorizationCredentials | None = Depends(gateway_bearer),
    db: AsyncSession = Depends(get_db),
) -> tuple[GatewayCredential, DeviceRecord]:
    return await resolve_gateway(bearer, db, lock=True)


async def resolve_gateway(
    bearer: HTTPAuthorizationCredentials | None, db: AsyncSession, *, lock: bool = False,
) -> tuple[GatewayCredential, DeviceRecord]:
    if bearer is None or len(bearer.credentials) > 128:
        raise HTTPException(401, "Gateway credentials required", headers={"WWW-Authenticate": "Bearer"})
    query = (
        select(GatewayCredential, DeviceRecord)
        .join(DeviceRecord, DeviceRecord.id == GatewayCredential.id)
        .join(User, User.id == DeviceRecord.owner_id)
        .where(
            GatewayCredential.token_hash == token_hash(bearer.credentials), User.is_active.is_(True),
            DeviceRecord.device_type == DeviceType.GATEWAY.value, DeviceRecord.status.not_in(PAUSED_STATUSES),
        )
    )
    if lock:
        query = query.with_for_update(of=GatewayCredential)
    pair = (await db.execute(query)).one_or_none()
    if pair is None:
        raise HTTPException(401, "Invalid gateway credentials", headers={"WWW-Authenticate": "Bearer"})
    return pair


@router.post("/events", response_model=GatewayReceipt)
async def radio_event(
    request: GatewayEvent, db: AsyncSession = Depends(get_db), gateway=Depends(authenticate_gateway),
):
    return await handle_radio_event(db, *gateway, request)


@router.get("/outbox", response_model=list[PendingRadioAlert])
async def radio_outbox(db: AsyncSession = Depends(get_db), gateway=Depends(authenticate_gateway)):
    return await pending_radio_alerts(db, *gateway)
