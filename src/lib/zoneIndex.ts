import { DATED_ZONE_CITIES } from '@/generated/datedZoneCities';
import { daysNow, type ZoneDays } from './datedCities';

// The index of the cities whose zones the apps download (docs/city-zone-downloads.md), which worker.ts answers rather
// than leave the file to Cloudflare (run_worker_first, wrangler.jsonc): with the zones a city sets for certain days,
// on those days. The apps draw what the index lists, whatever their version, and drop what it lists no more.

export const ZONE_INDEX_PATH = '/zones/v1/index.json';

/** A city as the index lists it, with the days it is listed on. */
export interface DatedZoneCity {
  id: string;
  timeZone: string;
  days: readonly ZoneDays[];
  [field: string]: unknown;
}

/**
 * The index as its file is, and with the cities whose days it is, each under the name the legend gives those days.
 * Should the file not be the list it was built as, it goes out as it is: the zones of every day must not depend on those of a few.
 */
export async function zoneIndexAnswer(
  request: Request, assets: { fetch(request: Request | string): Promise<Response> },
  now = Date.now(), dated: readonly DatedZoneCity[] = DATED_ZONE_CITIES,
): Promise<Response> {
  const today = dated.flatMap(({ days, ...city }) => {
    const stretch = daysNow(days, city.timeZone, now);
    return stretch ? [{ ...city, authority: stretch.authority }] : [];
  });
  if (!today.length || request.method !== 'GET') return assets.fetch(request);
  // Without the caller's conditions, which are on the file as it is.
  const file = await assets.fetch(new URL(ZONE_INDEX_PATH, request.url).href);
  if (!file.ok) return file;
  const text = await file.text();
  let body = text;
  try {
    const index = JSON.parse(text) as { cities: unknown[] };
    body = JSON.stringify({ ...index, cities: [...index.cities, ...today] });
  } catch {}
  return new Response(body, { headers: { 'Content-Type': 'application/json', 'Cache-Control': 'public, max-age=0, must-revalidate' } });
}
