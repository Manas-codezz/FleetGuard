"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  Brain,
  AlertTriangle,
  TrendingUp,
  TrendingDown,
  Gauge,
  Shield,
  RefreshCw,
  Filter,
  Download,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Activity,
  Zap,
  Eye,
  BarChart3,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer as RC, PieChart, Pie, Cell, BarChart, Bar } from "recharts";

const riskAssessments = [
  { id: "RA-001", vehicle: "RG-001", segment: "HWY-101-A", location: "km 12.3", score: 23, level: "safe", factors: { geometry: 15, weather: 20, traffic: 10, hazards: 5, history: 10, v2v: 5 }, trend: -5, compliance: "Compliant" },
  { id: "RA-002", vehicle: "RG-002", segment: "HWY-101-B", location: "km 8.7", score: 45, level: "caution", factors: { geometry: 30, weather: 25, traffic: 40, hazards: 35, history: 20, v2v: 15 }, trend: 12, compliance: "Compliant" },
  { id: "RA-003", vehicle: "RG-003", segment: "HWY-101-A", location: "km 45.2", score: 87, level: "danger", factors: { geometry: 40, weather: 30, traffic: 20, hazards: 90, history: 30, v2v: 80 }, trend: 35, compliance: "Non-compliant" },
  { id: "RA-004", vehicle: "RG-004", segment: "HWY-101-C", location: "km 3.1", score: 62, level: "warning", factors: { geometry: 35, weather: 15, traffic: 50, hazards: 40, history: 25, v2v: 30 }, trend: -8, compliance: "Non-compliant" },
  { id: "RA-005", vehicle: "RG-005", segment: "HWY-101-B", location: "km 15.4", score: 18, level: "safe", factors: { geometry: 10, weather: 10, traffic: 15, hazards: 5, history: 5, v2v: 5 }, trend: -3, compliance: "Compliant" },
  { id: "RA-006", vehicle: "RG-006", segment: "HWY-101-C", location: "km 22.8", score: 71, level: "warning", factors: { geometry: 45, weather: 35, traffic: 30, hazards: 60, history: 40, v2v: 25 }, trend: 15, compliance: "Non-compliant" },
  { id: "RA-007", vehicle: "RG-007", segment: "HWY-101-A", location: "km 33.1", score: 34, level: "caution", factors: { geometry: 20, weather: 15, traffic: 25, hazards: 10, history: 15, v2v: 10 }, trend: 2, compliance: "Compliant" },
  { id: "RA-008", vehicle: "RG-008", segment: "HWY-101-B", location: "km 5.6", score: 55, level: "warning", factors: { geometry: 25, weather: 20, traffic: 45, hazards: 30, history: 20, v2v: 20 }, trend: 8, compliance: "Non-compliant" },
];

const severityColors: Record<string, string> = {
  safe: "success",
  caution: "info",
  warning: "warning",
  danger: "danger",
};

const factorLabels = {
  geometry: "Road Geometry",
  weather: "Weather",
  traffic: "Traffic",
  hazards: "Active Hazards",
  history: "History",
  v2v: "V2V Alerts",
};

