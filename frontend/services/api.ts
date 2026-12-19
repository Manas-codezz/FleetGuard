/**
 * ROADGUARD 360 - API Service Layer
 *
 * Centralized API client with TypeScript support.
 * All frontend code should use this service for backend communication.
 */

import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios';
import type { DriverConversation, DriverInbox, DriverPeer, DriverText, SendDriverText } from '@/types/driverText';
import type { GatewayCameraFeed } from '@/types/gatewayCamera';
import type { SavedWorkspacePreferences, WorkspaceAppearance } from '@/types/workspacePreferences';
import type {
  ApiResponse,
  ApiError,
  ApiPage,
  VehicleRecord,
  VehicleRecordUpdate,
  VehicleRegistration,
  VehicleTelemetry,
  VehicleSpeedSample,
  HazardEvent,
  HazardRecord,
  CameraDetectionRecord,
  CaptureVehicle,
  DetectionStatistics,
  VideoAnalysis,
  SpeedRecommendation,
  InfrastructureReport,
  AuthorityAction,
  V2VMessage,
  Device,
  RoadSegment,
  PaginatedResponse,
  TelemetryIngestRequest,
  HazardReportRequest,
  InfrastructureReportRequest,
  SpeedRecommendationRequest,
  RiskAssessmentRequest,
  SimulationConfig,
  RoadAnalytics,
  GridCellHotspot,
  HotspotStatistics,
  SimulationMapVehicle,
  SimulationV2VContext,
  SavedV2VMessage,
  SavedRiskAssessment,
  SimulationStatusResponse,
  SavedSpeedAdvisory,
} from '@/types';

// ============================================
// CONFIGURATION
// ============================================

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
const WS_BASE_URL = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8000';

const DEFAULT_TIMEOUT = 30000; // 30 seconds
const SESSION_EVENT = 'fleetguard:session';

export function getSessionToken(): string | null {
  return typeof window === 'undefined' ? null : localStorage.getItem('auth_token');
}

export function subscribeToSession(onChange: () => void): () => void {
  const onStorage = (event: StorageEvent) => {
    if (event.key === 'auth_token' || event.key === null) onChange();
  };
  window.addEventListener(SESSION_EVENT, onChange);
  window.addEventListener('storage', onStorage);
  return () => {
    window.removeEventListener(SESSION_EVENT, onChange);
    window.removeEventListener('storage', onStorage);
  };
}

export interface OperatorSession {
  id: string;
  email: string;
  full_name: string | null;
  role: string;
  organization: string | null;
  contact_phone: string | null;
  created_at: string;
  last_login_at: string | null;
}

export type OperatorDetailsUpdate = Pick<OperatorSession, 'full_name' | 'organization' | 'contact_phone'>;
// ============================================
// AXIOS INSTANCE
// ============================================

class ApiClient {
  private client: AxiosInstance;

  constructor() {
    this.client = axios.create({
      baseURL: API_BASE_URL,
      timeout: DEFAULT_TIMEOUT,
      headers: {
        'Content-Type': 'application/json',
      },
    });

    this.setupInterceptors();
  }

  private setupInterceptors(): void {
    // Request interceptor - add auth token
    this.client.interceptors.request.use(
      (config: InternalAxiosRequestConfig) => {
        const token = getSessionToken();
        if (token) {
          config.headers.Authorization = `Bearer ${token}`;
        }
        // Add request timestamp for debugging
        config.headers['X-Request-Time'] = new Date().toISOString();
        return config;
      },
      (error) => Promise.reject(error)
    );

    // Response interceptor - handle errors
    this.client.interceptors.response.use(
      (response) => response,
      (error: AxiosError<ApiResponse<unknown> & { detail?: string }>) => {
        const detail = error.response?.data?.detail;
        const apiError: ApiError = error.response?.data?.error || {
          code: 'UNKNOWN_ERROR',
          message: typeof detail === 'string' ? detail : error.message || 'An unknown error occurred',
        };

        // Handle specific error codes
        const token = getSessionToken();
        if (token && error.response?.status === 401 && error.config?.headers.Authorization === `Bearer ${token}`) {
          this.setAuthToken(null);
        }

        return Promise.reject({
          ...error,
          apiError,
        });
      }
    );
  }

