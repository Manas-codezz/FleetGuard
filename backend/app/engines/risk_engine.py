"""Risk assessment from persisted simulation data."""

from datetime import datetime, timedelta, timezone
from collections import defaultdict
from uuid import UUID

from sqlalchemy import func, select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.geo import distance_m
from app.models.hazard import HazardEvent
from app.models.road import SpeedRecommendationModel
from app.models.v2v import V2VMessageRecord
from app.schemas.risk import NearbyCameraHazard, NearbyV2VHazard, RiskFactor, RiskLevel, SimulationRiskAssessment
from app.schemas.simulation import SimulationMapVehicle
from app.services.v2v_service import RADIO_RANGE_M, active_delivery, received_delivery

VIOLATION_WINDOW_MINUTES = 5
HAZARD_RADIUS_M = 500
V2V_RISK_RADIUS_M = 2 * RADIO_RANGE_M
HAZARD_SCORES = {"low": 25, "medium": 50, "high": 75, "critical": 100}


def risk_level(score: float) -> RiskLevel:
    if score > 70:
        return RiskLevel.DANGER
    if score > 50:
        return RiskLevel.WARNING
    if score > 30:
        return RiskLevel.CAUTION
    return RiskLevel.SAFE


async def assess_simulated_vehicles(
    db: AsyncSession, vehicles: list[SimulationMapVehicle],
) -> list[SimulationRiskAssessment]:
    if not vehicles:
        return []
    now = datetime.now(timezone.utc)
    vehicle_ids = [vehicle.vehicle_id for vehicle in vehicles]
    advice = SpeedRecommendationModel
    counts = dict((await db.execute(
        select(advice.vehicle_id, func.count())
        .where(
            advice.vehicle_id.in_(vehicle_ids),
            advice.source == "simulated",
            advice.created_at.between(now - timedelta(minutes=VIOLATION_WINDOW_MINUTES), now),
            advice.current_speed_kph > advice.recommended_speed_kph,
        )
        .group_by(advice.vehicle_id)
    )).all())
    hazards = (await db.scalars(select(HazardEvent).where(
        HazardEvent.detection_method == "ai_detection",
        HazardEvent.status.in_(["active", "acknowledged"]),
        HazardEvent.expires_at > now,
    ))).all()
    message = V2VMessageRecord
    deliveries = defaultdict(list)
    rows = await db.execute(
        select(message, HazardEvent)
        .join(HazardEvent, HazardEvent.id == message.hazard_event_id)
        .where(
            message.recipient_vehicle_id.in_(vehicle_ids),
            message.message_type == "hazard_alert",
            message.source == "simulated",
            active_delivery(now),
            received_delivery(),
        )
        .order_by(message.created_at, message.id)
    )
    for delivery, hazard in rows:
        deliveries[delivery.recipient_vehicle_id].append((delivery, hazard))
    return [
        score_vehicle(vehicle, counts.get(vehicle.vehicle_id, 0), hazards, now, deliveries[vehicle.vehicle_id])
        for vehicle in vehicles
    ]


def nearby_v2v_hazards(
    vehicle: SimulationMapVehicle, deliveries: list[tuple[V2VMessageRecord, HazardEvent]],
) -> list[NearbyV2VHazard]:
    """Keep one live delivery per hazard even when several peers send it."""
    unique: dict[UUID, NearbyV2VHazard] = {}
    for message, hazard in deliveries:
        if hazard.id in unique:
            continue
        distance = distance_m(vehicle.location, hazard.location)
        if distance <= V2V_RISK_RADIUS_M:
            unique[hazard.id] = NearbyV2VHazard(
                id=hazard.id, hazard_id=hazard.hazard_id, description=hazard.description,
                severity=hazard.severity, status=hazard.status, distance_m=round(distance),
                message_id=message.id, expires_at=min(message.expires_at, hazard.expires_at),
                sender_label=message.payload.get("sender_label") or str(message.sender_vehicle_id),
            )
    return sorted(unique.values(), key=lambda hazard: (
        -HAZARD_SCORES.get(hazard.severity, 0), hazard.distance_m, hazard.hazard_id,
    ))


def score_vehicle(
    vehicle: SimulationMapVehicle, violation_count: int, hazards: list[HazardEvent], now: datetime,
    deliveries: list[tuple[V2VMessageRecord, HazardEvent]],
) -> SimulationRiskAssessment:
    nearby = []
    for hazard in hazards:
        distance = distance_m(vehicle.location, hazard.location)
        if distance <= HAZARD_RADIUS_M:
            nearby.append(NearbyCameraHazard(
                id=hazard.id, hazard_id=hazard.hazard_id, description=hazard.description,
                severity=hazard.severity, status=hazard.status, distance_m=round(distance),
            ))
    nearby.sort(key=lambda hazard: (-HAZARD_SCORES.get(hazard.severity, 0), hazard.distance_m, hazard.hazard_id))
    received = nearby_v2v_hazards(vehicle, deliveries)
    camera_ids = {hazard.id for hazard in nearby}
    v2v_score = max((
        HAZARD_SCORES.get(hazard.severity, 0) * (0.5 if hazard.id in camera_ids else 1)
        for hazard in received
    ), default=0)

    advisory = vehicle.advisory.recommended_speed_kph
    excess = max(0, vehicle.speed_kph - advisory)
    inputs = [
        ("speed", min(100, excess * 2.5), 0.45, "simulated",
         f"{vehicle.speed_kph:g} km/h against a saved advisory of {advisory:g} km/h"),
        ("speed_violations", min(100, violation_count * 20), 0.15, "simulated",
         f"{violation_count} saved violations in the last {VIOLATION_WINDOW_MINUTES} minutes"),
        ("hazard", max((HAZARD_SCORES.get(hazard.severity, 0) for hazard in nearby), default=0),
         0.40, "ai_detection", f"{len(nearby)} open camera hazards within {HAZARD_RADIUS_M} m"),
        ("v2v", v2v_score, 0.15, "v2v",
         f"{len(received)} active V2V hazards within {V2V_RISK_RADIUS_M} m"),
    ]
    factors = [
        RiskFactor(category=category, level=risk_level(value), score=round(value, 1), weight=weight,
                   description=description, source=source)
        for category, value, weight, source, description in inputs
    ]
    score = min(100, round(sum(factor.score * factor.weight for factor in factors), 1))
    actions = []
    if excess:
        actions.append(f"Reduce speed to the saved advisory of {advisory:g} km/h.")
    if nearby:
        actions.append("Check the nearby camera hazards on the Live Map.")
    if received:
        actions.append("Review the received V2V hazards on the Live Map.")
    return SimulationRiskAssessment(
        vehicle_id=vehicle.vehicle_id, vehicle=vehicle, location=vehicle.location,
        overall_risk_level=risk_level(score), risk_score=score, factors=factors,
        assessed_at=now, valid_until=now + timedelta(seconds=30), recommended_actions=actions,
        recent_violation_count=violation_count, violation_window_minutes=VIOLATION_WINDOW_MINUTES,
        camera_hazard_radius_m=HAZARD_RADIUS_M, nearby_camera_hazards=nearby, nearby_v2v_hazards=received,
    )
