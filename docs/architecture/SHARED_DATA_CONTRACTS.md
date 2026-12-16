# ROADGUARD 360 - Shared Data Contracts

**Version:** 1.0
**Last Updated:** 2024-12-14
**Status:** INITIALIZATION PHASE

---

## Overview

This document defines the **single source of truth** for all shared data structures across the ROADGUARD 360 platform. Both frontend (TypeScript) and backend (Pydantic) implementations must stay in sync with these contracts.

**Location of Source Definitions:**
- **Frontend:** `frontend/types/index.ts`
- **Backend:** `backend/app/schemas/` (individual files)

---

## Contract Versioning

| Version | Date | Changes |
|---------|------|---------|
| 1.0 | 2024-12-14 | Initial contracts for Build 0 |

**Change Process:**
1. Propose change in build report
2. Master Agent reviews impact on all builds
3. If approved: Update this document + both implementations
4. All affected builds update within 1 sprint
5. Integration test in Build 5

---

## Base Types

### Primitive Types

| Type | TypeScript | Pydantic | Description |
|------|------------|----------|-------------|
| `UUID` | `string & { __brand: unique symbol }` | `UUID` | Universally unique identifier |
| `Timestamp` | `string & { __brand: unique symbol }` | `datetime` | ISO 8601 timestamp |
| `JSONValue` | `unknown` | `Any` | Arbitrary JSON value |

### Envelope Types

```typescript
// API Response Envelope
interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: ApiError;
  meta?: Record<string, unknown>;
}

interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

// Pagination
interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}
```

---

## Enumerations

### UserRole
```typescript
enum UserRole {
  DRIVER = 'driver',
  AUTHORITY = 'authority',
  ADMIN = 'admin',
}
```

### VehicleStatus
```typescript
enum VehicleStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  EMERGENCY = 'emergency',
  MAINTENANCE = 'maintenance',
}
```

### HazardType
```typescript
enum HazardType {
  VEHICLE = 'vehicle',
  PEDESTRIAN = 'pedestrian',
  BICYCLE = 'bicycle',
  MOTORCYCLE = 'motorcycle',
  ANIMAL = 'animal',
  ROAD_DEBRIS = 'road_debris',
  POTHOLE = 'pothole',
  FALLEN_OBJECT = 'fallen_object',
  CONSTRUCTION = 'construction',
  WEATHER_HAZARD = 'weather_hazard',
  POOR_VISIBILITY = 'poor_visibility',
  SHARP_CURVE = 'sharp_curve',
  OTHER = 'other',
}
```

### HazardSeverity
```typescript
enum HazardSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical',
}
```

### RiskLevel
```typescript
enum RiskLevel {
  SAFE = 'safe',
  CAUTION = 'caution',
  WARNING = 'warning',
  DANGER = 'danger',
}
```

### WeatherCondition
```typescript
enum WeatherCondition {
  CLEAR = 'clear',
  CLOUDY = 'cloudy',
  RAIN = 'rain',
  HEAVY_RAIN = 'heavy_rain',
  SNOW = 'snow',
  FOG = 'fog',
  ICE = 'ice',
  HIGH_WIND = 'high_wind',
}
```

### RoadCondition
```typescript
enum RoadCondition {
  DRY = 'dry',
  WET = 'wet',
  ICY = 'icy',
  SNOW_COVERED = 'snow_covered',
  DAMAGED = 'damaged',
  UNDER_CONSTRUCTION = 'under_construction',
}
```

### InfrastructureIssueType
```typescript
enum InfrastructureIssueType {
  POTHOLE = 'pothole',
  DAMAGED_SIGN = 'damaged_sign',
  MISSING_REFLECTOR = 'missing_reflector',
  BROKEN_STREETLIGHT = 'broken_streetlight',
  DAMAGED_BARRIER = 'damaged_barrier',
  POOR_ROAD_MARKINGS = 'poor_road_markings',
  DANGEROUS_CURVE = 'dangerous_curve',
  BLOCKED_DRAINAGE = 'blocked_drainage',
  ERODED_SHOULDER = 'eroded_shoulder',
  OTHER = 'other',
}
```

