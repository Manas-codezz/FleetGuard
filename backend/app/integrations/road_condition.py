"""
ROADGUARD 360 - Road Condition Analysis (Build 2)

Road surface condition analysis for speed recommendations.
Integrates with hazard events, infrastructure reports, and weather
to determine road surface condition.
"""

from dataclasses import dataclass
from datetime import datetime, timezone, timedelta
from typing import Optional, Dict, Any, List
from enum import Enum
from uuid import UUID

from app.core.config import settings
from app.core.logging import get_logger
from app.integrations.weather import WeatherCondition, WeatherSnapshot, get_weather_for_location

logger = get_logger(__name__)


class RoadCondition(str, Enum):
    """Road surface conditions affecting speed."""
    DRY = "dry"
    WET = "wet"
    ICY = "icy"
    SNOW_COVERED = "snow_covered"
    DAMAGED = "damaged"
    UNDER_CONSTRUCTION = "under_construction"
    UNKNOWN = "unknown"


# Speed reduction factors for road conditions
ROAD_CONDITION_FACTORS = {
    RoadCondition.DRY: 1.0,
    RoadCondition.WET: 0.85,
    RoadCondition.ICY: 0.40,
    RoadCondition.SNOW_COVERED: 0.50,
    RoadCondition.DAMAGED: 0.75,
    RoadCondition.UNDER_CONSTRUCTION: 0.60,
    RoadCondition.UNKNOWN: 0.95,
}


@dataclass
class RoadConditionAssessment:
    """Assessment of road condition at a location."""
    condition: RoadCondition
    confidence: float  # 0-1
    factors: List[str]  # Contributing factors
    weather_snapshot: Optional[WeatherSnapshot] = None
    hazard_count: int = 0
    infrastructure_report_count: int = 0
    timestamp: datetime = None

    def __post_init__(self):
        if self.timestamp is None:
            self.timestamp = datetime.now(timezone.utc)


