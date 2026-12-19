"""
ROADGUARD 360 - Simulation Schemas

Pydantic schemas for simulation API requests and responses.
"""

from typing import Optional, List, Dict, Any, Literal
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict, field_validator

from app.schemas.speed import SpeedRecommendation


class MapBounds(BaseModel):
    """Map bounds for simulation area."""
    north: float
    south: float
    east: float
    west: float


class SimulationConfig(BaseModel):
    """Simulation configuration."""
    model_config = ConfigDict(extra="allow")

    vehicle_count: int = Field(default=10, ge=1, le=100)
    update_interval_ms: int = Field(default=1000, ge=100, le=10000)
    map_bounds: MapBounds = Field(default_factory=lambda: MapBounds(
        north=37.8,
        south=37.7,
        east=-122.3,
        west=-122.5,
    ))
    speed_range_kph: List[float] = Field(default_factory=lambda: [30.0, 100.0])
    hazard_probability: float = Field(default=0.05, ge=0.0, le=1.0)
    weather_cycle_enabled: bool = True

    @field_validator("speed_range_kph")
    @classmethod
    def validate_speed_range(cls, speeds: List[float]) -> List[float]:
        if len(speeds) != 2 or not 0 <= speeds[0] <= speeds[1] <= 250:
            raise ValueError("Provide a minimum and maximum speed between 0 and 250 km/h")
        return speeds


class SimulationConfigUpdate(BaseModel):
    """Partial simulation configuration update."""
    vehicle_count: Optional[int] = Field(None, ge=1, le=100)
    update_interval_ms: Optional[int] = Field(None, ge=100, le=10000)
    map_bounds: Optional[MapBounds] = None
    speed_range_kph: Optional[List[float]] = None
    hazard_probability: Optional[float] = Field(None, ge=0.0, le=1.0)
    weather_cycle_enabled: Optional[bool] = None

    @field_validator("speed_range_kph")
    @classmethod
    def validate_speed_range(cls, speeds: Optional[List[float]]) -> Optional[List[float]]:
        return None if speeds is None else SimulationConfig.validate_speed_range(speeds)


class SimulationStatus(BaseModel):
    """Simulation status response."""
    running: bool
    vehicle_count: int
    last_update: Optional[datetime] = None
    config: SimulationConfig


class SimulatedVehicleData(BaseModel):
    """Simulated vehicle data for frontend."""
    model_config = ConfigDict(from_attributes=True)

    vehicle_id: UUID
    road_segment_id: Optional[UUID] = None
    route: List[Dict[str, float]]
    current_index: int
    target_speed_kph: float
    behavior: str
    heading: float
    following_gap_m: float = 0


class SimulationStartRequest(BaseModel):
    """Request to start simulation."""
    vehicle_count: Optional[int] = Field(None, ge=1, le=100)
    reset: bool = False
    scenario: Literal["default", "v2v_pair"] = "default"


class VehiclePosition(BaseModel):
    vehicle_id: UUID
    label: str
    location: Dict[str, Any]
    timestamp: datetime
    speed_kph: float
    heading: float


class SimulationMapVehicle(VehiclePosition):
    source: str
    advisory: SpeedRecommendation