  setAuthToken(token: string | null): void {
    if (typeof window === 'undefined' || token === getSessionToken()) return;
    if (token) {
      localStorage.setItem('auth_token', token);
    } else {
      localStorage.removeItem('auth_token');
    }
    window.dispatchEvent(new Event(SESSION_EVENT));
  }

  getClient(): AxiosInstance {
    return this.client;
  }

  // ============================================
  // GENERIC REQUEST METHODS
  // ============================================

  async get<T>(url: string, params?: Record<string, unknown>, signal?: AbortSignal): Promise<T> {
    const response = await this.client.get<ApiResponse<T> | T>(url, { params, signal });
    return this.extractData(response);
  }

  async post<T>(url: string, data?: unknown): Promise<T> {
    const response = await this.client.post<ApiResponse<T> | T>(url, data);
    return this.extractData(response);
  }

  async put<T>(url: string, data?: unknown): Promise<T> {
    const response = await this.client.put<ApiResponse<T> | T>(url, data);
    return this.extractData(response);
  }

  async patch<T>(url: string, data?: unknown): Promise<T> {
    const response = await this.client.patch<ApiResponse<T> | T>(url, data);
    return this.extractData(response);
  }

  async delete<T>(url: string): Promise<T> {
    const response = await this.client.delete<ApiResponse<T> | T>(url);
    return this.extractData(response);
  }

  private extractData<T>(response: { data: ApiResponse<T> | T }): T {
    const body = response.data;
    if (body && typeof body === 'object' && 'success' in body && typeof body.success === 'boolean') {
      const envelope = body as ApiResponse<T>;
      if (!envelope.success) {
        throw new Error(envelope.error?.message || 'Request failed');
      }
      return envelope.data as T;
    }
    return body as T;
  }

  async signIn(email: string, password: string): Promise<void> {
    const response = await this.client.post<{ access_token: string }>(
      '/api/v1/auth/login',
      new URLSearchParams({ username: email, password }),
      { headers: { 'Content-Type': 'application/x-www-form-urlencoded' } }
    );
    this.setAuthToken(response.data.access_token);
  }

  async registerDriver(email: string, password: string): Promise<void> {
    await this.post('/api/v1/auth/register', { email, password });
  }

  getCurrentOperator(signal?: AbortSignal): Promise<OperatorSession> {
    return this.get('/api/v1/auth/me', undefined, signal);
  }

  updateCurrentOperator(details: OperatorDetailsUpdate): Promise<OperatorSession> {
    return this.patch('/api/v1/auth/me', details);
  }

  getWorkspacePreferences(signal: AbortSignal): Promise<SavedWorkspacePreferences> {
    return this.get('/api/v1/auth/me/workspace-preferences', undefined, signal);
  }

  updateWorkspacePreferences(update: Partial<WorkspaceAppearance>): Promise<SavedWorkspacePreferences> {
    return this.patch('/api/v1/auth/me/workspace-preferences', update);
  }

  async signOut(): Promise<void> {
    const token = getSessionToken();
    if (!token) return;
    try {
      await this.post('/api/v1/auth/logout');
    } finally {
      if (getSessionToken() === token) this.setAuthToken(null);
    }
  }

  // ============================================
  // VEHICLE API
  // ============================================

  async getVehicles(params?: { page?: number; pageSize?: number; status?: VehicleRecord['status']; signal?: AbortSignal }): Promise<ApiPage<VehicleRecord>> {
    return this.get('/api/v1/vehicles', {
      page: params?.page, page_size: params?.pageSize, status_filter: params?.status,
    }, params?.signal);
  }

  async getVehicle(id: string, signal?: AbortSignal): Promise<VehicleRecord> {
    return this.get(`/api/v1/vehicles/${encodeURIComponent(id)}`, undefined, signal);
  }

  async createVehicle(data: VehicleRegistration): Promise<VehicleRecord> {
    return this.post('/api/v1/vehicles', data);
  }

