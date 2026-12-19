"use client";

import type { ReactNode } from "react";
import { DemoBanner, useDemoWorkspace } from "@/components/dashboard/DemoWorkspace";
import { WorkspaceHeader } from "@/components/dashboard/WorkspaceHeader";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { Card } from "@/components/ui/Card";

export function DemoPage({ title, description, children }: {
  title: readonly [string, string]; description: readonly [string, string]; children: ReactNode;
}) {
  const { snapshot } = useDemoWorkspace();
  const { language, tr } = useWorkspace();
  return (
    <div className="space-y-5">
      <WorkspaceHeader title={title} description={description} />
      <DemoBanner />
      <p className="text-xs text-text-secondary">
        {tr("Scenario step", "परिदृश्य चरण")} {snapshot.tick + 1}
        {snapshot.timestamp >= 86_400_000 && <> · <time dateTime={new Date(snapshot.timestamp).toISOString()}>
          {new Date(snapshot.timestamp).toLocaleTimeString(language === "hi" ? "hi-IN" : "en-IN", { timeZone: "Asia/Kolkata" })}
        </time> IST</>}
      </p>
      {children}
    </div>
  );
}

export function DemoTruckPicker({ onSelect }: { onSelect?: () => void } = {}) {
  const { snapshot, selectedTruck, selectTruck } = useDemoWorkspace();
  const { tr } = useWorkspace();
  return (
    <label className="flex flex-wrap items-center gap-2 text-sm text-text-secondary">
      {tr("Demo truck", "डेमो ट्रक")}
      <select value={selectedTruck} onChange={(event) => { selectTruck(event.target.value); onSelect?.(); }}
        className="rounded-xl border border-border bg-background px-3 py-2 text-text-primary">
        {snapshot.readings.map(({ truck }) => <option key={truck.id} value={truck.id}>{truck.registration} · {truck.driver}</option>)}
      </select>
    </label>
  );
}

export function DemoTable({ heading, columns, rows, empty }: {
  heading: string; columns: string[]; rows: { id: string; cells: ReactNode[] }[]; empty: string;
}) {
  return (
    <Card padding="sm">
      <h2 className="mb-3 text-lg font-semibold">{heading}</h2>
      {rows.length ? (
        <div className="overflow-x-auto">
          <table className="w-full text-left text-sm">
            <thead className="text-text-secondary">
              <tr>{columns.map((label) => <th key={label} scope="col" className="px-2 pb-2 pr-4">{label}</th>)}</tr>
            </thead>
            <tbody className="divide-y divide-border">
              {rows.map(({ id, cells }) => <tr key={id}>{cells.map((cell, index) => <td key={columns[index]} className="px-2 py-2.5 pr-4">{cell}</td>)}</tr>)}
            </tbody>
          </table>
        </div>
      ) : <p className="text-sm text-text-secondary">{empty}</p>}
    </Card>
  );
}
