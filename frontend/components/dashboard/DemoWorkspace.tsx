"use client";

import { createContext, useContext, useEffect, useMemo, useState, type ReactNode } from "react";
import { Button } from "@/components/ui/Button";
import { Badge } from "@/components/ui/Badge";
import { WorkspaceAccount, useWorkspaceToken } from "@/components/dashboard/WorkspaceAccount";
import { WorkspaceDialog } from "@/components/dashboard/WorkspaceDialog";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { DEMO_STEP_MS, demoSnapshot, demoTrucks, type DemoSnapshot } from "@/lib/demoFleet";

const clockKey = "fleet-guard-demo-clock";
type Clock = { origin: number; elapsed: number; runningFrom: number | null };
type DemoState = { snapshot: DemoSnapshot; selectedTruck: string; selectTruck: (id: string) => void; paused: boolean; toggle: () => void };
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
  const clock = { origin: now, elapsed: 0, runningFrom: now };
  saveClock(clock);
  return clock;
}

function saveClock(clock: Clock) {
  try { localStorage.setItem(clockKey, JSON.stringify(clock)); } catch { /* In-memory mode. */ }
}

export function DemoWorkspace({ children }: { children: ReactNode }) {
  const token = useWorkspaceToken();
  const [clock, setClock] = useState<Clock>({ origin: 0, elapsed: 0, runningFrom: 0 });
  const [tick, setTick] = useState(0);
  const [selectedTruck, selectTruck] = useState(demoTrucks[0].id);
  useEffect(() => {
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

  const snapshot = useMemo(() => demoSnapshot(tick, clock.origin), [tick, clock.origin]);
  function toggle() {
    const now = Date.now();
    const next = { origin: clock.origin || now, elapsed: clock.origin ? elapsedAt(clock, now) : 0,
      runningFrom: clock.runningFrom === null ? now : null };
    saveClock(next);
    setClock(next);
    setTick(Math.floor(next.elapsed / DEMO_STEP_MS));
  }
  return <DemoContext.Provider value={{ snapshot, selectedTruck, selectTruck, paused: clock.runningFrom === null, toggle }}>{children}</DemoContext.Provider>;
}

export function useDemoWorkspace() {
  const demo = useContext(DemoContext);
  if (!demo) throw new Error("Demo views require the dashboard layout");
  return demo;
}

export function DemoBanner() {
  const { tr } = useWorkspace();
  const { paused, toggle } = useDemoWorkspace();
  const [signIn, setSignIn] = useState(false);
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-border bg-background-elevated/40 px-4 py-3">
      <div className="flex flex-wrap items-center gap-2">
        <Badge variant="warning">{tr("Demo data", "डेमो डेटा")}</Badge>
        <p className="text-sm text-text-secondary">{paused ? tr("Demo paused", "डेमो रुका है") : tr("Eight fictional trucks · updates every 5 seconds", "आठ काल्पनिक ट्रक · हर 5 सेकंड में अपडेट")}</p>
      </div>
      <div className="flex gap-2">
        <Button type="button" variant="ghost" onClick={toggle}>{paused ? tr("Resume demo", "डेमो फिर चलाएँ") : tr("Pause demo", "डेमो रोकें")}</Button>
        <Button type="button" variant="secondary" onClick={() => setSignIn(true)}>{tr("Sign in", "साइन इन करें")}</Button>
      </div>
      {signIn && <WorkspaceDialog title={tr("Sign in", "साइन इन करें")} closeLabel={tr("Close", "बंद करें")} onClose={() => setSignIn(false)}><WorkspaceAccount allowRegistration /></WorkspaceDialog>}
    </div>
  );
}

export function DemoBoundary({ demo, children }: { demo: ReactNode; children: ReactNode }) {
  return useWorkspaceToken() ? children : demo;
}
