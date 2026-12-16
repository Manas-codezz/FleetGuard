"""
ROADGUARD 360 - Simulation Routes

Simulation control and configuration endpoints.
Provides simulated vehicle data for development and testing.
"""

from typing import Optional, List, Dict, Any
from uuid import UUID, uuid4
from datetime import datetime, timezone, timedelta
from random import uniform, choice, randint, random

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.logging import get_logger
from app.models.vehicle import Vehicle as VehicleModel
from app.models.telemetry import VehicleTelemetry as TelemetryModel
from app.models.road import RoadSegment as RoadSegmentModel
from app.engines.speed_engine import get_speed_engine, SpeedContext
from app.schemas.simulation import (
    SimulationConfig,
    SimulationConfigUpdate,
    SimulationStatus,
    SimulatedVehicleData,
    SimulationStartRequest,
)

logger = get_logger(__name__)

router = APIRouter()

# In-memory simulation state (in production, use Redis or database)
_simulation_state = {
    "running": False,
    "config": SimulationConfig(
        vehicle_count=10,
        update_interval_ms=1000,
        map_bounds={
            "north": 37.8,
            "south": 37.7,
            "east": -122.3,
            "west": -122.5,
        },
        speed_range_kph=[30, 100],
        hazard_probability=0.05,
        weather_cycle_enabled=True,
    ),
    "vehicles": [],
    "last_update": None,
}

# Predefined routes for simulated vehicles (simplified)
_SIMULATED_ROUTES = [
    # Highway 101 North
    [
        {"lat": 37.7749, "lng": -122.4194},
        {"lat": 37.7849, "lng": -122.4094},
        {"lat": 37.7949, "lng": -122.3994},
        {"lat": 37.8049, "lng": -122.3894},
        {"lat": 37.8149, "lng": -122.3794},
    ],
    # Highway 101 South
    [
        {"lat": 37.8149, "lng": -122.3794},
        {"lat": 37.8049, "lng": -122.3894},
        {"lat": 37.7949, "lng": -122.3994},
        {"lat": 37.7849, "lng": -122.4094},
        {"lat": 37.7749, "lng": -122.4194},
    ],
    # Local arterial
    [
        {"lat": 37.7800, "lng": -122.4200},
        {"lat": 37.7850, "lng": -122.4150},
        {"lat": 37.7900, "lng": -122.4100},
        {"lat": 37.7950, "lng": -122.4050},
    ],
]


@router.get(
    "/config",
    response_model=SimulationConfig,
    summary="Get current simulation configuration",
)
async def get_simulation_config():
    """Get the current simulation configuration."""
    return _simulation_state["config"]


@router.patch(
    "/config",
    response_model=SimulationConfig,
    summary="Update simulation configuration",
)
async def update_simulation_config(config_update: SimulationConfigUpdate):
    """Update simulation configuration."""
    current = _simulation_state["config"]
    update_data = config_update.model_dump(exclude_unset=True)

    for field, value in update_data.items():
        setattr(current, field, value)

    _simulation_state["config"] = current
    logger.info("simulation_config_updated", config=current.model_dump())
    return current


@router.get(
    "/status",
    response_model=SimulationStatus,
    summary="Get simulation status",
)
async def get_simulation_status():
    """Get current simulation status."""
    return SimulationStatus(
        running=_simulation_state["running"],
        vehicle_count=len(_simulation_state["vehicles"]),
        last_update=_simulation_state["last_update"],
        config=_simulation_state["config"],
    )


@router.post(
    "/start",
    response_model=SimulationStatus,
    summary="Start simulation",
)
async def start_simulation(
    request: SimulationStartRequest = SimulationStartRequest(),
    db: AsyncSession = Depends(get_db),
):
    """Start the vehicle simulation."""
    if _simulation_state["running"]:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Simulation is already running",
        )

    config = _simulation_state["config"]

    # Get or create vehicles
    vehicles = []
    for i in range(config.vehicle_count):
        vehicle_id = f"RG-{i+1:03d}"

        # Check if vehicle exists
        result = await db.execute(
            select(VehicleModel).where(VehicleModel.vehicle_id == vehicle_id)
        )
        vehicle = result.scalar_one_or_none()

        if not vehicle:
            vehicle = VehicleModel(
                vehicle_id=vehicle_id,
                vehicle_type=choice(["car", "truck", "motorcycle", "bus"]),
                status="active",
                capabilities={
                    "has_v2v": True,
                    "has_gps": True,
                    "has_camera": choice([True, False]),
                    "has_imu": True,
                    "max_speed_kph": uniform(80, 180),
                },
            )
            db.add(vehicle)
            await db.commit()
            await db.refresh(vehicle)

        # Assign a route
        route = choice(_SIMULATED_ROUTES)
        vehicles.append(SimulatedVehicleData(
            vehicle_id=vehicle.id,
            vehicle_ref=vehicle,
            route=route,
            current_index=0,
            target_speed_kph=uniform(config.speed_range_kph[0], config.speed_range_kph[1]),
            behavior=choice(["normal", "aggressive", "cautious"]),
            heading=uniform(0, 360),
        ))

    _simulation_state["vehicles"] = vehicles
    _simulation_state["running"] = True
    _simulation_state["last_update"] = datetime.now(timezone.utc)

    logger.info("simulation_started", vehicle_count=len(vehicles))

    return SimulationStatus(
        running=True,
        vehicle_count=len(vehicles),
        last_update=_simulation_state["last_update"],
        config=config,
    )


