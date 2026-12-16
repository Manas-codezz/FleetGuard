"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import {
  Gauge,
  Video,
  MapPin,
  Brain,
  Wifi,
  Shield,
  TrendingUp,
  TrendingDown,
  AlertTriangle,
  CheckCircle,
  Clock,
  Users,
  Truck,
  Activity,
  ExternalLink,
} from "lucide-react";
import { cn } from "@/lib/utils";

const stats = [
  {
    title: "Active Vehicles",
    value: "24",
    change: "+3",
    changeType: "up",
    icon: Truck,
    color: "primary",
    description: "12 drivers, 8 fleet, 4 authority",
  },
  {
    title: "Active Hazards",
    value: "18",
    change: "-2",
    changeType: "down",
    icon: AlertTriangle,
    color: "danger",
    description: "5 critical, 8 high, 5 medium",
  },
  {
    title: "Avg Risk Score",
    value: "34",
    change: "-5",
    changeType: "down",
    icon: Brain,
    color: "success",
    description: "System-wide risk level: Safe",
  },
  {
    title: "V2V Messages/min",
    value: "1,247",
    change: "+12%",
    changeType: "up",
    icon: Wifi,
    color: "warning",
    description: "Mesh network healthy",
  },
];

const quickActions = [
  { title: "View Live Map", description: "Real-time hazard & vehicle positions", icon: MapPin, href: "/dashboard/map", color: "primary" },
  { title: "Speed Intelligence", description: "Advisory speeds & curve warnings", icon: Gauge, href: "/dashboard/speed", color: "success" },
  { title: "Hazard Detection", description: "AI camera feeds & alerts", icon: Video, href: "/dashboard/hazards", color: "danger" },
  { title: "Risk Assessment", description: "Unified risk scores & factors", icon: Brain, href: "/dashboard/risk", color: "warning" },
  { title: "V2V Communication", description: "Vehicle mesh network status", icon: Wifi, href: "/dashboard/v2v", color: "info" },
  { title: "Fleet Overview", description: "Vehicle health & driver behavior", icon: Truck, href: "/dashboard/fleet", color: "primary" },
];

const recentAlerts = [
  { id: 1, type: "Speed Violation", severity: "high", message: "Vehicle RG-007 exceeded advisory speed by 23 km/h on Curve #442", time: "2 min ago", vehicle: "RG-007" },
  { id: 2, type: "Hazard Detected", severity: "critical", message: "Pedestrian crossing detected at km 45.2 - Highway 101", time: "5 min ago", vehicle: "RG-012" },
  { id: 3, type: "V2V Emergency", severity: "critical", message: "Emergency brake broadcast from RG-003 - 3 vehicles alerted", time: "8 min ago", vehicle: "RG-003" },
  { id: 4, type: "Curve Warning", severity: "medium", message: "Sharp curve ahead (R=85m) - Advisory speed: 45 km/h", time: "12 min ago", vehicle: "RG-019" },
  { id: 5, type: "Weather Alert", severity: "low", message: "Heavy rain detected on segment HWY-101-A - Visibility reduced to 200m", time: "15 min ago", vehicle: "System" },
];

const vehicleStatus = [
  { id: "RG-001", type: "Car", status: "Active", speed: 87, location: "HWY-101-A km 12.3", risk: "safe", lastUpdate: "10s ago" },
  { id: "RG-002", type: "Truck", status: "Active", speed: 65, location: "HWY-101-B km 8.7", risk: "caution", lastUpdate: "5s ago" },
  { id: "RG-003", type: "Car", status: "Emergency", speed: 0, location: "HWY-101-A km 45.2", risk: "danger", lastUpdate: "2s ago" },
  { id: "RG-004", type: "Motorcycle", status: "Active", speed: 95, location: "HWY-101-C km 3.1", risk: "warning", lastUpdate: "8s ago" },
  { id: "RG-005", type: "Car", status: "Active", speed: 72, location: "HWY-101-B km 15.4", risk: "safe", lastUpdate: "3s ago" },
  { id: "RG-006", type: "Truck", status: "Maintenance", speed: 0, location: "Depot", risk: "safe", lastUpdate: "1h ago" },
];

