"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  Video,
  AlertTriangle,
  Brain,
  MapPin,
  Eye,
  Camera,
  Wifi,
  RefreshCw,
  Filter,
  Download,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Truck,
  Users,
  Construction,
  TreePine,
  CloudRain,
  Zap,
  Clock,
  Loader2,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useState, useEffect, useCallback } from "react";
import { apiClient } from "@/services/api";
import type { HazardEvent, AIDetection, PaginatedResponse } from "@/types";

const hazardTypes = [
  { type: "Pedestrian", icon: Users, color: "danger" },
  { type: "Vehicle Stopped", icon: Truck, color: "warning" },
  { type: "Debris", icon: Construction, color: "danger" },
  { type: "Animal", icon: TreePine, color: "warning" },
  { type: "Weather", icon: CloudRain, color: "info" },
  { type: "Road Damage", icon: Zap, color: "danger" },
  { type: "Construction", icon: Construction, color: "primary" },
  { type: "Emergency Vehicle", icon: Truck, color: "danger" },
];

const severityColors: Record<string, string> = {
  critical: "danger",
  high: "danger",
  medium: "warning",
  low: "info",
};

const statusColors: Record<string, string> = {
  Active: "danger",
  Monitoring: "warning",
  Scheduled: "info",
  Resolved: "success",
  Dismissed: "neutral",
};

interface ExtendedHazard extends Omit<HazardEvent, "detectedBy" | "confidence" | "location" | "id"> {
  id: string;
  position?: { lat: number; lng: number };
  confidence: number;
  detectedBy: string;
  time: string;
  segment: string;
  recommendedAction?: string;
  description: string;
  location?: { description?: string; coordinates?: number[]; type?: string; latitude?: number; longitude?: number };
}

