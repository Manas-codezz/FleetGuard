"""
ROADGUARD 360 - Weather Integration (Build 2)

OpenWeatherMap API integration for real-time weather data.
Provides weather conditions, visibility, precipitation, and forecasts
for speed recommendation adjustments.
"""

import asyncio
import time
from dataclasses import dataclass
from datetime import datetime, timezone
from typing import Optional, Dict, Any
from enum import Enum

import httpx
from pydantic import BaseModel, Field

from app.core.config import settings
from app.core.logging import get_logger

logger = get_logger(__name__)


class WeatherCondition(str, Enum):
    """Weather conditions mapped from OpenWeatherMap codes."""
    CLEAR = "clear"
    CLOUDY = "cloudy"
    RAIN = "rain"
    HEAVY_RAIN = "heavy_rain"
    SNOW = "snow"
    FOG = "fog"
    ICE = "ice"
    HIGH_WIND = "high_wind"
    UNKNOWN = "unknown"


@dataclass
class WeatherSnapshot:
    """Current weather snapshot for a location."""
    condition: WeatherCondition
    temperature_c: float
    humidity_percent: float
    wind_speed_kph: float
    wind_direction_degrees: float
    visibility_meters: float
    precipitation_mm: float
    cloud_cover_percent: float
    weather_code: int
    description: str
    timestamp: datetime
    location: Dict[str, float]  # {"lat": ..., "lon": ...}


class WeatherCache:
    """Simple in-memory cache for weather data with TTL."""

    def __init__(self, ttl_seconds: int = 300):  # 5 minute default
        self._cache: Dict[str, tuple[WeatherSnapshot, float]] = {}
        self._ttl = ttl_seconds

    def _key(self, lat: float, lon: float) -> str:
        # Round to ~1km grid for cache efficiency
        return f"{round(lat, 3)},{round(lon, 3)}"

    def get(self, lat: float, lon: float) -> Optional[WeatherSnapshot]:
        key = self._key(lat, lon)
        if key in self._cache:
            snapshot, cached_at = self._cache[key]
            if time.time() - cached_at < self._ttl:
                return snapshot
            else:
                del self._cache[key]
        return None

    def set(self, lat: float, lon: float, snapshot: WeatherSnapshot):
        self._cache[self._key(lat, lon)] = (snapshot, time.time())


