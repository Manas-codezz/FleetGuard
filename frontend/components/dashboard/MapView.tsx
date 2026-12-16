"use client";

import { useEffect, useRef, useState } from "react";
import { MapContainer, TileLayer, Marker, Popup, Circle, Polyline, useMapEvents } from "react-leaflet";
import "leaflet/dist/leaflet.css";
import { Truck, AlertTriangle, MapPin, Car, Bike } from "lucide-react";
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
}

interface Hazard {
  id: string;
  type: string;
  severity: string;
  lat: number;
  lng: number;
  description: string;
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
  className?: string;
}

const center: [number, number] = [37.79, -122.4];
const defaultZoom = 11;

function VehicleMarker({ vehicle, onClick }: { vehicle: Vehicle; onClick: () => void }) {
  const getIcon = () => {
    const icons: Record<string, any> = {
      Car: Car,
      Truck: Truck,
      Motorcycle: Bike,
    };
    return icons[vehicle.type] || Car;
  };

  const IconComponent = getIcon();
  const color = vehicle.status === "Emergency" ? "#ff4444" : vehicle.risk === "danger" ? "#ff4444" : vehicle.risk === "warning" ? "#ffaa00" : vehicle.risk === "caution" ? "#ffaa00" : "#00cc88";

  return (
    <Marker position={[vehicle.lat, vehicle.lng]}>
      <div
        className={cn("flex items-center justify-center cursor-pointer transition-transform hover:scale-110", vehicle.status === "Emergency" && "animate-pulse")}
        style={{
          width: 36,
          height: 36,
          borderRadius: "50%",
          backgroundColor: color,
          boxShadow: `0 2px 8px ${color}80`,
          border: "3px solid var(--color-bg-primary)",
        }}
        onClick={onClick}
      >
        <IconComponent className="w-5 h-5 text-white" />
      </div>
      <Popup>
        <div className="p-2 min-w-[180px]">
          <div className="font-bold text-text-primary">{vehicle.id}</div>
          <div className="text-body-sm text-text-secondary">{vehicle.type} • {vehicle.speed} km/h</div>
          <div className="text-body-sm text-text-secondary">Heading: {vehicle.heading}°</div>
          <div className="text-body-sm text-text-secondary">Status: {vehicle.status}</div>
          <div className="text-body-sm text-text-secondary">Risk: {vehicle.risk}</div>
        </div>
      </Popup>
    </Marker>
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
    <Marker position={[hazard.lat, hazard.lng]}>
      <div
        className="flex items-center justify-center cursor-pointer animate-pulse"
        style={{
          width: 32,
          height: 32,
          borderRadius: "50%",
          backgroundColor: color,
          boxShadow: `0 2px 12px ${color}99`,
          border: "3px solid var(--color-bg-primary)",
        }}
        onClick={onClick}
      >
        <AlertTriangle className="w-5 h-5 text-white" />
      </div>
      <Popup>
        <div className="p-2 min-w-[200px]">
          <div className="font-bold text-text-primary">{hazard.id}</div>
          <div className="text-body-sm text-text-secondary">{hazard.type}</div>
          <div className="text-body-sm text-text-secondary">{hazard.description}</div>
          <span className="inline-block mt-1 px-2 py-0.5 text-xs rounded-full bg-danger/10 text-danger-light">
            {hazard.severity.toUpperCase()}
          </span>
        </div>
      </Popup>
    </Marker>
  );
}

function RiskZone({ segment }: { segment: RoadSegment }) {
  const riskColors: Record<string, string> = {
    low: "rgba(0, 204, 136, 0.15)",
    medium: "rgba(255, 170, 0, 0.15)",
    high: "rgba(255, 68, 68, 0.15)",
  };

  const borderColors: Record<string, string> = {
    low: "rgba(0, 204, 136, 0.5)",
    medium: "rgba(255, 170, 0, 0.5)",
    high: "rgba(255, 68, 68, 0.5)",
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

export default function MapView({
  vehicles,
  hazards,
  roadSegments,
  showHeatmap,
  mapView,
  onItemClick,
  className,
}: MapViewProps) {
  const [mapInstance, setMapInstance] = useState<any>(null);

  const handleMapReady = (map: any) => {
    setMapInstance(map);
  };

  // Type assertion for whenReady callback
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

      {showHeatmap && vehicles.length > 0 && <HeatmapLayer vehicles={vehicles} />}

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

      {/* Center marker for reference */}
      <Marker position={center} opacity={0}>
        <div className="w-8 h-8 rounded-full bg-primary/20 border-2 border-primary flex items-center justify-center">
          <MapPin className="w-4 h-4 text-primary" />
        </div>
      </Marker>
    </MapContainer>
  );
}



