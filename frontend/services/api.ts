/**
 * ROADGUARD 360 - API Service Layer
 *
 * Centralized API client with TypeScript support.
 * All frontend code should use this service for backend communication.
 */

import axios, { AxiosInstance, AxiosError, InternalAxiosRequestConfig } from 'axios';
import type {
  ApiResponse,
  ApiError,
  Vehicle,
  VehicleTelemetry,
  HazardEvent,
  SpeedRecommendation,
  RiskAssessment,
  InfrastructureReport,
  AuthorityAction,
  V2VMessage,
  Device,
  AIDetection,
  RoadSegment,
  PaginatedResponse,
  CreateVehicleRequest,
  UpdateVehicleRequest,
  TelemetryIngestRequest,
  HazardReportRequest,
  InfrastructureReportRequest,
  SpeedRecommendationRequest,
  RiskAssessmentRequest,
  SimulationConfig,
  RoadAnalytics,
  GridCellHotspot,
  HotspotStatistics,
} from '@/types';

// ============================================
// CONFIGURATION
// ============================================

const API_BASE_URL = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:8000';
const WS_BASE_URL = process.env.NEXT_PUBLIC_WS_URL || 'ws://localhost:8000';

const DEFAULT_TIMEOUT = 30000; // 30 seconds

// ============================================
// AXIOS INSTANCE
// ============================================

