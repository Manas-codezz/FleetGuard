"use client";

import { useState, useEffect } from "react";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/Select";
import { DatePicker } from "@/components/ui/DatePicker";
import { cn } from "@/lib/utils";
import {
  MapPin,
  AlertTriangle,
  Hammer,
  CheckCircle,
  Clock,
  Eye,
  Edit,
  Filter,
  Download,
  Plus,
  RefreshCw,
  Loader2,
  ChevronLeft,
  ChevronRight,
  MoreVertical,
  ImageIcon,
  MapPin as MapPinIcon,
  User,
  Calendar,
  Tag,
  AlertCircle,
  X,
} from "lucide-react";
import { apiClient } from "@/services/api";
import type { InfrastructureReport, PaginatedResponse, InfrastructureIssueType, InfrastructureIssueStatus, HazardSeverity } from "@/types";
import { saveAs } from "file-saver";

const issueTypeLabels: Record<InfrastructureIssueType, string> = {
  pothole: "Pothole",
  damaged_sign: "Damaged Sign",
  missing_reflector: "Missing Reflector",
  broken_streetlight: "Broken Streetlight",
  damaged_barrier: "Damaged Barrier",
  poor_road_markings: "Poor Road Markings",
  dangerous_curve: "Dangerous Curve",
  blocked_drainage: "Blocked Drainage",
  eroded_shoulder: "Eroded Shoulder",
  other: "Other",
};

const statusLabels: Record<InfrastructureIssueStatus, string> = {
  reported: "Reported",
  verified: "Verified",
  assigned: "Assigned",
  in_progress: "In Progress",
  resolved: "Resolved",
  rejected: "Rejected",
};

const severityColors: Record<HazardSeverity, string> = {
  low: "success",
  medium: "warning",
  high: "danger",
  critical: "danger",
};

const statusColors: Record<InfrastructureIssueStatus, string> = {
  reported: "primary",
  verified: "info",
  assigned: "warning",
  in_progress: "warning",
  resolved: "success",
  rejected: "neutral",
};

