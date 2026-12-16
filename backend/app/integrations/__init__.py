"""
ROADGUARD 360 - External Integrations (Build 2+)

Integration modules for external services:
- Weather (OpenWeatherMap)
- Road Condition Analysis
- Maps/Navigation (future)
"""

from app.integrations.weather import (
    WeatherCondition,
    WeatherSnapshot,
    OpenWeatherMapClient,
    get_weather_client,
    get_weather_for_location,
    get_weather_speed_factor,
    WEATHER_SPEED_FACTORS,
)

from app.integrations.road_condition import (
    RoadCondition,
    RoadConditionAssessment,
    RoadConditionAnalyzer,
    get_road_condition_factor,
    ROAD_CONDITION_FACTORS,
)

__all__ = [
    # Weather
    "WeatherCondition",
    "WeatherSnapshot",
    "OpenWeatherMapClient",
    "get_weather_client",
    "get_weather_for_location",
    "get_weather_speed_factor",
    "WEATHER_SPEED_FACTORS",
    # Road Condition
    "RoadCondition",
    "RoadConditionAssessment",
    "RoadConditionAnalyzer",
    "get_road_condition_factor",
    "ROAD_CONDITION_FACTORS",
]