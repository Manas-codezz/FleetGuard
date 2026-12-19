"use client";

import { useEffect, useState } from "react";
import { ChevronLeft, ChevronRight, MessageSquare, RefreshCw } from "lucide-react";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import type { MessageVehicle } from "@/lib/driverMessages";
import { apiClient } from "@/services/api";
import type { ApiPage, SavedV2VMessage } from "@/types";

export const messageField = "min-h-11 min-w-0 max-w-full rounded-xl border border-border bg-background px-3 text-sm text-text-primary focus-visible:outline focus-visible:outline-2 focus-visible:outline-primary";

export function DriverMessageHistory({ signedIn, vehicles, delivery, onSignIn }: {
  signedIn: boolean;
  vehicles: MessageVehicle[];
  delivery?: SavedV2VMessage;
  onSignIn: () => void;
}) {
  const { language, tr } = useWorkspace();
  const [filter, setFilter] = useState({ id: "", page: 1, delivery });
  const [revision, setRevision] = useState(0);
  const [result, setResult] = useState<{ key: string; data: ApiPage<SavedV2VMessage> }>();
  const [errorKey, setErrorKey] = useState("");
  const changed = delivery !== filter.delivery;
  const vehicleId = changed ? "" : filter.id;
  const page = changed ? 1 : filter.page;
  const key = JSON.stringify([vehicleId, page, delivery?.id, revision]);
  const data = result?.key === key ? result.data : undefined;
  const failed = errorKey === key;

  useEffect(() => {
    if (changed) setFilter({ id: "", page: 1, delivery });
  }, [changed, delivery]);

  useEffect(() => {
    if (!signedIn) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function load() {
      try {
        const data = await apiClient.getV2VMessages({ page, pageSize: 12, vehicleId: vehicleId || undefined, signal: controller.signal });
        if (controller.signal.aborted) return;
        if (page > Math.max(1, data.total_pages)) {
          setFilter({ id: vehicleId, page: Math.max(1, data.total_pages), delivery });
          return;
        }
        setResult({ key, data });
        setErrorKey("");
      } catch {
        if (!controller.signal.aborted) setErrorKey(key);
      }
      if (!controller.signal.aborted) timer = setTimeout(load, 10_000);
    }
    void load();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [key, vehicleId, page, delivery, signedIn]);

  const known = new Map(vehicles.map((vehicle) => [vehicle.id, vehicle]));
  const date = new Intl.DateTimeFormat(language === "hi" ? "hi-IN" : "en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
  const number = new Intl.NumberFormat(language === "hi" ? "hi-IN" : "en-IN");
  const rows = data?.data ?? (delivery && !vehicleId && page === 1 ? [delivery] : []);
  const move = (next: number) => setFilter({ id: vehicleId, page: next, delivery });

  return (
    <Card padding="none" className="min-w-0 p-4 sm:p-5">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h2 className="text-lg font-semibold">{tr("Message history", "संदेश इतिहास")}</h2>
        <div className="flex max-w-full gap-2">
          <select className={messageField} aria-label={tr("Filter messages by truck", "ट्रक से संदेश फ़िल्टर करें")}
            value={vehicleId} disabled={!signedIn} onChange={(event) => setFilter({ id: event.target.value, page: 1, delivery })}>
            <option value="">{tr("All trucks", "सभी ट्रक")}</option>
            {vehicles.map(({ id, label }) => <option key={id} value={id}>{label}</option>)}
          </select>
          {signedIn && <Button type="button" variant="secondary" className="h-11 w-11 shrink-0 p-0"
            aria-label={failed ? tr("Retry message history", "संदेश इतिहास फिर लोड करें") : tr("Refresh message history", "संदेश इतिहास रीफ़्रेश करें")}
            onClick={() => setRevision((value) => value + 1)}><RefreshCw size={16} aria-hidden /></Button>}
        </div>
      </div>
      {!signedIn && <div className="mt-4 flex flex-wrap items-center gap-3">
        <p className="text-sm text-text-secondary">{tr("Sign in to see saved messages.", "सहेजे गए संदेश देखने के लिए साइन इन करें।")}</p>
        <Button type="button" variant="secondary" onClick={onSignIn}>{tr("Sign in", "साइन इन करें")}</Button>
      </div>}
      {failed && <p role="alert" className="mt-4 text-sm text-danger-light">{tr("Could not refresh message history.", "संदेश इतिहास रीफ़्रेश नहीं हो सका।")}</p>}
      {signedIn && !failed && !data && !rows.length && <p role="status" className="mt-4 text-sm text-text-secondary">{tr("Loading message history…", "संदेश इतिहास लोड हो रहा है…")}</p>}
      {data && !rows.length && <p className="mt-4 text-sm text-text-secondary">{tr("No messages in this view.", "इस दृश्य में कोई संदेश नहीं है।")}</p>}
      {!!rows.length && <div className="mt-3 max-h-[540px] divide-y divide-border overflow-auto" tabIndex={0}
        aria-label={tr("Saved V2V messages", "सहेजे गए V2V संदेश")}>
        {rows.map((row) => {
          const sender = known.get(row.sender_vehicle_id);
          const recipient = row.recipient_vehicle_id ? known.get(row.recipient_vehicle_id) : undefined;
          const from = sender?.label || row.payload.sender_label || row.sender_vehicle_id;
          const to = recipient?.label || row.payload.recipient_label || row.recipient_vehicle_id || tr("Broadcast", "प्रसारण");
          const time = Date.parse(row.created_at);
          return (
            <article key={row.id} className="flex gap-3 py-4">
              <span className="grid h-9 w-9 shrink-0 place-items-center rounded-xl bg-primary/10 text-primary-light"><MessageSquare size={17} aria-hidden /></span>
              <div className="min-w-0 break-words text-sm">
                <h3 className="font-semibold">{sender?.driver || from} → {recipient?.driver || to}</h3>
                <p className="text-text-secondary">{from} → {to}{Number.isFinite(time) && " · " + date.format(time) + " IST"}</p>
                <p className="mt-1">{row.payload.hazard_description || row.message_type?.replace(/_/g, " ") || row.message_id}</p>
                {row.source === "simulated" && <Badge variant="info" size="sm" className="mt-1">{tr("Simulated", "सिमुलेटेड")}</Badge>}
              </div>
            </article>
          );
        })}
      </div>}
      {data && data.total_pages > 1 && <nav aria-label={tr("Message pages", "संदेश के पृष्ठ")} className="flex items-center justify-end gap-2 border-t border-border pt-3">
        <span className="text-sm text-text-secondary">{number.format(page)} / {number.format(data.total_pages)}</span>
        <Button type="button" variant="secondary" className="h-11 w-11 p-0" disabled={page === 1} aria-label={tr("Previous page", "पिछला पृष्ठ")} onClick={() => move(page - 1)}><ChevronLeft size={17} aria-hidden /></Button>
        <Button type="button" variant="secondary" className="h-11 w-11 p-0" disabled={page >= data.total_pages} aria-label={tr("Next page", "अगला पृष्ठ")} onClick={() => move(page + 1)}><ChevronRight size={17} aria-hidden /></Button>
      </nav>}
    </Card>
  );
}
