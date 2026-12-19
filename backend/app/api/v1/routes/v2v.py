"""Authenticated simulation hazard sharing and message history."""

from datetime import datetime, timezone
from typing import Literal
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import and_, func, or_, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.routes.auth import get_current_active_user
from app.api.v1.routes.simulation import Simulation, get_simulation
from app.core.database import get_db
from app.core.geo import distance_m
from app.models.hazard import HazardEvent
from app.models.user import User
from app.models.v2v import V2VMessageRecord
from app.models.vehicle import Vehicle
from app.schemas.v2v import (
    DirectHazardMessage, HazardBroadcast, HazardBroadcastResult, ShareableHazard,
    SimulationV2VContext, V2VMessage, V2VMessageListResponse, V2VMessageType,
    V2VPeer, V2VPriority,
)
from app.services.simulation_snapshot import read_saved_simulation_snapshot
from app.services.risk_history import lock_risk_vehicles, record_risk_assessments
from app.services.v2v_service import (
    RADIO_RANGE_M, TELEMETRY_MAX_AGE, active_delivery, deliver_hazard, message_response, nearby_vehicles,
    open_hazard_filters, received_delivery,
)

router = APIRouter()
message = V2VMessageRecord


def visible_messages(user: User):
    owned = select(Vehicle.id).where(Vehicle.owner_id == user.id)
    return or_(message.sender_vehicle_id.in_(owned), and_(message.recipient_vehicle_id.in_(owned), received_delivery()))


@router.get("/messages", response_model=V2VMessageListResponse)
async def list_v2v_messages(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    message_type: str | None = None,
    vehicle_id: UUID | None = None,
    direction: Literal["all", "sent", "received"] = "all",
    active_only: bool = False,
    start_time: datetime | None = None,
    end_time: datetime | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    filters = [visible_messages(user)]
    active = active_delivery(datetime.now(timezone.utc))
    if vehicle_id is not None:
        vehicle = await db.get(Vehicle, vehicle_id)
        if vehicle is None or vehicle.owner_id != user.id:
            raise HTTPException(404, "Vehicle not found")
        sent = message.sender_vehicle_id == vehicle_id
        received = and_(message.recipient_vehicle_id == vehicle_id, received_delivery())
        filters.append({"all": or_(sent, received), "sent": sent, "received": received}[direction])
    elif direction != "all":
        raise HTTPException(422, "Select a vehicle to filter by direction")
    if message_type:
        filters.append(message.message_type == message_type)
    if active_only:
        filters.append(active)
    if start_time:
        filters.append(message.created_at >= start_time)
    if end_time:
        filters.append(message.created_at <= end_time)
    count = await db.scalar(select(func.count()).select_from(message).where(*filters))
    rows = await db.execute(
        select(message, active).where(*filters).order_by(message.created_at.desc(), message.id.desc())
        .offset((page - 1) * page_size).limit(page_size)
    )
    return V2VMessageListResponse(
        data=[message_response(record, bool(is_active)) for record, is_active in rows],
        total=count, page=page, page_size=page_size, total_pages=(count + page_size - 1) // page_size,
    )


@router.get("/messages/{message_id}", response_model=V2VMessage)
async def get_v2v_message(
    message_id: UUID,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    result = (await db.execute(
        select(message, active_delivery(datetime.now(timezone.utc)))
        .where(message.id == message_id, visible_messages(user))
    )).one_or_none()
    if result is None:
        raise HTTPException(404, "V2V message not found")
    record, active = result
    return message_response(record, bool(active))


async def share_context(db: AsyncSession, sim: Simulation, sender_vehicle_id: UUID):
    if not sim.vehicles:
        raise HTTPException(409, "Start the simulation before sharing alerts")
    vehicle_ids = [vehicle.vehicle_id for vehicle in sim.vehicles]
    if sender_vehicle_id not in vehicle_ids:
        raise HTTPException(404, "Simulated vehicle not found")
    vehicles = await read_saved_simulation_snapshot(db, vehicle_ids)
    now = datetime.now(timezone.utc)
    sender = next((vehicle for vehicle in vehicles if vehicle.vehicle_id == sender_vehicle_id), None)
    if sender is None or now - sender.timestamp > TELEMETRY_MAX_AGE:
        raise HTTPException(409, "Wait for fresh simulated telemetry")
    return now, sender, nearby_vehicles(sender, vehicles, now)


@router.get("/simulation/context/{vehicle_id}", response_model=SimulationV2VContext)
async def get_simulation_v2v_context(
    vehicle_id: UUID,
    db: AsyncSession = Depends(get_db),
    sim: Simulation = Depends(get_simulation),
):
    now, sender, peers = await share_context(db, sim, vehicle_id)
    hazards = await db.scalars(
        select(HazardEvent).where(*open_hazard_filters(now)).order_by(HazardEvent.created_at.desc())
    )
    shareable = []
    for hazard in hazards:
        meters = distance_m(sender.location, hazard.location)
        if meters <= RADIO_RANGE_M:
            shareable.append(ShareableHazard(
                id=hazard.id, hazard_id=hazard.hazard_id, description=hazard.description,
                severity=hazard.severity, distance_m=round(meters),
            ))
    return SimulationV2VContext(
        location=sender.location, range_m=RADIO_RANGE_M,
        peers=[V2VPeer(vehicle_id=peer.vehicle_id, label=peer.label, distance_m=round(meters))
               for peer, meters in peers],
        hazards=shareable,
    )


@router.post("/messages", response_model=V2VMessage)
async def send_v2v_message(
    request: DirectHazardMessage,
    db: AsyncSession = Depends(get_db),
    sim: Simulation = Depends(get_simulation),
):
    async with sim.lock:
        now, sender, nearby = await share_context(db, sim, request.sender_vehicle_id)
        peers = [(peer, meters) for peer, meters in nearby if peer.vehicle_id == request.recipient_vehicle_id]
        if not peers:
            raise HTTPException(409, "Recipient is outside the active sharing range")
        records, sent = await deliver_hazard(db, sender, peers, request.hazard_id, now)
        record, = records
        if sent:
            await record_risk_assessments(db, await lock_risk_vehicles(db, [request.recipient_vehicle_id]))
        await db.commit()
        return message_response(record, record.expires_at > now)


@router.post("/broadcast", response_model=HazardBroadcastResult)
async def broadcast_v2v_message(
    request: HazardBroadcast,
    db: AsyncSession = Depends(get_db),
    sim: Simulation = Depends(get_simulation),
):
    async with sim.lock:
        now, sender, peers = await share_context(db, sim, request.sender_vehicle_id)
        records, sent = await deliver_hazard(db, sender, peers, request.hazard_id, now)
        if sent:
            await record_risk_assessments(db, await lock_risk_vehicles(
                db, [peer.vehicle_id for peer, _ in peers],
            ))
        await db.commit()
        return HazardBroadcastResult(sent=sent, already_delivered=len(records) - sent)


@router.get("/message-types", response_model=list[str])
async def list_message_types():
    return [kind.value for kind in V2VMessageType]


@router.get("/priorities", response_model=list[str])
async def list_priorities():
    return [priority.value for priority in V2VPriority]
