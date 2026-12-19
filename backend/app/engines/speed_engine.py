"""
ROADGUARD 360 - Speed Recommendation Engine (Build 2)

Core computation engine for context-aware safe speed recommendations.
Implements rule-based logic considering:
- Posted speed limits
- Road curvature
- Weather conditions
- Visibility
- Detected hazards
- Traffic density
- Road surface condition
"""

import math
import uuid
from dataclasses import dataclass, field
from datetime import datetime, timedelta, timezone
from sqlalchemy.ext.asyncio import AsyncSession
from typing import Optional, List, Dict, Any
from enum import Enum

from app.schemas.speed import SpeedFactor, SpeedFactorType, SpeedFactorSeverity, SpeedRecommendationRequest, SpeedRecommendationResponse
from app.schemas.road import RoadSegment, CurvatureData, CurvePoint, CurveSeverity
from app.integrations import (
    WeatherCondition,
    WeatherSnapshot,
    get_weather_for_location,
    get_weather_speed_factor,
    RoadCondition,
    RoadConditionAssessment,
    RoadConditionAnalyzer,
    get_road_condition_factor,
)
from app.core.logging import get_logger

logger = get_logger(__name__)


class SpeedEngineConfig:
    """Configuration for speed recommendation engine."""

    # Base curve speed formula constants
    # v = sqrt(g * R * (e + f)) where g=9.81, e=superelevation, f=friction
    # Simplified: v_max ≈ sqrt(127 * R * (e + f)) in km/h
    GRAVITY = 9.81
    DEFAULT_SUPER_ELEVATION = 0.06  # 6% typical max
    DEFAULT_FRICTION_DRY = 0.7
    DEFAULT_FRICTION_WET = 0.4
    DEFAULT_FRICTION_ICY = 0.1

    # Speed reduction factors (percentage of base speed)
    WEATHER_FACTORS = {
        "clear": 1.0,
        "cloudy": 0.98,
        "rain": 0.85,
        "heavy_rain": 0.70,
        "snow": 0.60,
        "fog": 0.75,
        "ice": 0.40,
        "high_wind": 0.90,
    }

    VISIBILITY_THRESHOLDS = [
        (50, 0.50),   # < 50m: 50% speed
        (100, 0.65),  # < 100m: 65% speed
        (200, 0.80),  # < 200m: 80% speed
        (500, 0.90),  # < 500m: 90% speed
        (1000, 0.95), # < 1000m: 95% speed
    ]

    HAZARD_SEVERITY_FACTORS = {
        "low": 0.95,
        "medium": 0.80,
        "high": 0.65,
        "critical": 0.40,
    }

    TRAFFIC_DENSITY_FACTORS = {
        "free_flow": 1.0,
        "light": 0.95,
        "moderate": 0.85,
        "heavy": 0.70,
        "congested": 0.50,
    }

    ROAD_CONDITION_FACTORS = {
        "dry": 1.0,
        "wet": 0.85,
        "icy": 0.40,
        "snow_covered": 0.50,
        "damaged": 0.75,
        "under_construction": 0.60,
    }

    # Minimum safe speeds by road class (km/h)
    MIN_SPEEDS = {
        "highway": 40,
        "arterial": 30,
        "collector": 25,
        "local": 20,
        "rural": 30,
    }

    # Maximum advisory speed (never exceed posted limit by more than this)
    MAX_ADVISORY_OVER_LIMIT = 10


