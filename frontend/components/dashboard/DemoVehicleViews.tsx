"use client";

import { Gauge, ShieldAlert, TriangleAlert } from "lucide-react";
import { DemoPage, DemoTable, DemoTruckPicker } from "@/components/dashboard/DemoPage";
import { useDemoWorkspace } from "@/components/dashboard/DemoWorkspace";
import { WorkspaceStat } from "@/components/dashboard/WorkspaceStat";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { Badge } from "@/components/ui/Badge";
import { Card } from "@/components/ui/Card";
import { DEMO_STEP_MS, demoSnapshot } from "@/lib/demoFleet";

function useDemoReading() {
  const { snapshot, selectedTruck } = useDemoWorkspace();
  return { snapshot, reading: snapshot.readings.find(({ truck }) => truck.id === selectedTruck) ?? snapshot.readings[0] };
}

export function DemoSpeed() {
  const { snapshot, reading } = useDemoReading();
  const { tr } = useWorkspace();
  const history = Array.from({ length: Math.min(snapshot.tick + 1, 8) }, (_, index) => {
    const past = demoSnapshot(snapshot.tick - index, snapshot.timestamp - snapshot.tick * DEMO_STEP_MS);
    const row = past.readings.find(({ truck }) => truck.id === reading.truck.id)!;
    return { id: String(past.tick), cells: [past.tick + 1, row.speed + " km/h", row.advisory + " km/h", row.excess ? "+" + row.excess + " km/h" : "—"] };
  });
  return (
    <DemoPage title={["Speed Intelligence", "गति विश्लेषण"]} description={["Compare simulated telemetry with the advisory for the same truck and corridor.", "उसी ट्रक और मार्ग की सिमुलेटेड गति और सलाह देखें।"]}>
      <DemoTruckPicker />
      <div className="grid gap-3 sm:grid-cols-3">
        <WorkspaceStat title={tr("Current speed", "वर्तमान गति")} value={reading.speed + " km/h"} note={reading.truck.registration} icon={Gauge} />
        <WorkspaceStat title={tr("Advisory", "गति सलाह")} value={reading.advisory + " km/h"} note={reading.truck.corridor?.code ?? "—"} icon={ShieldAlert} />
        <WorkspaceStat title={tr("Above advisory", "सलाह से ऊपर")} value={reading.excess + " km/h"} note={reading.excess ? tr("Speed warning", "गति चेतावनी") : tr("Within advisory", "सलाह के भीतर")} icon={TriangleAlert} />
      </div>
      <DemoTable heading={tr("Recent demo speed readings", "हाल की डेमो गति रीडिंग")} columns={[tr("Step", "चरण"), tr("Speed", "गति"), tr("Advisory", "सलाह"), tr("Excess", "अधिक गति")]} rows={history} empty={tr("No recent readings.", "हाल की रीडिंग उपलब्ध नहीं हैं।")} />
    </DemoPage>
  );
}

export function DemoRisk() {
  const { snapshot, reading } = useDemoReading();
  const { tr } = useWorkspace();
  const relevant = snapshot.hazards.filter((hazard) => hazard.active && hazard.group === reading.truck.corridor?.code);
  return (
    <DemoPage title={["Risk Assessment", "जोखिम आकलन"]} description={["See how the selected truck’s speed and open corridor hazards contribute to demo risk.", "चुने ट्रक की गति और सक्रिय खतरों का डेमो जोखिम पर प्रभाव देखें।"]}>
      <DemoTruckPicker />
      <Card padding="sm">
        <h2 className="text-lg font-semibold">{reading.truck.registration} · {tr("Demo risk score", "डेमो जोखिम स्कोर")}</h2>
        <p className="my-2 text-3xl font-semibold tabular-nums">{reading.risk} / 100</p>
        <progress className="w-full accent-violet-600" value={reading.risk} max={100} aria-label={tr("Demo risk score", "डेमो जोखिम स्कोर")} />
        <p className="mt-2 text-sm text-text-secondary">{tr("Speed contribution", "गति का योगदान")} {reading.excess * 2} · {tr("Hazard contribution", "खतरे का योगदान")} {reading.hazardRisk}</p>
      </Card>
      <DemoTable heading={tr("Open corridor hazards", "मार्ग के सक्रिय खतरे")} columns={[tr("Event", "घटना"), tr("Severity", "गंभीरता"), tr("Camera truck", "कैमरा ट्रक")]}
        rows={relevant.map((hazard) => ({ id: hazard.id, cells: [hazard.id + " · " + hazard.title, hazard.severity, hazard.sender] }))}
        empty={tr("No open hazards on this truck’s corridor.", "इस ट्रक के मार्ग पर कोई सक्रिय खतरा नहीं है।")} />
    </DemoPage>
  );
}

export function DemoMessages() {
  const { snapshot } = useDemoWorkspace();
  const { tr } = useWorkspace();
  return (
    <DemoPage title={["Driver Messages", "चालक संदेश"]} description={["See simulated hazard deliveries between the same trucks shown on the map.", "मानचित्र पर दिख रहे उन्हीं ट्रकों के बीच सिमुलेटेड खतरा संदेश देखें।"]}>
      <DemoTable heading={tr("V2V delivery history", "V2V डिलीवरी इतिहास")} columns={[tr("Warning", "चेतावनी"), tr("From", "से"), tr("To", "को"), tr("Status", "स्थिति")]}
        rows={snapshot.hazards.map((hazard) => ({
          id: hazard.id, cells: [hazard.id + " · " + hazard.title, hazard.sender, hazard.receiver,
            <Badge key="status" variant={hazard.active ? "warning" : "neutral"}>{hazard.active ? tr("Delivered", "पहुंचा") : tr("Cleared", "हटा दिया गया")}</Badge>],
        }))}
        empty={tr("No demo messages yet.", "अभी कोई डेमो संदेश नहीं है।")} />
    </DemoPage>
  );
}
