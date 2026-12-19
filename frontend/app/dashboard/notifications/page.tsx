"use client";

import { DemoBoundary } from "@/components/dashboard/DemoWorkspace";
import { DemoNotifications } from "@/components/dashboard/DemoSafetyViews";

import { useEffect, useState } from "react";
import Link from "next/link";
import { ChevronLeft, ChevronRight, MapPin, TriangleAlert } from "lucide-react";
import { CorridorSpeedAdvisories } from "@/components/dashboard/CorridorSpeedAdvisories";
import { HazardActions } from "@/components/dashboard/HazardActions";
import { WorkspaceAccount, useWorkspaceToken } from "@/components/dashboard/WorkspaceAccount";
import { WorkspaceDialog } from "@/components/dashboard/WorkspaceDialog";
import { WorkspaceHeader } from "@/components/dashboard/WorkspaceHeader";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { namedCorridor } from "@/lib/fleetRegistry";
import { hazardMapLink, savedMapPoint } from "@/lib/mapLinks";
import { readAlerts, type AlertFilter } from "@/lib/notificationsData";
import { cn } from "@/lib/utils";
import type { HazardRecord } from "@/types";

const severityLabels: Record<HazardRecord["severity"], readonly [string, string]> = {
  low: ["Low", "कम"], medium: ["Moderate", "मध्यम"], high: ["High", "उच्च"], critical: ["Critical", "गंभीर"],
};
const statusLabels: Record<Exclude<HazardRecord["status"], "active">, readonly [string, string]> = {
  acknowledged: ["Acknowledged", "स्वीकृत"], resolved: ["Resolved", "हल किया गया"], expired: ["Expired", "अवधि समाप्त"],
};
const reportTitles: Record<string, readonly [string, string]> = {
  weather_hazard: ["Weather hazard", "मौसम संबंधी खतरा"], poor_visibility: ["Poor visibility", "कम दृश्यता"],
  road_debris: ["Road debris", "सड़क पर मलबा"], pothole: ["Pothole", "गड्ढा"],
  fallen_object: ["Fallen object", "गिरी हुई वस्तु"], construction: ["Construction", "निर्माण कार्य"],
};

type AlertResults = Awaited<ReturnType<typeof readAlerts>>;

export default function NotificationsPage() {
  return <DemoBoundary demo={<DemoNotifications />}><NotificationsPageContent /></DemoBoundary>;
}

function NotificationsPageContent() {
  const token = useWorkspaceToken();
  return <Notifications key={token || "signed-out"} signedIn={Boolean(token)} />;
}

function Notifications({ signedIn }: { signedIn: boolean }) {
  const { tr } = useWorkspace();
  const [signIn, setSignIn] = useState(false);

  return (
    <div className="notifications-workspace space-y-5">
      <WorkspaceHeader title={["Notifications", "सूचनाएँ"]} description={[
        "Review rural road hazards and speed advisories across your corridors.",
        "ग्रामीण सड़क खतरों और गति संबंधी सूचनाओं की समीक्षा करें।",
      ]} />
      <RuralHazardAlerts signedIn={signedIn} onSignIn={() => setSignIn(true)} />
      <CorridorSpeedAdvisories signedIn={signedIn} />
      {signIn && (
        <WorkspaceDialog title={tr("Sign in", "साइन इन करें")} closeLabel={tr("Close", "बंद करें")} onClose={() => setSignIn(false)}>
          <WorkspaceAccount />
        </WorkspaceDialog>
      )}
    </div>
  );
}

