"use client";

import { DemoBoundary } from "@/components/dashboard/DemoWorkspace";
import { DemoLiveMap } from "@/components/dashboard/DemoSafetyViews";

import { Suspense, useEffect, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import { ExternalLink, MapPin, RefreshCw, TriangleAlert, Truck } from "lucide-react";
import { CorridorMap } from "@/components/dashboard/CorridorMap";
import { HazardActions } from "@/components/dashboard/HazardActions";
import { WorkspaceAccount, useWorkspaceToken } from "@/components/dashboard/WorkspaceAccount";
import { WorkspaceDialog } from "@/components/dashboard/WorkspaceDialog";
import { WorkspaceHeader } from "@/components/dashboard/WorkspaceHeader";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { Badge } from "@/components/ui/Badge";
import { Button } from "@/components/ui/Button";
import { Card } from "@/components/ui/Card";
import { corridorDirections, corridors } from "@/lib/fleetRegistry";
import { hazardMapPin, readMapHazards, readMapRoads, readMapTrucks, type MapPinData } from "@/lib/liveMapData";
import { validMapPoint } from "@/lib/mapLinks";
import { apiClient } from "@/services/api";

function useMapData<T>(load: (signal: AbortSignal) => Promise<T>, enabled: boolean, delay: number, revision: number) {
  const [data, setData] = useState<T>();
  const [failed, setFailed] = useState(false);
  useEffect(() => {
    if (!enabled) return;
    const controller = new AbortController();
    let next: ReturnType<typeof setTimeout>;
    async function refresh() {
      try {
        const result = await load(controller.signal);
        if (controller.signal.aborted) return;
        setData(result);
        setFailed(false);
      } catch {
        if (!controller.signal.aborted) setFailed(true);
      }
      if (!controller.signal.aborted) next = setTimeout(refresh, delay);
    }
    void refresh();
    return () => { controller.abort(); clearTimeout(next); };
  }, [load, enabled, delay, revision]);
  return { data, failed, loading: enabled && !data && !failed };
}

export default function LiveMapPage() {
  return <DemoBoundary demo={<DemoLiveMap />}><LiveMapPageContent /></DemoBoundary>;
}

function LiveMapPageContent() {
  const token = useWorkspaceToken();
  return <Suspense><LiveMap key={token || "signed-out"} signedIn={Boolean(token)} /></Suspense>;
}

function LiveMap({ signedIn }: { signedIn: boolean }) {
  const { tr, language } = useWorkspace();
  const params = useSearchParams();
  const router = useRouter();
  const hazardId = params.get("hazard");
  const truckId = params.get("truck");
  const corridorCode = params.get("corridor");
  const lat = params.get("lat");
  const lng = params.get("lng");
  const advisory = !hazardId && lat?.trim() && lng?.trim() ? validMapPoint(Number(lat), Number(lng)) : null;
  const [linked, setLinked] = useState<{ id: string; pin: MapPinData | null }>();
  const [route, setRoute] = useState<string | null>(null);
  const [selection, setSelection] = useState("");
  const [zoom, setZoom] = useState(1);
  const [revision, setRevision] = useState(0);
  const [signIn, setSignIn] = useState(false);
  const roads = useMapData(readMapRoads, true, 60_000, revision);
  const trucks = useMapData(readMapTrucks, signedIn, 15_000, revision);
  const hazards = useMapData(readMapHazards, signedIn, 10_000, revision);
  const refresh = () => setRevision((value) => value + 1);

  useEffect(() => {
    if (!hazardId || !signedIn) return;
    const controller = new AbortController();
    void apiClient.getHazard(hazardId, controller.signal).then(
      (hazard) => { if (!controller.signal.aborted) setLinked({ id: hazardId, pin: hazardMapPin(hazard) }); },
      () => { if (!controller.signal.aborted) setLinked({ id: hazardId, pin: null }); },
    );
    return () => controller.abort();
  }, [hazardId, signedIn, revision]);

  const roadGroups = new Map(roads.data?.map(({ id, group }) => [id, group]));
  const withGroup = (pin: MapPinData) => ({ ...pin, group: pin.group ?? (pin.segmentId ? roadGroups.get(pin.segmentId) : undefined) });
  const linkedPin = hazardId && linked?.id === hazardId && linked.pin ? withGroup(linked.pin) : undefined;
  const advisoryPin: MapPinData | undefined = advisory ? {
    id: "advisory", kind: "advisory", point: advisory,
    label: tr("Saved speed advisory location", "सहेजी गई गति सलाह का स्थान"), detail: "",
  } : undefined;
  const pins = [
    ...(trucks.data?.pins ?? []),
    ...(hazards.data ?? []).filter(({ id }) => id !== linkedPin?.id).map(withGroup),
    ...(linkedPin ? [linkedPin] : []), ...(advisoryPin ? [advisoryPin] : []),
  ];
  const groups = new Map<string, string>(corridors.map(({ code, name }) => [code, code + " · " + name]));
  for (const road of roads.data ?? []) if (!groups.has(road.group)) groups.set(road.group, road.name);
  const selectedRoute = route ?? linkedPin?.group ?? (corridors.some(({ code }) => code === corridorCode) ? corridorCode! : "");
  const shown = pins.filter((pin) => !selectedRoute || pin.group === selectedRoute);
  const selected = shown.find(({ id }) => id === (selection || linkedPin?.id || advisoryPin?.id || (truckId ? "truck:" + truckId : "")));
  const geometry = (roads.data ?? []).filter(({ group }) => !selectedRoute || group === selectedRoute);
  const knownRoute = corridors.find(({ code }) => code === selectedRoute) ?? (!selectedRoute ? corridors[1] : undefined);
  const points = geometry.flatMap(({ lines }) => lines.flat());
  const pointText = (point: { lat: number; lng: number }) => point.lat + "," + point.lng;
  const mapLocation = selected && selected.kind !== "truck" ? selected.point : undefined;
  const directions = mapLocation
    ? "https://www.google.com/maps/search/?" + new URLSearchParams({ api: "1", query: pointText(mapLocation) })
    : knownRoute ? corridorDirections(knownRoute) : points.length > 1
    ? "https://www.google.com/maps/dir/?" + new URLSearchParams({ api: "1", origin: pointText(points[0]), destination: pointText(points[points.length - 1]), travelmode: "driving" })
    : null;
  const number = new Intl.NumberFormat(language === "hi" ? "hi-IN" : "en-IN", { maximumFractionDigits: 1 });
  const date = new Intl.DateTimeFormat(language === "hi" ? "hi-IN" : "en-IN", { dateStyle: "medium", timeStyle: "short", timeZone: "Asia/Kolkata" });
  const updateQuery = () => {
    if (!hazardId && !lat && !lng && !truckId && !corridorCode) return;
    const next = new URLSearchParams(params.toString());
    for (const key of ["hazard", "lat", "lng", "truck", "corridor"]) next.delete(key);
    router.replace("/dashboard/map" + (next.size ? "?" + next.toString() : ""), { scroll: false });
  };
  const failed = roads.failed || trucks.failed || hazards.failed || Boolean(trucks.data?.unavailable);
  const loading = roads.loading || trucks.loading || hazards.loading;

  return (
    <div className="space-y-5">
      <WorkspaceHeader title={["Live Map", "लाइव मानचित्र"]} description={[
        "Explore truck positions and hazards along your operating corridors.",
        "अपने संचालन मार्गों पर ट्रकों और खतरों के स्थान देखें।",
      ]} />
      <Card padding="none">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4 sm:p-5">
          <div>
            <h2 className="text-lg font-semibold">{tr("Madhya Pradesh route monitor", "मध्य प्रदेश मार्ग मॉनिटर")}</h2>
            <p className="text-sm text-text-secondary">{tr("Schematic map · saved locations and road geometry", "सांकेतिक मानचित्र · सहेजे गए स्थान और मार्ग")}</p>
          </div>
          <div className="flex max-w-full items-center gap-2">
            <select aria-label={tr("Route filter", "मार्ग फ़िल्टर")} value={selectedRoute}
              className="min-h-11 min-w-0 max-w-full rounded-xl border border-border bg-background px-3 text-sm"
              onChange={(event) => { setRoute(event.target.value); setSelection(""); setZoom(1); updateQuery(); }}>
              <option value="">{tr("All corridors", "सभी मार्ग")}</option>
              {[...groups].map(([id, name]) => <option key={id} value={id}>{name}</option>)}
            </select>
            <Button type="button" variant="secondary" className="h-11 w-11 shrink-0 p-0"
              aria-label={tr("Refresh map", "मानचित्र रीफ़्रेश करें")} onClick={refresh}><RefreshCw size={16} aria-hidden /></Button>
          </div>
        </div>
        <CorridorMap roads={geometry} pins={shown} selection={selected} zoom={zoom} onZoom={setZoom} onSelect={setSelection} />
        <div className="space-y-3 p-4 sm:p-5">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div className="flex flex-wrap gap-2">
              <Badge><Truck size={14} aria-hidden />{tr("Trucks", "ट्रक")} · {number.format(shown.filter(({ kind }) => kind === "truck").length)}</Badge>
              <Badge variant="danger"><TriangleAlert size={14} aria-hidden />{tr("Hazards", "खतरे")} · {number.format(shown.filter(({ kind }) => kind === "hazard").length)}</Badge>
            </div>
            {directions && <Button asChild variant="secondary" className="min-h-11">
              <a href={directions} target="_blank" rel="noreferrer">
                {mapLocation ? tr("Open location in Google Maps", "Google Maps में स्थान खोलें") : tr("Open route in Google Maps", "Google Maps में मार्ग खोलें")}
                <ExternalLink size={16} aria-hidden />
              </a>
            </Button>}
          </div>
          {!signedIn && <div className="flex flex-wrap items-center gap-2">
            <p className="text-sm text-text-secondary">{tr("Sign in to load trucks and hazard reports.", "ट्रक और खतरे की रिपोर्ट देखने के लिए साइन इन करें।")}</p>
            <Button variant="secondary" size="sm" onClick={() => setSignIn(true)}>{tr("Sign in", "साइन इन करें")}</Button>
          </div>}
          {failed && <p role="alert" className="text-sm text-danger-light">{tr("Some map data could not be loaded. Refresh to retry.", "कुछ मानचित्र डेटा लोड नहीं हुआ। फिर कोशिश करने के लिए रीफ़्रेश करें।")}</p>}
          {loading && <p role="status" className="text-sm text-text-secondary">{tr("Loading map data…", "मानचित्र डेटा लोड हो रहा है…")}</p>}
          {hazardId && signedIn && (linked?.id !== hazardId
            ? <p role="status" className="text-sm text-text-secondary">{tr("Loading linked hazard…", "लिंक किया गया खतरा लोड हो रहा है…")}</p>
            : !linked.pin && <p role="alert" className="text-sm text-danger-light">{tr("The linked hazard location is unavailable.", "लिंक किया गया खतरे का स्थान उपलब्ध नहीं है।")}</p>)}
          {truckId && trucks.data && !pins.some(({ id }) => id === "truck:" + truckId) && (
            <p className="text-sm text-text-secondary">{tr("This truck has no saved map location.", "इस ट्रक का कोई सहेजा गया स्थान नहीं है।")}</p>
          )}
          {!shown.length && !loading && signedIn && !failed && <p className="text-sm text-text-secondary">{tr("No saved locations on this corridor.", "इस मार्ग पर कोई सहेजा गया स्थान नहीं है।")}</p>}
          <div className="flex flex-wrap gap-2">
            {shown.map((pin) => {
              const Icon = pin.kind === "truck" ? Truck : pin.kind === "hazard" ? TriangleAlert : MapPin;
              return <Button key={pin.id} type="button" variant="secondary" aria-pressed={selected?.id === pin.id}
                className={"min-h-11 max-w-full break-words text-left " + (selected?.id === pin.id ? "border-primary bg-primary/10 text-primary-light" : "")}
                onClick={() => setSelection(pin.id)}><Icon size={16} className="shrink-0" aria-hidden /><span className="min-w-0 [overflow-wrap:anywhere]">{pin.label}</span></Button>;
            })}
          </div>
          {selected && (
            <div className="space-y-2 rounded-xl border border-border p-3 text-sm" aria-live="polite">
              <div className="flex flex-wrap items-center gap-2">
                <strong className="min-w-0 [overflow-wrap:anywhere]">{selected.label}</strong>
                {selected.simulated && <Badge variant="info">{tr("Simulated", "सिमुलेटेड")}</Badge>}
                {selected.hazard && <Badge variant="neutral">{selected.hazard.status}</Badge>}
              </div>
              {(selected.group || selected.detail || selected.speed !== undefined) && <p className="break-words text-text-secondary">
                {[selected.group && groups.get(selected.group), selected.detail, selected.speed !== undefined ? number.format(selected.speed) + " km/h" : undefined].filter(Boolean).join(" · ")}
              </p>}
              {selected.recordedAt && Number.isFinite(Date.parse(selected.recordedAt)) && <p className="text-text-secondary">{date.format(new Date(selected.recordedAt))} IST</p>}
              {selected.hazard && <HazardActions key={selected.id} hazard={selected.hazard} layout="inline" onConflict={refresh} onChange={(updated) => {
                if (updated.id === hazardId) setLinked({ id: updated.id, pin: hazardMapPin(updated) });
                refresh();
              }} />}
            </div>
          )}
        </div>
      </Card>
      <Link href="/dashboard/map/operations" className="inline-flex text-sm font-medium text-primary-light underline underline-offset-4">
        {tr("Open map tools and simulation", "मानचित्र उपकरण और सिमुलेशन खोलें")}
      </Link>
      {signIn && <WorkspaceDialog title={tr("Sign in", "साइन इन करें")} closeLabel={tr("Close", "बंद करें")} onClose={() => setSignIn(false)}><WorkspaceAccount /></WorkspaceDialog>}
    </div>
  );
}