  async updateVehicle(id: string, data: VehicleRecordUpdate): Promise<VehicleRecord> {
    return this.patch(`/api/v1/vehicles/${encodeURIComponent(id)}`, data);
  }

  async deleteVehicle(id: string): Promise<void> {
    return this.delete(`/api/v1/vehicles/${id}`);
  }

  async getVehicleTelemetry(
    vehicleId: string,
    params?: { startTime?: string; endTime?: string; limit?: number }
  ): Promise<VehicleTelemetry[]> {
    return this.get(`/api/v1/telemetry/vehicle/${vehicleId}`, {
      start_time: params?.startTime, end_time: params?.endTime, limit: params?.limit,
    });
  }

  getLatestVehicleSpeed(id: string, signal?: AbortSignal): Promise<VehicleSpeedSample | null> {
    return this.get(`/api/v1/telemetry/vehicle/${encodeURIComponent(id)}/latest`, undefined, signal);
  }

  getVehicleSpeedSamples(id: string, window: { startTime: string; endTime: string; limit: number }, signal: AbortSignal): Promise<VehicleSpeedSample[]> {
    return this.get(`/api/v1/telemetry/vehicle/${encodeURIComponent(id)}`, {
      start_time: window.startTime, end_time: window.endTime, limit: window.limit,
    }, signal);
  }

  getVehicleSpeedStats(id: string, window: { startTime: string; endTime: string }, signal: AbortSignal): Promise<{ record_count: number; avg_speed_kph: number }> {
    return this.get(`/api/v1/telemetry/vehicle/${encodeURIComponent(id)}/stats`, {
      start_time: window.startTime, end_time: window.endTime,
    }, signal);
  }

  async ingestTelemetry(data: TelemetryIngestRequest): Promise<{ ingested: number }> {
    return this.post('/api/v1/telemetry/ingest', data);
  }

  // ============================================
  // SPEED INTELLIGENCE API
  // ============================================

  async getSpeedRecommendation(request: SpeedRecommendationRequest): Promise<SpeedRecommendation> {
    return this.post('/api/v1/speed/recommendation', request);
  }

  async getSpeedHistory(
    vehicleId: string,
    params?: { startTime?: string; endTime?: string; limit?: number; source?: 'simulated' | 'engine'; signal?: AbortSignal }
  ): Promise<SavedSpeedAdvisory[]> {
    return this.get(`/api/v1/speed/vehicle/${vehicleId}/history`, {
      start_time: params?.startTime, end_time: params?.endTime, limit: params?.limit, source: params?.source,
    }, params?.signal);
  }

  async getSpeedViolations(
    vehicleId: string,
    params?: { startTime?: string; endTime?: string; limit?: number; source?: 'simulated' | 'engine' }
  ): Promise<SavedSpeedAdvisory[]> {
    return this.get(`/api/v1/speed/vehicle/${vehicleId}/violations`, {
      start_time: params?.startTime, end_time: params?.endTime, limit: params?.limit, source: params?.source,
    });
  }

  // ============================================
  // HAZARD DETECTION API
  // ============================================

  async getHazards(params?: {
    page?: number;
    pageSize?: number;
    type?: string;
    severity?: string;
    status?: string;
    vehicleId?: string;
    openOnly?: boolean;
    startTime?: string;
    endTime?: string;
    signal?: AbortSignal;
  }): Promise<ApiPage<HazardRecord>> {
    return this.get('/api/v1/hazards', {
      page: params?.page,
      page_size: params?.pageSize,
      type: params?.type,
      severity: params?.severity,
      status: params?.status,
      open_only: params?.openOnly,
      vehicle_id: params?.vehicleId,
      start_time: params?.startTime,
      end_time: params?.endTime,
    }, params?.signal);
  }

  async getHazard(id: string, signal?: AbortSignal): Promise<HazardRecord> {
    return this.get(`/api/v1/hazards/${encodeURIComponent(id)}`, undefined, signal);
  }

  async reportHazard(data: HazardReportRequest): Promise<HazardEvent> {
    return this.post('/api/v1/hazards', data);
  }

  async acknowledgeHazard(id: string): Promise<HazardRecord> {
    return this.post(`/api/v1/hazards/${id}/acknowledge`);
  }

