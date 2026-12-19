"use client";

import { useEffect, useState } from "react";
import { RefreshCw } from "lucide-react";
import { FeedDetectionFrames, FeedHazardReport } from "@/components/dashboard/FeedDetectionRecords";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import { apiClient } from "@/services/api";
import type { ApiPage, CameraDetectionRecord, HazardRecord } from "@/types";

const pageSize = 15;

export function DetectionHistory({ analysisRevision }: { analysisRevision: number }) {
  const { tr } = useWorkspace();
  const [open, setOpen] = useState(false);
  return (
    <Card padding="none" className="p-4 sm:p-5">
      <details onToggle={(event) => setOpen(event.currentTarget.open)}>
        <summary className="cursor-pointer text-lg font-semibold">{tr("Saved detection history", "सहेजा गया डिटेक्शन इतिहास")}</summary>
        {open && <HistoryContent analysisRevision={analysisRevision} />}
      </details>
    </Card>
  );
}

function HistoryContent({ analysisRevision }: { analysisRevision: number }) {
  const { tr, language } = useWorkspace();
  const [status, setStatus] = useState("");
  const [severity, setSeverity] = useState("");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [hazards, setHazards] = useState<ApiPage<HazardRecord> | "error">();
  const [frames, setFrames] = useState<CameraDetectionRecord[] | "error">();
  const [selected, setSelected] = useState<HazardRecord | null>(null);
  const number = new Intl.NumberFormat(language === "hi" ? "hi-IN" : "en-IN");

  useEffect(() => {
    const controller = new AbortController();
    setHazards(undefined);
    void apiClient.getHazards({
      page, pageSize, status: status || undefined, severity: severity || undefined, signal: controller.signal,
    }).then((result) => {
      if (controller.signal.aborted) return;
      if (page > Math.max(1, result.total_pages)) setPage(Math.max(1, result.total_pages));
      else setHazards(result);
    }).catch(() => {
      if (!controller.signal.aborted) setHazards("error");
    });
    return () => controller.abort();
  }, [analysisRevision, revision, page, severity, status]);

  useEffect(() => {
    const controller = new AbortController();
    setFrames(undefined);
    void apiClient.getAIDetections({ pageSize, signal: controller.signal }).then(
      ({ data }) => { if (!controller.signal.aborted) setFrames(data); },
      () => { if (!controller.signal.aborted) setFrames("error"); },
    );
    return () => controller.abort();
  }, [analysisRevision, revision]);

  return (
    <div className="mt-4 space-y-5">
      <div className="grid gap-4 lg:grid-cols-2">
        <section className="min-w-0 space-y-3">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <h3 className="font-semibold">{tr("Saved hazards", "सहेजे गए खतरे")}</h3>
            <Button type="button" size="sm" variant="secondary" aria-label={tr("Refresh saved history", "सहेजा गया इतिहास रीफ़्रेश करें")}
              title={tr("Refresh saved history", "सहेजा गया इतिहास रीफ़्रेश करें")} onClick={() => setRevision((value) => value + 1)}>
              <RefreshCw size={16} aria-hidden />
            </Button>
          </div>
          <div className="grid gap-2 sm:grid-cols-2">
            <Select id="saved-hazard-status" label={tr("Status", "स्थिति")} value={status}
              onChange={(event) => { setStatus(event.currentTarget.value); setPage(1); setSelected(null); }}>
              <option value="">{tr("All statuses", "सभी स्थितियाँ")}</option>
              <option value="active">{tr("Active", "सक्रिय")}</option>
              <option value="acknowledged">{tr("Acknowledged", "स्वीकृत")}</option>
              <option value="resolved">{tr("Resolved", "हल किया गया")}</option>
              <option value="expired">{tr("Expired", "अवधि समाप्त")}</option>
            </Select>
            <Select id="saved-hazard-severity" label={tr("Severity", "गंभीरता")} value={severity}
              onChange={(event) => { setSeverity(event.currentTarget.value); setPage(1); setSelected(null); }}>
              <option value="">{tr("All severities", "सभी गंभीरताएँ")}</option>
              <option value="low">{tr("Low", "कम")}</option>
              <option value="medium">{tr("Moderate", "मध्यम")}</option>
              <option value="high">{tr("High", "उच्च")}</option>
              <option value="critical">{tr("Critical", "गंभीर")}</option>
            </Select>
          </div>
          {!hazards && <p role="status" className="text-sm text-text-secondary">{tr("Loading hazards…", "खतरे लोड हो रहे हैं…")}</p>}
          {hazards === "error" && <p role="alert" className="text-sm text-danger-light">{tr("Could not load saved hazards.", "सहेजे गए खतरे लोड नहीं हो सके।")}</p>}
          {hazards && hazards !== "error" && (
            <>
              {hazards.data.length === 0 && <p className="text-sm text-text-secondary">{tr("No hazards match these filters.", "इस फ़िल्टर से कोई खतरा नहीं मिला।")}</p>}
              {hazards.data.map((hazard) => (
                <button type="button" key={hazard.id} aria-pressed={selected?.id === hazard.id}
                  className="flex w-full flex-wrap items-center gap-2 rounded-lg border border-border p-3 text-left text-sm hover:bg-background-elevated"
                  onClick={() => setSelected(hazard)}>
                  <span className="min-w-0 flex-1 break-words">{hazard.description || hazard.type.replace(/_/g, " ")}</span>
                  <Badge variant={hazard.status === "active" ? "warning" : "neutral"}>{hazard.status}</Badge>
                </button>
              ))}
              {hazards.total_pages > 1 && (
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <Button type="button" size="sm" variant="secondary" disabled={page <= 1}
                    onClick={() => { setPage(page - 1); setSelected(null); }}>{tr("Previous", "पिछला")}</Button>
                  <span className="text-sm">{number.format(page)} / {number.format(hazards.total_pages)}</span>
                  <Button type="button" size="sm" variant="secondary" disabled={page >= hazards.total_pages}
                    onClick={() => { setPage(page + 1); setSelected(null); }}>{tr("Next", "अगला")}</Button>
                </div>
              )}
            </>
          )}
        </section>
        <Card padding="sm" className="min-w-0 space-y-3">
          <h3 className="font-semibold">{tr("Hazard details", "खतरे का विवरण")}</h3>
          {selected ? <FeedHazardReport hazard={selected} onChange={(updated) => { setSelected(updated); setRevision((value) => value + 1); }} />
            : <p className="text-sm text-text-secondary">{tr("Select a saved hazard to view its details.", "विवरण देखने के लिए सहेजा गया खतरा चुनें।")}</p>}
        </Card>
      </div>
      <section className="space-y-3 border-t border-border pt-4">
        <h3 className="font-semibold">{tr("Recent detection frames", "हाल के डिटेक्शन फ़्रेम")}</h3>
        {!frames ? <p role="status" className="text-sm text-text-secondary">{tr("Loading detection frames…", "डिटेक्शन फ़्रेम लोड हो रहे हैं…")}</p>
          : frames === "error" ? <p role="alert" className="text-sm text-danger-light">{tr("Could not load detection frames.", "डिटेक्शन फ़्रेम लोड नहीं हो सके।")}</p>
            : <FeedDetectionFrames detections={frames} />}
      </section>
    </div>
  );
}
