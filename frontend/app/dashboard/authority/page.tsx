"use client";

import { useState, useEffect, useCallback } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/Select";
import { DatePicker } from "@/components/ui/DatePicker";
import { cn } from "@/lib/utils";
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
  Hammer,
  CheckCircle,
  AlertTriangle,
  AlertCircle,
  Eye,
  Edit,
  MoreVertical,
  Users,
  Award,
  Activity,
  Shield,
  X,
  ChevronLeft,
  ChevronRight,
  Loader2,
  FileText,
  Building2,
} from "lucide-react";
import { apiClient } from "@/services/api";
import type { AuthorityAction, PaginatedResponse, InfrastructureReport, InfrastructureIssueStatus } from "@/types";

const actionTypeLabels: Record<string, string> = {
  speed_limit_change: "Speed Limit Change",
  road_closure: "Road Closure",
  signage_update: "Signage Update",
  maintenance_request: "Maintenance Request",
  hazard_mitigation: "Hazard Mitigation",
  curve_warning_install: "Curve Warning Install",
  other: "Other",
};

const actionStatusLabels: Record<string, string> = {
  pending: "Pending",
  approved: "Approved",
  rejected: "Rejected",
  completed: "Completed",
};

const statusColors: Record<string, string> = {
  pending: "warning",
  approved: "info",
  rejected: "danger",
  completed: "success",
};

const priorityColors: Record<string, string> = {
  low: "info",
  medium: "warning",
  high: "danger",
  urgent: "danger",
};

