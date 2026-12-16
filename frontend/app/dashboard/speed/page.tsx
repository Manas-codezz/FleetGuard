"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  Gauge,
  AlertTriangle,
  MapPin,
  TrendingUp,
  TrendingDown,
  RefreshCw,
  Filter,
  Download,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  CheckCircle,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useState } from "react";

const speedRecommendations = [
  { id: "SR-001", segment: "HWY-101-A", location: "km 12.3 - Curve #442", current: 87, advisory: 65, limit: 100, type: "Curve", severity: "high", compliance: "Non-compliant", factors: ["Sharp curve (R=85m)", "Wet surface", "Limited visibility"] },
  { id: "SR-002", segment: "HWY-101-B", location: "km 8.7 - School Zone", current: 65, advisory: 40, limit: 50, type: "Zone", severity: "critical", compliance: "Non-compliant", factors: ["School zone active", "Children present", "Crosswalk ahead"] },
  { id: "SR-003", segment: "HWY-101-C", location: "km 3.1 - Construction", current: 72, advisory: 60, limit: 80, type: "Construction", severity: "medium", compliance: "Non-compliant", factors: ["Lane closure", "Workers present", "Uneven surface"] },
  { id: "SR-004", segment: "HWY-101-A", location: "km 45.2 - Straight", current: 95, advisory: 95, limit: 100, type: "Open Road", severity: "safe", compliance: "Compliant", factors: ["Optimal conditions", "Clear visibility", "Dry surface"] },
  { id: "SR-005", segment: "HWY-101-B", location: "km 15.4 - Merge", current: 60, advisory: 55, limit: 80, type: "Merge", severity: "low", compliance: "Non-compliant", factors: ["Traffic merging", "Reduced lanes", "Blind spot"] },
  { id: "SR-006", segment: "HWY-101-C", location: "km 22.8 - Bridge", current: 78, advisory: 70, limit: 80, type: "Bridge", severity: "low", compliance: "Non-compliant", factors: ["Crosswinds", "Narrow lanes", "Ice potential"] },
  { id: "SR-007", segment: "HWY-101-A", location: "km 33.1 - Tunnel", current: 82, advisory: 80, limit: 80, type: "Tunnel", severity: "safe", compliance: "Compliant", factors: ["Controlled environment", "Lighting active", "Ventilation OK"] },
  { id: "SR-008", segment: "HWY-101-B", location: "km 5.6 - Intersection", current: 45, advisory: 50, limit: 60, type: "Intersection", severity: "safe", compliance: "Compliant", factors: ["Signal controlled", "Good visibility", "Dry pavement"] },
];

const severityColors: Record<string, string> = {
  critical: "danger",
  high: "danger",
  medium: "warning",
  low: "info",
  safe: "success",
};

