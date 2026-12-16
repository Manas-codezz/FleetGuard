"use client";

import { useEffect, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, Circle, Polyline, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { AlertTriangle, Target, AlertCircle, Zap, Activity } from "lucide-react";
import { cn } from "@/lib/utils";

interface HotspotMarker {
  id: string;
  lat: number;
  lng: number;
  severity: string;
  hazard_count: number;
  risk_score: number;
  type: "hotspot";
}

interface SegmentHotspot {
  road_segment_id: string;
  segment_name: string;
  segment_class: string;
  hazard_count: number;
  hazard_types: Record<string, number>;
  dominant_hazard_type: string;
  severity: string;
  risk_score: number;
  geometry?: { coordinates: [number, number][] };
  top_hazards: Array<{
    hazard_id: string;
    type: string;
    severity: string;
    location: any;
  }>;
}

interface HotspotStatistics {
  total_hotspots: number;
  by_severity: Record<string, number>;
  by_status: Record<string, number>;
  avg_risk_score: number;
  total_hazards_in_hotspots: number;
  top_hazard_types: Record<string, number>;
  most_dangerous_segment?: SegmentHotspot;
}

interface HotspotMapViewProps {
  hotspots: HotspotMarker[];
  segmentHotspots: SegmentHotspot[];
  statistics: HotspotStatistics | null;
  mapView: "standard" | "satellite";
  onHotspotClick: (hotspot: HotspotMarker) => void;
  selectedHotspot: HotspotMarker | null;
  className?: string;
}

const center: [number, number] = [37.79, -122.4];
const defaultZoom = 11;

const severityColors: Record<string, string> = {
  critical: "#ff4444",
  high: "#ff6600",
  medium: "#ffaa00",
  low: "#00aaff",
};

const riskColors: Record<string, string> = {
  low: "rgba(0, 204, 136, 0.15)",
  medium: "rgba(255, 170, 0, 0.15)",
  high: "rgba(255, 68, 68, 0.15)",
  critical: "rgba(255, 68, 68, 0.15)",
};

const riskBorderColors: Record<string, string> = {
  low: "rgba(0, 204, 136, 0.6)",
  medium: "rgba(255, 170, 0, 0.6)",
  high: "rgba(255, 68, 68, 0.6)",
  critical: "rgba(255, 68, 68, 0.6)",
};

function HotspotMarkerComponent({ hotspot, onClick, isSelected }: { hotspot: HotspotMarker; onClick: () => void; isSelected: boolean }) {
  const color = severityColors[hotspot.severity] || "#ff4444";
  const radius = Math.max(20, Math.min(50, 15 + hotspot.hazard_count * 3));

  return (
    <Marker position={[hotspot.lat, hotspot.lng]}>
      <div
        className={cn("flex items-center justify-center cursor-pointer transition-all", isSelected && "ring-4 ring-primary/50")}
        style={{
          width: radius,
          height: radius,
          borderRadius: "50%",
          backgroundColor: color,
          boxShadow: `0 4px 16px ${color}99`,
          border: "3px solid var(--color-bg-primary)",
        }}
        onClick={onClick}
      >
        <AlertTriangle className="w-5 h-5 text-white" />
      </div>
      <Popup>
        <div className="p-2 min-w-[200px]">
          <div className="flex items-center justify-between mb-2">
            <div className="font-bold text-text-primary">Hotspot {hotspot.id}</div>
            <span className={`px-2 py-0.5 text-xs rounded-full ${severityColors[hotspot.severity] ? `bg-${severityColors[hotspot.severity]}/10 text-${severityColors[hotspot.severity].replace("#", "")}-light` : ""}`}>
              {hotspot.severity.toUpperCase()}
            </span>
          </div>
          <div className="space-y-1 text-body-sm">
            <div className="flex justify-between">
              <span className="text-text-secondary">Hazard Count</span>
              <span className="font-medium text-text-primary">{hotspot.hazard_count}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary">Risk Score</span>
              <span className="font-bold text-text-primary">{hotspot.risk_score.toFixed(1)}</span>
            </div>
            <div className="flex justify-between">
              <span className="text-text-secondary">Coordinates</span>
              <span className="font-mono text-text-primary">{hotspot.lat.toFixed(4)}, {hotspot.lng.toFixed(4)}</span>
            </div>
          </div>
        </div>
      </Popup>
    </Marker>
  );
}

function SegmentRiskZone({ segment }: { segment: SegmentHotspot }) {
  if (!segment.geometry || segment.geometry.coordinates.length < 2) return null;

  const color = riskBorderColors[segment.severity] || riskBorderColors.high;
  const fillColor = riskColors[segment.severity] || riskColors.high;

  return (
    <Polyline
      positions={segment.geometry.coordinates.map(([lng, lat]) => [lat, lng] as [number, number])}
      pathOptions={{
        color,
        weight: 5,
        opacity: 0.8,
        fillColor,
        fillOpacity: 0.2,
        dashArray: "10, 10",
      }}
    />
  );
}

function MostDangerousSegmentHighlight({ segment }: { segment: SegmentHotspot | undefined }) {
  if (!segment || !segment.geometry || segment.geometry.coordinates.length < 2) return null;

  return (
    <Polyline
      positions={segment.geometry.coordinates.map(([lng, lat]) => [lat, lng] as [number, number])}
      pathOptions={{
        color: "#ff4444",
        weight: 6,
        opacity: 1,
        dashArray: "5, 5",
        dashOffset: 0,
      }}
    />
  );
}

export default function HotspotMapView({
  hotspots,
  segmentHotspots,
  statistics,
  mapView,
  onHotspotClick,
  selectedHotspot,
  className,
}: HotspotMapViewProps) {
  const [mapInstance, setMapInstance] = useState<any>(null);

  const handleMapReady = (map: any) => {
    setMapInstance(map);
  };

  // Fit bounds to show all hotspots when they change
  useEffect(() => {
    if (mapInstance && hotspots.length > 0) {
      const bounds = hotspots.map(h => [h.lat, h.lng] as [number, number]);
      if (bounds.length > 0) {
        mapInstance.fitBounds(bounds, { padding: [50, 50], maxZoom: 14 });
      }
    }
  }, [mapInstance, hotspots]);

  const whenReadyHandler = handleMapReady as () => void;

  return (
    <MapContainer
      center={center}
      zoom={defaultZoom}
      scrollWheelZoom={true}
      whenReady={whenReadyHandler}
      className={cn("w-full h-full", className)}
      style={{ width: "100%", height: "100%" }}
    >
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url={mapView === "satellite"
          ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
          : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        }
        subdomains={["a", "b", "c"]}
        maxZoom={19}
      />

      {/* Most dangerous segment highlight */}
      {statistics?.most_dangerous_segment && <MostDangerousSegmentHighlight segment={statistics.most_dangerous_segment} />}

      {/* Segment risk zones */}
      {segmentHotspots.map((segment) => (
        <SegmentRiskZone key={segment.road_segment_id} segment={segment} />
      ))}

      {/* Hotspot markers */}
      {hotspots.map((hotspot) => (
        <HotspotMarkerComponent
          key={hotspot.id}
          hotspot={hotspot}
          onClick={() => onHotspotClick(hotspot)}
          isSelected={selectedHotspot?.id === hotspot.id}
        />
      ))}

      {/* Center reference marker */}
      <Marker position={center} opacity={0}>
        <div className="w-8 h-8 rounded-full bg-primary/20 border-2 border-primary flex items-center justify-center">
          <Target className="w-4 h-4 text-primary" />
        </div>
      </Marker>
    </MapContainer>
  );
}