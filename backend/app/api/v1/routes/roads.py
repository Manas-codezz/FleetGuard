"""
ROADGUARD 360 - Road Segments Routes (Build 2/4)

Road segment and infrastructure management endpoints.
Full implementation for Build 2 (speed intelligence) and Build 4 (authority dashboard).
"""

from typing import Optional, List
from uuid import UUID
from datetime import datetime
from collections import Counter

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy import select, func
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.logging import get_logger
from app.models.road import RoadSegment as RoadSegmentModel
from app.schemas.road import (
    RoadSegment,
    RoadSegmentCreate,
    RoadSegmentUpdate,
    RoadSegmentListResponse,
    RoadAnalytics,
)

logger = get_logger(__name__)

router = APIRouter()


@router.get(
    "/segments",
    response_model=RoadSegmentListResponse,
    summary="List road segments with filtering and pagination",
)
async def list_road_segments(
    page: int = Query(1, ge=1),
    page_size: int = Query(20, ge=1, le=100),
    road_class: Optional[str] = Query(None),
    bounds: Optional[str] = Query(None, description="GeoJSON bounding box"),
    db: AsyncSession = Depends(get_db),
):
    """Get paginated list of road segments with optional filters."""
    logger.info("road_segments_listed", page=page, page_size=page_size)

    # Base query
    query = select(RoadSegmentModel)
    count_query = select(func.count(RoadSegmentModel.id))

    if road_class:
        query = query.where(RoadSegmentModel.road_class == road_class)
        count_query = count_query.where(RoadSegmentModel.road_class == road_class)

    # Get total count
    total_result = await db.execute(count_query)
    total = total_result.scalar() or 0

    # Apply pagination
    query = query.offset((page - 1) * page_size).limit(page_size)

    # Execute query
    result = await db.execute(query)
    segments = result.scalars().all()

    # Convert to response schema
    data = [
        RoadSegment(
            id=s.id,
            name=s.name,
            geometry=s.geometry,
            length_meters=s.length_meters,
            speed_limit_kph=s.speed_limit_kph,
            road_class=s.road_class,
            lanes=s.lanes,
            is_two_way=s.is_two_way,
            curvature=s.curvature,
            surface_type=s.surface_type,
            metadata=s.extra_metadata,
            created_at=s.created_at,
            updated_at=s.updated_at,
        )
        for s in segments
    ]

    total_pages = (total + page_size - 1) // page_size if total > 0 else 0

    return RoadSegmentListResponse(
        data=data,
        total=total,
        page=page,
        page_size=page_size,
        total_pages=total_pages,
    )


@router.get(
    "/segments/{segment_id}",
    response_model=RoadSegment,
    summary="Get road segment by ID",
)
async def get_road_segment(
    segment_id: UUID,
    db: AsyncSession = Depends(get_db),
):
    """Get road segment details by UUID."""
    logger.info("road_segment_requested", segment_id=str(segment_id))

    result = await db.execute(
        select(RoadSegmentModel).where(RoadSegmentModel.id == segment_id)
    )
    segment = result.scalar_one_or_none()

    if not segment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Road segment {segment_id} not found",
        )

    return RoadSegment(
        id=segment.id,
        name=segment.name,
        geometry=segment.geometry,
        length_meters=segment.length_meters,
        speed_limit_kph=segment.speed_limit_kph,
        road_class=segment.road_class,
        lanes=segment.lanes,
        is_two_way=segment.is_two_way,
        curvature=segment.curvature,
        surface_type=segment.surface_type,
        metadata=segment.extra_metadata,
        created_at=segment.created_at,
        updated_at=segment.updated_at,
    )


@router.post(
    "/segments",
    response_model=RoadSegment,
    status_code=status.HTTP_201_CREATED,
    summary="Create new road segment",
)
async def create_road_segment(
    segment_data: RoadSegmentCreate,
    db: AsyncSession = Depends(get_db),
):
    """Create a new road segment."""
    logger.info("road_segment_created", name=segment_data.name)

    segment = RoadSegmentModel(
        name=segment_data.name,
        geometry=segment_data.geometry,
        length_meters=segment_data.length_meters,
        speed_limit_kph=segment_data.speed_limit_kph,
        road_class=segment_data.road_class,
        lanes=segment_data.lanes,
        is_two_way=segment_data.is_two_way,
        curvature=segment_data.curvature.model_dump() if segment_data.curvature else None,
        surface_type=segment_data.surface_type,
        extra_metadata=segment_data.metadata,
    )

    db.add(segment)
    await db.commit()
    await db.refresh(segment)

    return RoadSegment(
        id=segment.id,
        name=segment.name,
        geometry=segment.geometry,
        length_meters=segment.length_meters,
        speed_limit_kph=segment.speed_limit_kph,
        road_class=segment.road_class,
        lanes=segment.lanes,
        is_two_way=segment.is_two_way,
        curvature=segment.curvature,
        surface_type=segment.surface_type,
        metadata=segment.extra_metadata,
        created_at=segment.created_at,
        updated_at=segment.updated_at,
    )