@dataclass
class SpeedContext:
    """Context for speed recommendation calculation."""

    # Input from request
    vehicle_id: uuid.UUID
    location: Dict[str, Any]
    current_speed_kph: float
    road_segment: Optional[RoadSegment] = None
    db_session: Optional[Any] = None  # Database session for fetching hazards/reports

    # Environmental data (populated from integrations)
    weather: Optional[WeatherSnapshot] = None
    road_condition_assessment: Optional[RoadConditionAssessment] = None

    # Hazard data
    nearby_hazards: List[Dict[str, Any]] = field(default_factory=list)

    # Traffic data
    traffic_density: str = "free_flow"

    # Time of day (0-23)
    hour_of_day: int = 12

    @property
    def weather_condition(self) -> str:
        """Get weather condition string for backward compatibility."""
        return self.weather.condition.value if self.weather else "clear"

    @property
    def visibility_meters(self) -> float:
        """Get visibility from weather data."""
        return self.weather.visibility_meters if self.weather else 10000.0

    @property
    def road_condition(self) -> str:
        """Get road condition string for backward compatibility."""
        return self.road_condition_assessment.condition.value if self.road_condition_assessment else "dry"

    @property
    def temperature_c(self) -> float:
        """Get temperature from weather data."""
        return self.weather.temperature_c if self.weather else 20.0

    @property
    def precipitation_mm(self) -> float:
        """Get precipitation from weather data."""
        return self.weather.precipitation_mm if self.weather else 0.0


@dataclass
class CurveSpeedResult:
    """Result of curve speed calculation."""

    recommended_speed_kph: float
    limiting_curve: Optional[CurvePoint] = None
    factor: Optional[SpeedFactor] = None


