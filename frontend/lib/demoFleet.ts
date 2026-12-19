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

export function demoDashboard(days: number[], tick: number) {
  const speed = 58 + Math.round(5 * Math.sin(tick / 2));
  const corridorRisk = corridors.map(({ code, name }, index) => ({
    id: code, name, score: 32 + 9 * index + Math.round(6 * Math.sin((tick + index * 2) / 3)),
  }));
  const risk = Math.round(corridorRisk.reduce((sum, row) => sum + row.score, 0) / corridorRisk.length);
  const trend = (latest: number, amplitude: number) => days.map((day, index) => ({
    day,
    value: index === days.length - 1 ? latest : latest + Math.round(amplitude * Math.sin(index * 1.8 + tick / 4)),
  }));
  const messages = trend(18 + tick % 7, 7);
  return {
    speed, risk, corridorRisk, hazards: 2 + tick % 3,
    speedTrend: trend(speed, 7), riskTrend: trend(risk, 12), messages,
    messageCount: messages.reduce((sum, row) => sum + row.value, 0),
  };
}
