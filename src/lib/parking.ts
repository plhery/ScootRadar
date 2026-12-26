import { serviceAreas, type RegionalScooterSystem } from './regionalScooterSystems';
import type { MapBounds, ParkingLocation } from './types';
import { boundsCenter, boundsContainPoint, haversineM } from './geo';
import { isElectricScooter, type GbfsVehicleType } from './scooterTypes';
import { SCOOTERS_ONLY, type VehicleKind } from './vehicleKinds';

export const PARKING_MIN_ZOOM = 16;
export { PARKING_MAX_AGE_MS } from './dataFreshness';
/**
 * A spot as the cache keeps it. One whose vehicles stand at its very point, as at LUUP's ports, says which kinds it holds,
 * as its sign would hide them, and which it takes where that isn't both.
 */
export interface KeptSpot extends ParkingLocation { takes?: readonly VehicleKind[]; holds?: readonly VehicleKind[] }
/** Whether a map of these kinds shows the spot's sign: a ride of one of them may end there, and none of them stands under it. */
export const spotShownTo = (kinds: ReadonlySet<VehicleKind> | undefined, { takes, holds }: KeptSpot): boolean => {
  const drawn = (kind: VehicleKind) => (kinds ?? SCOOTERS_ONLY).has(kind);
  return (!takes || takes.some(drawn)) && !holds?.some(drawn);
};
export interface ParkingSnapshot {
  locations: KeptSpot[]; observedAt: number; stale: boolean;
  /** Until when a list read less often than the vehicles stands: RideMovi's, once a day (ridemoviRules.ts). */
  until?: number;
}
interface Station {
  station_id: string; name?: unknown; lat?: number; lon?: number;
  is_virtual_station?: boolean; station_area?: unknown; parking_type?: string;
  vehicle_capacity?: Record<string, number>; vehicle_type_capacity?: Record<string, number>; vehicle_type_ids?: string[];
  vehicle_types_capacity?: Capacity[]; vehicle_docks_capacity?: Capacity[];
}
interface Capacity { vehicle_type_ids?: string[]; count?: number }
interface Rule {
  vehicle_type_ids?: string[]; vehicle_type_id?: string[]; station_parking?: boolean;
  ride_end_allowed?: boolean; maximum_speed_kph?: number;
}
interface Geometry { type: string; coordinates: number[][][] | number[][][][] }
interface Zone { geometry: Geometry; properties?: { start?: number | string; end?: number | string; rules?: Rule[] } }
export interface ParkingTypesFeed { data?: { vehicle_types?: GbfsVehicleType[] } }
export interface ParkingStationsFeed { data?: { stations?: Station[] } }
export interface ParkingStatusFeed { last_updated?: number | string; data?: { stations?: Array<{station_id: string; is_installed?: boolean | number; is_returning?: boolean | number}> } }
export interface ParkingZonesFeed { data?: { geofencing_zones?: { features?: Zone[] }; global_rules?: Rule[] } }

function ringContains(ring: number[][], lng: number, lat: number): boolean {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [x, y] = ring[i], [px, py] = ring[j];
    if ((y > lat) !== (py > lat) && lng < (px - x) * (lat - y) / (py - y) + x) inside = !inside;
  }
  return inside;
}
const BANDED_RING_POINTS = 64;
const POINTS_PER_BAND = 8;
const MAX_BANDS = 512;
/**
 * A ring with its bounds and, when long, its edges by band of latitude. Only an edge whose latitudes
 * reach the point's can change ringContains' answer, and those are all in the point's band, tried in
 * the same way, so the answer is the same; a point outside the ring's bounds is outside the ring.
 * Voi's 3,061 stations in Oslo, tried against whole rings of up to 3,231 points and every hole of a
 * zone, still held the cache's event loop for about 2 seconds every 20 minutes on 22 November 2026.
 */