export default function SpeedIntelligence() {
  const [filter, setFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [sortBy, setSortBy] = useState<string>("severity");
  const [sortOrder, setSortOrder] = useState<"asc" | "desc">("desc");
  const [page, setPage] = useState(1);
  const pageSize = 5;

  const filtered = speedRecommendations
    .filter((r) => filter === "all" || r.severity === filter)
    .filter((r) => r.segment.toLowerCase().includes(search.toLowerCase()) || r.location.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => {
      const severityOrder = { critical: 5, high: 4, medium: 3, low: 2, safe: 1 };
      const aVal = sortBy === "severity" ? severityOrder[a.severity as keyof typeof severityOrder] : a.current;
      const bVal = sortBy === "severity" ? severityOrder[b.severity as keyof typeof severityOrder] : b.current;
      return sortOrder === "asc" ? aVal - bVal : bVal - aVal;
    });

  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);
  const totalPages = Math.ceil(filtered.length / pageSize);

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-display-md font-bold text-text-primary">Speed Intelligence</h1>
          <p className="text-body-lg text-text-secondary mt-1">
            Dynamic speed advisories based on road geometry, weather, traffic & hazards
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" iconLeft={<RefreshCw className="w-4 h-4" />}>Refresh</Button>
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
                {speedRecommendations.filter((r) => r.severity === "critical" || r.severity === "high").length}
              </div>
              <div className="text-caption text-text-secondary">Critical/High Alerts</div>
            </div>
          </div>
        </Card>
        <Card variant="elevated" padding="md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-warning/10 flex items-center justify-center">
              <Gauge className="w-5 h-5 text-warning-light" />
            </div>
            <div>
              <div className="text-display-sm font-bold text-text-primary">
                {speedRecommendations.filter((r) => r.compliance === "Non-compliant").length}
              </div>
              <div className="text-caption text-text-secondary">Non-Compliant</div>
            </div>
          </div>
        </Card>
        <Card variant="elevated" padding="md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Gauge className="w-5 h-5 text-primary-light" />
            </div>
            <div>
              <div className="text-display-sm font-bold text-text-primary">
                {Math.round(speedRecommendations.reduce((sum, r) => sum + r.advisory, 0) / speedRecommendations.length)}
              </div>
              <div className="text-caption text-text-secondary">Avg Advisory (km/h)</div>
            </div>
          </div>
        </Card>
        <Card variant="elevated" padding="md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-success/10 flex items-center justify-center">
              <CheckCircle className="w-5 h-5 text-success-light" />
            </div>
            <div>
              <div className="text-display-sm font-bold text-text-primary">
                {speedRecommendations.filter((r) => r.compliance === "Compliant").length}
              </div>
              <div className="text-caption text-text-secondary">Compliant Vehicles</div>
            </div>
          </div>
        </Card>
        <Card variant="elevated" padding="md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-info/10 flex items-center justify-center">
              <MapPin className="w-5 h-5 text-info-light" />
            </div>
            <div>
              <div className="text-display-sm font-bold text-text-primary">8</div>
              <div className="text-caption text-text-secondary">Active Segments</div>
            </div>
          </div>
        </Card>
      </div>

      {/* Filters & Search */}
      <Card variant="elevated" padding="md">
        <div className="flex flex-col sm:flex-row gap-4">
          <div className="flex-1 max-w-md">
            <Input
              placeholder="Search segment, location..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              iconLeft={<Filter className="w-4 h-4" />}
            />
          </div>
          <div className="flex items-center gap-3">
            <select
              value={filter}
              onChange={(e) => setFilter(e.target.value)}
              className="px-4 py-2 bg-background-elevated border border-border rounded-xl text-text-primary text-body-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
            >
              <option value="all">All Severities</option>
              <option value="critical">Critical</option>
              <option value="high">High</option>
              <option value="medium">Medium</option>
              <option value="low">Low</option>
              <option value="safe">Safe</option>
            </select>
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value)}
              className="px-4 py-2 bg-background-elevated border border-border rounded-xl text-text-primary text-body-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
            >
              <option value="severity">Sort by Severity</option>
              <option value="current">Sort by Current Speed</option>
              <option value="advisory">Sort by Advisory</option>
            </select>
            <Button variant="ghost" size="sm" onClick={() => setSortOrder(sortOrder === "asc" ? "desc" : "asc")}>
              {sortOrder === "asc" ? <TrendingUp className="w-4 h-4" /> : <TrendingDown className="w-4 h-4" />}
            </Button>
          </div>
        </div>
      </Card>

      {/* Recommendations Table */}
      <Card variant="elevated" padding="none">
        <CardHeader className="p-6 border-b border-border">
          <div className="flex items-center justify-between">
            <div>
              <CardTitle>Speed Recommendations</CardTitle>
              <p className="text-body-sm text-text-secondary mt-1">
                {filtered.length} recommendations • Page {page} of {totalPages}
              </p>
            </div>
            <Button variant="ghost" size="sm" iconRight={<ExternalLink className="w-4 h-4" />}>
              Full View
            </Button>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-background-elevated/50">
                  <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Segment</th>
                  <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Location</th>
                  <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Type</th>
                  <th className="px-6 py-3 text-right text-caption font-medium text-text-muted uppercase tracking-wider">Current</th>
                  <th className="px-6 py-3 text-right text-caption font-medium text-text-muted uppercase tracking-wider">Advisory</th>
                  <th className="px-6 py-3 text-right text-caption font-medium text-text-muted uppercase tracking-wider">Limit</th>
                  <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Severity</th>
                  <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Compliance</th>
                  <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Factors</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {paginated.map((rec) => (
                  <tr key={rec.id} className="hover:bg-background-elevated/50 transition-colors">
                    <td className="px-6 py-4 font-mono text-text-primary">{rec.segment}</td>
                    <td className="px-6 py-4 text-text-secondary">{rec.location}</td>
                    <td className="px-6 py-4">
                      <Badge variant="neutral" size="sm">{rec.type}</Badge>
                    </td>
                    <td className="px-6 py-4 text-right font-mono font-medium text-text-primary">{rec.current} km/h</td>
                    <td className="px-6 py-4 text-right font-mono font-medium text-primary-light">{rec.advisory} km/h</td>
                    <td className="px-6 py-4 text-right font-mono text-text-muted">{rec.limit} km/h</td>
                    <td className="px-6 py-4">
                      <Badge variant={severityColors[rec.severity] as any} size="sm" dot>
                        {rec.severity.charAt(0).toUpperCase() + rec.severity.slice(1)}
                      </Badge>
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant={rec.compliance === "Compliant" ? "success" : "danger"} size="sm">
                        {rec.compliance}
                      </Badge>
                    </td>
                    <td className="px-6 py-4">
                      <div className="flex flex-wrap gap-1">
                        {rec.factors.slice(0, 2).map((factor, i) => (
                          <Badge key={i} variant="neutral" size="xs" className="max-w-[120px] truncate">
                            {factor}
                          </Badge>
                        ))}
                        {rec.factors.length > 2 && (
                          <Badge variant="neutral" size="xs">+{rec.factors.length - 2} more</Badge>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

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
                  <Button
                    key={p}
                    variant={page === p ? "primary" : "ghost"}
                    size="sm"
                    onClick={() => setPage(p)}
                    className="w-8 h-8"
                  >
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

      {/* Detail Panel - Mock selection */}
      <Card variant="elevated" padding="lg">
        <CardHeader>
          <CardTitle>Segment Analysis: HWY-101-A Curve #442</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-3 gap-6">
            <div className="space-y-4">
              <h4 className="font-medium text-text-primary">Speed Profile</h4>
              <div className="space-y-3">
                <div className="flex items-center justify-between p-3 bg-background-elevated rounded-xl">
                  <span className="text-body-sm text-text-secondary">Posted Limit</span>
                  <span className="font-mono font-bold text-text-primary">100 km/h</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-background-elevated rounded-xl">
                  <span className="text-body-sm text-text-secondary">Dynamic Advisory</span>
                  <span className="font-mono font-bold text-primary-light">65 km/h</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-background-elevated rounded-xl">
                  <span className="text-body-sm text-text-secondary">Current Vehicle Speed</span>
                  <span className="font-mono font-bold text-danger-light">87 km/h</span>
                </div>
                <div className="flex items-center justify-between p-3 bg-background-elevated rounded-xl border border-danger/30">
                  <span className="text-body-sm text-text-secondary">Exceedance</span>
                  <span className="font-mono font-bold text-danger-light">+22 km/h (34%)</span>
                </div>
              </div>
            </div>
            <div className="space-y-4">
              <h4 className="font-medium text-text-primary">Risk Factors</h4>
              <div className="space-y-2">
                {[
                  { factor: "Curve Radius", value: "85m", risk: "high" },
                  { factor: "Surface Condition", value: "Wet", risk: "high" },
                  { factor: "Visibility", value: "180m", risk: "medium" },
                  { factor: "Superelevation", value: "4%", risk: "low" },
                  { factor: "Traffic Density", value: "Moderate", risk: "low" },
                ].map((f) => (
                  <div key={f.factor} className="flex items-center justify-between p-3 bg-background-elevated rounded-xl">
                    <span className="text-body-sm text-text-secondary">{f.factor}</span>
                    <div className="flex items-center gap-2">
                      <Badge variant={f.risk as any} size="xs">{f.value}</Badge>
                      <Badge variant={f.risk as any} size="xs" dot>{f.risk}</Badge>
                    </div>
                  </div>
                ))}
              </div>
            </div>
            <div className="space-y-4">
              <h4 className="font-medium text-text-primary">Recommendations</h4>
              <div className="space-y-2">
                {[
                  "Reduce speed to 65 km/h before curve entry",
                  "Activate curve warning 500m prior",
                  "Broadcast V2V advisory to following vehicles",
                  "Log violation for authority review",
                  "Schedule road surface inspection",
                ].map((rec, i) => (
                  <div key={i} className="flex items-start gap-3 p-3 bg-background-elevated rounded-xl">
                    <span className="w-5 h-5 flex-shrink-0 flex items-center justify-center bg-primary/10 rounded-full text-primary-light text-caption font-medium">{i + 1}</span>
                    <span className="text-body-sm text-text-secondary mt-0.5">{rec}</span>
                  </div>
                ))}
              </div>
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}




