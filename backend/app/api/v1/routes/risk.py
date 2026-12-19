"""Risk assessment routes for the authenticated simulation."""

from datetime import datetime
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.routes.auth import get_current_active_user
from app.api.v1.routes.simulation import Simulation, get_simulation, read_simulation_snapshot, simulation_vehicle_ids
from app.core.database import get_db
from app.engines.risk_engine import assess_simulated_vehicles
from app.models.risk import RiskAssessmentRecord
from app.models.user import User
from app.models.vehicle import Vehicle
from app.schemas.risk import RiskAssessmentRequest, RiskLevel, SavedRiskAssessment, SimulationRiskAssessment
from app.services.risk_history import lock_risk_vehicles, record_risk_assessments, saved_assessment

router = APIRouter()


@router.get("/simulation", response_model=list[SimulationRiskAssessment])
async def get_simulation_risk(
    db: AsyncSession = Depends(get_db), sim: Simulation = Depends(get_simulation),
):
    vehicles = await read_simulation_snapshot(db, sim)
    return await assess_simulated_vehicles(db, vehicles)


@router.post("/simulation/refresh", response_model=list[SavedRiskAssessment])
async def refresh_simulation_risk(
    db: AsyncSession = Depends(get_db), sim: Simulation = Depends(get_simulation),
):
    """Capture any changes from time-based expiry between input events."""
    vehicle_ids = await simulation_vehicle_ids(db, sim)
    return await record_risk_assessments(db, await lock_risk_vehicles(db, vehicle_ids))


@router.post("/assessment", response_model=SavedRiskAssessment)
async def get_risk_assessment(
    request: RiskAssessmentRequest,
    db: AsyncSession = Depends(get_db),
    sim: Simulation = Depends(get_simulation),
):
    """Assess the vehicle at its latest saved simulated location."""
    vehicle_ids = await simulation_vehicle_ids(db, sim, request.vehicle_id)
    results = await record_risk_assessments(db, await lock_risk_vehicles(db, vehicle_ids))
    if not results:
        raise HTTPException(404, "Simulated vehicle with saved telemetry not found")
    assessment, = results
    return assessment


@router.get(
    "/vehicle/{vehicle_id}/history",
    response_model=list[SavedRiskAssessment],
    summary="Get risk assessment history for vehicle",
)
async def get_risk_history(
    vehicle_id: UUID,
    start_time: datetime | None = Query(None),
    end_time: datetime | None = Query(None),
    limit: int = Query(100, ge=1, le=1000),
    alerts_only: bool = False,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    """Get historical risk assessments for a vehicle."""
    vehicle = await db.get(Vehicle, vehicle_id)
    if vehicle is None or (vehicle.owner_id != user.id and user.role not in {"authority", "admin"}):
        raise HTTPException(404, "Vehicle not found")
    record = RiskAssessmentRecord
    query = select(record).where(record.vehicle_id == vehicle_id)
    if start_time is not None:
        query = query.where(record.created_at >= start_time)
    if end_time is not None:
        query = query.where(record.created_at <= end_time)
    if alerts_only:
        query = query.where(record.has_alert.is_(True))
    rows = await db.scalars(query.order_by(record.created_at.desc(), record.id.desc()).limit(limit))
    return [saved_assessment(row) for row in rows]


@router.get(
    "/levels",
    response_model=list[str],
    summary="List all risk levels",
)
async def list_risk_levels():
    """Get list of all risk levels."""
    return [level.value for level in RiskLevel]
