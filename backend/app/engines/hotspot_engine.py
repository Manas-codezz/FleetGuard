"""
ROADGUARD 360 - Hotspot Identification Engine (Build 4)

Grid-based hazard clustering for real-time blackspot detection.
Identifies hazardous road segments and persistent danger zones.
"""

import math
import uuid
from datetime import datetime, timezone, timedelta
from typing import List, Dict, Any, Optional, Tuple
from collections import defaultdict
from dataclasses import dataclass

from sqlalchemy import select, func, and_, or_
from sqlalchemy.ext.asyncio import AsyncSession
from fastapi import Depends

from app.core.database import get_db
from sqlalchemy.orm import selectinload

from app.models.hazard import HazardEvent
from app.models.road import RoadSegment
from app.schemas.hotspot import (
    Hotspot,
    HotspotSeverity,
    HotspotStatus,
    GridCellHotspot,
    HotspotStatistics,
)
from app.core.logging import get_logger

logger = get_logger(__name__)


# Configuration constants
DEFAULT_GRID_SIZE_METERS = 500  # 500m x 500m grid cells
DEFAULT_MIN_HAZARDS_FOR_HOTSPOT = 3
DEFAULT_TIME_WINDOW_HOURS = 24
SEVERITY_WEIGHTS = {
    "critical": 1.0,
    "high": 0.7,
    "medium": 0.4,
    "low": 0.1,
}
RISK_SCORE_THRESHOLDS = {
    HotspotSeverity.CRITICAL: 80,
    HotspotSeverity.HIGH: 60,
    HotspotSeverity.MEDIUM: 35,
    HotspotSeverity.LOW: 0,
}


@dataclass
class GridCell:
    """Represents a grid cell with hazard data."""
    cell_id: str
    min_lat: float
    max_lat: float
    min_lng: float
    max_lng: float
    hazards: List[HazardEvent]
    hazard_count: int = 0
    hazard_types: Dict[str, int] = None
    severity_score: float = 0.0

    def __post_init__(self):
        if self.hazard_types is None:
            self.hazard_types = defaultdict(int)
        self.hazard_count = len(self.hazards)
        for h in self.hazards:
            self.hazard_types[h.type] += 1
            self.severity_score += SEVERITY_WEIGHTS.get(h.severity, 0.1)


