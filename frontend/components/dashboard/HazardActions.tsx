"use client";

import { useRef, useState } from "react";
import { Check, Eye } from "lucide-react";
import { Button } from "@/components/ui/Button";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { simulationErrorMessage } from "@/hooks/useSimulation";
import { hazardStatusChanged } from "@/lib/notificationsData";
import { apiClient, getSessionToken } from "@/services/api";
import type { HazardRecord } from "@/types";

export function HazardActions({ hazard, onChange, onConflict, layout = "panel" }: {
  hazard: HazardRecord;
  onChange: (updated: HazardRecord) => void;
  onConflict?: () => void;
  layout?: "panel" | "inline";
}) {
  const { tr } = useWorkspace();
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const requesting = useRef(false);
  if (hazard.status === "resolved" || hazard.status === "expired") return null;
  const inline = layout === "inline";

  async function changeStatus(action: "acknowledge" | "resolve") {
    if (requesting.current) return;
    requesting.current = true;
    const token = getSessionToken();
    setBusy(true);
    setError("");
    try {
      const result = await (action === "acknowledge"
        ? apiClient.acknowledgeHazard(hazard.id)
        : apiClient.resolveHazard(hazard.id));
      if (token !== getSessionToken()) return;
      onChange(result);
      window.dispatchEvent(new Event(hazardStatusChanged));
    } catch (failure) {
      if (token !== getSessionToken()) return;
      const status = (failure as { response?: { status?: number } })?.response?.status;
      if (status === 403) {
        setError(tr("Only the reporting driver or road authority can update this hazard.", "केवल रिपोर्ट करने वाला चालक या सड़क प्राधिकरण इस खतरे को अपडेट कर सकता है।"));
      } else if (status === 409 && onConflict) {
        setError(tr("This report changed. Its status is being refreshed.", "यह रिपोर्ट बदल गई है। स्थिति रीफ़्रेश हो रही है।"));
        onConflict();
      } else {
        setError(simulationErrorMessage(failure));
      }
    } finally {
      requesting.current = false;
      setBusy(false);
    }
  }

  return (
    <div className={inline ? "min-w-0 space-y-2" : "mt-3 space-y-2"} aria-busy={busy}>
      <div className="flex flex-wrap gap-2">
        {hazard.status === "active" && (
          <Button type="button" size={inline ? "md" : "sm"} variant={inline ? "secondary" : "outline"}
            className={inline ? "min-h-11 px-3.5" : undefined} iconLeft={inline ? <Eye size={16} aria-hidden /> : undefined}
            disabled={busy} onClick={() => changeStatus("acknowledge")}>{tr("Acknowledge", "स्वीकार करें")}</Button>
        )}
        <Button type="button" size={inline ? "md" : "sm"} variant={inline ? "secondary" : "primary"}
          className={inline ? "min-h-11 px-3.5" : undefined} iconLeft={inline ? <Check size={16} aria-hidden /> : undefined}
          disabled={busy} onClick={() => changeStatus("resolve")}>{tr("Resolve", "हल करें")}</Button>
      </div>
      {error && <p role="alert" className="text-body-sm text-danger-light">{error}</p>}
    </div>
  );
}
