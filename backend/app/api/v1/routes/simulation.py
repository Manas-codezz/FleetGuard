"""Authenticated, workspace-local driver simulation."""

from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from math import atan2, cos, degrees, radians
from uuid import UUID

from fastapi import APIRouter, Depends, HTTPException
from sqlalchemy import select
from sqlalchemy.dialects.postgresql import insert
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.routes.auth import get_current_active_user
from app.core.config import settings
from app.core.database import get_db
from app.core.geo import distance_m
from app.engines.speed_engine import SpeedContext, calculate_and_store_recommendation
from app.models.road import RoadSegment
from app.models.simulation import SimulationState
from app.models.telemetry import VehicleTelemetry
from app.models.user import User
from app.models.vehicle import Vehicle
from app.schemas.simulation import (
    SimulatedVehicleData,
    SimulationConfig,
    SimulationConfigUpdate,
    SimulationMapVehicle,
    SimulationStartRequest,
    SimulationStatus,
)
from app.services.risk_history import lock_risk_vehicles, record_risk_assessments
from app.services.device_service import record_simulated_heartbeats
from app.services.simulation_snapshot import read_saved_simulation_snapshot

router = APIRouter()
DEMO_ROADS = ("HWY-101 Northbound", "HWY-101 Southbound", "Main St - Arterial")
FALLBACK_ROUTE = [
    {"lat": 37.7749, "lng": -122.4194},
    {"lat": 37.7849, "lng": -122.4094},
    {"lat": 37.7949, "lng": -122.3994},
]


def v2v_pair_route(route: list[dict[str, float]]) -> list[dict[str, float]]:
    """Keep a pair near one road location while they move between two waypoints."""
    first, second = route[:2]
    length = distance_m(
        {"coordinates": [first["lng"], first["lat"]]},
        {"coordinates": [second["lng"], second["lat"]]},
    )
    half_span = min(0.5, 200 / max(1, length))
    return [
        {axis: first[axis] + (second[axis] - first[axis]) * fraction for axis in ("lat", "lng")}
        for fraction in (0.5 - half_span, 0.5, 0.5 + half_span)
    ]


@dataclass
class Simulation:
    user_id: UUID
    config: SimulationConfig = field(default_factory=SimulationConfig)
    vehicles: list[SimulatedVehicleData] = field(default_factory=list)
    last_update: datetime | None = None

    @property
    def prefix(self) -> str:
        return f"SIM-{self.user_id.hex}-"

    def status(self) -> SimulationStatus:
        return SimulationStatus(
            running=bool(self.vehicles),
            vehicle_count=len(self.vehicles),
            last_update=self.last_update,
            config=self.config,
        )


async def load_simulation(db: AsyncSession, user_id: UUID, *, lock: bool = False) -> Simulation:
    if not settings.simulation_available:
        raise HTTPException(404, "Simulation is disabled")
    if lock:
        # The user exists before the first simulation write. This lock allows
        # other routes to create references to the user while a tick runs.
        await db.execute(select(User.id).where(User.id == user_id).with_for_update(key_share=True))
    state = await db.get(SimulationState, user_id)
    if state is None:
        return Simulation(
            user_id=user_id,
            config=SimulationConfig(
                vehicle_count=settings.SIMULATION_VEHICLE_COUNT,
                update_interval_ms=settings.SIMULATION_UPDATE_INTERVAL_MS,
            ),
        )
    return Simulation(
        user_id=user_id,
        config=SimulationConfig.model_validate(state.configuration),
        vehicles=[SimulatedVehicleData.model_validate(vehicle) for vehicle in state.vehicles],
        last_update=state.last_update,
    )


async def get_simulation(
    user: User = Depends(get_current_active_user), db: AsyncSession = Depends(get_db),
) -> Simulation:
    return await load_simulation(db, user.id)


async def get_simulation_for_update(
    user: User = Depends(get_current_active_user), db: AsyncSession = Depends(get_db),
) -> Simulation:
    return await load_simulation(db, user.id, lock=True)


