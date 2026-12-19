"use client";

import { useCallback, useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { ArrowRight, Gauge, MessageSquare, RefreshCw, ShieldAlert, TriangleAlert, Truck } from "lucide-react";
import { DashboardTrend } from "@/components/dashboard/DashboardTrend";
import { WorkspaceAccount, useWorkspaceToken } from "@/components/dashboard/WorkspaceAccount";
import { WorkspaceDialog } from "@/components/dashboard/WorkspaceDialog";
import { WorkspaceHeader } from "@/components/dashboard/WorkspaceHeader";
import { WorkspaceStat } from "@/components/dashboard/WorkspaceStat";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { dashboardWindow, readDashboardRisk, readDashboardSpeed, readMessageTrend, readRiskTrend, readSpeedTrend, type DashboardRange, type DailyPoint } from "@/lib/dashboardData";
import { corridors, readRegisteredTrucks } from "@/lib/fleetRegistry";
import { demoDashboard, demoTrucks } from "@/lib/demoFleet";
import { cn } from "@/lib/utils";
import { apiClient } from "@/services/api";

type Load<T> = (signal: AbortSignal) => Promise<T>;
type Result<T> = { kind: "ready"; value: T } | { kind: "error" | "idle" | "loading"; value?: undefined };

function useDashboardResource<T>(load: Load<T> | null, refreshedAt: number): Result<T> {
  const [settled, setSettled] = useState<{ load: Load<T>; refreshedAt: number; result: Result<T> }>();
  useEffect(() => {
    if (!load) return;
    const controller = new AbortController();
    void load(controller.signal).then(
      (value) => { if (!controller.signal.aborted) setSettled({ load, refreshedAt, result: { kind: "ready", value } }); },
      () => { if (!controller.signal.aborted) setSettled({ load, refreshedAt, result: { kind: "error" } }); },
    );
    return () => controller.abort();
  }, [load, refreshedAt]);
  if (!load) return { kind: "idle" };
  if (settled?.load !== load || settled.refreshedAt !== refreshedAt) return { kind: "loading" };
  return settled.result;
}

async function readOpenHazardCount(signal: AbortSignal) {
  const hazards = await apiClient.getHazards({ openOnly: true, pageSize: 1, signal });
  return hazards.total;
}

export default function DashboardPage() {
  const token = useWorkspaceToken();
  return <Dashboard key={token || "signed-out"} signedIn={Boolean(token)} />;
}

function Dashboard({ signedIn }: { signedIn: boolean }) {
  const { tr, language } = useWorkspace();
  const [days, setDays] = useState<DashboardRange>(7);
  const [refreshedAt, setRefreshedAt] = useState(Date.now);
  const [signIn, setSignIn] = useState(false);
  const [paused, setPaused] = useState(false);
  const [demoTick, setDemoTick] = useState(0);
  useEffect(() => {
    if (signedIn || paused) return;
    const timer = window.setInterval(() => {
      if (!document.hidden) setDemoTick((tick) => tick + 1);
    }, 5000);
    return () => window.clearInterval(timer);
  }, [signedIn, paused]);
  const range = useMemo(() => dashboardWindow(days, refreshedAt), [days, refreshedAt]);
  const demo = signedIn ? null : demoDashboard(range.days, demoTick);
  const fleet = useDashboardResource(signedIn ? readRegisteredTrucks : null, refreshedAt);
  const hazards = useDashboardResource(signedIn ? readOpenHazardCount : null, refreshedAt);
  const trucks = fleet.value;

  const getSpeed = useCallback((signal: AbortSignal) => readDashboardSpeed(trucks!, signal), [trucks]);
  const getRisk = useCallback((signal: AbortSignal) => readDashboardRisk(trucks!, signal), [trucks]);
  const getSpeedTrend = useCallback((signal: AbortSignal) => readSpeedTrend(trucks!, range, signal), [trucks, range]);
  const getRiskTrend = useCallback((signal: AbortSignal) => readRiskTrend(trucks!, range, signal), [trucks, range]);
  const getMessages = useCallback((signal: AbortSignal) => readMessageTrend(trucks!, range, signal), [trucks, range]);

  const speed = useDashboardResource(trucks ? getSpeed : null, refreshedAt);
  const risk = useDashboardResource(trucks ? getRisk : null, refreshedAt);
  const speedTrend = useDashboardResource(trucks ? getSpeedTrend : null, refreshedAt);
  const riskTrend = useDashboardResource(trucks ? getRiskTrend : null, refreshedAt);
  const messageTrend = useDashboardResource(trucks ? getMessages : null, refreshedAt);

  const resources = [fleet, hazards, speed, risk, speedTrend, riskTrend, messageTrend];
  const error = resources.some(({ kind }) => kind === "error");
  const pending = resources.some(({ kind }) => kind === "loading");
  const visibleTrucks = demo ? demoTrucks : trucks;
  const onRoute = visibleTrucks?.filter(({ status }) => status === "on_route").length;
  const messages = demo?.messageCount ?? messageTrend.value?.reduce((total, { value }) => total + (value ?? 0), 0);
  const rate = new Intl.NumberFormat(language === "hi" ? "hi-IN" : "en-IN", { maximumFractionDigits: 1 });
  const count = new Intl.NumberFormat(language === "hi" ? "hi-IN" : "en-IN", { maximumFractionDigits: 0 });
  const day = new Intl.DateTimeFormat(language === "hi" ? "hi-IN" : "en-IN", { month: "short", day: "numeric", timeZone: "Asia/Kolkata" });
  const display = (value: number | null | undefined) => value == null ? "—" : count.format(value);
  const metric = (value: number | null | undefined) => demo
    ? <span key={value} className="inline-block motion-safe:animate-fade-in">{display(value)}</span>
    : display(value);
  const refreshLabel = error ? tr("Retry dashboard data", "डैशबोर्ड डेटा फिर लोड करें") : tr("Refresh dashboard", "डैशबोर्ड रीफ़्रेश करें");
  const refresh = () => setRefreshedAt(Date.now());
  const riskRows = demo?.corridorRisk ?? risk.value?.corridors ?? corridors.map(({ code, name }) => ({ id: code, name, score: null }));
  const chartStatus = (trend: Result<DailyPoint[]>, empty: string) => {
    if (demo) return "";
    if (trend.kind === "error" || fleet.kind === "error") return tr("Could not load chart data.", "चार्ट डेटा लोड नहीं हो सका।");
    if (trend.kind !== "ready") return tr("Loading chart…", "चार्ट लोड हो रहा है…");
    return empty;
  };

  return (
    <div className="fleet-dashboard space-y-5">
      <WorkspaceHeader title={["Dashboard", "डैशबोर्ड"]} description={[
        "Track fleet activity, road risk and vehicle-to-vehicle communications.",
        "बेड़े की गतिविधि, सड़क जोखिम और वाहन संदेश देखें।",
      ]} />

      {demo && (
        <Card padding="sm" className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <Badge variant="warning">{tr("Demo data", "डेमो डेटा")}</Badge>
            <p className="text-sm text-text-secondary">{tr("Eight fictional trucks with simulated activity.", "आठ काल्पनिक ट्रकों की सिमुलेटेड गतिविधि।")}</p>
          </div>
          <div className="flex gap-2">
            <Button type="button" variant="ghost" onClick={() => setPaused((value) => !value)}>
              {paused ? tr("Resume demo", "डेमो फिर चलाएँ") : tr("Pause demo", "डेमो रोकें")}
            </Button>
            <Button type="button" variant="secondary" onClick={() => setSignIn(true)}>{tr("Sign in", "साइन इन करें")}</Button>
          </div>
        </Card>
      )}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="text-sm text-text-secondary">
          {demo ? (paused ? tr("Demo paused", "डेमो रुका हुआ है") : tr("Demo snapshot · refreshes every 5 seconds", "डेमो स्थिति · हर 5 सेकंड में अपडेट"))
            : tr("Fleet snapshot and saved activity · may include simulation data", "बेड़े की स्थिति और सहेजी गई गतिविधि · सिमुलेशन डेटा शामिल हो सकता है")}
        </p>
        <div className="flex max-w-full items-center gap-2">
          {signedIn && (
            <Button type="button" variant="secondary" className="h-11 w-11 shrink-0 p-0" aria-label={refreshLabel} title={refreshLabel}
              disabled={pending && !error} onClick={refresh}><RefreshCw size={16} aria-hidden /></Button>
          )}
          <select className="min-h-11 min-w-0 rounded-xl border border-border bg-background px-3 text-sm text-text-primary"
            aria-label={tr("Chart time range", "चार्ट समय सीमा")} value={days} onChange={(event) => setDays(event.target.value === "30" ? 30 : 7)}>
            <option value={7}>{tr("Last 7 days", "पिछले 7 दिन")}</option>
            <option value={30}>{tr("Last 30 days", "पिछले 30 दिन")}</option>
          </select>
        </div>
      </div>

      {error && <p role="alert" className="text-sm text-danger-light">{tr("Some dashboard data could not be loaded. Use Refresh to retry.", "कुछ डैशबोर्ड डेटा लोड नहीं हो सका। फिर कोशिश करने के लिए रीफ़्रेश करें।")}</p>}
      {pending && !error && <p role="status" className="sr-only">{tr("Loading dashboard data…", "डैशबोर्ड डेटा लोड हो रहा है…")}</p>}

      <div className="grid gap-3 sm:grid-cols-2 xl:grid-cols-5" aria-busy={pending}>
        <WorkspaceStat title={tr("Total trucks", "कुल ट्रक")} value={display(visibleTrucks?.length)}
          note={onRoute === undefined ? tr("Registered vehicles", "पंजीकृत वाहन") : tr(count.format(onRoute) + " on route", count.format(onRoute) + " मार्ग पर")} icon={Truck} />
        <WorkspaceStat title={tr("Avg. speed", "औसत गति")} value={<>{metric(demo?.speed ?? speed.value)} <small className="text-sm text-text-secondary">km/h</small></>}
          note={tr("Latest readings · trucks on route", "मार्ग पर ट्रकों की नवीनतम रीडिंग")} icon={Gauge} />
        <WorkspaceStat title={tr("Active hazards", "सक्रिय खतरे")} value={metric(demo?.hazards ?? hazards.value)}
          note={tr("Open road reports", "खुली सड़क रिपोर्टें")} icon={TriangleAlert} />
        <WorkspaceStat title={tr("Avg. risk score", "औसत जोखिम स्कोर")} value={<>{metric(demo?.risk ?? risk.value?.score)}<small className="text-sm text-text-secondary"> / 100</small></>}
          note={tr("Latest saved truck assessments", "ट्रकों के नवीनतम सहेजे गए आकलन")} icon={ShieldAlert} />
        <WorkspaceStat title={tr("V2V messages", "V2V संदेश")} value={metric(messages)}
          note={tr("In selected period", "चुनी गई अवधि में")} icon={MessageSquare} />
      </div>

      <div className="grid gap-3 lg:grid-cols-3">
        <DashboardTrend title={tr("Average speed", "औसत गति")} unit="km/h" values={demo?.speedTrend ?? speedTrend.value} color="#8b5cf6"
          date={day.format} number={rate.format} status={chartStatus(speedTrend, tr("No speed readings in this period.", "इस अवधि में गति रीडिंग उपलब्ध नहीं है।"))} />
        <DashboardTrend title={tr("Risk score", "जोखिम स्कोर")} unit={tr("Score / 100", "स्कोर / 100")} values={demo?.riskTrend ?? riskTrend.value} color="#e8799a" limit={100}
          date={day.format} number={rate.format} status={chartStatus(riskTrend, tr("No risk assessments in this period.", "इस अवधि में जोखिम आकलन उपलब्ध नहीं है।"))} />
        <DashboardTrend title={tr("V2V activity", "V2V गतिविधि")} unit={tr("Messages per day", "प्रतिदिन संदेश")} values={demo?.messages ?? (messages ? messageTrend.value : undefined)} color="var(--dashboard-v2v)" wholeNumbers
          date={day.format} number={count.format} status={chartStatus(messageTrend, tr("No truck messages in this period.", "इस अवधि में ट्रक संदेश उपलब्ध नहीं हैं।"))} />
      </div>

      <Card padding="none" className="p-4 sm:p-5">
        <div className="flex flex-wrap items-start justify-between gap-3">
          <div>
            <h2 className="text-lg font-semibold">{tr("Risk assessment", "जोखिम आकलन")}</h2>
            <p className="text-sm text-text-secondary">{tr("Highest latest saved truck score by corridor.", "मार्ग के अनुसार ट्रकों का उच्चतम नवीनतम सहेजा गया स्कोर।")}</p>
          </div>
          <Button asChild variant="secondary" className="min-h-11 px-3.5">
            <Link href="/dashboard/notifications">{tr("View alerts", "अलर्ट देखें")} <ArrowRight size={16} aria-hidden /></Link>
          </Button>
        </div>
        <div className="mt-4 grid gap-3 md:grid-cols-3">
          {riskRows.map(({ id, name, score }) => {
            const label = name || tr("Unknown corridor", "अज्ञात मार्ग");
            return (
              <div key={id} className="min-w-0 rounded-xl border border-border p-3">
                <div className="flex flex-wrap items-center justify-between gap-2 text-sm">
                  <span className="break-words font-medium">{label}</span>
                  <Badge className={cn("max-w-full border-transparent text-xs font-semibold",
                    score === null ? "bg-background-elevated text-text-secondary" :
                      score >= 75 ? "bg-rose-500/10 dashboard-risk-high" : score > 0 ? "bg-amber-500/10 dashboard-risk-medium" : "bg-emerald-500/10 dashboard-risk-low")}>
                    {score === null ? "—" : display(score) + " / 100"}
                  </Badge>
                </div>
                {score === null ? (
                  <p className="mt-2 text-xs text-text-secondary">
                    {risk.kind === "loading" || fleet.kind === "loading" ? tr("Loading assessment…", "आकलन लोड हो रहा है…")
                      : risk.kind === "error" || fleet.kind === "error" ? tr("Assessment unavailable", "आकलन उपलब्ध नहीं है")
                        : tr("No saved assessment", "सहेजा गया आकलन उपलब्ध नहीं है")}
                  </p>
                ) : <progress className="mt-2 h-2 w-full accent-violet-600" aria-label={tr(label + " risk", label + " जोखिम")} value={score} max={100} />}
              </div>
            );
          })}
        </div>
      </Card>

      {signIn && (
        <WorkspaceDialog title={tr("Sign in", "साइन इन करें")} closeLabel={tr("Close", "बंद करें")} onClose={() => setSignIn(false)}>
          <WorkspaceAccount />
        </WorkspaceDialog>
      )}
    </div>
  );
}