interface IndexedRing { ring: number[][]; bounds: MapBounds | undefined; bands?: { south: number; height: number; edges: number[][] } }
function indexRing(ring: number[][]): IndexedRing {
  const bounds = polygonBounds([[ring]]);
  if (!bounds || ring.length < BANDED_RING_POINTS || !(bounds.north > bounds.south)) return { ring, bounds };
  const count = Math.min(MAX_BANDS, Math.ceil(ring.length / POINTS_PER_BAND));
  const south = bounds.south, height = (bounds.north - bounds.south) / count;
  const edges: number[][] = Array.from({ length: count }, () => []);
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const y = ring[i][1], py = ring[j][1];
    for (let band = bandOf(Math.min(y, py), south, height, count), last = bandOf(Math.max(y, py), south, height, count); band <= last; band++) {
      edges[band].push(i);
    }
  }
  return { ring, bounds, bands: { south, height, edges } };
}
function bandOf(lat: number, south: number, height: number, count: number): number {
  return Math.min(count - 1, Math.max(0, Math.floor((lat - south) / height)));
}
function indexedRingContains({ ring, bounds, bands }: IndexedRing, lng: number, lat: number): boolean {
  if (bounds && !boundsContainPoint(bounds, lat, lng)) return false;
  if (!bands) return ringContains(ring, lng, lat);
  let inside = false;
  for (const i of bands.edges[bandOf(lat, bands.south, bands.height, bands.edges.length)]) {
    const [x, y] = ring[i], [px, py] = ring[i === 0 ? ring.length - 1 : i - 1];
    if ((y > lat) !== (py > lat) && lng < (px - x) * (lat - y) / (py - y) + x) inside = !inside;
  }
  return inside;
}
function polygons(geometry: Geometry): number[][][][] {
  if (!Array.isArray(geometry?.coordinates)) return [];
  return geometry?.type === 'Polygon' ? [geometry.coordinates as number[][][]]
    : geometry?.type === 'MultiPolygon' ? geometry.coordinates as number[][][][] : [];
}
// Read in place: a list of every point, and an iterator for each, made for each zone of each collection of parking
// were a twelfth of what the cache allocated after b0ffa325 on 5 December 2026 (docs/OBSERVABILITY.md).
function polygonBounds(parts: number[][][][]): MapBounds | undefined {
  const bounds = { west: Infinity, east: -Infinity, south: Infinity, north: -Infinity };
  let points = 0;
  for (const polygon of parts) {
    for (const ring of polygon) {
      for (const point of ring) {
        if (point.length < 2) return undefined;
        for (let index = 0; index < point.length; index++) if (!Number.isFinite(point[index])) return undefined;
        const x = point[0], y = point[1];
        if (x < bounds.west) bounds.west = x;
        if (x > bounds.east) bounds.east = x;
        if (y < bounds.south) bounds.south = y;
        if (y > bounds.north) bounds.north = y;
        points++;
      }
    }
  }
  return points ? bounds : undefined;
}
// Within about a metre: the same shape can come at another precision.
function boundsWithin(inner: MapBounds, outer: MapBounds, margin = 0.00001): boolean {
  return inner.west >= outer.west - margin && inner.east <= outer.east + margin &&
    inner.south >= outer.south - margin && inner.north <= outer.north + margin;
}
const ZONE_CELL_DEGREES = 0.01;
const MAX_ZONE_CELLS = 2_500;
/**
 * The zones whose bounds reach a point's grid cell, in feed order, so the first matching rule still
 * wins. Voi's 3,061 stations in Oslo, each tried against all 4,109 of its zones, held the cache's
 * event loop for 3.5 seconds on 26 October 2026. A zone wider than MAX_ZONE_CELLS is tried everywhere.
 */
function zonesNear(zones: readonly { bounds: MapBounds }[]): (lat: number, lng: number) => number[] {
  const cell = (degrees: number) => Math.floor(degrees / ZONE_CELL_DEGREES);
  const cells = new Map<string, number[]>();
  const everywhere: number[] = [];
  zones.forEach(({ bounds }, index) => {
    const [west, east, south, north] = [cell(bounds.west), cell(bounds.east), cell(bounds.south), cell(bounds.north)];
    if ((east - west + 1) * (north - south + 1) > MAX_ZONE_CELLS) { everywhere.push(index); return; }
    for (let x = west; x <= east; x++) for (let y = south; y <= north; y++) {
      const key = `${x},${y}`;
      const near = cells.get(key);
      if (near) near.push(index); else cells.set(key, [index]);
    }
  });
  return (lat, lng) => {
    const near = cells.get(`${cell(lng)},${cell(lat)}`) ?? [];
    return everywhere.length && near.length ? [...near, ...everywhere].sort((a, b) => a - b) : near.length ? near : everywhere;
  };
}
function timestamp(value: number | string | undefined, fallback: number) {
  return value === undefined ? fallback : typeof value === 'number' ? value * 1000 : Date.parse(value);
}
// Any published parking or dock capacity, keyed by type (GBFS 2) or listed per group of types (GBFS 3),
// limits a station to the types it has room for.
function hasRoomFor(capacity: Record<string, number> | Capacity[] | undefined, type: string): boolean {
  if (!capacity) return true;
  return Array.isArray(capacity) ? capacity.some(group => group?.vehicle_type_ids?.includes(type) && (group.count ?? 0) > 0)
    : (capacity[type] ?? 0) > 0;
}
export function stationName(name: unknown, fallback: string, language: string): string {
  if (typeof name === 'string' && name.trim()) return name.trim().replaceAll('_', ' ').slice(0, 200);
  if (Array.isArray(name)) {
    const localized = name.find(x => x?.language === language) ?? name.find(x => typeof x?.text === 'string');
    if (localized) return stationName(localized.text, fallback, language);
  }
  return fallback;
}

