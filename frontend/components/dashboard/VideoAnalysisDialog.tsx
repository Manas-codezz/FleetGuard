"use client";

import Link from "next/link";
import { useEffect, useId, useRef, useState, type FormEvent } from "react";
import { ScanLine } from "lucide-react";
import { WorkspaceDialog } from "@/components/dashboard/WorkspaceDialog";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { Button } from "@/components/ui/Button";
import { Input } from "@/components/ui/Input";
import { Select } from "@/components/ui/Select";
import { validMapPoint } from "@/lib/mapLinks";
import { apiClient, getSessionToken } from "@/services/api";
import type { CaptureVehicle, VideoAnalysis } from "@/types";

export function VideoAnalysisDialog({ file, onClose, onAnalyzed }: {
  file: File;
  onClose: () => void;
  onAnalyzed: (analysis: VideoAnalysis, filename: string) => void;
}) {
  const { tr, language } = useWorkspace();
  const fieldId = useId();
  const [vehicles, setVehicles] = useState<CaptureVehicle[] | "loading" | "error">("loading");
  const [revision, setRevision] = useState(0);
  const [busy, setBusy] = useState(false);
  const [progress, setProgress] = useState<number>();
  const [error, setError] = useState("");
  const request = useRef<AbortController | null>(null);

  useEffect(() => {
    const controller = new AbortController();
    setVehicles("loading");
    void apiClient.getCaptureVehicles(controller.signal).then(
      (records) => { if (!controller.signal.aborted) setVehicles(records); },
      () => { if (!controller.signal.aborted) setVehicles("error"); },
    );
    return () => controller.abort();
  }, [revision]);

  useEffect(() => () => request.current?.abort(), []);

  async function upload(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    const token = getSessionToken();
    if (request.current || !token) return;
    const form = new FormData(event.currentTarget);
    const latitude = String(form.get("latitude") ?? "").trim();
    const longitude = String(form.get("longitude") ?? "").trim();
    if (!latitude || !longitude || !validMapPoint(Number(latitude), Number(longitude))) {
      setError(tr("Enter a valid latitude and longitude for the clip.", "वीडियो के लिए मान्य अक्षांश और देशांतर दर्ज करें।"));
      return;
    }
    form.set("video", file, file.name);
    const controller = new AbortController();
    request.current = controller;
    setBusy(true);
    setProgress(undefined);
    setError("");
    const current = () => !controller.signal.aborted && token === getSessionToken();
    try {
      const analysis = await apiClient.analyzeCameraVideo(form, {
        signal: controller.signal,
        onProgress: (value) => { if (current()) setProgress(value); },
      });
      if (current()) onAnalyzed(analysis, file.name);
    } catch (failure) {
      if (!current()) return;
      const { response, apiError } = failure as { response?: { status?: number }; apiError?: { message?: unknown } };
      const message = typeof apiError?.message === "string" ? apiError.message : "";
      if (!response) {
        setError(tr(
          "The connection ended before analysis was confirmed. Check saved detections before uploading the clip again.",
          "विश्लेषण की पुष्टि से पहले कनेक्शन टूट गया। वीडियो फिर से भेजने से पहले सहेजे गए डिटेक्शन देखें।",
        ));
      } else if (response.status === 429) {
        setError(tr("The detector is analyzing another clip. Try again when it finishes.", "डिटेक्टर किसी अन्य वीडियो का विश्लेषण कर रहा है। पूरा होने पर फिर कोशिश करें।"));
      } else {
        setError(message || tr("The clip could not be analyzed.", "वीडियो का विश्लेषण नहीं हो सका।"));
      }
    } finally {
      if (request.current === controller) request.current = null;
      if (current()) setBusy(false);
    }
  }

  const number = new Intl.NumberFormat(language === "hi" ? "hi-IN" : "en-IN", { style: "percent" });
  const phase = progress === undefined ? tr("Uploading and analyzing video…", "वीडियो अपलोड और विश्लेषित हो रहा है…")
    : progress >= 1 ? tr("Analyzing video…", "वीडियो का विश्लेषण हो रहा है…")
      : tr("Uploading video", "वीडियो अपलोड हो रहा है") + " " + number.format(progress);

  return (
    <WorkspaceDialog title={tr("Analyze a camera video", "कैमरा वीडियो का विश्लेषण करें")} closeLabel={tr("Close", "बंद करें")}
      closeDisabled={busy} onClose={() => { if (!request.current) onClose(); }}>
      <div className="space-y-4">
        <div className="rounded-xl border border-border p-3 text-sm">
          <p className="break-words font-medium">{file.name}</p>
          <p className="mt-1 text-text-secondary">{tr("Associate this clip with a vehicle and its capture coordinates.", "इस वीडियो को वाहन और उसके रिकॉर्डिंग स्थान से जोड़ें।")}</p>
        </div>
        {vehicles === "loading" && <p role="status" className="text-sm text-text-secondary">{tr("Loading camera vehicles…", "कैमरा वाहन लोड हो रहे हैं…")}</p>}
        {vehicles === "error" && (
          <div className="space-y-2">
            <p role="alert" className="text-sm text-danger-light">{tr("Could not load camera vehicles.", "कैमरा वाहन लोड नहीं हो सके।")}</p>
            <Button variant="secondary" type="button" onClick={() => setRevision((value) => value + 1)}>{tr("Retry vehicles", "वाहन फिर लोड करें")}</Button>
          </div>
        )}
        {Array.isArray(vehicles) && (
          vehicles.length ? (
            <form onSubmit={upload} className="space-y-3" aria-busy={busy}>
              <fieldset className="grid min-w-0 grid-cols-1 gap-3 sm:grid-cols-2" disabled={busy}>
                <div className="sm:col-span-2">
                  <Select id={fieldId + "-vehicle"} name="vehicle_id" label={tr("Camera vehicle", "कैमरा वाहन")} required defaultValue={vehicles[0].id}>
                    {vehicles.map((vehicle) => <option key={vehicle.id} value={vehicle.id}>{vehicle.vehicle_id.replace(/^SIM-[a-f0-9]{32}-/, "SIM-")}</option>)}
                  </Select>
                </div>
                <Input id={fieldId + "-lat"} name="latitude" label={tr("Latitude", "अक्षांश")} type="number" step="any" min={-90} max={90} required />
                <Input id={fieldId + "-lng"} name="longitude" label={tr("Longitude", "देशांतर")} type="number" step="any" min={-180} max={180} required />
              </fieldset>
              {busy && <p role="status" className="text-sm text-text-secondary">{phase}</p>}
              {error && <p role="alert" className="text-sm text-danger-light">{error}</p>}
              <Button type="submit" loading={busy} className="min-h-11" iconLeft={<ScanLine size={16} aria-hidden />}>
                {tr("Analyze video", "वीडियो का विश्लेषण करें")}
              </Button>
            </form>
          ) : (
            <div className="space-y-2">
              <p className="text-sm text-text-secondary">{tr("Register a vehicle or start a simulation before analyzing a clip.", "वीडियो का विश्लेषण करने से पहले वाहन पंजीकृत करें या सिमुलेशन शुरू करें।")}</p>
              <div className="flex flex-wrap gap-2">
                <Button asChild variant="secondary"><Link href="/dashboard/fleet">{tr("Fleet Registry", "वाहन रजिस्टर")}</Link></Button>
                <Button asChild variant="secondary"><Link href="/dashboard/map">{tr("Live Map", "लाइव मानचित्र")}</Link></Button>
              </div>
            </div>
          )
        )}
      </div>
    </WorkspaceDialog>
  );
}
