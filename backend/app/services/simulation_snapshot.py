"""Shared query for the latest saved simulation telemetry and advisory."""

from collections.abc import Collection
from uuid import UUID

from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.models.road import SpeedRecommendationModel
from app.models.telemetry import VehicleTelemetry
from app.models.vehicle import Vehicle
from app.schemas.simulation import SimulationMapVehicle


async def read_saved_simulation_snapshot(
    db: AsyncSession, vehicle_ids: Collection[UUID],
) -> list[SimulationMapVehicle]:
    if not vehicle_ids:
        return []
    telemetry_id = (
        select(VehicleTelemetry.id)
        .where(VehicleTelemetry.vehicle_id == Vehicle.id, VehicleTelemetry.is_simulated.is_(True))
        .order_by(VehicleTelemetry.timestamp.desc(), VehicleTelemetry.id.desc())
        .limit(1)
        .correlate(Vehicle)
        .scalar_subquery()
    )
    query = (
        select(Vehicle, VehicleTelemetry, SpeedRecommendationModel)
        .join(VehicleTelemetry, VehicleTelemetry.id == telemetry_id)
        .join(SpeedRecommendationModel, (
            (SpeedRecommendationModel.vehicle_id == Vehicle.id)
            & (SpeedRecommendationModel.created_at == VehicleTelemetry.timestamp)
            & (SpeedRecommendationModel.source == "simulated")
        ))
        .where(Vehicle.id.in_(vehicle_ids))
        .order_by(Vehicle.vehicle_id)
    )
    return [
        SimulationMapVehicle(
            vehicle_id=vehicle.id,
            label=f"SIM-{vehicle.vehicle_id.rsplit('-', 1)[-1]}",
            location=telemetry.location,
            timestamp=telemetry.timestamp,
            speed_kph=telemetry.speed_kph,
            heading=telemetry.heading,
            source=telemetry.source,
            advisory=advisory,
        )
        for vehicle, telemetry, advisory in (await db.execute(query)).all()
    ]
