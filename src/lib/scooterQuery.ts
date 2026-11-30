import type { FeedQuery } from '@/lib/scooterFeeds';
import { BIKE_COVERAGE, coverageIntersects, MOBILITY_COVERAGE, SUPPORTED_MOBILITY_BOUNDS } from '@/lib/feedCoverage';
import { boundsIntersection, lngSpan } from '@/lib/geo';
import { PROVIDERS } from '@/lib/types';
import { parseVehicleKinds } from '@/lib/vehicleKinds';

export const MAX_SCOOTER_RESULTS = 25_000;

// In a module of its own, so that the map page asks for its zoom without the catalogs feedCoverage.ts reads.
export { MAX_VIEW_PIXELS, scooterAnswerZoom } from '@/lib/answerZoom';

interface ValidQuery {
  ok: true;
  query: FeedQuery;
  zoom: number | null;
}

interface InvalidQuery {
  ok: false;
  error: string;
}

export type ScooterQueryResult = ValidQuery | InvalidQuery;

function numberParam(params: URLSearchParams, name: string, fallback: number): number {
  const value = params.get(name);
  if (value === null) return fallback;
  return value.trim() === '' ? Number.NaN : Number(value);
}

export function parseScooterQuery(params: URLSearchParams): ScooterQueryResult {
  const hasLat = params.has('lat');
  const hasLng = params.has('lng');
  const lat = hasLat ? numberParam(params, 'lat', Number.NaN) : null;
  const lng = hasLng ? numberParam(params, 'lng', Number.NaN) : null;
  const south = numberParam(params, 'south', 47.33);
  const west = numberParam(params, 'west', 8.45);
  const north = numberParam(params, 'north', 47.43);
  const east = numberParam(params, 'east', 8.62);
  const minBattery = numberParam(params, 'minBattery', 0);
  const minRange = numberParam(params, 'minRange', 0);
  const zoom = params.has('zoom') ? numberParam(params, 'zoom', Number.NaN) : null;

  if (
    hasLat !== hasLng ||
    (lat !== null && (!Number.isFinite(lat) || lat < -90 || lat > 90)) ||
    (lng !== null && (!Number.isFinite(lng) || lng < -180 || lng > 180)) ||
    !Number.isFinite(south) || south < -90 || south > 90 ||
    !Number.isFinite(west) || west < -180 || west > 180 ||
    !Number.isFinite(north) || north < -90 || north > 90 ||
    !Number.isFinite(east) || east < -180 || east > 180 ||
    // A west greater than the east is a box across the 180° line (geo.ts).
    south >= north || lngSpan({ west, east }) <= 0 ||
    !Number.isInteger(minBattery) || minBattery < 0 || minBattery > 100 ||
    // In metres, up to 100 km, as far as the city totals count exactly (REACH_STEPS in scooterSnapshots.ts):
    // the sliders stop at 30 km and 20 mi.
    !Number.isInteger(minRange) || minRange < 0 || minRange > 100_000 ||
    (zoom !== null && (!Number.isInteger(zoom) || zoom < 0 || zoom > 22))
  ) {
    return { ok: false, error: 'Invalid scooter search parameters' };
  }

  const providerParam = params.get('provider');
  let providers: Set<string> | undefined;
  if (providerParam !== null) {
    const requestedProviders = providerParam
      .split(',')
      .map(provider => provider.trim().toLowerCase())
      .filter(Boolean);
    if (
      requestedProviders.length === 0 ||
      requestedProviders.some(provider => !Object.hasOwn(PROVIDERS, provider))
    ) {
      return { ok: false, error: 'Unknown scooter provider' };
    }
    providers = new Set(requestedProviders);
  }

  // Scooters alone unless the request asks for bikes: the apps built before them never do.
  const vehicleKinds = parseVehicleKinds(params.get('vehicles'));
  if (!vehicleKinds) return { ok: false, error: 'Unknown vehicle type' };

  const requestedBounds = { south, west, north, east };
  const supportedBounds = boundsIntersection(requestedBounds, SUPPORTED_MOBILITY_BOUNDS);

  return {
    ok: true,
    query: {
      origin: lat !== null && lng !== null ? [lat, lng] : null,
      bounds: supportedBounds ?? requestedBounds,
      minBattery,
      minRange,
      providers,
      ...(vehicleKinds.has('bike') ? { vehicleKinds } : {}),
      // A town of bikes alone (BIKE_COVERAGE) is covered for a request that asks for them.
      outsideCoverage: !coverageIntersects(MOBILITY_COVERAGE, requestedBounds) &&
        !(vehicleKinds.has('bike') && coverageIntersects(BIKE_COVERAGE, requestedBounds)),
    },
    zoom,
  };
}
