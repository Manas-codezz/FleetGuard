"use client";

import { useEffect, useState, type FormEvent } from "react";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/Card";
import { simulationErrorMessage } from "@/hooks/useSimulation";
import { apiClient } from "@/services/api";
import { DeviceType, type ApiPage, type Device, type SimulationMapVehicle } from "@/types";

const statusStyle = { online: "success", offline: "neutral", error: "danger", maintenance: "warning" } as const;
const controlClass = "rounded-xl border border-border bg-background-elevated px-3 py-2 text-text-primary";

function DeviceRow({ device, vehicles, onChange }: {
  device: Device;
  vehicles: SimulationMapVehicle[];
  onChange: () => void;
}) {
  const [draft, setDraft] = useState<string>();
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const currentPairing = device.vehicle_id ?? "";
  const pendingPairing = draft ?? currentPairing;
  const outsideRun = currentPairing && !vehicles.some((vehicle) => vehicle.vehicle_id === currentPairing);

  useEffect(() => {
    if (draft === currentPairing) setDraft(undefined);
  }, [draft, currentPairing]);

  async function pair(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (saving || pendingPairing === currentPairing) return;
    setSaving(true);
    setError("");
    setNotice("");
    try {
      await apiClient.updateDevice(device.id, { vehicle_id: pendingPairing || null });
      setNotice(pendingPairing ? "Device paired." : "Device unpaired.");
      onChange();
    } catch (failure) {
      setError(simulationErrorMessage(failure));
    } finally {
      setSaving(false);
    }
  }

  return (
    <li className="grid gap-4 py-4 lg:grid-cols-2">
      <div>
        <div className="flex flex-wrap items-center gap-3">
          <p className="font-medium text-text-primary">{device.device_id}</p>
          <Badge variant={statusStyle[device.status]} dot>{device.status}</Badge>
        </div>
        <p className="mt-1 text-body-sm text-text-secondary">
          {device.device_type === DeviceType.SIMULATED ? "Simulated device" : device.device_type.replaceAll("_", " ")}
        </p>
        <p className="mt-1 text-caption text-text-muted">
          Last heartbeat{" "}
          {device.last_heartbeat_at ? (
            <time dateTime={device.last_heartbeat_at}>{new Date(device.last_heartbeat_at).toLocaleString()}</time>
          ) : "never received"}
        </p>
      </div>
      <form className="flex flex-wrap items-end gap-2" onSubmit={pair}>
        <label className="flex flex-col gap-1 text-body-sm text-text-secondary">
          Pair vehicle for {device.device_id}
          <select className={controlClass} value={pendingPairing} onChange={(event) => {
            setDraft(event.target.value);
            setNotice("");
          }}>
            <option value="">Unpaired</option>
            {outsideRun && <option value={currentPairing}>Paired vehicle outside current run</option>}
            {vehicles.map((vehicle) => <option key={vehicle.vehicle_id} value={vehicle.vehicle_id}>{vehicle.label}</option>)}
          </select>
        </label>
        <Button variant="outline" type="submit" disabled={saving || pendingPairing === currentPairing}>
          {saving ? "Saving…" : "Save pairing"}
        </Button>
        {error && <p role="alert" className="w-full text-body-sm text-danger-light">{error}</p>}
        {notice && <p role="status" className="w-full text-body-sm text-text-secondary">{notice}</p>}
      </form>
    </li>
  );
}

export function DeviceRegistry({ vehicles }: { vehicles: SimulationMapVehicle[] }) {
  const [page, setPage] = useState(1);
  const [devices, setDevices] = useState<ApiPage<Device>>();
  const [revision, setRevision] = useState(0);
  const [deviceId, setDeviceId] = useState("");
  const [registering, setRegistering] = useState(false);
  const [fetchError, setFetchError] = useState("");
  const [registerError, setRegisterError] = useState("");
  const refresh = () => setRevision((current) => current + 1);

  useEffect(() => {
    let cancelled = false;
    let timer: ReturnType<typeof setTimeout>;
    async function poll() {
      try {
        const result = await apiClient.getDevices({ page, pageSize: 8 });
        if (cancelled) return;
        setDevices(result);
        setFetchError("");
      } catch (failure) {
        if (cancelled) return;
        setFetchError(simulationErrorMessage(failure));
      }
      timer = setTimeout(poll, 2000);
    }
    void poll();
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [page, revision]);

  async function register(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const id = deviceId.trim();
    if (!id || registering) return;
    setRegistering(true);
    setRegisterError("");
    try {
      await apiClient.registerDevice({ device_id: id, device_type: DeviceType.SIMULATED });
      setDeviceId("");
      setPage(1);
      refresh();
    } catch (failure) {
      setRegisterError(simulationErrorMessage(failure));
    } finally {
      setRegistering(false);
    }
  }

  return (
    <Card variant="elevated" padding="lg">
      <CardHeader><CardTitle>Device Registry</CardTitle></CardHeader>
      <CardContent>
        <form onSubmit={register} className="mb-4 flex flex-wrap items-end gap-3">
          <label className="flex flex-col gap-1 text-body-sm text-text-secondary">
            Device ID
            <input className={controlClass} type="text" value={deviceId} required maxLength={50}
              onChange={(event) => setDeviceId(event.target.value)} placeholder="SIM-RADIO-01" />
          </label>
          <Button type="submit" disabled={registering || !deviceId.trim()}>
            {registering ? "Registering…" : "Register simulated device"}
          </Button>
          {registerError && <p role="alert" className="w-full text-body-sm text-danger-light">{registerError}</p>}
        </form>
        {!vehicles.length && <p className="mt-2 text-body-sm text-text-secondary">Start a simulation to create vehicles you can pair.</p>}
        {fetchError && <p role="alert" className="text-body-sm text-danger-light">{fetchError}</p>}
        {devices?.data.length ? (
          <ul className="divide-y divide-border">
            {devices.data.map((device) => <DeviceRow key={device.id} device={device} vehicles={vehicles} onChange={refresh} />)}
          </ul>
        ) : (
          <p className="mt-2 text-body-sm text-text-secondary">{devices ? "No registered devices." : "Loading device status…"}</p>
        )}
        {devices && devices.total_pages > 1 && (
          <div className="mt-4 flex items-center gap-3">
            <Button variant="outline" size="sm" disabled={page === 1} onClick={() => setPage(page - 1)}>Previous devices</Button>
            <p className="text-body-sm text-text-secondary">Page {page} of {devices.total_pages}</p>
            <Button variant="outline" size="sm" disabled={page >= devices.total_pages} onClick={() => setPage(page + 1)}>Next devices</Button>
          </div>
        )}
      </CardContent>
    </Card>
  );
}