async def save_simulation(db: AsyncSession, sim: Simulation) -> None:
    values = {
        "configuration": sim.config.model_dump(mode="json"),
        "vehicles": [vehicle.model_dump(mode="json") for vehicle in sim.vehicles],
        "last_update": sim.last_update,
    }
    await db.execute(insert(SimulationState).values(user_id=sim.user_id, **values).on_conflict_do_update(
        index_elements=[SimulationState.user_id], set_=values,
    ))


@router.get("/config", response_model=SimulationConfig)
async def get_simulation_config(sim: Simulation = Depends(get_simulation)):
    return sim.config


@router.patch("/config", response_model=SimulationConfig)
async def update_simulation_config(
    update: SimulationConfigUpdate, db: AsyncSession = Depends(get_db),
    sim: Simulation = Depends(get_simulation_for_update)
):
    sim.config = SimulationConfig.model_validate(
        sim.config.model_dump() | update.model_dump(exclude_none=True)
    )
    await save_simulation(db, sim)
    return sim.config


@router.get("/status", response_model=SimulationStatus)
async def get_simulation_status(sim: Simulation = Depends(get_simulation)):
    return sim.status()


@router.post("/start", response_model=SimulationStatus)
async def start_simulation(
    request: SimulationStartRequest = SimulationStartRequest(),
    db: AsyncSession = Depends(get_db),
    sim: Simulation = Depends(get_simulation_for_update),
):
    if sim.vehicles and not request.reset:
        raise HTTPException(409, "Simulation is already running")

    roads = (await db.scalars(
        select(RoadSegment)
        .where(RoadSegment.name.in_(DEMO_ROADS))
        .order_by(RoadSegment.name, RoadSegment.id)
    )).all()
    existing = {vehicle.vehicle_id: vehicle for vehicle in await db.scalars(
        select(Vehicle).where(
            Vehicle.owner_id == sim.user_id, Vehicle.vehicle_id.startswith(sim.prefix)
        )
    )}
    floor, ceiling = sim.config.speed_range_kph
    vehicles = []
    paired = request.scenario == "v2v_pair"
    count = 2 if paired else request.vehicle_count or sim.config.vehicle_count
    for index in range(count):
        vehicle_id = f"{sim.prefix}{index + 1:03}"
        vehicle = existing.get(vehicle_id)
        if vehicle is None:
            vehicle = Vehicle(owner_id=sim.user_id, vehicle_id=vehicle_id)
            db.add(vehicle)
        road = roads[(0 if paired else index) % len(roads)] if roads else None
        route = (
            [{"lat": lat, "lng": lng} for lng, lat in road.geometry["coordinates"]]
            if road else FALLBACK_ROUTE
        )
        await db.flush()
        vehicles.append(SimulatedVehicleData(
            vehicle_id=vehicle.id,
            road_segment_id=road.id if road else None,
            route=v2v_pair_route(route) if paired else route,
            current_index=0 if paired else index % (len(route) - 1),
            target_speed_kph=floor + (ceiling - floor) * (0.5 + (0 if paired else index % 3) * 0.2),
            behavior="normal",
            heading=0,
            following_gap_m=50 if paired and index == 1 else 0,
        ))

    sim.last_update, sim.vehicles = await advance_simulation(db, vehicles)
    await save_simulation(db, sim)
    return sim.status()


@router.post("/stop", response_model=SimulationStatus)
@router.post("/reset", response_model=SimulationStatus)
async def stop_simulation(
    db: AsyncSession = Depends(get_db), sim: Simulation = Depends(get_simulation_for_update),
):
    sim.vehicles = []
    await save_simulation(db, sim)
    return sim.status()


