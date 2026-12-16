"""
ROADGUARD 360 - Simulation Schemas

Pydantic schemas for simulation API requests and responses.
"""

from typing import Optional, List, Dict, Any
from uuid import UUID
from datetime import datetime
from pydantic import BaseModel, Field, ConfigDict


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


class SimulationConfigUpdate(BaseModel):
    """Partial simulation configuration update."""
    vehicle_count: Optional[int] = Field(None, ge=1, le=100)
    update_interval_ms: Optional[int] = Field(None, ge=100, le=10000)
    map_bounds: Optional[MapBounds] = None
    speed_range_kph: Optional[List[float]] = None
    hazard_probability: Optional[float] = Field(None, ge=0.0, le=1.0)
    weather_cycle_enabled: Optional[bool] = None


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
    vehicle_ref: Any = None  # Will be populated with Vehicle model
    route: List[Dict[str, float]]
    current_index: int
    target_speed_kph: float
    behavior: str
    heading: float


class SimulationStartRequest(BaseModel):
    """Request to start simulation."""
    vehicle_count: Optional[int] = None
    reset: bool = False