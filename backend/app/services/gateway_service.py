"""Process provisioned radio events and queue their outbound alerts."""

from datetime import datetime, timedelta, timezone
from hashlib import sha256
from uuid import UUID, uuid4

from fastapi import HTTPException
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.engines.speed_engine import SpeedContext, calculate_and_store_recommendation
from app.models.device import DeviceRecord
from app.models.gateway import GatewayCredential, GatewayDelivery, GatewayEventRecord
from app.models.hazard import HazardEvent
from app.models.telemetry import VehicleTelemetry
from app.models.v2v import V2VMessageRecord
from app.models.vehicle import Vehicle
from app.schemas.device import DeviceType
from app.schemas.gateway import DeliveryAck, GatewayEvent, GatewayReceipt, HazardEvent as HazardRadioEvent
from app.schemas.gateway import PendingRadioAlert, TelemetryEvent
from app.schemas.simulation import VehiclePosition
from app.services.device_service import HEARTBEAT_TIMEOUT, PAUSED_STATUSES
from app.services.risk_history import lock_risk_vehicles, record_risk_assessments
from app.services.v2v_service import ALERT_LIFETIME, TELEMETRY_MAX_AGE, active_delivery, deliver_hazard, nearby_vehicles

NODE_TYPES = {DeviceType.SIMULATED.value, DeviceType.ESP32_VEHICLE_A.value, DeviceType.ESP32_VEHICLE_B.value}
CLOCK_SKEW = timedelta(seconds=5)


def token_hash(value: str) -> str:
    return sha256(value.encode()).hexdigest()


def pulse(device: DeviceRecord, timestamp: datetime) -> None:
    if device.last_heartbeat_at is None or device.last_heartbeat_at < timestamp:
        device.last_heartbeat_at = timestamp
        device.updated_at = datetime.now(timezone.utc)
        if device.status not in PAUSED_STATUSES:
            device.status = "online"


async def enrolled_nodes(db: AsyncSession, credential: GatewayCredential, owner_id: UUID) -> dict[UUID, DeviceRecord]:
    ids = [UUID(value) for value in credential.nodes.values()]
    return {node.id: node for node in await db.scalars(
        select(DeviceRecord).join(Vehicle, Vehicle.id == DeviceRecord.vehicle_id).where(
            DeviceRecord.id.in_(ids), DeviceRecord.owner_id == owner_id, Vehicle.owner_id == owner_id,
            Vehicle.status == "active", DeviceRecord.device_type.in_(NODE_TYPES),
            DeviceRecord.status.not_in(PAUSED_STATUSES),
        ).execution_options(populate_existing=True)
    )}


async def store_telemetry(
    db: AsyncSession, node: DeviceRecord, event: TelemetryEvent, timestamp: datetime,
) -> VehicleTelemetry:
    simulated = node.device_type == DeviceType.SIMULATED.value
    vehicle = await db.get(Vehicle, node.vehicle_id)
    location = event.location.model_dump(mode="json")
    record = VehicleTelemetry(
        id=uuid4(), vehicle_id=vehicle.id, timestamp=timestamp, location=location,
        speed_kph=event.speed_kph, heading=event.heading,
        acceleration=event.acceleration.model_dump() if event.acceleration else None,
        source="simulated" if simulated else "hardware", is_simulated=simulated,
    )
    db.add(record)
    if vehicle.last_seen_at is None or vehicle.last_seen_at < timestamp:
        vehicle.last_seen_at = timestamp
        vehicle.last_known_location = location
    if simulated:
        existing = await db.scalar(select(VehicleTelemetry.id).where(
            VehicleTelemetry.vehicle_id == vehicle.id, VehicleTelemetry.timestamp == timestamp,
        ).limit(1))
        if existing is not None:
            raise HTTPException(409, "A telemetry sample already exists at that timestamp")
        await calculate_and_store_recommendation(db, SpeedContext(
            vehicle_id=vehicle.id, location=location, current_speed_kph=event.speed_kph,
            db_session=db, traffic_density="free_flow",
        ), source="simulated", timestamp=timestamp)
    await db.flush()
    return record