class ApiClient {
  private client: AxiosInstance;
  private authToken: string | null = null;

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
        if (this.authToken) {
          config.headers.Authorization = `Bearer ${this.authToken}`;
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
      (error: AxiosError<ApiResponse<unknown>>) => {
        const apiError: ApiError = error.response?.data?.error || {
          code: 'UNKNOWN_ERROR',
          message: error.message || 'An unknown error occurred',
        };

        // Handle specific error codes
        if (error.response?.status === 401) {
          this.clearAuthToken();
          // Could trigger logout flow here
        }

        return Promise.reject({
          ...error,
          apiError,
        });
      }
    );
  }

  setAuthToken(token: string | null): void {
    this.authToken = token;
    if (token) {
      localStorage.setItem('auth_token', token);
    } else {
      localStorage.removeItem('auth_token');
    }
  }

  private clearAuthToken(): void {
    this.authToken = null;
    localStorage.removeItem('auth_token');
  }

  getClient(): AxiosInstance {
    return this.client;
  }

  // ============================================
  // GENERIC REQUEST METHODS
  // ============================================

  async get<T>(url: string, params?: Record<string, unknown>): Promise<T> {
    const response = await this.client.get<ApiResponse<T>>(url, { params });
    return this.extractData(response);
  }

  async post<T>(url: string, data?: unknown): Promise<T> {
    const response = await this.client.post<ApiResponse<T>>(url, data);
    return this.extractData(response);
  }

  async put<T>(url: string, data?: unknown): Promise<T> {
    const response = await this.client.put<ApiResponse<T>>(url, data);
    return this.extractData(response);
  }

  async patch<T>(url: string, data?: unknown): Promise<T> {
    const response = await this.client.patch<ApiResponse<T>>(url, data);
    return this.extractData(response);
  }

  async delete<T>(url: string): Promise<T> {
    const response = await this.client.delete<ApiResponse<T>>(url);
    return this.extractData(response);
  }

  private extractData<T>(response: { data: ApiResponse<T> }): T {
    if (!response.data.success) {
      throw new Error(response.data.error?.message || 'Request failed');
    }
    return response.data.data as T;
  }

  // ============================================
  // VEHICLE API
  // ============================================

  async getVehicles(params?: { page?: number; pageSize?: number; status?: string }): Promise<PaginatedResponse<Vehicle>> {
    return this.get('/api/v1/vehicles', params);
  }

  async getVehicle(id: string): Promise<Vehicle> {
    return this.get(`/api/v1/vehicles/${id}`);
  }

  async createVehicle(data: CreateVehicleRequest): Promise<Vehicle> {
    return this.post('/api/v1/vehicles', data);
  }

  async updateVehicle(id: string, data: UpdateVehicleRequest): Promise<Vehicle> {
    return this.patch(`/api/v1/vehicles/${id}`, data);
  }

  async deleteVehicle(id: string): Promise<void> {
    return this.delete(`/api/v1/vehicles/${id}`);
  }

  async getVehicleTelemetry(
    vehicleId: string,
    params?: { startTime?: string; endTime?: string; limit?: number }
  ): Promise<VehicleTelemetry[]> {
    return this.get(`/api/v1/vehicles/${vehicleId}/telemetry`, params);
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
    params?: { startTime?: string; endTime?: string; limit?: number }
  ): Promise<SpeedRecommendation[]> {
    return this.get(`/api/v1/vehicles/${vehicleId}/speed-history`, params);
  }

  async getSpeedViolations(
    vehicleId: string,
    params?: { startTime?: string; endTime?: string; limit?: number }
  ): Promise<SpeedRecommendation[]> {
    return this.get(`/api/v1/vehicles/${vehicleId}/speed-violations`, params);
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
    startTime?: string;
    endTime?: string;
  }): Promise<PaginatedResponse<HazardEvent>> {
    return this.get('/api/v1/hazards', params);
  }

  async getHazard(id: string): Promise<HazardEvent> {
    return this.get(`/api/v1/hazards/${id}`);
  }

  async reportHazard(data: HazardReportRequest): Promise<HazardEvent> {
    return this.post('/api/v1/hazards', data);
  }

  async acknowledgeHazard(id: string): Promise<HazardEvent> {
    return this.post(`/api/v1/hazards/${id}/acknowledge`);
  }

  async resolveHazard(id: string): Promise<HazardEvent> {
    return this.post(`/api/v1/hazards/${id}/resolve`);
  }

  async getAIDetections(params?: {
    page?: number;
    pageSize?: number;
    vehicleId?: string;
    cameraId?: string;
    startTime?: string;
    endTime?: string;
  }): Promise<PaginatedResponse<AIDetection>> {
    return this.get('/api/v1/ai/detections', params);
  }

  async getAIDetection(id: string): Promise<AIDetection> {
    return this.get(`/api/v1/ai/detections/${id}`);
  }

  // ============================================
  // RISK ASSESSMENT API
  // ============================================

  async getRiskAssessment(request: RiskAssessmentRequest): Promise<RiskAssessment> {
    return this.post('/api/v1/risk/assessment', request);
  }

  async getRiskHistory(
    vehicleId: string,
    params?: { startTime?: string; endTime?: string; limit?: number }
  ): Promise<RiskAssessment[]> {
    return this.get(`/api/v1/vehicles/${vehicleId}/risk-history`, params);
  }

  // ============================================
  // ROAD INTELLIGENCE API
  // ============================================

  async getRoadSegments(params?: {
    page?: number;
    pageSize?: number;
    roadClass?: string;
    bounds?: string;
  }): Promise<PaginatedResponse<RoadSegment>> {
    return this.get('/api/v1/roads/segments', params);
  }

  async getRoadSegment(id: string): Promise<RoadSegment> {
    return this.get(`/api/v1/roads/segments/${id}`);
  }

  async getInfrastructureReports(params?: {
    page?: number;
    pageSize?: number;
    type?: string;
    status?: string;
    severity?: string;
    bounds?: string;
  }): Promise<PaginatedResponse<InfrastructureReport>> {
    return this.get('/api/v1/roads/infrastructure-reports', params);
  }

  async createInfrastructureReport(data: InfrastructureReportRequest): Promise<InfrastructureReport> {
    return this.post('/api/v1/roads/infrastructure-reports', data);
  }

  async updateInfrastructureReport(
    id: string,
    data: Partial<InfrastructureReport>
  ): Promise<InfrastructureReport> {
    return this.patch(`/api/v1/roads/infrastructure-reports/${id}`, data);
  }

  async getAuthorityActions(params?: {
    page?: number;
    pageSize?: number;
    status?: string;
    type?: string;
  }): Promise<PaginatedResponse<AuthorityAction>> {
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
    minLat?: number;
    maxLat?: number;
    minLng?: number;
    maxLng?: number;
    startTime?: string;
    endTime?: string;
    gridSize?: number;
    minHazards?: number;
    timeWindowHours?: number;
  }): Promise<GridCellHotspot[]> {
    return this.get('/api/v1/hotspots/grid', params);
  }

  async getSegmentHotspots(params?: {
    startTime?: string;
    endTime?: string;
    minHazards?: number;
    timeWindowHours?: number;
  }): Promise<any[]> {
    return this.get('/api/v1/hotspots/segments', params);
  }

  async getHotspotStatistics(params?: {
    startTime?: string;
    endTime?: string;
  }): Promise<HotspotStatistics> {
    return this.get('/api/v1/hotspots/statistics', params);
  }

  async getNearbyHotspots(lat: number, lng: number, radiusMeters?: number): Promise<GridCellHotspot[]> {
    return this.get('/api/v1/hotspots/nearby', { lat, lng, radius_meters: radiusMeters });
  }

  // ============================================
  // V2V COMMUNICATION API
  // ============================================

  async getV2VMessages(params?: {
    page?: number;
    pageSize?: number;
    messageType?: string;
    vehicleId?: string;
    startTime?: string;
    endTime?: string;
  }): Promise<PaginatedResponse<V2VMessage>> {
    return this.get('/api/v1/v2v/messages', params);
  }

  async sendV2VMessage(data: Partial<V2VMessage>): Promise<V2VMessage> {
    return this.post('/api/v1/v2v/messages', data);
  }

  async broadcastV2VMessage(data: Partial<V2VMessage>): Promise<{ sent: number }> {
    return this.post('/api/v1/v2v/broadcast', data);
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
  }): Promise<PaginatedResponse<Device>> {
    return this.get('/api/v1/devices', params);
  }

  async getDevice(id: string): Promise<Device> {
    return this.get(`/api/v1/devices/${id}`);
  }

  async registerDevice(data: Partial<Device>): Promise<Device> {
    return this.post('/api/v1/devices', data);
  }

  async updateDevice(id: string, data: Partial<Device>): Promise<Device> {
    return this.patch(`/api/v1/devices/${id}`, data);
  }

  async getDeviceStatus(id: string): Promise<{ status: string; lastHeartbeat: string }> {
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

  async startSimulation(): Promise<{ status: string }> {
    return this.post('/api/v1/simulation/start');
  }

  async stopSimulation(): Promise<{ status: string }> {
    return this.post('/api/v1/simulation/stop');
  }

  async resetSimulation(): Promise<{ status: string }> {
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
  const [client] = useState(() => apiClient);

  useEffect(() => {
    // Restore auth token from localStorage on mount
    const token = localStorage.getItem('auth_token');
    if (token) {
      client.setAuthToken(token);
    }
  }, [client]);

  return client;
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