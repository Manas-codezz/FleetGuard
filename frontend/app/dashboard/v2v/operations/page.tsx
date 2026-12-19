"use client";

import { DemoBoundary } from "@/components/dashboard/DemoWorkspace";
import { DemoMessages } from "@/components/dashboard/DemoVehicleViews";

import Link from "next/link";
import { useEffect, useState, type FormEvent } from "react";
import { SimulationControls } from "@/components/dashboard/SimulationControls";
import { DeviceRegistry } from "@/components/dashboard/DeviceRegistry";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { simulationErrorMessage, useSimulation } from "@/hooks/useSimulation";
import { apiClient } from "@/services/api";
import type { ApiPage, SavedV2VMessage, SimulationV2VContext } from "@/types";

const selectClass = "rounded-xl border border-border bg-background-elevated px-3 py-2 text-text-primary";
const priorityStyle = { low: "info", normal: "neutral", high: "warning", critical: "danger" } as const;

function MessageList({ rows, vehicleId, empty }: { rows: SavedV2VMessage[]; vehicleId: string; empty: string }) {
  if (!rows.length) return <p className="text-body-sm text-text-secondary">{empty}</p>;
  return (
    <ul className="divide-y divide-border">
      {rows.map((row) => (
        <li key={row.id} className="flex flex-wrap items-start justify-between gap-2 py-3">
          <div>
            <p className="font-medium text-text-primary">{row.payload.hazard_description ?? row.message_id}</p>
            <p className="text-body-sm text-text-secondary">
              {row.recipient_vehicle_id === vehicleId ? "Received" : "Sent"} ·{" "}
              {row.payload.sender_label ?? row.sender_vehicle_id} → {row.payload.recipient_label ?? row.recipient_vehicle_id ?? "Broadcast"}
              {row.payload.distance_m !== undefined && ` · ${row.payload.distance_m} m apart`}
            </p>
            <p className="text-caption text-text-muted">
              {new Date(row.created_at).toLocaleString()} · {row.payload.hazard_id ?? row.message_id}
            </p>
          </div>
          <Badge variant={priorityStyle[row.priority]} size="sm">{row.priority}</Badge>
        </li>
      ))}
    </ul>
  );
}