  async resolveHazard(id: string): Promise<HazardRecord> {
    return this.post(`/api/v1/hazards/${id}/resolve`);
  }

  getGatewayCameraFeeds(signal?: AbortSignal): Promise<GatewayCameraFeed[]> {
    return this.get('/api/v1/gateway/camera/feeds', undefined, signal);
  }

  async getGatewayCameraFrame(deviceId: string, captureId: string, signal: AbortSignal): Promise<Blob> {
    const response = await this.client.get<Blob>(`/api/v1/gateway/camera/feeds/${deviceId}/frame`, {
      params: { capture_id: captureId }, responseType: 'blob', signal,
    });
    return response.data;
  }

  async getAIDetections(params?: {
    page?: number;
    pageSize?: number;
    vehicleId?: string;
    cameraId?: string;
    startTime?: string;
    endTime?: string;
    signal?: AbortSignal;
  }): Promise<ApiPage<CameraDetectionRecord>> {
    return this.get('/api/v1/ai/detections', {
      page: params?.page,
      page_size: params?.pageSize,
      vehicle_id: params?.vehicleId,
      camera_id: params?.cameraId,
      start_time: params?.startTime,
      end_time: params?.endTime,
    }, params?.signal);
  }

  async getAIDetection(id: string): Promise<CameraDetectionRecord> {
    return this.get(`/api/v1/ai/detections/${id}`);
  }

  getDetectionStatistics(signal?: AbortSignal): Promise<DetectionStatistics> {
    return this.get('/api/v1/ai/statistics', undefined, signal);
  }

  async getCaptureVehicles(signal?: AbortSignal): Promise<CaptureVehicle[]> {
    return this.get('/api/v1/ai/video/vehicles', undefined, signal);
  }

  async analyzeCameraVideo(form: FormData, options?: {
    signal?: AbortSignal;
    onProgress?: (progress: number | undefined) => void;
  }): Promise<VideoAnalysis> {
    const response = await this.client.postForm<VideoAnalysis>('/api/v1/ai/video', form, {
      timeout: 120000,
      signal: options?.signal,
      onUploadProgress: options?.onProgress ? ({ progress }) => options.onProgress?.(progress) : undefined,
    });
    return this.extractData(response);
  }

  // ============================================
  // RISK ASSESSMENT API
  // ============================================

  async getRiskAssessment(request: RiskAssessmentRequest): Promise<SavedRiskAssessment> {
    return this.post('/api/v1/risk/assessment', {
      vehicle_id: request.vehicleId,
      location: request.location,
      road_segment_id: request.roadSegmentId,
      include_v2v: request.includeV2V,
    });
  }

  async refreshSimulationRisk(): Promise<SavedRiskAssessment[]> {
    return this.post('/api/v1/risk/simulation/refresh');
  }

  async getRiskHistory(
    vehicleId: string,
    params?: { startTime?: string; endTime?: string; limit?: number; alertsOnly?: boolean; signal?: AbortSignal }
  ): Promise<SavedRiskAssessment[]> {
    return this.get(`/api/v1/risk/vehicle/${vehicleId}/history`, {
      start_time: params?.startTime, end_time: params?.endTime, limit: params?.limit,
      alerts_only: params?.alertsOnly,
    }, params?.signal);
  }

  // ============================================
  // ROAD INTELLIGENCE API
  // ============================================

  async getRoadSegments(params?: {
    page?: number;
    pageSize?: number;
    roadClass?: string;
    bounds?: string;
    signal?: AbortSignal;
  }): Promise<ApiPage<RoadSegment>> {
    return this.get('/api/v1/roads/segments', {
      page: params?.page,
      page_size: params?.pageSize,
      road_class: params?.roadClass,
      bounds: params?.bounds,
    }, params?.signal);
  }

  async getRoadSegment(id: string, signal?: AbortSignal): Promise<RoadSegment> {
    return this.get(`/api/v1/roads/segments/${encodeURIComponent(id)}`, undefined, signal);
  }

