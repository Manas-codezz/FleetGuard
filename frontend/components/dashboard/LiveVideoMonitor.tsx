"use client";

import Image from "next/image";
import { useEffect, useRef, useState } from "react";
import { Camera, ScanLine, Video } from "lucide-react";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";

const maxVideoBytes = 25 * 1024 * 1024;
const videoFileTypes = ".mp4,.mov,.avi";
const control = "min-h-11 px-3.5 text-sm";

type Preview = { kind: "sample" }
  | { kind: "camera"; stream: MediaStream }
  | { kind: "file"; file: File; url: string; playbackFailed: boolean };

function releasePreview(preview: Preview) {
  if (preview.kind === "camera") preview.stream.getTracks().forEach((track) => track.stop());
  if (preview.kind === "file") URL.revokeObjectURL(preview.url);
}

export function LiveVideoMonitor({ onAnalyze }: { onAnalyze: (file: File) => void }) {
  const { tr } = useWorkspace();
  const [preview, setPreview] = useState<Preview>({ kind: "sample" });
  const current = useRef<Preview>(preview);
  const generation = useRef(0);
  const [requesting, setRequesting] = useState(false);
  const [error, setError] = useState("");

  useEffect(() => () => {
    generation.current += 1;
    releasePreview(current.current);
  }, []);

  function replace(next: Preview) {
    const previous = current.current;
    current.current = next;
    releasePreview(previous);
    setPreview(next);
  }

  function reset() {
    generation.current += 1;
    replace({ kind: "sample" });
    setRequesting(false);
    setError("");
  }

  function openFile(file: File) {
    if (!/\.(mp4|mov|avi)$/i.test(file.name) || file.size === 0 || file.size > maxVideoBytes) {
      setError(tr("Choose a non-empty MP4, MOV, or AVI file up to 25 MiB.", "25 MiB तक की MP4, MOV या AVI फ़ाइल चुनें।"));
      return;
    }
    generation.current += 1;
    setRequesting(false);
    setError("");
    replace({ kind: "file", file, url: URL.createObjectURL(file), playbackFailed: false });
  }

  async function startCamera() {
    const request = ++generation.current;
    setRequesting(true);
    setError("");
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ video: { facingMode: { ideal: "environment" } }, audio: false });
      if (generation.current !== request) {
        releasePreview({ kind: "camera", stream });
        return;
      }
      replace({ kind: "camera", stream });
      for (const track of stream.getVideoTracks()) {
        track.addEventListener("ended", () => {
          if (current.current.kind === "camera" && current.current.stream === stream) {
            reset();
            setError(tr("The camera disconnected. Reconnect it or choose a clip.", "कैमरा डिस्कनेक्ट हो गया। फिर से जोड़ें या वीडियो चुनें।"));
          }
        }, { once: true });
      }
    } catch {
      if (generation.current === request) {
        setError(tr("Camera unavailable. Check browser permissions or choose a video file.", "कैमरा उपलब्ध नहीं है। ब्राउज़र की अनुमति जाँचें या वीडियो चुनें।"));
      }
    } finally {
      if (generation.current === request) setRequesting(false);
    }
  }

  const sourceLabel = preview.kind === "camera" ? tr("Device camera", "डिवाइस कैमरा")
    : preview.kind === "file" ? preview.playbackFailed ? tr("Clip selected", "वीडियो चुना गया") : tr("Local playback", "स्थानीय प्लेबैक")
      : tr("Sample frame", "नमूना फ़्रेम");

  return (
    <Card padding="none" className="overflow-hidden">
      <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
        <div>
          <h2 className="text-lg font-semibold">{tr("Camera monitor", "कैमरा मॉनिटर")}</h2>
          <p className="text-sm text-text-secondary">
            {tr("Preview your device camera or upload a clip for hazard analysis.", "डिवाइस कैमरे का पूर्वावलोकन करें या खतरे के विश्लेषण के लिए वीडियो अपलोड करें।")}
          </p>
        </div>
        <Badge variant={preview.kind === "camera" ? "success" : "primary"} className="gap-1.5 border-0 text-xs font-semibold">
          <span className="h-1.5 w-1.5 rounded-full bg-current" aria-hidden />{sourceLabel}
        </Badge>
      </div>
      <div className="relative grid aspect-video max-h-[450px] place-items-center overflow-hidden bg-[#10111c] text-white">
        {preview.kind === "sample" || (preview.kind === "file" && preview.playbackFailed) ? (
          <>
            <Image src="/live-feed-sample.svg" alt="" aria-hidden fill priority sizes="(max-width: 768px) 85vw, 75vw" className="object-cover" />
            <span className="absolute left-3 top-3 rounded-lg bg-[#11121f] px-3 py-2 text-sm">
              {tr("Illustration · NH 46", "चित्रण · NH 46")}
            </span>
          </>
        ) : preview.kind === "camera" ? (
          <CameraPreview stream={preview.stream} label={tr("Local device camera preview", "स्थानीय डिवाइस कैमरा पूर्वावलोकन")}
            onError={() => {
              if (current.current !== preview) return;
              reset();
              setError(tr("This camera feed could not be played.", "यह कैमरा फ़ीड चलाया नहीं जा सका।"));
            }} />
        ) : (
          <video key={preview.url} src={preview.url} controls playsInline preload="metadata"
            aria-label={tr("Local video preview", "स्थानीय वीडियो पूर्वावलोकन")}
            className="absolute inset-0 h-full w-full object-contain"
            onError={() => {
              if (current.current !== preview) return;
              const failed: Preview = { ...preview, playbackFailed: true };
              current.current = failed;
              setPreview(failed);
              setError(tr("Playback is unavailable in this browser. You can still analyze the clip.", "इस ब्राउज़र में वीडियो नहीं चल सकता। आप फिर भी उसका विश्लेषण कर सकते हैं।"));
            }} />
        )}
      </div>
      <div className="flex flex-wrap gap-2 p-4 sm:p-5">
        <Button type="button" className={control} disabled={requesting} onClick={preview.kind === "camera" ? reset : startCamera}
          iconLeft={<Camera size={17} aria-hidden />}>
          {requesting ? tr("Requesting access…", "अनुमति माँगी जा रही है…")
            : preview.kind === "camera" ? tr("Stop camera", "कैमरा बंद करें") : tr("Use device camera", "डिवाइस कैमरा चालू करें")}
        </Button>
        <label className="relative inline-flex min-h-11 cursor-pointer items-center gap-2 rounded-xl border border-border px-3.5 text-sm font-medium hover:bg-background-elevated focus-within:outline focus-within:outline-2 focus-within:outline-primary">
          <Video size={17} aria-hidden />{tr("Open local video", "स्थानीय वीडियो खोलें")}
          <input type="file" accept={videoFileTypes} className="sr-only"
            onChange={(event) => {
              const file = event.currentTarget.files?.[0];
              if (file) openFile(file);
              event.currentTarget.value = "";
            }} />
        </label>
        {preview.kind === "file" && (
          <>
            <Button type="button" variant="secondary" className={control} onClick={reset}>{tr("Close video", "वीडियो बंद करें")}</Button>
            <Button type="button" className={control} iconLeft={<ScanLine size={17} aria-hidden />} onClick={() => onAnalyze(preview.file)}>
              {tr("Analyze video", "वीडियो का विश्लेषण करें")}
            </Button>
          </>
        )}
        {preview.kind === "camera" && <p className="w-full text-sm text-text-secondary">{tr("Device camera preview stays in this browser.", "डिवाइस कैमरे का पूर्वावलोकन इसी ब्राउज़र में रहता है।")}</p>}
        {error && <p role="alert" className="w-full text-sm text-danger-light">{error}</p>}
      </div>
    </Card>
  );
}

function CameraPreview({ stream, label, onError }: { stream: MediaStream; label: string; onError: () => void }) {
  const video = useRef<HTMLVideoElement>(null);
  useEffect(() => {
    const player = video.current;
    if (player) player.srcObject = stream;
    return () => { if (player) player.srcObject = null; };
  }, [stream]);
  return <video ref={video} autoPlay muted playsInline aria-label={label} className="absolute inset-0 h-full w-full object-contain" onError={onError} />;
}
