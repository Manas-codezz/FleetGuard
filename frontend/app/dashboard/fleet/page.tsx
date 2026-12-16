"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  Truck,
  Users,
  AlertTriangle,
  Gauge,
  Wrench,
  Battery,
  Thermometer,
  RefreshCw,
  Filter,
  Download,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Activity,
  Shield,
  TrendingUp,
  TrendingDown,
  MapPin,
  Clock,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, BarChart, Bar, PieChart, Pie, Cell } from "recharts";

const vehicles = [
  { id: "RG-001", type: "Car", driver: "John Doe", status: "Active", speed: 87, location: "HWY-101-A km 12.3", fuel: 78, engineTemp: 92, tirePressure: 32, mileage: 45230, lastService: "2024-01-15", risk: "safe", compliance: 95, behavior: "Good" },
  { id: "RG-002", type: "Truck", driver: "Mike Smith", status: "Active", speed: 65, location: "HWY-101-B km 8.7", fuel: 45, engineTemp: 98, tirePressure: 28, mileage: 128450, lastService: "2023-11-20", risk: "caution", compliance: 72, behavior: "Fair" },
  { id: "RG-003", type: "Car", driver: "Sarah Johnson", status: "Emergency", speed: 0, location: "HWY-101-A km 45.2", fuel: 62, engineTemp: 88, tirePressure: 30, mileage: 31200, lastService: "2024-02-10", risk: "danger", compliance: 45, behavior: "Poor" },
  { id: "RG-004", type: "Motorcycle", driver: "Alex Chen", status: "Active", speed: 95, location: "HWY-101-C km 3.1", fuel: 85, engineTemp: 95, tirePressure: 34, mileage: 18900, lastService: "2024-03-01", risk: "warning", compliance: 68, behavior: "Fair" },
  { id: "RG-005", type: "Car", driver: "Emma Wilson", status: "Active", speed: 72, location: "HWY-101-B km 15.4", fuel: 91, engineTemp: 90, tirePressure: 33, mileage: 22100, lastService: "2024-02-28", risk: "safe", compliance: 98, behavior: "Excellent" },
  { id: "RG-006", type: "Truck", driver: "David Brown", status: "Maintenance", speed: 0, location: "Depot", fuel: 100, engineTemp: 20, tirePressure: 35, mileage: 156780, lastService: "2024-03-10", risk: "safe", compliance: 0, behavior: "N/A" },
  { id: "RG-007", type: "Car", driver: "Lisa Anderson", status: "Active", speed: 78, location: "HWY-101-A km 22.8", fuel: 55, engineTemp: 94, tirePressure: 29, mileage: 38900, lastService: "2024-01-30", risk: "caution", compliance: 78, behavior: "Good" },
  { id: "RG-008", type: "Truck", driver: "Robert Taylor", status: "Active", speed: 58, location: "HWY-101-C km 33.1", fuel: 38, engineTemp: 102, tirePressure: 26, mileage: 189200, lastService: "2023-10-15", risk: "warning", compliance: 55, behavior: "Poor" },
];

const alerts = [
  { id: "FLT-001", vehicle: "RG-003", type: "Emergency Stop", severity: "critical", message: "Vehicle RG-003 emergency brake activated", time: "30 sec ago" },
  { id: "FLT-002", vehicle: "RG-002", type: "Low Fuel", severity: "high", message: "Fuel level below 50% - 45% remaining", time: "2 min ago" },
  { id: "FLT-003", vehicle: "RG-008", type: "Engine Overheat", severity: "high", message: "Engine temperature 102°C - exceeds threshold", time: "5 min ago" },
  { id: "FLT-004", vehicle: "RG-004", type: "Speed Violation", severity: "medium", message: "Exceeded advisory speed by 30 km/h", time: "8 min ago" },
  { id: "FLT-005", vehicle: "RG-006", type: "Maintenance Due", severity: "low", message: "Scheduled maintenance overdue by 15 days", time: "1 hour ago" },
];

const severityColors: Record<string, string> = {
  critical: "danger",
  high: "danger",
  medium: "warning",
  low: "info",
};

const statusColors: Record<string, string> = {
  Active: "success",
  Emergency: "danger",
  Maintenance: "warning",
  Offline: "neutral",
};

const riskColors: Record<string, string> = {
  safe: "success",
  caution: "info",
  warning: "warning",
  danger: "danger",
};