@router.patch(
    "/segments/{segment_id}",
    response_model=RoadSegment,
    summary="Update road segment",
)
async def update_road_segment(
    segment_id: UUID,
    segment_data: RoadSegmentUpdate,
    db: AsyncSession = Depends(get_db),
):
    """Update road segment information."""
    logger.info("road_segment_updated", segment_id=str(segment_id))

    result = await db.execute(
        select(RoadSegmentModel).where(RoadSegmentModel.id == segment_id)
    )
    segment = result.scalar_one_or_none()

    if not segment:
        raise HTTPException(
            status_code=status.HTTP_404_NOT_FOUND,
            detail=f"Road segment {segment_id} not found",
        )

    # Update fields if provided
    update_data = segment_data.model_dump(exclude_unset=True)

    for field, value in update_data.items():
        if field == "curvature" and value is not None:
            setattr(segment, field, value.model_dump())
        else:
            setattr(segment, "extra_metadata" if field == "metadata" else field, value)

    segment.updated_at = datetime.utcnow()

    await db.commit()
    await db.refresh(segment)

    return RoadSegment(
        id=segment.id,
        name=segment.name,
        geometry=segment.geometry,
        length_meters=segment.length_meters,
        speed_limit_kph=segment.speed_limit_kph,
        road_class=segment.road_class,
        lanes=segment.lanes,
        is_two_way=segment.is_two_way,
        curvature=segment.curvature,
        surface_type=segment.surface_type,
        metadata=segment.extra_metadata,
        created_at=segment.created_at,
        updated_at=segment.updated_at,
    )