### InfrastructureIssueStatus
```typescript
enum InfrastructureIssueStatus {
  REPORTED = 'reported',
  VERIFIED = 'verified',
  ASSIGNED = 'assigned',
  IN_PROGRESS = 'in_progress',
  RESOLVED = 'resolved',
  REJECTED = 'rejected',
}
```

### AuthorityActionStatus
```typescript
enum AuthorityActionStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  COMPLETED = 'completed',
}
```

### V2VMessageType
```typescript
enum V2VMessageType {
  HEARTBEAT = 'heartbeat',
  HAZARD_ALERT = 'hazard_alert',
  EMERGENCY_BRAKE = 'emergency_brake',
  SPEED_WARNING = 'speed_warning',
  LANE_CHANGE = 'lane_change',
  INTERSECTION_WARNING = 'intersection_warning',
  WEATHER_ALERT = 'weather_alert',
}
```

### DeviceType
```typescript
enum DeviceType {
  ESP32_VEHICLE_A = 'esp32_vehicle_a',
  ESP32_VEHICLE_B = 'esp32_vehicle_b',
  ESP32_CAM = 'esp32_cam',
  GPS_MODULE = 'gps_module',
  ROADSIDE_SENSOR = 'roadside_sensor',
  GATEWAY = 'gateway',
}
```

### DeviceStatus
```typescript
enum DeviceStatus {
  ONLINE = 'online',
  OFFLINE = 'offline',
  ERROR = 'error',
  MAINTENANCE = 'maintenance',
}
```

### DataSource
```typescript
enum DataSource {
  SIMULATED = 'simulated',
  HARDWARE = 'hardware',
  USER_REPORT = 'user_report',
  AUTHORITY = 'authority',
  AI_DETECTION = 'ai_detection',
  V2V = 'v2v',
}
```

---

## Core Entity Contracts

### Vehicle
```typescript
interface Vehicle {
  id: UUID;
  vehicleId: string;           // Human-readable: "RG-001"
  licensePlate?: string;
  vehicleType: 'car' | 'truck' | 'motorcycle' | 'bus' | 'emergency' | 'other';
  ownerId?: UUID;
  status: VehicleStatus;
  capabilities: VehicleCapabilities;
  lastKnownLocation?: GeoLocation;
  lastSeenAt?: Timestamp;
  metadata?: Record<string, unknown>;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

interface VehicleCapabilities {
  hasV2V: boolean;
  hasGPS: boolean;
  hasCamera: boolean;
  hasIMU: boolean;
  maxSpeedKph: number;
}
```

### VehicleTelemetry
```typescript
interface VehicleTelemetry {
  id: UUID;
  vehicleId: UUID;
  timestamp: Timestamp;
  location: GeoLocation;
  speedKph: number;
  heading: number;             // Degrees 0-360
  acceleration?: AccelerationData;
  engineRpm?: number;
  fuelLevel?: number;
  brakeApplied: boolean;
  turnSignal?: 'left' | 'right' | 'hazard' | 'none';
  source: DataSource;
  isSimulated: boolean;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

interface AccelerationData {
  x: number;  // m/s²
  y: number;
  z: number;
}
```

### GeoLocation
```typescript
interface GeoLocation {
  latitude: number;      // -90 to 90
  longitude: number;     // -180 to 180
  altitude?: number;     // meters
  accuracy?: number;     // meters
  speed?: number;        // m/s
  heading?: number;      // degrees
  timestamp: Timestamp;
}
```

### RoadSegment
```typescript
interface RoadSegment {
  id: UUID;
  name: string;
  geometry: GeoJSON.LineString;
  lengthMeters: number;
  speedLimitKph: number;
  roadClass: 'highway' | 'arterial' | 'collector' | 'local' | 'rural';
  lanes: number;
  isTwoWay: boolean;
  curvature?: CurvatureData;
  surfaceType: 'asphalt' | 'concrete' | 'gravel' | 'dirt' | 'other';
  metadata?: Record<string, unknown>;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

interface CurvatureData {
  maxCurvature: number;        // 1/meters
  avgCurvature: number;
  sharpCurves: CurvePoint[];
}

interface CurvePoint {
  location: GeoLocation;
  radiusMeters: number;
  angleDegrees: number;
  recommendedSpeedKph: number;
  severity: 'mild' | 'moderate' | 'sharp' | 'extreme';
}
```

