"""
ROADGUARD 360 - Schemas Package
"""

from app.schemas.auth import (
    UserCreate,
    UserRead,
    UserUpdate,
    LoginRequest,
    LoginResponse,
    RefreshTokenRequest,
    RefreshTokenResponse,
    TokenPayload,
)

from app.schemas.vehicle import (
    VehicleType,
    VehicleStatus,
    VehicleCapabilities,
    VehicleBase,
    VehicleCreate,
    VehicleUpdate,
    VehicleRead,
    VehicleListResponse,
)

from app.schemas.telemetry import (
    TelemetryCreate,
    TelemetryRead,
    TelemetryIngestRequest,
    TelemetryIngestResponse,
)

from app.schemas.simulation import (
    SimulationConfig,
    SimulationConfigUpdate,
    SimulationStatus,
    SimulatedVehicleData,
    SimulationStartRequest,
)

from app.schemas.speed import (
    SpeedFactorType,
    SpeedFactorSeverity,
    SpeedFactor,
    SpeedRecommendationRequest,
    SpeedRecommendation,
    SpeedRecommendationResponse,
    RoadSegmentSpeedProfile,
)

from app.schemas.hazard import (
    HazardType,
    HazardSeverity,
    HazardStatus,
    BoundingBox,
    HazardMetadata,
    HazardBase,
    HazardCreate,
    HazardUpdate,
    HazardRead,
    HazardEvent,
    HazardListResponse,
)

from app.schemas.ai_detection import (
    HazardType as AIHazardType,
    HazardSeverity as AIHazardSeverity,
    BoundingBox as AIBoundingBox,
    VelocityVector,
    DetectionResult,
    DataSource,
    AIDetectionBase,
    AIDetectionCreate,
    AIDetectionRead,
    AIDetection,
    AIDetectionListResponse,
)

from app.schemas.risk import (
    RiskLevel,
    RiskCategory,
    DataSource as RiskDataSource,
    RiskFactor,
    RiskAssessmentRequest,
    RiskAssessmentBase,
    RiskAssessmentCreate,
    RiskAssessmentRead,
    RiskAssessment,
    RiskAssessmentResponse,
)

from app.schemas.road import (
    RoadClass,
    SurfaceType,
    CurveSeverity,
    CurvePoint,
    CurvatureData,
    RoadSegmentBase,
    RoadSegmentCreate,
    RoadSegmentUpdate,
    RoadSegmentRead,
    RoadSegment,
    RoadSegmentListResponse,
    HazardHotspot,
    RiskTrend,
    InfrastructureReportSummary,
    RoadAnalytics,
)

from app.schemas.infrastructure import (
    InfrastructureIssueType,
    InfrastructureIssueStatus,
    HazardSeverity as InfraHazardSeverity,
    InfrastructureReportBase,
    InfrastructureReportCreate,
    InfrastructureReportUpdate,
    InfrastructureReportRead,
    InfrastructureReport,
    InfrastructureReportListResponse,
)

from app.schemas.authority import (
    AuthorityActionStatus,
    AuthorityActionBase,
    AuthorityActionCreate,
    AuthorityActionUpdate,
    AuthorityActionRead,
    AuthorityAction,
    AuthorityActionListResponse,
)

from app.schemas.v2v import (
    V2VMessageType,
    V2VPriority,
    DataSource as V2VDataSource,
    VehicleStatus as V2VVehicleStatus,
    V2VPayload,
    V2VMessageBase,
    V2VMessageCreate,
    V2VMessageRead,
    V2VMessage,
    V2VMessageListResponse,
)

from app.schemas.device import (
    DeviceType,
    DeviceStatus,
    DeviceConfiguration,
    DeviceBase,
    DeviceCreate,
    DeviceUpdate,
    DeviceRead,
    Device,
    DeviceListResponse,
)

__all__ = [
    # Auth
    "UserCreate",
    "UserRead",
    "UserUpdate",
    "LoginRequest",
    "LoginResponse",
    "RefreshTokenRequest",
    "RefreshTokenResponse",
    "TokenPayload",
    # Vehicle
    "VehicleType",
    "VehicleStatus",
    "VehicleCapabilities",
    "VehicleBase",
    "VehicleCreate",
    "VehicleUpdate",
    "VehicleRead",
    "VehicleListResponse",
    # Telemetry
    "TelemetryCreate",
    "TelemetryRead",
    "TelemetryIngestRequest",
    "TelemetryIngestResponse",
    # Simulation
    "SimulationConfig",
    "SimulationConfigUpdate",
    "SimulationStatus",
    "SimulatedVehicleData",
    "SimulationStartRequest",
    # Speed
    "SpeedFactorType",
    "SpeedFactorSeverity",
    "SpeedFactor",
    "SpeedRecommendationRequest",
    "SpeedRecommendation",
    "SpeedRecommendationResponse",
    "RoadSegmentSpeedProfile",
    # Hazard
    "HazardType",
    "HazardSeverity",
    "HazardStatus",
    "BoundingBox",
    "HazardMetadata",
    "HazardBase",
    "HazardCreate",
    "HazardUpdate",
    "HazardRead",
    "HazardEvent",
    "HazardListResponse",
    # AI Detection
    "AIHazardType",
    "AIHazardSeverity",
    "AIBoundingBox",
    "VelocityVector",
    "DetectionResult",
    "DataSource",
    "AIDetectionBase",
    "AIDetectionCreate",
    "AIDetectionRead",
    "AIDetection",
    "AIDetectionListResponse",
    # Risk
    "RiskLevel",
    "RiskCategory",
    "RiskDataSource",
    "RiskFactor",
    "RiskAssessmentRequest",
    "RiskAssessmentBase",
    "RiskAssessmentCreate",
    "RiskAssessmentRead",
    "RiskAssessment",
    "RiskAssessmentResponse",
    # Road
    "RoadClass",
    "SurfaceType",
    "CurveSeverity",
    "CurvePoint",
    "CurvatureData",
    "RoadSegmentBase",
    "RoadSegmentCreate",
    "RoadSegmentUpdate",
    "RoadSegmentRead",
    "RoadSegment",
    "RoadSegmentListResponse",
    "HazardHotspot",
    "RiskTrend",
    "InfrastructureReportSummary",
    "RoadAnalytics",
    # Infrastructure
    "InfrastructureIssueType",
    "InfrastructureIssueStatus",
    "InfraHazardSeverity",
    "InfrastructureReportBase",
    "InfrastructureReportCreate",
    "InfrastructureReportUpdate",
    "InfrastructureReportRead",
    "InfrastructureReport",
    "InfrastructureReportListResponse",
    # Authority
    "AuthorityActionStatus",
    "AuthorityActionBase",
    "AuthorityActionCreate",
    "AuthorityActionUpdate",
    "AuthorityActionRead",
    "AuthorityAction",
    "AuthorityActionListResponse",
    # V2V
    "V2VMessageType",
    "V2VPriority",
    "V2VDataSource",
    "V2VVehicleStatus",
    "V2VPayload",
    "V2VMessageBase",
    "V2VMessageCreate",
    "V2VMessageRead",
    "V2VMessage",
    "V2VMessageListResponse",
    # Device
    "DeviceType",
    "DeviceStatus",
    "DeviceConfiguration",
    "DeviceBase",
    "DeviceCreate",
    "DeviceUpdate",
    "DeviceRead",
    "Device",
    "DeviceListResponse",
]