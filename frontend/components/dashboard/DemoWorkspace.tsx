"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { publicDemo } from "@/lib/publicDemo";
import { Badge } from "@/components/ui/Badge";
import { WorkspaceAccount, useWorkspaceToken } from "@/components/dashboard/WorkspaceAccount";
import { WorkspaceDialog } from "@/components/dashboard/WorkspaceDialog";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { DEMO_STEP_MS, DEMO_TOTAL_STEPS, demoCheckpoints, demoSnapshot, demoTrucks, type DemoSnapshot } from "@/lib/demoFleet";

const clockKey = "fleet-guard-demo-clock";
const truckKey = "fleet-guard-demo-truck";
type Clock = { origin: number; elapsed: number; runningFrom: number | null };
type DemoState = {
  snapshot: DemoSnapshot;
  selectedTruck: string;
  selectTruck: (id: string) => void;
  paused: boolean;
  ready: boolean;
  toggle: () => void;
  seek: (step: number) => void;
  replay: () => void;
};
const DemoContext = createContext<DemoState | null>(null);

function elapsedAt(clock: Clock, now: number) {
  return clock.elapsed + (clock.runningFrom === null ? 0 : Math.max(0, now - clock.runningFrom));
}

function readClock(now: number): Clock {
  try {
    const stored = JSON.parse(localStorage.getItem(clockKey) ?? "null");
    if (stored && Number.isFinite(stored.origin) && Number.isFinite(stored.elapsed) && stored.elapsed >= 0
      && (stored.runningFrom === null || Number.isFinite(stored.runningFrom))) return stored;
  } catch { /* Keep the demo running when browser storage is unavailable. */ }
  const clock = {
    origin: now,
    elapsed: 0,
    runningFrom: window.matchMedia("(prefers-reduced-motion: reduce)").matches ? null : now,
  };
  saveClock(clock);
  return clock;
}

function saveClock(clock: Clock) {
  try { localStorage.setItem(clockKey, JSON.stringify(clock)); } catch { /* In-memory mode. */ }
}

export function DemoWorkspace({ children }: { children: ReactNode }) {
  const token = useWorkspaceToken();
  const [clock, setClock] = useState<Clock>({ origin: 0, elapsed: 0, runningFrom: null });
  const [tick, setTick] = useState(0);
  const [selectedTruck, setSelectedTruck] = useState(demoTrucks[0].id);
  useEffect(() => {
    try {
      const saved = sessionStorage.getItem(truckKey);
      if (saved && demoTrucks.some(({ id }) => id === saved)) setSelectedTruck(saved);
    } catch { /* Use the in-memory selection when storage is unavailable. */ }

    function sync() {
      const now = Date.now();
      const next = readClock(now);
      setClock(next);
      setTick(Math.floor(elapsedAt(next, now) / DEMO_STEP_MS));
    }
    function onStorage(event: StorageEvent) { if (event.key === clockKey || event.key === null) sync(); }
    sync();
    window.addEventListener("storage", onStorage);
    return () => window.removeEventListener("storage", onStorage);
  }, []);
  useEffect(() => {
    if (token || !clock.origin || clock.runningFrom === null) return;
    const refresh = () => {
      if (!document.hidden) setTick(Math.floor(elapsedAt(clock, Date.now()) / DEMO_STEP_MS));
    };
    refresh();
    const timer = window.setInterval(refresh, 500);
    document.addEventListener("visibilitychange", refresh);
    return () => {
      window.clearInterval(timer);
      document.removeEventListener("visibilitychange", refresh);
    };
  }, [clock, token]);

  const step = tick % DEMO_TOTAL_STEPS;
  const runStartedAt = clock.origin + (tick - step) * DEMO_STEP_MS;
  const snapshot = useMemo(() => demoSnapshot(step, runStartedAt), [step, runStartedAt]);
  function selectTruck(id: string) {
    setSelectedTruck(id);
    try { sessionStorage.setItem(truckKey, id); } catch { /* In-memory mode. */ }
  }
  function apply(next: Clock) {
    saveClock(next);
    setClock(next);
    setTick(Math.floor(next.elapsed / DEMO_STEP_MS));
  }
  function toggle() {
    const now = Date.now();
    apply({ ...clock, elapsed: elapsedAt(clock, now), runningFrom: clock.runningFrom === null ? now : null });
  }
  function seek(target: number) {
    const runStart = (tick - step) * DEMO_STEP_MS;
    apply({ ...clock, elapsed: runStart + target * DEMO_STEP_MS, runningFrom: null });
  }
  function replay() {
    const now = Date.now();
    apply({ origin: now, elapsed: 0, runningFrom: now });
  }
  return <DemoContext.Provider value={{
    snapshot, selectedTruck, selectTruck, paused: clock.runningFrom === null,
    ready: Boolean(clock.origin), toggle, seek, replay,
  }}>{children}</DemoContext.Provider>;
}

