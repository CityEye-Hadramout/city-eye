/**
 * Reverse geocoding with OpenStreetMap Nominatim (free, no key). Called from the browser only,
 * after the citizen picks a point, and debounced so it stays within Nominatim's usage policy.
 */
export interface NominatimResult {
  display_name?: string;
  address?: Record<string, string | undefined>;
}

const MAX_LEN = 200;

/** Builds "street، neighbourhood، city" from Nominatim fields, skipping missing/duplicate parts. */
export function formatArabicAddress(r: NominatimResult | null | undefined): string | null {
  if (!r) return null;
  const a = r.address ?? {};
  const street = a["road"] ?? a["pedestrian"] ?? a["footway"] ?? a["street"];
  const area = a["neighbourhood"] ?? a["suburb"] ?? a["quarter"] ?? a["city_district"] ?? a["district"] ?? a["residential"];
  const city = a["city"] ?? a["town"] ?? a["village"] ?? a["municipality"] ?? a["county"];
  const state = a["state"];
  const parts: string[] = [];
  for (const p of [street, area, city, city ? undefined : state]) {
    const v = p?.trim();
    if (v && !parts.includes(v)) parts.push(v);
  }
  if (!parts.length && r.display_name) {
    parts.push(...r.display_name.split(",").map((s) => s.trim()).filter(Boolean).slice(0, 3));
  }
  if (!parts.length) return null;
  return parts.join("، ").slice(0, MAX_LEN);
}

export async function reverseGeocode(lat: number, lng: number, signal?: AbortSignal): Promise<string | null> {
  const url = `https://nominatim.openstreetmap.org/reverse?format=jsonv2&addressdetails=1&zoom=18&accept-language=ar&lat=${lat.toFixed(6)}&lon=${lng.toFixed(6)}`;
  const res = await fetch(url, { ...(signal ? { signal } : {}), headers: { Accept: "application/json" } });
  if (!res.ok) return null;
  const json = (await res.json()) as NominatimResult & { error?: string };
  if (json.error) return null;
  return formatArabicAddress(json);
}
