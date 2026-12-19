export interface GatewayCameraFeed {
  device_id: string;
  device_label: string;
  vehicle_id: string;
  vehicle_label: string;
  source: 'simulated' | 'hardware';
  status: 'paused' | 'waiting' | 'live' | 'offline';
  capture_id: string | null;
  captured_at: string | null;
  received_at: string | null;
  analysis_status: 'waiting' | 'busy' | 'unavailable' | 'ready';
  last_detection_id: string | null;
}
