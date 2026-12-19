import type { ApiPage } from "@/types";

export async function readAllPages<T extends { id: string }>(loadPage: (page: number) => Promise<ApiPage<T>>): Promise<T[]> {
  const first = await loadPage(1);
  const records = new Map(first.data.map((record) => [record.id, record]));
  for (let page = 2; page <= first.total_pages; page += 1) {
    const result = await loadPage(page);
    for (const record of result.data) records.set(record.id, record);
  }
  return [...records.values()];
}

export async function readInBatches<T, R>(records: readonly T[], read: (record: T) => Promise<R>, signal: AbortSignal) {
  const results: R[] = [];
  for (let index = 0; index < records.length; index += 4) {
    signal.throwIfAborted();
    results.push(...await Promise.all(records.slice(index, index + 4).map(read)));
  }
  return results;
}
