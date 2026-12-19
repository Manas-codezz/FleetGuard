"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import { MapPin } from "lucide-react";
import { WorkspaceDialog } from "@/components/dashboard/WorkspaceDialog";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { Button } from "@/components/ui/Button";
import { corridors, registrationKey, registryTruck, truckStatusLabels, type RegistryTruck } from "@/lib/fleetRegistry";
import { truckMapLink } from "@/lib/mapLinks";
import { apiClient, getSessionToken } from "@/services/api";
import type { VehicleRecord } from "@/types";

const field = "min-h-11 w-full min-w-0 rounded-xl border border-border bg-background px-3 text-sm text-text-primary placeholder:text-text-muted focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary";
const primary = "min-h-11 rounded-xl px-3.5 text-sm";

export function AddTruckDialog({ trucks, onClose, onRegistered, onSaved }: {
  trucks: RegistryTruck[];
  onClose: () => void;
  onRegistered: (record: VehicleRecord) => void;
  onSaved: (record: VehicleRecord) => void;
}) {
  const { tr } = useWorkspace();
  const [created, setCreated] = useState<VehicleRecord | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const submitting = useRef(false);

  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (submitting.current) return;

    const data = new FormData(event.currentTarget);
    const registration = String(data.get("registration")).trim().replace(/\s+/g, " ").toUpperCase();
    const model = String(data.get("model")).trim();
    const driver = String(data.get("driver")).trim();
    const capacity = Number(data.get("capacity"));
    const corridor = corridors.find(({ code }) => code === data.get("corridor"));
    if (!registrationKey(registration) || !model || !driver || !corridor || !Number.isFinite(capacity) || capacity <= 0) {
      setError(tr("Complete all fields and enter a positive payload capacity.", "सभी फ़ील्ड भरें और धनात्मक भार क्षमता दर्ज करें।"));
      return;
    }
    if (!created && trucks.some((truck) => registrationKey(truck.registration) === registrationKey(registration))) {
      setError(tr("This registration is already in the fleet.", "यह पंजीकरण पहले से मौजूद है।"));
      return;
    }

    const session = getSessionToken();
    if (!session) return;
    setError("");
    setPending(true);
    submitting.current = true;
    let record = created;
    try {
      if (record) {
        record = await apiClient.getVehicle(record.id);
      } else {
        record = await apiClient.createVehicle({
          vehicle_id: registrationKey(registration),
          license_plate: registration,
          vehicle_type: "truck",
        });
        if (getSessionToken() !== session) return;
        setCreated(record);
        onRegistered(record);
      }
      if (getSessionToken() !== session) return;
      const saved = await apiClient.updateVehicle(record.id, {
        metadata: {
          ...record.metadata,
          fleet_registry: {
            model, driver, payload_tonnes: capacity, corridor_code: corridor.code, dispatch_status: "at_depot",
          },
        },
      });
      if (getSessionToken() === session) onSaved(saved);
    } catch (failure) {
      if (getSessionToken() !== session) return;
      if (record) {
        setError(tr("The truck was registered, but its details could not be saved. Retry to finish saving them.", "ट्रक पंजीकृत है, लेकिन विवरण सहेजे नहीं जा सके। विवरण सहेजने के लिए फिर कोशिश करें।"));
      } else if ((failure as { response?: { status?: number } })?.response?.status === 409) {
        setError(tr("This registration is already in the fleet.", "यह पंजीकरण पहले से मौजूद है।"));
      } else {
        setError(tr("Could not register the truck. Try again.", "ट्रक का पंजीकरण नहीं हो सका। फिर कोशिश करें।"));
      }
    } finally {
      submitting.current = false;
      if (getSessionToken() === session) setPending(false);
    }
  }

  return (
    <WorkspaceDialog title={tr("Add truck", "ट्रक जोड़ें")} closeLabel={tr("Close", "बंद करें")} onClose={() => { if (!submitting.current) onClose(); }}>
      <form onSubmit={submit} className="grid gap-3" aria-busy={pending}>
        <label className="grid gap-1 text-sm">
          {tr("Registration number", "पंजीकरण संख्या")}
          <input name="registration" className={field} placeholder="MP 09 AB 1234" required maxLength={20} readOnly={Boolean(created)} />
        </label>
        <label className="grid gap-1 text-sm">
          {tr("Truck model", "ट्रक मॉडल")}
          <input name="model" className={field} placeholder="Tata Signa" required maxLength={60} />
        </label>
        <label className="grid gap-1 text-sm">
          {tr("Driver name", "चालक का नाम")}
          <input name="driver" className={field} placeholder={tr("Driver", "चालक")} required maxLength={60} />
        </label>
        <label className="grid gap-1 text-sm">
          {tr("Payload capacity (tonnes)", "भार क्षमता (टन)")}
          <input name="capacity" className={field} type="number" placeholder="25" required min="0.1" step="0.1" />
        </label>
        <label className="grid gap-1 text-sm">
          {tr("Corridor", "मार्ग")}
          <select name="corridor" className={field}>
            {corridors.map(({ code, name }) => <option key={code} value={code}>{code} · {name}</option>)}
          </select>
        </label>
        <p className="text-sm text-text-secondary">{tr("New trucks start at the depot.", "नए ट्रक डिपो में जोड़े जाएँगे।")}</p>
        {error && <p role="alert" className="text-sm text-danger-light">{error}</p>}
        <Button className={primary} type="submit" loading={pending}>
          {created ? tr("Save truck details", "ट्रक का विवरण सहेजें") : tr("Add to fleet", "बेड़े में जोड़ें")}
        </Button>
      </form>
    </WorkspaceDialog>
  );
}