async def advance_simulation(
    db: AsyncSession, vehicles: list[SimulatedVehicleData]
) -> tuple[datetime, list[SimulatedVehicleData]]:
    vehicle_ids = await lock_risk_vehicles(db, [vehicle.vehicle_id for vehicle in vehicles])
    timestamp = datetime.now(timezone.utc)
    advanced = []
    for vehicle in vehicles:
        current = vehicle.route[vehicle.current_index]
        next_index = (vehicle.current_index + 1) % len(vehicle.route)
        target = vehicle.route[next_index]
        fraction = 0.5
        if vehicle.following_gap_m:
            segment_distance = distance_m(
                {"coordinates": [current["lng"], current["lat"]]},
                {"coordinates": [target["lng"], target["lat"]]},
            )
            fraction -= min(0.25, vehicle.following_gap_m / max(1, segment_distance))
        location = {
            "type": "Point",
            "coordinates": [
                current["lng"] + (target["lng"] - current["lng"]) * fraction,
                current["lat"] + (target["lat"] - current["lat"]) * fraction,
            ],
        }
        mean_lat = radians(location["coordinates"][1])
        heading = degrees(atan2(
            (target["lng"] - current["lng"]) * cos(mean_lat),
            target["lat"] - current["lat"],
        )) % 360
        db.add(VehicleTelemetry(
            vehicle_id=vehicle.vehicle_id,
            timestamp=timestamp,
            location=location,
            speed_kph=vehicle.target_speed_kph,
            heading=heading,
            source="simulated",
            is_simulated=True,
        ))
        db_vehicle = await db.get(Vehicle, vehicle.vehicle_id)
        if db_vehicle is None:
            raise HTTPException(409, "Simulation vehicle was removed. Restart the simulation.")
        db_vehicle.last_known_location = location
        db_vehicle.last_seen_at = timestamp
        road = await db.get(RoadSegment, vehicle.road_segment_id) if vehicle.road_segment_id else None
        await calculate_and_store_recommendation(
            db,
            SpeedContext(
                vehicle_id=vehicle.vehicle_id,
                location=location,
                current_speed_kph=vehicle.target_speed_kph,
                road_segment=road,
                db_session=db,
                traffic_density="free_flow",
            ),
            source="simulated",
            timestamp=timestamp,
        )
        # Loop from the route's last point back to its start between laps.
        advanced.append(vehicle.model_copy(update={
            "current_index": next_index % (len(vehicle.route) - 1),
            "heading": heading,
        }))
    await db.flush()
    await record_risk_assessments(db, vehicle_ids)
    await record_simulated_heartbeats(db, vehicle_ids, timestamp)
    return timestamp, advanced


@router.post("/tick")
async def simulation_tick(
    paced: bool = False,
    db: AsyncSession = Depends(get_db),
    sim: Simulation = Depends(get_simulation_for_update),
):
    interval = timedelta(milliseconds=sim.config.update_interval_ms)
    if paced and (
        not sim.vehicles
        or (sim.last_update and datetime.now(timezone.utc) - sim.last_update < interval)
    ):
        return {"status": "success", "records_generated": 0, "timestamp": sim.last_update}
    if not sim.vehicles:
        raise HTTPException(409, "Simulation is not running")
    sim.last_update, sim.vehicles = await advance_simulation(db, sim.vehicles)
    await save_simulation(db, sim)
    return {
        "status": "success",
        "records_generated": len(sim.vehicles),
        "timestamp": sim.last_update,
    }


@router.get("/vehicles", response_model=list[SimulatedVehicleData])
async def get_simulated_vehicles(sim: Simulation = Depends(get_simulation)):
    return sim.vehicles


@router.get("/snapshot", response_model=list[SimulationMapVehicle])
async def get_simulation_snapshot(
    db: AsyncSession = Depends(get_db), sim: Simulation = Depends(get_simulation)
):
    """Read each owned demo vehicle's latest telemetry and its matching advisory."""
    return await read_simulation_snapshot(db, sim)


async def read_simulation_snapshot(
    db: AsyncSession, sim: Simulation, vehicle_id: UUID | None = None,
) -> list[SimulationMapVehicle]:
    vehicle_ids = await simulation_vehicle_ids(db, sim, vehicle_id)
    return await read_saved_simulation_snapshot(db, vehicle_ids)


async def simulation_vehicle_ids(
    db: AsyncSession, sim: Simulation, vehicle_id: UUID | None = None,
) -> list[UUID]:
    query = select(Vehicle.id).where(Vehicle.owner_id == sim.user_id, Vehicle.vehicle_id.startswith(sim.prefix))
    if vehicle_id is not None:
        query = query.where(Vehicle.id == vehicle_id)
    elif sim.vehicles:
        query = query.where(Vehicle.id.in_([vehicle.vehicle_id for vehicle in sim.vehicles]))
    return list(await db.scalars(query))
