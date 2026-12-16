"use client";

import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import {
  Wifi,
  Truck,
  AlertTriangle,
  Send,
  Inbox,
  RefreshCw,
  Filter,
  Download,
  ExternalLink,
  ChevronLeft,
  ChevronRight,
  Activity,
  Shield,
  Zap,
  MessageSquare,
  Network,
} from "lucide-react";
import { cn } from "@/lib/utils";
import { useState } from "react";
import { ResponsiveContainer, LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, BarChart, Bar, PieChart, Pie, Cell } from "recharts";

const v2vMessages = [
  { id: "V2V-001", type: "Emergency Brake", severity: "critical", from: "RG-003", to: "Broadcast", content: "Emergency braking initiated - deceleration 8.5 m/s²", timestamp: "2 sec ago", latency: 12, hops: 1, status: "Delivered", protocol: "ESP-NOW" },
  { id: "V2V-002", type: "Hazard Warning", severity: "high", from: "RG-012", to: "RG-007, RG-019, RG-004", content: "Pedestrian detected at HWY-101-A km 45.2", timestamp: "5 sec ago", latency: 18, hops: 2, status: "Delivered", protocol: "ESP-NOW" },
  { id: "V2V-003", type: "Speed Advisory", severity: "medium", from: "RSU-101A", to: "RG-001, RG-005", content: "Advisory speed 65 km/h for Curve #442", timestamp: "12 sec ago", latency: 8, hops: 1, status: "Delivered", protocol: "WiFi-Direct" },
  { id: "V2V-004", type: "Cooperative Awareness", severity: "low", from: "RG-002", to: "Neighbors", content: "Position: 37.7849,-122.4094 | Speed: 65 km/h | Heading: 180°", timestamp: "100 ms ago", latency: 3, hops: 1, status: "Delivered", protocol: "ESP-NOW" },
  { id: "V2V-005", type: "Decentralized Env Notification", severity: "high", from: "RG-019", to: "Broadcast", content: "Heavy rain detected - visibility 200m", timestamp: "30 sec ago", latency: 22, hops: 3, status: "Delivered", protocol: "ESP-NOW" },
  { id: "V2V-006", type: "Intersection Collision Warning", severity: "critical", from: "RSU-101B", to: "RG-008, RG-014", content: "Potential conflict at HWY-101-B km 5.6", timestamp: "45 sec ago", latency: 15, hops: 1, status: "Delivered", protocol: "WiFi-Direct" },
  { id: "V2V-007", type: "Road Works Warning", severity: "medium", from: "Authority", to: "Zone Vehicles", content: "Lane closure HWY-101-C km 33.1 22:00-06:00", timestamp: "2 min ago", latency: 35, hops: 2, status: "Delivered", protocol: "LTE-V2X" },
  { id: "V2V-008", type: "Vehicle Health", severity: "low", from: "RG-005", to: "Fleet Manager", content: "Tire pressure low - front left 28 PSI", timestamp: "5 min ago", latency: 120, hops: 4, status: "Delivered", protocol: "LTE-V2X" },
];

const meshNodes = [
  { id: "RG-001", type: "Vehicle", status: "Online", connections: 4, throughput: 2.3, latency: 8 },
  { id: "RG-002", type: "Vehicle", status: "Online", connections: 3, throughput: 1.8, latency: 12 },
  { id: "RG-003", type: "Vehicle", status: "Emergency", connections: 5, throughput: 3.1, latency: 5 },
  { id: "RG-004", type: "Vehicle", status: "Online", connections: 2, throughput: 1.2, latency: 15 },
  { id: "RG-005", type: "Vehicle", status: "Online", connections: 3, throughput: 2.0, latency: 10 },
  { id: "RSU-101A", type: "RSU", status: "Online", connections: 8, throughput: 5.2, latency: 3 },
  { id: "RSU-101B", type: "RSU", status: "Online", connections: 6, throughput: 4.1, latency: 4 },
  { id: "RSU-101C", type: "RSU", status: "Maintenance", connections: 0, throughput: 0, latency: 0 },
];

