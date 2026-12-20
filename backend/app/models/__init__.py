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
from app.models.risk import RiskAssessmentRecord
from app.models.v2v import V2VMessageRecord
from app.models.device import DeviceRecord
from app.models.simulation import SimulationState
from app.models.session import RevokedAccessToken
from app.models.driver_message import DriverTextMessage
from app.models.gateway import GatewayCameraFrame, GatewayCredential, GatewayDelivery, GatewayEventRecord

__all__ = [
    "User",
    "Vehicle",
    "VehicleTelemetry",
    "RoadSegment",
    "AIDetection",
    "HazardEvent",
    "InfrastructureReport",
    "AuthorityAction",
    "RiskAssessmentRecord",
    "V2VMessageRecord",
    "DeviceRecord",
    "SimulationState",
    "RevokedAccessToken",
    "DriverTextMessage",
    "GatewayCredential",
    "GatewayDelivery",
    "GatewayEventRecord",
]
