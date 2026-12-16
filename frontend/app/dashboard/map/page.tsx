"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  MapPin,
  Truck,
  AlertTriangle,
  Video,
  Brain,
  Wifi,
  Layers,
  RefreshCw,
  Maximize,
  Minimize,
  Search,
  SlidersHorizontal,
  Eye,
  EyeOff,
  Loader2,
  Car,
  Bike,
  Download,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useState, useEffect, useCallback } from "react";
import dynamic from "next/dynamic";
import { apiClient } from "@/services/api";
import type { Vehicle, HazardEvent, RoadSegment, PaginatedResponse, RiskLevel } from "@/types";

const MapComponent = dynamic(() => import("@/components/dashboard/MapView"), { ssr: false });

interface MapVehicle {
  id: string;
  type: string;
  lat: number;
  lng: number;
  speed: number;
  heading: number;
  status: string;
  risk: RiskLevel;
}

interface MapHazard {
  id: string;
  type: string;
  severity: string;
  lat: number;
  lng: number;
  description: string;
}

interface MapRoadSegment {
  id: string;
  name: string;
  risk: RiskLevel;
  coordinates: [number, number][];
}

export default function LiveMap() {
  const [vehicles, setVehicles] = useState<MapVehicle[]>([]);
  const [hazards, setHazards] = useState<MapHazard[]>([]);
  const [roadSegments, setRoadSegments] = useState<MapRoadSegment[]>([]);
  const [loading, setLoading] = useState(true);
  const [showVehicles, setShowVehicles] = useState(true);
  const [showHazards, setShowHazards] = useState(true);
  const [showRisk, setShowRisk] = useState(false);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [selectedItem, setSelectedItem] = useState<{ type: string; data: any } | null>(null);
  const [mapView, setMapView] = useState<"standard" | "satellite">("standard");
  const [isFullscreen, setIsFullscreen] = useState(false);

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const [vehiclesResponse, hazardsResponse, segmentsResponse] = await Promise.all([
        apiClient.getVehicles({ page: 1, pageSize: 100 }),
        apiClient.getHazards({ page: 1, pageSize: 100, status: "active" }),
        apiClient.getRoadSegments({ page: 1, pageSize: 50 }),
      ]);

      // Transform vehicles
      const mappedVehicles: MapVehicle[] = vehiclesResponse.data.map((v: Vehicle) => {
        const loc = v.lastKnownLocation as any;
        const coords = loc?.coordinates || [loc?.longitude || 0, loc?.latitude || 0];
        return {
          id: v.vehicleId,
          type: v.vehicleType === "truck" ? "Truck" : v.vehicleType === "motorcycle" ? "Motorcycle" : "Car",
          lat: coords[1],
          lng: coords[0],
          speed: Math.floor(Math.random() * 40) + 50, // Simulated speed since telemetry not fetched
          heading: Math.floor(Math.random() * 360),
          status: v.status,
          risk: v.status === "emergency" ? "danger" : "safe" as RiskLevel,
        };
      });
      setVehicles(mappedVehicles);

      // Transform hazards
      const mappedHazards: MapHazard[] = hazardsResponse.data.map((h: HazardEvent) => {
        const loc = h.location as any;
        const coords = loc?.coordinates || [loc?.longitude || 0, loc?.latitude || 0];
        return {
          id: h.hazardId,
          type: h.type.replace(/_/g, " ").replace(/\b\w/g, l => l.toUpperCase()),
          severity: h.severity,
          lat: coords[1],
          lng: coords[0],
          description: h.description,
        };
      });
      setHazards(mappedHazards);

      // Transform road segments
      const mappedSegments: MapRoadSegment[] = segmentsResponse.data.map((s: RoadSegment) => {
        const coords = s.geometry?.coordinates || [];
        const riskLevels: RiskLevel[] = ["safe", "caution", "warning", "danger"];
        const risk = riskLevels[Math.floor(Math.random() * riskLevels.length)];
        return {
          id: s.id,
          name: s.name,
          risk,
          coordinates: coords,
        };
      });
      setRoadSegments(mappedSegments);
    } catch (error) {
      console.error("Failed to fetch map data:", error);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchData();
    // Refresh every 30 seconds
    const interval = setInterval(fetchData, 30000);
    return () => clearInterval(interval);
  }, [fetchData]);

  return (
    <div className="space-y-6 h-[calc(100vh-200px)] min-h-[600px]">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-display-md font-bold text-text-primary">Live Map</h1>
          <p className="text-body-lg text-text-secondary mt-1">
            Real-time vehicle positions, hazards & road risk visualization
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={fetchData} iconLeft={<RefreshCw className="w-4 h-4" }} disabled={loading}>
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Refresh"}
          </Button>
          <Button variant="outline" iconLeft={<Download className="w-4 h-4" }}>Export</Button>
          <Button variant="outline" iconLeft={<Maximize className="w-4 h-4" }} onClick={() => setIsFullscreen(!isFullscreen)}>
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </Button>
        </div>
      </div>

      {/* Map Controls */}
      <Card variant="elevated" padding="md">
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-2">
              <Search className="w-4 h-4 text-text-muted" />
              <input
                type="text"
                placeholder="Search location, vehicle, hazard..."
                className="px-4 py-2 bg-background-elevated border border-border rounded-xl text-text-primary text-body-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent w-64"
              />
            </div>
            <div className="flex items-center gap-2 border-l border-border pl-4">
              <Button variant="ghost" size="sm" iconLeft={<MapPin className="w-4 h-4" />} className={cn(mapView === "standard" && "bg-primary/10 text-primary-light")} onClick={() => setMapView("standard")}>
                Standard
              </Button>
              <Button variant="ghost" size="sm" iconLeft={<Layers className="w-4 h-4" />} className={cn(mapView === "satellite" && "bg-primary/10 text-primary-light")} onClick={() => setMapView("satellite")}>
                Satellite
              </Button>
            </div>
          </div>
          <div className="flex items-center gap-4 flex-wrap">
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={showVehicles} onChange={(e) => setShowVehicles(e.target.checked)} className="w-4 h-4 accent-primary" />
              <span className="text-body-sm text-text-secondary flex items-center gap-1">
                <Truck className="w-3.5 h-3.5 text-primary-light" /> Vehicles ({vehicles.length})
              </span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={showHazards} onChange={(e) => setShowHazards(e.target.checked)} className="w-4 h-4 accent-danger" />
              <span className="text-body-sm text-text-secondary flex items-center gap-1">
                <AlertTriangle className="w-3.5 h-3.5 text-danger-light" /> Hazards ({hazards.length})
              </span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={showRisk} onChange={(e) => setShowRisk(e.target.checked)} className="w-4 h-4 accent-warning" />
              <span className="text-body-sm text-text-secondary flex items-center gap-1">
                <Brain className="w-3.5 h-3.5 text-warning-light" /> Risk Zones
              </span>
            </label>
            <label className="flex items-center gap-2 cursor-pointer">
              <input type="checkbox" checked={showHeatmap} onChange={(e) => setShowHeatmap(e.target.checked)} className="w-4 h-4 accent-info" />
              <span className="text-body-sm text-text-secondary flex items-center gap-1">
                <Wifi className="w-3.5 h-3.5 text-info-light" /> V2V Heatmap
              </span>
            </label>
          </div>
        </div>
      </Card>

      {/* Map View */}
      <div className={cn("relative rounded-2xl overflow-hidden border border-border", isFullscreen && "fixed inset-0 z-50 bg-background")}>
        <MapComponent
          vehicles={showVehicles ? vehicles : []}
          hazards={showHazards ? hazards : []}
          roadSegments={showRisk ? roadSegments : []}
          showHeatmap={showHeatmap}
          mapView={mapView}
          onItemClick={setSelectedItem}
          className={cn("w-full h-[500px]", isFullscreen && "h-[calc(100vh-150px)]")}
        />

        {/* Map Legend */}
        <div className="absolute bottom-4 right-4 z-10">
          <Card variant="elevated" padding="md" className="w-56">
            <h4 className="font-medium text-text-primary mb-3">Legend</h4>
            <div className="space-y-2 text-body-sm">
              {showVehicles && (
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-primary" />
                  <span className="text-text-secondary">Active Vehicles</span>
                </div>
              )}
              {showVehicles && (
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-danger animate-pulse" />
                  <span className="text-text-secondary">Emergency</span>
                </div>
              )}
              {showHazards && (
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-danger" />
                  <span className="text-text-secondary">Critical Hazard</span>
                </div>
              )}
              {showHazards && (
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-warning" />
                  <span className="text-text-secondary">High/Medium Hazard</span>
                </div>
              )}
              {showRisk && (
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-success opacity-30" />
                  <span className="text-text-secondary">Low Risk Zone</span>
                </div>
              )}
              {showRisk && (
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-warning opacity-30" />
                  <span className="text-text-secondary">Medium Risk Zone</span>
                </div>
              )}
              {showRisk && (
                <div className="flex items-center gap-2">
                  <div className="w-3 h-3 rounded-full bg-danger opacity-30" />
                  <span className="text-text-secondary">High Risk Zone</span>
                </div>
              )}
            </div>
          </Card>
        </div>

        {/* Selected Item Panel */}
        {selectedItem && (
          <div className="absolute top-4 left-4 z-10 w-72 max-h-[400px] overflow-y-auto">
            <Card variant="elevated" padding="md">
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-medium text-text-primary">{selectedItem.type}</h4>
                <Button variant="ghost" size="sm" onClick={() => setSelectedItem(null)}>
                  <EyeOff className="w-4 h-4" />
                </Button>
              </div>
              {selectedItem.type === "Vehicle" && (
                <div className="space-y-2 text-body-sm">
                  <div className="flex justify-between"><span className="text-text-secondary">ID</span><span className="font-mono text-text-primary">{selectedItem.data.id}</span></div>
                  <div className="flex justify-between"><span className="text-text-secondary">Type</span><span className="text-text-primary">{selectedItem.data.type}</span></div>
                  <div className="flex justify-between"><span className="text-text-secondary">Speed</span><span className="font-mono text-text-primary">{selectedItem.data.speed} km/h</span></div>
                  <div className="flex justify-between"><span className="text-text-secondary">Heading</span><span className="font-mono text-text-primary">{selectedItem.data.heading}°</span></div>
                  <div className="flex justify-between"><span className="text-text-secondary">Status</span><Badge variant={selectedItem.data.status === "Emergency" ? "danger" : "success"} size="sm">{selectedItem.data.status}</Badge></div>
                  <div className="flex justify-between"><span className="text-text-secondary">Risk</span><Badge variant={selectedItem.data.risk as any} size="sm" dot>{selectedItem.data.risk}</Badge></div>
                </div>
              )}
              {selectedItem.type === "Hazard" && (
                <div className="space-y-2 text-body-sm">
                  <div className="flex justify-between"><span className="text-text-secondary">ID</span><span className="font-mono text-text-primary">{selectedItem.data.id}</span></div>
                  <div className="flex justify-between"><span className="text-text-secondary">Type</span><span className="text-text-primary">{selectedItem.data.type}</span></div>
                  <div className="flex justify-between"><span className="text-text-secondary">Severity</span><Badge variant={selectedItem.data.severity as any} size="sm">{selectedItem.data.severity}</Badge></div>
                  <div className="flex justify-between"><span className="text-text-secondary">Description</span><span className="text-text-primary">{selectedItem.data.description}</span></div>
                </div>
              )}
              <Button variant="primary" className="w-full mt-3" size="sm" iconLeft={<Eye className="w-4 h-4" />}>
                View Details
              </Button>
            </Card>
          </div>
        )}
      </div>

      {/* Bottom Panels */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Vehicle List */}
        <Card variant="elevated" padding="none">
          <CardHeader className="p-4 border-b border-border">
            <div className="flex items-center justify-between">
              <CardTitle className="text-body-lg">Nearby Vehicles</CardTitle>
              <Badge variant="primary" size="sm">{vehicles.length} Active</Badge>
            </div>
          </CardHeader>
          <CardContent className="p-0 max-h-64 overflow-y-auto">
            {loading ? (
              <div className="p-8 text-center">
                <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" />
              </div>
            ) : vehicles.length === 0 ? (
              <div className="p-8 text-center text-text-muted">
                <Truck className="w-12 h-12 mx-auto mb-4 opacity-30" />
                <p className="text-body-lg">No vehicles found</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {vehicles.map((v) => (
                  <button
                    key={v.id}
                    onClick={() => setSelectedItem({ type: "Vehicle", data: v })}
                    className="w-full p-3 text-left hover:bg-background-elevated/50 transition-colors flex items-center gap-3"
                  >
                    <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", v.status === "Emergency" ? "bg-danger/10" : "bg-primary/10")}>
                      {v.type === "Motorcycle" ? <Bike className={cn("w-5 h-5", v.status === "Emergency" ? "text-danger-light" : "text-primary-light")} /> : <Car className={cn("w-5 h-5", v.status === "Emergency" ? "text-danger-light" : "text-primary-light")} />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-medium text-text-primary">{v.id}</span>
                        <Badge variant={v.risk as any} size="xs" dot>{v.risk}</Badge>
                      </div>
                      <div className="text-caption text-text-secondary flex items-center gap-2">
                        <span>{v.speed} km/h</span>
                        <span>•</span>
                        <span>{v.heading}°</span>
                      </div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Hazard List */}
        <Card variant="elevated" padding="none">
          <CardHeader className="p-4 border-b border-border">
            <div className="flex items-center justify-between">
              <CardTitle className="text-body-lg">Active Hazards</CardTitle>
              <Badge variant="danger" size="sm">{hazards.filter(h => h.severity === "critical" || h.severity === "high").length} Critical</Badge>
            </div>
          </CardHeader>
          <CardContent className="p-0 max-h-64 overflow-y-auto">
            {hazards.length === 0 ? (
              <div className="p-8 text-center text-text-muted">
                <AlertTriangle className="w-12 h-12 mx-auto mb-4 opacity-30" />
                <p className="text-body-lg">No active hazards</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {hazards.map((h) => (
                  <button
                    key={h.id}
                    onClick={() => setSelectedItem({ type: "Hazard", data: h })}
                    className="w-full p-3 text-left hover:bg-background-elevated/50 transition-colors flex items-center gap-3"
                  >
                    <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", `bg-${h.severity === "critical" || h.severity === "high" ? "danger" : "warning"}/10`)}>
                      <AlertTriangle className={cn("w-5 h-5", `text-${h.severity === "critical" || h.severity === "high" ? "danger" : "warning"}-light`)} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-medium text-text-primary">{h.id}</span>
                        <Badge variant={h.severity as any} size="xs">{h.severity}</Badge>
                      </div>
                      <div className="text-caption text-text-secondary truncate">{h.description}</div>
                    </div>
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Risk Segments */}
        <Card variant="elevated" padding="none">
          <CardHeader className="p-4 border-b border-border">
            <CardTitle className="text-body-lg">Road Risk Segments</CardTitle>
          </CardHeader>
          <CardContent className="p-0 max-h-64 overflow-y-auto">
            {roadSegments.length === 0 ? (
              <div className="p-8 text-center text-text-muted">
                <Video className="w-12 h-12 mx-auto mb-4 opacity-30" />
                <p className="text-body-lg">No road segments</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {roadSegments.map((s) => (
                  <div key={s.id} className="p-3 hover:bg-background-elevated/50 transition-colors">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-medium text-text-primary">{s.name}</div>
                        <div className="text-caption text-text-secondary font-mono">{s.id}</div>
                      </div>
                      <Badge variant={s.risk === "low" ? "success" : s.risk === "medium" ? "warning" : "danger"} size="sm" dot>
                        {s.risk.charAt(0).toUpperCase() + s.risk.slice(1)} Risk
                      </Badge>
                    </div>
                    <div className="mt-2 h-2 bg-background-elevated rounded-full overflow-hidden">
                      <div className="h-full rounded-full" style={{
                        width: s.risk === "low" ? "20%" : s.risk === "medium" ? "60%" : "85%",
                        backgroundColor: s.risk === "low" ? "var(--color-success)" : s.risk === "medium" ? "var(--color-warning)" : "var(--color-danger)"
                      }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
        </Card>
      </div>
    </div>
  );
}