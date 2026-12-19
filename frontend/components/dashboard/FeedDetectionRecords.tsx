"use client";

import Link from "next/link";
import { MapPin } from "lucide-react";
import { HazardActions } from "@/components/dashboard/HazardActions";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { hazardMapLink, savedMapPoint } from "@/lib/mapLinks";
import type { CameraDetectionRecord, HazardRecord } from "@/types";

export function FeedDetectionFrames({ detections }: { detections: CameraDetectionRecord[] }) {
  const { tr, language } = useWorkspace();
  const locale = language === "hi" ? "hi-IN" : "en-IN";
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "medium", timeZone: "Asia/Kolkata" });
  const percent = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 1 });
  const number = new Intl.NumberFormat(locale, { maximumFractionDigits: 1 });
  if (!detections.length) return <p className="text-sm text-text-secondary">{tr("No detection frames were saved.", "कोई डिटेक्शन फ़्रेम सहेजा नहीं गया।")}</p>;

  return (
    <ul className="divide-y divide-border">
      {detections.map((frame) => (
        <li key={frame.id} className="space-y-2 py-3 text-sm first:pt-0 last:pb-0">
          <div className="flex flex-wrap items-start justify-between gap-2">
            <div className="min-w-0">
              <p className="break-all font-mono text-xs text-text-secondary">{frame.detection_id}</p>
              <p className="mt-1 break-words text-text-secondary">
                {frame.model_version} · {number.format(frame.processing_time_ms)} ms · {date.format(new Date(frame.timestamp))} IST
              </p>
            </div>
            {frame.source === "simulated" && <Badge variant="info">{tr("Sample analysis", "नमूना विश्लेषण")}</Badge>}
          </div>
          <div className="flex flex-wrap gap-1.5">
            {frame.detections.map((object, index) => (
              <Badge key={index} variant="neutral" className="max-w-full break-all">
                {object.class_name} · {percent.format(object.confidence)}
              </Badge>
            ))}
          </div>
        </li>
      ))}
    </ul>
  );
}

export function FeedHazardReport({ hazard, onChange }: { hazard: HazardRecord; onChange: (record: HazardRecord) => void }) {
  const { tr, language } = useWorkspace();
  const locale = language === "hi" ? "hi-IN" : "en-IN";
  const date = new Intl.DateTimeFormat(locale, { dateStyle: "short", timeStyle: "short", timeZone: "Asia/Kolkata" });
  const confidence = new Intl.NumberFormat(locale, { style: "percent", maximumFractionDigits: 0 });
  const point = savedMapPoint(hazard.location);
  return (
    <div className="space-y-2 break-words text-sm">
      <p className="font-medium">{hazard.description || hazard.type.replace(/_/g, " ")}</p>
      <div className="flex flex-wrap gap-2">
        <Badge variant="warning">{hazard.severity}</Badge>
        <Badge variant="neutral">{hazard.status}</Badge>
        {hazard.metadata?.source === "simulated" && <Badge variant="info">{tr("Sample analysis", "नमूना विश्लेषण")}</Badge>}
      </div>
      <p className="font-mono text-xs text-text-secondary">{hazard.hazard_id}</p>
      <p className="text-text-secondary">
        {confidence.format(hazard.confidence)} {tr("detection confidence", "डिटेक्शन कॉन्फ़िडेंस")} · {date.format(new Date(hazard.created_at))} IST
      </p>
      {hazard.ai_detection_id && <p className="break-all text-xs text-text-muted">{tr("Linked detection", "जुड़ा हुआ डिटेक्शन")} {hazard.ai_detection_id}</p>}
      <div className="flex flex-wrap items-start gap-2">
        {point && (
          <Button asChild variant="secondary" size="sm">
            <Link href={hazardMapLink(hazard.id)}><MapPin size={15} aria-hidden />{tr("View on map", "मानचित्र पर देखें")}</Link>
          </Button>
        )}
        <HazardActions key={hazard.id} hazard={hazard} onChange={onChange} layout="inline" />
      </div>
    </div>
  );
}