### SpeedRecommendation
```typescript
interface SpeedRecommendation {
  id: UUID;
  vehicleId: UUID;
  roadSegmentId?: UUID;
  location: GeoLocation;
  currentSpeedKph: number;
  recommendedSpeedKph: number;
  postedSpeedLimitKph: number;
  factors: SpeedFactor[];
  riskLevel: RiskLevel;
  validUntil: Timestamp;
  source: DataSource;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

interface SpeedFactor {
  type: 'curve' | 'weather' | 'visibility' | 'hazard' | 'traffic' | 'road_condition' | 'speed_limit';
  description: string;
  impactKph: number;           // Negative = reduction
  severity: 'minor' | 'moderate' | 'major' | 'critical';
  confidence: number;          // 0-1
}
```

### HazardEvent
```typescript
interface HazardEvent {
  id: UUID;
  hazardId: string;            // Human-readable: "HAZ-2024-001234"
  type: HazardType;
  severity: HazardSeverity;
  location: GeoLocation;
  roadSegmentId?: UUID;
  detectedBy: UUID;            // Vehicle ID or Device ID
  detectionMethod: DataSource;
  description: string;
  confidence: number;          // 0-1
  metadata: HazardMetadata;
  status: 'active' | 'acknowledged' | 'resolved' | 'expired';
  expiresAt: Timestamp;
  relatedVehicles?: UUID[];
  relatedReports?: UUID[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

interface HazardMetadata {
  boundingBox?: BoundingBox;
  classId?: number;
  className?: string;
  detectionConfidence?: number;
  distanceMeters?: number;
  relativeSpeedKph?: number;
  direction?: 'approaching' | 'receding' | 'stationary' | 'crossing';
  weatherAtDetection?: WeatherSnapshot;
  roadConditionAtDetection?: RoadCondition;
}

interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
  normalized: boolean;         // 0-1 relative to image
}

interface WeatherSnapshot {
  condition: WeatherCondition;
  temperatureC: number;
  humidityPercent: number;
  windSpeedKph: number;
  windDirectionDegrees: number;
  visibilityMeters: number;
  precipitationMm: number;
}
```

### AIDetection
```typescript
interface AIDetection {
  id: UUID;
  detectionId: string;
  vehicleId: UUID;
  cameraId: UUID;
  timestamp: Timestamp;
  imageUrl?: string;
  detections: DetectionResult[];
  processingTimeMs: number;
  modelVersion: string;
  source: DataSource;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

interface DetectionResult {
  classId: number;
  className: string;
  confidence: number;
  boundingBox: BoundingBox;
  hazardType?: HazardType;
  hazardSeverity?: HazardSeverity;
  estimatedDistanceMeters?: number;
  relativeVelocity?: VelocityVector;
}

interface VelocityVector {
  speedKph: number;
  headingDegrees: number;
}
```

### RiskAssessment
```typescript
interface RiskAssessment {
  id: UUID;
  vehicleId: UUID;
  location: GeoLocation;
  roadSegmentId?: UUID;
  overallRiskLevel: RiskLevel;
  riskScore: number;           // 0-100
  factors: RiskFactor[];
  validUntil: Timestamp;
  recommendedActions: string[];
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

interface RiskFactor {
  category: 'speed' | 'curve' | 'weather' | 'visibility' | 'hazard' | 'traffic' | 'road_condition' | 'v2v';
  level: RiskLevel;
  score: number;               // 0-100
  description: string;
  weight: number;              // Contribution to overall
  source: DataSource;
}
```

### InfrastructureReport
```typescript
interface InfrastructureReport {
  id: UUID;
  reportId: string;            // Human-readable: "INF-2024-001234"
  type: InfrastructureIssueType;
  severity: HazardSeverity;
  location: GeoLocation;
  roadSegmentId?: UUID;
  reportedBy: UUID;
  description: string;
  images: string[];            // URLs
  status: InfrastructureIssueStatus;
  assignedTo?: UUID;
  verifiedAt?: Timestamp;
  verifiedBy?: UUID;
  resolvedAt?: Timestamp;
  resolutionNotes?: string;
  metadata?: Record<string, unknown>;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

### AuthorityAction
```typescript
interface AuthorityAction {
  id: UUID;
  actionId: string;
  type: 'speed_limit_change' | 'road_closure' | 'signage_update' | 'maintenance_request' | 'hazard_mitigation' | 'curve_warning_install' | 'other';
  title: string;
  description: string;
  location: GeoLocation;
  roadSegmentId?: UUID;
  relatedReportId?: UUID;
  requestedBy: UUID;
  status: AuthorityActionStatus;
  priority: 'low' | 'medium' | 'high' | 'urgent';
  approvedBy?: UUID;
  approvedAt?: Timestamp;
  completedAt?: Timestamp;
  metadata?: Record<string, unknown>;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}
