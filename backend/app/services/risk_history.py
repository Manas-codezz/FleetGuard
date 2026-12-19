"""Record changed assessments and choose at most one alert per change."""

from datetime import datetime, timedelta, timezone
from uuid import UUID, uuid4

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.geo import distance_m
from app.engines.risk_engine import HAZARD_RADIUS_M, assess_simulated_vehicles
from app.models.risk import RiskAssessmentRecord
from app.models.v2v import V2VMessageRecord
from app.models.vehicle import Vehicle
from app.schemas.risk import DriverRiskAlert, SavedRiskAssessment, SimulationRiskAssessment
from app.services.simulation_snapshot import read_saved_simulation_snapshot

ALERT_LIFETIME = timedelta(seconds=60)
ALERT_TELEMETRY_MAX_AGE = timedelta(seconds=60)
SPEED_ESCALATION_COOLDOWN = timedelta(seconds=60)


async def lock_risk_vehicles(db: AsyncSession, vehicle_ids: list[UUID]) -> list[UUID]:
    if not vehicle_ids:
        return []
    return list(await db.scalars(
        select(Vehicle.id).where(Vehicle.id.in_(vehicle_ids)).order_by(Vehicle.id).with_for_update()
    ))


def saved_assessment(record: RiskAssessmentRecord) -> SavedRiskAssessment:
    return SavedRiskAssessment.model_validate(record.assessment)


def assessment_inputs(assessment: SimulationRiskAssessment) -> tuple:
    return (
        assessment.vehicle.advisory.id,
        assessment.recent_violation_count,
        assessment.nearby_camera_hazards,
        assessment.nearby_v2v_hazards,
        tuple((factor.category, factor.score) for factor in assessment.factors),
        assessment.risk_score,
    )


def choose_alert(
    current: SimulationRiskAssessment, previous: SavedRiskAssessment | None,
    previously_alerted: set[str],
) -> DriverRiskAlert | None:
    if current.assessed_at - current.vehicle.timestamp > ALERT_TELEMETRY_MAX_AGE:
        return None
    expires_at = current.assessed_at + ALERT_LIFETIME
    previous_v2v_ids = {hazard.id for hazard in previous.nearby_v2v_hazards} if previous else set()
    received = next((
        hazard for hazard in current.nearby_v2v_hazards
        if hazard.id not in previous_v2v_ids and str(hazard.id) not in previously_alerted
    ), None)
    if received is not None:
        return DriverRiskAlert(
            kind="v2v_hazard", hazard_id=received.id, v2v_message_id=received.message_id,
            expires_at=min(expires_at, received.expires_at),
            message=f"{received.sender_label} shared a hazard. {received.description} "
                    f"({received.distance_m} m from your vehicle). Check the Live Map.",
        )
    if current.risk_score <= (previous.risk_score if previous else 0):
        return None

    before = {factor.category: factor.score for factor in previous.factors} if previous else {}
    after = {factor.category: factor.score for factor in current.factors}
    if current.nearby_camera_hazards and after["hazard"] > before.get("hazard", 0):
        hazard = current.nearby_camera_hazards[0]
        return DriverRiskAlert(
            kind="camera_hazard", hazard_id=hazard.id, expires_at=expires_at,
            message=f"{hazard.description}. Camera hazard {hazard.distance_m} m from the vehicle. Check the Live Map.",
        )

    vehicle = current.vehicle
    old_speed = before.get("speed", 0)
    level_rose = previous is not None and current.overall_risk_level != previous.overall_risk_level
    if after["speed"] > old_speed and (old_speed == 0 or level_rose):
        return DriverRiskAlert(
            kind="speeding", expires_at=expires_at,
            message=f"Speed {vehicle.speed_kph:g} km/h exceeds the saved advisory of "
                    f"{vehicle.advisory.recommended_speed_kph:g} km/h. Reduce speed to the advisory.",
        )
    return None


