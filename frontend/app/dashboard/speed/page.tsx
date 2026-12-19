"use client";

import { DemoBoundary } from "@/components/dashboard/DemoWorkspace";
import { DemoSpeed } from "@/components/dashboard/DemoVehicleViews";

import { useEffect, useState } from "react";
import { AlertTriangle, Gauge } from "lucide-react";
import { SimulationControls } from "@/components/dashboard/SimulationControls";
import { Badge } from "@/components/ui/Badge";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import { simulationErrorMessage, useSimulation } from "@/hooks/useSimulation";
import { apiClient } from "@/services/api";
import type { SavedSpeedAdvisory, SimulationMapVehicle } from "@/types";

const sampleLimit = 20;
const speedFormat = new Intl.NumberFormat(undefined, { maximumFractionDigits: 2 });
const momentFormat = new Intl.DateTimeFormat(undefined, { dateStyle: "short", timeStyle: "medium" });

function showSpeed(speed: number) {
  if (speed > 0 && speed < 0.01) return "<0.01 km/h";
  return `${speedFormat.format(speed)} km/h`;
}

function SpeedReading({ label, value }: { label: string; value: number }) {
  return (
    <Card variant="elevated" padding="md">
      <dt className="text-body-sm text-text-secondary">{label}</dt>
      <dd className="mt-1 text-heading-lg font-mono font-bold text-text-primary">{showSpeed(value)}</dd>
    </Card>
  );
}