```

### V2VMessage
```typescript
interface V2VMessage {
  id: UUID;
  messageId: string;
  messageType: V2VMessageType;
  senderVehicleId: UUID;
  recipientVehicleId?: UUID;   // Optional for broadcast
  location: GeoLocation;
  payload: V2VPayload;
  priority: 'low' | 'normal' | 'high' | 'critical';
  ttl: number;                 // Time to live in hops
  hopCount: number;
  isEncrypted: boolean;
  source: DataSource;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

interface V2VPayload {
  // Heartbeat
  speedKph?: number;
  heading?: number;
  vehicleStatus?: VehicleStatus;

  // Hazard Alert
  hazardType?: HazardType;
  hazardSeverity?: HazardSeverity;
  hazardLocation?: GeoLocation;
  hazardDescription?: string;

  // Emergency Brake
  decelerationRate?: number;

  // Speed Warning
  recommendedSpeedKph?: number;
  reason?: string;

  // Lane Change
  targetLane?: number;
  laneChangeDirection?: 'left' | 'right';

  // Intersection Warning
  intersectionId?: string;
  timeToIntersectionSeconds?: number;

  // Weather Alert
  weatherCondition?: WeatherCondition;
  visibilityMeters?: number;

  // Generic extension
  [key: string]: unknown;
}
```

### Device
```typescript
interface Device {
  id: UUID;
  deviceId: string;
  deviceType: DeviceType;
  vehicleId?: UUID;
  status: DeviceStatus;
  firmwareVersion: string;
  lastHeartbeatAt?: Timestamp;
  configuration: DeviceConfiguration;
  metadata?: Record<string, unknown>;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

interface DeviceConfiguration {
  transmitIntervalMs: number;
  receiveEnabled: boolean;
  encryptionEnabled: boolean;
  gpsUpdateRateHz: number;
  cameraEnabled: boolean;
  cameraResolution?: '640x480' | '1280x720' | '1920x1080';
  cameraFps?: number;
  detectionEnabled: boolean;
  detectionConfidenceThreshold: number;
  v2vEnabled: boolean;
  v2vChannel: number;
  [key: string]: unknown;
}
```

---

## API Request/Response Contracts

### Vehicle APIs
```typescript
// POST /api/v1/vehicles
interface CreateVehicleRequest {
  vehicleId: string;
  licensePlate?: string;
  vehicleType: Vehicle['vehicleType'];
  ownerId?: UUID;
  capabilities: VehicleCapabilities;
}

// PATCH /api/v1/vehicles/{id}
interface UpdateVehicleRequest {
  licensePlate?: string;
  vehicleType?: Vehicle['vehicleType'];
  status?: VehicleStatus;
  capabilities?: Partial<VehicleCapabilities>;
  metadata?: Record<string, unknown>;
}
```

### Telemetry APIs
```typescript
// POST /api/v1/telemetry/ingest
interface TelemetryIngestRequest {
  vehicleId: UUID;
  telemetry: Omit<VehicleTelemetry, 'id' | 'createdAt' | 'updatedAt'>[];
}

interface TelemetryIngestResponse {
  ingested: number;
}
```

### Hazard APIs
```typescript
// POST /api/v1/hazards
interface HazardReportRequest {
  type: HazardType;
  severity: HazardSeverity;
  location: GeoLocation;
  description: string;
  detectedBy: UUID;
  detectionMethod: DataSource;
  confidence: number;
  metadata: HazardMetadata;
}
```

### Speed APIs
```typescript
// POST /api/v1/speed/recommendation
interface SpeedRecommendationRequest {
  vehicleId: UUID;
  location: GeoLocation;
  currentSpeedKph: number;
  roadSegmentId?: UUID;
}
```

### Risk APIs
```typescript
// POST /api/v1/risk/assessment
interface RiskAssessmentRequest {
  vehicleId: UUID;
  location: GeoLocation;
  roadSegmentId?: UUID;
  includeV2V?: boolean;
}
```

### Infrastructure APIs
```typescript
// POST /api/v1/roads/infrastructure-reports
interface InfrastructureReportRequest {
  type: InfrastructureIssueType;
  severity: HazardSeverity;
  location: GeoLocation;
  description: string;
  images: string[];
  reportedBy: UUID;
}
```

### Simulation APIs
```typescript
interface SimulationConfig {
  vehicleCount: number;
  updateIntervalMs: number;
  mapBounds: MapBounds;
  speedRangeKph: [number, number];
  hazardProbability: number;
  weatherCycleEnabled: boolean;
}

interface MapBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}
```

---

## WebSocket Event Contracts

### Event Envelope
```typescript
interface WSEvent<T = unknown> {
  event: string;
  timestamp: Timestamp;
  payload: T;
}
```

### Event Types

| Event | Payload | Description |
|-------|---------|-------------|
| `vehicle.telemetry` | `{ vehicleId, telemetry }` | Real-time telemetry update |
| `hazard.alert` | `{ hazard, affectedVehicles }` | New hazard detected |
| `speed.warning` | `{ vehicleId, recommendation }` | Speed recommendation |
| `v2v.message` | `{ message }` | V2V message received |
| `device.status` | `{ deviceId, status, lastSeen }` | Device online/offline |
| `risk.assessment` | `{ assessment }` | Risk level changed |
| `simulation.state` | `{ running, vehicles }` | Simulation state change |

---

## Analytics Contracts

### RoadAnalytics
```typescript
interface RoadAnalytics {
  period: 'hour' | 'day' | 'week' | 'month';
  startDate: Timestamp;
  endDate: Timestamp;
  totalHazards: number;
  hazardsByType: Record<HazardType, number>;
  hazardsBySeverity: Record<HazardSeverity, number>;
  topHazardLocations: HazardHotspot[];
  speedViolations: number;
  avgSpeedKph: number;
  riskTrends: RiskTrend[];
  infrastructureReports: InfrastructureReportSummary;
}

interface HazardHotspot {
  location: GeoLocation;
  radiusMeters: number;
  hazardCount: number;
  dominantType: HazardType;
  riskScore: number;
}

interface RiskTrend {
  date: Timestamp;
  avgRiskScore: number;
  hazardCount: number;
  speedViolationCount: number;
}

interface InfrastructureReportSummary {
  total: number;
  byStatus: Record<InfrastructureIssueStatus, number>;
  byType: Record<InfrastructureIssueType, number>;
  avgResolutionTimeHours: number;
}
```

---

## Simulation Contracts

### SimulatedVehicle
```typescript
interface SimulatedVehicle {
  vehicle: Vehicle;
  route: GeoLocation[];
  currentRouteIndex: number;
  targetSpeedKph: number;
  behavior: 'normal' | 'aggressive' | 'cautious' | 'emergency';
}
```

---

## Contract Compliance Checklist

For each new build, verify:

- [ ] All new types added to `frontend/types/index.ts`
- [ ] All new schemas added to `backend/app/schemas/`
- [ ] Enums match exactly (case-sensitive)
- [ ] Required fields marked correctly
- [ ] Optional fields use `?` (TS) / `Optional[]` (Pydantic)
- [ ] JSON fields typed as `Record<string, unknown>` / `Dict[str, Any]`
- [ ] DateTime fields use ISO 8601 strings (TS) / `datetime` (Pydantic)
- [ ] UUID fields use branded type (TS) / `UUID` (Pydantic)
- [ ] Array fields use `Type[]` / `List[Type]`
- [ ] Documentation updated in this file

---

## Breaking Change Policy

**NEVER** make breaking changes to existing contracts without:
1. Master Agent approval
2. Version bump in this document
3. Migration plan for all affected builds
4. Deprecation period (minimum 1 build cycle)

**Allowed without approval:**
- Adding new optional fields
- Adding new enum values (non-breaking)
- Adding new API endpoints
- Adding new WebSocket events

**Requires approval:**
- Removing fields
- Changing field types
- Renaming fields
- Changing enum values
- Changing required → optional or vice versa

---

*This contract document is the law. All builds must comply.*