import { namedCorridor, registryTruck } from "@/lib/fleetRegistry";
import { savedMapPoint, validMapPoint, type MapPoint } from "@/lib/mapLinks";
import { readAllPages, readInBatches } from "@/lib/paginatedRecords";
import { apiClient } from "@/services/api";
import type { HazardRecord } from "@/types";

export type MapRoad = { id: string; name: string; group: string; lines: MapPoint[][] };
export type MapPinData = {
  id: string;
  kind: "truck" | "hazard" | "advisory";
  label: string;
  point: MapPoint;
  group?: string;
  segmentId?: string | null;
  detail: string;
  speed?: number;
  recordedAt?: string | null;
  simulated?: boolean;
  hazard?: HazardRecord;
};

export async function readMapRoads(signal: AbortSignal): Promise<MapRoad[]> {
  const roads = await readAllPages((page) => apiClient.getRoadSegments({ page, pageSize: 100, signal }));
  return roads.map(({ id, name, geometry }) => ({
    id, name, group: namedCorridor(name)?.code ?? "road:" + id,
    lines: [geometry?.coordinates?.flatMap(([lng, lat]) => {
      const point = validMapPoint(lat, lng);
      return point ? [point] : [];
    }) ?? []].filter((line) => line.length > 1),
  }));
}

export async function readMapTrucks(signal: AbortSignal) {
  const vehicles = await readAllPages((page) => apiClient.getVehicles({ page, pageSize: 100, signal }));
  let unavailable = 0;
  const pins = await readInBatches(vehicles.filter(({ vehicle_type, status }) => vehicle_type === "truck" && status !== "inactive"),
    async (vehicle): Promise<MapPinData | null> => {
      const truck = registryTruck(vehicle);
      const latest = await apiClient.getLatestVehicleSpeed(truck.id, signal).catch(() => {
        signal.throwIfAborted();
        unavailable += 1;
        return null;
      });
      const saved = savedMapPoint(vehicle.last_known_location);
      const sample = savedMapPoint(latest?.location);
      const lastSeen = Date.parse(vehicle.last_seen_at || "");
      const useSample = sample && (!saved || !Number.isFinite(lastSeen) || (latest && Date.parse(latest.timestamp) >= lastSeen));
      const point = useSample ? sample : saved ?? sample;
      if (!point) return null;
      return {
        id: "truck:" + truck.id, kind: "truck", label: truck.registration, point,
        group: truck.corridor?.code, detail: truck.driver,
        speed: useSample ? latest?.speed_kph : undefined,
        recordedAt: useSample ? latest?.timestamp : vehicle.last_seen_at,
        simulated: useSample ? latest?.is_simulated || latest?.source === "simulated" : false,
      };
    }, signal);
  return { pins: pins.flatMap((pin) => pin ? [pin] : []), unavailable };
}

export function hazardMapPin(hazard: HazardRecord): MapPinData | null {
  const point = savedMapPoint(hazard.location);
  if (!point) return null;
  const title = hazard.metadata?.title;
  return {
    id: "hazard:" + hazard.id, kind: "hazard",
    label: typeof title === "string" && title.trim() ? title.trim() : hazard.hazard_id,
    point, segmentId: hazard.road_segment_id, detail: hazard.description, hazard,
    recordedAt: hazard.created_at,
    simulated: hazard.metadata?.source === "simulated" || hazard.detection_method === "simulated",
  };
}

export async function readMapHazards(signal: AbortSignal) {
  const hazards = await readAllPages((page) => apiClient.getHazards({ openOnly: true, pageSize: 100, page, signal }));
  return hazards.flatMap((hazard) => {
    const pin = hazardMapPin(hazard);
    return pin ? [pin] : [];
  });
}