function ruleFor(rules: Rule[] | undefined, type: string): Rule | undefined {
  return rules?.find(rule => {
    const ids = rule.vehicle_type_ids ?? rule.vehicle_type_id;
    return !ids || ids.includes(type);
  });
}

/** To about 10 cm: the middle of two corners has more digits than a place needs. */
const decimals = (degrees: number) => Math.round(degrees * 1e6) / 1e6;

/** A zone longer than this from corner to corner is an area to park in, not a spot. */
const MAX_SPOT_M = 300;
/**
 * The parking spots of a feed that lists none as a station, but whose zones are where a ride ends (system.parkingZones):
 * its small zones that let every type of scooter they name end one, while its global rules forbid that anywhere else.
 * Left out: a zone with a speed limit, which is a slow street, and one in a zone that forbids ending a ride, whichever
 * comes first. GBFS lets the first win, but on 24 December 2026 Rhodes had 17 before and 49 after such a zone of 26 km,
 * and 2 of its 137 scooters stood in it. The zones have no id: each is known by where it is.
 */
function parkingZoneLocations(system: RegionalScooterSystem, scooterTypes: readonly string[],
  geofencing: ParkingZonesFeed, now: number): ParkingLocation[] {
  if (!scooterTypes.every(type => ruleFor(geofencing.data?.global_rules, type)?.ride_end_allowed === false)) return [];
  const spots: { bounds: MapBounds; ring: number[][] }[] = [], closed: number[][][][] = [];
  for (const zone of geofencing.data?.geofencing_zones?.features ?? []) {
    if (timestamp(zone.properties?.start, -Infinity) > now || timestamp(zone.properties?.end, Infinity) <= now) continue;
    const rules = scooterTypes.map(type => ruleFor(zone.properties?.rules, type)).filter(rule => rule !== undefined);
    if (!rules.length) continue;
    const parts = polygons(zone.geometry);
    if (rules.some(rule => rule.ride_end_allowed === false)) { closed.push(...parts); continue; }
    if (!rules.every(rule => rule.ride_end_allowed === true && rule.maximum_speed_kph === undefined)) continue;
    for (const part of parts) {
      const bounds = polygonBounds([part]);
      if (bounds && haversineM(bounds.south, bounds.west, bounds.north, bounds.east) <= MAX_SPOT_M) spots.push({ bounds, ring: part[0] });
    }
  }
  const unique = new Map<string, ParkingLocation>();
  for (const { bounds, ring } of spots) {
    let [lat, lng] = boundsCenter(bounds);
    // The middle of a bent zone lies outside it: its corner nearest to there is a place to park.
    if (!ringContains(ring, lng, lat)) {
      [lng, lat] = ring.reduce((nearest, corner) =>
        haversineM(lat, lng, corner[1], corner[0]) < haversineM(lat, lng, nearest[1], nearest[0]) ? corner : nearest);
    }
    if (!serviceAreas(system).some(area => boundsContainPoint(area.bounds, lat, lng)) ||
      closed.some(([outer, ...holes]) => ringContains(outer, lng, lat) && !holes.some(hole => ringContains(hole, lng, lat)))) continue;
    const id = `${system.id}:${lat.toFixed(5)},${lng.toFixed(5)}`;
    unique.set(id, { id, provider: system.provider, name: system.city, lat: decimals(lat), lng: decimals(lng), mandatory: true });
  }
  return [...unique.values()];
}

/**
 * Only actual scooter parking infrastructure, never synthetic whole-city stations: stations the
 * feed marks as parking, or every station of a system whose catalog says rides end at them, or
 * the small zones of one whose catalog says they are its spots.
 */
