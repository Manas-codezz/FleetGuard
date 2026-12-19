"use client";

import { useEffect, useRef, useState, type FormEvent } from "react";
import Link from "next/link";
import { Send } from "lucide-react";
import { messageField } from "@/components/dashboard/DriverMessageHistory";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { simulationErrorMessage, type useSimulation } from "@/hooks/useSimulation";
import type { MessageVehicle } from "@/lib/driverMessages";
import { apiClient, getSessionToken } from "@/services/api";
import type { SavedV2VMessage, SimulationV2VContext } from "@/types";

export function DriverMessageComposer({ simulation, vehicles, onDelivery }: {
  simulation: ReturnType<typeof useSimulation>;
  vehicles: MessageVehicle[];
  onDelivery: (message: SavedV2VMessage) => void;
}) {
  const { tr, language } = useWorkspace();
  const [sender, setSender] = useState("");
  const [selection, setSelection] = useState({ recipient: "", hazard: "" });
  const [feed, setFeed] = useState<{ sender: string; context?: SimulationV2VContext; error?: string }>();
  const [notice, setNotice] = useState("");
  const [error, setError] = useState("");
  const [sending, setSending] = useState(false);
  const [revision, setRevision] = useState(0);
  const posting = useRef(false);
  const options = simulation.vehicles;
  const senderId = options.find(({ vehicle_id }) => vehicle_id === sender)?.vehicle_id ?? options[0]?.vehicle_id;
  const running = Boolean(simulation.status?.running);
  const current = running && feed?.sender === senderId ? feed : undefined;
  const context = current?.context;
  const recipient = context?.peers.find(({ vehicle_id }) => vehicle_id === selection.recipient);
  const hazard = context?.hazards.find(({ id }) => id === selection.hazard);
  const registered = new Map(vehicles.map((vehicle) => [vehicle.id, vehicle]));
  const number = new Intl.NumberFormat(language === "hi" ? "hi-IN" : "en-IN");
  const distance = (meters: number) => number.format(meters) + " m";

  useEffect(() => {
    if (!running || !senderId) {
      setFeed(undefined);
      return;
    }
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;
    async function poll(id: string) {
      try {
        const context = await apiClient.getSimulationV2VContext(id, controller.signal);
        if (controller.signal.aborted) return;
        setFeed({ sender: id, context });
        setSelection((previous) => ({
          recipient: context.peers.some(({ vehicle_id }) => vehicle_id === previous.recipient) ? previous.recipient : "",
          hazard: context.hazards.some(({ id }) => id === previous.hazard) ? previous.hazard : "",
        }));
      } catch (failure) {
        if (controller.signal.aborted) return;
        setFeed({ sender: id, error: simulationErrorMessage(failure) });
      }
      if (!controller.signal.aborted) timer = setTimeout(() => { void poll(id); }, 2000);
    }
    void poll(senderId);
    return () => { controller.abort(); clearTimeout(timer); };
  }, [running, senderId, revision]);

  async function share(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!senderId || !recipient || !hazard || !running || simulation.pending || posting.current) return;
    const token = getSessionToken();
    if (!token) return;
    posting.current = true;
    setSending(true);
    setNotice("");
    setError("");
    try {
      const message = await apiClient.sendV2VMessage({
        sender_vehicle_id: senderId,
        recipient_vehicle_id: recipient.vehicle_id,
        hazard_id: hazard.id,
      });
      if (getSessionToken() !== token) return;
      setSelection((previous) => ({ ...previous, hazard: "" }));
      setNotice(message.is_active
        ? tr("Hazard delivery recorded in message history.", "खतरे की डिलीवरी संदेश इतिहास में दर्ज हुई।")
        : tr("The saved delivery is in message history. Its alert has expired.", "सहेजी गई डिलीवरी संदेश इतिहास में है। अलर्ट की अवधि समाप्त हो गई है।"));
      onDelivery(message);
    } catch (failure) {
      if (getSessionToken() === token) {
        setError(simulationErrorMessage(failure));
        setFeed(undefined);
        setRevision((value) => value + 1);
      }
    } finally {
      posting.current = false;
      if (getSessionToken() === token) setSending(false);
    }
  }

  return (
    <Card padding="none" className="min-w-0 p-4 sm:p-5">
      <form className="grid gap-3" onSubmit={share}>
        <div>
          <h2 className="text-lg font-semibold">{tr("Compose V2V message", "V2V संदेश लिखें")}</h2>
          <p className="text-sm text-text-secondary">{tr("Share a saved hazard with a nearby vehicle in the simulation.", "सिमुलेशन में पास के वाहन के साथ सहेजा गया खतरा साझा करें।")}</p>
        </div>
        {simulation.signedIn && simulation.status && !running && (
          <Button type="button" variant="secondary" disabled={simulation.pending} onClick={simulation.toggle}>
            {tr("Start two-vehicle simulation", "दो वाहनों का सिमुलेशन शुरू करें")}
          </Button>
        )}
        {!simulation.signedIn && <p className="text-sm text-text-secondary">{tr("Sign in to share hazards.", "खतरे साझा करने के लिए साइन इन करें।")}</p>}
        {simulation.signedIn && (simulation.actionError || simulation.feedError) && (
          <p role="alert" className="text-sm text-danger-light">{simulation.actionError || simulation.feedError}</p>
        )}
        {simulation.signedIn && running && !current && <p role="status" className="text-sm text-text-secondary">{tr("Checking nearby vehicles…", "पास के वाहनों की जाँच हो रही है…")}</p>}
        {current?.error && <p role="alert" className="text-sm text-danger-light">{current.error}</p>}
        {context && !context.peers.length && <p className="text-sm text-text-secondary">{tr("No vehicles within ", "कोई वाहन इस दूरी के अंदर नहीं है: ")}{distance(context.range_m)}</p>}
        <fieldset disabled={!running || simulation.pending || sending} className="grid min-w-0 gap-3" aria-busy={sending}>
          <label className="grid gap-1 text-sm">
            {tr("From truck", "प्रेषक ट्रक")}
            <select className={messageField} value={senderId || ""} onChange={(event) => {
              setSender(event.target.value);
              setSelection({ recipient: "", hazard: "" });
              setFeed(undefined);
              setNotice("");
              setError("");
            }}>
              {!options.length && <option value="">{tr("No sending vehicle", "भेजने वाला वाहन उपलब्ध नहीं है")}</option>}
              {options.map(({ vehicle_id, label }) => <option key={vehicle_id} value={vehicle_id}>{registered.get(vehicle_id)?.label || label}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            {tr("To truck", "प्राप्तकर्ता ट्रक")}
            <select className={messageField} value={recipient?.vehicle_id || ""} required
              onChange={(event) => { setSelection({ ...selection, recipient: event.target.value }); setNotice(""); setError(""); }}>
              <option value="">{tr("Select a nearby vehicle", "पास का वाहन चुनें")}</option>
              {context?.peers.map((peer) => <option key={peer.vehicle_id} value={peer.vehicle_id}>{registered.get(peer.vehicle_id)?.label || peer.label} · {distance(peer.distance_m)}</option>)}
            </select>
          </label>
          <label className="grid gap-1 text-sm">
            {tr("Saved hazard", "सहेजा गया खतरा")}
            <select className={messageField} value={hazard?.id || ""} required
              onChange={(event) => { setSelection({ ...selection, hazard: event.target.value }); setNotice(""); setError(""); }}>
              <option value="">{tr("Select an open hazard", "खुला खतरा चुनें")}</option>
              {context?.hazards.map((item) => <option key={item.id} value={item.id}>{item.description || item.hazard_id} · {distance(item.distance_m)}</option>)}
            </select>
          </label>
          {hazard && <p className="min-h-20 break-words rounded-xl border border-border bg-background p-3 text-sm text-text-secondary">{hazard.description || hazard.hazard_id}</p>}
          <Button type="submit" loading={sending} className="min-h-11" disabled={!recipient || !hazard}
            iconLeft={<Send size={16} aria-hidden />}>{tr("Share hazard", "खतरा साझा करें")}</Button>
        </fieldset>
        {context && !context.hazards.length && <p className="text-sm text-text-secondary">
          {tr("No open hazards within sharing range.", "साझा करने की सीमा के अंदर कोई खुला खतरा नहीं है।")}{" "}
          <Link href="/dashboard/hazards" className="text-primary-light underline">{tr("Open Live Feed", "लाइव फ़ीड खोलें")}</Link>
        </p>}
        {notice && <p role="status" className="text-sm text-text-secondary">{notice}</p>}
        {error && <p role="alert" className="text-sm text-danger-light">{error}</p>}
      </form>
    </Card>
  );
}