@router.get(
    "/analytics",
    response_model=RoadAnalytics,
    summary="Get road analytics and statistics",
)
async def get_road_analytics(
    period: str = Query("day", pattern="^(hour|day|week|month)$"),
    start_date: Optional[datetime] = Query(None),
    end_date: Optional[datetime] = Query(None),
    bounds: Optional[str] = Query(None),
    db: AsyncSession = Depends(get_db),
):
    """Get analytics for road segments."""
    logger.info("road_analytics_requested", period=period)

    # Import here to avoid circular imports
    from app.models.hazard import HazardEvent
    from app.models.infrastructure import InfrastructureReport
    from app.models.road import SpeedRecommendationModel
    from sqlalchemy import select, func, and_, desc
    from sqlalchemy.dialects.postgresql import JSONB

    # Set default date range if not provided
    if not end_date:
        end_date = datetime.utcnow()
    if not start_date:
        if period == "hour":
            from datetime import timedelta
            start_date = end_date - timedelta(hours=1)
        elif period == "day":
            from datetime import timedelta
            start_date = end_date - timedelta(days=1)
        elif period == "week":
            from datetime import timedelta
            start_date = end_date - timedelta(weeks=1)
        elif period == "month":
            from datetime import timedelta
            start_date = end_date - timedelta(days=30)

    # Build filters
    hazard_filters = and_(
        HazardEvent.created_at >= start_date,
        HazardEvent.created_at <= end_date,
    )
    infra_filters = and_(
        InfrastructureReport.created_at >= start_date,
        InfrastructureReport.created_at <= end_date,
    )
    speed_filters = and_(
        SpeedRecommendationModel.created_at >= start_date,
        SpeedRecommendationModel.created_at <= end_date,
    )

    # Total hazards
    total_hazards_stmt = select(func.count(HazardEvent.id)).where(hazard_filters)
    total_hazards_result = await db.execute(total_hazards_stmt)
    total_hazards = total_hazards_result.scalar() or 0

    # Hazards by type
    hazards_by_type_stmt = select(HazardEvent.type, func.count(HazardEvent.id)).where(hazard_filters).group_by(HazardEvent.type)
    hazards_by_type_result = await db.execute(hazards_by_type_stmt)
    hazards_by_type = {row[0]: row[1] for row in hazards_by_type_result.all()}

    # Hazards by severity
    hazards_by_severity_stmt = select(HazardEvent.severity, func.count(HazardEvent.id)).where(hazard_filters).group_by(HazardEvent.severity)
    hazards_by_severity_result = await db.execute(hazards_by_severity_stmt)
    hazards_by_severity = {row[0]: row[1] for row in hazards_by_severity_result.all()}

    # Top hazard locations (simplified - group by rounded coordinates)
    hotspot_stmt = select(
        HazardEvent.location,
        func.count(HazardEvent.id).label('count')
    ).where(hazard_filters).group_by(HazardEvent.location).order_by(desc('count')).limit(10)
    hotspot_result = await db.execute(hotspot_stmt)
    top_hazard_locations = []
    for row in hotspot_result.all():
        loc = row[0]
        if isinstance(loc, dict) and 'coordinates' in loc:
            coords = loc['coordinates']
            dominant_type = max(hazards_by_type, key=hazards_by_type.get) if hazards_by_type else "unknown"
            top_hazard_locations.append({
                "location": loc,
                "radius_meters": 500.0,
                "hazard_count": row[1],
                "dominant_type": dominant_type,
                "risk_score": min(100.0, row[1] * 10.0),
            })

    # Speed violations
    speed_violations_stmt = select(func.count(SpeedRecommendationModel.id)).where(
        and_(
            SpeedRecommendationModel.current_speed_kph > SpeedRecommendationModel.recommended_speed_kph,
            speed_filters,
        )
    )
    speed_violations_result = await db.execute(speed_violations_stmt)
    speed_violations = speed_violations_result.scalar() or 0

    # Average speed
    avg_speed_stmt = select(func.avg(SpeedRecommendationModel.current_speed_kph)).where(speed_filters)
    avg_speed_result = await db.execute(avg_speed_stmt)
    avg_speed_kph = float(avg_speed_result.scalar() or 0.0)

    # Risk trends (simplified daily aggregation)
    risk_trends = []
    from datetime import timedelta
    current = start_date
    while current < end_date:
        next_day = current + timedelta(days=1)
        day_filters = and_(
            HazardEvent.created_at >= current,
            HazardEvent.created_at < next_day,
        )
        day_hazards_stmt = select(func.count(HazardEvent.id)).where(day_filters)
        day_hazards_result = await db.execute(day_hazards_stmt)
        day_hazards = day_hazards_result.scalar() or 0

        day_violations_stmt = select(func.count(SpeedRecommendationModel.id)).where(
            and_(
                SpeedRecommendationModel.current_speed_kph > SpeedRecommendationModel.recommended_speed_kph,
                SpeedRecommendationModel.created_at >= current,
                SpeedRecommendationModel.created_at < next_day,
            )
        )
        day_violations_result = await db.execute(day_violations_stmt)
        day_violations = day_violations_result.scalar() or 0

        risk_score = min(100.0, day_hazards * 5.0 + day_violations * 2.0)
        risk_trends.append({
            "date": current.isoformat(),
            "avg_risk_score": risk_score,
            "hazard_count": day_hazards,
            "speed_violation_count": day_violations,
        })
        current = next_day

    # Infrastructure reports summary
    infra_total_stmt = select(func.count(InfrastructureReport.id)).where(infra_filters)
    infra_total_result = await db.execute(infra_total_stmt)
    infra_total = infra_total_result.scalar() or 0

    infra_status_stmt = select(InfrastructureReport.status, func.count(InfrastructureReport.id)).where(infra_filters).group_by(InfrastructureReport.status)
    infra_status_result = await db.execute(infra_status_stmt)
    infra_by_status = {row[0]: row[1] for row in infra_status_result.all()}

    infra_type_stmt = select(InfrastructureReport.type, func.count(InfrastructureReport.id)).where(infra_filters).group_by(InfrastructureReport.type)
    infra_type_result = await db.execute(infra_type_stmt)
    infra_by_type = {row[0]: row[1] for row in infra_type_result.all()}

    # Avg resolution time
    resolved_filter = and_(InfrastructureReport.status == "resolved", infra_filters)
    avg_resolution_stmt = select(func.avg(
        func.extract('epoch', InfrastructureReport.resolved_at - InfrastructureReport.created_at) / 3600
    )).where(resolved_filter)
    avg_resolution_result = await db.execute(avg_resolution_stmt)
    avg_resolution_hours = float(avg_resolution_result.scalar() or 0.0)

    return RoadAnalytics(
        period=period,
        start_date=start_date,
        end_date=end_date,
        total_hazards=total_hazards,
        hazards_by_type=hazards_by_type,
        hazards_by_severity=hazards_by_severity,
        top_hazard_locations=top_hazard_locations,
        speed_violations=speed_violations,
        avg_speed_kph=avg_speed_kph,
        risk_trends=risk_trends,
        infrastructure_reports={
            "total": infra_total,
            "by_status": infra_by_status,
            "by_type": infra_by_type,
            "avg_resolution_time_hours": avg_resolution_hours,
        },
    )


@router.get(
    "/classes",
    response_model=List[str],
    summary="List road classes",
)
async def list_road_classes():
    """Get list of road classes."""
    return ["highway", "arterial", "collector", "local", "rural"]