function RuralHazardAlerts({ signedIn, onSignIn }: { signedIn: boolean; onSignIn: () => void }) {
  const { tr, language } = useWorkspace();
  const [filter, setFilter] = useState<AlertFilter>("active");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<AlertResults>();
  const [failed, setFailed] = useState(false);
  const [message, setMessage] = useState("");
  const count = new Intl.NumberFormat(language === "hi" ? "hi-IN" : "en-IN");
  const refresh = () => setRevision((value) => value + 1);

  useEffect(() => {
    if (!signedIn) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;

    async function load() {
      try {
        const data = await readAlerts(filter, page, controller.signal);
        if (controller.signal.aborted) return;
        if (page > Math.max(data.total_pages, 1)) {
          setPage(Math.max(data.total_pages, 1));
          return;
        }
        setResult(data);
        setFailed(false);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
      if (!controller.signal.aborted) timer = setTimeout(load, 30_000);
    }
    void load();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [filter, page, revision, signedIn]);

  function changePage(next: number) {
    setResult(undefined);
    setFailed(false);
    setPage(next);
  }

  function changeFilter(next: AlertFilter) {
    setMessage("");
    changePage(1);
    setFilter(next);
  }

  function applyStatus(updated: HazardRecord) {
    setMessage(updated.status === "resolved" ? tr("Alert resolved.", "अलर्ट हल हो गया।") : tr("Alert acknowledged.", "अलर्ट स्वीकार कर लिया गया।"));
    setResult((previous) => {
      const original = previous?.data.find(({ id }) => id === updated.id);
      if (!previous || !original) return previous;
      const keep = filter === "all" || (filter === "active" && (updated.status === "active" || updated.status === "acknowledged"))
        || (filter === "resolved" && updated.status === "resolved");
      const removedFromOpen = updated.status === "resolved" && (original.status === "active" || original.status === "acknowledged");
      return {
        ...previous,
        data: previous.data.flatMap((hazard) => hazard.id === updated.id ? (keep ? [updated] : []) : [hazard]),
        activeTotal: previous.activeTotal === null ? null : Math.max(0, previous.activeTotal - Number(removedFromOpen)),
        total: previous.total - Number(!keep),
      };
    });
    refresh();
  }

  return (
    <Card padding="none" className="p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h2 className="text-lg font-semibold">{tr("Rural hazard alerts", "ग्रामीण सड़क अलर्ट")}</h2>
          {result?.activeTotal != null && <p className="text-sm text-text-secondary">
            {count.format(result.activeTotal)} {tr("active reports", "सक्रिय रिपोर्ट")}
          </p>}
        </div>
        <select aria-label={tr("Alert status", "अलर्ट स्थिति")} value={filter} disabled={!signedIn}
          onChange={(event) => changeFilter(event.target.value as AlertFilter)}
          className="min-h-11 max-w-full rounded-xl border border-border bg-background px-3 text-sm text-text-primary">
          <option value="active">{tr("Active", "सक्रिय")}</option>
          <option value="resolved">{tr("Resolved", "हल किए गए")}</option>
          <option value="all">{tr("All alerts", "सभी अलर्ट")}</option>
        </select>
      </div>
      {message && <p role="status" className="mt-3 w-fit rounded-full px-2.5 py-1 text-sm notice-good">{message}</p>}
      {!signedIn && <div className="mt-4 flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-secondary">{tr("Sign in to view alerts and speed advisories.", "अलर्ट और गति संबंधी सलाह देखने के लिए साइन इन करें।")}</p>
        <Button type="button" variant="secondary" onClick={onSignIn}>{tr("Sign in", "साइन इन करें")}</Button>
      </div>}
      {signedIn && !result && !failed && <p role="status" className="mt-4 text-sm text-text-secondary">{tr("Loading alerts…", "अलर्ट लोड हो रहे हैं…")}</p>}
      {failed && <div className="mt-4 flex flex-wrap items-center gap-3">
        <p role="alert" className="text-sm text-danger-light">{tr("Could not refresh hazard alerts.", "खतरे के अलर्ट रीफ़्रेश नहीं हो सके।")}</p>
        <Button type="button" variant="secondary" onClick={refresh}>{tr("Retry alerts", "अलर्ट फिर लोड करें")}</Button>
      </div>}
      {result && <div className="mt-4 divide-y divide-border">
        {result.data.length === 0 && <p className="py-3 text-sm text-text-secondary">{tr("No reports in this view.", "इस दृश्य में कोई रिपोर्ट नहीं है।")}</p>}
        {result.data.map((hazard) => <AlertRow key={hazard.id} hazard={hazard}
          road={hazard.road_segment_id ? result.roads.get(hazard.road_segment_id) ?? null : null}
          onChange={applyStatus} onConflict={refresh} />)}
      </div>}
      {!!result && result.total_pages > 1 && (
        <nav className="flex flex-wrap items-center justify-end gap-2 border-t border-border pt-3" aria-label={tr("Alert pages", "अलर्ट के पृष्ठ")}>
          <span className="text-sm text-text-secondary">{count.format(page)} / {count.format(result.total_pages)}</span>
          <Button type="button" variant="secondary" className="h-11 w-11 p-0" aria-label={tr("Previous page", "पिछला पृष्ठ")} disabled={page === 1} onClick={() => changePage(page - 1)}><ChevronLeft size={18} aria-hidden /></Button>
          <Button type="button" variant="secondary" className="h-11 w-11 p-0" aria-label={tr("Next page", "अगला पृष्ठ")} disabled={page >= result.total_pages} onClick={() => changePage(page + 1)}><ChevronRight size={18} aria-hidden /></Button>
        </nav>
      )}
    </Card>
  );
}

function AlertRow({ hazard, road, onChange, onConflict }: {
  hazard: HazardRecord; road: string | null; onChange: (record: HazardRecord) => void; onConflict: () => void;
}) {
  const { tr, language } = useWorkspace();
  const date = new Date(hazard.created_at);
  const time = Number.isNaN(date.getTime()) ? null : new Intl.DateTimeFormat(language === "hi" ? "hi-IN" : "en-IN", {
    dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata",
  }).format(date) + " IST";
  const label = reportTitles[hazard.type];
  const title = typeof hazard.metadata?.title === "string" && hazard.metadata.title.trim()
    ? hazard.metadata.title.trim() : label ? tr(...label) : hazard.type.replace(/_/g, " ");
  const severity = hazard.severity === "critical" || hazard.severity === "high"
    ? "notice-danger" : hazard.severity === "medium" ? "notice-warning" : "notice-neutral";
  const state = hazard.status === "resolved" ? "notice-good" : "notice-neutral";
  const point = savedMapPoint(hazard.location);
  const roadLabel = road ? namedCorridor(road)?.code ?? road : null;

  return (
    <article className="flex flex-wrap items-start gap-3 py-4">
      <span className={cn("grid h-10 w-10 shrink-0 place-items-center rounded-xl", severity)}><TriangleAlert size={19} aria-hidden /></span>
      <div className="min-w-0 flex-1 basis-48 break-words">
        <div className="flex flex-wrap items-center gap-2">
          <h3 className="text-base font-semibold first-letter:uppercase">{title}</h3>
          <Badge className={cn("border-transparent text-xs font-semibold", severity)}>{tr(...severityLabels[hazard.severity])}</Badge>
          {hazard.status !== "active" && <Badge className={cn("border-transparent text-xs font-semibold", state)}>{tr(...statusLabels[hazard.status])}</Badge>}
          {(hazard.metadata?.source === "simulated" || hazard.detection_method === "simulated") && <Badge variant="info">{tr("Simulated", "सिमुलेटेड")}</Badge>}
        </div>
        {(roadLabel || time) && <p className="mt-1 text-sm text-text-secondary">{[roadLabel, time].filter(Boolean).join(" · ")}</p>}
        {hazard.description && <p className="mt-1 text-sm">{hazard.description}</p>}
      </div>
      <div className="flex min-w-0 flex-wrap gap-2">
        <Button asChild={Boolean(point)} type="button" variant="secondary" className="min-h-11 gap-2 px-3.5" disabled={!point}
          title={point ? undefined : tr("No saved location", "सहेजा गया स्थान उपलब्ध नहीं है")}>
          {point ? <Link href={hazardMapLink(hazard.id)}><MapPin size={16} aria-hidden />{tr("Map", "मानचित्र")}</Link> : <><MapPin size={16} aria-hidden />{tr("Map", "मानचित्र")}</>}
        </Button>
        <HazardActions hazard={hazard} onChange={onChange} onConflict={onConflict} layout="inline" />
      </div>
    </article>
  );
}