export function normalizeParkingLocations(system: RegionalScooterSystem, types: ParkingTypesFeed,
  information: ParkingStationsFeed, geofencing: ParkingZonesFeed, now = Date.now()): ParkingLocation[] {
  const scooterTypes = (types.data?.vehicle_types ?? []).filter(type => isElectricScooter(type, system.provider))
    .map(type => type.vehicle_type_id);
  if (!scooterTypes.length) return [];
  if (system.parkingZones) return parkingZoneLocations(system, scooterTypes, geofencing, now);
  const zones = (geofencing.data?.geofencing_zones?.features ?? []).flatMap(zone => {
    if (timestamp(zone.properties?.start, -Infinity) > now || timestamp(zone.properties?.end, Infinity) <= now) return [];
    const parts = polygons(zone.geometry);
    const bounds = polygonBounds(parts);
    // Each part keeps its own bounds: Voi's no-parking zone in Oslo has 218.
    return bounds ? [{ zone, bounds, parts: parts.map(rings => ({ rings, bounds: polygonBounds([rings]) ?? bounds,
      outer: rings[0] ? indexRing(rings[0]) : undefined, holes: rings.slice(1).map(indexRing) })) }] : [];
  });
  const near = zonesNear(zones);
  const unique = new Map<string, ParkingLocation>();
  for (const station of information.data?.stations ?? []) {
    if (typeof station.station_id !== 'string' || !station.station_id || system.testStations?.includes(station.station_id) ||
      typeof station.lat !== 'number' || typeof station.lon !== 'number' ||
      !Number.isFinite(station.lat) || !Number.isFinite(station.lon) ||
      !serviceAreas(system).some(area => boundsContainPoint(area.bounds, station.lat!, station.lon!)) ||
      !(system.stationParking || station.is_virtual_station === true || station.station_area || station.parking_type)) continue;
    const allowedTypes = scooterTypes.filter(type =>
      (!station.vehicle_type_ids || station.vehicle_type_ids.includes(type)) &&
      [station.vehicle_capacity, station.vehicle_type_capacity, station.vehicle_types_capacity, station.vehicle_docks_capacity]
        .every(capacity => hasRoomFor(capacity, type)));
    if (!allowedTypes.length) continue;
    // A zone no larger than the station's own area is the station itself: Voi in NRW gives each
    // bay one, with station_parking true. Whether the bay is the only place to stop is the rule of
    // the street around it (25 Oct 2026: Duisburg's 39 bays were all required, in a free-floating area).
    const area = station.station_area ? polygonBounds(polygons(station.station_area as Geometry)) : undefined;
    const candidates = near(station.lat, station.lon);
    // Each zone is tried once for all the station's types: Oslo's five scooter types share its rules.
    const inside = new Map<number, boolean>();
    const contains = (index: number) => {
      let hit = inside.get(index);
      if (hit === undefined) {
        hit = zones[index].parts.some(({ outer, holes, bounds }) => outer !== undefined && boundsContainPoint(bounds, station.lat!, station.lon!) &&
          indexedRingContains(outer, station.lon!, station.lat!) && !holes.some(hole => indexedRingContains(hole, station.lon!, station.lat!)));
        inside.set(index, hit);
      }
      return hit;
    };
    // GBFS rules are ordered: the first matching polygon/rule wins, including holes.
    const mandatory = system.stationParking === true || allowedTypes.every(type => {
      for (const index of candidates) {
        const entry = zones[index];
        const rule = ruleFor(entry.zone.properties?.rules, type);
        if (!rule || !boundsContainPoint(entry.bounds, station.lat!, station.lon!) ||
          (area && boundsWithin(entry.bounds, area))) continue;
        if (contains(index)) return rule.station_parking === true;
      }
      return ruleFor(geofencing.data?.global_rules, type)?.station_parking === true;
    });
    const location = { id: `${system.id}:${station.station_id}`, provider: system.provider,
      name: stationName(station.name, system.city, system.country.toLowerCase()), lat: station.lat, lng: station.lon, mandatory };
    unique.set(location.id, location);
  }
  return [...unique.values()];
}

/** The next time a geofencing zone starts or ends, which changes what normalizeParkingLocations returns. */
export function nextParkingRuleChange(geofencing: ParkingZonesFeed, now = Date.now()): number {
  return (geofencing.data?.geofencing_zones?.features ?? []).flatMap(zone => [zone.properties?.start, zone.properties?.end])
    .map(time => timestamp(time, Infinity)).reduce((next, time) => time > now && time < next ? time : next, Infinity);
}

export function filterReturningParking(locations: ParkingLocation[], status: ParkingStatusFeed): ParkingLocation[] {
  // These are virtual bays. Pony publishes is_installed=false for every bay,
  // while explicitly allowing returns; use the return permission itself.
  const closed = new Set((status.data?.stations ?? [])
    .filter(station => station.is_returning === false || station.is_returning === 0)
    .map(station => station.station_id));
  return locations.filter(location => !closed.has(location.id.slice(location.id.indexOf(':') + 1)));
}