class SpeedRecommendationEngine:
    """
    Core engine for calculating context-aware speed recommendations.

    Uses rule-based physics-informed calculations for:
    1. Curve speed limits (centripetal force / friction)
    2. Weather adjustments
    3. Visibility adjustments
    4. Hazard proximity adjustments
    5. Traffic density adjustments
    6. Road surface condition adjustments
    """

    def __init__(self, config: Optional[SpeedEngineConfig] = None):
        self.config = config or SpeedEngineConfig()

    async def calculate_recommendation_async(self, context: SpeedContext) -> SpeedRecommendationResponse:
        """
        Calculate full speed recommendation based on all factors (async version).

        Fetches weather and road condition data before calculating.

        Returns a SpeedRecommendationResponse with:
        - Recommended speed (lowest of all limiting factors)
        - Posted speed limit
        - Individual factor contributions
        - Overall risk level
        """
        logger.info("calculating_speed_recommendation_async", vehicle_id=str(context.vehicle_id))

        # Fetch weather data if not already provided
        if context.weather is None and context.location:
            coords = context.location.get("coordinates", [0, 0])
            if len(coords) == 2:
                lon, lat = coords[0], coords[1]
                context.weather = await get_weather_for_location(lat, lon)

        # Fetch road condition assessment if not provided
        if context.road_condition_assessment is None and context.location and context.db_session:
            coords = context.location.get("coordinates", [0, 0])
            if len(coords) == 2:
                lon, lat = coords[0], coords[1]
                analyzer = RoadConditionAnalyzer(context.db_session)
                context.road_condition_assessment = await analyzer.assess_condition(
                    lat=lat,
                    lon=lon,
                    road_segment_id=context.road_segment.id if context.road_segment else None,
                    weather=context.weather,
                )

        # Also fetch nearby hazards from database if available
        if context.db_session and context.road_segment and not context.nearby_hazards:
            context.nearby_hazards = await self._fetch_nearby_hazards(context)

        # Now calculate using the sync method (which uses the populated context)
        return self.calculate_recommendation(context)

    def calculate_recommendation(self, context: SpeedContext) -> SpeedRecommendationResponse:
        """
        Calculate full speed recommendation based on all factors (sync version).

        Assumes weather and road condition data are already populated in context.

        Returns a SpeedRecommendationResponse with:
        - Recommended speed (lowest of all limiting factors)
        - Posted speed limit
        - Individual factor contributions
        - Overall risk level
        """
        logger.info("calculating_speed_recommendation", vehicle_id=str(context.vehicle_id))

        factors: List[SpeedFactor] = []
        limiting_speeds: List[float] = []

        # 1. Posted speed limit (baseline)
        posted_limit = self._get_posted_limit(context)
        limiting_speeds.append(posted_limit)
        factors.append(SpeedFactor(
            type=SpeedFactorType.SPEED_LIMIT,
            description=f"Posted speed limit: {posted_limit} km/h",
            impact_kph=0,
            severity=SpeedFactorSeverity.MINOR,
            confidence=1.0,
        ))

        # 2. Curve speed limit (physics-based)
        curve_result = self._calculate_curve_speed(context)
        if curve_result.recommended_speed_kph < posted_limit:
            limiting_speeds.append(curve_result.recommended_speed_kph)
            if curve_result.factor:
                factors.append(curve_result.factor)

        # 3. Weather adjustment (using integration)
        weather_factor = get_weather_speed_factor(context.weather.condition) if context.weather else 1.0
        if weather_factor < 1.0:
            adjusted_speed = posted_limit * weather_factor
            limiting_speeds.append(adjusted_speed)
            factors.append(SpeedFactor(
                type=SpeedFactorType.WEATHER,
                description=f"Weather: {context.weather_condition} (factor: {weather_factor:.2f})",
                impact_kph=adjusted_speed - posted_limit,
                severity=self._severity_from_factor(weather_factor),
                confidence=0.9,
            ))

        # 4. Visibility adjustment
        visibility_factor = self._calculate_visibility_factor(context)
        if visibility_factor < 1.0:
            adjusted_speed = posted_limit * visibility_factor
            limiting_speeds.append(adjusted_speed)
            factors.append(SpeedFactor(
                type=SpeedFactorType.VISIBILITY,
                description=f"Visibility: {context.visibility_meters:.0f}m (factor: {visibility_factor:.2f})",
                impact_kph=adjusted_speed - posted_limit,
                severity=self._severity_from_factor(visibility_factor),
                confidence=0.85,
            ))

        # 5. Hazard proximity adjustment
        hazard_factor, hazard_factor_obj = self._calculate_hazard_factor(context)
        if hazard_factor < 1.0:
            adjusted_speed = posted_limit * hazard_factor
            limiting_speeds.append(adjusted_speed)
            if hazard_factor_obj:
                factors.append(hazard_factor_obj)

        # 6. Traffic density adjustment
        traffic_factor = self._calculate_traffic_factor(context)
        if traffic_factor < 1.0:
            adjusted_speed = posted_limit * traffic_factor
            limiting_speeds.append(adjusted_speed)
            factors.append(SpeedFactor(
                type=SpeedFactorType.TRAFFIC,
                description=f"Traffic: {context.traffic_density} (factor: {traffic_factor:.2f})",
                impact_kph=adjusted_speed - posted_limit,
                severity=self._severity_from_factor(traffic_factor),
                confidence=0.7,
            ))

        # 7. Road condition adjustment (using integration)
        road_condition_factor = get_road_condition_factor(context.road_condition_assessment.condition) if context.road_condition_assessment else 1.0
        if road_condition_factor < 1.0:
            adjusted_speed = posted_limit * road_condition_factor
            limiting_speeds.append(adjusted_speed)
            factors.append(SpeedFactor(
                type=SpeedFactorType.ROAD_CONDITION,
                description=f"Road: {context.road_condition} (factor: {road_condition_factor:.2f})",
                impact_kph=adjusted_speed - posted_limit,
                severity=self._severity_from_factor(road_condition_factor),
                confidence=context.road_condition_assessment.confidence if context.road_condition_assessment else 0.8,
            ))

        # Determine final recommended speed (minimum of all limiting factors)
        recommended_speed = min(limiting_speeds)

        # Apply minimum speed floor by road class
        min_speed = self.config.MIN_SPEEDS.get(
            context.road_segment.road_class if context.road_segment else "rural",
            20
        )
        recommended_speed = max(recommended_speed, min_speed)

        # Cap at posted limit + small buffer
        recommended_speed = min(recommended_speed, posted_limit + self.config.MAX_ADVISORY_OVER_LIMIT)

        # Round to nearest 5 km/h for display
        recommended_speed = round(recommended_speed / 5) * 5

        # Determine risk level
        risk_level = self._determine_risk_level(
            context.current_speed_kph,
            recommended_speed,
            posted_limit,
            factors
        )

        # Valid for 5 minutes
        valid_until = datetime.now(timezone.utc) + timedelta(minutes=5)

        response = SpeedRecommendationResponse(
            vehicle_id=context.vehicle_id,
            location=context.location,
            current_speed_kph=context.current_speed_kph,
            recommended_speed_kph=recommended_speed,
            posted_speed_limit_kph=posted_limit,
            risk_level=risk_level,
            factors=factors,
            valid_until=valid_until,
        )

        logger.info(
            "speed_recommendation_calculated",
            vehicle_id=str(context.vehicle_id),
            current=context.current_speed_kph,
            recommended=recommended_speed,
            limit=posted_limit,
            risk=risk_level,
            factor_count=len(factors),
        )

        return response

    async def _fetch_nearby_hazards(self, context: SpeedContext) -> List[Dict[str, Any]]:
        """Fetch nearby active hazards from database."""
        if not context.db_session or not context.road_segment:
            return []

        try:
            from app.models.hazard import HazardEvent as HazardModel
            from sqlalchemy import select
            from datetime import datetime, timezone

            result = await context.db_session.execute(
                select(HazardModel).where(
                    HazardModel.road_segment_id == context.road_segment.id,
                    HazardModel.status.in_(["active", "acknowledged"]),
                    HazardModel.expires_at > datetime.now(timezone.utc),
                ).limit(20)
            )
            hazards = result.scalars().all()

            # Calculate distances from current location
            current_coords = context.location.get("coordinates", [0, 0])
            if len(current_coords) != 2:
                return []

            import math
            current_lon, current_lat = current_coords

            hazard_list = []
            for h in hazards:
                hazard_coords = h.location.get("coordinates", [0, 0])
                if len(hazard_coords) == 2:
                    hazard_lon, hazard_lat = hazard_coords
                    # Simple haversine distance approximation
                    dlat = math.radians(hazard_lat - current_lat)
                    dlon = math.radians(hazard_lon - current_lon)
                    a = math.sin(dlat/2)**2 + math.cos(math.radians(current_lat)) * math.cos(math.radians(hazard_lat)) * math.sin(dlon/2)**2
                    distance = 6371000 * 2 * math.atan2(math.sqrt(a), math.sqrt(1-a))

                    hazard_list.append({
                        "type": h.type,
                        "severity": h.severity,
                        "distance_meters": distance,
                        "location": h.location,
                    })

            return hazard_list
        except Exception as e:
            logger.debug("fetch_hazards_error", error=str(e))
            return []

    def _get_posted_limit(self, context: SpeedContext) -> float:
        """Get posted speed limit from road segment or default."""
        if context.road_segment:
            return float(context.road_segment.speed_limit_kph)
        return 80.0  # Default

    def _calculate_curve_speed(self, context: SpeedContext) -> CurveSpeedResult:
        """Calculate safe speed based on road curvature using physics model."""
        if not context.road_segment or not context.road_segment.curvature:
            return CurveSpeedResult(recommended_speed_kph=float('inf'))

        curvature_data = context.road_segment.curvature
        sharp_curves = curvature_data.get("sharp_curves", [])

        if not sharp_curves:
            # Use average curvature if no sharp curves defined
            avg_curvature = curvature_data.get("avg_curvature", 0)
            if avg_curvature > 0:
                radius = 1.0 / avg_curvature
                return self._compute_curve_speed(radius, context)

            return CurveSpeedResult(recommended_speed_kph=float('inf'))

        # Find the most limiting curve (sharpest)
        min_speed = float('inf')
        limiting_curve = None

        for curve_dict in sharp_curves:
            curve = CurvePoint(**curve_dict) if isinstance(curve_dict, dict) else curve_dict
            curve_speed = self._compute_curve_speed(curve.radius_meters, context)
            if curve_speed.recommended_speed_kph < min_speed:
                min_speed = curve_speed.recommended_speed_kph
                limiting_curve = curve

        if limiting_curve:
            # Create factor for the limiting curve
            factor = SpeedFactor(
                type=SpeedFactorType.CURVE,
                description=f"Sharp curve ahead (R={limiting_curve.radius_meters:.0f}m, θ={limiting_curve.angle_degrees:.0f}°)",
                impact_kph=min_speed - self._get_posted_limit(context),
                severity=self._curve_severity_to_factor_severity(limiting_curve.severity),
                confidence=0.95,
            )
            return CurveSpeedResult(
                recommended_speed_kph=min_speed,
                limiting_curve=limiting_curve,
                factor=factor,
            )

        return CurveSpeedResult(recommended_speed_kph=float('inf'))

    def _compute_curve_speed(self, radius_meters: float, context: SpeedContext) -> CurveSpeedResult:
        """
        Compute safe speed for a curve using physics model.

        v = sqrt(g * R * (e + f))
        where:
        - g = 9.81 m/s²
        - R = radius in meters
        - e = superelevation (banking)
        - f = friction coefficient
        """
        # Determine friction coefficient based on road condition
        friction_map = {
            "dry": self.config.DEFAULT_FRICTION_DRY,
            "wet": self.config.DEFAULT_FRICTION_WET,
            "icy": self.config.DEFAULT_FRICTION_ICY,
            "snow_covered": 0.2,
            "damaged": 0.5,
        }
        friction = friction_map.get(context.road_condition, self.config.DEFAULT_FRICTION_DRY)

        # Adjust for weather
        if context.weather_condition in ["rain", "heavy_rain"]:
            friction = min(friction, self.config.DEFAULT_FRICTION_WET)
        elif context.weather_condition in ["ice", "snow"]:
            friction = min(friction, self.config.DEFAULT_FRICTION_ICY)

        # Typical superelevation (6% max for highways, less for local roads)
        superelevation = 0.06
        if context.road_segment and context.road_segment.road_class in ["local", "rural"]:
            superelevation = 0.04

        # Calculate max safe speed in m/s
        max_speed_ms = math.sqrt(self.config.GRAVITY * radius_meters * (superelevation + friction))
        max_speed_kph = max_speed_ms * 3.6

        # Apply safety margin (85% of theoretical max)
        safe_speed_kph = max_speed_kph * 0.85

        return CurveSpeedResult(recommended_speed_kph=safe_speed_kph)

    def _calculate_weather_factor(self, context: SpeedContext) -> float:
        """Calculate speed reduction factor for weather."""
        return self.config.WEATHER_FACTORS.get(context.weather_condition.lower(), 1.0)

    def _calculate_visibility_factor(self, context: SpeedContext) -> float:
        """Calculate speed reduction factor for visibility."""
        vis = context.visibility_meters
        for threshold, factor in self.config.VISIBILITY_THRESHOLDS:
            if vis < threshold:
                return factor
        return 1.0

    def _calculate_hazard_factor(self, context: SpeedContext) -> tuple[float, Optional[SpeedFactor]]:
        """Calculate speed reduction factor for nearby hazards."""
        if not context.nearby_hazards:
            return 1.0, None

        # Find the most severe hazard within relevant distance
        min_factor = 1.0
        worst_hazard = None

        for hazard in context.nearby_hazards:
            distance = hazard.get("distance_meters", 9999)
            severity = hazard.get("severity", "low")
            hazard_type = hazard.get("type", "unknown")

            # Only consider hazards within 500m
            if distance > 500:
                continue

            # Distance-based factor (closer = more reduction)
            distance_factor = max(0.3, 1.0 - (500 - distance) / 500 * 0.5)

            # Severity-based factor
            severity_factor = self.config.HAZARD_SEVERITY_FACTORS.get(severity, 0.9)

            combined_factor = distance_factor * severity_factor

            if combined_factor < min_factor:
                min_factor = combined_factor
                worst_hazard = hazard

        if worst_hazard:
            factor = SpeedFactor(
                type=SpeedFactorType.HAZARD,
                description=f"Hazard: {worst_hazard.get('type', 'unknown')} at {worst_hazard.get('distance_meters', 0):.0f}m ({worst_hazard.get('severity', 'low')})",
                impact_kph=(min_factor - 1.0) * self._get_posted_limit(context),
                severity=self._severity_from_factor(min_factor),
                confidence=0.8,
            )
            return min_factor, factor

        return 1.0, None

    def _calculate_traffic_factor(self, context: SpeedContext) -> float:
        """Calculate speed reduction factor for traffic density."""
        return self.config.TRAFFIC_DENSITY_FACTORS.get(context.traffic_density.lower(), 1.0)

    def _calculate_road_condition_factor(self, context: SpeedContext) -> float:
        """Calculate speed reduction factor for road surface condition."""
        return self.config.ROAD_CONDITION_FACTORS.get(context.road_condition.lower(), 1.0)

    def _severity_from_factor(self, factor: float) -> SpeedFactorSeverity:
        """Convert speed factor to severity level."""
        if factor >= 0.9:
            return SpeedFactorSeverity.MINOR
        elif factor >= 0.7:
            return SpeedFactorSeverity.MODERATE
        elif factor >= 0.5:
            return SpeedFactorSeverity.MAJOR
        return SpeedFactorSeverity.CRITICAL

    def _curve_severity_to_factor_severity(self, severity: CurveSeverity) -> SpeedFactorSeverity:
        """Map curve severity to factor severity."""
        mapping = {
            CurveSeverity.MILD: SpeedFactorSeverity.MINOR,
            CurveSeverity.MODERATE: SpeedFactorSeverity.MODERATE,
            CurveSeverity.SHARP: SpeedFactorSeverity.MAJOR,
            CurveSeverity.EXTREME: SpeedFactorSeverity.CRITICAL,
        }
        return mapping.get(severity, SpeedFactorSeverity.MODERATE)

    def _determine_risk_level(
        self,
        current_speed: float,
        recommended_speed: float,
        posted_limit: float,
        factors: List[SpeedFactor],
    ) -> str:
        """Determine overall risk level based on speed differential and factors."""
        # Check for critical factors
        has_critical = any(f.severity == SpeedFactorSeverity.CRITICAL for f in factors)
        has_major = any(f.severity == SpeedFactorSeverity.MAJOR for f in factors)

        # Speed exceedance ratio
        if recommended_speed > 0:
            exceedance = (current_speed - recommended_speed) / recommended_speed
        else:
            exceedance = 0

        if has_critical or exceedance > 0.5:
            return "danger"
        elif has_major or exceedance > 0.3:
            return "warning"
        elif exceedance > 0.1:
            return "caution"
        elif current_speed > posted_limit:
            return "caution"
        return "safe"


