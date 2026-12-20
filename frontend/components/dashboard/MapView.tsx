"use client";

import { useEffect } from "react";
import { MapContainer, TileLayer, Popup, Circle, CircleMarker, Polyline, useMap, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { cn } from "@/lib/utils";

interface Vehicle {
  id: string;
  type: string;
  lat: number;
  lng: number;
  speed: number;
  heading: number;
  status: string;
  risk: string;
  advisory: { recommended_speed_kph: number };
}

interface Hazard {
  id: string;
  label: string;
  type: string;
  severity: string;
  lat: number;
  lng: number;
  description: string;
  record: { status: string };
}

interface RoadSegment {
  id: string;
  name: string;
  risk: string;
  coordinates: [number, number][];
}

interface MapViewProps {
  vehicles: Vehicle[];
  hazards: Hazard[];
  roadSegments: RoadSegment[];
  showHeatmap: boolean;
  mapView: "standard" | "satellite";
  onItemClick: (item: { type: string; data: any }) => void;
  focusedHazard?: { lat: number; lng: number };
  advisoryPoint?: { lat: number; lng: number } | null;
  className?: string;
}

const center: [number, number] = [37.79, -122.4];
const defaultZoom = 11;

function VehicleMarker({ vehicle, onClick }: { vehicle: Vehicle; onClick: () => void }) {
  const color = vehicle.status === "Emergency" ? "#ff4444" : vehicle.risk === "danger" ? "#ff4444" : vehicle.risk === "warning" ? "#ffaa00" : vehicle.risk === "caution" ? "#ffaa00" : "#00cc88";

  return (
    <CircleMarker
      center={[vehicle.lat, vehicle.lng]}
      radius={9}
      className="simulation-vehicle-marker"
      pathOptions={{ color: "#fff", fillColor: color, fillOpacity: 0.95, weight: 2 }}
      eventHandlers={{ click: onClick }}
    >
      <Popup>
        <div className="p-2 min-w-[180px]">
          <div className="font-bold text-text-primary">{vehicle.id}</div>
          <div className="text-body-sm text-text-secondary">{vehicle.type} • {vehicle.speed} km/h</div>
          <div className="text-body-sm text-text-secondary">Saved advisory: {vehicle.advisory.recommended_speed_kph} km/h</div>
          <div className="text-body-sm text-text-secondary">Heading: {vehicle.heading}°</div>
          <div className="text-body-sm text-text-secondary">Status: {vehicle.status}</div>
          <div className="text-body-sm text-text-secondary">Risk: {vehicle.risk}</div>
        </div>
      </Popup>
    </CircleMarker>
  );
}

function HazardMarker({ hazard, onClick }: { hazard: Hazard; onClick: () => void }) {
  const severityColors: Record<string, string> = {
    critical: "#ff4444",
    high: "#ff6600",
    medium: "#ffaa00",
    low: "#00aaff",
  };

  const color = severityColors[hazard.severity] || "#ff4444";

  return (
    <CircleMarker center={[hazard.lat, hazard.lng]} radius={8} className="hazard-marker"
      pathOptions={{ color, fillColor: color, fillOpacity: hazard.record.status === "acknowledged" ? 0.45 : 0.9 }}
      eventHandlers={{ click: onClick }}>
      <Popup>
        <div className="p-2 min-w-[200px]">
          <div className="font-bold text-text-primary">{hazard.label}</div>
          <div className="text-body-sm text-text-secondary">{hazard.type}</div>
          <div className="text-body-sm text-text-secondary">{hazard.description}</div>
          <span className="inline-block mt-1 px-2 py-0.5 text-xs rounded-full bg-danger/10 text-danger-light">
            {hazard.severity.toUpperCase()}
          </span>
        </div>
      </Popup>
    </CircleMarker>
  );
}

function RiskZone({ segment }: { segment: RoadSegment }) {
  const borderColors: Record<string, string> = {
    safe: "#00cc88",
    caution: "#ffaa00",
    warning: "#ff6600",
    danger: "#ff4444",
  };

  if (segment.coordinates.length < 2) return null;

  return (
    <Polyline
      positions={segment.coordinates}
      pathOptions={{
        color: borderColors[segment.risk],
        weight: 4,
        opacity: 0.8,
        dashArray: "10, 10",
      }}
    />
  );
}

function HeatmapLayer({ vehicles }: { vehicles: Vehicle[] }) {
  const map = useMapEvents({
    moveend() {
      // Heatmap would update on map move
    },
  });

  // In a real implementation, this would use leaflet.heat or similar
  // For now, we render circles as a placeholder
  return (
    <>
      {vehicles.map((v) => (
        <Circle
          key={v.id}
          center={[v.lat, v.lng]}
          radius={500}
          pathOptions={{
            fillColor: v.status === "Emergency" ? "#ff4444" : v.risk === "danger" ? "#ff4444" : v.risk === "warning" ? "#ffaa00" : "#00aaff",
            fillOpacity: 0.15,
            stroke: false,
          }}
        />
      ))}
    </>
  );
}

function ResizeMap() {
  const map = useMap();
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  return null;
}

function FocusMapLocation({ location }: { location?: { lat: number; lng: number } }) {
  const map = useMap();
  const lat = location?.lat;
  const lng = location?.lng;
  useEffect(() => {
    if (lat !== undefined && lng !== undefined && !map.getBounds().contains([lat, lng])) {
      map.panTo([lat, lng]);
    }
  }, [lat, lng, map]);
  return null;
}

export default function MapView({
  vehicles,
  hazards,
  roadSegments,
  showHeatmap,
  mapView,
  onItemClick,
  focusedHazard,
  advisoryPoint,
  className,
}: MapViewProps) {
  return (
    <MapContainer
      center={center}
      zoom={defaultZoom}
      scrollWheelZoom={true}
      className={cn("relative z-0 w-full h-full", className)}
    >
      <ResizeMap />
      <FocusMapLocation location={focusedHazard ?? advisoryPoint ?? undefined} />
      <TileLayer
        attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a> contributors'
        url={mapView === "satellite"
          ? "https://server.arcgisonline.com/ArcGIS/rest/services/World_Imagery/MapServer/tile/{z}/{y}/{x}"
          : "https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
        }
        subdomains={["a", "b", "c"]}
        maxZoom={19}
      />

      {showHeatmap && vehicles.length > 0 && <HeatmapLayer vehicles={vehicles} />}

      {advisoryPoint && (
        <CircleMarker center={[advisoryPoint.lat, advisoryPoint.lng]} radius={9} className="advisory-location-marker"
          pathOptions={{ color: "#a78bfa", fillColor: "#7c3aed", fillOpacity: 0.9 }}>
          <Popup>Saved speed advisory location</Popup>
        </CircleMarker>
      )}

      {roadSegments.map((segment) => (
        <RiskZone key={segment.id} segment={segment} />
      ))}

      {vehicles.map((vehicle) => (
        <VehicleMarker
          key={vehicle.id}
          vehicle={vehicle}
          onClick={() => onItemClick({ type: "Vehicle", data: vehicle })}
        />
      ))}

      {hazards.map((hazard) => (
        <HazardMarker
          key={hazard.id}
          hazard={hazard}
          onClick={() => onItemClick({ type: "Hazard", data: hazard })}
        />
      ))}

    </MapContainer>
  );
}



