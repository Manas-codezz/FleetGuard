"use client";

import { DemoBoundary } from "@/components/dashboard/DemoWorkspace";
import { DemoOperations } from "@/components/dashboard/DemoOperationsViews";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  BarChart3,
  TrendingUp,
  TrendingDown,
  RefreshCw,
  Filter,
  Download,
  ExternalLink,
  Calendar,
  Clock,
  MapPin,
  Brain,
  Shield,
  Activity,
  Users,
  Truck,
  AlertTriangle,
  DollarSign,
  Award,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, BarChart, Bar, PieChart, Pie, Cell, AreaChart, Area, ComposedChart } from "recharts";

const timeRanges = [
  { value: "1h", label: "Last Hour" },
  { value: "24h", label: "Last 24 Hours" },
  { value: "7d", label: "Last 7 Days" },
  { value: "30d", label: "Last 30 Days" },
  { value: "90d", label: "Last 90 Days" },
];

const kpiData = [
  { label: "Total Trips", value: "12,847", change: "+12.3%", trend: "up", icon: Truck, color: "primary" },
  { label: "Distance Covered", value: "2.3M km", change: "+8.7%", trend: "up", icon: MapPin, color: "success" },
  { label: "Avg Compliance", value: "84.2%", change: "+2.1%", trend: "up", icon: Shield, color: "info" },
  { label: "Hazards Detected", value: "1,234", change: "-15.4%", trend: "down", icon: AlertTriangle, color: "danger" },
  { label: "Critical Incidents", value: "23", change: "-32.1%", trend: "down", icon: Activity, color: "danger" },
  { label: "Cost Savings", value: "$487K", change: "+24.5%", trend: "up", icon: DollarSign, color: "success" },
  { label: "V2V Messages", value: "4.2M", change: "+18.9%", trend: "up", icon: Brain, color: "warning" },
  { label: "Driver Score Avg", value: "87/100", change: "+3.2%", trend: "up", icon: Award, color: "primary" },
];

const tripTrend = [
  { period: "Week 1", trips: 2840, distance: 485, compliance: 81, incidents: 12 },
  { period: "Week 2", trips: 3120, distance: 532, compliance: 83, incidents: 8 },
  { period: "Week 3", trips: 2980, distance: 510, compliance: 85, incidents: 6 },
  { period: "Week 4", trips: 3450, distance: 598, compliance: 87, incidents: 4 },
  { period: "Week 5", trips: 3280, distance: 567, compliance: 86, incidents: 5 },
  { period: "Week 6", trips: 3610, distance: 623, compliance: 88, incidents: 3 },
  { period: "Week 7", trips: 3520, distance: 601, compliance: 87, incidents: 4 },
  { period: "Week 8", trips: 3780, distance: 645, compliance: 89, incidents: 2 },
];

const hazardTypes = [
  { type: "Pedestrian", count: 342, severity: "high" },
  { type: "Vehicle Stopped", count: 287, severity: "medium" },
  { type: "Debris", count: 198, severity: "high" },
  { type: "Weather", count: 156, severity: "medium" },
  { type: "Animal", count: 89, severity: "low" },
  { type: "Road Damage", count: 76, severity: "high" },
  { type: "Construction", count: 54, severity: "low" },
  { type: "Emergency Vehicle", count: 32, severity: "critical" },
];

const segmentPerformance = [
  { segment: "HWY-101-A", trips: 4250, avgSpeed: 78, compliance: 89, riskScore: 28, incidents: 8 },
  { segment: "HWY-101-B", trips: 3890, avgSpeed: 65, compliance: 82, riskScore: 42, incidents: 15 },
  { segment: "HWY-101-C", trips: 2980, avgSpeed: 72, compliance: 78, riskScore: 55, incidents: 22 },
  { segment: "HWY-101-D", trips: 1720, avgSpeed: 82, compliance: 91, riskScore: 18, incidents: 3 },
  { segment: "URBAN-01", trips: 1560, avgSpeed: 45, compliance: 75, riskScore: 62, incidents: 28 },
  { segment: "RURAL-02", trips: 980, avgSpeed: 88, compliance: 85, riskScore: 35, incidents: 11 },
];