export default function AuthorityDashboard() {
  const [actions, setActions] = useState<AuthorityAction[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalPages, setTotalPages] = useState(0);
  const [filters, setFilters] = useState({
    status: "",
    type: "",
    startDate: "",
    endDate: "",
  });
  const [selectedAction, setSelectedAction] = useState<AuthorityAction | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);
  const [stats, setStats] = useState<any>(null);

  const fetchActions = useCallback(async () => {
    setLoading(true);
    try {
      const params: Record<string, unknown> = {
        page,
        page_size: pageSize,
      };
      if (filters.status) params.status = filters.status;
      if (filters.type) params.type = filters.type;

      const response = await apiClient.getAuthorityActions(params) as PaginatedResponse<AuthorityAction>;
      setActions(response.data);
      setTotal(response.total);
      setTotalPages(response.total_pages);
    } catch (error) {
      console.error("Failed to fetch authority actions:", error);
    } finally {
      setLoading(false);
    }
  }, [page, pageSize, filters]);

  const fetchStatistics = useCallback(async () => {
    try {
      const response = await apiClient.get("/api/v1/authority/statistics", {
        start_date: filters.startDate || undefined,
        end_date: filters.endDate || undefined,
      });
      setStats(response);
    } catch (error) {
      console.error("Failed to fetch statistics:", error);
    }
  }, [filters.startDate, filters.endDate]);

  useEffect(() => {
    fetchActions();
    fetchStatistics();
  }, [fetchActions, fetchStatistics]);

  const handleFilterChange = (key: string, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const handleViewAction = (action: AuthorityAction) => {
    setSelectedAction(action);
    setShowDetailModal(true);
  };

  const handleCreateAction = async (data: any) => {
    setCreating(true);
    try {
      await apiClient.createAuthorityAction({
        ...data,
        requestedBy: "00000000-0000-0000-0000-000000000001",
      });
      setShowCreateModal(false);
      fetchActions();
      fetchStatistics();
    } catch (error) {
      console.error("Failed to create action:", error);
      alert("Failed to create action. Please try again.");
    } finally {
      setCreating(false);
    }
  };

  const handleUpdateStatus = async (actionId: string, status: string) => {
    try {
      await apiClient.updateAuthorityAction(actionId, { status });
      fetchActions();
      fetchStatistics();
      if (selectedAction?.id === actionId) {
        setSelectedAction({ ...selectedAction, status: status as any });
      }
    } catch (error) {
      console.error("Failed to update status:", error);
      alert("Failed to update status. Please try again.");
    }
  };

  const getStatusColor = (status: string) => statusColors[status] || "neutral";
  const getPriorityColor = (priority: string) => priorityColors[priority] || "neutral";

  const filteredActions = actions.filter(a => {
    if (filters.type && a.type !== filters.type) return false;
    if (filters.status && a.status !== filters.status) return false;
    return true;
  });

  const statsCards = [
    { title: "Total Actions", value: stats?.total || total, icon: FileText, color: "primary" },
    { title: "Pending", value: stats?.by_status?.pending || filteredActions.filter(a => a.status === "pending").length, icon: Clock, color: "warning" },
    { title: "Approved", value: stats?.by_status?.approved || filteredActions.filter(a => a.status === "approved").length, icon: CheckCircle, color: "info" },
    { title: "In Progress", value: stats?.by_status?.completed || filteredActions.filter(a => a.status === "completed").length, icon: Hammer, color: "primary" },
    { title: "Rejected", value: stats?.by_status?.rejected || filteredActions.filter(a => a.status === "rejected").length, icon: X, color: "danger" },
    { title: "High Priority", value: filteredActions.filter(a => a.priority === "high" || a.priority === "urgent").length, icon: AlertTriangle, color: "danger" },
  ];

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-display-md font-bold text-text-primary">Authority Dashboard</h1>
          <p className="text-body-lg text-text-secondary mt-1">
            Manage infrastructure actions, track progress, and monitor road safety initiatives
          </p>
        </div>
        <Button onClick={() => setShowCreateModal(true)} iconLeft={<AlertTriangle className="w-4 h-4" />}>
          Create Action
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-6 gap-4">
        {statsCards.map((stat) => (
          <Card key={stat.title} variant="elevated" padding="lg" className="relative overflow-hidden">
            <div className="absolute top-0 left-0 right-0 h-1 bg-gradient-to-r from-transparent via-current to-transparent opacity-20" style={{ backgroundColor: `var(--color-${stat.color})` }} />
            <CardHeader>
              <div className="flex items-center justify-between">
                <div className={cn("w-10 h-10 rounded-xl flex items-center justify-center", `bg-${stat.color}/10`)}>
                  <stat.icon className={cn("w-5 h-5", `text-${stat.color}-light`)} />
                </div>
              </div>
              <CardTitle className="text-body-md text-text-secondary">{stat.title}</CardTitle>
            </CardHeader>
            <CardContent>
              <div className="text-display-lg font-bold text-text-primary">{stat.value}</div>
            </CardContent>
          </Card>
        ))}
      </div>

      {/* Filters */}
      <Card variant="elevated" padding="md">
        <div className="flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between">
          <div className="flex items-center gap-4 flex-wrap">
            <div className="flex items-center gap-2">
              <Filter className="w-4 h-4 text-text-muted" />
              <span className="text-body-sm font-medium text-text-secondary">Filters:</span>
            </div>
            <Select value={filters.type} onValueChange={(v) => handleFilterChange("type", v)}>
              <SelectTrigger className="w-48">
                <SelectValue placeholder="All Types" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All Types</SelectItem>
                {(Object.keys(actionTypeLabels) as string[]).map((type) => (
                  <SelectItem key={type} value={type}>{actionTypeLabels[type]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filters.status} onValueChange={(v) => handleFilterChange("status", v)}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All Status</SelectItem>
                {(Object.keys(actionStatusLabels) as string[]).map((status) => (
                  <SelectItem key={status} value={status}>{actionStatusLabels[status]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <DatePicker
              value={filters.startDate}
              onChange={(v) => handleFilterChange("startDate", v)}
              placeholder="Start Date"
            />
            <DatePicker
              value={filters.endDate}
              onChange={(v) => handleFilterChange("endDate", v)}
              placeholder="End Date"
            />
          </div>
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={fetchActions} iconLeft={<RefreshCw className="w-4 h-4" />}>
              Refresh
            </Button>
            <Button variant="outline" size="sm" iconLeft={<Download className="w-4 h-4" />}>
              Export
            </Button>
          </div>
        </div>
      </Card>

      {/* Actions Table */}
      <Card variant="elevated" padding="none">
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center h-96">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : actions.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-96 text-text-muted">
              <FileText className="w-12 h-12 mb-4 opacity-50" />
              <p className="text-body-lg">No authority actions found</p>
              <p className="text-body-sm mt-1">Try adjusting your filters or create a new action</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border bg-background-elevated/50">
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Action ID</th>
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Type</th>
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Title</th>
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Priority</th>
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Status</th>
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Requested</th>
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {actions.map((action) => (
                      <tr key={action.id} className="hover:bg-background-elevated/50 transition-colors">
                        <td className="px-6 py-4 font-mono font-medium text-text-primary">{action.action_id}</td>
                        <td className="px-6 py-4">
                          <span className="flex items-center gap-2">
                            <Building2 className="w-4 h-4 text-text-muted" />
                            <span className="text-text-secondary capitalize">{actionTypeLabels[action.type] || action.type}</span>
                          </span>
                        </td>
                        <td className="px-6 py-4 text-text-secondary max-w-xs truncate">{action.title}</td>
                        <td className="px-6 py-4">
                          <Badge variant={getPriorityColor(action.priority)} size="sm" dot>
                            {action.priority.charAt(0).toUpperCase() + action.priority.slice(1)}
                          </Badge>
                        </td>
                        <td className="px-6 py-4">
                          <Badge variant={getStatusColor(action.status)} size="sm">
                            {actionStatusLabels[action.status] || action.status}
                          </Badge>
                        </td>
                        <td className="px-6 py-4 text-text-secondary">
                          {new Date(action.created_at).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <Button variant="ghost" size="sm" onClick={() => handleViewAction(action)} iconLeft={<Eye className="w-4 h-4" />} aria-label="View details">
                              View
                            </Button>
                            <div className="relative">
                              <Button variant="ghost" size="sm" iconLeft={<MoreVertical className="w-4 h-4" />} aria-label="More actions" />
                              <div className="absolute right-0 top-full mt-1 w-40 bg-background-card border border-border rounded-xl shadow-lg py-1 z-50">
                                {(["approved", "completed"] as string[]).map((status) => (
                                  action.status !== status && (
                                    <button
                                      key={status}
                                      onClick={() => handleUpdateStatus(action.id, status)}
                                      className="w-full px-4 py-2 text-left text-body-sm text-text-secondary hover:bg-background-elevated hover:text-text-primary"
                                    >
                                      Mark as {actionStatusLabels[status]}
                                    </button>
                                  )
                                ))}
                                <hr className="my-1 border-border" />
                                <button
                                  onClick={() => handleUpdateStatus(action.id, "rejected")}
                                  className="w-full px-4 py-2 text-left text-body-sm text-danger hover:bg-danger/10"
                                >
                                  Reject
                                </button>
                              </div>
                            </div>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>

              {/* Pagination */}
              {totalPages > 1 && (
                <div className="flex items-center justify-between px-6 py-4 border-t border-border">
                  <div className="text-body-sm text-text-secondary">
                    Showing {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, total)} of {total} actions
                  </div>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" onClick={() => setPage(p => Math.max(1, p - 1))} disabled={page === 1} iconLeft={<ChevronLeft className="w-4 h-4" />}>
                      Previous
                    </Button>
                    <Button variant="outline" size="sm" onClick={() => setPage(p => Math.min(totalPages, p + 1))} disabled={page === totalPages} iconRight={<ChevronRight className="w-4 h-4" />}>
                      Next
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* Detail Modal */}
      {showDetailModal && selectedAction && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowDetailModal(false)}>
          <Card variant="elevated" className="w-full max-w-3xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <CardHeader className="flex items-center justify-between p-6 border-b border-border">
              <div>
                <CardTitle className="text-heading-md">{selectedAction.action_id}</CardTitle>
                <p className="text-body-sm text-text-secondary mt-1">{actionTypeLabels[selectedAction.type] || selectedAction.type}</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setShowDetailModal(false)} iconLeft={<X className="w-4 h-4" />} />
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <p className="text-caption text-text-muted uppercase tracking-wider">Priority</p>
                  <Badge variant={getPriorityColor(selectedAction.priority)} size="md" className="mt-1">
                    {selectedAction.priority.charAt(0).toUpperCase() + selectedAction.priority.slice(1)}
                  </Badge>
                </div>
                <div>
                  <p className="text-caption text-text-muted uppercase tracking-wider">Status</p>
                  <Badge variant={getStatusColor(selectedAction.status)} size="md" className="mt-1">
                    {actionStatusLabels[selectedAction.status] || selectedAction.status}
                  </Badge>
                </div>
                <div>
                  <p className="text-caption text-text-muted uppercase tracking-wider">Requested</p>
                  <p className="text-body-sm text-text-primary mt-1">{new Date(selectedAction.created_at).toLocaleString()}</p>
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-caption text-text-muted uppercase tracking-wider">Title</p>
                <p className="text-heading-sm text-text-primary">{selectedAction.title}</p>
              </div>

              <div className="space-y-3">
                <p className="text-caption text-text-muted uppercase tracking-wider">Description</p>
                <p className="text-body-md text-text-primary">{selectedAction.description}</p>
              </div>

              <div className="space-y-3">
                <p className="text-caption text-text-muted uppercase tracking-wider">Location</p>
                <div className="flex items-center gap-2 text-body-sm text-text-secondary font-mono bg-background-elevated p-3 rounded-xl">
                  <MapPin className="w-4 h-4 text-text-muted" />
                  {selectedAction.location.coordinates
                    ? `${selectedAction.location.coordinates[1].toFixed(6)}, ${selectedAction.location.coordinates[0].toFixed(6)}`
                    : "Unknown"}
                </div>
              </div>

              {selectedAction.approved_at && (
                <div className="space-y-3 pt-4 border-t border-border">
                  <p className="text-caption text-text-muted uppercase tracking-wider">Approved</p>
                  <div className="flex items-center gap-3 text-body-sm text-text-secondary">
                    <Calendar className="w-4 h-4" />
                    <span>{new Date(selectedAction.approved_at).toLocaleString()}</span>
                  </div>
                </div>
              )}

              {selectedAction.completed_at && (
                <div className="space-y-3 pt-4 border-t border-border">
                  <p className="text-caption text-text-muted uppercase tracking-wider">Completed</p>
                  <div className="flex items-center gap-3 text-body-sm text-text-secondary">
                    <CheckCircle className="w-4 h-4 text-success" />
                    <span>{new Date(selectedAction.completed_at).toLocaleString()}</span>
                  </div>
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
                <Button variant="outline" onClick={() => setShowDetailModal(false)}>Close</Button>
                <Button variant="primary" onClick={() => setShowDetailModal(false)}>Create Report</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowCreateModal(false)}>
          <CreateActionForm onClose={() => setShowCreateModal(false)} onSubmit={handleCreateAction} />
        </div>
      )}
    </div>
  );
}

function CreateActionForm({ onClose, onSubmit }: { onClose: () => void; onSubmit: (data: any) => void }) {
  const [formData, setFormData] = useState({
    type: "" as string,
    title: "",
    description: "",
    priority: "medium" as string,
    latitude: "",
    longitude: "",
    roadSegmentId: "",
    relatedReportId: "",
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.type || !formData.title || !formData.description || !formData.latitude || !formData.longitude) {
      alert("Please fill all required fields");
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit({
        type: formData.type,
        title: formData.title,
        description: formData.description,
        priority: formData.priority,
        location: {
          type: "Point",
          coordinates: [parseFloat(formData.longitude), parseFloat(formData.latitude)],
        },
        roadSegmentId: formData.roadSegmentId || undefined,
        relatedReportId: formData.relatedReportId || undefined,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card variant="elevated" className="w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
      <CardHeader className="flex items-center justify-between p-6 border-b border-border">
        <CardTitle className="text-heading-md">Create Authority Action</CardTitle>
        <Button variant="ghost" size="sm" onClick={onClose} iconLeft={<X className="w-4 h-4" />} />
      </CardHeader>
      <form onSubmit={handleSubmit} className="p-6 space-y-6">
        <div>
          <label className="block text-body-sm font-medium text-text-secondary mb-2">Action Type *</label>
          <Select value={formData.type} onValueChange={(v) => setFormData(prev => ({ ...prev, type: v }))}>
            <SelectTrigger>
              <SelectValue placeholder="Select action type" />
            </SelectTrigger>
            <SelectContent>
              {(Object.keys(actionTypeLabels) as string[]).map((type) => (
                <SelectItem key={type} value={type}>{actionTypeLabels[type]}</SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <div>
          <label className="block text-body-sm font-medium text-text-secondary mb-2">Title *</label>
          <Input
            placeholder="Brief title for the action"
            value={formData.title}
            onChange={(e) => setFormData(prev => ({ ...prev, title: e.target.value }))}
            required
          />
        </div>

        <div>
          <label className="block text-body-sm font-medium text-text-secondary mb-2">Description *</label>
          <textarea
            className="w-full px-4 py-3 bg-background-elevated border border-border rounded-xl text-text-primary text-body-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent resize-y min-h-[100px]"
            placeholder="Describe the action required in detail..."
            value={formData.description}
            onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
            required
          />
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-body-sm font-medium text-text-secondary mb-2">Priority *</label>
            <Select value={formData.priority} onValueChange={(v) => setFormData(prev => ({ ...prev, priority: v }))}>
              <SelectTrigger>
                <SelectValue placeholder="Select priority" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="low">Low</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="urgent">Urgent</SelectItem>
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="block text-body-sm font-medium text-text-secondary mb-2">Road Segment ID (Optional)</label>
            <Input
              placeholder="e.g., UUID of road segment"
              value={formData.roadSegmentId}
              onChange={(e) => setFormData(prev => ({ ...prev, roadSegmentId: e.target.value }))}
            />
          </div>
        </div>

        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-body-sm font-medium text-text-secondary mb-2">Latitude *</label>
            <Input
              type="number"
              step="any"
              placeholder="e.g., 37.7749"
              value={formData.latitude}
              onChange={(e) => setFormData(prev => ({ ...prev, latitude: e.target.value }))}
              required
            />
          </div>
          <div>
            <label className="block text-body-sm font-medium text-text-secondary mb-2">Longitude *</label>
            <Input
              type="number"
              step="any"
              placeholder="e.g., -122.4194"
              value={formData.longitude}
              onChange={(e) => setFormData(prev => ({ ...prev, longitude: e.target.value }))}
              required
            />
          </div>
        </div>

        <div>
          <label className="block text-body-sm font-medium text-text-secondary mb-2">Related Report ID (Optional)</label>
          <Input
            placeholder="e.g., UUID of infrastructure report"
            value={formData.relatedReportId}
            onChange={(e) => setFormData(prev => ({ ...prev, relatedReportId: e.target.value }))}
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
          <Button variant="outline" type="button" onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" disabled={submitting} loading={submitting}>
            Create Action
          </Button>
        </div>
      </form>
    </Card>
  );
}