async def radio_positions(
    db: AsyncSession, gateway_id: UUID, nodes: dict[UUID, DeviceRecord], now: datetime,
) -> dict[UUID, VehiclePosition]:
    event = GatewayEventRecord
    telemetry = VehicleTelemetry
    latest = (
        select(event.device_id, telemetry)
        .join(telemetry, telemetry.id == event.telemetry_id)
        .where(event.gateway_id == gateway_id, event.device_id.in_(nodes))
        .distinct(event.device_id)
        .order_by(event.device_id, telemetry.timestamp.desc(), telemetry.id.desc())
    )
    positions = {}
    for node_id, reading in await db.execute(latest):
        node = nodes[node_id]
        if reading.vehicle_id != node.vehicle_id or node.last_heartbeat_at is None:
            continue
        if node.last_heartbeat_at <= now - HEARTBEAT_TIMEOUT:
            continue
        vehicle = await db.get(Vehicle, reading.vehicle_id)
        label = vehicle.vehicle_id
        if label.startswith(f"SIM-{vehicle.owner_id.hex}-"):
            label = f"SIM-{label.rsplit('-', 1)[-1]}"
        positions[node_id] = VehiclePosition(
            vehicle_id=reading.vehicle_id, label=label, timestamp=reading.timestamp,
            location=reading.location, speed_kph=reading.speed_kph, heading=reading.heading,
        )
    return positions


async def queue_hazard(
    db: AsyncSession, credential: GatewayCredential, sender: DeviceRecord,
    nodes: dict[UUID, DeviceRecord], hazard_id: UUID, now: datetime, captured_at: datetime,
) -> int:
    positions = await radio_positions(db, credential.id, nodes, now)
    origin = positions.get(sender.id)
    if origin is None or origin.timestamp < now - TELEMETRY_MAX_AGE:
        raise HTTPException(409, "Sender needs recent gateway telemetry and a heartbeat")
    simulated = sender.device_type == DeviceType.SIMULATED.value
    peers = [position for node_id, position in positions.items()
             if (nodes[node_id].device_type == DeviceType.SIMULATED.value) == simulated]
    records, sent = await deliver_hazard(
        db, origin, nearby_vehicles(origin, peers, now), hazard_id, now,
        source="simulated" if simulated else "hardware", gateway_id=credential.id,
        expires_at=captured_at + ALERT_LIFETIME,
    )
    if records:
        node_by_vehicle = {node.vehicle_id: node.id for node in nodes.values()}
        await db.execute(insert(GatewayDelivery).values([
            {"message_id": record.id, "gateway_id": credential.id,
             "device_id": node_by_vehicle[record.recipient_vehicle_id]}
            for record in records
        ]).on_conflict_do_nothing(index_elements=[GatewayDelivery.message_id]))
    return sent


async def duplicate_receipt(
    db: AsyncSession, node_id: UUID, event_id: UUID, gateway_id: UUID, fingerprint: str,
) -> GatewayReceipt | None:
    receipt = await db.get(GatewayEventRecord, (node_id, event_id))
    if receipt is None:
        return None
    if receipt.gateway_id != gateway_id or receipt.fingerprint != fingerprint:
        raise HTTPException(409, "Radio event ID was reused")
    return GatewayReceipt.model_validate(receipt.result).model_copy(update={"duplicate": True})