async def record_risk_assessments(
    db: AsyncSession, locked_vehicle_ids: list[UUID],
) -> list[SavedRiskAssessment]:
    """Read inputs after acquiring vehicle locks and append only changed snapshots."""
    vehicles = await read_saved_simulation_snapshot(db, locked_vehicle_ids)
    current = await assess_simulated_vehicles(db, vehicles)
    if not current:
        return []

    record = RiskAssessmentRecord
    previous = {
        row.vehicle_id: saved_assessment(row) for row in await db.scalars(
            select(record).where(record.vehicle_id.in_(locked_vehicle_ids))
            .distinct(record.vehicle_id)
            .order_by(record.vehicle_id, record.created_at.desc(), record.id.desc())
        )
    }
    new_hazard_ids = set()
    for assessment in current:
        last = previous.get(assessment.vehicle_id)
        old_ids = {hazard.id for hazard in last.nearby_v2v_hazards} if last else set()
        new_hazard_ids.update(str(hazard.id) for hazard in assessment.nearby_v2v_hazards if hazard.id not in old_ids)
    alerted = {}
    if new_hazard_ids:
        alert = record.assessment["alert"]
        hazard_id = alert["hazard_id"].as_string()
        rows = await db.execute(select(record.vehicle_id, hazard_id).where(
            record.vehicle_id.in_(locked_vehicle_ids), record.has_alert.is_(True),
            alert["kind"].as_string() == "v2v_hazard", hazard_id.in_(new_hazard_ids),
        ))
        for vehicle_id, previous_hazard_id in rows:
            alerted.setdefault(vehicle_id, set()).add(previous_hazard_id)

    results = {}
    changes = []
    speed_escalations = []
    for assessment in current:
        last = previous.get(assessment.vehicle_id)
        if last is not None and assessment_inputs(last) == assessment_inputs(assessment):
            results[assessment.vehicle_id] = last
            continue
        alert = choose_alert(assessment, last, alerted.get(assessment.vehicle_id, set()))
        if (
            alert and alert.kind == "speeding" and last
            and last.vehicle.speed_kph > last.vehicle.advisory.recommended_speed_kph
        ):
            speed_escalations.append(assessment.vehicle_id)
        changes.append((assessment, alert))

    cooling_down = set()
    if speed_escalations:
        cooling_down.update(await db.scalars(
            select(record.vehicle_id).where(
                record.vehicle_id.in_(speed_escalations), record.has_alert.is_(True),
                record.created_at > current[0].assessed_at - SPEED_ESCALATION_COOLDOWN,
                record.assessment["alert"]["kind"].as_string() == "speeding",
            ).distinct()
        ))

    for assessment, alert in changes:
        if assessment.vehicle_id in cooling_down:
            alert = None
        saved = SavedRiskAssessment(
            **assessment.model_dump(), id=uuid4(), created_at=assessment.assessed_at,
            road_segment_id=assessment.vehicle.advisory.road_segment_id, alert=alert,
        )
        db.add(record(
            id=saved.id, vehicle_id=saved.vehicle_id, created_at=saved.created_at,
            assessment=saved.model_dump(mode="json"), has_alert=alert is not None,
        ))
        results[assessment.vehicle_id] = saved
    return [results[assessment.vehicle_id] for assessment in current]


async def record_nearby_hazard_change(
    db: AsyncSession, locations: list[dict], *, shared_hazard_id: UUID | None = None,
) -> None:
    now = datetime.now(timezone.utc)
    affected_ids = set()
    if locations:
        recent = await db.execute(select(Vehicle.id, Vehicle.last_known_location).where(
            Vehicle.vehicle_id.startswith("SIM-"),
            Vehicle.last_seen_at >= now - ALERT_TELEMETRY_MAX_AGE,
            Vehicle.last_known_location.is_not(None),
        ))
        affected_ids.update(
            vehicle_id for vehicle_id, location in recent
            if location and any(distance_m(location, hazard) <= HAZARD_RADIUS_M for hazard in locations)
        )
    if shared_hazard_id is not None:
        message = V2VMessageRecord
        affected_ids.update(await db.scalars(select(message.recipient_vehicle_id).where(
            message.hazard_event_id == shared_hazard_id, message.expires_at > now,
            message.recipient_vehicle_id.is_not(None),
        )))
    locked_ids = await lock_risk_vehicles(db, list(affected_ids))
    await record_risk_assessments(db, locked_ids)
