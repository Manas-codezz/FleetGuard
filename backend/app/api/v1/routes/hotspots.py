"""
ROADGUARD 360 - Hotspot Routes (Build 4)

Hotspot/blackspot identification endpoints.
Grid-based hazard clustering for real-time danger zone detection.
"""

import math
from typing import Any, Dict, Optional, List
from uuid import UUID
from datetime import datetime

from fastapi import APIRouter, Depends, HTTPException, status, Query
from sqlalchemy.ext.asyncio import AsyncSession

from app.core.database import get_db
from app.core.logging import get_logger
from app.schemas.hotspot import (
    Hotspot,
    HotspotListResponse,
    GridCellHotspot,
    HotspotStatistics,
    HotspotSeverity,
    HotspotStatus,
)
from app.engines.hotspot_engine import HotspotEngine, get_hotspot_engine

logger = get_logger(__name__)

router = APIRouter()


@router.get(
    "/grid",
    response_model=List[GridCellHotspot],
    summary="Get grid-based hotspots",
)
async def get_grid_hotspots(
    min_lat: Optional[float] = Query(None, description="Minimum latitude"),
    max_lat: Optional[float] = Query(None, description="Maximum latitude"),
    min_lng: Optional[float] = Query(None, description="Minimum longitude"),
    max_lng: Optional[float] = Query(None, description="Maximum longitude"),
    start_time: Optional[datetime] = Query(None),
    end_time: Optional[datetime] = Query(None),
    grid_size: int = Query(500, ge=100, le=5000, description="Grid cell size in meters"),
    min_hazards: int = Query(3, ge=1, le=50, description="Minimum hazards to form hotspot"),
    time_window_hours: int = Query(24, ge=1, le=168, description="Time window in hours"),
    engine: HotspotEngine = Depends(get_hotspot_engine),
):
    """
    Get grid-based hazard hotspots.

    Divides the map into grid cells and identifies cells with
    hazard counts exceeding the threshold.
    """
    bounds = None
    if all(v is not None for v in [min_lat, max_lat, min_lng, max_lng]):
        bounds = {
            "min_lat": min_lat,
            "max_lat": max_lat,
            "min_lng": min_lng,
            "max_lng": max_lng,
        }

    # Create engine with custom params if provided
    if grid_size != 500 or min_hazards != 3 or time_window_hours != 24:
        from app.engines.hotspot_engine import HotspotEngine as HE
        engine = HE(engine.db, grid_size, min_hazards, time_window_hours)

    hotspots = await engine.identify_grid_hotspots(bounds, start_time, end_time)

    logger.info("grid_hotspots_requested", count=len(hotspots))
    return hotspots


@router.get(
    "/segments",
    response_model=List[Dict[str, Any]],
    summary="Get road segment hotspots",
)
async def get_segment_hotspots(
    start_time: Optional[datetime] = Query(None),
    end_time: Optional[datetime] = Query(None),
    min_hazards: int = Query(3, ge=1, le=50),
    time_window_hours: int = Query(24, ge=1, le=168),
    engine: HotspotEngine = Depends(get_hotspot_engine),
):
    """
    Get hotspots aggregated by road segment.

    Groups hazards by road_segment_id and calculates risk per segment.
    """
    if min_hazards != 3 or time_window_hours != 24:
        from app.engines.hotspot_engine import HotspotEngine as HE
        engine = HE(engine.db, 500, min_hazards, time_window_hours)

    hotspots = await engine.identify_segment_hotspots(start_time, end_time)

    logger.info("segment_hotspots_requested", count=len(hotspots))
    return hotspots


@router.get(
    "/statistics",
    response_model=HotspotStatistics,
    summary="Get hotspot statistics",
)
async def get_hotspot_statistics(
    start_time: Optional[datetime] = Query(None),
    end_time: Optional[datetime] = Query(None),
    engine: HotspotEngine = Depends(get_hotspot_engine),
):
    """Get overall hotspot statistics."""
    stats = await engine.get_hotspot_statistics(start_time, end_time)

    logger.info("hotspot_statistics_requested")
    return stats


@router.get(
    "/severities",
    response_model=List[str],
    summary="List hotspot severity levels",
)
async def list_hotspot_severities():
    """Get list of all hotspot severity levels."""
    return [s.value for s in HotspotSeverity]


@router.get(
    "/statuses",
    response_model=List[str],
    summary="List hotspot statuses",
)
async def list_hotspot_statuses():
    """Get list of all hotspot statuses."""
    return [s.value for s in HotspotStatus]


@router.get(
    "/nearby",
    response_model=List[GridCellHotspot],
    summary="Get hotspots near a location",
)
async def get_nearby_hotspots(
    lat: float = Query(..., description="Latitude"),
    lng: float = Query(..., description="Longitude"),
    radius_meters: float = Query(5000, ge=100, le=50000, description="Search radius"),
    engine: HotspotEngine = Depends(get_hotspot_engine),
):
    """Get hotspots within radius of a location."""
    # Convert radius to approximate degree bounds
    lat_delta = radius_meters / 111000
    lng_delta = radius_meters / (111000 * abs(math.cos(math.radians(lat)))) if lat != 0 else radius_meters / 111000

    bounds = {
        "min_lat": lat - lat_delta,
        "max_lat": lat + lat_delta,
        "min_lng": lng - lng_delta,
        "max_lng": lng + lng_delta,
    }

    hotspots = await engine.identify_grid_hotspots(bounds)

    logger.info("nearby_hotspots_requested", lat=lat, lng=lng, count=len(hotspots))
    return hotspots


# Import math at top level
import math
