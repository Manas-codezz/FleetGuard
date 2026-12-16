/**
 * ROADGUARD 360 - Shared Type Definitions
 *
 * These types are shared across the frontend and backend.
 * They define the core data contracts for the platform.
 * All future builds must reuse or formally update these shared contracts.
 */

// ============================================
// BASE TYPES
// ============================================

export type UUID = string & { readonly __brand: unique symbol };
export type Timestamp = string & { readonly __brand: unique symbol }; // ISO 8601

export interface BaseEntity {
  id: UUID;
  createdAt: Timestamp;
  updatedAt: Timestamp;
}

export interface PaginatedResponse<T> {
  data: T[];
  total: number;
  page: number;
  pageSize: number;
  totalPages: number;
}

export interface ApiResponse<T> {
  success: boolean;
  data?: T;
  error?: ApiError;
  meta?: Record<string, unknown>;
}

export interface ApiError {
  code: string;
  message: string;
  details?: Record<string, unknown>;
}

// ============================================
// ENUMS
// ============================================

export enum UserRole {
  DRIVER = 'driver',
  AUTHORITY = 'authority',
  ADMIN = 'admin',
}

export enum VehicleStatus {
  ACTIVE = 'active',
  INACTIVE = 'inactive',
  EMERGENCY = 'emergency',
  MAINTENANCE = 'maintenance',
}

export enum HazardType {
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

export enum HazardSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical',
}

export enum RiskLevel {
  SAFE = 'safe',
  CAUTION = 'caution',
  WARNING = 'warning',
  DANGER = 'danger',
}

export enum WeatherCondition {
  CLEAR = 'clear',
  CLOUDY = 'cloudy',
  RAIN = 'rain',
  HEAVY_RAIN = 'heavy_rain',
  SNOW = 'snow',
  FOG = 'fog',
  ICE = 'ice',
  HIGH_WIND = 'high_wind',
}

export enum RoadCondition {
  DRY = 'dry',
  WET = 'wet',
  ICY = 'icy',
  SNOW_COVERED = 'snow_covered',
  DAMAGED = 'damaged',
  UNDER_CONSTRUCTION = 'under_construction',
}