  async getInfrastructureReports(params?: {
    page?: number;
    pageSize?: number;
    type?: string;
    status?: string;
    severity?: string;
    bounds?: string;
  }): Promise<ApiPage<InfrastructureReport>> {
    return this.get('/api/v1/infrastructure/reports', params);
  }

  async createInfrastructureReport(data: InfrastructureReportRequest): Promise<InfrastructureReport> {
    return this.post('/api/v1/infrastructure/reports', data);
  }

  async updateInfrastructureReport(
    id: string,
    data: Partial<InfrastructureReport>
  ): Promise<InfrastructureReport> {
    return this.patch(`/api/v1/infrastructure/reports/${id}`, data);
  }

  async getAuthorityActions(params?: {
    page?: number;
    pageSize?: number;
    status?: string;
    type?: string;
  }): Promise<ApiPage<AuthorityAction>> {
    return this.get('/api/v1/authority/actions', params);
  }

  async createAuthorityAction(data: Partial<AuthorityAction>): Promise<AuthorityAction> {
    return this.post('/api/v1/authority/actions', data);
  }

  async updateAuthorityAction(
    id: string,
    data: Partial<AuthorityAction>
  ): Promise<AuthorityAction> {
    return this.patch(`/api/v1/authority/actions/${id}`, data);
  }

  async getRoadAnalytics(params?: {
    period?: 'hour' | 'day' | 'week' | 'month';
    startDate?: string;
    endDate?: string;
    bounds?: string;
  }): Promise<RoadAnalytics> {
    return this.get('/api/v1/roads/analytics', params);
  }

  // ============================================
  // HOTSPOT API
  // ============================================

  async getGridHotspots(params?: {
    min_lat?: number;
    max_lat?: number;
    min_lng?: number;
    max_lng?: number;
    start_time?: string;
    end_time?: string;
    grid_size?: number;
    min_hazards?: number;
    time_window_hours?: number;
  }): Promise<GridCellHotspot[]> {
    return this.get('/api/v1/hotspots/grid', params);
  }

  async getSegmentHotspots(params?: {
    start_time?: string;
    end_time?: string;
    min_hazards?: number;
    time_window_hours?: number;
  }): Promise<any[]> {
    return this.get('/api/v1/hotspots/segments', params);
  }

  async getHotspotStatistics(params?: {
    start_time?: string;
    end_time?: string;
  }): Promise<HotspotStatistics> {
    return this.get('/api/v1/hotspots/statistics', params);
  }

  async getNearbyHotspots(lat: number, lng: number, radiusMeters?: number): Promise<GridCellHotspot[]> {
    return this.get('/api/v1/hotspots/nearby', { lat, lng, radius_meters: radiusMeters });
  }

  // ============================================
  // V2V COMMUNICATION API
  // ============================================

  getDriverInbox(offset = 0, signal?: AbortSignal): Promise<DriverInbox> {
    return this.get('/api/v1/driver-messages/inbox', { offset }, signal);
  }

  getDriverConversation(peerId: string, before?: string, signal?: AbortSignal): Promise<DriverConversation> {
    return this.get(`/api/v1/driver-messages/conversations/${peerId}`, { before }, signal);
  }

  sendDriverText(payload: SendDriverText): Promise<{ peer: DriverPeer; message: DriverText }> {
    return this.post('/api/v1/driver-messages', payload);
  }

  acknowledgeDriverText(messageIds: string[], state: 'delivered' | 'read'): Promise<{ updated: number }> {
    return this.post('/api/v1/driver-messages/receipts', { message_ids: messageIds, state });
  }

  async getV2VMessages(params?: {
    page?: number;
    pageSize?: number;
    messageType?: string;
    vehicleId?: string;
    startTime?: string;
    endTime?: string;
    direction?: 'all' | 'sent' | 'received';
    activeOnly?: boolean;
    signal?: AbortSignal;
  }): Promise<ApiPage<SavedV2VMessage>> {
    return this.get('/api/v1/v2v/messages', {
      page: params?.page, page_size: params?.pageSize, message_type: params?.messageType,
      vehicle_id: params?.vehicleId, start_time: params?.startTime, end_time: params?.endTime,
      direction: params?.direction, active_only: params?.activeOnly,
    }, params?.signal);
  }

