"use client";

import { useId } from "react";
import { Button } from "@/components/ui/Button";
import { useWorkspace } from "@/components/dashboard/workspacePreferences";
import type { MapPinData, MapRoad } from "@/lib/liveMapData";

const colors: Record<string, string> = { "NH 52": "#a78bfa", "SH 18": "#22d3ee", "NH 46": "#a78bfa" };

export function CorridorMap({ roads, pins, selection, zoom, onZoom, onSelect }: {
  roads: MapRoad[];
  pins: MapPinData[];
  selection?: MapPinData;
  zoom: number;
  onZoom: (zoom: number) => void;
  onSelect: (id: string) => void;
}) {
  const { tr } = useWorkspace();
  const grid = useId().replace(/[^a-z0-9]/gi, "");
  const points = [...roads.flatMap(({ lines }) => lines.flat()), ...pins.map(({ point }) => point)];
  let west = Infinity, east = -Infinity, south = Infinity, north = -Infinity;
  for (const { lat, lng } of points) {
    west = Math.min(west, lng);
    east = Math.max(east, lng);
    south = Math.min(south, lat);
    north = Math.max(north, lat);
  }
  const center = points.length ? { lat: (north + south) / 2, lng: (east + west) / 2 } : { lat: 0, lng: 0 };
  const longitudeScale = Math.max(0.01, Math.cos(center.lat * Math.PI / 180));
  const scale = points.length ? Math.min(640 / Math.max(0.04, (east - west) * longitudeScale), 220 / Math.max(0.04, north - south)) : 1;
  const project = (point: { lat: number; lng: number }) => [380 + (point.lng - center.lng) * longitudeScale * scale, 160 - (point.lat - center.lat) * scale] as const;
  const [x, y] = selection ? project(selection.point) : [380, 160];
  const width = 760 / zoom, height = 320 / zoom;
  const viewX = Math.min(Math.max(0, x - width / 2), 760 - width);
  const viewY = Math.min(Math.max(0, y - height / 2), 320 - height);

  return (
    <div className="relative h-[300px] overflow-hidden border-y border-border bg-[#131d29] sm:h-[390px]">
      <svg viewBox={[viewX, viewY, width, height].join(" ")} className="h-full w-full" role="img"
        aria-label={tr("Schematic map of saved road geometry and positions. Select a pin using the controls below.", "सहेजे गए मार्गों और स्थानों का सांकेतिक मानचित्र। नीचे से पिन चुनें।")}>
        <defs><pattern id={grid} width="22" height="22" patternUnits="userSpaceOnUse"><path d="M22 0H0V22" fill="none" stroke="#314355" strokeWidth=".5" /></pattern></defs>
        <path d="M0 0H760V320H0Z" fill={"url(#" + grid + ")"} />
        {roads.flatMap((road) => road.lines.map((line, index) => (
          <polyline key={road.id + ":" + index} points={line.map((point) => project(point).join(",")).join(" ")}
            fill="none" stroke={colors[road.group] || "#a78bfa"} strokeWidth={4} strokeLinecap="round" strokeLinejoin="round">
            <title>{road.name}</title>
          </polyline>
        )))}
        {pins.map((pin) => {
          const [left, top] = project(pin.point);
          const active = selection?.id === pin.id;
          const hazard = pin.kind === "hazard";
          return (
            <g key={pin.id} transform={"translate(" + left + " " + top + ")"} className="cursor-pointer" onClick={() => onSelect(pin.id)}>
              <title>{pin.label}</title>
              <circle r={active ? 13 : 10} fill={hazard ? "#9f1239" : "#6d28d9"} stroke={active ? "#fff" : hazard ? "#fecdd3" : "#c4b5fd"} strokeWidth={2} />
              <text fill="white" textAnchor="middle" y={4} fontSize={12} fontWeight="bold">{hazard ? "!" : pin.kind === "truck" ? "T" : "•"}</text>
            </g>
          );
        })}
      </svg>
      <div className="absolute bottom-3 right-3 flex gap-1 rounded-xl bg-[#111827] p-1">
        <Button type="button" variant="secondary" className="h-11 w-11 border-white/30 bg-[#111827] p-0 text-white hover:bg-slate-700"
          disabled={zoom <= 1} aria-label={tr("Zoom out", "ज़ूम घटाएँ")} onClick={() => onZoom(Math.max(1, zoom - 0.25))}>−</Button>
        <Button type="button" variant="secondary" className="h-11 w-11 border-white/30 bg-[#111827] p-0 text-white hover:bg-slate-700"
          disabled={zoom >= 2} aria-label={tr("Zoom in", "ज़ूम बढ़ाएँ")} onClick={() => onZoom(Math.min(2, zoom + 0.25))}>+</Button>
      </div>
    </div>
  );
}