# Singleton instance
_speed_engine_instance: Optional[SpeedRecommendationEngine] = None


async def calculate_and_store_recommendation(
    db: AsyncSession, context: SpeedContext, *, source: str, timestamp: Optional[datetime] = None
) -> SpeedRecommendationResponse:
    from app.models.road import SpeedRecommendationModel

    recommendation = await get_speed_engine().calculate_recommendation_async(context)
    db.add(SpeedRecommendationModel(
        vehicle_id=context.vehicle_id,
        road_segment_id=context.road_segment.id if context.road_segment else None,
        location=context.location,
        current_speed_kph=context.current_speed_kph,
        recommended_speed_kph=recommendation.recommended_speed_kph,
        posted_speed_limit_kph=recommendation.posted_speed_limit_kph,
        risk_level=recommendation.risk_level,
        factors=[factor.model_dump(mode="json") for factor in recommendation.factors],
        valid_until=recommendation.valid_until,
        source=source,
        created_at=timestamp or datetime.now(timezone.utc),
    ))
    return recommendation


def get_speed_engine() -> SpeedRecommendationEngine:
    """Get or create the speed engine singleton."""
    global _speed_engine_instance
    if _speed_engine_instance is None:
        _speed_engine_instance = SpeedRecommendationEngine()
    return _speed_engine_instance