  async sendV2VMessage(data: { sender_vehicle_id: string; recipient_vehicle_id: string; hazard_id: string }): Promise<SavedV2VMessage> {
    return this.post('/api/v1/v2v/messages', data);
  }

  async broadcastV2VMessage(data: { sender_vehicle_id: string; hazard_id: string }): Promise<{ sent: number; already_delivered: number }> {
    return this.post('/api/v1/v2v/broadcast', data);
  }

  async getSimulationV2VContext(vehicleId: string, signal?: AbortSignal): Promise<SimulationV2VContext> {
    return this.get(`/api/v1/v2v/simulation/context/${encodeURIComponent(vehicleId)}`, undefined, signal);
  }

  // ============================================
  // DEVICE MANAGEMENT API
  // ============================================

  async getDevices(params?: {
    page?: number;
    pageSize?: number;
    type?: string;
    status?: string;
    vehicleId?: string;
  }): Promise<ApiPage<Device>> {
    return this.get('/api/v1/devices', {
      page: params?.page, page_size: params?.pageSize, type: params?.type,
      status: params?.status, vehicle_id: params?.vehicleId,
    });
  }

  async getDevice(id: string): Promise<Device> {
    return this.get(`/api/v1/devices/${id}`);
  }

  async registerDevice(data: Pick<Device, 'device_id' | 'device_type'> & Partial<Pick<Device, 'vehicle_id' | 'firmware_version' | 'configuration' | 'metadata'>>): Promise<Device> {
    return this.post('/api/v1/devices', data);
  }

  async updateDevice(id: string, data: { vehicle_id?: string | null } & Partial<Pick<Device, 'firmware_version' | 'configuration' | 'metadata'>>): Promise<Device> {
    return this.patch(`/api/v1/devices/${id}`, data);
  }

  async getDeviceStatus(id: string): Promise<Device> {
    return this.get(`/api/v1/devices/${id}/status`);
  }

  // ============================================
  // SIMULATION API
  // ============================================

  async getSimulationConfig(): Promise<SimulationConfig> {
    return this.get('/api/v1/simulation/config');
  }

  async updateSimulationConfig(config: Partial<SimulationConfig>): Promise<SimulationConfig> {
    return this.patch('/api/v1/simulation/config', config);
  }

  async getSimulationStatus(): Promise<SimulationStatusResponse> {
    return this.get('/api/v1/simulation/status');
  }

  async getSimulationSnapshot(): Promise<SimulationMapVehicle[]> {
    return this.get('/api/v1/simulation/snapshot');
  }

  async advanceSimulation(): Promise<void> {
    await this.post('/api/v1/simulation/tick?paced=true');
  }

  async startSimulation(scenario?: 'v2v_pair'): Promise<SimulationStatusResponse> {
    return this.post('/api/v1/simulation/start', scenario ? { scenario } : undefined);
  }

  async stopSimulation(): Promise<SimulationStatusResponse> {
    return this.post('/api/v1/simulation/stop');
  }

  async resetSimulation(): Promise<SimulationStatusResponse> {
    return this.post('/api/v1/simulation/reset');
  }

  // ============================================
  // HEALTH CHECK
  // ============================================

  async healthCheck(): Promise<{ status: string; version: string; timestamp: string }> {
    return this.get('/health');
  }

  async readinessCheck(): Promise<{ ready: boolean; checks: Record<string, boolean> }> {
    return this.get('/ready');
  }
}

// ============================================
// SINGLETON INSTANCE
// ============================================

export const apiClient = new ApiClient();

// ============================================
// REACT HOOK FOR API CLIENT
// ============================================

import { useEffect, useState } from 'react';

export function useApiClient(): ApiClient {
  return apiClient;
}

// ============================================
// WEBSOCKET SERVICE
// ============================================

