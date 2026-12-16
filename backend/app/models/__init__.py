"""
ROADGUARD 360 - Database Models

All SQLAlchemy models are imported here to ensure they're registered
with Base.metadata for table creation.
"""

from app.models.user import User
from app.models.vehicle import Vehicle
from app.models.telemetry import VehicleTelemetry
from app.models.road import RoadSegment
from app.models.ai_detection import AIDetection
from app.models.hazard import HazardEvent
from app.models.infrastructure import InfrastructureReport
from app.models.authority import AuthorityAction

__all__ = [
    "User",
    "Vehicle",
    "VehicleTelemetry",
    "RoadSegment",
    "AIDetection",
    "HazardEvent",
    "InfrastructureReport",
    "AuthorityAction",
]