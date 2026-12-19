import type { VehicleRecord } from "@/types";
import { apiClient } from "@/services/api";
import { readAllPages } from "@/lib/paginatedRecords";

export const corridors = [
  { code: "NH 52", name: "Indore–Dewas", origin: "Indore", destination: "Dewas" },
  { code: "SH 18", name: "Dewas–Sehore–Bhopal", origin: "Dewas", via: "Sehore", destination: "Bhopal" },
  { code: "NH 46", name: "Bhopal–Obedullaganj", origin: "Bhopal", destination: "Obedullaganj" },
] as const;

export type Corridor = typeof corridors[number];

export function namedCorridor(name: string) {
  const normalized = name.toLowerCase().replace(/[^a-z0-9]/g, "");
  return corridors.find((corridor) => normalized === corridor.name.toLowerCase().replace(/[^a-z0-9]/g, ""))
    ?? corridors.find((corridor) => new RegExp("\\b" + corridor.code.replace(" ", "[ -]?") + "\\b", "i").test(name));
}

export type TruckStatus = VehicleRecord["status"] | "on_route" | "at_depot";

export const truckStatusLabels: Record<TruckStatus, readonly [string, string]> = {
  on_route: ["On route", "मार्ग पर"],
  at_depot: ["At depot", "डिपो में"],
  maintenance: ["Maintenance", "रखरखाव"],
  active: ["Active", "सक्रिय"],
  inactive: ["Inactive", "निष्क्रिय"],
  emergency: ["Emergency", "आपातकाल"],
};

export function registrationKey(value: string) {
  return value.toUpperCase().replace(/[\s-]/g, "");
}

export function registryTruck(record: VehicleRecord) {
  const fields = record.metadata?.fleet_registry as Record<string, unknown> | null | undefined;
  const capacity = fields?.payload_tonnes;
  const dispatch = fields?.dispatch_status;
  const status: TruckStatus = record.status === "active" && (dispatch === "at_depot" || dispatch === "on_route")
    ? dispatch
    : record.status;

  return {
    id: record.id,
    registration: record.license_plate?.trim() || record.vehicle_id,
    model: typeof fields?.model === "string" ? fields.model.trim() : "",
    driver: typeof fields?.driver === "string" ? fields.driver.trim() : "",
    capacity: typeof capacity === "number" && Number.isFinite(capacity) && capacity > 0 ? capacity : null,
    corridor: corridors.find(({ code }) => code === fields?.corridor_code),
    status,
  };
}

export type RegistryTruck = ReturnType<typeof registryTruck>;

export async function readRegisteredTrucks(signal: AbortSignal): Promise<RegistryTruck[]> {
  const records = await readAllPages((page) => apiClient.getVehicles({ page, pageSize: 100, signal }));
  return records.filter((record) => record.vehicle_type === "truck").map(registryTruck);
}

export function corridorDirections(corridor: Corridor) {
  const params = new URLSearchParams({
    api: "1",
    origin: corridor.origin + ", Madhya Pradesh",
    destination: corridor.destination + ", Madhya Pradesh",
    travelmode: "driving",
  });
  if ("via" in corridor) params.set("waypoints", corridor.via + ", Madhya Pradesh");
  return "https://www.google.com/maps/dir/?" + params.toString();
}