const severityColors: Record<string, string> = {
  critical: "danger",
  high: "danger",
  medium: "warning",
  low: "info",
};

const typeIcons: Record<string, any> = {
  "Emergency Brake": AlertTriangle,
  "Hazard Warning": AlertTriangle,
  "Speed Advisory": Wifi,
  "Cooperative Awareness": Activity,
  "Decentralized Env Notification": Zap,
  "Intersection Collision Warning": Shield,
  "Road Works Warning": Truck,
  "Vehicle Health": Truck,
};

export default function V2VCommunication() {
  const [filterType, setFilterType] = useState<string>("all");
  const [filterSeverity, setFilterSeverity] = useState<string>("all");
  const [search, setSearch] = useState("");
  const [page, setPage] = useState(1);
  const [autoRefresh, setAutoRefresh] = useState(true);
  const pageSize = 6;

  const filtered = v2vMessages
    .filter((m) => filterType === "all" || m.type === filterType)
    .filter((m) => filterSeverity === "all" || m.severity === filterSeverity)
    .filter((m) => m.id.toLowerCase().includes(search.toLowerCase()) || m.content.toLowerCase().includes(search.toLowerCase()) || m.from.toLowerCase().includes(search.toLowerCase()));

  const paginated = filtered.slice((page - 1) * pageSize, page * pageSize);
  const totalPages = Math.ceil(filtered.length / pageSize);

  const messageTypes = [...new Set(v2vMessages.map((m) => m.type))];

  const protocolStats = [
    { name: "ESP-NOW", value: v2vMessages.filter((m) => m.protocol === "ESP-NOW").length, color: "var(--color-primary)" },
    { name: "WiFi-Direct", value: v2vMessages.filter((m) => m.protocol === "WiFi-Direct").length, color: "var(--color-success)" },
    { name: "LTE-V2X", value: v2vMessages.filter((m) => m.protocol === "LTE-V2X").length, color: "var(--color-warning)" },
  ];

  const latencyData = [
    { time: "00:00", espnow: 12, wifi: 18, lte: 45 },
    { time: "02:00", espnow: 10, wifi: 15, lte: 40 },
    { time: "04:00", espnow: 8, wifi: 12, lte: 35 },
    { time: "06:00", espnow: 15, wifi: 22, lte: 55 },
    { time: "08:00", espnow: 18, wifi: 28, lte: 65 },
    { time: "10:00", espnow: 16, wifi: 25, lte: 60 },
    { time: "12:00", espnow: 14, wifi: 20, lte: 50 },
    { time: "14:00", espnow: 13, wifi: 19, lte: 48 },
    { time: "16:00", espnow: 17, wifi: 24, lte: 58 },
    { time: "18:00", espnow: 19, wifi: 26, lte: 62 },
    { time: "20:00", espnow: 15, wifi: 21, lte: 52 },
    { time: "22:00", espnow: 11, wifi: 16, lte: 42 },
  ];

  const throughputData = [
    { time: "00:00", value: 2.1 },
    { time: "02:00", value: 1.8 },
    { time: "04:00", value: 1.5 },
    { time: "06:00", value: 2.8 },
    { time: "08:00", value: 3.5 },
    { time: "10:00", value: 3.2 },
    { time: "12:00", value: 3.0 },
    { time: "14:00", value: 2.9 },
    { time: "16:00", value: 3.4 },
    { time: "18:00", value: 3.8 },
    { time: "20:00", value: 3.1 },
    { time: "22:00", value: 2.4 },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-display-md font-bold text-text-primary">V2V Communication</h1>
          <p className="text-body-lg text-text-secondary mt-1">
            Vehicle-to-vehicle mesh network monitoring & message analysis
          </p>
        </div>
        <div className="flex items-center gap-3">
          <label className="flex items-center gap-2 cursor-pointer text-body-sm text-text-secondary">
            <input type="checkbox" checked={autoRefresh} onChange={(e) => setAutoRefresh(e.target.checked)} className="w-4 h-4 accent-primary" />
            Auto-refresh
          </label>
          <Button variant="outline" iconLeft={<RefreshCw className="w-4 h-4" />}>Refresh</Button>
          <Button variant="outline" iconLeft={<Download className="w-4 h-4" />}>Export</Button>
        </div>
      </div>

      {/* Summary Stats */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-6 gap-4">
        <Card variant="elevated" padding="md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Wifi className="w-5 h-5 text-primary-light" />
            </div>
            <div>
              <div className="text-display-sm font-bold text-text-primary">{v2vMessages.length}</div>
              <div className="text-caption text-text-secondary">Messages (1h)</div>
            </div>
          </div>
        </Card>
        <Card variant="elevated" padding="md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-success/10 flex items-center justify-center">
              <Shield className="w-5 h-5 text-success-light" />
            </div>
            <div>
              <div className="text-display-sm font-bold text-success-light">
                {Math.round(v2vMessages.filter((m) => m.status === "Delivered").length / v2vMessages.length * 100)}%
              </div>
              <div className="text-caption text-text-secondary">Delivery Rate</div>
            </div>
          </div>
        </Card>
        <Card variant="elevated" padding="md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-info/10 flex items-center justify-center">
              <Zap className="w-5 h-5 text-info-light" />
            </div>
            <div>
              <div className="text-display-sm font-bold text-text-primary">
                {Math.round(v2vMessages.reduce((sum, m) => sum + m.latency, 0) / v2vMessages.length)}ms
              </div>
              <div className="text-caption text-text-secondary">Avg Latency</div>
            </div>
          </div>
        </Card>
        <Card variant="elevated" padding="md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-warning/10 flex items-center justify-center">
              <Network className="w-5 h-5 text-warning-light" />
            </div>
            <div>
              <div className="text-display-sm font-bold text-text-primary">
                {meshNodes.filter((n) => n.status === "Online").length}/{meshNodes.length}
              </div>
              <div className="text-caption text-text-secondary">Nodes Online</div>
            </div>
          </div>
        </Card>
        <Card variant="elevated" padding="md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-primary/10 flex items-center justify-center">
              <Send className="w-5 h-5 text-primary-light" />
            </div>
            <div>
              <div className="text-display-sm font-bold text-text-primary">1,247</div>
              <div className="text-caption text-text-secondary">Msg/min (peak)</div>
            </div>
          </div>
        </Card>
        <Card variant="elevated" padding="md">
          <div className="flex items-center gap-3">
            <div className="w-10 h-10 rounded-xl bg-danger/10 flex items-center justify-center">
              <AlertTriangle className="w-5 h-5 text-danger-light" />
            </div>
            <div>
              <div className="text-display-sm font-bold text-danger-light">
                {v2vMessages.filter((m) => m.severity === "critical").length}
              </div>
              <div className="text-caption text-text-secondary">Critical Alerts</div>
            </div>
          </div>
        </Card>
      </div>

      {/* Charts Row */}
      <div className="grid lg:grid-cols-3 gap-6">
        {/* Latency Trend */}
        <Card variant="elevated" padding="lg" className="lg:col-span-2">
          <CardHeader>
            <CardTitle>Protocol Latency (24h)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <LineChart data={latencyData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" vertical={false} />
                  <XAxis dataKey="time" stroke="var(--color-text-muted)" fontSize={11} tick={{ fill: "var(--color-text-muted)" }} />
                  <YAxis stroke="var(--color-text-muted)" fontSize={11} tick={{ fill: "var(--color-text-muted)" }} domain={[0, 80]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--color-bg-elevated)",
                      border: "1px solid var(--color-border)",
                      borderRadius: "12px",
                    }}
                  />
                  <Line type="monotone" dataKey="espnow" stroke="var(--color-primary)" strokeWidth={2} dot={false} name="ESP-NOW" />
                  <Line type="monotone" dataKey="wifi" stroke="var(--color-success)" strokeWidth={2} dot={false} name="WiFi-Direct" />
                  <Line type="monotone" dataKey="lte" stroke="var(--color-warning)" strokeWidth={2} dot={false} name="LTE-V2X" />
                </LineChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Protocol Distribution */}
        <Card variant="elevated" padding="lg">
          <CardHeader>
            <CardTitle>Message Protocol Mix</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64 flex items-center justify-center">
              <ResponsiveContainer width="240" height="240">
                <PieChart>
                  <Pie
                    data={protocolStats}
                    cx="50%"
                    cy="50%"
                    innerRadius={60}
                    outerRadius={90}
                    paddingAngle={3}
                    dataKey="value"
                    label={({ name, percent }) => `${name} ${(percent * 100).toFixed(0)}%`}
                    labelLine={false}
                  >
                    {protocolStats.map((entry, index) => (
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

      {/* Throughput & Mesh Nodes */}
      <div className="grid lg:grid-cols-2 gap-6">
        {/* Throughput */}
        <Card variant="elevated" padding="lg">
          <CardHeader>
            <CardTitle>Network Throughput (Mbps)</CardTitle>
          </CardHeader>
          <CardContent>
            <div className="h-64">
              <ResponsiveContainer width="100%" height="100%">
                <BarChart data={throughputData} margin={{ top: 10, right: 10, left: 0, bottom: 0 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="var(--color-border)" horizontal={false} />
                  <XAxis dataKey="time" stroke="var(--color-text-muted)" fontSize={11} tick={{ fill: "var(--color-text-muted)" }} />
                  <YAxis stroke="var(--color-text-muted)" fontSize={11} tick={{ fill: "var(--color-text-muted)" }} domain={[0, 5]} />
                  <Tooltip
                    contentStyle={{
                      backgroundColor: "var(--color-bg-elevated)",
                      border: "1px solid var(--color-border)",
                      borderRadius: "12px",
                    }}
                    formatter={(value: number) => [`${value} Mbps`, "Throughput"]}
                  />
                  <Bar dataKey="value" fill="var(--color-primary)" radius={[4, 4, 0, 0]} maxBarSize={24} />
                </BarChart>
              </ResponsiveContainer>
            </div>
          </CardContent>
        </Card>

        {/* Mesh Nodes */}
        <Card variant="elevated" padding="lg">
          <CardHeader>
            <div className="flex items-center justify-between">
              <CardTitle>Mesh Nodes</CardTitle>
              <Badge variant="primary" size="sm">{meshNodes.filter((n) => n.status === "Online").length} Online</Badge>
            </div>
          </CardHeader>
          <CardContent className="p-0 max-h-96 overflow-y-auto">
            <div className="divide-y divide-border">
              {meshNodes.map((node) => (
                <div key={node.id} className="p-4 hover:bg-background-elevated/50 transition-colors">
                  <div className="flex items-center justify-between mb-2">
                    <div className="flex items-center gap-3">
                      <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", node.type === "RSU" ? "bg-primary/10" : "bg-success/10")}>
                        {node.type === "RSU" ? <Network className="w-5 h-5 text-primary-light" /> : <Truck className="w-5 h-5 text-success-light" />}
                      </div>
                      <div>
                        <div className="font-mono font-medium text-text-primary">{node.id}</div>
                        <div className="text-caption text-text-secondary">{node.type}</div>
                      </div>
                    </div>
                    <Badge variant={node.status === "Online" ? "success" : "warning"} size="sm" dot>{node.status}</Badge>
                  </div>
                  <div className="grid grid-cols-3 gap-4 text-center">
                    <div className="p-2 bg-background-elevated rounded-xl">
                      <div className="font-mono font-bold text-text-primary">{node.connections}</div>
                      <div className="text-caption text-text-muted">Connections</div>
                    </div>
                    <div className="p-2 bg-background-elevated rounded-xl">
                      <div className="font-mono font-bold text-text-primary">{node.throughput} Mbps</div>
                      <div className="text-caption text-text-muted">Throughput</div>
                    </div>
                    <div className="p-2 bg-background-elevated rounded-xl">
                      <div className="font-mono font-bold text-text-primary">{node.latency}ms</div>
                      <div className="text-caption text-text-muted">Latency</div>
                    </div>
                  </div>
                </div>
              ))}
            </div>
          </CardContent>
        </Card>
      </div>

      {/* Message Log */}
      <Card variant="elevated" padding="none">
        <CardHeader className="p-4 border-b border-border">
          <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
            <div>
              <CardTitle className="text-body-lg">Message Log</CardTitle>
              <p className="text-body-sm text-text-secondary mt-1">{filtered.length} messages • Page {page} of {totalPages}</p>
            </div>
            <div className="flex items-center gap-3 flex-wrap">
              <Input
                placeholder="Search messages..."
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                iconLeft={<Filter className="w-4 h-4" />}
                className="max-w-xs"
              />
              <select
                value={filterType}
                onChange={(e) => setFilterType(e.target.value)}
                className="px-4 py-2 bg-background-elevated border border-border rounded-xl text-text-primary text-body-sm focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent min-w-[180px]"
              >
                <option value="all">All Types</option>
                {messageTypes.map((t) => (
                  <option key={t} value={t}>{t}</option>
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
            </div>
          </div>
        </CardHeader>
        <CardContent className="p-0">
          <div className="overflow-x-auto">
            <table className="w-full">
              <thead>
                <tr className="border-b border-border bg-background-elevated/50">
                  <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Time</th>
                  <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">ID</th>
                  <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Type</th>
                  <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Severity</th>
                  <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">From → To</th>
                  <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Content</th>
                  <th className="px-6 py-3 text-center text-caption font-medium text-text-muted uppercase tracking-wider">Latency</th>
                  <th className="px-6 py-3 text-center text-caption font-medium text-text-muted uppercase tracking-wider">Hops</th>
                  <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Protocol</th>
                  <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {paginated.map((msg) => (
                  <tr key={msg.id} className="hover:bg-background-elevated/50 transition-colors">
                    <td className="px-6 py-4 font-mono text-text-secondary">{msg.timestamp}</td>
                    <td className="px-6 py-4 font-mono text-text-primary">{msg.id}</td>
                    <td className="px-6 py-4">
                      <div className="flex items-center gap-2">
                        {(() => {
                          const Icon = typeIcons[msg.type];
                          return Icon ? <Icon className="w-4 h-4 text-primary-light" /> : <MessageSquare className="w-4 h-4 text-primary-light" />;
                        })()}
                        <span className="text-body-sm text-text-secondary">{msg.type}</span>
                      </div>
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant={severityColors[msg.severity] as any} size="sm">{msg.severity}</Badge>
                    </td>
                    <td className="px-6 py-4 text-body-sm">
                      <span className="font-mono text-text-primary">{msg.from}</span>
                      <span className="text-text-muted mx-1">→</span>
                      <span className="text-text-secondary">{msg.to}</span>
                    </td>
                    <td className="px-6 py-4 text-body-sm text-text-secondary max-w-xs truncate">{msg.content}</td>
                    <td className="px-6 py-4 text-center font-mono text-text-secondary">{msg.latency}ms</td>
                    <td className="px-6 py-4 text-center font-mono text-text-secondary">{msg.hops}</td>
                    <td className="px-6 py-4">
                      <Badge variant="neutral" size="sm">{msg.protocol}</Badge>
                    </td>
                    <td className="px-6 py-4">
                      <Badge variant={msg.status === "Delivered" ? "success" : "warning"} size="sm" dot>{msg.status}</Badge>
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
  );
}