function ViolationHistory({ vehicle }: { vehicle: SimulationMapVehicle }) {
  const [windowMinutes, setWindowMinutes] = useState(15);
  const [history, setHistory] = useState<{ minutes: number; records: SavedSpeedAdvisory[] }>();
  const [error, setError] = useState("");
  const records = history?.minutes === windowMinutes ? history.records : undefined;
  const vehicleId = vehicle.vehicle_id;

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const startTime = windowMinutes
          ? new Date(Date.now() - windowMinutes * 60_000).toISOString()
          : undefined;
        const latest = await apiClient.getSpeedViolations(vehicleId, {
          startTime, source: "simulated", limit: sampleLimit,
        });
        if (cancelled) return;
        setHistory({ minutes: windowMinutes, records: latest });
        setError("");
      } catch (failure) {
        if (cancelled) return;
        setError(simulationErrorMessage(failure));
      }
      timer = setTimeout(load, 2000);
    }
    void load();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [vehicleId, windowMinutes]);

  return (
    <Card variant="elevated" padding="none">
      <CardHeader className="flex flex-row flex-wrap items-center justify-between gap-3 border-b border-border p-5">
        <div>
          <CardTitle>Violation history</CardTitle>
          <p className="mt-1 text-body-sm text-text-secondary">
            Latest {sampleLimit} saved samples above the advisory for {vehicle.label}.
          </p>
        </div>
        <div className="w-48">
          <Select
            aria-label="History time range"
            value={windowMinutes}
            onChange={(event) => {
              setError("");
              setWindowMinutes(Number(event.currentTarget.value));
            }}
          >
            <option value={15}>Last 15 minutes</option>
            <option value={60}>Last hour</option>
            <option value={0}>All time</option>
          </Select>
        </div>
      </CardHeader>
      <CardContent className="p-0">
        {error && <p role="alert" className="px-5 pt-4 text-danger-light">History could not refresh. {error}</p>}
        {records?.length ? (
          <div className="overflow-x-auto">
            <table className="w-full whitespace-nowrap text-left text-body-sm">
              <thead className="border-b border-border bg-background-elevated/50 text-text-secondary">
                <tr>
                  <th scope="col" className="px-5 py-3">Recorded</th>
                  <th scope="col" className="px-5 py-3">Vehicle speed</th>
                  <th scope="col" className="px-5 py-3">Saved advisory</th>
                  <th scope="col" className="px-5 py-3">Above advisory</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {records.map((record) => (
                  <tr key={record.id}>
                    <td className="px-5 py-3">
                      <time dateTime={record.created_at}>{momentFormat.format(new Date(record.created_at))}</time>
                    </td>
                    <td className="px-5 py-3 font-mono">{showSpeed(record.current_speed_kph)}</td>
                    <td className="px-5 py-3 font-mono">{showSpeed(record.recommended_speed_kph)}</td>
                    <td className="px-5 py-3 font-mono text-warning-light">
                      {showSpeed(record.current_speed_kph - record.recommended_speed_kph)}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        ) : !error && (
          <p className="p-5 text-text-secondary">
            {records ? "No advisory violations in this time range." : "Loading saved violations…"}
          </p>
        )}
      </CardContent>
    </Card>
  );
}

export default function SpeedIntelligence() {
  return <DemoBoundary demo={<DemoSpeed />}><SpeedIntelligenceContent /></DemoBoundary>;
}

function SpeedIntelligenceContent() {
  const simulation = useSimulation();
  const [vehicleId, setVehicleId] = useState("");
  const { sessionReady, signedIn, status, vehicles, feedError } = simulation;
  const vehicle = vehicles.find((entry) => entry.vehicle_id === vehicleId) ?? vehicles[0];
  const advisory = vehicle?.advisory;
  const excess = vehicle ? vehicle.speed_kph - vehicle.advisory.recommended_speed_kph : 0;
  const running = Boolean(status?.running);
  const live = running && !simulation.pending && !feedError && Boolean(vehicle
    && Date.parse(vehicle.advisory.valid_until) > Date.now()
    && Date.now() - Date.parse(vehicle.timestamp) < Math.max(5000, (status?.config.update_interval_ms ?? 1000) * 3));
  const warning = live && excess > 0;

  return (
    <div className="space-y-6">
      <header>
        <h1 className="text-display-md font-bold text-text-primary">Speed Intelligence</h1>
        <p className="mt-1 text-body-lg text-text-secondary">Vehicle speed, saved advisories, and violations from the simulation.</p>
      </header>
      <SimulationControls simulation={simulation} />
      {sessionReady && !signedIn && (
        <p className="text-text-secondary">Sign in to view your simulated vehicles and their saved history.</p>
      )}
      {signedIn && !vehicle && !feedError && (
        <Card variant="elevated" padding="md">
          <p className="text-text-secondary">
            {status ? "Start the simulation to see speed readings and advisories." : "Loading simulated vehicles…"}
          </p>
        </Card>
      )}
      {vehicle && advisory && (
        <>
          <section aria-labelledby="vehicle-speed-title" className="space-y-4">
            <div className="flex flex-wrap items-end justify-between gap-3">
              <div>
                <h2 id="vehicle-speed-title" className="flex items-center gap-2 text-heading-md font-semibold">
                  <Gauge className="h-5 w-5 text-primary-light" aria-hidden /> Vehicle speed
                </h2>
                <p className="mt-1 text-body-sm text-text-secondary">
                  Recorded <time dateTime={vehicle.timestamp}>{momentFormat.format(new Date(vehicle.timestamp))}</time>
                </p>
              </div>
              <div className="flex items-end gap-3">
                <Badge variant={live ? "success" : "neutral"}>{live ? "Live" : "Last saved"}</Badge>
                <Select label="Vehicle" value={vehicle.vehicle_id} onChange={(event) => setVehicleId(event.currentTarget.value)}>
                  {vehicles.map((entry) => <option key={entry.vehicle_id} value={entry.vehicle_id}>{entry.label}</option>)}
                </Select>
              </div>
            </div>
            <dl className="grid gap-3 sm:grid-cols-3">
              <SpeedReading label={live ? "Current speed" : "Last recorded speed"} value={vehicle.speed_kph} />
              <SpeedReading label="Saved advisory" value={advisory.recommended_speed_kph} />
              <SpeedReading label={advisory.road_segment_id ? "Posted speed limit" : "Default simulation limit"} value={advisory.posted_speed_limit_kph} />
            </dl>
            <div className={`flex items-center gap-3 rounded-xl border p-4 ${warning ? "border-warning/40 bg-warning/10 text-warning-light" : "border-border bg-background-elevated text-text-secondary"}`}>
              {warning && <AlertTriangle className="h-5 w-5 shrink-0" aria-hidden />}
              <div>
                <p role="status" className="font-semibold">
                  {live ? (warning ? "Speed warning: above advisory" : "Within the advisory") : running ? "Waiting for fresh telemetry" : "Simulation paused"}
                </p>
                {warning && <p className="text-body-sm">{vehicle.label} is {showSpeed(excess)} above the saved advisory.</p>}
              </div>
            </div>
            {advisory.factors.length > 0 && (
              <Card variant="elevated" padding="md">
                <CardTitle>Advisory factors</CardTitle>
                <ul className="mt-2 list-disc space-y-1 pl-5 text-body-sm text-text-secondary">
                  {advisory.factors.map((factor, index) => <li key={`${factor.type}-${index}`}>{factor.description}</li>)}
                </ul>
              </Card>
            )}
          </section>
          <ViolationHistory key={vehicle.vehicle_id} vehicle={vehicle} />
        </>
      )}
    </div>
  );
}