class HotspotEngine:
    """
    Grid-based hotspot identification engine.

    Divides the map into grid cells, counts hazards per cell,
    and identifies cells exceeding thresholds as hotspots.
    """

    def __init__(
        self,
        db: AsyncSession,
        grid_size_meters: int = DEFAULT_GRID_SIZE_METERS,
        min_hazards: int = DEFAULT_MIN_HAZARDS_FOR_HOTSPOT,
        time_window_hours: int = DEFAULT_TIME_WINDOW_HOURS,
    ):
        self.db = db
        self.grid_size_meters = grid_size_meters
        self.min_hazards = min_hazards
        self.time_window_hours = time_window_hours

    def _lat_lng_to_grid(self, lat: float, lng: float) -> Tuple[int, int]:
        """Convert lat/lng to grid cell coordinates."""
        # Approximate meters per degree at equator
        meters_per_degree_lat = 111000
        meters_per_degree_lng = 111000 * math.cos(math.radians(lat))

        lat_cell_size = self.grid_size_meters / meters_per_degree_lat
        lng_cell_size = self.grid_size_meters / meters_per_degree_lng

        lat_cell = int(math.floor(lat / lat_cell_size))
        lng_cell = int(math.floor(lng / lng_cell_size))

        return lat_cell, lng_cell

    def _grid_to_bounds(self, lat_cell: int, lng_cell: int, lat: float) -> Dict[str, float]:
        """Convert grid cell to geographic bounds."""
        meters_per_degree_lat = 111000
        meters_per_degree_lng = 111000 * math.cos(math.radians(lat))

        lat_cell_size = self.grid_size_meters / meters_per_degree_lat
        lng_cell_size = self.grid_size_meters / meters_per_degree_lng

        min_lat = lat_cell * lat_cell_size
        max_lat = (lat_cell + 1) * lat_cell_size
        min_lng = lng_cell * lng_cell_size
        max_lng = (lng_cell + 1) * lng_cell_size

        return {
            "min_lat": min_lat,
            "max_lat": max_lat,
            "min_lng": min_lng,
            "max_lng": max_lng,
        }

    def _grid_to_center(self, lat_cell: int, lng_cell: int, lat: float) -> Dict[str, float]:
        """Get center point of grid cell."""
        bounds = self._grid_to_bounds(lat_cell, lng_cell, lat)
        return {
            "lat": (bounds["min_lat"] + bounds["max_lat"]) / 2,
            "lng": (bounds["min_lng"] + bounds["max_lng"]) / 2,
        }

    def _grid_to_geojson_polygon(self, lat_cell: int, lng_cell: int, lat: float) -> Dict[str, Any]:
        """Convert grid cell to GeoJSON Polygon."""
        bounds = self._grid_to_bounds(lat_cell, lng_cell, lat)
        return {
            "type": "Polygon",
            "coordinates": [[
                [bounds["min_lng"], bounds["min_lat"]],
                [bounds["max_lng"], bounds["min_lat"]],
                [bounds["max_lng"], bounds["max_lat"]],
                [bounds["min_lng"], bounds["max_lat"]],
                [bounds["min_lng"], bounds["min_lat"]],
            ]],
        }

    def _grid_to_geojson_point(self, lat_cell: int, lng_cell: int, lat: float) -> Dict[str, Any]:
        """Convert grid cell center to GeoJSON Point."""
        center = self._grid_to_center(lat_cell, lng_cell, lat)
        return {
            "type": "Point",
            "coordinates": [center["lng"], center["lat"]],
        }

    def _calculate_severity(self, severity_score: float, hazard_count: int) -> HotspotSeverity:
        """Calculate hotspot severity based on weighted score and count."""
        # Normalize by hazard count (more hazards = higher severity)
        normalized_score = severity_score * math.log(hazard_count + 1)

        if normalized_score >= 8:
            return HotspotSeverity.CRITICAL
        elif normalized_score >= 5:
            return HotspotSeverity.HIGH
        elif normalized_score >= 2:
            return HotspotSeverity.MEDIUM
        else:
            return HotspotSeverity.LOW

    def _calculate_risk_score(
        self,
        severity_score: float,
        hazard_count: int,
        hazard_types: Dict[str, int],
    ) -> float:
        """Calculate overall risk score (0-100)."""
        # Base score from severity
        base_score = min(severity_score * 10, 50)

        # Bonus for hazard count
        count_bonus = min(hazard_count * 3, 30)

        # Bonus for dangerous hazard types
        dangerous_types = {"pedestrian", "vehicle_stopped", "debris", "animal", "pothole"}
        type_bonus = sum(
            5 for h_type, count in hazard_types.items()
            if h_type in dangerous_types and count > 0
        )
        type_bonus = min(type_bonus, 20)

        total = base_score + count_bonus + type_bonus
        return min(total, 100.0)

    def _get_dominant_hazard_type(self, hazard_types: Dict[str, int]) -> str:
        """Get the most frequent hazard type."""
        if not hazard_types:
            return "unknown"
        return max(hazard_types.items(), key=lambda x: x[1])[0]

    async def _fetch_recent_hazards(
        self,
        bounds: Optional[Dict[str, float]] = None,
        start_time: Optional[datetime] = None,
        end_time: Optional[datetime] = None,
    ) -> List[HazardEvent]:
        """Fetch hazards within time window and optional spatial bounds."""
        if start_time is None:
            start_time = datetime.now(timezone.utc) - timedelta(hours=self.time_window_hours)
        if end_time is None:
            end_time = datetime.now(timezone.utc)

        stmt = select(HazardEvent).where(
            and_(
                HazardEvent.created_at >= start_time,
                HazardEvent.created_at <= end_time,
                HazardEvent.status.in_(["active", "acknowledged"]),
            )
        )

        if bounds:
            # Simple bounding box filter
            stmt = stmt.where(
                and_(
                    HazardEvent.location["coordinates"][1].astext.cast(float) >= bounds["min_lat"],
                    HazardEvent.location["coordinates"][1].astext.cast(float) <= bounds["max_lat"],
                    HazardEvent.location["coordinates"][0].astext.cast(float) >= bounds["min_lng"],
                    HazardEvent.location["coordinates"][0].astext.cast(float) <= bounds["max_lng"],
                )
            )

        stmt = stmt.order_by(HazardEvent.created_at.desc())
        result = await self.db.execute(stmt)
        return list(result.scalars().all())

    async def identify_grid_hotspots(
        self,
        bounds: Optional[Dict[str, float]] = None,
        start_time: Optional[datetime] = None,
        end_time: Optional[datetime] = None,
    ) -> List[GridCellHotspot]:
        """
        Identify hotspots using grid-based clustering.

        Returns list of grid cells that qualify as hotspots.
        """
        hazards = await self._fetch_recent_hazards(bounds, start_time, end_time)

        if not hazards:
            return []

        # Group hazards by grid cell
        grid_cells: Dict[str, GridCell] = {}

        for hazard in hazards:
            coords = hazard.location.get("coordinates", [])
            if len(coords) < 2:
                continue

            lng, lat = coords[0], coords[1]
            lat_cell, lng_cell = self._lat_lng_to_grid(lat, lng)
            cell_id = f"{lat_cell},{lng_cell}"

            if cell_id not in grid_cells:
                grid_cells[cell_id] = GridCell(
                    cell_id=cell_id,
                    min_lat=0, max_lat=0, min_lng=0, max_lng=0,
                    hazards=[],
                )

            grid_cells[cell_id].hazards.append(hazard)

        # Filter cells meeting minimum hazard threshold
        hotspots = []
        for cell_id, cell in grid_cells.items():
            if cell.hazard_count >= self.min_hazards:
                # Use first hazard's lat for grid calculations
                sample_lat = cell.hazards[0].location["coordinates"][1]
                lat_cell, lng_cell = map(int, cell_id.split(","))

                hotspot = GridCellHotspot(
                    cell_id=cell_id,
                    bounds=self._grid_to_geojson_polygon(lat_cell, lng_cell, sample_lat),
                    center=self._grid_to_geojson_point(lat_cell, lng_cell, sample_lat),
                    hazard_count=cell.hazard_count,
                    hazard_types=dict(cell.hazard_types),
                    severity=self._calculate_severity(cell.severity_score, cell.hazard_count),
                    risk_score=self._calculate_risk_score(
                        cell.severity_score,
                        cell.hazard_count,
                        cell.hazard_types,
                    ),
                    top_hazards=[
                        {
                            "hazard_id": h.hazard_id,
                            "type": h.type,
                            "severity": h.severity,
                            "confidence": h.confidence,
                            "location": h.location,
                            "created_at": h.created_at.isoformat() if h.created_at else None,
                        }
                        for h in sorted(
                            cell.hazards,
                            key=lambda x: SEVERITY_WEIGHTS.get(x.severity, 0),
                            reverse=True,
                        )[:5]
                    ],
                )
                hotspots.append(hotspot)

        # Sort by risk score descending
        hotspots.sort(key=lambda x: x.risk_score, reverse=True)

        logger.info(
            "grid_hotspots_identified",
            total_hazards=len(hazards),
            grid_cells=len(grid_cells),
            hotspots_found=len(hotspots),
        )

        return hotspots

    async def identify_segment_hotspots(
        self,
        start_time: Optional[datetime] = None,
        end_time: Optional[datetime] = None,
    ) -> List[Dict[str, Any]]:
        """
        Identify hotspots per road segment.

        Aggregates hazards by road_segment_id and calculates segment risk.
        """
        hazards = await self._fetch_recent_hazards(None, start_time, end_time)

        # Group by road segment
        segment_hazards: Dict[UUID, List[HazardEvent]] = defaultdict(list)
        for hazard in hazards:
            if hazard.road_segment_id:
                segment_hazards[hazard.road_segment_id].append(hazard)

        # Fetch segment details
        segment_ids = list(segment_hazards.keys())
        if not segment_ids:
            return []

        stmt = select(RoadSegment).where(RoadSegment.id.in_(segment_ids))
        result = await self.db.execute(stmt)
        segments = {s.id: s for s in result.scalars().all()}

        hotspots = []
        for segment_id, seg_hazards in segment_hazards.items():
            if len(seg_hazards) < self.min_hazards:
                continue

            segment = segments.get(segment_id)
            hazard_types = defaultdict(int)
            severity_score = 0.0

            for h in seg_hazards:
                hazard_types[h.type] += 1
                severity_score += SEVERITY_WEIGHTS.get(h.severity, 0.1)

            risk_score = self._calculate_risk_score(
                severity_score,
                len(seg_hazards),
                hazard_types,
            )

            hotspot = {
                "road_segment_id": str(segment_id),
                "segment_name": segment.name if segment else "Unknown",
                "segment_class": segment.road_class if segment else "unknown",
                "hazard_count": len(seg_hazards),
                "hazard_types": dict(hazard_types),
                "dominant_hazard_type": self._get_dominant_hazard_type(hazard_types),
                "severity": self._calculate_severity(severity_score, len(seg_hazards)).value,
                "risk_score": risk_score,
                "geometry": segment.geometry if segment else None,
                "top_hazards": [
                    {
                        "hazard_id": h.hazard_id,
                        "type": h.type,
                        "severity": h.severity,
                        "location": h.location,
                    }
                    for h in sorted(
                        seg_hazards,
                        key=lambda x: SEVERITY_WEIGHTS.get(x.severity, 0),
                        reverse=True,
                    )[:5]
                ],
            }
            hotspots.append(hotspot)

        hotspots.sort(key=lambda x: x["risk_score"], reverse=True)
        return hotspots

    async def get_hotspot_statistics(
        self,
        start_time: Optional[datetime] = None,
        end_time: Optional[datetime] = None,
    ) -> HotspotStatistics:
        """Get overall hotspot statistics."""
        grid_hotspots = await self.identify_grid_hotspots(None, start_time, end_time)
        segment_hotspots = await self.identify_segment_hotspots(start_time, end_time)

        by_severity = defaultdict(int)
        by_status = defaultdict(int)
        total_risk = 0.0
        total_hazards = 0
        all_hazard_types = defaultdict(int)

        for hs in grid_hotspots:
            by_severity[hs.severity] += 1
            by_status[HotspotStatus.ACTIVE] += 1
            total_risk += hs.risk_score
            total_hazards += hs.hazard_count
            for h_type, count in hs.hazard_types.items():
                all_hazard_types[h_type] += count

        # Find most dangerous segment
        most_dangerous = None
        if segment_hotspots:
            most_dangerous = segment_hotspots[0]

        return HotspotStatistics(
            total_hotspots=len(grid_hotspots),
            by_severity=dict(by_severity),
            by_status=dict(by_status),
            avg_risk_score=total_risk / len(grid_hotspots) if grid_hotspots else 0.0,
            total_hazards_in_hotspots=total_hazards,
            top_hazard_types=dict(sorted(all_hazard_types.items(), key=lambda x: x[1], reverse=True)[:10]),
            most_dangerous_segment=most_dangerous,
        )

    async def create_hotspot_records(
        self,
        grid_hotspots: List[GridCellHotspot],
    ) -> List[Hotspot]:
        """
        Persist hotspot records to database.

        Note: This would require a hotspots table in the database.
        For now, returns Hotspot objects without persistence.
        """
        hotspots = []
        for i, gh in enumerate(grid_hotspots):
            center_coords = gh.center.get("coordinates", [0, 0])
            hotspot = Hotspot(
                id=uuid.uuid4(),
                hotspot_id=f"HS-{datetime.now().strftime('%Y%m%d')}-{i:04d}",
                name=f"Hotspot {gh.cell_id}",
                center_location=gh.center,
                radius_meters=self.grid_size_meters / 2,
                hazard_count=gh.hazard_count,
                dominant_hazard_type=gh.hazard_types.get("dominant", "mixed") if gh.hazard_types else "mixed",
                severity=gh.severity,
                risk_score=gh.risk_score,
                road_segment_ids=[],
                status=HotspotStatus.ACTIVE,
                first_detected_at=datetime.now(timezone.utc),
                last_updated_at=datetime.now(timezone.utc),
                metadata={
                    "grid_cell_id": gh.cell_id,
                    "bounds": gh.bounds,
                    "hazard_types": gh.hazard_types,
                },
                created_at=datetime.now(timezone.utc),
                updated_at=datetime.now(timezone.utc),
            )
            hotspots.append(hotspot)

        return hotspots


async def get_hotspot_engine(
    db: AsyncSession = Depends(get_db),
    grid_size_meters: int = DEFAULT_GRID_SIZE_METERS,
    min_hazards: int = DEFAULT_MIN_HAZARDS_FOR_HOTSPOT,
    time_window_hours: int = DEFAULT_TIME_WINDOW_HOURS,
) -> HotspotEngine:
    """Dependency injection for hotspot engine."""
    return HotspotEngine(db, grid_size_meters, min_hazards, time_window_hours)
