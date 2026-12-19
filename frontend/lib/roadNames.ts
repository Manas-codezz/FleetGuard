import { readInBatches } from "@/lib/paginatedRecords";
import { apiClient } from "@/services/api";

export async function readRoadNames(ids: Iterable<string>, signal: AbortSignal) {
  return new Map(await readInBatches([...new Set(ids)], async (id) => {
    try {
      return [id, (await apiClient.getRoadSegment(id, signal)).name] as const;
    } catch {
      signal.throwIfAborted();
      return [id, null] as const;
    }
  }, signal));
}