type DetailState = { truck: RegistryTruck; speed: number | null } | "loading" | "error";

export function TruckDetailsDialog({ truck, onClose }: { truck: RegistryTruck; onClose: () => void }) {
  const { tr, language } = useWorkspace();
  const [state, setState] = useState<DetailState>("loading");
  const [revision, setRevision] = useState(0);
  const format = new Intl.NumberFormat(language === "hi" ? "hi-IN" : "en-IN", { maximumFractionDigits: 1 });

  useEffect(() => {
    const controller = new AbortController();
    setState("loading");
    const details = apiClient.getVehicle(truck.id, controller.signal);
    const speed = apiClient.getLatestVehicleSpeed(truck.id, controller.signal).catch(() => null);
    void Promise.all([details, speed]).then(([record, latest]) => {
      if (!controller.signal.aborted) {
        setState({ truck: registryTruck(record), speed: latest?.speed_kph ?? null });
      }
    }).catch(() => {
      if (!controller.signal.aborted) setState("error");
    });
    return () => controller.abort();
  }, [truck.id, revision]);

  return (
    <WorkspaceDialog title={state === "loading" || state === "error" ? truck.registration : state.truck.registration} closeLabel={tr("Close", "बंद करें")} onClose={onClose}>
      {state === "loading" && <p role="status" className="text-sm text-text-secondary">{tr("Loading truck details…", "ट्रक का विवरण लोड हो रहा है…")}</p>}
      {state === "error" && (
        <div className="space-y-3">
          <p role="alert" className="text-sm">{tr("Could not load truck details.", "ट्रक का विवरण लोड नहीं हो सका।")}</p>
          <Button type="button" variant="secondary" onClick={() => setRevision((value) => value + 1)}>{tr("Retry", "फिर कोशिश करें")}</Button>
        </div>
      )}
      {typeof state === "object" && (
        <div className="space-y-3 break-words text-sm">
          <p>{state.truck.model || tr("Model unavailable", "मॉडल उपलब्ध नहीं है")} · {state.truck.capacity === null ? tr("Payload unavailable", "भार क्षमता उपलब्ध नहीं है") : format.format(state.truck.capacity) + " t"}</p>
          <p>{state.truck.driver || tr("Unassigned driver", "चालक निर्धारित नहीं है")} · {tr(...truckStatusLabels[state.truck.status])}</p>
          <p>{state.truck.corridor?.name || tr("Unassigned corridor", "मार्ग निर्धारित नहीं है")} · {state.speed === null ? tr("Speed unavailable", "गति उपलब्ध नहीं है") : format.format(state.speed) + " km/h"}</p>
          {state.truck.corridor && (
            <Button asChild className={primary}>
              <a href={truckMapLink(state.truck.id, state.truck.corridor.code)}>
                <MapPin size={17} aria-hidden />{tr("View corridor on map", "मानचित्र पर मार्ग देखें")}
              </a>
            </Button>
          )}
        </div>
      )}
    </WorkspaceDialog>
  );
}
