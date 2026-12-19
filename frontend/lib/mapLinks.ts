export type MapPoint = { lat: number; lng: number };

export function validMapPoint(lat: unknown, lng: unknown): MapPoint | null {
  if (typeof lat !== "number" || typeof lng !== "number" ||
    !Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 90 || Math.abs(lng) > 180) return null;
  return { lat, lng };
}

export function savedMapPoint(location?: { coordinates?: number[]; latitude?: number; longitude?: number } | null) {
  return validMapPoint(location?.coordinates?.[1], location?.coordinates?.[0])
    ?? validMapPoint(location?.latitude, location?.longitude);
}

export function hazardMapLink(id: string) {
  return "/dashboard/map?" + new URLSearchParams({ hazard: id }).toString();
}

export function advisoryMapLink(point: MapPoint) {
  return "/dashboard/map?" + new URLSearchParams({ lat: String(point.lat), lng: String(point.lng) }).toString();
}

export function truckMapLink(id: string, corridor: string) {
  return "/dashboard/map?" + new URLSearchParams({ truck: id, corridor }).toString();
}