@router.post(
    "/stop",
    response_model=SimulationStatus,
    summary="Stop simulation",
)
async def stop_simulation():
    """Stop the vehicle simulation."""
    _simulation_state["running"] = False
    _simulation_state["vehicles"] = []
    _simulation_state["last_update"] = datetime.now(timezone.utc)

    logger.info("simulation_stopped")

    return SimulationStatus(
        running=False,
        vehicle_count=0,
        last_update=_simulation_state["last_update"],
        config=_simulation_state["config"],
    )


@router.post(
    "/reset",
    response_model=SimulationStatus,
    summary="Reset simulation",
)
async def reset_simulation(
    db: AsyncSession = Depends(get_db),
):
    """Reset the simulation (stop and clear data)."""
    _simulation_state["running"] = False
    _simulation_state["vehicles"] = []
    _simulation_state["last_update"] = datetime.now(timezone.utc)

    logger.info("simulation_reset")

    return SimulationStatus(
        running=False,
        vehicle_count=0,
        last_update=_simulation_state["last_update"],
        config=_simulation_state["config"],
    )


@router.post(
    "/tick",
    summary="Manually trigger a simulation tick (generate telemetry + speed recommendations)",
)
async def simulation_tick(
    db: AsyncSession = Depends(get_db),
):
    """Generate one tick of simulated telemetry data for all vehicles and calculate speed recommendations."""
    if not _simulation_state["running"]:
        raise HTTPException(
            status_code=status.HTTP_409_CONFLICT,
            detail="Simulation is not running",
        )

    config = _simulation_state["config"]
    telemetry_records = []

    # Initialize speed engine
    speed_engine = get_speed_engine()

    for sim_vehicle in _simulation_state["vehicles"]:
        # Move vehicle along route
        route = sim_vehicle.route
        current = sim_vehicle.current_index

        # Calculate next position
        next_index = (current + 1) % len(route)
        current_pos = route[current]
        next_pos = route[next_index]

        # Interpolate position
        progress = random()
        lat = current_pos["lat"] + (next_pos["lat"] - current_pos["lat"]) * progress
        lng = current_pos["lng"] + (next_pos["lng"] - current_pos["lng"]) * progress

        # Update vehicle state
        sim_vehicle.current_index = next_index

        # Calculate heading
        dlat = next_pos["lat"] - current_pos["lat"]
        dlng = next_pos["lng"] - current_pos["lng"]
        heading = (90 - (180 / 3.14159) * (dlat / (dlng + 0.000001))) % 360
        sim_vehicle.heading = heading

        # Vary speed based on behavior
        base_speed = sim_vehicle.target_speed_kph
        if sim_vehicle.behavior == "aggressive":
            speed = base_speed * uniform(1.0, 1.3)
        elif sim_vehicle.behavior == "cautious":
            speed = base_speed * uniform(0.7, 1.0)
        else:
            speed = base_speed * uniform(0.9, 1.1)

        speed = max(config.speed_range_kph[0], min(config.speed_range_kph[1], speed))

        # Create telemetry record
        telemetry = TelemetryModel(
            vehicle_id=sim_vehicle.vehicle_id,
            timestamp=datetime.now(timezone.utc),
            location={
                "type": "Point",
                "coordinates": [lng, lat],
            },
            speed_kph=speed,
            heading=heading,
            acceleration={
                "x": uniform(-2, 2),
                "y": uniform(-2, 2),
                "z": uniform(-0.5, 0.5),
            },
            engine_rpm=randint(1000, 5000),
            fuel_level=uniform(20, 100),
            brake_applied=speed < 10,
            turn_signal=choice(["left", "right", "none", "hazard"]),
            source="simulated",
            is_simulated=True,
        )
        telemetry_records.append(telemetry)

        # Update vehicle last known location
        vehicle = await db.get(VehicleModel, sim_vehicle.vehicle_id)
        if vehicle:
            vehicle.last_known_location = {"type": "Point", "coordinates": [lng, lat]}
            vehicle.last_seen_at = datetime.now(timezone.utc)
            vehicle.status = "active"

        # Calculate speed recommendation using the engine (async with real weather/road data)
        # Find the nearest road segment (simplified - use first segment for now)
        segment_result = await db.execute(
            select(RoadSegmentModel).limit(1)
        )
        road_segment = segment_result.scalar_one_or_none()

        if road_segment:
            # Build context for speed engine
            context = SpeedContext(
                vehicle_id=sim_vehicle.vehicle_id,
                location={"type": "Point", "coordinates": [lng, lat]},
                current_speed_kph=speed,
                road_segment=road_segment,
                db_session=db,
                traffic_density="free_flow",
            )

            # Get speed recommendation (async - fetches real weather/road conditions)
            recommendation = await speed_engine.calculate_recommendation_async(context)
            logger.debug(
                "simulation_speed_recommendation",
                vehicle_id=str(sim_vehicle.vehicle_id),
                current=speed,
                recommended=recommendation.recommended_speed_kph,
                risk=recommendation.risk_level,
            )

    db.add_all(telemetry_records)
    await db.commit()

    _simulation_state["last_update"] = datetime.now(timezone.utc)

    logger.info("simulation_tick_completed", records=len(telemetry_records))

    return {
        "status": "success",
        "records_generated": len(telemetry_records),
        "timestamp": _simulation_state["last_update"].isoformat(),
    }


@router.get(
    "/vehicles",
    response_model=List[SimulatedVehicleData],
    summary="Get simulated vehicle data",
)
async def get_simulated_vehicles():
    """Get current simulated vehicle data."""
    return _simulation_state["vehicles"]