const driverPerformance = [
  { driver: "Emma Wilson", vehicle: "RG-005", trips: 145, compliance: 98, score: 96, behavior: "Excellent" },
  { driver: "John Doe", vehicle: "RG-001", trips: 187, compliance: 95, score: 92, behavior: "Excellent" },
  { driver: "Lisa Anderson", vehicle: "RG-007", trips: 132, compliance: 78, score: 82, behavior: "Good" },
  { driver: "Mike Smith", vehicle: "RG-002", trips: 203, compliance: 72, score: 75, behavior: "Fair" },
  { driver: "Alex Chen", vehicle: "RG-004", trips: 98, compliance: 68, score: 70, behavior: "Fair" },
  { driver: "David Brown", vehicle: "RG-008", trips: 156, compliance: 55, score: 60, behavior: "Poor" },
  { driver: "Robert Taylor", vehicle: "RG-003", trips: 89, compliance: 45, score: 52, behavior: "Poor" },
];

export default function Analytics() {
  return <DemoBoundary demo={<DemoOperations view="analytics" />}><AnalyticsContent /></DemoBoundary>;
}

function AnalyticsContent() {
  const [timeRange, setTimeRange] = useState<string>("7d");
  const [metric, setMetric] = useState<string>("trips");

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-display-md font-bold text-text-primary">Analytics & Insights</h1>
          <p className="text-body-lg text-text-secondary mt-1">
            Fleet performance, safety metrics & operational intelligence
          </p>
        </div>
        <div className="flex flex-wrap items-center gap-3">
          <select
            value={timeRange}
            onChange={(e) => setTimeRange(e.target.value)}
            className="px-4 py-2 bg-background-elevated border border-border rounded-xl text-text-primary text-body-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent"
          >
            {timeRanges.map((r) => (
              <option key={r.value} value={r.value}>{r.label}</option>
            ))}
          </select>
          <Button variant="outline" iconLeft={<RefreshCw className="w-4 h-4" />}>Refresh</Button>
          <Button variant="outline" iconLeft={<Download className="w-4 h-4" />}>Export</Button>
        </div>
      </div>

      {/* KPI Grid */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-4 xl:grid-cols-8 gap-4">
        {kpiData.map((kpi) => (
          <Card key={kpi.label} variant="elevated" padding="md">
            <div className="flex items-start justify-between">
              <div>
                <div className="text-caption text-text-secondary mb-1">{kpi.label}</div>
                <div className="text-display-sm font-bold text-text-primary">{kpi.value}</div>
                <Badge variant={kpi.trend === "up" ? "success" : "danger"} size="xs" className="mt-1">
                  {kpi.trend === "up" ? <TrendingUp className="w-3 h-3" /> : <TrendingDown className="w-3 h-3" />} {kpi.change}
                </Badge>
              </div>
              <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", `bg-${kpi.color}/10`)}>
                <kpi.icon className={cn("w-5 h-5", `text-${kpi.color}-light`)} />
              </div>
            </div>
          </Card>
        ))}
      </div>

      {/* Main Charts */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Trip & Compliance Trend */}
        <Card variant="elevated" padding="lg" className="lg:col-span-2">
          <CardHeader>
            <div className="flex flex-wrap items-center justify-between gap-2">
              <CardTitle>Fleet Activity & Compliance Trend</CardTitle>
              <div className="flex flex-wrap items-center gap-2">
                <Button variant={metric === "trips" ? "primary" : "ghost"} size="sm" onClick={() => setMetric("trips")}>Trips</Button>
                <Button variant={metric === "compliance" ? "primary" : "ghost"} size="sm" onClick={() => setMetric("compliance")}>Compliance</Button>
                <Button variant={metric === "incidents" ? "primary" : "ghost"} size="sm" onClick={() => setMetric("incidents")}>Incidents</Button>
              </div>
            </div>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <ComposedChart data={tripTrend} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                  <XAxis dataKey="period" stroke="var(--color-text-muted)" fontSize={11} tick={{ fill: "var(--color-text-muted)" }} />
                  <YAxis yAxisId="left" stroke="var(--color-text-muted)" fontSize={11} tick={{ fill: "var(--color-text-muted)" }} domain={[0, 4000]} orientation="left" />
                  <YAxis yAxisId="right" stroke="var(--color-text-muted)" fontSize={11} tick={{ fill: "var(--color-text-muted)" }} domain={[0, 100]} orientation="right" />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--color-bg-elevated)",
                      border: "1px solid var(--color-border)",
                      borderRadius: "12px",
                    }}
                  />
                  <Line
                    yAxisId="left"
                    type="monotone"
                    dataKey="trips"
                    stroke="var(--color-primary)"
                    strokeWidth={2}
                    dot={false}
                    name="Trips"
                  />
                  <Bar
                    yAxisId="left"
                    dataKey="distance"
                    fill="var(--color-info)"
                    fillOpacity={0.3}
                    name="Distance (km)"
                    radius={[4, 4, 0, 0]}
                    maxBarSize={30}
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="compliance"
                    stroke="var(--color-success)"
                    strokeWidth={2}
                    dot={false}
                    name="Compliance %"
                  />
                  <Line
                    yAxisId="right"
                    type="monotone"
                    dataKey="incidents"
                    stroke="var(--color-danger)"
                    strokeWidth={2}
                    dot={false}
                    name="Incidents"
                    strokeDasharray="5 5"
                  />
                </ComposedChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Hazard Analysis & Segment Performance */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Hazard Distribution */}
        <Card variant="elevated" padding="lg">
          <CardHeader>
            <CardTitle>Hazard Type Distribution</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-80">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={hazardTypes.sort((a, b) => b.count - a.count)} layout="vertical" margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" horizontal={false} />
                  <XAxis type="number" stroke="var(--color-text-muted)" fontSize={11} tick={{ fill: "var(--color-text-muted)" }} />
                  <YAxis dataKey="type" type="category" stroke="var(--color-text-muted)" fontSize={11} tick={{ fill: "var(--color-text-muted)" }} width={120} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--color-bg-elevated)",
                      border: "1px solid var(--color-border)",
                      borderRadius: "12px",
                    }}
                    formatter={(value: number) => [`${value}`, "Count"]}
                  />
                  <Bar dataKey="count" radius={[0, 4, 4, 0]} maxBarSize={28}>
                    {hazardTypes.sort((a, b) => b.count - a.count).map((entry, index) => (
                      <Cell key={`cell-${index}`} fill={
                        entry.severity === "critical" ? "var(--color-danger)" :
                        entry.severity === "high" ? "var(--color-danger)" :
                        entry.severity === "medium" ? "var(--color-warning)" :
                        "var(--color-info)"
                      } />
                    ))}
                  </Bar>
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Segment Performance */}
        <Card variant="elevated" padding="lg">
          <CardHeader>
            <CardTitle>Road Segment Performance</CardTitle>
          </CardHeader>
          <CardContent className="p-0 max-h-[400px] overflow-y-auto">
            <div className="overflow-x-auto">
              <table className="w-full">
                <thead>
                  <tr className="border-b border-border bg-background-elevated/50 sticky top-0">
                    <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Segment</th>
                    <th className="px-6 py-3 text-center text-caption font-medium text-text-muted uppercase tracking-wider">Trips</th>
                    <th className="px-6 py-3 text-center text-caption font-medium text-text-muted uppercase tracking-wider">Avg Speed</th>
                    <th className="px-6 py-3 text-center text-caption font-medium text-text-muted uppercase tracking-wider">Compliance</th>
                    <th className="px-6 py-3 text-center text-caption font-medium text-text-muted uppercase tracking-wider">Risk Score</th>
                    <th className="px-6 py-3 text-center text-caption font-medium text-text-muted uppercase tracking-wider">Incidents</th>
                    <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Rating</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-border">
                  {segmentPerformance.map((seg) => (
                    <tr key={seg.segment} className="hover:bg-background-elevated/50 transition-colors">
                      <td className="px-6 py-4 font-mono text-text-primary">{seg.segment}</td>
                      <td className="px-6 py-4 text-center text-text-secondary">{seg.trips.toLocaleString()}</td>
                      <td className="px-6 py-4 text-center font-mono text-text-primary">{seg.avgSpeed} km/h</td>
                      <td className="px-6 py-4 text-center">
                        <div className="w-24 h-3 bg-background-elevated rounded-full overflow-hidden mx-auto">
                          <div className="h-full rounded-full" style={{ width: `${seg.compliance}%`, backgroundColor: seg.compliance > 80 ? "var(--color-success)" : seg.compliance > 60 ? "var(--color-warning)" : "var(--color-danger)" }} />
                        </div>
                      </td>
                      <td className="px-6 py-4 text-center">
                        <Badge variant={seg.riskScore < 30 ? "success" : seg.riskScore < 50 ? "warning" : "danger"} size="sm">{seg.riskScore}</Badge>
                      </td>
                      <td className="px-6 py-4 text-center text-text-secondary">{seg.incidents}</td>
                      <td className="px-6 py-4">
                        <div className="flex items-center gap-2">
                          <div className="flex">
                            {[1, 2, 3, 4, 5].map((star) => (
                              <span key={star} className={cn("text-lg", star <= Math.ceil((100 - seg.riskScore) / 20) ? "text-warning-light" : "text-text-muted/30")}>★</span>
                            ))}
                          </div>
                        </div>
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Driver Leaderboard & Cost Analysis */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Driver Leaderboard */}
        <Card variant="elevated" padding="lg">
          <CardHeader>
            <CardTitle>Driver Performance Leaderboard</CardTitle>
          </CardHeader>
          <CardContent className="p-0 max-h-[400px] overflow-y-auto">
            <div className="divide-y divide-border">
              {driverPerformance.map((driver, index) => (
                <div key={driver.driver} className="p-4 hover:bg-background-elevated/50 transition-colors flex items-center gap-4">
                  <div className={cn("w-8 h-8 rounded-full flex items-center justify-center font-bold text-text-primary flex-shrink-0", index < 3 ? "bg-warning/20 text-warning-light" : "bg-background-elevated")}>
                    {index + 1}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="font-medium text-text-primary">{driver.driver}</span>
                      <span className="font-mono text-text-muted">{driver.vehicle}</span>
                      <Badge variant={driver.behavior === "Excellent" ? "success" : driver.behavior === "Good" ? "primary" : driver.behavior === "Fair" ? "warning" : "danger"} size="xs">{driver.behavior}</Badge>
                    </div>
                    <div className="flex items-center gap-4 mt-1 text-body-sm text-text-secondary">
                      <span>{driver.trips} trips</span>
                      <span>Compliance: {driver.compliance}%</span>
                    </div>
                  </div>
                  <div className="text-right">
                    <div className="text-display-sm font-bold text-primary-light">{driver.score}</div>
                    <div className="text-caption text-text-muted">Score</div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>

        {/* Cost Savings Breakdown */}
        <Card variant="elevated" padding="lg">
          <CardHeader>
            <CardTitle>Estimated Cost Savings</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64 mb-6">
              <ResponsiveContainer width="100%" height="100%">
                <AreaChart data={[
                  { month: "Jan", fuel: 45, maintenance: 28, insurance: 12, incidents: 18 },
                  { month: "Feb", fuel: 42, maintenance: 25, insurance: 12, incidents: 15 },
                  { month: "Mar", fuel: 38, maintenance: 22, insurance: 11, incidents: 10 },
                  { month: "Apr", fuel: 35, maintenance: 20, insurance: 10, incidents: 8 },
                  { month: "May", fuel: 32, maintenance: 18, insurance: 10, incidents: 6 },
                  { month: "Jun", fuel: 30, maintenance: 17, insurance: 9, incidents: 5 },
                ]} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <defs>
                    <linearGradient id="fuelGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--color-primary)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="var(--color-primary)" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="maintGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--color-success)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="var(--color-success)" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="insurGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--color-warning)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="var(--color-warning)" stopOpacity={0} />
                    </linearGradient>
                    <linearGradient id="incidGradient" x1="0" y1="0" x2="0" y2="1">
                      <stop offset="5%" stopColor="var(--color-danger)" stopOpacity={0.3} />
                      <stop offset="95%" stopColor="var(--color-danger)" stopOpacity={0} />
                    </linearGradient>
                  </defs>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                  <XAxis dataKey="month" stroke="var(--color-text-muted)" fontSize={11} tick={{ fill: "var(--color-text-muted)" }} />
                  <YAxis stroke="var(--color-text-muted)" fontSize={11} tick={{ fill: "var(--color-text-muted)" }} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--color-bg-elevated)",
                      border: "1px solid var(--color-border)",
                      borderRadius: "12px",
                    }}
                    formatter={(value: number) => [`$${value}K`, "Savings"]}
                  />
                  <Area type="monotone" dataKey="fuel" stroke="var(--color-primary)" fillOpacity={1} fill="url(#fuelGradient)" name="Fuel" />
                  <Area type="monotone" dataKey="maintenance" stroke="var(--color-success)" fillOpacity={1} fill="url(#maintGradient)" name="Maintenance" />
                  <Area type="monotone" dataKey="insurance" stroke="var(--color-warning)" fillOpacity={1} fill="url(#insurGradient)" name="Insurance" />
                  <Area type="monotone" dataKey="incidents" stroke="var(--color-danger)" fillOpacity={1} fill="url(#incidGradient)" name="Incidents" />
                </AreaChart>
              </ResponsiveContainer>
            </div>

            <div className="grid sm:grid-cols-2 gap-4">
              {[
                { label: "Fuel Optimization", value: "$187K", change: "+23%", icon: TrendingUp, color: "primary" },
                { label: "Reduced Maintenance", value: "$124K", change: "+18%", icon: TrendingUp, color: "success" },
                { label: "Insurance Premiums", value: "$89K", change: "+15%", icon: TrendingUp, color: "warning" },
                { label: "Incident Prevention", value: "$87K", change: "+42%", icon: TrendingUp, color: "danger" },
              ].map((saving) => (
                <div key={saving.label} className="p-4 bg-background-elevated rounded-xl">
                  <div className="flex items-center justify-between">
                    <div>
                      <div className="text-caption text-text-muted mb-1">{saving.label}</div>
                      <div className="text-display-xs font-bold text-text-primary">{saving.value}</div>
                    </div>
                    <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", `bg-${saving.color}/10`)}>
                      <saving.icon className={cn("w-5 h-5", `text-${saving.color}-light`)} />
                    </div>
                  </div>
                  <Badge variant="success" size="xs" className="mt-2">{saving.change} vs baseline</Badge>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* ROI Summary */}
      <Card variant="elevated" padding="lg">
        <CardHeader>
          <CardTitle>ROI Summary</CardTitle>
        </CardHeader>
        <CardContent>
          <div className="grid sm:grid-cols-3 lg:grid-cols-6 gap-6">
            {[
              { label: "System Investment", value: "$2.1M", icon: DollarSign, color: "primary" },
              { label: "Annual Savings", value: "$487K", icon: TrendingUp, color: "success" },
              { label: "Payback Period", value: "4.3 years", icon: Clock, color: "info" },
              { label: "ROI (Year 1)", value: "23%", icon: Award, color: "warning" },
              { label: "NPV (5 Years)", value: "$1.8M", icon: TrendingUp, color: "success" },
              { label: "Lives Saved Est.", value: "12-18", icon: Shield, color: "danger" },
            ].map((roi) => (
              <div key={roi.label} className="text-center p-4 bg-background-elevated rounded-xl">
                <div className={cn("w-12 h-12 rounded-xl flex items-center justify-center mx-auto mb-3", `bg-${roi.color}/10`)}>
                  <roi.icon className={cn("w-6 h-6", `text-${roi.color}-light`)} />
                </div>
                <div className="text-display-sm font-bold text-text-primary">{roi.value}</div>
                <div className="text-caption text-text-secondary mt-1">{roi.label}</div>
              </div>
            ))}
          </div>
        </CardContent>
      </Card>
    </div>
  );
}