export function useDemoWorkspace() {
  const demo = useContext(DemoContext);
  if (!demo) throw new Error("Demo views require the dashboard layout");
  return demo;
}

export function DemoBanner() {
  const { tr } = useWorkspace();
  const { snapshot, ready, paused, toggle, replay, seek } = useDemoWorkspace();
  const [signIn, setSignIn] = useState(false);
  const timelineLabel = tr("Demo timeline", "डेमो समयरेखा");
  const totalSeconds = DEMO_TOTAL_STEPS * DEMO_STEP_MS / 1000;
  const elapsedSeconds = snapshot.tick * DEMO_STEP_MS / 1000;
  const formatTime = (seconds: number) => `${Math.floor(seconds / 60)}:${String(seconds % 60).padStart(2, "0")}`;
  return (
    <section aria-label={tr("Eight-truck demo", "आठ ट्रकों का डेमो")}
      className="space-y-3 rounded-xl border border-border bg-background-elevated/40 px-4 py-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2">
          <Badge variant="warning">{tr("Demo data", "डेमो डेटा")}</Badge>
          <p className="text-sm text-text-secondary" role="status">{paused ? tr("Demo paused", "डेमो रुका है") : tr("Eight fictional trucks · replaying", "आठ काल्पनिक ट्रक · डेमो चल रहा है")}</p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Button type="button" size="sm" variant="ghost" disabled={!ready} onClick={toggle}>{paused ? tr("Resume demo", "डेमो फिर चलाएँ") : tr("Pause demo", "डेमो रोकें")}</Button>
          <Button type="button" size="sm" variant="secondary" disabled={!ready} onClick={replay}>{tr("Replay from start", "शुरुआत से चलाएँ")}</Button>
          {!publicDemo && <Button type="button" size="sm" variant="secondary" onClick={() => setSignIn(true)}>{tr("Sign in", "साइन इन करें")}</Button>}
        </div>
      </div>
      <label className="block space-y-1 text-sm text-text-secondary">
        <span className="flex flex-wrap justify-between gap-x-2">
          <span>{timelineLabel}</span>
          <span className="tabular-nums" aria-hidden>{formatTime(elapsedSeconds)} / {formatTime(totalSeconds)}</span>
        </span>
        <input type="range" className="block h-6 w-full cursor-pointer accent-primary" min={0} max={DEMO_TOTAL_STEPS - 1}
          value={snapshot.tick} disabled={!ready} aria-label={timelineLabel}
          aria-valuetext={tr(`${elapsedSeconds} of ${totalSeconds} seconds`, `${totalSeconds} में से ${elapsedSeconds} सेकंड`)}
          onChange={(event) => seek(event.currentTarget.valueAsNumber)} />
      </label>
      <div className="flex flex-wrap gap-2" role="group" aria-label={tr("Jump to a demo scene", "डेमो दृश्य पर जाएँ")}>
        {demoCheckpoints.map(({ step, label }) => (
          <Button key={step} type="button" size="sm" variant="ghost" disabled={!ready}
            aria-pressed={snapshot.tick === step} onClick={() => seek(step)}
            className="aria-pressed:bg-primary/15 aria-pressed:text-primary-light">
            {formatTime(step * DEMO_STEP_MS / 1000)} {tr(label[0], label[1])}
          </Button>
        ))}
      </div>
      {signIn && <WorkspaceDialog title={tr("Sign in", "साइन इन करें")} closeLabel={tr("Close", "बंद करें")} onClose={() => setSignIn(false)}><WorkspaceAccount allowRegistration /></WorkspaceDialog>}
    </section>
  );
}

export function DemoBoundary({ demo, children }: { demo: ReactNode; children: ReactNode }) {
  return useWorkspaceToken() ? children : demo;
}
