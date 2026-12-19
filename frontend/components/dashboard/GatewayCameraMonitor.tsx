"use client";

import { useEffect, useRef, useState } from "react";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { Select } from "@/components/ui/Select";
import { apiClient } from "@/services/api";
import type { GatewayCameraFeed } from "@/types/gatewayCamera";

export function GatewayCameraMonitor({ onDetection }: { onDetection: () => void }) {
  const { tr, language } = useWorkspace();
  const [feeds, setFeeds] = useState<GatewayCameraFeed[]>();
  const [selection, setSelection] = useState("");
  const [failed, setFailed] = useState(false);
  const notify = useRef(onDetection);
  useEffect(() => { notify.current = onDetection; }, [onDetection]);

  useEffect(() => {
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    let knownDetections: Map<string, string | null> | undefined;
    async function refresh() {
      try {
        const result = await apiClient.getGatewayCameraFeeds(controller.signal);
        if (controller.signal.aborted) return;
        const changed = knownDetections && result.some((feed) =>
          feed.last_detection_id && feed.last_detection_id !== knownDetections?.get(feed.device_id));
        knownDetections = new Map(result.map((feed) => [feed.device_id, feed.last_detection_id]));
        setFeeds(result);
        setFailed(false);
        if (changed) notify.current();
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      } finally {
        if (!controller.signal.aborted) timer = setTimeout(refresh, 1500);
      }
    }
    void refresh();
    return () => { controller.abort(); clearTimeout(timer); };
  }, []);

  const camera = feeds?.find((feed) => feed.device_id === selection) ?? feeds?.[0];
  const date = new Intl.DateTimeFormat(language === "hi" ? "hi-IN" : undefined, { dateStyle: "medium", timeStyle: "medium" });
  const labels = {
    live: tr("Live", "लाइव"),
    offline: tr("Disconnected", "डिस्कनेक्ट"),
    waiting: tr("Waiting for frames", "फ़्रेम की प्रतीक्षा"),
    paused: tr("Paused", "रुका हुआ"),
  };
  const analysis = {
    waiting: tr("Waiting for analysis", "विश्लेषण की प्रतीक्षा"),
    busy: tr("Detector busy", "डिटेक्टर व्यस्त है"),
    unavailable: tr("Detector unavailable", "डिटेक्टर उपलब्ध नहीं है"),
    ready: tr("AI sampling active", "AI सैंपलिंग चालू है"),
  };

  return (
    <Card className="space-y-4">
      <h2 className="text-lg font-semibold">{tr("Paired vehicle cameras", "जोड़े गए वाहन कैमरे")}</h2>
      {failed && <p role="alert" className="text-sm text-danger-light">{tr("Camera feeds could not sync. Retrying…", "कैमरा फ़ीड सिंक नहीं हुई। फिर कोशिश हो रही है…")}</p>}
      {!feeds && !failed && <p role="status" className="text-sm text-text-secondary">{tr("Loading cameras…", "कैमरे लोड हो रहे हैं…")}</p>}
      {feeds?.length === 0 && <p className="text-sm text-text-secondary">{tr(
        "Pair an ESP32 camera with one of your vehicles and enroll it on a gateway to see its feed here.",
        "फ़ीड देखने के लिए ESP32 कैमरे को अपने वाहन से जोड़ें और गेटवे पर पंजीकृत करें।",
      )}</p>}
      {camera && (
        <>
          <Select id="paired-camera" label={tr("Camera", "कैमरा")} value={camera.device_id} onChange={(event) => setSelection(event.target.value)}>
            {feeds?.map((feed) => <option key={feed.device_id} value={feed.device_id}>{feed.vehicle_label} · {feed.device_label}</option>)}
          </Select>
          <div className="flex flex-wrap gap-2">
            <Badge variant={camera.status === "live" ? "success" : "neutral"} dot>{labels[camera.status]}</Badge>
            <Badge variant="info">{camera.source === "simulated" ? tr("Simulated camera", "सिमुलेटेड कैमरा") : tr("Hardware camera", "हार्डवेयर कैमरा")}</Badge>
            <Badge variant={camera.analysis_status === "unavailable" ? "warning" : "neutral"}>{analysis[camera.analysis_status]}</Badge>
          </div>
          <CameraPreview key={camera.device_id} camera={camera} />
          {camera.captured_at && <p className="text-sm text-text-secondary">
            {tr("Last frame", "पिछला फ़्रेम")} · <time dateTime={camera.captured_at}>{date.format(new Date(camera.captured_at))}</time>
          </p>}
        </>
      )}
    </Card>
  );
}

function CameraPreview({ camera }: { camera: GatewayCameraFeed }) {
  const { tr } = useWorkspace();
  const [image, setImage] = useState("");
  const activeUrl = useRef("");
  const { device_id, capture_id } = camera;
  useEffect(() => {
    if (!capture_id) {
      URL.revokeObjectURL(activeUrl.current);
      activeUrl.current = "";
      setImage("");
      return;
    }
    const controller = new AbortController();
    void apiClient.getGatewayCameraFrame(device_id, capture_id, controller.signal).then((blob) => {
      if (controller.signal.aborted) return;
      const previous = activeUrl.current;
      activeUrl.current = URL.createObjectURL(blob);
      setImage(activeUrl.current);
      if (previous) URL.revokeObjectURL(previous);
    }, () => {
      // A newer frame may replace this one before it loads. The next poll picks it up.
    });
    return () => controller.abort();
  }, [device_id, capture_id]);
  useEffect(() => () => { if (activeUrl.current) URL.revokeObjectURL(activeUrl.current); }, []);

  if (!image) return <p className="text-sm text-text-secondary">{tr("No frame to display yet.", "अभी दिखाने के लिए कोई फ़्रेम नहीं है।")}</p>;
  return (
    // eslint-disable-next-line @next/next/no-img-element -- the authenticated JPEG is a local blob URL
    <img className="max-h-[28rem] w-full rounded-xl bg-black object-contain"
      src={image} alt={tr("Latest frame from ", "नवीनतम फ़्रेम ") + camera.device_label} />
  );
}