export default function RiskAssessment() {
  const [filter, setFilter] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [selectedVehicle, setSelectedVehicle] = useState<typeof riskAssessments[0] | null>(riskAssessments[2]);
  const [page, setPage] = useState(1);
  const pageSize = 5;

  const filtered = riskAssessments
    .filter((r) => filter === "all" || r.level === filter)
    .filter((r) => r.vehicle.toLowerCase().includes(search.toLowerCase()) || r.segment.toLowerCase().includes(search.toLowerCase()))
    .sort((a, b) => b.score - a.score);

  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);
  const totalPages = Math.ceil(filtered.length / pageSize);

  const avgScore = Math.round(riskAssessments.reduce((sum, r) => sum + r.score, 0) / riskAssessments.length);
  const distribution = {
    safe: riskAssessments.filter((r) => r.level === "safe").length,
    caution: riskAssessments.filter((r) => r.level === "caution").length,
    warning: riskAssessments.filter((r) => r.level === "warning").length,
    danger: riskAssessments.filter((r) => r.level === "danger").length,
  };

  const trendData = [
    { time: "00:00", avg: 42 },
    { time: "03:00", avg: 38 },
    { time: "06:00", avg: 35 },
    { time: "09:00", avg: 48 },
    { time: "12:00", avg: 52 },
    { time: "15:00", avg: 55 },
    { time: "18:00", avg: 58 },
    { time: "21:00", avg: 45 },
  ];

  const factorAvg = Object.keys(factorLabels).map((key) => ({
    factor: factorLabels[key as keyof typeof factorLabels],
    value: Math.round(riskAssessments.reduce((sum, r) => sum + r.factors[key as keyof typeof r.factors], 0) / riskAssessments.length),
  }));

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-display-md font-bold text-text-primary">Risk Assessment</h1>
          <p className="text-body-lg text-text-secondary mt-1">
            Unified risk scoring across geometry, weather, traffic, hazards & V2V intelligence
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
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Brain className="w-5 h-5 text-primary-light" />
            </div>
            <div>
              <div className="text-display-sm font-bold text-text-primary">{avgScore}</div>
              <div className="text-caption text-text-secondary">System Avg Risk</div>
            </div>
          </div>
        </Card>
        <Card variant="elevated" padding="md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-success/10 flex items-center justify-center">
              <Shield className="w-5 h-5 text-success-light" />
            </div>
            <div>
              <div className="text-display-sm font-bold text-success-light">{distribution.safe}</div>
              <div className="text-caption text-text-secondary">Safe (0-30)</div>
            </div>
          </div>
        </Card>
        <Card variant="elevated" padding="md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-info/10 flex items-center justify-center">
              <Gauge className="w-5 h-5 text-info-light" />
            </div>
            <div>
              <div className="text-display-sm font-bold text-info-light">{distribution.caution + distribution.warning}</div>
              <div className="text-caption text-text-secondary">Caution/Warning (31-70)</div>
            </div>
          </div>
        </Card>
        <Card variant="elevated" padding="md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-danger/10 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-danger-light" />
            </div>
            <div>
              <div className="text-display-sm font-bold text-danger-light">{distribution.danger}</div>
              <div className="text-caption text-text-secondary">Danger (71-100)</div>
            </div>
          </div>
        </Card>
        <Card variant="elevated" padding="md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-warning/10 flex items-center justify-center">
              <TrendingUp className="w-5 h-5 text-warning-light" />
            </div>
            <div>
              <div className="text-display-sm font-bold text-text-primary">
                {riskAssessments.filter((r) => r.trend > 0).length}
              </div>
              <div className="text-caption text-text-secondary">Rising Risk</div>
            </div>
          </div>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Risk Trend */}
        <Card variant="elevated" padding="lg">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Risk Score Trend (24h)</CardTitle>
              <Badge variant="primary" size="sm">Live</Badge>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={trendData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="riskGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--color-primary)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="var(--color-primary)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                  <XAxis dataKey="time" stroke="var(--color-text-muted)" fontSize={11} tick={{ fill: "var(--color-text-muted)" }} />
                  <YAxis stroke="var(--color-text-muted)" fontSize={11} tick={{ fill: "var(--color-text-muted)" }} domain={[0, 80]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--color-bg-elevated)",
                      border: "1px solid var(--color-border)",
                      borderRadius: "12px",
                      boxShadow: "var(--shadow-lg)",
                    }}
                    labelStyle={{ color: "var(--color-text-primary)" }}
                    formatter={(value: number) => [`${value}`, "Avg Risk Score"]}
                  />
                  <Area
                    type="monotone"
                    dataKey="avg"
                    stroke="var(--color-primary)"
                    strokeWidth={2}
                    fillOpacity={1}
                    fill="url(#riskGradient)"
                  />
                </AreaChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Risk Distribution */}
        <Card variant="elevated" padding="lg">
          <CardHeader>
            <CardTitle>Current Risk Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64 flex items-center justify-center">
              <ResponsiveContainer width="280" height="280">
                <PieChart>
                  <Pie
                    data={[
                      { name: "Safe", value: distribution.safe, color: "var(--color-success)" },
                      { name: "Caution", value: distribution.caution, color: "var(--color-info)" },
                      { name: "Warning", value: distribution.warning, color: "var(--color-warning)" },
                      { name: "Danger", value: distribution.danger, color: "var(--color-danger)" },
                    ]}
                    cx="50%"
                    cy="50%"
                    innerRadius={70}
                    outerRadius={100}
                    paddingAngle={3}
                    dataKey="value"
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    labelLine={false}
                  >
                    {[
                      { name: "Safe", color: "var(--color-success)" },
                      { name: "Caution", color: "var(--color-info)" },
                      { name: "Warning", color: "var(--color-warning)" },
                      { name: "Danger", color: "var(--color-danger)" },
                    ].map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={entry.color} />
                    ))}
                  </Pie>
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--color-bg-elevated)",
                      border: "1px solid var(--color-border)",
                      borderRadius: "12px",
                    }}
                  />
                </PieChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Factor Analysis & Vehicle List */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Factor Contribution */}
        <Card variant="elevated" padding="lg" className="lg:col-span-1">
          <CardHeader>
            <CardTitle>Risk Factor Contribution</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={factorAvg} layout="vertical" margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" horizontal={false} />
                  <XAxis type="number" stroke="var(--color-text-muted)" fontSize={11} tick={{ fill: "var(--color-text-muted)" }} domain={[0, 50]} />
                  <YAxis dataKey="factor" type="category" stroke="var(--color-text-muted)" fontSize={11} tick={{ fill: "var(--color-text-muted)" }} width={100} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--color-bg-elevated)",
                      border: "1px solid var(--color-border)",
                      borderRadius: "12px",
                    }}
                    formatter={(value: number) => [`${value}`, "Avg Contribution"]}
                  />
                  <Bar dataKey="value" fill="var(--color-primary)" radius={[0, 4, 4, 0]} maxBarSize={32} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Vehicle Risk List */}
        <div className="lg:col-span-2">
          <Card variant="elevated" padding="none">
            <CardHeader className="p-4 border-b border-border">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <CardTitle className="text-body-lg">Vehicle Risk Scores</CardTitle>
                  <p className="text-body-sm text-text-secondary mt-1">{filtered.length} vehicles • Page {page} of {totalPages}</p>
                </div>
                <div className="flex items-center gap-3">
                  <Input
                    placeholder="Search vehicle..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    iconLeft={<Filter className="w-4 h-4" />}
                    className="max-w-xs"
                  />
                  <select
                    value={filter}
                    onChange={(e) => setFilter(e.target.value)}
                    className="px-4 py-2 bg-background-elevated border border-border rounded-xl text-text-primary text-body-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
                  >
                    <option value="all">All Levels</option>
                    <option value="safe">Safe</option>
                    <option value="caution">Caution</option>
                    <option value="warning">Warning</option>
                    <option value="danger">Danger</option>
                  </select>
                </div>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border bg-background-elevated/50">
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Vehicle</th>
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Segment</th>
                      <th className="px-6 py-3 text-center text-caption font-medium text-text-muted uppercase tracking-wider">Score</th>
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Level</th>
                      <th className="px-6 py-3 text-center text-caption font-medium text-text-muted uppercase tracking-wider">Trend</th>
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Compliance</th>
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Top Factors</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {paginated.map((risk) => (
                      <tr
                        key={risk.id}
                        className={cn("hover:bg-background-elevated/50 transition-colors cursor-pointer", selectedVehicle?.id === risk.id && "bg-primary/5")}
                        onClick={() => setSelectedVehicle(risk)}
                      >
                        <td className="px-6 py-4 font-mono text-text-primary">{risk.vehicle}</td>
                        <td className="px-6 py-4 text-text-secondary">{risk.segment} ({risk.location})</td>
                        <td className="px-6 py-4 text-center">
                          <div className="flex items-center justify-center gap-2">
                            <span className={cn("font-mono font-bold text-display-xs", `text-${severityColors[risk.level]}-light`)}>{risk.score}</span>
                            <div className="w-24 h-3 bg-background-elevated rounded-full overflow-hidden">
                              <div className="h-full rounded-full" style={{ width: `${risk.score}%`, backgroundColor: `var(--color-${severityColors[risk.level]})` }} />
                            </div>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <Badge variant={severityColors[risk.level] as any} size="sm" dot>{risk.level}</Badge>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <span className={cn("font-mono font-medium", risk.trend > 0 ? "text-danger-light" : "text-success-light")}>
                            {risk.trend > 0 ? "+" : ""}{risk.trend}
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <Badge variant={risk.compliance === "Compliant" ? "success" : "danger"} size="sm">{risk.compliance}</Badge>
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex flex-wrap gap-1">
                            {Object.entries(risk.factors)
                              .sort(([, a], [, b]) => b - a)
                              .slice(0, 3)
                              .map(([key, value]) => (
                                <Badge key={key} variant="neutral" size="xs">
                                  {factorLabels[key as keyof typeof factorLabels]}: {value}
                                </Badge>
                              ))}
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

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
      </div>

      {/* Selected Vehicle Detail */}
      {selectedVehicle && (
        <Card variant="elevated" padding="lg">
          <CardHeader>
            <div className="flex items-center justify-between">
              <div>
                <CardTitle>{selectedVehicle.vehicle} Risk Breakdown</CardTitle>
                <p className="text-body-sm text-text-secondary mt-1">{selectedVehicle.segment} at {selectedVehicle.location}</p>
              </div>
              <div className="flex items-center gap-3">
                <Badge variant={severityColors[selectedVehicle.level] as any} size="lg" dot>{selectedVehicle.level} ({selectedVehicle.score})</Badge>
                <Button variant="ghost" size="sm" onClick={() => setSelectedVehicle(null)}>
                  <Eye className="w-4 h-4" />
                </Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-4">
              {Object.entries(selectedVehicle.factors).map(([key, value]) => (
                <div key={key} className="p-4 bg-background-elevated rounded-xl">
                  <div className="text-caption text-text-muted mb-1">{factorLabels[key as keyof typeof factorLabels]}</div>
                  <div className="text-display-sm font-bold text-text-primary">{value}</div>
                  <div className="h-2 bg-background rounded-full overflow-hidden mt-2">
                    <div className="h-full rounded-full" style={{ width: `${value}%`, backgroundColor: `var(--color-${value > 50 ? "danger" : value > 30 ? "warning" : "success"})` }} />
                  </div>
                </div>
              ))}
            </div>

            <div className="mt-6 pt-6 border-t border-border">
              <h4 className="font-medium text-text-primary mb-3">Recommended Actions</h4>
              <div className="grid sm:grid-cols-2 gap-3">
                {[
                  selectedVehicle.level === "danger" && "IMMEDIATE: Reduce speed to advisory limit",
                  selectedVehicle.factors.hazards > 50 && "Activate hazard avoidance routing",
                  selectedVehicle.factors.geometry > 40 && "Enable curve speed advisory",
                  selectedVehicle.factors.weather > 30 && "Increase following distance",
                  selectedVehicle.factors.v2v > 30 && "Monitor V2V emergency broadcasts",
                  selectedVehicle.compliance === "Non-compliant" && "Log compliance violation",
                ].filter(Boolean).map((action, i) => (
                  <div key={i} className="flex items-center gap-3 p-3 bg-background-elevated rounded-xl">
                    <span className="w-6 h-6 flex-shrink-0 flex items-center justify-center bg-primary/10 rounded-full text-primary-light text-caption font-medium">{i + 1}</span>
                    <span className="text-body-sm text-text-secondary">{action}</span>
                  </div>
                ))}
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}



