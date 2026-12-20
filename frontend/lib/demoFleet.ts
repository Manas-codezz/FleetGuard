import { corridors, type RegistryTruck, type TruckStatus } from "@/lib/fleetRegistry";

type DemoTruck = RegistryTruck & { depot: string; driverEmail: string; permit: string; nextService: string };

const fixtures: readonly [string, string, number, number, TruckStatus, string][] = [
  ["Tata Prima 5530.S", "Aarav Joshi", 28, 0, "on_route", "Indore"],
  ["Ashok Leyland 3520", "Diya Mehta", 21, 1, "on_route", "Dewas"],
  ["BharatBenz 3523R", "Kabir Sethi", 24, 2, "on_route", "Bhopal"],
  ["Eicher Pro 6028", "Mira Rao", 17, 0, "at_depot", "Indore"],
  ["Tata Signa 4825.T", "Neel Kapoor", 29, 1, "on_route", "Sehore"],
  ["Mahindra Blazo X 35", "Isha Desai", 22, 2, "maintenance", "Obedullaganj"],
  ["Ashok Leyland 2820", "Rohan Malik", 18, 1, "on_route", "Dewas"],
  ["BharatBenz 2823R", "Anaya Sen", 19, 2, "at_depot", "Bhopal"],
];

export const demoTrucks: readonly DemoTruck[] = fixtures.map(([model, driver, capacity, corridor, status, depot], index) => {
  const number = String(index + 1).padStart(3, "0");
  return {
    id: "demo-truck-" + number, registration: "DEMO-" + number, model, driver, capacity,
    corridor: corridors[corridor], status, depot,
    driverEmail: driver.toLowerCase().replaceAll(" ", ".") + "@example.com",
    permit: "DEMO-PERMIT-" + number,
    nextService: [2, 5, 8, 12, 16, 1, 23, 28][index] + " days",
  };
});

export const DEMO_STEP_MS = 5_000;
export const DEMO_TOTAL_STEPS = 18;

export const demoRoads = [
  { id: "nh52", group: "NH 52", name: "Indore–Dewas", lines: [[
    { lat: 22.72, lng: 75.88 }, { lat: 22.83, lng: 75.96 }, { lat: 22.97, lng: 76.06 },
  ]] },
  { id: "sh18", group: "SH 18", name: "Dewas–Sehore–Bhopal", lines: [[
    { lat: 22.97, lng: 76.06 }, { lat: 23.02, lng: 76.73 }, { lat: 23.20, lng: 77.09 }, { lat: 23.26, lng: 77.41 },
  ]] },
  { id: "nh46", group: "NH 46", name: "Bhopal–Obedullaganj", lines: [[
    { lat: 23.26, lng: 77.41 }, { lat: 23.07, lng: 77.51 }, { lat: 22.99, lng: 77.59 },
  ]] },
];

const scenarios = [
  { title: "Stopped vehicle", group: "NH 52", severity: "High", source: 0, recipient: 3, offset: 0 },
  { title: "Debris in lane", group: "SH 18", severity: "Medium", source: 1, recipient: 4, offset: 4 },
  { title: "Pedestrian near shoulder", group: "NH 46", severity: "High", source: 2, recipient: 5, offset: 9 },
] as const;

const hazardLifetimeSteps = 7;
export const demoCheckpoints = [
  { step: scenarios[0].offset, label: ["Start", "शुरुआत"] },
  { step: scenarios[1].offset, label: ["Debris", "मलबा"] },
  { step: scenarios[2].offset, label: ["Pedestrian", "पैदल यात्री"] },
  { step: scenarios[2].offset + hazardLifetimeSteps, label: ["All clear", "सभी खतरे हटे"] },
] as const;

const routeMeters: Record<string, number> = { "NH 52": 35_000, "SH 18": 148_000, "NH 46": 39_000 };

function demoPoint(group: string, progress: number) {
  const road = demoRoads.find((item) => item.group === group) ?? demoRoads[0];
  const points = road.lines[0];
  const leg = progress * (points.length - 1);
  const index = Math.min(Math.floor(leg), points.length - 2);
  const fraction = leg - index;
  const start = points[index];
  const end = points[index + 1];
  return { lat: start.lat + (end.lat - start.lat) * fraction, lng: start.lng + (end.lng - start.lng) * fraction };
}

function movingPoint(index: number, tick: number) {
  const truck = demoTrucks[index];
  const group = truck.corridor?.code ?? "NH 52";
  const fraction = (tick * 80 / routeMeters[group] + index * 0.13) % 2;
  return demoPoint(group, truck.status === "on_route" ? 1 - Math.abs(fraction - 1) : index % 2);
}

export function demoSnapshot(tick: number, origin: number) {
  const hazards = scenarios.flatMap((scenario, index) => {
    if (tick < scenario.offset) return [];
    return [{
      ...scenario, id: `DEMO-H${index + 1}-1`, detectedAt: origin + scenario.offset * DEMO_STEP_MS,
      point: movingPoint(scenario.source, scenario.offset),
      active: tick - scenario.offset < hazardLifetimeSteps,
      sender: demoTrucks[scenario.source].registration, receiver: demoTrucks[scenario.recipient].registration,
    }];
  }).sort((a, b) => b.detectedAt - a.detectedAt || a.id.localeCompare(b.id));
  const readings = demoTrucks.map((truck, index) => {
    const moving = truck.status === "on_route";
    const activeHazard = hazards.find((hazard) => hazard.active && hazard.group === truck.corridor?.code);
    const speed = moving ? 55 + Math.round(11 * Math.sin((tick + index * 2) / 3)) + index : 0;
    const advisory = activeHazard ? 45 : 65;
    const excess = Math.max(0, speed - advisory);
    const hazardRisk = moving && activeHazard ? (activeHazard.severity === "High" ? 35 : 22) : 0;
    return { truck, speed, advisory, excess, hazardRisk, risk: Math.min(100, excess * 2 + hazardRisk), point: movingPoint(index, tick) };
  });
  return { tick, timestamp: origin + tick * DEMO_STEP_MS, hazards, readings };
}

export type DemoSnapshot = ReturnType<typeof demoSnapshot>;

export function demoDashboard(days: number[], snapshot: DemoSnapshot) {
  const { tick, readings, hazards } = snapshot;
  const activeTrucks = readings.filter(({ truck }) => truck.status === "on_route");
  const speed = Math.round(activeTrucks.reduce((sum, reading) => sum + reading.speed, 0) / activeTrucks.length);
  const corridorRisk = corridors.map(({ code, name }) => ({
    id: code, name, score: Math.max(0, ...readings.filter(({ truck }) => truck.corridor?.code === code).map(({ risk }) => risk)),
  }));
  const risk = Math.round(readings.reduce((sum, row) => sum + row.risk, 0) / readings.length);
  const trend = (latest: number, amplitude: number) => days.map((day, index) => ({
    day,
    value: index === days.length - 1 ? latest : latest + Math.round(amplitude * Math.sin(index * 1.8 + tick / 4)),
  }));
  const messageCount = hazards.length;
  const messages = days.map((day) => ({
    day, value: hazards.filter(({ detectedAt }) => detectedAt >= day && detectedAt < day + 86_400_000).length,
  }));
  return {
    speed, risk, corridorRisk, hazards: hazards.filter(({ active }) => active).length,
    speedTrend: trend(speed, 7),
    riskTrend: trend(risk, 12).map(({ day, value }) => ({ day, value: Math.max(0, Math.min(100, value)) })),
    messages,
    messageCount,
  };
}
