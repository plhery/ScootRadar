import { daysNow, type ZoneDays } from './datedCities';
import { boundsIntersect } from './geo';
import type { RuleKind, RuleZone } from './ruleZones';
import type { MapBounds } from './types';
import { ZONES_MIN_ZOOM } from './zones';

// The zones cities set for shared e-scooters, from data/city-zones.json, whose index of cities
// (zoneCityCatalog.ts) the map page loads once it is up: each city's are a
// file of their own, Bergen's about 150 KB, which the map page loads only once a view from
// zoom 14 reaches the city, and keeps. Nagoya's are the pavements a scooter may ride on, lines
// rather than rings; Helsingborg's the centre where scooters park only in racks or marked places.

/** A city of data/city-zones.json. */
export interface ZoneCity {
  id: string;
  place: string;
  /** Who sets the zones, as the legend names them: "Bergen kommune". */
  authority: string;
  timeZone: string;
  /** Zones the city sets for certain days alone, as San Francisco on its highest tides: they are on the map on those days, by themselves. */
  days?: ZoneDays[];
  source: { title: string; url: string };
  /** Around all its zones. */
  bounds: MapBounds;
  /** Its zones, from their file (CITY_ZONE_FILES). */
  load: () => Promise<{ default: ZoneFile }>;
}

/** A city's file of zones, data/city-zones/<id>.json: each zone one ring, or lines, as a pavement is. */
export interface ZoneFile {
  zones: ({ id: string; kind: string; name: string; maxSpeedKph?: number }
    & ({ ring: number[][]; lines?: undefined } | { lines: number[][][]; ring?: undefined }))[];
}

/**
 * The city's zones as rule zones: in force always, set by the city, linked to where it says so. Those it sets for
 * certain days are there once for each stretch of days, under the name the legend gives them then.
 */
export function cityRuleZones(city: ZoneCity, file: ZoneFile): RuleZone[] {
  const stretches = city.days?.map(({ from, until, authority }) => ({ suffix: `-${from}`, authority, days: { from, until } }))
    ?? [{ suffix: '', authority: city.authority }];
  return stretches.flatMap(({ suffix, ...stretch }) => file.zones.map(zone => {
    const common = {
      id: `${zone.id}${suffix}`, place: zone.name, ...stretch, rule: zone.kind as RuleKind,
      maxSpeedKph: zone.maxSpeedKph, timeZone: city.timeZone, source: city.source,
    };
    return zone.lines ? { ...common, lines: zone.lines as [number, number][][] } : { ...common, ring: zone.ring as [number, number][] };
  }));
}

/** The cities of those whose zones the view reaches, from zoom 14 in, but one that sets them for other days. */
export function zoneCitiesInView(view: { bounds: MapBounds; zoom: number } | null, cities: readonly ZoneCity[], now = Date.now()): ZoneCity[] {
  if (!view || view.zoom < ZONES_MIN_ZOOM) return [];
  return cities.filter(city => boundsIntersect(view.bounds, city.bounds) && (!city.days || daysNow(city.days, city.timeZone, now)));
}

const NONE: RuleZone[] = [];
/** Every city's zones loaded so far, one list, a new one each time a city's arrive. */
let loaded = NONE;
/** The cities loaded or on their way. */
const asked = new Set<string>();
const listeners = new Set<() => void>();

export const cityZones = {
  get: () => loaded,
  subscribe(listener: () => void) {
    listeners.add(listener);
    return () => { listeners.delete(listener); };
  },
};

/** Loads the city's zones, once. Those that fail to load are not drawn, and are asked for again the next time. */
export async function loadCityZones(city: ZoneCity): Promise<void> {
  if (asked.has(city.id)) return;
  asked.add(city.id);
  try {
    const file = await city.load();
    loaded = [...loaded, ...cityRuleZones(city, file.default)];
  } catch {
    asked.delete(city.id);
    return;
  }
  for (const listener of listeners) listener();
}
