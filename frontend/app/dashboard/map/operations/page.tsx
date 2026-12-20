"use client";

import { DemoBoundary } from "@/components/dashboard/DemoWorkspace";
import { DemoLiveMap } from "@/components/dashboard/DemoSafetyViews";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Select } from "@/components/ui/Select";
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
  SlidersHorizontal,
  Eye,
  EyeOff,
  Loader2,
  Car,
  Bike,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { Suspense, useState, useEffect, useCallback } from "react";
import dynamic from "next/dynamic";
import { useRouter, useSearchParams } from "next/navigation";
import { apiClient } from "@/services/api";
import { useSimulation } from "@/hooks/useSimulation";
import { SimulationControls } from "@/components/dashboard/SimulationControls";
import { HazardActions } from "@/components/dashboard/HazardActions";
import { useWorkspaceToken } from "@/components/dashboard/WorkspaceAccount";
import { savedMapPoint, validMapPoint } from "@/lib/mapLinks";
import { RiskLevel, type HazardRecord, type RoadSegment, type SimulationMapVehicle } from "@/types";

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
  advisory: SimulationMapVehicle["advisory"];
  timestamp: string;
}

interface MapHazard {
  id: string;
  label: string;
  type: string;
  severity: string;
  lat: number;
  lng: number;
  description: string;
  record: HazardRecord;
}

function mapHazard(record: HazardRecord): MapHazard[] {
  const point = savedMapPoint(record.location);
  if (!point) return [];
  return [{
    id: record.id, label: record.hazard_id, type: record.type.replace(/_/g, " "),
    severity: record.severity, ...point, description: record.description, record,
  }];
}

interface MapRoadSegment {
  id: string;
  name: string;
  risk: RiskLevel;
  coordinates: [number, number][];
}

function mapSimulationVehicle(vehicle: SimulationMapVehicle): MapVehicle {
  const [lng, lat] = vehicle.location.coordinates;
  return {
    id: vehicle.label,
    type: "Car",
    lng,
    lat,
    speed: Math.round(vehicle.speed_kph),
    heading: Math.round(vehicle.heading),
    status: "Simulated",
    risk: vehicle.advisory.risk_level,
    advisory: vehicle.advisory,
    timestamp: vehicle.timestamp,
  };
}

export default function LiveMap() {
  return <DemoBoundary demo={<DemoLiveMap />}>
    <Suspense fallback={<p role="status" className="text-sm text-text-secondary">Loading live map…</p>}><LiveMapContent /></Suspense>
  </DemoBoundary>;
}