export default function InfrastructureReports() {
  const [reports, setReports] = useState<InfrastructureReport[]>([]);
  const [loading, setLoading] = useState(true);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [totalPages, setTotalPages] = useState(0);
  const [filters, setFilters] = useState({
    type: "",
    status: "",
    severity: "",
    startDate: "",
    endDate: "",
  });
  const [selectedReport, setSelectedReport] = useState<InfrastructureReport | null>(null);
  const [showDetailModal, setShowDetailModal] = useState(false);
  const [showCreateModal, setShowCreateModal] = useState(false);
  const [creating, setCreating] = useState(false);

  const fetchReports = async () => {
    setLoading(true);
    try {
      const params: Record<string, unknown> = {
        page,
        page_size: pageSize,
      };
      if (filters.type) params.type = filters.type;
      if (filters.status) params.status = filters.status;
      if (filters.severity) params.severity = filters.severity;

      const response = await apiClient.getInfrastructureReports(params) as PaginatedResponse<InfrastructureReport>;
      setReports(response.data);
      setTotal(response.total);
      setTotalPages(response.total_pages);
    } catch (error) {
      console.error("Failed to fetch infrastructure reports:", error);
    } finally {
      setLoading(false);
    }
  };

  useEffect(() => {
    fetchReports();
  }, [page, pageSize, filters]);

  const handleFilterChange = (key: string, value: string) => {
    setFilters(prev => ({ ...prev, [key]: value }));
    setPage(1);
  };

  const handleViewReport = (report: InfrastructureReport) => {
    setSelectedReport(report);
    setShowDetailModal(true);
  };

  const handleCreateReport = async (data: {
    type: InfrastructureIssueType;
    severity: HazardSeverity;
    location: { latitude: number; longitude: number };
    description: string;
    images: string[];
  }) => {
    setCreating(true);
    try {
      await apiClient.createInfrastructureReport({
        type: data.type,
        severity: data.severity,
        location: data.location,
        description: data.description,
        images: data.images,
        reportedBy: "00000000-0000-0000-0000-000000000001" as any, // Demo user
      });
      setShowCreateModal(false);
      fetchReports();
    } catch (error) {
      console.error("Failed to create report:", error);
      alert("Failed to create report. Please try again.");
    } finally {
      setCreating(false);
    }
  };

  const handleUpdateStatus = async (reportId: string, status: InfrastructureIssueStatus) => {
    try {
      await apiClient.updateInfrastructureReport(reportId, { status });
      fetchReports();
      if (selectedReport?.id === reportId) {
        setSelectedReport({ ...selectedReport, status });
      }
    } catch (error) {
      console.error("Failed to update status:", error);
      alert("Failed to update status. Please try again.");
    }
  };

  const handleExport = async () => {
    try {
      setLoading(true);
      const params: Record<string, unknown> = {
        page: 1,
        page_size: 10000, // Get all reports for export
      };
      if (filters.type) params.type = filters.type;
      if (filters.status) params.status = filters.status;
      if (filters.severity) params.severity = filters.severity;

      const response = await apiClient.getInfrastructureReports(params) as PaginatedResponse<InfrastructureReport>;
      const allReports = response.data;

      // Convert to CSV
      const headers = ["Report ID", "Type", "Severity", "Status", "Latitude", "Longitude", "Description", "Reported Date", "Verified Date", "Resolved Date", "Resolution Notes"];
      const rows = allReports.map((report) => [
        report.report_id,
        issueTypeLabels[report.type as InfrastructureIssueType] || report.type,
        report.severity,
        statusLabels[report.status as InfrastructureIssueStatus] || report.status,
        report.location.coordinates?.[1]?.toFixed(6) || "",
        report.location.coordinates?.[0]?.toFixed(6) || "",
        `"${report.description.replace(/"/g, '""')}"`,
        new Date(report.created_at).toLocaleString(),
        report.verified_at ? new Date(report.verified_at).toLocaleString() : "",
        report.resolved_at ? new Date(report.resolved_at).toLocaleString() : "",
        report.resolution_notes ? `"${report.resolution_notes.replace(/"/g, '""')}"` : "",
      ]);

      const csvContent = [headers.join(","), ...rows.map((row) => row.join(","))].join("\n");
      const blob = new Blob([csvContent], { type: "text/csv;charset=utf-8;" });
      saveAs(blob, `infrastructure-reports-${new Date().toISOString().split("T")[0]}.csv`);
    } catch (error) {
      console.error("Failed to export reports:", error);
      alert("Failed to export reports. Please try again.");
    } finally {
      setLoading(false);
    }
  };

  const getStatusColor = (status: string) => statusColors[status as InfrastructureIssueStatus] || "neutral";
  const getSeverityColor = (severity: string) => severityColors[severity as HazardSeverity] || "neutral";

  return (
    <div className="space-y-6">
      {/* Page Header */}
      <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-4">
        <div>
          <h1 className="text-display-md font-bold text-text-primary">Infrastructure Reports</h1>
          <p className="text-body-lg text-text-secondary mt-1">
            Track and manage road infrastructure issues reported by drivers and authorities
          </p>
        </div>
        <Button onClick={() => setShowCreateModal(true)} iconLeft={<Plus className="w-4 h-4" />}>
          Report Issue
        </Button>
      </div>

      {/* Stats Cards */}
      <div className="grid sm:grid-cols-2 lg:grid-cols-6 gap-4">
        {[
          { title: "Total Reports", value: total, icon: AlertTriangle, color: "primary" },
          { title: "Reported", value: reports.filter(r => r.status === "reported").length, icon: Clock, color: "primary" },
          { title: "Verified", value: reports.filter(r => r.status === "verified").length, icon: CheckCircle, color: "info" },
          { title: "In Progress", value: reports.filter(r => r.status === "in_progress").length, icon: Hammer, color: "warning" },
          { title: "Resolved", value: reports.filter(r => r.status === "resolved").length, icon: CheckCircle, color: "success" },
          { title: "Critical", value: reports.filter(r => r.severity === "critical").length, icon: AlertCircle, color: "danger" },
        ].map((stat) => (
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
            </CardContent          </Card>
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
                {(Object.keys(issueTypeLabels) as InfrastructureIssueType[]).map((type) => (
                  <SelectItem key={type} value={type}>{issueTypeLabels[type]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filters.status} onValueChange={(v) => handleFilterChange("status", v)}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="All Status" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All Status</SelectItem>
                {(Object.keys(statusLabels) as InfrastructureIssueStatus[]).map((status) => (
                  <SelectItem key={status} value={status}>{statusLabels[status]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
            <Select value={filters.severity} onValueChange={(v) => handleFilterChange("severity", v)}>
              <SelectTrigger className="w-40">
                <SelectValue placeholder="All Severity" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="">All Severity</SelectItem>
                <SelectItem value="low">Low</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="critical">Critical</SelectItem>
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
            <Button variant="outline" size="sm" onClick={fetchReports} iconLeft={<RefreshCw className="w-4 h-4" />}>
              Refresh
            </Button>
            <Button variant="outline" size="sm" onClick={handleExport} iconLeft={<Download className="w-4 h-4" />} disabled={loading}>
              Export
            </Button>
          </div>
        </div>
      </Card>

      {/* Reports Table */}
      <Card variant="elevated" padding="none">
        <CardContent className="p-0">
          {loading ? (
            <div className="flex items-center justify-center h-96">
              <Loader2 className="w-8 h-8 animate-spin text-primary" />
            </div>
          ) : reports.length === 0 ? (
            <div className="flex flex-col items-center justify-center h-96 text-text-muted">
              <AlertTriangle className="w-12 h-12 mb-4 opacity-50" />
              <p className="text-body-lg">No infrastructure reports found</p>
              <p className="text-body-sm mt-1">Try adjusting your filters or create a new report</p>
            </div>
          ) : (
            <>
              <div className="overflow-x-auto">
                <table className="w-full">
                  <thead>
                    <tr className="border-b border-border bg-background-elevated/50">
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Report ID</th>
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Type</th>
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Severity</th>
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Location</th>
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Status</th>
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Reported</th>
                      <th className="px-6 py-3 text-left text-caption font-medium text-text-muted uppercase tracking-wider">Actions</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-border">
                    {reports.map((report) => (
                      <tr key={report.id} className="hover:bg-background-elevated/50 transition-colors">
                        <td className="px-6 py-4 font-mono font-medium text-text-primary">{report.report_id}</td>
                        <td className="px-6 py-4">
                          <span className="flex items-center gap-2">
                            <Tag className="w-4 h-4 text-text-muted" />
                            <span className="text-text-secondary capitalize">{issueTypeLabels[report.type as InfrastructureIssueType] || report.type}</span>
                          </span>
                        </td>
                        <td className="px-6 py-4">
                          <Badge variant={getSeverityColor(report.severity)} size="sm" dot>
                            {report.severity.charAt(0).toUpperCase() + report.severity.slice(1)}
                          </Badge>
                        </td>
                        <td className="px-6 py-4 text-text-secondary max-w-xs truncate">
                          {report.location.coordinates
                            ? `${report.location.coordinates[1].toFixed(6)}, ${report.location.coordinates[0].toFixed(6)}`
                            : "Unknown"}
                        </td>
                        <td className="px-6 py-4">
                          <Badge variant={getStatusColor(report.status)} size="sm">
                            {statusLabels[report.status as InfrastructureIssueStatus] || report.status}
                          </Badge>
                        </td>
                        <td className="px-6 py-4 text-text-secondary">
                          {new Date(report.created_at).toLocaleDateString()}
                        </td>
                        <td className="px-6 py-4">
                          <div className="flex items-center gap-2">
                            <Button variant="ghost" size="sm" onClick={() => handleViewReport(report)} iconLeft={<Eye className="w-4 h-4" />} aria-label="View details">
                              View
                            </Button>
                            <div className="relative">
                              <Button variant="ghost" size="sm" iconLeft={<MoreVertical className="w-4 h-4" />} aria-label="More actions" />
                              <div className="absolute right-0 top-full mt-1 w-40 bg-background-card border border-border rounded-xl shadow-lg py-1 z-50">
                                {(["verified", "assigned", "in_progress", "resolved"] as InfrastructureIssueStatus[]).map((status) => (
                                  report.status !== status && (
                                    <button
                                      key={status}
                                      onClick={() => handleUpdateStatus(report.id, status)}
                                      className="w-full px-4 py-2 text-left text-body-sm text-text-secondary hover:bg-background-elevated hover:text-text-primary"
                                    >
                                      Mark as {statusLabels[status]}
                                    </button>
                                  )
                                ))}
                                <hr className="my-1 border-border" />
                                <button
                                  onClick={() => handleUpdateStatus(report.id, "rejected")}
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
                    Showing {(page - 1) * pageSize + 1} to {Math.min(page * pageSize, total)} of {total} reports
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
      {showDetailModal && selectedReport && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowDetailModal(false)}>
          <Card variant="elevated" className="w-full max-w-3xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
            <CardHeader className="flex items-center justify-between p-6 border-b border-border">
              <div>
                <CardTitle className="text-heading-md">{selectedReport.report_id}</CardTitle>
                <p className="text-body-sm text-text-secondary mt-1">{issueTypeLabels[selectedReport.type as InfrastructureIssueType] || selectedReport.type}</p>
              </div>
              <Button variant="ghost" size="sm" onClick={() => setShowDetailModal(false)} iconLeft={<X className="w-4 h-4" />} />
            </CardHeader>
            <CardContent className="p-6 space-y-6">
              <div className="grid sm:grid-cols-3 gap-4">
                <div>
                  <p className="text-caption text-text-muted uppercase tracking-wider">Severity</p>
                  <Badge variant={getSeverityColor(selectedReport.severity)} size="md" className="mt-1">
                    {selectedReport.severity.charAt(0).toUpperCase() + selectedReport.severity.slice(1)}
                  </Badge>
                </div>
                <div>
                  <p className="text-caption text-text-muted uppercase tracking-wider">Status</p>
                  <Badge variant={getStatusColor(selectedReport.status)} size="md" className="mt-1">
                    {statusLabels[selectedReport.status as InfrastructureIssueStatus] || selectedReport.status}
                  </Badge>
                </div>
                <div>
                  <p className="text-caption text-text-muted uppercase tracking-wider">Reported</p>
                  <p className="text-body-sm text-text-primary mt-1">{new Date(selectedReport.created_at).toLocaleString()}</p>
                </div>
              </div>

              <div className="space-y-3">
                <p className="text-caption text-text-muted uppercase tracking-wider">Description</p>
                <p className="text-body-md text-text-primary">{selectedReport.description}</p>
              </div>

              <div className="space-y-3">
                <p className="text-caption text-text-muted uppercase tracking-wider">Location</p>
                <div className="flex items-center gap-2 text-body-sm text-text-secondary font-mono bg-background-elevated p-3 rounded-xl">
                  <MapPinIcon className="w-4 h-4 text-text-muted" />
                  {selectedReport.location.coordinates
                    ? `${selectedReport.location.coordinates[1].toFixed(6)}, ${selectedReport.location.coordinates[0].toFixed(6)}`
                    : "Unknown"}
                </div>
              </div>

              {selectedReport.images && selectedReport.images.length > 0 && (
                <div className="space-y-3">
                  <p className="text-caption text-text-muted uppercase tracking-wider">Images</p>
                  <div className="grid sm:grid-cols-3 gap-3">
                    {selectedReport.images.map((img, idx) => (
                      <div key={idx} className="aspect-video rounded-xl overflow-hidden border border-border">
                        <img src={img} alt={`Report image ${idx + 1}`} className="w-full h-full object-cover" />
                      </div>
                    ))}
                  </div>
                </div>
              )}

              {selectedReport.verified_at && (
                <div className="space-y-3 pt-4 border-t border-border">
                  <p className="text-caption text-text-muted uppercase tracking-wider">Verified</p>
                  <div className="flex items-center gap-3 text-body-sm text-text-secondary">
                    <Calendar className="w-4 h-4" />
                    <span>{new Date(selectedReport.verified_at).toLocaleString()}</span>
                  </div>
                </div>
              )}

              {selectedReport.resolved_at && (
                <div className="space-y-3">
                  <p className="text-caption text-text-muted uppercase tracking-wider">Resolved</p>
                  <div className="flex items-center gap-3 text-body-sm text-text-secondary">
                    <CheckCircle className="w-4 h-4 text-success" />
                    <span>{new Date(selectedReport.resolved_at).toLocaleString()}</span>
                  </div>
                  {selectedReport.resolution_notes && (
                    <p className="text-body-sm text-text-secondary mt-2">{selectedReport.resolution_notes}</p>
                  )}
                </div>
              )}

              <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
                <Button variant="outline" onClick={() => setShowDetailModal(false)}>Close</Button>
                <Button variant="primary" onClick={() => setShowDetailModal(false)}>Create Action</Button>
              </div>
            </CardContent>
          </Card>
        </div>
      )}

      {/* Create Modal */}
      {showCreateModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4" onClick={() => setShowCreateModal(false)}>
          <CreateReportForm onClose={() => setShowCreateModal(false)} onSubmit={handleCreateReport} />
        </div>
      )}
    </div>
  );
}

function CreateReportForm({ onClose, onSubmit }: { onClose: () => void; onSubmit: (data: any) => void }) {
  const [formData, setFormData] = useState({
    type: "" as InfrastructureIssueType,
    severity: "medium" as HazardSeverity,
    latitude: "",
    longitude: "",
    description: "",
    images: [] as string[],
  });
  const [submitting, setSubmitting] = useState(false);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!formData.type || !formData.latitude || !formData.longitude || !formData.description) {
      alert("Please fill all required fields");
      return;
    }
    setSubmitting(true);
    try {
      await onSubmit({
        type: formData.type,
        severity: formData.severity,
        location: {
          latitude: parseFloat(formData.latitude),
          longitude: parseFloat(formData.longitude),
        },
        description: formData.description,
        images: formData.images,
      });
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Card variant="elevated" className="w-full max-w-2xl max-h-[90vh] overflow-y-auto" onClick={(e) => e.stopPropagation()}>
      <CardHeader className="flex items-center justify-between p-6 border-b border-border">
        <CardTitle className="text-heading-md">Report Infrastructure Issue</CardTitle>
        <Button variant="ghost" size="sm" onClick={onClose} iconLeft={<X className="w-4 h-4" />} />
      </CardHeader>
      <form onSubmit={handleSubmit} className="p-6 space-y-6">
        <div className="grid sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-body-sm font-medium text-text-secondary mb-2">Issue Type *</label>
            <Select value={formData.type} onValueChange={(v) => setFormData(prev => ({ ...prev, type: v as InfrastructureIssueType }))}>
              <SelectTrigger>
                <SelectValue placeholder="Select issue type" />
              </SelectTrigger>
              <SelectContent>
                {(Object.keys(issueTypeLabels) as InfrastructureIssueType[]).map((type) => (
                  <SelectItem key={type} value={type}>{issueTypeLabels[type]}</SelectItem>
                ))}
              </SelectContent>
            </Select>
          </div>
          <div>
            <label className="block text-body-sm font-medium text-text-secondary mb-2">Severity *</label>
            <Select value={formData.severity} onValueChange={(v) => setFormData(prev => ({ ...prev, severity: v as HazardSeverity }))}>
              <SelectTrigger>
                <SelectValue placeholder="Select severity" />
              </SelectTrigger>
              <SelectContent>
                <SelectItem value="low">Low</SelectItem>
                <SelectItem value="medium">Medium</SelectItem>
                <SelectItem value="high">High</SelectItem>
                <SelectItem value="critical">Critical</SelectItem>
              </SelectContent>
            </Select>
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
          <label className="block text-body-sm font-medium text-text-secondary mb-2">Description *</label>
          <textarea
            className="w-full px-4 py-3 bg-background-elevated border border-border rounded-xl text-text-primary text-body-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent resize-y min-h-[100px]"
            placeholder="Describe the infrastructure issue in detail..."
            value={formData.description}
            onChange={(e) => setFormData(prev => ({ ...prev, description: e.target.value }))}
            required
          />
        </div>

        <div>
          <label className="block text-body-sm font-medium text-text-secondary mb-2">Images (URLs, one per line)</label>
          <textarea
            className="w-full px-4 py-3 bg-background-elevated border border-border rounded-xl text-text-primary text-body-md focus:outline-none focus:ring-2 focus:ring-primary focus:border-transparent resize-y min-h-[80px] font-mono text-sm"
            placeholder="https://example.com/image1.jpg&#10;https://example.com/image2.jpg"
            value={formData.images.join("\n")}
            onChange={(e) => setFormData(prev => ({ ...prev, images: e.target.value.split("\n").filter(Boolean) }))}
          />
        </div>

        <div className="flex items-center justify-end gap-3 pt-4 border-t border-border">
          <Button variant="outline" type="button" onClick={onClose}>Cancel</Button>
          <Button variant="primary" type="submit" disabled={submitting} loading={submitting}>
            Submit Report
          </Button>
        </div>
      </form>
    </Card>
  );
}