export default function HazardDetection() {
  const [filterType, setFilterType] = useState<string>("all");
  const [filterSeverity, setFilterSeverity] = useState<string>("all");
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [selectedHazard, setSelectedHazard] = useState<ExtendedHazard | null>(null);
  const [page, setPage] = useState(1);
  const pageSize = 10;
  const [isLoading, setIsLoading] = useState(true);
  const [hazards, setHazards] = useState<ExtendedHazard[]>([]);
  const [aiDetections, setAIDetections] = useState<AIDetection[]>([]);
  const [totalHazards, setTotalHazards] = useState(0);
  const [totalPages, setTotalPages] = useState(1);

  const fetchHazards = useCallback(async () => {
    setIsLoading(true);
    try {
      const [hazardResponse, aiResponse] = await Promise.all([
        apiClient.getHazards({
          page,
          pageSize,
          type: filterType !== "all" ? filterType : undefined,
          severity: filterSeverity !== "all" ? filterSeverity : undefined,
          status: filterStatus !== "all" ? filterStatus : undefined,
        }),
        apiClient.getAIDetections({ page: 1, pageSize: 50 }),
      ]);

      // Merge hazard events with AI detections for richer data
      const mergedHazards: ExtendedHazard[] = [
        ...hazardResponse.data.map((h: HazardEvent) => {
          const loc = h.location as any;
          const coords = loc?.coordinates || [loc?.longitude || 0, loc?.latitude || 0];
          return {
            ...h,
            id: h.hazardId || h.id, // Use hazardId as display ID
            position: { lat: coords[1], lng: coords[0] },
            confidence: h.confidence || 0,
            detectedBy: (h.detectionMethod as string) || "Unknown",
            time: formatRelativeTime(h.createdAt),
            segment: h.roadSegmentId || "Unknown",
            recommendedAction: generateRecommendedAction(h),
            description: h.description,
            location: { ...loc, description: h.description },
          };
        }),
      ];

      setHazards(mergedHazards);
      setAIDetections(aiResponse.data);
      setTotalHazards(hazardResponse.total);
      setTotalPages(hazardResponse.totalPages);
    } catch (error) {
      console.error("Failed to fetch hazards:", error);
    } finally {
      setIsLoading(false);
    }
  }, [page, pageSize, filterType, filterSeverity, filterStatus]);

  useEffect(() => {
    fetchHazards();
  }, [fetchHazards]);

  const formatRelativeTime = (dateString?: string): string => {
    if (!dateString) return "Unknown";
    const date = new Date(dateString);
    const now = new Date();
    const diffMs = now.getTime() - date.getTime();
    const diffMins = Math.floor(diffMs / 60000);
    const diffHours = Math.floor(diffMs / 3600000);
    const diffDays = Math.floor(diffMs / 86400000);

    if (diffMins < 1) return "Just now";
    if (diffMins < 60) return `${diffMins} min ago`;
    if (diffHours < 24) return `${diffHours} hour${diffHours > 1 ? "s" : ""} ago`;
    return `${diffDays} day${diffDays > 1 ? "s" : ""} ago`;
  };

  const generateRecommendedAction = (hazard: HazardEvent): string => {
    const actions: Record<string, string> = {
      pedestrian: "Immediate speed reduction, V2V broadcast, alert nearby vehicles",
      vehicle_stopped: "Lane change advisory, reduce speed, hazard lights warning",
      debris: "Lane change advisory, authority notified for cleanup",
      animal: "Reduce speed, high beam advisory, prepare for sudden crossing",
      weather_hazard: "Reduce speed, increase following distance, use wipers/lights",
      poor_visibility: "Reduce speed, use fog lights, increase following distance",
      pothole: "Lane change advisory, authority repair ticket created",
      fallen_object: "Immediate lane closure, authority notified",
      construction: "Pre-route advisory, expect delays, follow signage",
      sharp_curve: "Reduce to advisory speed, curve warning activated",
      other: "Exercise caution, monitor situation",
    };
    return actions[hazard.type?.toLowerCase()] || "Exercise caution, monitor situation";
  };

  const filtered = hazards
    .filter((h) => filterType === "all" || h.type === filterType)
    .filter((h) => filterSeverity === "all" || h.severity === filterSeverity)
    .filter((h) => filterStatus === "all" || h.status === filterStatus)
    .filter(
      (h) =>
        h.id.toLowerCase().includes(search.toLowerCase()) ||
        (h.description as string)?.toLowerCase().includes(search.toLowerCase()) ||
        (h.metadata as any)?.description?.toLowerCase().includes(search.toLowerCase())
    );

  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-display-md font-bold text-text-primary">Hazard Detection</h1>
          <p className="text-body-lg text-text-secondary mt-1">
            AI-powered real-time hazard identification from camera feeds, LiDAR & V2V
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button
            variant="outline"
            iconLeft={<RefreshCw className="w-4 h-4" />}
            disabled={isLoading}
            onClick={fetchHazards}
          >
            {isLoading ? <Loader2 className="w-4 h-4 animate-spin" /> : "Refresh"}
          </Button>
          <Button variant="outline" iconLeft={<Download className="w-4 h-4" />}>Export</Button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <Card variant="elevated" padding="md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-danger/10 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-danger-light" />
            </div>
            <div>
              <div className="text-display-sm font-bold text-text-primary">
                {filtered.filter((h) => h.severity === "critical").length}
              </div>
              <div className="text-caption text-text-secondary">Critical</div>
            </div>
          </div>
        </Card>
        <Card variant="elevated" padding="md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-warning/10 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-warning-light" />
            </div>
            <div>
              <div className="text-display-sm font-bold text-text-primary">
                {filtered.filter((h) => h.severity === "high").length}
              </div>
              <div className="text-caption text-text-secondary">High</div>
            </div>
          </div>
        </Card>
        <Card variant="elevated" padding="md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Brain className="w-5 h-5 text-primary-light" />
            </div>
            <div>
              <div className="text-display-sm font-bold text-text-primary">
                {filtered.length > 0
                  ? Math.round(filtered.reduce((sum, h) => sum + h.confidence, 0) / filtered.length * 100)
                  : 0}%
              </div>
              <div className="text-caption text-text-secondary">Avg AI Confidence</div>
            </div>
          </div>
        </Card>
        <Card variant="elevated" padding="md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-success/10 flex items-center justify-center">
              <Video className="w-5 h-5 text-success-light" />
            </div>
            <div>
              <div className="text-display-sm font-bold text-text-primary">
                {filtered.filter((h) => h.status === "active").length}
              </div>
              <div className="text-caption text-text-secondary">Active Hazards</div>
            </div>
          </div>
        </Card>
        <Card variant="elevated" padding="md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-info/10 flex items-center justify-center">
              <Camera className="w-5 h-5 text-info-light" />
            </div>
            <div>
              <div className="text-display-sm font-bold text-text-primary">
                {aiDetections.length > 0
                  ? new Set(aiDetections.map((d) => d.cameraId)).size
                  : 0}
              </div>
              <div className="text-caption text-text-secondary">Camera Feeds</div>
            </div>
          </div>
        </Card>
      </div>

      {/* Filters */}
      <Card variant="elevated" padding="md">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1 max-w-md">
            <Input
              placeholder="Search hazard ID, location, description..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              iconLeft={<Filter className="w-4 h-4" />}
            />
          </div>
          <div className="flex flex-wrap items-center gap-3">
            <select
              value={filterType}
              onChange={(e) => setFilterType(e.target.value)}
              className="px-4 py-2 bg-background-elevated border border-border rounded-xl text-text-primary text-body-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent min-w-[140px]"
            >
              <option value="all">All Types</option>
              {hazardTypes.map((t) => (
                <option key={t.type} value={t.type}>{t.type}</option>
              ))}
            </select>
            <select
              value={filterSeverity}
              onChange={(e) => setFilterSeverity(e.target.value)}
              className="px-4 py-2 bg-background-elevated border border-border rounded-xl text-text-primary text-body-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent min-w-[120px]"
            >
              <option value="all">All Severities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
            </select>
            <select
              value={filterStatus}
              onChange={(e) => setFilterStatus(e.target.value)}
              className="px-4 py-2 bg-background-elevated border border-border rounded-xl text-text-primary text-body-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent min-w-[120px]"
            >
              <option value="all">All Status</option>
              <option value="Active">Active</option>
              <option value="Monitoring">Monitoring</option>
              <option value="Scheduled">Scheduled</option>
              <option value="Resolved">Resolved</option>
            </select>
          </div>
        </div>
      </Card>

      {/* Main Content */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Hazards List */}
        <div className="lg:col-span-2">
          <Card variant="elevated" padding="none">
            <CardHeader className="p-6 border-b border-border">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Active Hazards</CardTitle>
                  <p className="text-body-sm text-text-secondary mt-1">
                    {isLoading ? "Loading..." : `${filtered.length} hazards • Page ${page} of ${totalPages}`}
                  </p>
                </div>
                <Button variant="ghost" size="sm" iconRight={<ExternalLink className="w-4 h-4" />}>
                  Full View
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              {isLoading ? (
                <div className="p-8 text-center">
                  <Loader2 className="w-8 h-8 animate-spin mx-auto text-primary" />
                  <p className="text-body-sm text-text-secondary mt-2">Loading hazards...</p>
                </div>
              ) : filtered.length === 0 ? (
                <div className="p-8 text-center text-text-muted">
                  <Video className="w-12 h-12 mx-auto mb-4 opacity-30" />
                  <p className="text-body-lg">No hazards found</p>
                  <p className="text-body-sm mt-1">Try adjusting your filters</p>
                </div>
              ) : (
                <div className="divide-y divide-border">
                  {paginated.map((hazard) => (
                    <button
                      key={hazard.id}
                      onClick={() => setSelectedHazard(hazard)}
                      className={cn("w-full p-4 text-left hover:bg-background-elevated/50 transition-colors flex flex-col sm:flex-row sm:items-center gap-4", selectedHazard?.id === hazard.id && "bg-primary/5 border-l-4 border-primary")}
                    >
                      <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center flex-shrink-0", `bg-${severityColors[hazard.severity]}/10`)}>
                        {(() => {
                          const hazardType = hazardTypes.find((t) => t.type === hazard.type);
                          const Icon = hazardType?.icon;
                          return Icon ? <Icon className={cn("w-6 h-6", `text-${severityColors[hazard.severity]}-light`)} /> : null;
                        })()}
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2 flex-wrap">
                          <span className="font-mono font-medium text-text-primary">{hazard.id}</span>
                          <Badge variant={severityColors[hazard.severity] as any} size="sm">{hazard.severity}</Badge>
                          <Badge variant={statusColors[hazard.status] as any} size="sm" dot>{hazard.status}</Badge>
                          <Badge variant="neutral" size="sm">{hazard.type}</Badge>
                        </div>
                        <p className="text-body-sm text-text-secondary mt-1 truncate">{hazard.description}</p>
                        <div className="flex items-center gap-3 mt-1 text-caption text-text-muted flex-wrap">
                          <span className="flex items-center gap-1"><MapPin className="w-3 h-3" />{hazard.location?.description || hazard.segment}</span>
                          <span className="flex items-center gap-1"><Brain className="w-3 h-3" />{Math.round(hazard.confidence * 100)}% AI</span>
                          <span className="flex items-center gap-1"><Camera className="w-3 h-3" />{hazard.detectedBy}</span>
                          <span className="flex items-center gap-1"><Clock className="w-3 h-3" />{hazard.time}</span>
                        </div>
                      </div>
                      <Eye className={cn("w-5 h-5 flex-shrink-0", selectedHazard?.id === hazard.id ? "text-primary-light" : "text-text-muted")} />
                    </button>
                  ))}
                </div>
              )}

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="p-4 border-t border-border flex items-center justify-between">
                  <span className="text-body-sm text-text-secondary">
                    Showing {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, filtered.length)} of {filtered.length} results
                  </span>
                  <div className="flex items-center gap-2">
                    <Button variant="ghost" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>
                      <ChevronLeft className="w-4 h-4" />
                    </Button>
                    {Array.from({ length: totalPages }, (_, i) => i + 1).map((p) => (
                      <Button key={p} variant={page === p ? "primary" : "ghost"} size="sm" onClick={() => setPage(p)} className="w-8 h-8">
                        {p}
                      </Button>
                    ))}
                    <Button variant="ghost" size="sm" disabled={page === totalPages} onClick={() => setPage(page + 1)}>
                      <ChevronRight className="w-4 h-4" />
                    </Button>
                  </div>
                </div>
              )}
            </CardContent>
          </Card>
        </div>

        {/* Detail Panel */}
        <div>
          {selectedHazard ? (
            <Card variant="elevated" padding="lg" className="h-full">
              <div className="flex items-start justify-between mb-4">
                <div>
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-mono font-medium text-text-primary">{selectedHazard.id}</span>
                    <Badge variant={severityColors[selectedHazard.severity] as any} size="sm">{selectedHazard.severity}</Badge>
                    <Badge variant={statusColors[selectedHazard.status] as any} size="sm" dot>{selectedHazard.status}</Badge>
                  </div>
                  <p className="text-body-sm text-text-secondary">{selectedHazard.type} Hazard</p>
                </div>
                <Button variant="ghost" size="sm" iconLeft={<Eye className="w-4 h-4" />} onClick={() => setSelectedHazard(null)} />
              </div>

              <div className="space-y-4">
                <div className="p-3 bg-background-elevated rounded-xl">
                  <h4 className="font-medium text-text-primary mb-2">Description</h4>
                  <p className="text-body-sm text-text-secondary">{selectedHazard.description}</p>
                </div>

                <div className="grid grid-cols-2 gap-3">
                  <div className="p-3 bg-background-elevated rounded-xl">
                    <p className="text-caption text-text-muted">Location</p>
                    <p className="font-medium text-text-primary">{selectedHazard.location?.description || "Unknown"}</p>
                    <p className="text-caption text-text-muted">Segment: {selectedHazard.segment}</p>
                  </div>
                  <div className="p-3 bg-background-elevated rounded-xl">
                    <p className="text-caption text-text-muted">Detected By</p>
                    <p className="font-medium text-text-primary">{selectedHazard.detectedBy}</p>
                    <p className="text-caption text-text-muted">Confidence: {Math.round(selectedHazard.confidence * 100)}%</p>
                  </div>
                  <div className="p-3 bg-background-elevated rounded-xl">
                    <p className="text-caption text-text-muted">Time</p>
                    <p className="font-medium text-text-primary">{selectedHazard.time}</p>
                  </div>
                  <div className="p-3 bg-background-elevated rounded-xl">
                    <p className="text-caption text-text-muted">Coordinates</p>
                    <p className="font-mono text-xs text-text-secondary">
                      {selectedHazard.position
                        ? `${selectedHazard.position.lat.toFixed(4)}, ${selectedHazard.position.lng.toFixed(4)}`
                        : "N/A"}
                    </p>
                  </div>
                </div>

                <div className="p-3 bg-background-elevated rounded-xl border-t-2 border-primary">
                  <h4 className="font-medium text-text-primary mb-2 flex items-center gap-2">
                    <AlertTriangle className="w-4 h-4 text-primary-light" />
                    Recommended Action
                  </h4>
                  <p className="text-body-sm text-text-secondary">{selectedHazard.recommendedAction}</p>
                </div>

                <div className="flex gap-3 pt-2">
                  <Button variant="primary" className="flex-1" iconLeft={<Wifi className="w-4 h-4" />}>
                    Broadcast V2V
                  </Button>
                  <Button variant="outline" className="flex-1" iconLeft={<MapPin className="w-4 h-4" />}>
                    View on Map
                  </Button>
                </div>
              </div>
            </Card>
          ) : (
            <Card variant="elevated" padding="lg" className="h-full flex items-center justify-center">
              <div className="text-center text-text-muted">
                <Video className="w-12 h-12 mx-auto mb-4 opacity-30" />
                <p className="text-body-lg">Select a hazard</p>
                <p className="text-body-sm mt-1">Click on a hazard from the list to view details</p>
              </div>
            </Card>
          )}
        </div>
      </div>

      {/* AI Model Performance */}
      <Card variant="elevated" padding="lg">
        <CardHeader>
          <CardTitle>AI Detection Model Performance</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-4 gap-6">
            {[
              { label: "Overall mAP@0.5", value: "0.87", trend: "+2.3%", trendType: "up" },
              { label: "Inference Latency", value: "23ms", trend: "-5ms", trendType: "up" },
              { label: "False Positive Rate", value: "3.2%", trend: "-0.8%", trendType: "up" },
              { label: "Model Version", value: "YOLOv8s-v2.1", trend: "Updated 2d ago", trendType: "neutral" },
            ].map((metric) => (
              <div key={metric.label} className="text-center p-4 bg-background-elevated rounded-xl">
                <div className="text-display-sm font-bold text-text-primary mb-1">{metric.value}</div>
                <div className="text-caption text-text-secondary mb-2">{metric.label}</div>
                <Badge variant={metric.trendType === "up" ? "success" : metric.trendType === "down" ? "danger" : "neutral"} size="sm">
                  {metric.trend}
                </Badge>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}