export interface WebSocketEventHandlers {
  onVehicleTelemetry?: (data: { vehicleId: string; telemetry: VehicleTelemetry }) => void;
  onHazardAlert?: (data: { hazard: HazardEvent; affectedVehicles: string[] }) => void;
  onSpeedWarning?: (data: { vehicleId: string; recommendation: SpeedRecommendation }) => void;
  onV2VMessage?: (data: { message: V2VMessage }) => void;
  onDeviceStatus?: (data: { deviceId: string; status: string; lastSeen: string }) => void;
  onConnect?: () => void;
  onDisconnect?: (reason: string) => void;
  onError?: (error: Event) => void;
}

export class WebSocketService {
  private ws: WebSocket | null = null;
  private handlers: WebSocketEventHandlers = {};
  private reconnectAttempts = 0;
  private maxReconnectAttempts = 5;
  private reconnectDelay = 1000;
  private url: string;

  constructor(url: string = `${WS_BASE_URL}/ws`) {
    this.url = url;
  }

  setHandlers(handlers: WebSocketEventHandlers): void {
    this.handlers = handlers;
  }

  connect(): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      return;
    }

    this.ws = new WebSocket(this.url);

    this.ws.onopen = () => {
      console.log('[WS] Connected');
      this.reconnectAttempts = 0;
      this.handlers.onConnect?.();
    };

    this.ws.onmessage = (event) => {
      try {
        const data = JSON.parse(event.data);
        this.handleMessage(data);
      } catch (error) {
        console.error('[WS] Failed to parse message:', error);
      }
    };

    this.ws.onclose = (event) => {
      console.log('[WS] Disconnected:', event.code, event.reason);
      this.handlers.onDisconnect?.(event.reason);
      this.attemptReconnect();
    };

    this.ws.onerror = (error) => {
      console.error('[WS] Error:', error);
      this.handlers.onError?.(error);
    };
  }

  private handleMessage(data: { event: string; payload: unknown }): void {
    switch (data.event) {
      case 'vehicle.telemetry':
        this.handlers.onVehicleTelemetry?.(data.payload as { vehicleId: string; telemetry: VehicleTelemetry });
        break;
      case 'hazard.alert':
        this.handlers.onHazardAlert?.(data.payload as { hazard: HazardEvent; affectedVehicles: string[] });
        break;
      case 'speed.warning':
        this.handlers.onSpeedWarning?.(data.payload as { vehicleId: string; recommendation: SpeedRecommendation });
        break;
      case 'v2v.message':
        this.handlers.onV2VMessage?.(data.payload as { message: V2VMessage });
        break;
      case 'device.status':
        this.handlers.onDeviceStatus?.(data.payload as { deviceId: string; status: string; lastSeen: string });
        break;
      default:
        console.log('[WS] Unknown event:', data.event);
    }
  }

  private attemptReconnect(): void {
    if (this.reconnectAttempts < this.maxReconnectAttempts) {
      this.reconnectAttempts++;
      const delay = this.reconnectDelay * Math.pow(2, this.reconnectAttempts - 1);
      console.log(`[WS] Reconnecting in ${delay}ms (attempt ${this.reconnectAttempts})`);
      setTimeout(() => this.connect(), delay);
    } else {
      console.error('[WS] Max reconnect attempts reached');
    }
  }

  disconnect(): void {
    this.maxReconnectAttempts = 0; // Prevent reconnection
    this.ws?.close(1000, 'Client disconnect');
    this.ws = null;
  }

  send(event: string, payload: unknown): void {
    if (this.ws?.readyState === WebSocket.OPEN) {
      this.ws.send(JSON.stringify({ event, payload }));
    } else {
      console.warn('[WS] Cannot send, not connected');
    }
  }

  subscribe(vehicleId: string): void {
    this.send('subscribe', { vehicleId });
  }

  unsubscribe(vehicleId: string): void {
    this.send('unsubscribe', { vehicleId });
  }

  getReadyState(): number {
    return this.ws?.readyState ?? WebSocket.CLOSED;
  }
}

export const wsService = new WebSocketService();

// ============================================
// REACT HOOK FOR WEBSOCKET
// ============================================

export function useWebSocket(handlers: WebSocketEventHandlers): WebSocketService {
  const [service] = useState(() => wsService);

  useEffect(() => {
    service.setHandlers(handlers);
    service.connect();

    return () => {
      service.disconnect();
    };
  }, [service, handlers]);

  return service;
}
