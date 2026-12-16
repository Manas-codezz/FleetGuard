"""
ROADGUARD 360 - Telemetry Routes

Vehicle telemetry ingestion and retrieval endpoints.
"""

from typing import List, Optional
from uuid import UUID
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, Query, status
from sqlalchemy import select, func, and_
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.logging import get_logger
from app.models.telemetry import VehicleTelemetry as TelemetryModel
from app.schemas.telemetry import TelemetryCreate, TelemetryRead, TelemetryIngestRequest, TelemetryIngestResponse

logger = get_logger(__name__)

router = APIRouter()


@router.post(
    "/ingest",
    response_model=TelemetryIngestResponse,
    status_code=status.HTTP_201_CREATED,
    summary="Ingest batch of telemetry data",
)
async def ingest_telemetry(
    request: TelemetryIngestRequest,
    db: AsyncSession = Depends(get_db),
):
    """Ingest a batch of telemetry records for a vehicle."""
    # Verify vehicle exists
    from app.models.vehicle import Vehicle as VehicleModel
    vehicle = await db.get(VehicleModel, request.vehicle_id)
    if not vehicle:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail="Vehicle not found",
        )

    telemetry_records = []
    for tel_data in request.telemetry:
        telemetry = TelemetryModel(
            vehicle_id=request.vehicle_id,
            **tel_data.model_dump(),
        )
        telemetry_records.append(telemetry)

    db.add_all(telemetry_records)
    await db.commit()

    logger.info(
        "telemetry_ingested",
        vehicle_id=str(request.vehicle_id),
        count=len(telemetry_records),
    )

    return TelemetryIngestResponse(ingested=len(telemetry_records))


@router.get(
    "/vehicle/{vehicle_id}",
    response_model=List[TelemetryRead],
    summary="Get vehicle telemetry history",
)
async def get_vehicle_telemetry(
    vehicle_id: UUID,
    start_time: Optional[datetime] = Query(None, description="Start time (ISO 8601)"),
    end_time: Optional[datetime] = Query(None, description="End time (ISO 8601)"),
    limit: int = Query(100, ge=1, le=1000, description="Maximum records to return"),
    db: AsyncSession = Depends(get_db),
):
    """Get telemetry history for a vehicle."""
    query = select(TelemetryModel).where(TelemetryModel.vehicle_id == vehicle_id)

    if start_time:
        query = query.where(TelemetryModel.timestamp >= start_time)
    if end_time:
        query = query.where(TelemetryModel.timestamp <= end_time)

    query = query.order_by(TelemetryModel.timestamp.desc()).limit(limit)
    result = await db.execute(query)
    telemetry = result.scalars().all()

    return telemetry


@router.get(
    "/vehicle/{vehicle_id}/latest",
    response_model=Optional[TelemetryRead],
    summary="Get latest telemetry for vehicle",
)
async def get_latest_telemetry(
    vehicle_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """Get the most recent telemetry record for a vehicle."""
    query = (
        select(TelemetryModel)
        .where(TelemetryModel.vehicle_id == vehicle_id)
        .order_by(TelemetryModel.timestamp.desc())
        .limit(1)
    )
    result = await db.execute(query)
    telemetry = result.scalar_one_or_none()

    return telemetry


@router.get(
    "/vehicle/{vehicle_id}/stats",
    summary="Get telemetry statistics for vehicle",
)
async def get_telemetry_stats(
    vehicle_id: UUID,
    start_time: Optional[datetime] = Query(None, description="Start time (ISO 8601)"),
    end_time: Optional[datetime] = Query(None, description="End time (ISO 8601)"),
    db: AsyncSession = Depends(get_db),
):
    """Get aggregated telemetry statistics."""
    query = select(
        func.count(TelemetryModel.id).label("count"),
        func.avg(TelemetryModel.speed_kph).label("avg_speed"),
        func.max(TelemetryModel.speed_kph).label("max_speed"),
        func.min(TelemetryModel.speed_kph).label("min_speed"),
    ).where(TelemetryModel.vehicle_id == vehicle_id)

    if start_time:
        query = query.where(TelemetryModel.timestamp >= start_time)
    if end_time:
        query = query.where(TelemetryModel.timestamp <= end_time)

    result = await db.execute(query)
    stats = result.one()

    return {
        "vehicle_id": str(vehicle_id),
        "record_count": stats.count or 0,
        "avg_speed_kph": round(stats.avg_speed, 2) if stats.avg_speed else 0,
        "max_speed_kph": stats.max_speed or 0,
        "min_speed_kph": stats.min_speed or 0,
        "period": {
            "start": start_time.isoformat() if start_time else None,
            "end": end_time.isoformat() if end_time else None,
        },
    }