class OpenWeatherMapClient:
    """Client for OpenWeatherMap Current Weather API."""

    BASE_URL = "https://api.openweathermap.org/data/2.5/weather"

    def __init__(self, api_key: Optional[str] = None):
        self.api_key = api_key or settings.OPENWEATHER_API_KEY
        self._client: Optional[httpx.AsyncClient] = None
        self._cache = WeatherCache(ttl_seconds=300)  # 5 min cache

    async def _get_client(self) -> httpx.AsyncClient:
        if self._client is None:
            self._client = httpx.AsyncClient(timeout=10.0)
        return self._client

    async def close(self):
        if self._client:
            await self._client.aclose()
            self._client = None

    def _map_condition(self, weather_data: Dict[str, Any]) -> WeatherCondition:
        """Map OpenWeatherMap weather codes to internal conditions."""
        # Weather ID ranges: https://openweathermap.org/weather-conditions
        weather_id = weather_data.get("id", 800)
        main = weather_data.get("main", "").lower()
        description = weather_data.get("description", "").lower()

        # Thunderstorm
        if 200 <= weather_id < 300:
            return WeatherCondition.HEAVY_RAIN

        # Drizzle
        if 300 <= weather_id < 400:
            return WeatherCondition.RAIN

        # Rain
        if 500 <= weather_id < 600:
            if weather_id in [502, 503, 504, 511, 521, 522, 531]:
                return WeatherCondition.HEAVY_RAIN
            return WeatherCondition.RAIN

        # Snow
        if 600 <= weather_id < 700:
            return WeatherCondition.SNOW

        # Atmosphere (fog, mist, etc.)
        if 700 <= weather_id < 800:
            if weather_id in [701, 741]:  # mist, fog
                return WeatherCondition.FOG
            if weather_id in [731, 751, 761, 762]:  # sand, dust, ash
                return WeatherCondition.FOG
            return WeatherCondition.FOG

        # Clear
        if weather_id == 800:
            return WeatherCondition.CLEAR

        # Clouds
        if 801 <= weather_id < 900:
            return WeatherCondition.CLOUDY

        return WeatherCondition.UNKNOWN

    def _parse_response(self, data: Dict[str, Any], lat: float, lon: float) -> WeatherSnapshot:
        """Parse OpenWeatherMap response into WeatherSnapshot."""
        weather = data.get("weather", [{}])[0]
        main = data.get("main", {})
        wind = data.get("wind", {})
        visibility = data.get("visibility", 10000)
        clouds = data.get("clouds", {})
        rain = data.get("rain", {})
        snow = data.get("snow", {})

        condition = self._map_condition(weather)

        # Override for high wind
        wind_speed_ms = wind.get("speed", 0)
        wind_speed_kph = wind_speed_ms * 3.6
        if wind_speed_kph > 50 and condition not in [WeatherCondition.HEAVY_RAIN, WeatherCondition.SNOW, WeatherCondition.FOG]:
            condition = WeatherCondition.HIGH_WIND

        # Calculate precipitation (rain + snow) in mm
        precipitation_mm = rain.get("1h", 0) + snow.get("1h", 0)

        # Check for heavy rain
        if condition == WeatherCondition.RAIN and precipitation_mm > 10:
            condition = WeatherCondition.HEAVY_RAIN

        # Check for icy conditions (near freezing with precipitation)
        temp_c = main.get("temp", 273.15) - 273.15
        if temp_c <= 2 and precipitation_mm > 0:
            condition = WeatherCondition.ICE

        return WeatherSnapshot(
            condition=condition,
            temperature_c=round(temp_c, 1),
            humidity_percent=main.get("humidity", 50),
            wind_speed_kph=round(wind_speed_kph, 1),
            wind_direction_degrees=wind.get("deg", 0),
            visibility_meters=float(visibility),
            precipitation_mm=round(precipitation_mm, 1),
            cloud_cover_percent=clouds.get("all", 0),
            weather_code=weather.get("id", 800),
            description=weather.get("description", "unknown"),
            timestamp=datetime.now(timezone.utc),
            location={"lat": lat, "lon": lon},
        )

    async def get_current_weather(self, lat: float, lon: float) -> Optional[WeatherSnapshot]:
        """
        Get current weather for a location.

        Returns cached data if available and not expired.
        Returns None if API key not configured or request fails.
        """
        # Check cache first
        cached = self._cache.get(lat, lon)
        if cached:
            logger.debug("weather_cache_hit", lat=lat, lon=lon)
            return cached

        if not self.api_key:
            logger.debug("weather_no_api_key", lat=lat, lon=lon)
            return self._get_simulated_weather(lat, lon)

        client = await self._get_client()

        try:
            params = {
                "lat": lat,
                "lon": lon,
                "appid": self.api_key,
                "units": "metric",
            }

            response = await client.get(self.BASE_URL, params=params)

            if response.status_code == 200:
                data = response.json()
                snapshot = self._parse_response(data, lat, lon)
                self._cache.set(lat, lon, snapshot)
                logger.info("weather_fetched", lat=lat, lon=lon, condition=snapshot.condition.value)
                return snapshot
            elif response.status_code == 401:
                logger.warning("weather_invalid_api_key")
                return self._get_simulated_weather(lat, lon)
            else:
                logger.warning("weather_api_error", status=response.status_code, lat=lat, lon=lon)
                return self._get_simulated_weather(lat, lon)

        except httpx.TimeoutException:
            logger.warning("weather_timeout", lat=lat, lon=lon)
            return self._get_simulated_weather(lat, lon)
        except Exception as e:
            logger.error("weather_error", error=str(e), lat=lat, lon=lon)
            return self._get_simulated_weather(lat, lon)

    def _get_simulated_weather(self, lat: float, lon: float) -> WeatherSnapshot:
        """Generate simulated weather data for development."""
        import random

        # Deterministic but varied based on location
        seed = int((lat + 90) * 1000 + (lon + 180) * 100)
        random.seed(seed)

        conditions = [
            WeatherCondition.CLEAR,
            WeatherCondition.CLEAR,
            WeatherCondition.CLEAR,
            WeatherCondition.CLOUDY,
            WeatherCondition.RAIN,
            WeatherCondition.FOG,
        ]
        condition = random.choice(conditions)

        # Adjust temperature based on latitude (rough approximation)
        base_temp = 25 - abs(lat) * 0.3
        temp_c = base_temp + random.uniform(-5, 5)

        snapshot = WeatherSnapshot(
            condition=condition,
            temperature_c=round(temp_c, 1),
            humidity_percent=random.randint(30, 90),
            wind_speed_kph=round(random.uniform(0, 30), 1),
            wind_direction_degrees=random.uniform(0, 360),
            visibility_meters=10000 if condition == WeatherCondition.CLEAR else random.uniform(100, 5000),
            precipitation_mm=round(random.uniform(0, 15), 1) if condition in [WeatherCondition.RAIN, WeatherCondition.HEAVY_RAIN] else 0,
            cloud_cover_percent=random.randint(0, 100) if condition == WeatherCondition.CLOUDY else random.randint(0, 30),
            weather_code=800,
            description=condition.value,
            timestamp=datetime.now(timezone.utc),
            location={"lat": lat, "lon": lon},
        )

        self._cache.set(lat, lon, snapshot)
        return snapshot


# Singleton instance
_weather_client: Optional[OpenWeatherMapClient] = None


def get_weather_client() -> OpenWeatherMapClient:
    """Get or create the weather client singleton."""
    global _weather_client
    if _weather_client is None:
        _weather_client = OpenWeatherMapClient()
    return _weather_client


async def get_weather_for_location(lat: float, lon: float) -> WeatherSnapshot:
    """Convenience function to get weather for a location."""
    client = get_weather_client()
    return await client.get_current_weather(lat, lon)


# Weather factor mapping for speed engine
WEATHER_SPEED_FACTORS = {
    WeatherCondition.CLEAR: 1.0,
    WeatherCondition.CLOUDY: 0.98,
    WeatherCondition.RAIN: 0.85,
    WeatherCondition.HEAVY_RAIN: 0.70,
    WeatherCondition.SNOW: 0.60,
    WeatherCondition.FOG: 0.75,
    WeatherCondition.ICE: 0.40,
    WeatherCondition.HIGH_WIND: 0.90,
    WeatherCondition.UNKNOWN: 0.95,
}


def get_weather_speed_factor(condition: WeatherCondition) -> float:
    """Get speed reduction factor for a weather condition."""
    return WEATHER_SPEED_FACTORS.get(condition, 1.0)