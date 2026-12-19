"use client";

import { DemoBoundary } from "@/components/dashboard/DemoWorkspace";
import { DemoOperations } from "@/components/dashboard/DemoOperationsViews";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge, type BadgeProps } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { cn } from "@/lib/utils";
import {
  MapPin,
  AlertTriangle,
  TrendingUp,
  RefreshCw,
  Filter,
  Download,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Loader2,
  Activity,
  Target,
  Layers,
  Maximize,
  Minimize,
  Search,
  Eye,
  AlertCircle,
  Zap,
  Database,
} from "lucide-react";
import { apiClient } from "@/services/api";
import type { GridCellHotspot, HotspotStatistics, PaginatedResponse } from "@/types";
import dynamic from "next/dynamic";

const MapComponent = dynamic(() => import("@/components/dashboard/HotspotMapView"), { ssr: false });

const severityColors: Record<string, BadgeProps["variant"]> = {
  critical: "danger",
  high: "danger",
  medium: "warning",
  low: "info",
};

const severityLabelColors: Record<string, string> = {
  critical: "bg-danger/10 text-danger-light",
  high: "bg-danger/10 text-danger-light",
  medium: "bg-warning/10 text-warning-light",
  low: "bg-info/10 text-info-light",
};

export default function HotspotDashboard() {
  return <DemoBoundary demo={<DemoOperations view="hotspots" />}><HotspotDashboardContent /></DemoBoundary>;
}

