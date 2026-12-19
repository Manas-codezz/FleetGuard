"use client";

import { useEffect, useState } from "react";
import { Activity, RefreshCw, ShieldAlert, Timer } from "lucide-react";
import { WorkspaceStat } from "@/components/dashboard/WorkspaceStat";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { apiClient } from "@/services/api";
import type { DetectionStatistics } from "@/types";

export function DetectionMetrics({ signedIn, revision, onSignIn }: {
  signedIn: boolean;
  revision: number;
  onSignIn: () => void;
}) {
  const { tr, language } = useWorkspace();
  const [refresh, setRefresh] = useState(0);
  const [state, setState] = useState<{ revision: number; refresh: number; metrics?: DetectionStatistics }>();

  useEffect(() => {
    if (!signedIn) return;
    const controller = new AbortController();
    void apiClient.getDetectionStatistics(controller.signal).then(
      (metrics) => { if (!controller.signal.aborted) setState({ revision, refresh, metrics }); },
      () => { if (!controller.signal.aborted) setState({ revision, refresh }); },
    );
    return () => controller.abort();
  }, [signedIn, revision, refresh]);

  const result = state?.revision === revision && state.refresh === refresh ? state : undefined;
  const metrics = result?.metrics;
  const loading = signedIn && !result;
  const failed = signedIn && result && !metrics;
  const number = new Intl.NumberFormat(language === "hi" ? "hi-IN" : "en-IN", { maximumFractionDigits: 1 });
  const percent = new Intl.NumberFormat(language === "hi" ? "hi-IN" : "en-IN", { style: "percent", maximumFractionDigits: 1 });
  const classes = Object.entries(metrics?.detections_by_class ?? {}).sort((a, b) => b[1] - a[1]);
  const models = Object.entries(metrics?.model_versions ?? {}).sort((a, b) => b[1] - a[1]);

  return (
    <section aria-labelledby="live-feed-metrics">
      <div className="mb-3 flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 id="live-feed-metrics" className="text-xl font-semibold">{tr("AI model metrics", "AI मॉडल के आँकड़े")}</h2>
          <p className="text-sm text-text-secondary">
            {tr("Detection statistics from saved runs. Validation accuracy, precision and recall are unavailable.", "सहेजे गए विश्लेषण के डिटेक्शन आँकड़े। सत्यापन सटीकता, परिशुद्धता और रिकॉल उपलब्ध नहीं हैं।")}
          </p>
        </div>
        {!signedIn && <Button type="button" variant="secondary" onClick={onSignIn}>{tr("Sign in to view metrics", "आँकड़े देखने के लिए साइन इन करें")}</Button>}
        {signedIn && (
          <Button type="button" variant="secondary" className="h-11 w-11 shrink-0 p-0" disabled={loading}
            aria-label={failed ? tr("Retry model metrics", "मॉडल आँकड़े फिर लोड करें") : tr("Refresh model metrics", "मॉडल आँकड़े रीफ़्रेश करें")}
            onClick={() => setRefresh((value) => value + 1)}><RefreshCw size={16} aria-hidden /></Button>
        )}
      </div>
      {loading && <p role="status" className="mb-3 text-sm text-text-secondary">{tr("Loading model metrics…", "मॉडल आँकड़े लोड हो रहे हैं…")}</p>}
      {failed && <p role="alert" className="mb-3 text-sm text-danger-light">{tr("Could not load model metrics.", "मॉडल आँकड़े लोड नहीं हो सके।")}</p>}
      {metrics?.total_detections === 0 && <p className="mb-3 text-sm text-text-secondary">{tr("No detection frames have been saved yet.", "अभी कोई डिटेक्शन फ़्रेम सहेजा नहीं गया है।")}</p>}
      <div className="grid gap-3 sm:grid-cols-3" aria-busy={loading}>
        <WorkspaceStat title={tr("Detection frames", "डिटेक्शन फ़्रेम")} icon={Activity}
          value={metrics ? number.format(metrics.total_detections) : "—"} note={tr("Saved detection records", "सहेजे गए डिटेक्शन रिकॉर्ड")} />
        <WorkspaceStat title={tr("Average confidence", "औसत कॉन्फ़िडेंस")} icon={ShieldAlert}
          value={metrics && classes.length ? percent.format(metrics.avg_confidence) : "—"} note={tr("Across detected objects", "पहचानी गई वस्तुओं का औसत")} />
        <WorkspaceStat title={tr("Average processing time", "औसत प्रोसेसिंग समय")} icon={Timer}
          value={metrics?.total_detections ? <>{number.format(metrics.avg_processing_time_ms)} <small className="text-sm text-text-secondary">ms</small></> : "—"}
          note={tr("Per saved detection frame", "प्रति सहेजा गया डिटेक्शन फ़्रेम")} />
      </div>
      {(classes.length > 0 || models.length > 0) && (
        <Card padding="sm" className="mt-3">
          <details>
            <summary className="cursor-pointer text-sm font-semibold">{tr("Detection classes and model versions", "डिटेक्शन श्रेणियाँ और मॉडल संस्करण")}</summary>
            <div className="mt-3 grid gap-4 sm:grid-cols-2">
              <MetricBreakdown title={tr("Detected objects by class", "श्रेणी के अनुसार पहचानी गई वस्तुएँ")} entries={classes} format={number.format} />
              <MetricBreakdown title={tr("Saved frames by model version", "मॉडल संस्करण के अनुसार सहेजे गए फ़्रेम")} entries={models} format={number.format} />
            </div>
          </details>
        </Card>
      )}
    </section>
  );
}

function MetricBreakdown({ title, entries, format }: { title: string; entries: [string, number][]; format: (value: number) => string }) {
  return entries.length > 0 && (
    <div className="min-w-0 text-sm">
      <h3 className="font-semibold">{title}</h3>
      <dl className="mt-1 divide-y divide-border">
        {entries.map(([name, total]) => <div key={name} className="flex items-center justify-between gap-3 py-2"><dt className="min-w-0 break-words text-text-secondary">{name}</dt><dd>{format(total)}</dd></div>)}
      </dl>
    </div>
  );
}