export default function DashboardOverview() {
  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-display-md font-bold text-text-primary">Dashboard Overview</h1>
          <p className="text-body-lg text-text-secondary mt-1">
            Real-time monitoring of vehicle fleet, hazards, and road intelligence
          </p>
        </div>
        <div className="flex items-center gap-3">
          <Badge variant="success" dot size="lg">System Online</Badge>
          <Badge variant="primary" size="md">Simulated Data</Badge>
        </div>
      </div>

      {/* Stats Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 gap-6">
        {stats.map((stat) => (
          <Card key={stat.title} variant="elevated" padding="lg" className="relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-current to-transparent opacity-20" style={{ backgroundColor: `var(--color-${stat.color})` }} />
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", `bg-${stat.color}/10`)}>
                  <stat.icon className={cn("w-5 h-5", `text-${stat.color}-light`)} />
                </div>
                <Badge variant={stat.color as any} size="sm">{stat.changeType === "up" ? "↑" : "↓"} {stat.change}</Badge>
              </div>
              <CardTitle className="text-body-md text-text-secondary">{stat.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="flex items-end justify-between">
                <div>
                  <div className="text-display-lg font-bold text-text-primary">{stat.value}</div>
                  <p className="text-body-sm text-text-secondary mt-1">{stat.description}</p>
                </div>
                <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center", `bg-${stat.color}/10`)}>
                  <TrendingUp className={cn("w-6 h-6", `text-${stat.color}-light`)} />
                </div>
              </div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Main Content Grid */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Left Column - Alerts & Vehicles */}
        <div className="lg:col-span-2 space-y-6">
          {/* Recent Alerts */}
          <Card variant="elevated" padding="none">
            <CardHeader className="p-6 border-b border-border">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Recent Alerts</CardTitle>
                  <p className="text-body-sm text-text-secondary mt-1">Live safety notifications across the network</p>
                </div>
                <Button variant="ghost" size="sm" iconRight={<ExternalLink className="w-4 h-4" />}>
                  View All
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="divide-y divide-border">
                {recentAlerts.map((alert) => (
                  <div key={alert.id} className="p-4 hover:bg-background-elevated/50 transition-colors flex flex-col sm:flex-row sm:items-center gap-4">
                    <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0", `bg-${alert.severity}/10`)}>
                      {alert.severity === "critical" && <AlertTriangle className={cn("w-5 h-5", `text-${alert.severity}-light`)} />}
                      {alert.severity === "high" && <Shield className={cn("w-5 h-5", `text-${alert.severity}-light`)} />}
                      {alert.severity === "medium" && <Activity className={cn("w-5 h-5", `text-${alert.severity}-light`)} />}
                      {alert.severity === "low" && <Clock className={cn("w-5 h-5", `text-${alert.severity}-light`)} />}
                    </div>
                    <div className="flex-1 min-w-0">
                      <div className="flex items-center gap-2">
                        <Badge variant={alert.severity as any} size="sm">{alert.type}</Badge>
                        <span className="font-medium text-text-primary">{alert.message}</span>
                      </div>
                      <div className="flex items-center gap-3 mt-1 text-body-sm text-text-muted">
                        <span className="flex items-center gap-1">
                          <Clock className="w-3.5 h-3.5" />
                          {alert.time}
                        </span>
                        <span className="flex items-center gap-1">
                          <Truck className="w-3.5 h-3.5" />
                          {alert.vehicle}
                        </span>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            </CardContent>
          </Card>

          {/* Vehicle Status */}
          <Card variant="elevated" padding="none">
            <CardHeader className="p-6 border-b border-border">
              <div className="flex items-center justify-between">
                <div>
                  <CardTitle>Vehicle Fleet Status</CardTitle>
                  <p className="text-body-sm text-text-secondary mt-1">Real-time telemetry from all connected vehicles</p>
                </div>
                <Button variant="ghost" size="sm" iconRight={<ExternalLink className="w-4 h-4" />}>
                  View Fleet
                </Button>
              </div>
            </CardHeader>
            <CardContent className="p-0">
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border bg-background-elevated/50">
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Vehicle</th>
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Type</th>
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Status</th>
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Speed</th>
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Risk</th>
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Location</th>
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Updated</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {vehicleStatus.map((vehicle) => (
                      <tr key={vehicle.id} className="hover:bg-background-elevated/50 transition-colors">
                        <td className="px-6 py-4 font-medium text-text-primary">{vehicle.id}</td>
                        <td className="px-6 py-4 text-text-secondary">{vehicle.type}</td>
                        <td className="px-6 py-4">
                          <Badge variant={
                            vehicle.status === "Active" ? "success" :
                            vehicle.status === "Emergency" ? "danger" :
                            vehicle.status === "Maintenance" ? "warning" : "neutral"
                          } size="sm">{vehicle.status}</Badge>
                        </td>
                        <td className="px-6 py-4 font-mono text-text-primary">{vehicle.speed} km/h</td>
                        <td className="px-6 py-4">
                          <Badge variant={vehicle.risk as any} size="sm" dot>
                            {vehicle.risk.charAt(0).toUpperCase() + vehicle.risk.slice(1)}
                          </Badge>
                        </td>
                        <td className="px-6 py-4 text-text-secondary max-w-xs truncate">{vehicle.location}</td>
                        <td className="px-6 py-4 text-text-muted">{vehicle.lastUpdate}</td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            </CardContent>
          </Card>
        </div>

        {/* Right Column - Quick Actions & System Health */}
        <div className="space-y-6">
          {/* Quick Actions */}
          <Card variant="elevated" padding="lg">
            <CardHeader>
              <CardTitle>Quick Actions</CardTitle>
            </CardHeader>
            <CardContent className="space-y-3">
              {quickActions.map((action) => (
                <Button
                  key={action.title}
                  variant="outline"
                  className="w-full justify-start gap-3 hover:border-current hover:bg-current/5"
                  style={{ borderColor: `var(--color-${action.color})`, color: `var(--color-${action.color})` }}
                  asChild
                >
                  <a href={action.href}>
                    <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center flex-shrink-0", `bg-${action.color}/10`)}>
                      <action.icon className={cn("w-5 h-5", `text-${action.color}-light`)} />
                    </div>
                    <div className="text-left">
                      <div className="font-medium text-text-primary">{action.title}</div>
                      <div className="text-body-sm text-text-secondary">{action.description}</div>
                    </div>
                    <ExternalLink className="w-5 h-5 text-text-muted ml-auto" />
                  </a>
                </Button>
              ))}
            </CardContent>
          </Card>

          {/* System Health */}
          <Card variant="elevated" padding="lg">
            <CardHeader>
              <CardTitle>System Health</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-body-sm font-medium text-text-secondary">API Latency</span>
                  <span className="text-body-sm font-mono text-success-light">42ms</span>
                </div>
                <div className="h-2 bg-background-elevated rounded-full overflow-hidden">
                  <div className="h-full bg-success rounded-full" style={{ width: "15%" }} />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-body-sm font-medium text-text-secondary">WebSocket Connections</span>
                  <span className="text-body-sm font-mono text-primary-light">24/24</span>
                </div>
                <div className="h-2 bg-background-elevated rounded-full overflow-hidden">
                  <div className="h-full bg-primary rounded-full" style={{ width: "100%" }} />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-body-sm font-medium text-text-secondary">AI Detection Pipeline</span>
                  <span className="text-body-sm font-mono text-warning-light">Operational</span>
                </div>
                <div className="h-2 bg-background-elevated rounded-full overflow-hidden">
                  <div className="h-full bg-warning rounded-full" style={{ width: "85%" }} />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-body-sm font-medium text-text-secondary">V2V Mesh Network</span>
                  <span className="text-body-sm font-mono text-success-light">Healthy</span>
                </div>
                <div className="h-2 bg-background-elevated rounded-full overflow-hidden">
                  <div className="h-full bg-success rounded-full" style={{ width: "95%" }} />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-body-sm font-medium text-text-secondary">Database</span>
                  <span className="text-body-sm font-mono text-success-light">Connected</span>
                </div>
                <div className="h-2 bg-background-elevated rounded-full overflow-hidden">
                  <div className="h-full bg-success rounded-full" style={{ width: "100%" }} />
                </div>
              </div>
              <div>
                <div className="flex items-center justify-between mb-2">
                  <span className="text-body-sm font-medium text-text-secondary">Redis Cache</span>
                  <span className="text-body-sm font-mono text-success-light">Connected</span>
                </div>
                <div className="h-2 bg-background-elevated rounded-full overflow-hidden">
                  <div className="h-full bg-success rounded-full" style={{ width: "100%" }} />
                </div>
              </div>
            </CardContent>
          </Card>

          {/* Build Progress */}
          <Card variant="elevated" padding="lg">
            <CardHeader>
              <CardTitle>Build Progress</CardTitle>
            </CardHeader>
            <CardContent className="space-y-4">
              {[
                { name: "Build 1: Foundation", progress: 100, color: "success" },
                { name: "Build 2: Speed Intelligence", progress: 75, color: "primary" },
                { name: "Build 3: AI Detection", progress: 30, color: "danger" },
                { name: "Build 4: Authority Dashboard", progress: 10, color: "warning" },
                { name: "Build 5: V2V Integration", progress: 0, color: "neutral" },
              ].map((build) => (
                <div key={build.name}>
                  <div className="flex items-center justify-between mb-1">
                    <span className="text-body-sm font-medium text-text-primary">{build.name}</span>
                    <span className="text-body-sm font-mono text-text-secondary">{build.progress}%</span>
                  </div>
                  <div className="h-2 bg-background-elevated rounded-full overflow-hidden">
                    <div
                      className={cn("h-full rounded-full transition-all duration-500", `bg-${build.color}`)}
                      style={{ width: `${build.progress}%` }}
                    />
                  </div>
                </div>
              ))}
            </CardContent>
          </Card>
        </div>
      </div>
    </div>
  );
}



