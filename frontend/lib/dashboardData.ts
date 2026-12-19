import { corridors, namedCorridor, type RegistryTruck } from "@/lib/fleetRegistry";
import { readAllPages, readInBatches } from "@/lib/paginatedRecords";
import { readRoadNames } from "@/lib/roadNames";
import { apiClient } from "@/services/api";

export type DashboardRange = 7 | 30;
export type DailyPoint = { day: number; value: number | null };

const DAY = 86_400_000;
const INDIA_OFFSET = 330 * 60_000;
const HISTORY_LIMIT = 1000;

function indiaDay(timestamp: number) {
  return Math.floor((timestamp + INDIA_OFFSET) / DAY) * DAY - INDIA_OFFSET;
}

export function dashboardWindow(days: DashboardRange, now = Date.now()) {
  const start = indiaDay(now) - (days - 1) * DAY;
  return {
    days: Array.from({ length: days }, (_, index) => start + index * DAY),
    startTime: new Date(start).toISOString(),
    endTime: new Date(now).toISOString(),
  };
}

type DashboardWindow = ReturnType<typeof dashboardWindow>;
type Aggregate = { total: number; count: number };

function dayWindow(day: number) {
  // The API's end_time is inclusive and PostgreSQL timestamps have microsecond precision.
  const lastSecond = new Date(day + DAY - 1000).toISOString();
  return { startTime: new Date(day).toISOString(), endTime: lastSecond.replace(".000Z", ".999999Z") };
}

function average(values: number[]) {
  return values.length ? values.reduce((sum, value) => sum + value, 0) / values.length : null;
}

export async function readDashboardSpeed(trucks: RegistryTruck[], signal: AbortSignal) {
  const readings = await readInBatches(trucks.filter(({ status }) => status === "on_route"),
    ({ id }) => apiClient.getLatestVehicleSpeed(id, signal), signal);
  return average(readings.flatMap((sample) => sample ? [sample.speed_kph] : []));
}

export async function readSpeedTrend(trucks: RegistryTruck[], window: DashboardWindow, signal: AbortSignal): Promise<DailyPoint[]> {
  const daily = new Map(window.days.map((day) => [day, { total: 0, count: 0 }]));

  await readInBatches(trucks, async ({ id }) => {
    const samples = await apiClient.getVehicleSpeedSamples(id, { ...window, limit: HISTORY_LIMIT }, signal);
    const perTruck = new Map<number, Aggregate>();
    for (const sample of samples) {
      const day = indiaDay(Date.parse(sample.timestamp));
      const aggregate = perTruck.get(day) ?? { total: 0, count: 0 };
      aggregate.total += sample.speed_kph;
      aggregate.count += 1;
      perTruck.set(day, aggregate);
    }

    // A full page may omit earlier readings, including part of its oldest day.
    // The daily statistics endpoint has no sample limit.
    if (samples.length === HISTORY_LIMIT) {
      const oldest = indiaDay(Date.parse(samples[samples.length - 1].timestamp));
      for (const day of window.days) {
        if (day > oldest) break;
        const bounds = dayWindow(day);
        if (day === window.days[window.days.length - 1]) bounds.endTime = window.endTime;
        const stats = await apiClient.getVehicleSpeedStats(id, bounds, signal);
        perTruck.set(day, { total: stats.avg_speed_kph * stats.record_count, count: stats.record_count });
      }
    }

    for (const [day, values] of perTruck) {
      const aggregate = daily.get(day);
      if (aggregate) {
        aggregate.total += values.total;
        aggregate.count += values.count;
      }
    }
  }, signal);

  return window.days.map((day) => {
    const { total, count } = daily.get(day)!;
    return { day, value: count ? total / count : null };
  });
}

export async function readRiskTrend(trucks: RegistryTruck[], window: DashboardWindow, signal: AbortSignal): Promise<DailyPoint[]> {
  const daily = new Map<number, number[]>();
  await readInBatches(trucks, async ({ id }) => {
    const records = await apiClient.getRiskHistory(id, { ...window, limit: HISTORY_LIMIT, signal });
    const perTruck = new Map<number, number>();
    // Risk history is newest first. Each truck contributes its last assessment per day.
    for (const record of records) {
      const day = indiaDay(Date.parse(record.created_at));
      if (!perTruck.has(day)) perTruck.set(day, record.risk_score);
    }
    if (records.length === HISTORY_LIMIT) {
      const oldest = indiaDay(Date.parse(records[records.length - 1].created_at));
      for (const day of window.days) {
        if (day >= oldest) break;
        const [record] = await apiClient.getRiskHistory(id, { ...dayWindow(day), limit: 1, signal });
        if (record) perTruck.set(day, record.risk_score);
      }
    }
    for (const [day, score] of perTruck) {
      const scores = daily.get(day) ?? [];
      scores.push(score);
      daily.set(day, scores);
    }
  }, signal);

  return window.days.map((day) => ({ day, value: average(daily.get(day) ?? []) }));
}

export async function readMessageTrend(trucks: RegistryTruck[], window: DashboardWindow, signal: AbortSignal): Promise<DailyPoint[]> {
  const daily = new Map(window.days.map((day) => [day, 0]));
  if (!trucks.length) return window.days.map((day) => ({ day, value: 0 }));

  const ids = new Set<string>(trucks.map(({ id }) => id));
  const messages = await readAllPages((page) => apiClient.getV2VMessages({
    page, pageSize: 100, startTime: window.startTime, endTime: window.endTime, signal,
  }));
  for (const message of messages) {
    if (!ids.has(message.sender_vehicle_id) && !(message.recipient_vehicle_id && ids.has(message.recipient_vehicle_id))) continue;
    const day = indiaDay(Date.parse(message.created_at));
    const count = daily.get(day);
    if (count !== undefined) daily.set(day, count + 1);
  }
  return window.days.map((day) => ({ day, value: daily.get(day) ?? 0 }));
}

type CorridorRisk = { id: string; name: string; score: number | null };

export async function readDashboardRisk(trucks: RegistryTruck[], signal: AbortSignal) {
  const latest = await readInBatches(trucks, async (truck) => {
    const assessments = await apiClient.getRiskHistory(truck.id, { limit: 1, signal });
    return { truck, assessment: assessments.at(0) };
  }, signal);
  const segments = new Set(latest.flatMap(({ assessment }) => assessment?.road_segment_id ? [assessment.road_segment_id] : []));
  const roads = await readRoadNames(segments, signal);

  const rows = new Map<string, CorridorRisk>(corridors.map(({ code, name }) => [code, { id: code, name, score: null }]));
  const scores: number[] = [];
  for (const { truck, assessment } of latest) {
    if (!assessment) continue;
    scores.push(assessment.risk_score);
    const roadName = assessment.road_segment_id ? roads.get(assessment.road_segment_id) : null;
    const assigned = assessment.road_segment_id ? undefined : truck.corridor;
    const corridor = roadName ? namedCorridor(roadName) : assigned;
    const id = corridor?.code ?? (roadName ? "road:" + roadName : "unassigned");
    const row = rows.get(id) ?? { id, name: corridor?.name ?? roadName ?? "", score: null };
    row.score = row.score === null ? assessment.risk_score : Math.max(row.score, assessment.risk_score);
    rows.set(id, row);
  }

  return { score: average(scores), corridors: [...rows.values()] };
}
