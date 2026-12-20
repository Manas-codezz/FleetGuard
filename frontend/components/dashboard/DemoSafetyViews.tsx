"use client";

import { useState } from "react";
import { WorkspaceLink } from "@/components/dashboard/WorkspaceLink";
import Image from "next/image";
import { CorridorMap } from "@/components/dashboard/CorridorMap";
import { DemoPage, DemoTable, DemoTruckPicker } from "@/components/dashboard/DemoPage";
import { useDemoWorkspace } from "@/components/dashboard/DemoWorkspace";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { demoRoads } from "@/lib/demoFleet";
import type { MapPinData } from "@/lib/liveMapData";

function RoadEvents({ feed = false }: { feed?: boolean }) {
  const { snapshot } = useDemoWorkspace();
  const { tr } = useWorkspace();
  return <DemoTable
    heading={feed ? tr("Detection history", "डिटेक्शन इतिहास") : tr("Hazard and alert history", "खतरे और अलर्ट का इतिहास")}
    columns={[tr("Event", "घटना"), tr("Corridor", "मार्ग"), tr("Camera truck", "कैमरा ट्रक"), tr("Severity", "गंभीरता"), tr("Status", "स्थिति")]}
    rows={snapshot.hazards.map((hazard) => ({ id: hazard.id, cells: [
      <div key="event"><span className="font-medium">{hazard.title}</span><span className="block text-xs text-text-secondary">{hazard.id}</span></div>,
      hazard.group, hazard.sender, hazard.severity,
      <Badge key="status" variant={hazard.active ? "warning" : "neutral"}>{hazard.active ? tr("Open", "खुला") : tr("Cleared", "हटा दिया गया")}</Badge>,
    ] }))}
    empty={tr("No demo events yet.", "अभी कोई डेमो घटना नहीं है।")}
  />;
}

export function DemoLiveMap() {
  const { snapshot, selectedTruck, selectTruck } = useDemoWorkspace();
  const { tr } = useWorkspace();
  const [zoom, setZoom] = useState(1);
  const [selectedHazard, setSelectedHazard] = useState<string>();
  const pins: MapPinData[] = [
    ...snapshot.readings.map(({ truck, point, speed }): MapPinData => ({
      id: truck.id, kind: "truck", label: truck.registration, point, speed,
      group: truck.corridor?.code, detail: truck.driver, simulated: true,
    })),
    ...snapshot.hazards.filter(({ active }) => active).map((hazard): MapPinData => ({
      id: hazard.id, kind: "hazard", label: hazard.title, point: hazard.point, group: hazard.group,
      detail: hazard.id + " · " + hazard.severity, simulated: true,
    })),
  ];
  const selection = pins.find((pin) => pin.id === selectedHazard) ?? pins.find((pin) => pin.id === selectedTruck);
  return (
    <DemoPage title={["Live Map", "लाइव मानचित्र"]} description={["Watch the eight demo trucks and their active corridor hazards.", "आठ डेमो ट्रक और उनके मार्गों के सक्रिय खतरे देखें।"]}>
      <Card padding="none" className="overflow-hidden">
        <div className="flex flex-wrap items-center justify-between gap-3 p-4">
          <DemoTruckPicker onSelect={() => setSelectedHazard(undefined)} />
          {selection && <p className="text-sm text-text-secondary">
            {selection.label} · {selection.point.lat.toFixed(4)}, {selection.point.lng.toFixed(4)}
            {selection.speed !== undefined && <> · {selection.speed} km/h</>}
          </p>}
        </div>
        <CorridorMap roads={demoRoads} pins={pins} selection={selection} zoom={zoom} onZoom={setZoom}
          onSelect={(id) => {
            const pin = pins.find((candidate) => candidate.id === id);
            if (pin?.kind === "truck") { setSelectedHazard(undefined); selectTruck(id); }
            else setSelectedHazard(id);
          }} />
        {selectedHazard && <button type="button" className="m-4 text-sm text-primary-light underline" onClick={() => setSelectedHazard(undefined)}>
          {tr("Follow selected truck", "चुने हुए ट्रक का अनुसरण करें")}
        </button>}
      </Card>
      <RoadEvents />
    </DemoPage>
  );
}

export function DemoLiveFeed() {
  const { snapshot } = useDemoWorkspace();
  const { tr } = useWorkspace();
  const event = snapshot.hazards[0];
  return (
    <DemoPage title={["Live Feed", "लाइव फ़ीड"]} description={["Review the simulated camera events shared with the map and notifications.", "मानचित्र और सूचनाओं के साथ साझा सिमुलेटेड कैमरा घटनाएँ देखें।"]}>
      <Card padding="sm" className="grid gap-4 lg:grid-cols-2 lg:items-center">
        <Image src="/live-feed-sample.svg" alt={tr("Illustration of a demo road camera, separate from the detection records", "डेमो सड़क कैमरे का चित्र")} width={800} height={450} className="h-auto w-full rounded-xl" />
        <div>
          <Badge variant="neutral">{tr("Sample image", "नमूना चित्र")}</Badge>
          <h2 className="mt-2 text-xl font-semibold">{event?.title ?? tr("Waiting for the next event", "अगली घटना की प्रतीक्षा")}</h2>
          {event && <p className="mt-2 text-sm text-text-secondary">{event.id} · {event.sender} · {event.group}</p>}
          <WorkspaceLink className="mt-3 inline-block text-sm text-primary-light underline" href="/dashboard/map">{tr("Open Live Map", "लाइव मानचित्र खोलें")}</WorkspaceLink>
        </div>
      </Card>
      <RoadEvents feed />
    </DemoPage>
  );
}

export function DemoNotifications() {
  const { snapshot } = useDemoWorkspace();
  const { tr } = useWorkspace();
  return (
    <DemoPage title={["Notifications", "सूचनाएँ"]} description={["Follow the same camera events as they open and clear.", "कैमरा घटनाओं के खुलने और हटने को देखें।"]}>
      <RoadEvents />
      <DemoTable heading={tr("Current speed warnings", "वर्तमान गति चेतावनियाँ")} columns={[tr("Truck", "ट्रक"), tr("Speed", "गति"), tr("Advisory", "सलाह")]}
        rows={snapshot.readings.filter(({ excess }) => excess > 0).map(({ truck, speed, advisory }) => ({
          id: truck.id, cells: [truck.registration, speed + " km/h", advisory + " km/h"],
        }))} empty={tr("All demo trucks are within their advisories.", "सभी डेमो ट्रक सलाह के भीतर हैं।")} />
    </DemoPage>
  );
}
