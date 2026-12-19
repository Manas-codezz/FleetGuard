"use client";

import { DemoBoundary } from "@/components/dashboard/DemoWorkspace";
import { DemoMessages } from "@/components/dashboard/DemoVehicleViews";

import { useEffect, useState } from "react";
import Link from "next/link";
import { DriverMessageComposer } from "@/components/dashboard/DriverMessageComposer";
import { DriverMessageHistory } from "@/components/dashboard/DriverMessageHistory";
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
  return <DriverMessages key={token || "signed-out"} signedIn={Boolean(token)} />;
}

function DriverMessages({ signedIn }: { signedIn: boolean }) {
  const { tr } = useWorkspace();
  const simulation = useSimulation(false, "v2v_pair");
  const [vehicles, setVehicles] = useState<MessageVehicle[]>([]);
  const [vehiclesFailed, setVehiclesFailed] = useState(false);
  const [delivery, setDelivery] = useState<SavedV2VMessage>();
  const [revision, setRevision] = useState(0);
  const [signIn, setSignIn] = useState(false);
  const running = Boolean(simulation.status?.running);

  useEffect(() => {
    if (!signedIn) return;
    const controller = new AbortController();
    void readMessageVehicles(controller.signal).then(
      (items) => { if (!controller.signal.aborted) { setVehicles(items); setVehiclesFailed(false); } },
      () => { if (!controller.signal.aborted) setVehiclesFailed(true); },
    );
    return () => controller.abort();
  }, [signedIn, revision, running]);

  const choices = new Map(vehicles.map((vehicle) => [vehicle.id, vehicle]));
  for (const vehicle of simulation.vehicles) {
    if (!choices.has(vehicle.vehicle_id)) choices.set(vehicle.vehicle_id, { id: vehicle.vehicle_id, label: vehicle.label });
  }
  const visibleVehicles = [...choices.values()];

  return (
    <div className="space-y-5">
      <WorkspaceHeader title={["Driver Messages", "चालक संदेश"]} description={[
        "Review vehicle-to-vehicle messages and share saved hazards with nearby vehicles.",
        "वाहन संदेशों की समीक्षा करें और पास के वाहनों के साथ सहेजे गए खतरे साझा करें।",
      ]} />
      {vehiclesFailed && <div className="flex flex-wrap items-center gap-3">
        <p role="alert" className="text-sm text-danger-light">{tr("Could not load the registered vehicle filters.", "पंजीकृत वाहन फ़िल्टर लोड नहीं हो सके।")}</p>
        <Button type="button" size="sm" variant="secondary" onClick={() => setRevision((value) => value + 1)}>{tr("Retry vehicles", "वाहन फिर लोड करें")}</Button>
      </div>}
      <div className="grid items-start gap-4 xl:grid-cols-[1.55fr_1fr]">
        <DriverMessageHistory signedIn={signedIn} vehicles={visibleVehicles} delivery={delivery} onSignIn={() => setSignIn(true)} />
        <DriverMessageComposer simulation={simulation} vehicles={visibleVehicles} onDelivery={setDelivery} />
      </div>
      <Link href="/dashboard/v2v/operations" className="inline-flex text-sm font-medium text-primary-light underline underline-offset-4">
        {tr("Open V2V operations and device registry", "V2V संचालन और डिवाइस रजिस्टर खोलें")}
      </Link>
      {signIn && <WorkspaceDialog title={tr("Sign in", "साइन इन करें")} closeLabel={tr("Close", "बंद करें")} onClose={() => setSignIn(false)}><WorkspaceAccount /></WorkspaceDialog>}
    </div>
  );
}
