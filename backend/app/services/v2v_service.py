"""One-hop hazard delivery used by the simulator and gateway."""

from datetime import datetime, timedelta
from typing import TypeVar
from uuid import NAMESPACE_URL, UUID, uuid4, uuid5

from fastapi import HTTPException
from sqlalchemy import and_, select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.geo import distance_m
from app.models.gateway import GatewayDelivery
from app.models.hazard import HazardEvent
from app.models.v2v import V2VMessageRecord
from app.schemas.simulation import VehiclePosition
from app.schemas.v2v import V2VMessage

RADIO_RANGE_M = 500
TELEMETRY_MAX_AGE = timedelta(seconds=30)
ALERT_LIFETIME = timedelta(seconds=60)
Position = TypeVar("Position", bound=VehiclePosition)


def open_hazard_filters(now: datetime) -> tuple:
    return HazardEvent.status.in_(("active", "acknowledged")), HazardEvent.expires_at > now


def active_delivery(now: datetime):
    message = V2VMessageRecord
    open_hazards = select(HazardEvent.id).where(*open_hazard_filters(now))
    return and_(
        message.created_at <= now, message.expires_at > now,
        message.hazard_event_id.in_(open_hazards),
    )


def received_delivery():
    """Software deliveries are immediate; gateway deliveries need a radio ACK."""
    return ~select(GatewayDelivery.message_id).where(
        GatewayDelivery.message_id == V2VMessageRecord.id,
        GatewayDelivery.acknowledged_at.is_(None),
    ).exists()


def nearby_vehicles(
    sender: VehiclePosition, vehicles: list[Position],
    now: datetime,
) -> list[tuple[Position, float]]:
    neighbors = []
    for vehicle in vehicles:
        if vehicle.vehicle_id == sender.vehicle_id or now - vehicle.timestamp > TELEMETRY_MAX_AGE:
            continue
        distance = distance_m(sender.location, vehicle.location)
        if distance <= RADIO_RANGE_M:
            neighbors.append((vehicle, distance))
    return sorted(neighbors, key=lambda peer: peer[1])


async def deliver_hazard(
    db: AsyncSession, sender: VehiclePosition,
    peers: list[tuple[Position, float]], hazard_id: UUID, now: datetime,
    *, source: str = "simulated", gateway_id: UUID | None = None, expires_at: datetime | None = None,
) -> tuple[list[V2VMessageRecord], int]:
    hazard = await db.scalar(
        select(HazardEvent).where(
            HazardEvent.id == hazard_id, *open_hazard_filters(now),
        ).with_for_update(read=True)
    )
    if hazard is None or distance_m(sender.location, hazard.location) > RADIO_RANGE_M:
        raise HTTPException(404, "No open hazard within sharing range")

    if not peers:
        return [], 0
    priority = {"critical": "critical", "high": "high", "medium": "normal", "low": "low"}[hazard.severity]
    rows = []
    for peer, distance in peers:
        address = f"fleetguard:v2v:{hazard.id}:{sender.vehicle_id}:{peer.vehicle_id}"
        delivery_id = uuid5(NAMESPACE_URL, f"{address}:{gateway_id}" if gateway_id else address)
        rows.append({
            "id": uuid4(), "message_id": f"V2V-{delivery_id.hex}", "message_type": "hazard_alert",
            "sender_vehicle_id": sender.vehicle_id, "recipient_vehicle_id": peer.vehicle_id,
            "location": sender.location, "hazard_event_id": hazard.id, "priority": priority,
            "source": source, "ttl": 1, "hop_count": 1, "is_encrypted": False,
            "created_at": now, "expires_at": min(expires_at or now + ALERT_LIFETIME, hazard.expires_at),
            "payload": {
                "hazard_id": hazard.hazard_id, "hazard_location": hazard.location,
                "hazard_type": hazard.type, "hazard_description": hazard.description,
                "hazard_severity": hazard.severity, "speed_kph": sender.speed_kph, "heading": sender.heading,
                "sender_label": sender.label, "recipient_label": peer.label, "distance_m": round(distance),
                "transport": "esp_now_gateway" if gateway_id else "simulation",
            },
        })
    record = V2VMessageRecord
    statement = insert(record).values(rows).on_conflict_do_nothing(
        index_elements=[record.message_id],
    ).returning(record.message_id)
    sent = len(list(await db.scalars(statement)))
    delivered = await db.scalars(select(record).where(
        record.message_id.in_([row["message_id"] for row in rows]),
    ).order_by(record.message_id))
    return list(delivered), sent


def message_response(record: V2VMessageRecord, active: bool) -> V2VMessage:
    return V2VMessage.model_validate(record).model_copy(update={"is_active": active})