function HotspotDashboardContent() {
  const [gridHotspots, setGridHotspots] = useState<GridCellHotspot[]>([]);
  const [segmentHotspots, setSegmentHotspots] = useState<any[]>([]);
  const [statistics, setStatistics] = useState<HotspotStatistics | null>(null);
  const [loading, setLoading] = useState(true);
  const [filters, setFilters] = useState({
    minLat: "",
    maxLat: "",
    minLng: "",
    maxLng: "",
    startTime: "",
    endTime: "",
    gridSize: 500,
    minHazards: 3,
    timeWindowHours: 24,
    view: "grid" as "grid" | "segment",
  });
  const [selectedHotspot, setSelectedHotspot] = useState<GridCellHotspot | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [mapView, setMapView] = useState<"standard" | "satellite">("standard");
  const [isFullscreen, setIsFullscreen] = useState(false);

  const fetchHotspots = useCallback(async () => {
    setLoading(true);
    try {
      const [gridResponse, segmentResponse, statsResponse] = await Promise.all([
        apiClient.getGridHotspots({
          min_lat: filters.minLat ? parseFloat(filters.minLat) : undefined,
          max_lat: filters.maxLat ? parseFloat(filters.maxLat) : undefined,
          min_lng: filters.minLng ? parseFloat(filters.minLng) : undefined,
          max_lng: filters.maxLng ? parseFloat(filters.maxLng) : undefined,
          start_time: filters.startTime || undefined,
          end_time: filters.endTime || undefined,
          grid_size: filters.gridSize,
          min_hazards: filters.minHazards,
          time_window_hours: filters.timeWindowHours,
        }),
        apiClient.getSegmentHotspots({
          start_time: filters.startTime || undefined,
          end_time: filters.endTime || undefined,
          min_hazards: filters.minHazards,
          time_window_hours: filters.timeWindowHours,
        }),
        apiClient.getHotspotStatistics({
          start_time: filters.startTime || undefined,
          end_time: filters.endTime || undefined,
        }),
      ]);
      setGridHotspots(gridResponse);
      setSegmentHotspots(segmentResponse);
      setStatistics(statsResponse);
    } catch (error) {
      console.error("Failed to fetch hotspots:", error);
    } finally {
      setLoading(false);
    }
  }, [filters]);

  useEffect(() => {
    fetchHotspots();
  }, [fetchHotspots]);

  const handleFilterChange = (key: string, value: string | number) => {
    setFilters(prev => ({ ...prev, [key]: value }));
  };

  const handleViewHotspot = (hotspot: GridCellHotspot) => {
    setSelectedHotspot(hotspot);
    setShowDetailModal(true);
  };

  const getSeverityColor = (severity: string) => severityColors[severity] || "neutral";

  const hotspotMarkers = gridHotspots.map(h => ({
    id: h.cell_id,
    lat: h.center.coordinates[1],
    lng: h.center.coordinates[0],
    severity: h.severity,
    hazard_count: h.hazard_count,
    risk_score: h.risk_score,
    type: "hotspot" as const,
  }));

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-display-md font-bold text-text-primary">Risk Hotspots & Heatmap</h1>
          <p className="text-body-lg text-text-secondary mt-1">
            Grid-based hazard clustering and blackspot identification for proactive road safety
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <Button variant="outline" onClick={fetchHotspots} iconLeft={<RefreshCw className="w-4 h-4" />} disabled={loading}>
            {loading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Refresh"}
          </Button>
          <Button variant="outline" iconLeft={<Download className="w-4 h-4" />}>Export</Button>
          <Button variant="outline" iconLeft={<Maximize className="w-4 h-4" />} onClick={() => setIsFullscreen(!isFullscreen)}>
            {isFullscreen ? <Minimize className="w-4 h-4" /> : <Maximize className="w-4 h-4" />}
          </Button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-6 gap-4">
        <Card variant="elevated" padding="lg" className="relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-danger to-transparent opacity-20" />
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-danger/10 flex items-center justify-center">
                <AlertTriangle className="w-5 h-5 text-danger-light" />
              </div>
            </div>
            <CardTitle className="text-body-md text-text-secondary">Total Hotspots</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-display-lg font-bold text-text-primary">{statistics?.total_hotspots || gridHotspots.length}</div>
          </CardContent>
        </Card>
        <Card variant="elevated" padding="lg" className="relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-danger to-transparent opacity-20" />
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-danger/10 flex items-center justify-center">
                <AlertCircle className="w-5 h-5 text-danger-light" />
              </div>
            </div>
            <CardTitle className="text-body-md text-text-secondary">Critical</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-display-lg font-bold text-danger-light">{statistics?.by_severity?.critical || 0}</div>
          </CardContent>
        </Card>
        <Card variant="elevated" padding="lg" className="relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-warning to-transparent opacity-20" />
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-warning/10 flex items-center justify-center">
                <Zap className="w-5 h-5 text-warning-light" />
              </div>
            </div>
            <CardTitle className="text-body-md text-text-secondary">High</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-display-lg font-bold text-warning-light">{statistics?.by_severity?.high || 0}</div>
          </CardContent>
        </Card>
        <Card variant="elevated" padding="lg" className="relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-warning to-transparent opacity-20" />
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-warning/10 flex items-center justify-center">
                <Activity className="w-5 h-5 text-warning-light" />
              </div>
            </div>
            <CardTitle className="text-body-md text-text-secondary">Medium</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-display-lg font-bold text-warning-light">{statistics?.by_severity?.medium || 0}</div>
          </CardContent>
        </Card>
        <Card variant="elevated" padding="lg" className="relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-info to-transparent opacity-20" />
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-info/10 flex items-center justify-center">
                <Target className="w-5 h-5 text-info-light" />
              </div>
            </div>
            <CardTitle className="text-body-md text-text-secondary">Avg Risk Score</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-display-lg font-bold text-text-primary">{statistics?.avg_risk_score?.toFixed(1) || 0}</div>
          </CardContent>
        </Card>
        <Card variant="elevated" padding="lg" className="relative overflow-hidden">
          <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-primary to-transparent opacity-20" />
          <CardHeader>
            <div className="flex items-center justify-between">
              <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
                <Database className="w-5 h-5 text-primary-light" />
              </div>
            </div>
            <CardTitle className="text-body-md text-text-secondary">Total Hazards</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-display-lg font-bold text-text-primary">{statistics?.total_hazards_in_hotspots || 0}</div>
          </CardContent>
        </Card>
      </div>

      {/* Map View */}
      <div className={cn("relative rounded-2xl overflow-hidden border border-border", isFullscreen && "fixed inset-0 z-50 bg-background")}>
        <MapComponent
          hotspots={hotspotMarkers}
          segmentHotspots={segmentHotspots}
          statistics={statistics}
          mapView={mapView}
          onHotspotClick={(marker) => {
            const hotspot = gridHotspots.find((entry) => entry.cell_id === marker.id);
            if (hotspot) handleViewHotspot(hotspot);
          }}
          selectedHotspot={hotspotMarkers.find((marker) => marker.id === selectedHotspot?.cell_id) ?? null}
          className={cn("w-full h-[500px]", isFullscreen && "h-[calc(100vh-150px)]")}
        />

        {/* Map Controls */}
        <div className="absolute top-4 left-4 z-10 flex flex-col gap-2">
        <Card variant="elevated" padding="sm">
            <div className="flex items-center gap-1">
              <Button variant={mapView === "standard" ? "primary" : "ghost"} size="sm" onClick={() => setMapView("standard")}>
                Standard
              </Button>
              <Button variant={mapView === "satellite" ? "primary" : "ghost"} size="sm" onClick={() => setMapView("satellite")}>
                Satellite
              </Button>
            </div>
          </Card>
        <Card variant="elevated" padding="sm">
            <div className="flex items-center gap-1">
              <Button variant={filters.view === "grid" ? "primary" : "ghost"} size="sm" onClick={() => handleFilterChange("view", "grid")}>
                Grid View
              </Button>
              <Button variant={filters.view === "segment" ? "primary" : "ghost"} size="sm" onClick={() => handleFilterChange("view", "segment")}>
                Segments
              </Button>
            </div>
          </Card>
        </div>

        {/* Legend */}
        <div className="absolute bottom-4 right-4 z-10">
          <Card variant="elevated" padding="md" className="w-56">
            <h4 className="font-medium text-text-primary mb-3 flex items-center gap-2">
              <Layers className="w-4 h-4" />
              Legend
            </h4>
            <div className="space-y-2 text-body-sm">
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-danger" />
                <span className="text-text-secondary">Critical (≥80)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-warning" />
                <span className="text-text-secondary">High (60-79)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-warning/70" />
                <span className="text-text-secondary">Medium (35-59)</span>
              </div>
              <div className="flex items-center gap-2">
                <div className="w-3 h-3 rounded-full bg-info" />
                <span className="text-text-secondary">Low (0-34)</span>
              </div>
              <hr className="border-border" />
              <div className="flex items-center gap-2">
                <div className="w-6 h-6 rounded-lg border-2 border-dashed border-primary/50" />
                <span className="text-text-secondary">Road Segments</span>
              </div>
            </div>
          </Card>
        </div>

        {/* Selected Hotspot Panel */}
        {selectedHotspot && !isFullscreen && (
          <div className="absolute top-4 right-4 z-10 w-80 max-h-[400px] overflow-y-auto">
            <Card variant="elevated" padding="md">
              <div className="flex items-center justify-between mb-3">
                <h4 className="font-medium text-text-primary">Hotspot Details</h4>
                <Button variant="ghost" size="sm" onClick={() => setSelectedHotspot(null)}>
                  <Eye className="w-4 h-4" />
                </Button>
              </div>
              <div className="space-y-3 text-body-sm">
                <div className="flex justify-between">
                  <span className="text-text-secondary">Cell ID</span>
                  <span className="font-mono text-text-primary">{selectedHotspot.cell_id}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-secondary">Hazard Count</span>
                  <Badge variant={getSeverityColor(selectedHotspot.severity)} size="sm">{selectedHotspot.hazard_count}</Badge>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-secondary">Risk Score</span>
                  <span className="font-bold text-text-primary">{selectedHotspot.risk_score.toFixed(1)}</span>
                </div>
                <div className="flex justify-between">
                  <span className="text-text-secondary">Severity</span>
                  <Badge variant={getSeverityColor(selectedHotspot.severity)} size="sm">{selectedHotspot.severity}</Badge>
                </div>
                <div className="pt-2 border-t border-border">
                  <p className="text-caption text-text-muted uppercase tracking-wider mb-2">Top Hazard Types</p>
                  <div className="space-y-1">
                    {Object.entries(selectedHotspot.hazard_types).slice(0, 5).map(([type, count]) => (
                      <div key={type} className="flex justify-between text-body-xs">
                        <span className="text-text-secondary capitalize">{type.replace(/_/g, " ")}</span>
                        <span className="font-medium text-text-primary">{count}</span>
                      </div>
                    ))}
                  </div>
                </div>
                <Button variant="primary" className="w-full mt-3" size="sm" iconLeft={<Target className="w-4 h-4" />}>
                  View on Map
                </Button>
              </div>
            </Card>
          </div>
        )}
      </div>

      {/* Filters */}
      <Card variant="elevated" padding="md">
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-text-muted" />
              <span className="text-body-sm font-medium text-text-secondary">Filters:</span>
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-2 sm:border-l sm:border-border sm:pl-4">
              <Input
                type="number"
                step="any"
                placeholder="Min Lat"
                value={filters.minLat}
                onChange={(e) => handleFilterChange("minLat", e.target.value)}
                className="w-28"
              />
              <Input
                type="number"
                step="any"
                placeholder="Max Lat"
                value={filters.maxLat}
                onChange={(e) => handleFilterChange("maxLat", e.target.value)}
                className="w-28"
              />
              <Input
                type="number"
                step="any"
                placeholder="Min Lng"
                value={filters.minLng}
                onChange={(e) => handleFilterChange("minLng", e.target.value)}
                className="w-28"
              />
              <Input
                type="number"
                step="any"
                placeholder="Max Lng"
                value={filters.maxLng}
                onChange={(e) => handleFilterChange("maxLng", e.target.value)}
                className="w-28"
              />
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-2 sm:border-l sm:border-border sm:pl-4">
              <Input
                type="number"
                placeholder="Grid Size (m)"
                value={filters.gridSize}
                onChange={(e) => handleFilterChange("gridSize", parseInt(e.target.value))}
                className="w-28"
              />
              <Input
                type="number"
                placeholder="Min Hazards"
                value={filters.minHazards}
                onChange={(e) => handleFilterChange("minHazards", parseInt(e.target.value))}
                className="w-24"
              />
              <Input
                type="number"
                placeholder="Time Window (h)"
                value={filters.timeWindowHours}
                onChange={(e) => handleFilterChange("timeWindowHours", parseInt(e.target.value))}
                className="w-28"
              />
            </div>
          </div>
        </div>
      </Card>

      {/* Detail Modal for Fullscreen */}
      {isFullscreen && selectedHotspot && (
        <div className="fixed top-20 right-4 z-50 w-80 max-w-[calc(100%-2rem)] max-h-[60vh] overflow-y-auto">
          <Card variant="elevated" padding="md">
            <div className="flex items-center justify-between mb-3">
              <h4 className="font-medium text-text-primary">Hotspot Details</h4>
              <Button variant="ghost" size="sm" onClick={() => setSelectedHotspot(null)}>
                <Eye className="w-4 h-4" />
              </Button>
            </div>
            <div className="space-y-3 text-body-sm">
              <div className="flex justify-between">
                <span className="text-text-secondary">Cell ID</span>
                <span className="font-mono text-text-primary">{selectedHotspot.cell_id}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-secondary">Hazard Count</span>
                <Badge variant={getSeverityColor(selectedHotspot.severity)} size="sm">{selectedHotspot.hazard_count}</Badge>
              </div>
              <div className="flex justify-between">
                <span className="text-text-secondary">Risk Score</span>
                <span className="font-bold text-text-primary">{selectedHotspot.risk_score.toFixed(1)}</span>
              </div>
              <div className="flex justify-between">
                <span className="text-text-secondary">Severity</span>
                <Badge variant={getSeverityColor(selectedHotspot.severity)} size="sm">{selectedHotspot.severity}</Badge>
              </div>
              <div className="pt-2 border-t border-border">
                <p className="text-caption text-text-muted uppercase tracking-wider mb-2">Top Hazard Types</p>
                <div className="space-y-1">
                  {Object.entries(selectedHotspot.hazard_types).slice(0, 5).map(([type, count]) => (
                    <div key={type} className="flex justify-between text-body-xs">
                      <span className="text-text-secondary capitalize">{type.replace(/_/g, " ")}</span>
                      <span className="font-medium text-text-primary">{count}</span>
                    </div>
                  ))}
                </div>
              </div>
              <div className="pt-2 border-t border-border">
                <p className="text-caption text-text-muted uppercase tracking-wider mb-2">Top Hazards</p>
                <div className="space-y-1 max-h-40 overflow-y-auto">
                  {selectedHotspot.top_hazards.slice(0, 5).map((h, idx) => (
                    <div key={idx} className="flex justify-between text-body-xs p-1 bg-background-elevated rounded">
                      <span className="text-text-secondary">{h.type}</span>
                      <Badge variant={severityColors[h.severity] as any} size="xs">{h.severity}</Badge>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </Card>
        </div>
      )}

      {/* Hotspots List */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Grid Hotspots */}
        <Card variant="elevated" padding="none">
          <CardHeader className="p-4 border-b border-border">
            <div className="flex items-center justify-between">
              <CardTitle className="text-body-lg">Grid Hotspots</CardTitle>
              <Badge variant="primary" size="sm">{gridHotspots.length} Cells</Badge>
            </div>
          </CardHeader>
          <CardContent className="p-0 max-h-96 overflow-y-auto">
            {loading ? (
              <div className="p-8 text-center">
                <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" />
              </div>
            ) : gridHotspots.length === 0 ? (
              <div className="p-8 text-center text-text-muted">
                <Target className="w-12 h-12 mx-auto mb-4 opacity-30" />
                <p className="text-body-lg">No grid hotspots found</p>
                <p className="text-body-sm mt-1">Try adjusting your filters</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {gridHotspots.slice(0, 20).map((hotspot) => (
                  <button
                    key={hotspot.cell_id}
                    onClick={() => handleViewHotspot(hotspot)}
                    className={cn("w-full p-4 text-left hover:bg-background-elevated/50 transition-colors flex items-center gap-4", selectedHotspot?.cell_id === hotspot.cell_id && "bg-primary/5 border-l-4 border-primary")}
                  >
                    <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0", severityLabelColors[hotspot.severity])}>
                      <AlertTriangle className="w-6 h-6" />
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2 flex-wrap">
                        <span className="font-mono font-medium text-text-primary">{hotspot.cell_id}</span>
                        <Badge variant={getSeverityColor(hotspot.severity)} size="sm">{hotspot.severity}</Badge>
                      </div>
                      <p className="text-body-sm text-text-secondary mt-1">{hotspot.hazard_count} hazards • Risk: {hotspot.risk_score.toFixed(1)}</p>
                      <div className="flex items-center gap-3 mt-1 text-caption text-text-muted flex-wrap">
                        {Object.entries(hotspot.hazard_types).slice(0, 3).map(([type, count]) => (
                          <span key={type} className="flex items-center gap-1">
                            <MapPin className="w-3 h-3" />
                            {type.replace(/_/g, " ")}: {count}
                          </span>
                        ))}
                      </div>
                    </div>
                    <Target className={cn("w-5 h-5 flex-shrink-0", selectedHotspot?.cell_id === hotspot.cell_id ? "text-primary-light" : "text-text-muted")} />
                  </button>
                ))}
              </div>
            )}
          </CardContent>
        </Card>

        {/* Segment Hotspots */}
        <Card variant="elevated" padding="none">
          <CardHeader className="p-4 border-b border-border">
            <div className="flex items-center justify-between">
              <CardTitle className="text-body-lg">Road Segment Hotspots</CardTitle>
              <Badge variant="info" size="sm">{segmentHotspots.length} Segments</Badge>
            </div>
          </CardHeader>
          <CardContent className="p-0 max-h-96 overflow-y-auto">
            {segmentHotspots.length === 0 ? (
              <div className="p-8 text-center text-text-muted">
                <Activity className="w-12 h-12 mx-auto mb-4 opacity-30" />
                <p className="text-body-lg">No segment hotspots found</p>
              </div>
            ) : (
              <div className="divide-y divide-border">
                {segmentHotspots.slice(0, 20).map((segment) => (
                  <div key={segment.road_segment_id} className="p-4 hover:bg-background-elevated/50 transition-colors">
                    <div className="flex items-center justify-between">
                      <div>
                        <div className="font-medium text-text-primary">{segment.segment_name}</div>
                        <div className="text-caption text-text-secondary font-mono">{segment.road_segment_id}</div>
                      </div>
                      <Badge variant={severityColors[segment.severity] as any} size="sm" dot>
                        {segment.severity}
                      </Badge>
                    </div>
                    <div className="mt-2 flex items-center gap-4 text-caption text-text-muted flex-wrap">
                      <span>{segment.hazard_count} hazards</span>
                      <span>Risk: {segment.risk_score.toFixed(1)}</span>
                      <span>Class: {segment.segment_class}</span>
                    </div>
                    <div className="mt-2 h-2 bg-background-elevated rounded-full overflow-hidden">
                      <div className="h-full rounded-full" style={{
                        width: `${Math.min(segment.risk_score, 100)}%`,
                        backgroundColor: segment.severity === "critical" || segment.severity === "high" ? "var(--color-danger)" : segment.severity === "medium" ? "var(--color-warning)" : "var(--color-info)"
                      }} />
                    </div>
                  </div>
                ))}
              </div>
            )}
          </CardContent>
          </Card>
      </div>

      {/* Statistics & Top Hazard Types */}
      {statistics && (
        <div className="grid lg:grid-cols-2 gap-6">
          <Card variant="elevated" padding="lg">
            <CardHeader>
              <CardTitle>Top Hazard Types in Hotspots</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="space-y-3">
                {Object.entries(statistics.top_hazard_types).slice(0, 10).map(([type, count], idx) => (
                  <div key={type} className="flex items-center gap-3">
                    <div className="w-8 h-8 rounded-lg bg-primary/10 flex items-center justify-center text-primary font-bold text-sm">
                      {idx + 1}
                    </div>
                    <div className="flex-1">
                      <div className="flex justify-between text-body-sm">
                        <span className="text-text-secondary capitalize">{type.replace(/_/g, " ")}</span>
                        <span className="font-medium text-text-primary">{count}</span>
                      </div>
                      <div className="h-2 bg-background-elevated rounded-full overflow-hidden mt-1">
                        <div className="h-full bg-primary" style={{ width: `${(count / (Object.values(statistics.top_hazard_types)[0] || 1)) * 100}%` }} />
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          <Card variant="elevated" padding="lg">
            <CardHeader>
              <CardTitle>Most Dangerous Segment</CardTitle>
            </CardHeader>
            <CardContent>
              {statistics.most_dangerous_segment ? (
                <div className="space-y-4">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="font-medium text-text-primary">{statistics.most_dangerous_segment.segment_name}</div>
                      <div className="text-caption text-text-secondary font-mono">{statistics.most_dangerous_segment.road_segment_id}</div>
                    </div>
                    <Badge variant={severityColors[statistics.most_dangerous_segment.severity] as any} size="md">
                      {statistics.most_dangerous_segment.severity}
                    </Badge>
                  </div>
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <div className="p-3 bg-background-elevated rounded-xl">
                      <div className="text-display-sm font-bold text-text-primary">{statistics.most_dangerous_segment.hazard_count}</div>
                      <div className="text-caption text-text-secondary">Hazards</div>
                    </div>
                    <div className="p-3 bg-background-elevated rounded-xl">
                      <div className="text-display-sm font-bold text-text-primary">{statistics.most_dangerous_segment.risk_score.toFixed(1)}</div>
                      <div className="text-caption text-text-secondary">Risk Score</div>
                    </div>
                    <div className="p-3 bg-background-elevated rounded-xl">
                      <div className="text-display-sm font-bold text-text-primary">{statistics.most_dangerous_segment.dominant_hazard_type.replace(/_/g, " ")}</div>
                      <div className="text-caption text-text-secondary">Dominant Type</div>
                    </div>
                  </div>
                  <div className="pt-4 border-t border-border">
                    <p className="text-caption text-text-muted uppercase tracking-wider mb-2">Top Hazards</p>
                    <div className="space-y-1">
                      {statistics.most_dangerous_segment.top_hazards.slice(0, 5).map((h, idx) => (
                        <div key={idx} className="flex items-center justify-between text-body-sm p-2 bg-background-elevated rounded">
                          <span className="text-text-secondary">{h.type}</span>
                          <Badge variant={severityColors[h.severity] as any} size="xs">{h.severity}</Badge>
                        </div>
                      ))}
                    </div>
                  </div>
                </div>
              ) : (
                <div className="text-center text-text-muted py-8">
                  <Activity className="w-12 h-12 mx-auto mb-4 opacity-30" />
                  <p>No segment data available</p>
                </div>
              )}
            </CardContent>
          </Card>
        </div>
      )}
    </div>
  );
}