class RoadConditionAnalyzer:
    """
    Analyzes road conditions based on multiple data sources:
    - Weather (precipitation, temperature)
    - Hazard events (potholes, debris, damage)
    - Infrastructure reports (reported issues)
    - Historical data
    """

    def __init__(self, db_session=None):
        self.db = db_session
        # Cache for condition assessments (TTL: 2 minutes)
        self._cache: Dict[str, tuple[RoadConditionAssessment, float]] = {}
        self._cache_ttl = 120  # seconds

    def _cache_key(self, lat: float, lon: float, road_segment_id: Optional[UUID] = None) -> str:
        if road_segment_id:
            return f"segment:{road_segment_id}"
        return f"coord:{round(lat, 4)},{round(lon, 4)}"

    def _get_cached(self, key: str) -> Optional[RoadConditionAssessment]:
        if key in self._cache:
            assessment, cached_at = self._cache[key]
            import time
            if time.time() - cached_at < self._cache_ttl:
                return assessment
            else:
                del self._cache[key]
        return None

    def _set_cache(self, key: str, assessment: RoadConditionAssessment):
        import time
        self._cache[key] = (assessment, time.time())

    async def assess_condition(
        self,
        lat: float,
        lon: float,
        road_segment_id: Optional[UUID] = None,
        weather: Optional[WeatherSnapshot] = None,
    ) -> RoadConditionAssessment:
        """
        Assess road condition at a location.

        Uses weather data, hazard events, and infrastructure reports
        to determine the current road surface condition.
        """
        # Check cache
        cache_key = self._cache_key(lat, lon, road_segment_id)
        cached = self._get_cached(cache_key)
        if cached:
            logger.debug("road_condition_cache_hit", lat=lat, lon=lon)
            return cached

        # Get weather if not provided
        if weather is None:
            weather = await get_weather_for_location(lat, lon)

        factors: List[str] = []
        hazard_count = 0
        infra_count = 0

        # 1. Weather-based condition
        condition = self._infer_from_weather(weather, factors)

        # 2. Check for hazard events (if DB available)
        if self.db and road_segment_id:
            hazard_count = await self._count_hazards_on_segment(road_segment_id)
            if hazard_count > 0:
                factors.append(f"{hazard_count} active hazard(s) on segment")
                # Upgrade condition if hazards indicate damage
                if any(h.get("type") in ["pothole", "road_debris", "fallen_object"] for h in await self._get_recent_hazards(road_segment_id)):
                    condition = self._worsen_condition(condition, RoadCondition.DAMAGED)

        # 3. Check infrastructure reports
        if self.db and road_segment_id:
            infra_count = await self._count_infrastructure_reports(road_segment_id)
            if infra_count > 0:
                factors.append(f"{infra_count} infrastructure report(s)")
                # Check for construction
                if await self._has_construction_reports(road_segment_id):
                    condition = self._worsen_condition(condition, RoadCondition.UNDER_CONSTRUCTION)

        # 4. Determine confidence based on data sources
        confidence = 0.5  # Base confidence
        if weather:
            confidence += 0.2
        if hazard_count > 0:
            confidence += 0.15
        if infra_count > 0:
            confidence += 0.15
        confidence = min(confidence, 1.0)

        assessment = RoadConditionAssessment(
            condition=condition,
            confidence=confidence,
            factors=factors,
            weather_snapshot=weather,
            hazard_count=hazard_count,
            infrastructure_report_count=infra_count,
        )

        self._set_cache(cache_key, assessment)

        logger.info(
            "road_condition_assessed",
            lat=lat,
            lon=lon,
            condition=condition.value,
            confidence=confidence,
            factors=len(factors),
        )

        return assessment

    def _infer_from_weather(self, weather: Optional[WeatherSnapshot], factors: List[str]) -> RoadCondition:
        """Infer road condition from weather data."""
        if not weather:
            factors.append("No weather data available")
            return RoadCondition.UNKNOWN

        # Temperature-based inference
        if weather.temperature_c <= 0 and weather.precipitation_mm > 0:
            factors.append(f"Freezing temp ({weather.temperature_c}°C) with precipitation")
            return RoadCondition.ICY

        if weather.temperature_c <= 2 and weather.precipitation_mm > 0:
            factors.append(f"Near-freezing temp ({weather.temperature_c}°C) with precipitation")
            return RoadCondition.ICY

        if weather.condition == WeatherCondition.SNOW:
            factors.append("Snowfall reported")
            return RoadCondition.SNOW_COVERED

        if weather.condition in [WeatherCondition.RAIN, WeatherCondition.HEAVY_RAIN]:
            factors.append(f"Rain ({weather.precipitation_mm}mm/hr)")
            return RoadCondition.WET

        if weather.condition == WeatherCondition.FOG:
            factors.append("Foggy conditions")
            return RoadCondition.WET  # Fog often means damp roads

        # Clear/dry conditions
        factors.append(f"Clear weather ({weather.temperature_c}°C)")
        return RoadCondition.DRY

    def _worsen_condition(self, current: RoadCondition, worse: RoadCondition) -> RoadCondition:
        """Return the worse of two conditions based on speed factor."""
        current_factor = ROAD_CONDITION_FACTORS.get(current, 1.0)
        worse_factor = ROAD_CONDITION_FACTORS.get(worse, 1.0)
        return worse if worse_factor < current_factor else current

    async def _count_hazards_on_segment(self, segment_id: UUID) -> int:
        """Count active hazards on a road segment."""
        if not self.db:
            return 0
        try:
            from app.models.hazard import HazardEvent as HazardModel
            from sqlalchemy import select, func

            result = await self.db.execute(
                select(func.count(HazardModel.id)).where(
                    HazardModel.road_segment_id == segment_id,
                    HazardModel.status.in_(["active", "acknowledged"]),
                    HazardModel.expires_at > datetime.now(timezone.utc),
                )
            )
            return result.scalar() or 0
        except Exception as e:
            logger.debug("hazard_count_error", error=str(e))
            return 0

    async def _get_recent_hazards(self, segment_id: UUID) -> List[Dict[str, Any]]:
        """Get recent hazards on a segment."""
        if not self.db:
            return []
        try:
            from app.models.hazard import HazardEvent as HazardModel
            from sqlalchemy import select

            result = await self.db.execute(
                select(HazardModel).where(
                    HazardModel.road_segment_id == segment_id,
                    HazardModel.status.in_(["active", "acknowledged"]),
                    HazardModel.expires_at > datetime.now(timezone.utc),
                ).limit(20)
            )
            hazards = result.scalars().all()
            return [
                {"type": h.type, "severity": h.severity, "location": h.location}
                for h in hazards
            ]
        except Exception:
            return []

    async def _count_infrastructure_reports(self, segment_id: UUID) -> int:
        """Count open infrastructure reports on a segment."""
        if not self.db:
            return 0
        try:
            from app.models.infrastructure import InfrastructureReport as InfraModel
            from sqlalchemy import select, func

            result = await self.db.execute(
                select(func.count(InfraModel.id)).where(
                    InfraModel.road_segment_id == segment_id,
                    InfraModel.status.in_(["reported", "verified", "assigned", "in_progress"]),
                )
            )
            return result.scalar() or 0
        except Exception as e:
            logger.debug("infra_count_error", error=str(e))
            return 0

    async def _has_construction_reports(self, segment_id: UUID) -> bool:
        """Check for construction-related infrastructure reports."""
        if not self.db:
            return False
        try:
            from app.models.infrastructure import InfrastructureReport as InfraModel
            from sqlalchemy import select

            result = await self.db.execute(
                select(InfraModel).where(
                    InfraModel.road_segment_id == segment_id,
                    InfraModel.type == "construction",
                    InfraModel.status.in_(["reported", "verified", "assigned", "in_progress"]),
                ).limit(1)
            )
            return result.scalar_one_or_none() is not None
        except Exception:
            return False


def get_road_condition_factor(condition: RoadCondition) -> float:
    """Get speed reduction factor for a road condition."""
    return ROAD_CONDITION_FACTORS.get(condition, 1.0)
