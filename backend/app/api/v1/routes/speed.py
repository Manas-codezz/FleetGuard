"""
ROADGUARD 360 - Speed Intelligence Routes (Build 2)

Speed recommendation and monitoring endpoints.
"""

from typing import Literal, Optional, List
from uuid import UUID
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy import select
from sqlalchemy.ext.asyncio import AsyncSession

from app.api.v1.routes.auth import get_current_active_user
from app.core.database import get_db
from app.core.logging import get_logger
from app.engines.speed_engine import calculate_and_store_recommendation, SpeedContext
from app.models.vehicle import Vehicle as VehicleModel
from app.models.user import User
from app.models.road import RoadSegment as RoadSegmentModel, SpeedRecommendationModel
from app.schemas.speed import (
    SpeedRecommendation,
    SpeedRecommendationRequest,
    SpeedRecommendationResponse,
    RoadSegmentSpeedProfile,
)

logger = get_logger(__name__)

router = APIRouter()


@router.post(
    "/recommendation",
    response_model=SpeedRecommendationResponse,
    summary="Get speed recommendation for vehicle",
)
async def get_speed_recommendation(
    request: SpeedRecommendationRequest,
    db: AsyncSession = Depends(get_db),
):
    """
    Calculate and return a context-aware speed recommendation.

    Factors considered:
    - Posted speed limit
    - Road curvature (physics-based centripetal force model)
    - Weather conditions (OpenWeatherMap integration)
    - Visibility
    - Detected hazards
    - Traffic density
    - Road surface condition
    """
    logger.info("speed_recommendation_requested", vehicle_id=str(request.vehicle_id))

    # Get vehicle
    vehicle_result = await db.execute(
        select(VehicleModel).where(VehicleModel.id == request.vehicle_id)
    )
    vehicle = vehicle_result.scalar_one_or_none()
    if not vehicle:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Vehicle {request.vehicle_id} not found",
        )

    # Get road segment if provided
    road_segment = None
    if request.road_segment_id:
        segment_result = await db.execute(
            select(RoadSegmentModel).where(RoadSegmentModel.id == request.road_segment_id)
        )
        road_segment = segment_result.scalar_one_or_none()

    # If no segment provided, try to find nearest segment
    if not road_segment and request.location:
        # For now, we'll use the provided segment or first available
        segment_result = await db.execute(
            select(RoadSegmentModel).limit(1)
        )
        road_segment = segment_result.scalar_one_or_none()

    # Build speed context with environmental data
    # Weather and road conditions will be fetched from integrations
    context = SpeedContext(
        vehicle_id=request.vehicle_id,
        location=request.location,
        current_speed_kph=request.current_speed_kph,
        road_segment=road_segment,
        db_session=db,  # Pass DB session for fetching hazards and road conditions
        traffic_density="free_flow",  # TODO: integrate traffic service
    )

    return await calculate_and_store_recommendation(db, context, source="engine")


async def read_speed_history(
    db: AsyncSession,
    user: User,
    vehicle_id: UUID,
    start_time: datetime | None,
    end_time: datetime | None,
    limit: int,
    source: str | None,
    *,
    violations_only: bool = False,
) -> list[SpeedRecommendationModel]:
    vehicle = await db.get(VehicleModel, vehicle_id)
    if vehicle is None or (vehicle.owner_id != user.id and user.role not in {"authority", "admin"}):
        raise HTTPException(status_code=404, detail="Vehicle not found")

    record = SpeedRecommendationModel
    query = select(record).where(record.vehicle_id == vehicle_id)
    if violations_only:
        query = query.where(record.current_speed_kph > record.recommended_speed_kph)
    if source:
        query = query.where(record.source == source)
    if start_time:
        query = query.where(record.created_at >= start_time)
    if end_time:
        query = query.where(record.created_at <= end_time)
    return list(await db.scalars(query.order_by(record.created_at.desc(), record.id.desc()).limit(limit)))


