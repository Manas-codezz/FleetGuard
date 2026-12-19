"use client";

import { DemoBoundary } from "@/components/dashboard/DemoWorkspace";
import { DemoMessages } from "@/components/dashboard/DemoVehicleViews";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DriverMessageComposer } from "@/components/dashboard/DriverMessageComposer";
import { DriverMessageHistory } from "@/components/dashboard/DriverMessageHistory";
import { DriverTextInbox } from "@/components/dashboard/DriverTextInbox";
import { WorkspaceAccount, useWorkspaceToken } from "@/components/dashboard/WorkspaceAccount";
import { WorkspaceDialog } from "@/components/dashboard/WorkspaceDialog";
import { WorkspaceHeader } from "@/components/dashboard/WorkspaceHeader";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { Button } from "@/components/ui/Button";
import { useSimulation } from "@/hooks/useSimulation";
import { readMessageVehicles, type MessageVehicle } from "@/lib/driverMessages";
import type { SavedV2VMessage } from "@/types";

export default function DriverMessagesPage() {
  return <DemoBoundary demo={<DemoMessages />}><DriverMessagesPageContent /></DemoBoundary>;
}

function DriverMessagesPageContent() {
  const token = useWorkspaceToken();
  return <DriverMessages key={token || "signed-out"} />;
}

function DriverMessages() {
  const { tr } = useWorkspace();
  const [view, setView] = useState<"text" | "hazards">("text");

  return (
    <div className="space-y-5">
      <WorkspaceHeader title={["Driver Messages", "चालक संदेश"]} description={[
        "Message another registered driver or share saved hazards with nearby vehicles.",
        "किसी दूसरे पंजीकृत चालक को संदेश भेजें या पास के वाहनों के साथ सहेजे गए खतरे साझा करें।",
      ]} />
      <div className="flex flex-wrap gap-2" role="group" aria-label={tr("Message type", "संदेश प्रकार")}>
        <Button type="button" size="sm" variant={view === "text" ? "primary" : "secondary"} aria-pressed={view === "text"} onClick={() => setView("text")}>
          {tr("Text messages", "टेक्स्ट संदेश")}
        </Button>
        <Button type="button" size="sm" variant={view === "hazards" ? "primary" : "secondary"} aria-pressed={view === "hazards"} onClick={() => setView("hazards")}>
          {tr("V2V hazard alerts", "V2V खतरे की चेतावनियाँ")}
        </Button>
      </div>
      {view === "text" ? <DriverTextInbox /> : <HazardMessages />}
    </div>
  );
}

function HazardMessages() {
  const { tr } = useWorkspace();
  const simulation = useSimulation(false, "v2v_pair");
  const [vehicles, setVehicles] = useState<MessageVehicle[]>([]);
  const [vehiclesFailed, setVehiclesFailed] = useState(false);
  const [delivery, setDelivery] = useState<SavedV2VMessage>();
  const [revision, setRevision] = useState(0);
  const [signIn, setSignIn] = useState(false);
  const running = Boolean(simulation.status?.running);

  useEffect(() => {
    const controller = new AbortController();
    void readMessageVehicles(controller.signal).then(
      (items) => { if (!controller.signal.aborted) { setVehicles(items); setVehiclesFailed(false); } },
      () => { if (!controller.signal.aborted) setVehiclesFailed(true); },
    );
    return () => controller.abort();
  }, [revision, running]);

  const choices = new Map(vehicles.map((vehicle) => [vehicle.id, vehicle]));
  for (const vehicle of simulation.vehicles) {
    if (!choices.has(vehicle.vehicle_id)) choices.set(vehicle.vehicle_id, { id: vehicle.vehicle_id, label: vehicle.label });
  }
  const visibleVehicles = [...choices.values()];

  return (
    <div className="space-y-5">
      {vehiclesFailed && <div className="flex flex-wrap items-center gap-3">
        <p role="alert" className="text-sm text-danger-light">{tr("Could not load the registered vehicle filters.", "पंजीकृत वाहन फ़िल्टर लोड नहीं हो सके।")}</p>
        <Button type="button" size="sm" variant="secondary" onClick={() => setRevision((value) => value + 1)}>{tr("Retry vehicles", "वाहन फिर लोड करें")}</Button>
      </div>}
      <div className="grid items-start gap-4 xl:grid-cols-[1.55fr_1fr]">
        <DriverMessageHistory signedIn vehicles={visibleVehicles} delivery={delivery} onSignIn={() => setSignIn(true)} />
        <DriverMessageComposer simulation={simulation} vehicles={visibleVehicles} onDelivery={setDelivery} />
      </div>
      <Link href="/dashboard/v2v/operations" className="inline-flex text-sm font-medium text-primary-light underline underline-offset-4">
        {tr("Open V2V operations and device registry", "V2V संचालन और डिवाइस रजिस्टर खोलें")}
      </Link>
      {signIn && <WorkspaceDialog title={tr("Sign in", "साइन इन करें")} closeLabel={tr("Close", "बंद करें")} onClose={() => setSignIn(false)}><WorkspaceAccount /></WorkspaceDialog>}
    </div>
  );
}