function VehicleMessages({ vehicleId, running }: { vehicleId: string; running: boolean }) {
  const [context, setContext] = useState<SimulationV2VContext | null>(null);
  const [hazardId, setHazardId] = useState("");
  const [history, setHistory] = useState<ApiPage<SavedV2VMessage> | null>(null);
  const [inbox, setInbox] = useState<SavedV2VMessage[]>([]);
  const [direction, setDirection] = useState<"all" | "sent" | "received">("all");
  const [page, setPage] = useState(1);
  const [revision, setRevision] = useState(0);
  const [sending, setSending] = useState(false);
  const [notice, setNotice] = useState("");
  const [sendError, setSendError] = useState("");
  const [contextError, setContextError] = useState("");
  const [historyError, setHistoryError] = useState("");

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      const [network, saved, received] = await Promise.allSettled([
        running ? apiClient.getSimulationV2VContext(vehicleId) : Promise.resolve(null),
        apiClient.getV2VMessages({ vehicleId, direction, page, pageSize: 10 }),
        apiClient.getV2VMessages({ vehicleId, direction: "received", activeOnly: true }),
      ]);
      if (cancelled) return;
      setContext(network.status === "fulfilled" ? network.value : null);
      setContextError(network.status === "rejected" ? simulationErrorMessage(network.reason) : "");
      if (saved.status === "fulfilled") setHistory(saved.value);
      setInbox(received.status === "fulfilled" ? received.value.data : []);
      setHistoryError(saved.status === "rejected" ? simulationErrorMessage(saved.reason)
        : received.status === "rejected" ? simulationErrorMessage(received.reason) : "");
      timer = setTimeout(poll, 2000);
    }
    void poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [vehicleId, running, direction, page, revision]);

  const selectedHazard = context?.hazards.find((hazard) => hazard.id === hazardId);
  async function share(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!selectedHazard || sending || !running) return;
    setSending(true);
    setNotice("");
    setSendError("");
    try {
      const result = await apiClient.broadcastV2VMessage({ sender_vehicle_id: vehicleId, hazard_id: selectedHazard.id });
      if (result.sent) setNotice(`Hazard shared with ${result.sent} nearby ${result.sent === 1 ? "vehicle" : "vehicles"}.`);
      else if (result.already_delivered) setNotice("This hazard was already delivered to the nearby vehicles.");
      else setNotice("No nearby vehicles were in range when you shared.");
      setRevision((current) => current + 1);
    } catch (failure) {
      setSendError(simulationErrorMessage(failure));
    } finally {
      setSending(false);
    }
  }

  return (
    <>
      <div className="grid gap-6 lg:grid-cols-2">
        <Card variant="elevated" padding="lg">
          <CardHeader><CardTitle>Share a Nearby Hazard</CardTitle></CardHeader>
          <CardContent>
            {!running ? <p className="text-body-sm text-text-secondary">Start the simulation to share hazards.</p>
              : contextError ? <p role="alert" className="text-body-sm text-danger-light">{contextError}</p>
              : !context ? <p className="text-body-sm text-text-secondary">Checking nearby vehicles…</p>
              : (
                <form onSubmit={share} className="space-y-4">
                  <p className="text-body-sm text-text-secondary">
                    {context.peers.length ? context.peers.map((peer) => `${peer.label} (${peer.distance_m} m)`).join(", ")
                      : `No vehicles within ${context.range_m} m.`}
                  </p>
                  <label className="flex flex-col gap-2 text-body-sm text-text-secondary">
                    Saved hazard
                    <select className={selectClass} value={selectedHazard?.id ?? ""} onChange={(event) => setHazardId(event.target.value)}>
                      <option value="">{context.hazards.length ? "Select a hazard" : "No open hazards in range"}</option>
                      {context.hazards.map((hazard) => (
                        <option value={hazard.id} key={hazard.id}>{hazard.description} · {hazard.distance_m} m · {hazard.hazard_id}</option>
                      ))}
                    </select>
                  </label>
                  <Button type="submit" disabled={!selectedHazard || !context.peers.length || sending}>
                    {sending ? "Sharing…" : "Share hazard"}
                  </Button>
                  <p className="text-caption text-text-muted">
                    Position {context.location.coordinates[1].toFixed(5)}, {context.location.coordinates[0].toFixed(5)}
                  </p>
                  <Link href="/dashboard/hazards" className="text-body-sm text-primary-light">Open Hazard Detection</Link>
                </form>
              )}
            {notice && <p role="status" className="mt-3 text-body-sm text-text-secondary">{notice}</p>}
            {sendError && <p role="alert" className="mt-3 text-body-sm text-danger-light">{sendError}</p>}
          </CardContent>
        </Card>
        <Card variant="elevated" padding="lg">
          <CardHeader><CardTitle>Live Inbox</CardTitle></CardHeader>
          <CardContent>
            <MessageList rows={inbox} vehicleId={vehicleId} empty={history ? "No active incoming alerts." : "Loading incoming alerts…"} />
          </CardContent>
        </Card>
      </div>
      <Card variant="elevated" padding="lg">
        <CardHeader>
          <div className="flex flex-wrap items-center justify-between gap-3">
            <CardTitle>Message History</CardTitle>
            <label className="flex items-center gap-2 text-body-sm text-text-secondary">
              Direction
              <select className={selectClass} value={direction} onChange={(event) => {
                const value = event.target.value;
                setDirection(value === "sent" || value === "received" ? value : "all");
                setPage(1);
              }}>
                <option value="all">All messages</option>
                <option value="sent">Sent</option>
                <option value="received">Received</option>
              </select>
            </label>
          </div>
        </CardHeader>
        <CardContent>
          {historyError && <p role="alert" className="text-body-sm text-danger-light">{historyError}</p>}
          <MessageList rows={history?.data ?? []} vehicleId={vehicleId} empty={history ? "No saved messages in this view." : "Loading message history…"} />
          {history && history.total_pages > 1 && (
            <div className="mt-4 flex flex-wrap items-center gap-3">
              <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous</Button>
              <p className="text-body-sm text-text-secondary">Page {page} of {history.total_pages}</p>
              <Button variant="outline" size="sm" disabled={page >= history.total_pages} onClick={() => setPage(page + 1)}>Next</Button>
            </div>
          )}
        </CardContent>
      </Card>
    </>
  );
}

export default function V2VCommunication() {
  return <DemoBoundary demo={<DemoMessages />}><V2VCommunicationContent /></DemoBoundary>;
}

function V2VCommunicationContent() {
  const simulation = useSimulation(false, "v2v_pair");
  const [vehicleId, setVehicleId] = useState("");
  const vehicle = simulation.vehicles.find((item) => item.vehicle_id === vehicleId) ?? simulation.vehicles[0];

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-display-md font-bold text-text-primary">V2V operations</h1>
        <p className="mt-1 text-body-lg text-text-secondary">Share saved road hazards between nearby simulated vehicles.</p>
      </div>
      <SimulationControls simulation={simulation} startLabel="Start two-vehicle simulation" />
      {simulation.signedIn && <DeviceRegistry vehicles={simulation.vehicles} />}
      {simulation.signedIn && vehicle && (
        <>
          <label className="flex items-center gap-3 text-body-sm text-text-secondary">
            Vehicle
            <select className={selectClass} value={vehicle.vehicle_id} onChange={(event) => setVehicleId(event.target.value)}>
              {simulation.vehicles.map((item) => <option key={item.vehicle_id} value={item.vehicle_id}>{item.label}</option>)}
            </select>
          </label>
          <VehicleMessages key={vehicle.vehicle_id} vehicleId={vehicle.vehicle_id} running={Boolean(simulation.status?.running)} />
        </>
      )}
      {simulation.signedIn && !vehicle && !simulation.feedError && (
        <p role="status" className="text-body-sm text-text-secondary">
          {simulation.status ? "Start the two-vehicle simulation to share a hazard." : "Loading simulated vehicles…"}
        </p>
      )}
    </div>
  );
}
