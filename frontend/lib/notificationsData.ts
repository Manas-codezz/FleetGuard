import { corridors, namedCorridor, readRegisteredTrucks } from "@/lib/fleetRegistry";
import { readInBatches } from "@/lib/paginatedRecords";
import { readRoadNames } from "@/lib/roadNames";
import { apiClient } from "@/services/api";
import type { SavedSpeedAdvisory } from "@/types";

export const hazardStatusChanged = "fleetguard:hazard-status-changed";

export type AlertFilter = "active" | "resolved" | "all";

export async function readAlerts(filter: AlertFilter, page: number, signal: AbortSignal) {
  const result = await apiClient.getHazards({
    page, pageSize: 12, openOnly: filter === "active" || undefined,
    status: filter === "resolved" ? "resolved" : undefined, signal,
  });
  const [roads, activeTotal] = await Promise.all([
    readRoadNames(result.data.flatMap(({ road_segment_id }) => road_segment_id ? [road_segment_id] : []), signal),
    filter === "active" ? result.total : apiClient.getHazards({ pageSize: 1, openOnly: true, signal })
      .then(({ total }) => total).catch(() => null),
  ]);
  return { ...result, roads, activeTotal };
}

type AdvisoryEntry = { id: string; registration: string; record: SavedSpeedAdvisory };
export type CorridorAdvisories = { id: string; name: string; code?: string; entries: AdvisoryEntry[] };

export async function readCorridorAdvisories(signal: AbortSignal) {
  const trucks = await readRegisteredTrucks(signal);
  const eligible = trucks.filter(({ status }) => status === "on_route" || status === "active" || status === "emergency");
  let unavailable = 0;
  const results = await readInBatches(eligible, async (truck) => {
    try {
      const advisories = await apiClient.getSpeedHistory(truck.id, { limit: 1, signal });
      const record = advisories.at(0);
      return record ? [{ truck, record }] : [];
    } catch {
      signal.throwIfAborted();
      unavailable += 1;
      return [];
    }
  }, signal);
  const latest = results.flat();
  const roads = await readRoadNames(latest.flatMap(({ record }) => record.road_segment_id ? [record.road_segment_id] : []), signal);
  const groups = new Map<string, CorridorAdvisories>(corridors.map(({ code, name }) => [code, { id: code, code, name, entries: [] }]));

  for (const { truck, record } of latest) {
    const road = record.road_segment_id ? roads.get(record.road_segment_id) : null;
    const corridor = road ? namedCorridor(road) : record.road_segment_id ? undefined : truck.corridor;
    const id = corridor?.code ?? (road ? "road:" + road : "unassigned");
    const group = groups.get(id) ?? { id, name: road ?? "", entries: [] };
    group.entries.push({ id: truck.id, registration: truck.registration, record });
    groups.set(id, group);
  }

  return { groups: [...groups.values()], unavailable };
}