function LiveMapContent() {
  const router = useRouter();
  const params = useSearchParams();
  const hazardId = params.get("hazard");
  const latitude = params.get("lat");
  const longitude = params.get("lng");
  const advisoryPoint = !hazardId && latitude?.trim() && longitude?.trim() ? validMapPoint(Number(latitude), Number(longitude)) : null;
  const token = useWorkspaceToken();
  const simulation = useSimulation();
  const vehicles = simulation.vehicles.map(mapSimulationVehicle);
  const [hazards, setHazards] = useState<MapHazard[]>([]);
  const [hazardError, setHazardError] = useState("");
  const [hazardRevision, setHazardRevision] = useState(0);
  const [roadSegments, setRoadSegments] = useState<MapRoadSegment[]>([]);
  const [loading, setLoading] = useState(true);
  const [showVehicles, setShowVehicles] = useState(true);
  const [showHazards, setShowHazards] = useState(true);
  const [showRisk, setShowRisk] = useState(false);
  const [showHeatmap, setShowHeatmap] = useState(false);
  const [selectedItem, setSelectedItem] = useState<{ type: string; data: any } | null>(null);
  const [mapView, setMapView] = useState<"standard" | "satellite">("standard");
  const [isFullscreen, setIsFullscreen] = useState(false);
  const [linked, setLinked] = useState<{ id: string; hazard?: MapHazard; error?: string } | null>(null);

  useEffect(() => {
    if (!simulation.signedIn) {
      setSelectedItem(null);
    }
  }, [simulation.signedIn]);

  useEffect(() => {
    if (!hazardId || !token) return;
    const controller = new AbortController();
    void apiClient.getHazard(hazardId, controller.signal).then((record) => {
      if (controller.signal.aborted) return;
      const [hazard] = mapHazard(record);
      setLinked(hazard ? { id: hazardId, hazard } : { id: hazardId, error: "The linked hazard has no saved map location." });
    }).catch(() => {
      if (!controller.signal.aborted) setLinked({ id: hazardId, error: "Could not load the linked hazard." });
    });
    return () => controller.abort();
  }, [hazardId, token, hazardRevision]);

  useEffect(() => {
    setLinked(null);
    if (hazardId || latitude || longitude) setSelectedItem(null);
  }, [hazardId, latitude, longitude, token]);

  function clearMapLink() {
    if (!hazardId && !latitude && !longitude) return;
    const next = new URLSearchParams(params.toString());
    next.delete("hazard");
    next.delete("lat");
    next.delete("lng");
    router.replace("/dashboard/map/operations" + (next.size ? "?" + next.toString() : ""), { scroll: false });
  }

  function selectItem(item: NonNullable<typeof selectedItem>) {
    if (item.type !== "Hazard" || item.data.id !== hazardId) clearMapLink();
    setSelectedItem(item);
  }

  const fetchData = useCallback(async () => {
    setLoading(true);
    try {
      const segmentsResponse = await apiClient.getRoadSegments({ page: 1, pageSize: 50 });

      // Transform road segments
      const mappedSegments: MapRoadSegment[] = segmentsResponse.data.map((s: RoadSegment) => {
        const coords = s.geometry?.coordinates || [];
        return {
          id: s.id,
          name: s.name,
          risk: RiskLevel.SAFE,
          coordinates: coords.map(([lng, lat]) => [lat, lng]),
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

  useEffect(() => {
    if (!simulation.signedIn) {
      setHazards([]);
      setHazardError("");
      return;
    }
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    async function pollHazards() {
      try {
        const response = await apiClient.getHazards({ page: 1, pageSize: 100, openOnly: true });
        if (cancelled) return;
        setHazards(response.data.flatMap(mapHazard));
        setHazardError("");
      } catch {
        if (cancelled) return;
        setHazardError("Hazards could not refresh.");
      }
      timer = setTimeout(pollHazards, 3000);
    }
    void pollHazards();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [simulation.signedIn, hazardRevision]);

  const currentSelection = selectedItem?.type === "Vehicle"
    ? vehicles.find((vehicle) => vehicle.id === selectedItem.data.id)
    : null;
  const linkedHazard = token && linked?.id === hazardId ? linked.hazard : undefined;
  const selectedHazard = selectedItem?.type === "Hazard"
    ? hazards.find((hazard) => hazard.id === selectedItem.data.id) ?? (linkedHazard?.id === selectedItem.data.id ? linkedHazard : undefined)
    : selectedItem ? undefined : linkedHazard;
  const visibleHazards = showHazards ? hazards : [];
  const mapHazards = linkedHazard && selectedHazard?.id === linkedHazard.id
    ? [...visibleHazards.filter(({ id }) => id !== linkedHazard.id), linkedHazard]
    : visibleHazards;
  const segmentsWithAdvisories = roadSegments.flatMap((segment) => {
    const risks = Object.values(RiskLevel);
    const levels = vehicles
      .filter((vehicle) => vehicle.advisory.road_segment_id === segment.id)
      .map((vehicle) => risks.indexOf(vehicle.risk));
    return levels.length ? [{ ...segment, risk: risks[Math.max(...levels)] }] : [];
  });

  return (
    <div className="space-y-6 h-[calc(100vh-200px)] min-h-[600px]">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-display-md font-bold text-text-primary">Map tools</h1>
          <p className="text-body-lg text-text-secondary mt-1">
            Real-time vehicle positions, hazards & road risk visualization
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" onClick={() => {
            void fetchData();
            setHazardRevision((revision) => revision + 1);
          }} iconLeft={<RefreshCw className="w-4 h-4" />} disabled={loading}>
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Refresh"}
          </Button>
          <Button variant="outline" iconLeft={<Maximize className="w-4 h-4" />} onClick={() => setIsFullscreen(!isFullscreen)}>
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </Button>
        </div>
      </div>

      <SimulationControls simulation={simulation} />
      {hazardError && <p role="alert" className="text-danger-light">{hazardError}</p>}
      {hazardId && !token && <p className="text-sm text-text-secondary">Sign in to open the linked hazard.</p>}
      {hazardId && token && (linked?.id !== hazardId ? <p role="status" className="text-sm text-text-secondary">Loading linked hazard…</p>
        : linked.error && <p role="alert" className="text-sm text-danger-light">{linked.error}</p>)}
      {advisoryPoint && <p role="status" className="text-sm text-text-secondary">Showing the saved speed advisory location.</p>}

      {/* Map Controls */}
      <Card variant="elevated" padding="md">
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
          <div className="flex items-center gap-4 flex-wrap">
            <div className="w-full min-w-0 sm:w-52">
              <Select aria-label="Select vehicle" value={currentSelection?.id ?? ""} disabled={vehicles.length === 0}
                onChange={(event) => {
                  const vehicle = vehicles.find(({ id }) => id === event.currentTarget.value);
                  if (vehicle) selectItem({ type: "Vehicle", data: vehicle });
                  else setSelectedItem(null);
                }}>
                <option value="">{vehicles.length === 0 ? "No saved vehicles" : "Select vehicle"}</option>
                {vehicles.map(({ id }) => <option key={id} value={id}>{id}</option>)}
              </Select>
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
          hazards={mapHazards}
          roadSegments={showRisk ? segmentsWithAdvisories : []}
          showHeatmap={showHeatmap}
          mapView={mapView}
          onItemClick={selectItem}
          focusedHazard={selectedHazard}
          advisoryPoint={advisoryPoint}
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
        {(currentSelection || selectedHazard) && (
          <div className="absolute top-4 left-4 z-10 w-72 max-w-[calc(100%-2rem)] max-h-[400px] overflow-y-auto">
            <Card variant="elevated" padding="md">
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-medium text-text-primary">{selectedHazard ? "Hazard" : "Vehicle"}</h4>
                <Button variant="ghost" size="sm" aria-label="Close map details" onClick={() => { setSelectedItem(null); clearMapLink(); }}>
                  <EyeOff className="w-4 h-4" />
                </Button>
              </div>
              {currentSelection && (
                <div className="space-y-2 text-body-sm">
                  <div className="flex justify-between"><span className="text-text-secondary">ID</span><span className="font-mono text-text-primary">{currentSelection.id}</span></div>
                  <div className="flex justify-between"><span className="text-text-secondary">Type</span><span className="text-text-primary">{currentSelection.type}</span></div>
                  <div className="flex justify-between"><span className="text-text-secondary">Speed</span><span className="font-mono text-text-primary">{currentSelection.speed} km/h</span></div>
                  <div className="flex justify-between"><span className="text-text-secondary">Saved advisory</span><span className="font-mono text-text-primary">{currentSelection.advisory.recommended_speed_kph} km/h</span></div>
                  <p className="text-text-secondary">Recorded {new Date(currentSelection.timestamp).toLocaleTimeString()}</p>
                  <ul className="list-disc pl-4">
                    {currentSelection.advisory.factors.map((factor) => <li key={factor.type}>{factor.description}</li>)}
                  </ul>
                  <div className="flex justify-between"><span className="text-text-secondary">Heading</span><span className="font-mono text-text-primary">{currentSelection.heading}°</span></div>
                  <div className="flex justify-between"><span className="text-text-secondary">Status</span><Badge variant={currentSelection.status === "Emergency" ? "danger" : "success"} size="sm">{currentSelection.status}</Badge></div>
                  <div className="flex justify-between"><span className="text-text-secondary">Risk</span><Badge variant={currentSelection.risk === RiskLevel.DANGER ? "danger" : currentSelection.risk === RiskLevel.SAFE ? "success" : "warning"} size="sm" dot>{currentSelection.risk}</Badge></div>
                </div>
              )}
              {selectedHazard && (
                <div className="space-y-2 text-body-sm">
                  <p className="font-mono text-text-primary">{selectedHazard.label}</p>
                  <div className="flex flex-wrap gap-2">
                    <Badge variant="warning" size="sm">{selectedHazard.severity}</Badge>
                    <Badge size="sm">{selectedHazard.record.status}</Badge>
                    {selectedHazard.record.metadata?.source === "simulated" && <Badge variant="info" size="sm">Sample video</Badge>}
                  </div>
                  <p>{selectedHazard.description}</p>
                  <HazardActions key={selectedHazard.id} hazard={selectedHazard.record} onChange={(updated) => {
                    if (hazardId === updated.id) setLinked({ id: updated.id, hazard: mapHazard(updated).at(0) });
                    setHazards((items) => items.flatMap((item) =>
                      item.id !== updated.id ? [item] : updated.status === "resolved" ? [] : mapHazard(updated)));
                    setHazardRevision((revision) => revision + 1);
                  }} />
                </div>
              )}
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
                    onClick={() => selectItem({ type: "Vehicle", data: v })}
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
                        <span>{v.speed} km/h · Advisory {v.advisory.recommended_speed_kph} km/h</span>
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
              <CardTitle className="text-body-lg">Open Hazards</CardTitle>
              <Badge variant="danger" size="sm">{hazards.filter(h => h.severity === "critical" || h.severity === "high").length} Critical</Badge>
            </div>
          </CardHeader>
          <CardContent className="p-0 max-h-64 overflow-y-auto">
            {hazards.length === 0 ? (
              <div className="p-8 text-center text-text-muted">
                <AlertTriangle className="w-12 h-12 mx-auto mb-4 opacity-30" />
                <p className="text-body-lg">{simulation.signedIn ? "No open hazards" : "Sign in to view hazards"}</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {hazards.map((h) => (
                  <button
                    key={h.id}
                    onClick={() => selectItem({ type: "Hazard", data: h })}
                    className="w-full p-3 text-left hover:bg-background-elevated/50 transition-colors flex items-center gap-3"
                  >
                    <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", `bg-${h.severity === "critical" || h.severity === "high" ? "danger" : "warning"}/10`)}>
                      <AlertTriangle className={cn("w-5 h-5", `text-${h.severity === "critical" || h.severity === "high" ? "danger" : "warning"}-light`)} />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="font-mono font-medium text-text-primary">{h.label}</span>
                        <Badge variant="warning" size="xs">{h.record.status}</Badge>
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
            {segmentsWithAdvisories.length === 0 ? (
              <div className="p-8 text-center text-text-muted">
                <Video className="w-12 h-12 mx-auto mb-4 opacity-30" />
                <p className="text-body-lg">No road segments</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {segmentsWithAdvisories.map((s) => (
                  <div key={s.id} className="p-3 hover:bg-background-elevated/50 transition-colors">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-medium text-text-primary">{s.name}</div>
                        <div className="text-caption text-text-secondary font-mono">{s.id}</div>
                      </div>
                      <Badge variant={s.risk === RiskLevel.SAFE ? "success" : s.risk === RiskLevel.DANGER ? "danger" : "warning"} size="sm" dot>
                        {s.risk.charAt(0).toUpperCase() + s.risk.slice(1)} Risk
                      </Badge>
                    </div>
                    <div className="mt-2 h-2 bg-background-elevated rounded-full overflow-hidden">
                      <div className="h-full rounded-full" style={{
                        width: s.risk === RiskLevel.SAFE ? "20%" : s.risk === RiskLevel.DANGER ? "85%" : "60%",
                        backgroundColor: s.risk === RiskLevel.SAFE ? "var(--color-success)" : s.risk === RiskLevel.DANGER ? "var(--color-danger)" : "var(--color-warning)"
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
