import { TIME_ZONES, TIME_ZONE_ALIASES } from '@/generated/timeZones';

// Apart from startPlace.ts, for the search alone: the table of the world's zones is 8 KB on the line, which the map
// page's start does without.

/**
 * The country of a time zone, "US" for America/Chicago, which the address
 * search sends instead of a map centre so that its places come first; null for
 * a zone the table does not know, such as UTC.
 */
export function timeZoneCountry(timeZone: string | undefined): string | null {
  if (!timeZone) return null;
  const name = Object.hasOwn(TIME_ZONE_ALIASES, timeZone) ? TIME_ZONE_ALIASES[timeZone] : timeZone;
  return Object.hasOwn(TIME_ZONES, name) ? TIME_ZONES[name].country : null;
}