@router.get(
    "/vehicle/{vehicle_id}/history",
    response_model=List[SpeedRecommendation],
    summary="Get speed recommendation history for vehicle",
)
async def get_speed_history(
    vehicle_id: UUID,
    start_time: Optional[datetime] = Query(None),
    end_time: Optional[datetime] = Query(None),
    limit: int = Query(100, ge=1, le=1000),
    source: Literal["simulated", "engine"] | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    """Get historical speed recommendations for a vehicle."""
    return await read_speed_history(db, user, vehicle_id, start_time, end_time, limit, source)


@router.get(
    "/vehicle/{vehicle_id}/violations",
    response_model=List[SpeedRecommendation],
    summary="Get speed violations for vehicle",
)
async def get_speed_violations(
    vehicle_id: UUID,
    start_time: Optional[datetime] = Query(None),
    end_time: Optional[datetime] = Query(None),
    limit: int = Query(100, ge=1, le=1000),
    source: Literal["simulated", "engine"] | None = None,
    db: AsyncSession = Depends(get_db),
    user: User = Depends(get_current_active_user),
):
    """Get speed violations (exceeded recommended speed) for a vehicle."""
    return await read_speed_history(
        db, user, vehicle_id, start_time, end_time, limit, source, violations_only=True,
    )


@router.get(
    "/segments/{segment_id}/profile",
    response_model=RoadSegmentSpeedProfile,
    summary="Get speed profile for road segment",
)
async def get_segment_speed_profile(
    segment_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """Get detailed speed profile for a road segment."""
    logger.info("segment_speed_profile_requested", segment_id=str(segment_id))

    segment_result = await db.execute(
        select(RoadSegmentModel).where(RoadSegmentModel.id == segment_id)
    )
    segment = segment_result.scalar_one_or_none()

    if not segment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Road segment {segment_id} not found",
        )

    # Build recommended speeds by condition
    recommended_speeds = {
        "dry": segment.speed_limit_kph,
        "wet": int(segment.speed_limit_kph * 0.85),
        "icy": int(segment.speed_limit_kph * 0.40),
        "snow": int(segment.speed_limit_kph * 0.50),
        "fog": int(segment.speed_limit_kph * 0.75),
    }

    # If curvature data exists, calculate curve-limited speeds
    if segment.curvature and segment.curvature.get("sharp_curves"):
        min_curve_speed = float('inf')
        for curve_dict in segment.curvature["sharp_curves"]:
            radius = curve_dict.get("radius_meters", 9999)
            if radius < 9999:
                # Simplified curve speed: v = sqrt(127 * R * 0.35) ~ 6.66 * sqrt(R)
                curve_speed = 6.66 * (radius ** 0.5)
                min_curve_speed = min(min_curve_speed, curve_speed)

        if min_curve_speed < float('inf'):
            for condition in recommended_speeds:
                recommended_speeds[condition] = min(recommended_speeds[condition], int(min_curve_speed))

    return RoadSegmentSpeedProfile(
        id=segment.id,
        name=segment.name,
        geometry=segment.geometry,
        length_meters=segment.length_meters,
        speed_limit_kph=segment.speed_limit_kph,
        road_class=segment.road_class,
        lanes=segment.lanes,
        curvature=segment.curvature,
        surface_type=segment.surface_type,
        recommended_speeds=recommended_speeds,
    )


@router.get(
    "/segments",
    response_model=List[RoadSegmentSpeedProfile],
    summary="List road segments with speed profiles",
)
async def list_segment_speed_profiles(
    road_class: Optional[str] = Query(None),
    bounds: Optional[str] = Query(None),
    limit: int = Query(50, ge=1, le=200),
    db: AsyncSession = Depends(get_db),
):
    """List road segments with their speed profiles."""
    logger.info("segment_speed_profiles_listed")

    query = select(RoadSegmentModel)

    if road_class:
        query = query.where(RoadSegmentModel.road_class == road_class)

    query = query.limit(limit)

    result = await db.execute(query)
    segments = result.scalars().all()

    profiles = []
    for segment in segments:
        recommended_speeds = {
            "dry": segment.speed_limit_kph,
            "wet": int(segment.speed_limit_kph * 0.85),
            "icy": int(segment.speed_limit_kph * 0.40),
            "snow": int(segment.speed_limit_kph * 0.50),
            "fog": int(segment.speed_limit_kph * 0.75),
        }

        if segment.curvature and segment.curvature.get("sharp_curves"):
            min_curve_speed = float('inf')
            for curve_dict in segment.curvature["sharp_curves"]:
                radius = curve_dict.get("radius_meters", 9999)
                if radius < 9999:
                    curve_speed = 6.66 * (radius ** 0.5)
                    min_curve_speed = min(min_curve_speed, curve_speed)

            if min_curve_speed < float('inf'):
                for condition in recommended_speeds:
                    recommended_speeds[condition] = min(recommended_speeds[condition], int(min_curve_speed))

        profiles.append(RoadSegmentSpeedProfile(
            id=segment.id,
            name=segment.name,
            geometry=segment.geometry,
            length_meters=segment.length_meters,
            speed_limit_kph=segment.speed_limit_kph,
            road_class=segment.road_class,
            lanes=segment.lanes,
            curvature=segment.curvature,
            surface_type=segment.surface_type,
            recommended_speeds=recommended_speeds,
        ))

    return profiles
