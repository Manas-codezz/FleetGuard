"use client";

import { Gauge, TriangleAlert, Truck } from "lucide-react";
import { DemoPage, DemoTable } from "@/components/dashboard/DemoPage";
import { useDemoWorkspace } from "@/components/dashboard/DemoWorkspace";
import { WorkspaceStat } from "@/components/dashboard/WorkspaceStat";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import { Badge } from "@/components/ui/Badge";
import { corridors } from "@/lib/fleetRegistry";

const pageCopy = {
  analytics: { title: ["Analytics", "विश्लेषण"], description: ["Compare current demo activity across the three fleet corridors.", "तीन बेड़ा मार्गों की वर्तमान डेमो गतिविधि की तुलना करें।"] },
  hotspots: { title: ["Risk Hotspots", "जोखिम स्थल"], description: ["Review corridors with repeated events in the current demo timeline.", "वर्तमान डेमो समयरेखा में बार-बार घटनाओं वाले मार्ग देखें।"] },
  authority: { title: ["Authority Dashboard", "प्राधिकरण डैशबोर्ड"], description: ["Review simulated incident records for the three corridors.", "तीन मार्गों के सिमुलेटेड घटना रिकॉर्ड देखें।"] },
  infrastructure: { title: ["Infrastructure Reports", "बुनियादी ढाँचा रिपोर्ट"], description: ["Follow sample inspection records associated with the demo’s road events.", "डेमो की सड़क घटनाओं से जुड़े नमूना निरीक्षण रिकॉर्ड देखें।"] },
} as const;

export function DemoOperations({ view }: { view: keyof typeof pageCopy }) {
  const { snapshot } = useDemoWorkspace();
  const { tr } = useWorkspace();
  const open = snapshot.hazards.filter(({ active }) => active);
  const moving = snapshot.readings.filter(({ truck }) => truck.status === "on_route");
  const warnings = snapshot.readings.filter(({ excess }) => excess > 0);
  const byCorridor = view === "analytics" || view === "hotspots";
  return (
    <DemoPage {...pageCopy[view]}>
      <div className="grid gap-3 sm:grid-cols-3">
        <WorkspaceStat title={tr("Trucks on route", "मार्ग पर ट्रक")} value={moving.length} note={tr("Demo fleet", "डेमो बेड़ा")} icon={Truck} />
        <WorkspaceStat title={tr("Open hazards", "सक्रिय खतरे")} value={open.length} note={tr("Current scenario", "वर्तमान परिदृश्य")} icon={TriangleAlert} />
        <WorkspaceStat title={tr("Speed warnings", "गति चेतावनियाँ")} value={warnings.length} note={tr("Above advisory", "सलाह से ऊपर")} icon={Gauge} />
      </div>
      {byCorridor ? (
        <DemoTable heading={tr("Corridor activity", "मार्ग की गतिविधि")}
          columns={[tr("Corridor", "मार्ग"), tr("On route", "मार्ग पर"), tr("Open hazards", "सक्रिय खतरे"), tr("Recent events", "हाल की घटनाएँ"), tr("Highest truck risk", "अधिकतम ट्रक जोखिम")]}
          rows={corridors.map((corridor) => ({ id: corridor.code, cells: [
            corridor.code + " · " + corridor.name,
            moving.filter(({ truck }) => truck.corridor?.code === corridor.code).length,
            open.filter(({ group }) => group === corridor.code).length,
            snapshot.hazards.filter(({ group }) => group === corridor.code).length,
            Math.max(0, ...snapshot.readings.filter(({ truck }) => truck.corridor?.code === corridor.code).map(({ risk }) => risk)),
          ] }))}
          empty={tr("No corridor activity.", "मार्ग की गतिविधि नहीं है।")} />
      ) : (
        <DemoTable heading={view === "authority" ? tr("Incident log", "घटना लॉग") : tr("Sample inspection queue", "नमूना निरीक्षण सूची")}
          columns={[tr("Event", "घटना"), tr("Corridor", "मार्ग"), tr("Reported by", "रिपोर्टकर्ता"), tr("Status", "स्थिति")]}
          rows={snapshot.hazards.map((hazard) => ({ id: hazard.id, cells: [
            hazard.id + " · " + hazard.title, hazard.group, hazard.sender,
            <Badge key="status" variant={hazard.active ? "warning" : "neutral"}>{hazard.active ? tr("Open", "खुला") : tr("Cleared", "हटा दिया गया")}</Badge>,
          ] }))}
          empty={tr("No demo events yet.", "अभी कोई डेमो घटना नहीं है।")} />
      )}
    </DemoPage>
  );
}