export enum InfrastructureIssueType {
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

export enum InfrastructureIssueStatus {
  REPORTED = 'reported',
  VERIFIED = 'verified',
  ASSIGNED = 'assigned',
  IN_PROGRESS = 'in_progress',
  RESOLVED = 'resolved',
  REJECTED = 'rejected',
}

export enum AuthorityActionStatus {
  PENDING = 'pending',
  APPROVED = 'approved',
  REJECTED = 'rejected',
  COMPLETED = 'completed',
}

export enum V2VMessageType {
  HEARTBEAT = 'heartbeat',
  HAZARD_ALERT = 'hazard_alert',
  EMERGENCY_BRAKE = 'emergency_brake',
  SPEED_WARNING = 'speed_warning',
  LANE_CHANGE = 'lane_change',
  INTERSECTION_WARNING = 'intersection_warning',
  WEATHER_ALERT = 'weather_alert',
}

export enum DeviceType {
  ESP32_VEHICLE_A = 'esp32_vehicle_a',
  ESP32_VEHICLE_B = 'esp32_vehicle_b',
  ESP32_CAM = 'esp32_cam',
  GPS_MODULE = 'gps_module',
  ROADSIDE_SENSOR = 'roadside_sensor',
  GATEWAY = 'gateway',
}

export enum DeviceStatus {
  ONLINE = 'online',
  OFFLINE = 'offline',
  ERROR = 'error',
  MAINTENANCE = 'maintenance',
}

export enum DataSource {
  SIMULATED = 'simulated',
  HARDWARE = 'hardware',
  USER_REPORT = 'user_report',
  AUTHORITY = 'authority',
  AI_DETECTION = 'ai_detection',
  V2V = 'v2v',
}

// ============================================
// CORE ENTITIES
// ============================================

export interface Vehicle extends BaseEntity {
  vehicleId: string; // Human-readable ID (e.g., "RG-001")
  licensePlate?: string;
  vehicleType: 'car' | 'truck' | 'motorcycle' | 'bus' | 'emergency' | 'other';
  ownerId?: UUID;
  status: VehicleStatus;
  capabilities: VehicleCapabilities;
  lastKnownLocation?: GeoLocation;
  lastSeenAt?: Timestamp;
  metadata?: Record<string, unknown>;
}

export interface VehicleCapabilities {
  hasV2V: boolean;
  hasGPS: boolean;
  hasCamera: boolean;
  hasIMU: boolean;
  maxSpeedKph: number;
}

export interface VehicleTelemetry extends BaseEntity {
  vehicleId: UUID;
  timestamp: Timestamp;
  location: GeoLocation;
  speedKph: number;
  heading: number; // Degrees 0-360
  acceleration?: AccelerationData;
  engineRpm?: number;
  fuelLevel?: number;
  brakeApplied: boolean;
  turnSignal?: 'left' | 'right' | 'hazard' | 'none';
  source: DataSource;
  isSimulated: boolean;
}

export interface AccelerationData {
  x: number; // m/s²
  y: number;
  z: number;
}

export interface GeoLocation {
  latitude: number;
  longitude: number;
  altitude?: number;
  accuracy?: number; // meters
  speed?: number; // m/s
  heading?: number; // degrees
  timestamp: Timestamp;
}

export interface RoadSegment extends BaseEntity {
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
}

export interface CurvatureData {
  maxCurvature: number; // 1/meters
  avgCurvature: number;
  sharpCurves: CurvePoint[];
}

export interface CurvePoint {
  location: GeoLocation;
  radiusMeters: number;
  angleDegrees: number;
  recommendedSpeedKph: number;
  severity: 'mild' | 'moderate' | 'sharp' | 'extreme';
}

export interface SpeedRecommendation extends BaseEntity {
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
}

export interface SpeedFactor {
  type: 'curve' | 'weather' | 'visibility' | 'hazard' | 'traffic' | 'road_condition' | 'speed_limit';
  description: string;
  impactKph: number; // Negative = reduction, Positive = increase
  severity: 'minor' | 'moderate' | 'major' | 'critical';
  confidence: number; // 0-1
}

export interface HazardEvent extends BaseEntity {
  hazardId: string; // Human-readable (e.g., "HAZ-2024-001234")
  type: HazardType;
  severity: HazardSeverity;
  location: GeoLocation;
  roadSegmentId?: UUID;
  detectedBy: UUID; // Vehicle ID or Device ID
  detectionMethod: DataSource;
  description: string;
  confidence: number; // 0-1
  metadata: HazardMetadata;
  status: 'active' | 'acknowledged' | 'resolved' | 'expired';
  expiresAt: Timestamp;
  relatedVehicles?: UUID[];
  relatedReports?: UUID[];
}

export interface HazardMetadata {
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

export interface BoundingBox {
  x: number;
  y: number;
  width: number;
  height: number;
  normalized: boolean; // If true, values are 0-1 relative to image dimensions
}

export interface WeatherSnapshot {
  condition: WeatherCondition;
  temperatureC: number;
  humidityPercent: number;
  windSpeedKph: number;
  windDirectionDegrees: number;
  visibilityMeters: number;
  precipitationMm: number;
}

export interface AIDetection extends BaseEntity {
  detectionId: string;
  vehicleId: UUID;
  cameraId: UUID;
  timestamp: Timestamp;
  imageUrl?: string;
  detections: DetectionResult[];
  processingTimeMs: number;
  modelVersion: string;
  source: DataSource;
}

export interface DetectionResult {
  classId: number;
  className: string;
  confidence: number;
  boundingBox: BoundingBox;
  hazardType?: HazardType;
  hazardSeverity?: HazardSeverity;
  estimatedDistanceMeters?: number;
  relativeVelocity?: VelocityVector;
}

export interface VelocityVector {
  speedKph: number;
  headingDegrees: number;
}

export interface RiskAssessment extends BaseEntity {
  vehicleId: UUID;
  location: GeoLocation;
  roadSegmentId?: UUID;
  overallRiskLevel: RiskLevel;
  riskScore: number; // 0-100
  factors: RiskFactor[];
  validUntil: Timestamp;
  recommendedActions: string[];
}

export interface RiskFactor {
  category: 'speed' | 'curve' | 'weather' | 'visibility' | 'hazard' | 'traffic' | 'road_condition' | 'v2v';
  level: RiskLevel;
  score: number; // 0-100
  description: string;
  weight: number; // Contribution to overall score
  source: DataSource;
}

export interface InfrastructureReport extends BaseEntity {
  reportId: string; // Human-readable (e.g., "INF-2024-001234")
  type: InfrastructureIssueType;
  severity: HazardSeverity;
  location: GeoLocation;
  roadSegmentId?: UUID;
  reportedBy: UUID;
  description: string;
  images: string[];
  status: InfrastructureIssueStatus;
  assignedTo?: UUID;
  verifiedAt?: Timestamp;
  verifiedBy?: UUID;
  resolvedAt?: Timestamp;
  resolutionNotes?: string;
  metadata?: Record<string, unknown>;
}

export interface AuthorityAction extends BaseEntity {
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
}

export interface V2VMessage extends BaseEntity {
  messageId: string;
  messageType: V2VMessageType;
  senderVehicleId: UUID;
  recipientVehicleId?: UUID; // Optional for broadcast
  location: GeoLocation;
  payload: V2VPayload;
  priority: 'low' | 'normal' | 'high' | 'critical';
  ttl: number; // Time to live in hops
  hopCount: number;
  isEncrypted: boolean;
  source: DataSource;
}

export interface V2VPayload {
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

