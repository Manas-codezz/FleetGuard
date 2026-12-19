"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import { Gauge, RefreshCw } from "lucide-react";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { corridors } from "@/lib/fleetRegistry";
import { advisoryMapLink, savedMapPoint } from "@/lib/mapLinks";
import { readCorridorAdvisories, type CorridorAdvisories } from "@/lib/notificationsData";

export function CorridorSpeedAdvisories({ signedIn }: { signedIn: boolean }) {
  const { tr } = useWorkspace();
  const [result, setResult] = useState<Awaited<ReturnType<typeof readCorridorAdvisories>>>();
  const [failed, setFailed] = useState(false);
  const [revision, setRevision] = useState(0);
  const [now, setNow] = useState(Date.now);

  useEffect(() => {
    if (!signedIn) return;
    const controller = new AbortController();
    let timer: ReturnType<typeof setTimeout>;

    async function refresh() {
      try {
        const data = await readCorridorAdvisories(controller.signal);
        if (!controller.signal.aborted) {
          setResult(data);
          setFailed(false);
        }
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
      if (!controller.signal.aborted) {
        setNow(Date.now());
        timer = setTimeout(refresh, 30_000);
      }
    }

    void refresh();
    return () => { controller.abort(); clearTimeout(timer); };
  }, [revision, signedIn]);

  useEffect(() => {
    const nextExpiry = result?.groups
      .flatMap(({ entries }) => entries.map(({ record }) => Date.parse(record.valid_until)))
      .reduce((next, expiry) => expiry > now ? Math.min(next, expiry) : next, Infinity);
    if (nextExpiry === undefined || !Number.isFinite(nextExpiry)) return;
    const timer = setTimeout(() => setNow(Date.now()), Math.max(10, nextExpiry - Date.now() + 10));
    return () => clearTimeout(timer);
  }, [now, result]);

  const cards = result?.groups ?? corridors.map(({ code, name }) => ({ id: code, code, name, entries: [] }));
  const retry = failed || Boolean(result?.unavailable);
  const refreshLabel = retry ? tr("Retry speed advisories", "गति संबंधी सलाह फिर लोड करें") : tr("Refresh speed advisories", "गति संबंधी सलाह रीफ़्रेश करें");
  const empty = !signedIn ? tr("Sign in to see advisories.", "सलाह देखने के लिए साइन इन करें।")
    : failed ? tr("Advisories unavailable", "सलाह उपलब्ध नहीं है")
      : !result ? tr("Loading advisories…", "सलाह लोड हो रही है…")
        : tr("No saved advisories", "कोई सहेजी गई सलाह नहीं है");

  return (
    <Card padding="none" className="p-4 sm:p-5">
      <div className="flex items-start justify-between gap-3">
        <div>
          <h2 className="flex items-center gap-2 text-lg font-semibold">
            <Gauge size={20} aria-hidden className="shrink-0 text-primary-light" />
            {tr("Speed management & intelligence", "गति प्रबंधन और विश्लेषण")}
          </h2>
          <p className="mt-1 text-sm text-text-secondary">
            {tr("Compare recorded truck speeds with saved corridor advisories.", "ट्रकों की दर्ज गति की तुलना मार्ग के लिए सहेजी गई सलाह से करें।")}
          </p>
        </div>
        {signedIn && <Button type="button" variant="secondary" className="h-11 w-11 shrink-0 p-0" aria-label={refreshLabel} title={refreshLabel}
          onClick={() => setRevision((value) => value + 1)}><RefreshCw size={16} aria-hidden /></Button>}
      </div>
      {retry && <p role="alert" className="mt-3 text-sm text-danger-light">
        {failed ? tr("Could not refresh speed advisories.", "गति संबंधी सलाह रीफ़्रेश नहीं हो सकी।")
          : tr("Some truck advisories could not be loaded.", "कुछ ट्रकों की गति संबंधी सलाह लोड नहीं हो सकी।")}
      </p>}
      <div className="mt-4 grid gap-3 lg:grid-cols-3" aria-busy={signedIn && !result && !failed}>
        {cards.map((card) => <SpeedCard key={card.id} card={card} now={now} empty={empty} />)}
      </div>
    </Card>
  );
}

function SpeedCard({ card, now, empty }: { card: CorridorAdvisories; now: number; empty: string }) {
  const { tr, language } = useWorkspace();
  const speed = new Intl.NumberFormat(language === "hi" ? "hi-IN" : "en-IN", { maximumFractionDigits: 1 });
  const unit = (value: number) => speed.format(value) + " km/h";
  const current = card.entries.filter(({ record }) => Date.parse(record.valid_until) > now);
  const displayed = current.length ? current : card.entries;
  const average = displayed.reduce((total, { record }) => total + record.current_speed_kph, 0) / displayed.length;
  const recommendations = displayed.map(({ record }) => record.recommended_speed_kph);
  const min = Math.min(...recommendations);
  const max = Math.max(...recommendations);
  const exceeding = current.filter(({ record }) => record.current_speed_kph > record.recommended_speed_kph);
  const simulated = displayed.some(({ record }) => record.source === "simulated");

  return (
    <article className="min-w-0 rounded-xl border border-border p-4">
      {card.code && <p className="text-sm text-text-secondary">{card.code}</p>}
      <h3 className="break-words text-base font-semibold">{card.name || tr("Unknown corridor", "अज्ञात मार्ग")}</h3>
      <p className="mt-2 text-sm">{tr("Average speed", "औसत गति")}: <strong>{displayed.length ? unit(average) : "—"}</strong></p>
      <p className="mb-3 text-sm text-text-secondary">
        {displayed.length && !current.length ? tr("Last recommended speed", "अंतिम अनुशंसित गति") : tr("Recommended speed", "अनुशंसित गति")}: {displayed.length ? min === max ? unit(min) : speed.format(min) + "–" + unit(max) : "—"}
      </p>
      <div className="flex flex-wrap gap-2">
        {current.length > 0 ? (
          <Badge className={exceeding.length ? "notice-warning border-transparent" : "notice-good border-transparent"}>
            {exceeding.length ? speed.format(exceeding.length) + " " + tr("above advisory", "सलाह से ऊपर")
              : tr("No recorded exceedances", "दर्ज गति सलाह से ऊपर नहीं है")}
          </Badge>
        ) : (
          <Badge variant="neutral">{displayed.length ? tr("Saved advisories expired", "सहेजी गई सलाह की अवधि समाप्त") : empty}</Badge>
        )}
        {simulated && <Badge variant="info">{tr("Includes simulation", "सिमुलेशन शामिल है")}</Badge>}
      </div>
      {exceeding.length > 0 && <ul className="mt-2 space-y-1">
        {exceeding.map(({ id, registration, record }) => {
          const point = savedMapPoint(record.location);
          const text = registration + " · " + unit(record.current_speed_kph);
          return <li key={id} className="break-words text-sm">
            {point ? (
              <Link href={advisoryMapLink(point)} className="text-primary-light underline decoration-primary/40 underline-offset-4"
                title={tr("View advisory location", "सलाह का स्थान देखें")}>{text}</Link>
            ) : text}
          </li>;
        })}
      </ul>}
    </article>
  );
}