export default function FleetManagement() {
  const [filterStatus, setFilterStatus] = useState<string>("all");
  const [filterRisk, setFilterRisk] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [selectedVehicle, setSelectedVehicle] = useState<typeof vehicles[0] | null>(null);
  const [page, setPage] = useState(1);
  const pageSize = 5;

  const filtered = vehicles
    .filter((v) => filterStatus === "all" || v.status === filterStatus)
    .filter((v) => filterRisk === "all" || v.risk === filterRisk)
    .filter((v) => v.id.toLowerCase().includes(search.toLowerCase()) || v.driver.toLowerCase().includes(search.toLowerCase()) || v.location.toLowerCase().includes(search.toLowerCase()));

  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);
  const totalPages = Math.ceil(filtered.length / pageSize);

  const activeVehicles = vehicles.filter((v) => v.status === "Active").length;
  const avgCompliance = Math.round(vehicles.filter((v) => v.status === "Active").reduce((sum, v) => sum + v.compliance, 0) / activeVehicles);
  const criticalAlerts = alerts.filter((a) => a.severity === "critical" || a.severity === "high").length;
  const totalMileage = vehicles.reduce((sum, v) => sum + v.mileage, 0);

  const complianceTrend = [
    { day: "Mon", avg: 78 },
    { day: "Tue", avg: 82 },
    { day: "Wed", avg: 79 },
    { day: "Thu", avg: 85 },
    { day: "Fri", avg: 81 },
    { day: "Sat", avg: 76 },
    { day: "Sun", avg: 74 },
  ];

  const behaviorDist = [
    { name: "Excellent", value: vehicles.filter((v) => v.behavior === "Excellent").length, color: "var(--color-success)" },
    { name: "Good", value: vehicles.filter((v) => v.behavior === "Good").length, color: "var(--color-primary)" },
    { name: "Fair", value: vehicles.filter((v) => v.behavior === "Fair").length, color: "var(--color-warning)" },
    { name: "Poor", value: vehicles.filter((v) => v.behavior === "Poor").length, color: "var(--color-danger)" },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-display-md font-bold text-text-primary">Fleet Management</h1>
          <p className="text-body-lg text-text-secondary mt-1">
            Vehicle health, driver behavior & fleet performance monitoring
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Button variant="outline" iconLeft={<RefreshCw className="w-4 h-4" />}>Refresh</Button>
          <Button variant="outline" iconLeft={<Download className="w-4 h-4" />}>Export</Button>
          <Button variant="primary" iconLeft={<Users className="w-4 h-4" />}>Add Vehicle</Button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4">
        <Card variant="elevated" padding="md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Truck className="w-5 h-5 text-primary-light" />
            </div>
            <div>
              <div className="text-display-sm font-bold text-text-primary">{vehicles.length}</div>
              <div className="text-caption text-text-secondary">Total Vehicles</div>
            </div>
          </div>
        </Card>
        <Card variant="elevated" padding="md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-success/10 flex items-center justify-center">
              <Activity className="w-5 h-5 text-success-light" />
            </div>
            <div>
              <div className="text-display-sm font-bold text-success-light">{activeVehicles}</div>
              <div className="text-caption text-text-secondary">Active Now</div>
            </div>
          </div>
        </Card>
        <Card variant="elevated" padding="md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-info/10 flex items-center justify-center">
              <Shield className="w-5 h-5 text-info-light" />
            </div>
            <div>
              <div className="text-display-sm font-bold text-info-light">{avgCompliance}%</div>
              <div className="text-caption text-text-secondary">Avg Compliance</div>
            </div>
          </div>
        </Card>
        <Card variant="elevated" padding="md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-danger/10 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-danger-light" />
            </div>
            <div>
              <div className="text-display-sm font-bold text-danger-light">{criticalAlerts}</div>
              <div className="text-caption text-text-secondary">Critical Alerts</div>
            </div>
          </div>
        </Card>
        <Card variant="elevated" padding="md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-warning/10 flex items-center justify-center">
              <MapPin className="w-5 h-5 text-warning-light" />
            </div>
            <div>
              <div className="text-display-sm font-bold text-text-primary">{(totalMileage / 1000).toFixed(0)}K</div>
              <div className="text-caption text-text-secondary">Total Mileage</div>
            </div>
          </div>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Compliance Trend */}
        <Card variant="elevated" padding="lg">
          <CardHeader>
            <CardTitle>Fleet Compliance Trend (7d)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={complianceTrend} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                  <XAxis dataKey="day" stroke="var(--color-text-muted)" fontSize={11} tick={{ fill: "var(--color-text-muted)" }} />
                  <YAxis stroke="var(--color-text-muted)" fontSize={11} tick={{ fill: "var(--color-text-muted)" }} domain={[60, 100]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--color-bg-elevated)",
                      border: "1px solid var(--color-border)",
                      borderRadius: "12px",
                    }}
                    formatter={(value: number) => [`${value}%`, "Avg Compliance"]}
                  />
                  <Line type="monotone" dataKey="avg" stroke="var(--color-primary)" strokeWidth={2} dot={false} />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Behavior Distribution */}
        <Card variant="elevated" padding="lg">
          <CardHeader>
            <CardTitle>Driver Behavior Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64 flex items-center justify-center">
              <ResponsiveContainer width="280" height="280">
                <PieChart>
                  <Pie
                    data={behaviorDist}
                    cx="50%"
                    cy="50%"
                    innerRadius={70}
                    outerRadius={100}
                    paddingAngle={3}
                    dataKey="value"
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    labelLine={false}
                  >
                    {behaviorDist.map((entry, index) => (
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

      {/* Fleet Table & Alerts */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Vehicle List */}
        <div className="lg:col-span-2">
          <Card variant="elevated" padding="none">
            <CardHeader className="p-4 border-b border-border">
              <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
                <div>
                  <CardTitle className="text-body-lg">Vehicle Fleet</CardTitle>
                  <p className="text-body-sm text-text-secondary mt-1">{filtered.length} vehicles • Page {page} of {totalPages}</p>
                </div>
                <div className="flex items-center gap-3 flex-wrap">
                  <Input
                    placeholder="Search vehicle, driver, location..."
                    value={search}
                    onChange={(e) => setSearch(e.target.value)}
                    iconLeft={<Filter className="w-4 h-4" />}
                    className="max-w-xs"
                  />
                  <select
                    value={filterStatus}
                    onChange={(e) => setFilterStatus(e.target.value)}
                    className="px-4 py-2 bg-background-elevated border border-border rounded-xl text-text-primary text-body-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent min-w-[140px]"
                  >
                    <option value="all">All Status</option>
                    <option value="Active">Active</option>
                    <option value="Emergency">Emergency</option>
                    <option value="Maintenance">Maintenance</option>
                    <option value="Offline">Offline</option>
                  </select>
                  <select
                    value={filterRisk}
                    onChange={(e) => setFilterRisk(e.target.value)}
                    className="px-4 py-2 bg-background-elevated border border-border rounded-xl text-text-primary text-body-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent min-w-[120px]"
                  >
                    <option value="all">All Risk</option>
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
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Type</th>
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Driver</th>
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Status</th>
                      <th className="px-6 py-3 text-center text-caption font-medium text-text-muted uppercase tracking-wider">Speed</th>
                      <th className="px-6 py-3 text-center text-caption font-medium text-text-muted uppercase tracking-wider">Fuel</th>
                      <th className="px-6 py-3 text-center text-caption font-medium text-text-muted uppercase tracking-wider">Temp</th>
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Risk</th>
                      <th className="px-6 py-3 text-center text-caption font-medium text-text-muted uppercase tracking-wider">Compliance</th>
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Behavior</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {paginated.map((vehicle) => (
                      <tr
                        key={vehicle.id}
                        className={cn("hover:bg-background-elevated/50 transition-colors cursor-pointer", selectedVehicle?.id === vehicle.id && "bg-primary/5")}
                        onClick={() => setSelectedVehicle(vehicle)}
                      >
                        <td className="px-6 py-4 font-mono text-text-primary">{vehicle.id}</td>
                        <td className="px-6 py-4">
                          <Badge variant="neutral" size="sm">{vehicle.type}</Badge>
                        </td>
                        <td className="px-6 py-4 text-text-secondary">{vehicle.driver}</td>
                        <td className="px-6 py-4">
                          <Badge variant={statusColors[vehicle.status] as any} size="sm" dot>{vehicle.status}</Badge>
                        </td>
                        <td className="px-6 py-4 text-center font-mono text-text-primary">{vehicle.speed} km/h</td>
                        <td className="px-6 py-4 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <Battery className={cn("w-4 h-4", vehicle.fuel < 20 ? "text-danger-light" : vehicle.fuel < 50 ? "text-warning-light" : "text-success-light")} />
                            <span className={cn("font-mono", vehicle.fuel < 20 ? "text-danger-light" : vehicle.fuel < 50 ? "text-warning-light" : "text-text-primary")}>{vehicle.fuel}%</span>
                          </div>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <div className="flex items-center justify-center gap-1">
                            <Thermometer className={cn("w-4 h-4", vehicle.engineTemp > 100 ? "text-danger-light" : vehicle.engineTemp > 95 ? "text-warning-light" : "text-text-secondary")} />
                            <span className={cn("font-mono", vehicle.engineTemp > 100 ? "text-danger-light" : vehicle.engineTemp > 95 ? "text-warning-light" : "text-text-primary")}>{vehicle.engineTemp}°C</span>
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <Badge variant={riskColors[vehicle.risk] as any} size="sm" dot>{vehicle.risk}</Badge>
                        </td>
                        <td className="px-6 py-4 text-center">
                          <div className="w-24 h-3 bg-background-elevated rounded-full overflow-hidden mx-auto">
                            <div className="h-full rounded-full" style={{ width: `${vehicle.compliance}%`, backgroundColor: vehicle.compliance > 80 ? "var(--color-success)" : vehicle.compliance > 60 ? "var(--color-warning)" : "var(--color-danger)" }} />
                          </div>
                        </td>
                        <td className="px-6 py-4">
                          <Badge variant={vehicle.behavior === "Excellent" ? "success" : vehicle.behavior === "Good" ? "primary" : vehicle.behavior === "Fair" ? "warning" : "danger"} size="sm">{vehicle.behavior}</Badge>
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

        {/* Alerts Panel */}
        <div>
          <Card variant="elevated" padding="none">
            <CardHeader className="p-4 border-b border-border">
              <div className="flex items-center justify-between">
                <CardTitle className="text-body-lg">Fleet Alerts</CardTitle>
                <Badge variant="danger" size="sm">{alerts.filter(a => a.severity === "critical" || a.severity === "high").length} Critical</Badge>
              </div>
            </CardHeader>
            <CardContent className="p-0 max-h-96 overflow-y-auto">
              <div className="divide-y divide-border">
                {alerts.map((alert) => (
                  <div key={alert.id} className="p-4 hover:bg-background-elevated/50 transition-colors">
                    <div className="flex items-start gap-3">
                      <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0", `bg-${severityColors[alert.severity]}/10`)}>
                        <AlertTriangle className={cn("w-5 h-5", `text-${severityColors[alert.severity]}-light`)} />
                      </div>
                      <div className="flex-1 min-w-0">
                        <div className="flex items-center gap-2">
                          <Badge variant={severityColors[alert.severity] as any} size="sm">{alert.type}</Badge>
                          <span className="font-mono text-text-primary">{alert.vehicle}</span>
                        </div>
                        <p className="text-body-sm text-text-secondary mt-1">{alert.message}</p>
                        <div className="flex items-center gap-2 mt-1 text-caption text-text-muted">
                          <Clock className="w-3.5 h-3.5" />
                          <span>{alert.time}</span>
                        </div>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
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
                <CardTitle>{selectedVehicle.id} - {selectedVehicle.type}</CardTitle>
                <p className="text-body-sm text-text-secondary mt-1">Driver: {selectedVehicle.driver} • {selectedVehicle.location}</p>
              </div>
              <div className="flex items-center gap-3">
                <Badge variant={statusColors[selectedVehicle.status] as any} size="lg" dot>{selectedVehicle.status}</Badge>
                <Badge variant={riskColors[selectedVehicle.risk] as any} size="lg" dot>Risk: {selectedVehicle.risk}</Badge>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="grid sm:grid-cols-2 lg:grid-cols-5 gap-4 mb-6">
              <div className="p-4 bg-background-elevated rounded-xl">
                <div className="text-caption text-text-muted mb-1">Fuel Level</div>
                <div className="text-display-sm font-bold text-text-primary">{selectedVehicle.fuel}%</div>
                <div className="h-2 bg-background rounded-full overflow-hidden mt-2">
                  <div className="h-full rounded-full" style={{ width: `${selectedVehicle.fuel}%`, backgroundColor: selectedVehicle.fuel < 20 ? "var(--color-danger)" : selectedVehicle.fuel < 50 ? "var(--color-warning)" : "var(--color-success)" }} />
                </div>
              </div>
              <div className="p-4 bg-background-elevated rounded-xl">
                <div className="text-caption text-text-muted mb-1">Engine Temp</div>
                <div className="text-display-sm font-bold text-text-primary">{selectedVehicle.engineTemp}°C</div>
                <div className="h-2 bg-background rounded-full overflow-hidden mt-2">
                  <div className="h-full rounded-full" style={{ width: `${Math.min(selectedVehicle.engineTemp / 120 * 100, 100)}%`, backgroundColor: selectedVehicle.engineTemp > 100 ? "var(--color-danger)" : selectedVehicle.engineTemp > 95 ? "var(--color-warning)" : "var(--color-success)" }} />
                </div>
              </div>
              <div className="p-4 bg-background-elevated rounded-xl">
                <div className="text-caption text-text-muted mb-1">Tire Pressure</div>
                <div className="text-display-sm font-bold text-text-primary">{selectedVehicle.tirePressure} PSI</div>
                <div className="h-2 bg-background rounded-full overflow-hidden mt-2">
                  <div className="h-full rounded-full" style={{ width: `${Math.min(selectedVehicle.tirePressure / 40 * 100, 100)}%`, backgroundColor: selectedVehicle.tirePressure < 28 ? "var(--color-danger)" : selectedVehicle.tirePressure < 32 ? "var(--color-warning)" : "var(--color-success)" }} />
                </div>
              </div>
              <div className="p-4 bg-background-elevated rounded-xl">
                <div className="text-caption text-text-muted mb-1">Mileage</div>
                <div className="text-display-sm font-bold text-text-primary">{(selectedVehicle.mileage / 1000).toFixed(1)}K km</div>
                <div className="text-caption text-text-muted mt-1">Last Service: {selectedVehicle.lastService}</div>
              </div>
              <div className="p-4 bg-background-elevated rounded-xl">
                <div className="text-caption text-text-muted mb-1">Compliance</div>
                <div className="text-display-sm font-bold text-text-primary">{selectedVehicle.compliance}%</div>
                <div className="h-2 bg-background rounded-full overflow-hidden mt-2">
                  <div className="h-full rounded-full" style={{ width: `${selectedVehicle.compliance}%`, backgroundColor: selectedVehicle.compliance > 80 ? "var(--color-success)" : selectedVehicle.compliance > 60 ? "var(--color-warning)" : "var(--color-danger)" }} />
                </div>
              </div>
            </div>

            <div className="grid sm:grid-cols-2 gap-6">
              <div>
                <h4 className="font-medium text-text-primary mb-3">Maintenance Schedule</h4>
                <div className="space-y-2">
                  {[
                    { item: "Oil Change", due: "2024-04-15", status: "Due Soon", color: "warning" },
                    { item: "Brake Inspection", due: "2024-05-01", status: "Scheduled", color: "info" },
                    { item: "Tire Rotation", due: "2024-04-20", status: "Due Soon", color: "warning" },
                    { item: "Full Service", due: "2024-06-15", status: "Planned", color: "success" },
                  ].map((m, i) => (
                    <div key={i} className="flex items-center justify-between p-3 bg-background-elevated rounded-xl">
                      <span className="text-body-sm text-text-secondary">{m.item}</span>
                      <div className="flex items-center gap-2">
                        <Badge variant={m.color as any} size="sm">{m.status}</Badge>
                        <span className="text-body-sm text-text-muted font-mono">{m.due}</span>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
              <div>
                <h4 className="font-medium text-text-primary mb-3">Recent Trips</h4>
                <div className="space-y-2">
                  {[
                    { route: "HWY-101-A → HWY-101-B", distance: "45 km", duration: "32 min", avgSpeed: 84, compliance: 92, date: "2024-03-15" },
                    { route: "Depot → HWY-101-A", distance: "12 km", duration: "15 min", avgSpeed: 48, compliance: 100, date: "2024-03-15" },
                    { route: "HWY-101-C → HWY-101-A", distance: "38 km", duration: "28 min", avgSpeed: 81, compliance: 78, date: "2024-03-14" },
                  ].map((t, i) => (
                    <div key={i} className="p-3 bg-background-elevated rounded-xl">
                      <div className="font-medium text-text-primary">{t.route}</div>
                      <div className="flex items-center gap-4 mt-1 text-body-sm text-text-secondary">
                        <span>{t.distance}</span>
                        <span>{t.duration}</span>
                        <span>Avg: {t.avgSpeed} km/h</span>
                        <Badge variant={t.compliance > 80 ? "success" : t.compliance > 60 ? "warning" : "danger"} size="xs">{t.compliance}% compliance</Badge>
                      </div>
                      <div className="text-caption text-text-muted mt-1">{t.date}</div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </CardContent>
        </Card>
      )}
    </div>
  );
}