  // Generic
  [key: string]: unknown;
}

export interface Device extends BaseEntity {
  deviceId: string;
  deviceType: DeviceType;
  vehicleId?: UUID;
  status: DeviceStatus;
  firmwareVersion: string;
  lastHeartbeatAt?: Timestamp;
  configuration: DeviceConfiguration;
  metadata?: Record<string, unknown>;
}

export interface DeviceConfiguration {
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

// ============================================
// API REQUEST/RESPONSE TYPES
// ============================================

export interface CreateVehicleRequest {
  vehicleId: string;
  licensePlate?: string;
  vehicleType: Vehicle['vehicleType'];
  ownerId?: UUID;
  capabilities: VehicleCapabilities;
}

export interface UpdateVehicleRequest {
  licensePlate?: string;
  vehicleType?: Vehicle['vehicleType'];
  status?: VehicleStatus;
  capabilities?: Partial<VehicleCapabilities>;
  metadata?: Record<string, unknown>;
}

export interface TelemetryIngestRequest {
  vehicleId: UUID;
  telemetry: Omit<VehicleTelemetry, 'id' | 'createdAt' | 'updatedAt'>[];
}

export interface HazardReportRequest {
  type: HazardType;
  severity: HazardSeverity;
  location: GeoLocation;
  description: string;
  detectedBy: UUID;
  detectionMethod: DataSource;
  confidence: number;
  metadata: HazardMetadata;
}

export interface InfrastructureReportRequest {
  type: InfrastructureIssueType;
  severity: HazardSeverity;
  location: GeoLocation;
  description: string;
  images: string[];
  reportedBy: UUID;
}

export interface SpeedRecommendationRequest {
  vehicleId: UUID;
  location: GeoLocation;
  currentSpeedKph: number;
  roadSegmentId?: UUID;
}

export interface RiskAssessmentRequest {
  vehicleId: UUID;
  location: GeoLocation;
  roadSegmentId?: UUID;
  includeV2V?: boolean;
}

// ============================================
// WEBSOCKET EVENT TYPES
// ============================================

export interface WSEvent<T = unknown> {
  event: string;
  timestamp: Timestamp;
  payload: T;
}

export interface WSVehicleTelemetryPayload {
  vehicleId: UUID;
  telemetry: VehicleTelemetry;
}

export interface WSHazardAlertPayload {
  hazard: HazardEvent;
  affectedVehicles: UUID[];
}

export interface WSSpeedWarningPayload {
  vehicleId: UUID;
  recommendation: SpeedRecommendation;
}

export interface WSV2VMessagePayload {
  message: V2VMessage;
}

export interface WSDeviceStatusPayload {
  deviceId: UUID;
  status: DeviceStatus;
  lastSeen: Timestamp;
}

// ============================================
// SIMULATION TYPES
// ============================================

export interface SimulationConfig {
  vehicleCount: number;
  updateIntervalMs: number;
  mapBounds: MapBounds;
  speedRangeKph: [number, number];
  hazardProbability: number;
  weatherCycleEnabled: boolean;
}

export interface MapBounds {
  north: number;
  south: number;
  east: number;
  west: number;
}

export interface SimulatedVehicle {
  vehicle: Vehicle;
  route: GeoLocation[];
  currentRouteIndex: number;
  targetSpeedKph: number;
  behavior: 'normal' | 'aggressive' | 'cautious' | 'emergency';
}

// ============================================
// ANALYTICS TYPES
// ============================================

export interface RoadAnalytics {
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

export interface HazardHotspot {
  location: GeoLocation;
  radiusMeters: number;
  hazardCount: number;
  dominantType: HazardType;
  riskScore: number;
}

export interface RiskTrend {
  date: Timestamp;
  avgRiskScore: number;
  hazardCount: number;
  speedViolationCount: number;
}

export interface InfrastructureReportSummary {
  total: number;
  byStatus: Record<InfrastructureIssueStatus, number>;
  byType: Record<InfrastructureIssueType, number>;
  avgResolutionTimeHours: number;
}

// ============================================
// HOTSPOT TYPES (Build 4)
// ============================================

export enum HotspotSeverity {
  LOW = 'low',
  MEDIUM = 'medium',
  HIGH = 'high',
  CRITICAL = 'critical',
}

export enum HotspotStatus {
  ACTIVE = 'active',
  MONITORING = 'monitoring',
  RESOLVED = 'resolved',
  ARCHIVED = 'archived',
}

export interface GridCellHotspot {
  cell_id: string;
  bounds: GeoJSON.Polygon;
  center: GeoJSON.Point;
  hazard_count: number;
  hazard_types: Record<string, number>;
  severity: HotspotSeverity;
  risk_score: number;
  top_hazards: Array<{
    hazard_id: string;
    type: string;
    severity: string;
    confidence: number;
    location: GeoJSON.Point;
    created_at: string;
  }>;
}

export interface HotspotStatistics {
  total_hotspots: number;
  by_severity: Record<HotspotSeverity, number>;
  by_status: Record<HotspotStatus, number>;
  avg_risk_score: number;
  total_hazards_in_hotspots: number;
  top_hazard_types: Record<string, number>;
  most_dangerous_segment?: {
    road_segment_id: string;
    segment_name: string;
    segment_class: string;
    hazard_count: number;
    hazard_types: Record<string, number>;
    dominant_hazard_type: string;
    severity: string;
    risk_score: number;
    geometry?: GeoJSON.LineString;
    top_hazards: Array<{
      hazard_id: string;
      type: string;
      severity: string;
      location: GeoJSON.Point;
    }>;
  };
}