async def handle_radio_event(
    db: AsyncSession, credential: GatewayCredential, gateway: DeviceRecord, request: GatewayEvent,
) -> GatewayReceipt:
    raw_id = credential.nodes.get(request.mac)
    if raw_id is None:
        raise HTTPException(404, "Radio peer is not enrolled")
    node_id = UUID(raw_id)
    fingerprint = token_hash(request.model_dump_json())
    now = datetime.now(timezone.utc)
    receipt = await duplicate_receipt(db, node_id, request.event_id, gateway.id, fingerprint)
    if receipt is not None:
        return receipt
    if not now - timedelta(seconds=60) <= request.timestamp <= now + CLOCK_SKEW:
        raise HTTPException(422, "Radio event timestamp is outside the accepted window")

    payload = request.event
    nodes = await enrolled_nodes(db, credential, gateway.owner_id)
    if node_id not in nodes:
        raise HTTPException(409, "Radio peer needs an active paired vehicle")
    if isinstance(payload, HazardRadioEvent):
        # Hazard lifecycle writes lock the hazard before any associated vehicles.
        hazard = await db.scalar(select(HazardEvent.id).where(
            HazardEvent.id == payload.hazard_id,
        ).with_for_update(read=True))
        if hazard is None:
            raise HTTPException(404, "Hazard not found")
    ids = sorted({node.vehicle_id for node in nodes.values()})
    await lock_risk_vehicles(db, ids)
    await db.execute(select(DeviceRecord.id).where(DeviceRecord.id.in_(nodes)).order_by(DeviceRecord.id).with_for_update())
    receipt = await duplicate_receipt(db, node_id, request.event_id, gateway.id, fingerprint)
    if receipt is not None:
        return receipt
    current = await enrolled_nodes(db, credential, gateway.owner_id)
    if node_id not in current or any(node.vehicle_id not in ids for node in current.values()):
        raise HTTPException(409, "Radio pairings changed; retry the event")
    if len({node.vehicle_id for node in current.values()}) != len(current):
        raise HTTPException(409, "Each gateway radio must be paired to a distinct vehicle")
    node = current[node_id]
    timestamp = min(request.timestamp, now)
    pulse(node, timestamp)
    pulse(gateway, now)
    result = GatewayReceipt(event_id=request.event_id)
    if isinstance(payload, TelemetryEvent):
        record = await store_telemetry(db, node, payload, timestamp)
        result.telemetry_id = record.id
        if record.is_simulated:
            await record_risk_assessments(db, [record.vehicle_id])
    elif isinstance(payload, HazardRadioEvent):
        result.queued = await queue_hazard(db, credential, node, current, payload.hazard_id, now, timestamp)
    elif isinstance(payload, DeliveryAck):
        delivery = await db.get(GatewayDelivery, payload.message_id)
        message = await db.get(V2VMessageRecord, payload.message_id)
        if (delivery is None or message is None or delivery.gateway_id != gateway.id or delivery.device_id != node.id
                or message.recipient_vehicle_id != node.vehicle_id):
            raise HTTPException(404, "Radio delivery not found")
        if delivery.acknowledged_at is None:
            if not message.created_at - CLOCK_SKEW <= timestamp < message.expires_at:
                raise HTTPException(409, "Radio acknowledgment is outside the delivery window")
            delivery.acknowledged_at = now
            await db.flush()
            if message.source == "simulated":
                await record_risk_assessments(db, [message.recipient_vehicle_id])
        result.acknowledged = True
    db.add(GatewayEventRecord(
        device_id=node_id, gateway_id=gateway.id, event_id=request.event_id, fingerprint=fingerprint,
        telemetry_id=result.telemetry_id, recorded_at=now, result=result.model_dump(mode="json"),
    ))
    return result


async def pending_radio_alerts(
    db: AsyncSession, credential: GatewayCredential, gateway: DeviceRecord,
) -> list[PendingRadioAlert]:
    macs = {UUID(node_id): mac for mac, node_id in credential.nodes.items()}
    nodes = await enrolled_nodes(db, credential, gateway.owner_id)
    now = datetime.now(timezone.utc)
    pulse(gateway, now)
    message = V2VMessageRecord
    rows = await db.execute(
        select(GatewayDelivery, message).join(message, message.id == GatewayDelivery.message_id)
        .join(DeviceRecord, DeviceRecord.id == GatewayDelivery.device_id)
        .where(
            GatewayDelivery.gateway_id == gateway.id, GatewayDelivery.acknowledged_at.is_(None),
            GatewayDelivery.device_id.in_(nodes),
            message.recipient_vehicle_id == DeviceRecord.vehicle_id, active_delivery(now),
        ).order_by(message.created_at, message.id).limit(50)
    )
    return [PendingRadioAlert(
        mac=macs[delivery.device_id], message_id=record.id, hazard_id=record.hazard_event_id,
        location=record.payload["hazard_location"], severity=record.payload["hazard_severity"],
        expires_at=record.expires_at,
    ) for delivery, record in rows]
