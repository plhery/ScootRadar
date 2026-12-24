import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { boundsContainPoint, boundsIntersect, haversineM, polygonContainsPoint } from '../src/lib/geo';
import { stationName, type ParkingSnapshot } from '../src/lib/parking';
import type { RegionalScooterSystem } from '../src/lib/regionalScooterSystems';
import type { ParkingLocation } from '../src/lib/types';
import { simplifyRing, storedZone, type StoredZone } from '../src/lib/zones';
import { saveAtomically } from './snapshotFile';

/**
 * RideMovi's map lists, beside the vehicles near a point, the areas around it where none may be ridden or left, and the
 * nearest places to leave one (docs/ridemovi-app-map.md, "Areas and parking places"). They change by the month and not
 * by the minute, so a town's are read once a day, in the replies its sweep asks for anyway: with `areaLimit=1`, as the
 * other sweeps ask, a reply lists one of each.
 */
export const RIDEMOVI_RULES_REFRESH_MS = 20 * 3600_000; // A town nobody watches is swept at the same minute each day: less than 24 h after its last sweep ended.
/** After a sweep that failed while it asked for them, or left them incomplete, the town's next ones ask for the vehicles alone. */
export const RIDEMOVI_RULES_RETRY_MS = 6 * 3600_000;
/** A parking place no reply reached for this long goes: RideMovi may have removed it. */
export const RIDEMOVI_SPOT_UNSEEN_MS = 14 * 24 * 3600_000;
/** Past this, a town's areas and places read before are unknown again: its sweeps have failed for days. */
export const RIDEMOVI_RULES_MAX_AGE_MS = 3 * 24 * 3600_000;
/**
 * With this limit a reply lists every area whose middle is within 10 km: 985 around Köln's centre on 24 December 2026,
 * in 1.07 MB, the farthest 9,961 m away. They come in no order, so with a lower one the areas left out may be any, and a
 * list as long as the limit is not taken for the whole.
 */
export const RIDEMOVI_ALL_AREAS = 2000;
/** The parking places a reply lists at most, the nearest, whatever its limit. */
export const RIDEMOVI_SPOTS = 30;
/** A sweep's points this near one that asked for every area ask for the parking places alone. */
const AREAS_STEP_M = 5_000;
/** How far the places of a reply that lists fewer than RIDEMOVI_SPOTS are taken to reach: as far as its vehicles do. */
const SPOTS_RADIUS_M = 2_000;

type Kind = 'noRide' | 'noParking';
interface Area { id: string; kind: Kind; polygons: [number, number][][][] }
interface Spot { id: string; lat: number; lng: number; name: string | null }
/** What one reply says of a town's rules, for scooters. */
export interface RidemoviRules { areas: Area[]; spots: Spot[]; spotsReachM: number }
/** `seenAt`: when a read last listed each kept parking place that the last one didn't. */
interface TownRules { readAt: number; zones: StoredZone[]; spots: ParkingLocation[]; seenAt?: Record<string, number> }

const object = (value: unknown): Record<string, unknown> | undefined =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);
/** Whether an area or a place is for scooters: `ALL`, or a list that names them. Ten of Lecce's no-parking areas are its e-bikes'. */
const forScooters = (type: unknown) => typeof type === 'string' && type.split(',').some(name => name === 'ALL' || name === 'escooter');

function polygonsOf(fence: unknown): Area['polygons'] {
  const shape = object(fence);
  const parts: unknown[] = !Array.isArray(shape?.coordinates) ? [] : shape.type === 'Polygon' ? [shape.coordinates]
    : shape.type === 'MultiPolygon' ? shape.coordinates : [];
  return parts.flatMap(part => {
    if (!Array.isArray(part)) return [];
    const [outer, ...holes] = part.map(ring => simplifyRing(ring));
    return outer ? [[outer, ...holes.filter(hole => hole !== null)]] : [];
  });
}

/**
 * The areas and parking places of a reply that count for scooters. An area switched off (`disabled`) is left out, and so
 * are the slow ones, whose speed RideMovi leaves empty. Throws when the reply no longer has their lists, or cut one short,
 * so that a changed reply is not read as a town without rules, nor a part of its areas as all.
 */
export function parseRidemoviRules(payload: unknown, lat: number, lng: number): RidemoviRules {
  const data = object(object(payload)?.data);
  const list = (name: string, shown: string): Record<string, unknown>[] => {
    const entries = data?.[name];
    if (Array.isArray(entries) && entries.length >= RIDEMOVI_ALL_AREAS) throw new Error(`RideMovi's map may have cut its list of ${name}`);
    if (Array.isArray(entries)) return entries.map(object).filter(entry => entry !== undefined);
    if (data?.[shown] === false) return [];
    throw new Error(`RideMovi's map has no list of ${name}`);
  };
  const areas = ([['noRide', 'nearbyNoRidingAreas', 'showNearbyNoRidingArea'],
    ['noParking', 'nearbyNoParkingAreas', 'showNearbyNoParkingArea']] as const).flatMap(([kind, name, shown]) =>
    list(name, shown).flatMap((area): Area[] => {
      if (!Number.isSafeInteger(area.id) || !forScooters(area.vehicleType) || area.disabled === true) return [];
      const polygons = polygonsOf(area.fence);
      return polygons.length ? [{ id: `${kind}-${area.id}`, kind, polygons }] : [];
    }));
  const places = list('nearbyParking', 'showNearbyParking').filter(place => finite(place.lat) && finite(place.lon));
  return {
    areas,
    spots: places.filter(place => Number.isSafeInteger(place.id) && forScooters(place.vehicleType)).map(place => ({ id: String(place.id),
      lat: place.lat as number, lng: place.lon as number, name: typeof place.name === 'string' ? place.name : null })),
    spotsReachM: places.length < RIDEMOVI_SPOTS ? SPOTS_RADIUS_M
      : Math.max(...places.map(place => haversineM(lat, lng, place.lat as number, place.lon as number))),
  };
}

/** What a sweep's replies say of its town's rules, as they come. */
export class RidemoviRulesRead {
  private readonly wide: { lat: number; lng: number }[] = [];
  private readonly replies: { lat: number; lng: number; reachM: number }[] = [];
  readonly areas = new Map<string, Area>();
  readonly spots = new Map<string, Spot>();
  /** Whether every reply's lists were read. */
  complete = true;

  /**
   * How many areas the sweep's next point asks for: all of them, where no point within 5 km did. A sweep's points are
   * within 2 km of any place of the town, so each of its areas is then within 7 km of one that asked for all.
   */
  limit(lat: number, lng: number): number {
    if (this.wide.some(point => haversineM(point.lat, point.lng, lat, lng) <= AREAS_STEP_M)) return RIDEMOVI_SPOTS;
    this.wide.push({ lat, lng });
    return RIDEMOVI_ALL_AREAS;
  }

  add(lat: number, lng: number, rules: RidemoviRules | undefined) {
    if (!rules) { this.complete = false; return; }
    for (const area of rules.areas) this.areas.set(area.id, area);
    for (const spot of rules.spots) this.spots.set(spot.id, spot);
    this.replies.push({ lat, lng, reachM: rules.spotsReachM });
  }

  /** Whether a reply would have listed a place there. */
  reached = (spot: { lat: number; lng: number }) =>
    this.replies.some(reply => haversineM(reply.lat, reply.lng, spot.lat, spot.lng) < reply.reachM);
}

const covers = (zone: StoredZone, lat: number, lng: number) => boundsContainPoint(zone.bounds, lat, lng) &&
  zone.polygons.some(([outer, ...holes]) => polygonContainsPoint(outer, lat, lng) && !holes.some(hole => polygonContainsPoint(hole, lat, lng)));

const savedTown = (value: unknown): value is TownRules => {
  const town = object(value);
  return finite(town?.readAt) && Array.isArray(town.zones) && Array.isArray(town.spots);
};

/**
 * Each town's no-riding and no-parking areas and its parking places, as its last daily read left them, kept beside the
 * snapshot so that a deploy does not forget them.
 */
export class RidemoviRulesStore {
  private readonly path: string;
  private readonly now: () => number;
  private towns?: Promise<Map<string, TownRules>>;
  private saving = Promise.resolve();
  private readonly heldUntil = new Map<string, number>();

  constructor(options: { path?: string; now?: () => number } = {}) {
    this.path = options.path ?? join(dirname(process.env.SCOOTER_SNAPSHOT_PATH ?? '/data/scooters.json'), 'ridemovi-rules.json');
    this.now = options.now ?? Date.now;
  }

  /** None kept, or a file that cannot be read, leaves every town to be read by its next sweep. */
  private load() {
    return this.towns ??= readFile(this.path, 'utf8').then(text => {
      const saved = object(object(JSON.parse(text))?.towns) ?? {};
      return new Map(Object.entries(saved).filter((entry): entry is [string, TownRules] => savedTown(entry[1])));
    }).catch(() => new Map<string, TownRules>());
  }

  /** What to gather the town's rules in, for a sweep that starts when they are due: none otherwise. */
  async begin(system: string): Promise<RidemoviRulesRead | undefined> {
    const town = (await this.load()).get(system);
    if (this.now() < (this.heldUntil.get(system) ?? 0)) return undefined;
    return !town || this.now() - town.readAt >= RIDEMOVI_RULES_REFRESH_MS ? new RidemoviRulesRead() : undefined;
  }

  /** A sweep that gathered the town's rules ended without them: a long list may be what failed it, and the vehicles come first. */
  failed(system: string) { this.heldUntil.set(system, this.now() + RIDEMOVI_RULES_RETRY_MS); }

  /**
   * The rules a finished sweep gathered, in place of the town's last ones. Its areas are all it listed. A parking place it
   * did not list is kept if no reply reached there, as a reply lists 30 at most, for two weeks.
   */
  async finish(system: RegionalScooterSystem, read: RidemoviRulesRead): Promise<void> {
    if (!read.complete) return this.failed(system.id);
    const towns = await this.load(), last = towns.get(system.id);
    const zones = [...read.areas.values()].map(({ id, kind, polygons }) =>
      storedZone({ id: `${system.id}:${id}`, provider: system.provider, kind, polygons })).filter(zone => boundsIntersect(zone.bounds, system.bounds));
    const mandatory = (lat: number, lng: number) => zones.some(zone => zone.kind === 'noParking' && covers(zone, lat, lng));
    const spots = [...read.spots.values()].filter(spot => boundsContainPoint(system.bounds, spot.lat, spot.lng)).map(({ id, lat, lng, name }) =>
      ({ id: `${system.id}:${id}`, provider: system.provider, name: stationName(name, system.city, system.country.toLowerCase()), lat, lng,
        mandatory: mandatory(lat, lng) }));
    const listed = new Set(spots.map(spot => spot.id));
    const seenAt = (spot: ParkingLocation) => last?.seenAt?.[spot.id] ?? last?.readAt ?? 0;
    const kept = (last?.spots ?? []).filter(spot => !listed.has(spot.id) && !read.reached(spot) && this.now() - seenAt(spot) < RIDEMOVI_SPOT_UNSEEN_MS)
      .map(spot => ({ ...spot, mandatory: mandatory(spot.lat, spot.lng) }));
    towns.set(system.id, { readAt: this.now(), zones, spots: [...spots, ...kept], seenAt: Object.fromEntries(kept.map(spot => [spot.id, seenAt(spot)])) });
    console.log(JSON.stringify({ event: 'ridemovi_rules', system: system.id, noRide: zones.filter(zone => zone.kind === 'noRide').length,
      noParking: zones.filter(zone => zone.kind === 'noParking').length, points: zones.reduce((sum, zone) => sum + zone.points, 0),
      spots: spots.length, keptSpots: kept.length }));
    await this.save(towns);
  }

  private save(towns: ReadonlyMap<string, TownRules>) {
    const directory = join(dirname(this.path), 'tmp');
    return this.saving = this.saving.then(async () => {
      await mkdir(directory, { recursive: true });
      await saveAtomically(this.path, directory, 'ridemovi-rules', path => writeFile(path, JSON.stringify({ towns: Object.fromEntries(towns) })));
    }).catch(error => console.warn(JSON.stringify({ event: 'ridemovi_rules_save_failed', error: error instanceof Error ? error.message : String(error) })));
  }

  private async current(system: string): Promise<TownRules | undefined> {
    const town = (await this.load()).get(system);
    return town && this.now() - town.readAt < RIDEMOVI_RULES_MAX_AGE_MS ? town : undefined;
  }

  /** The town's areas for the map's zones. Until its first read they are unknown, not absent, and the map says so. */
  async zones(system: string): Promise<StoredZone[]> {
    const town = await this.current(system);
    if (!town) throw new Error(`RideMovi's areas of ${system} are not read yet`);
    return town.zones;
  }

  /** The town's parking places, none where RideMovi lists none. They stand until the next daily read, not only as long as a sweep's scooters. */
  async parking(system: string): Promise<ParkingSnapshot | undefined> {
    const town = await this.current(system);
    return town?.spots.length ? { locations: town.spots, observedAt: town.readAt, stale: false, until: town.readAt + RIDEMOVI_RULES_MAX_AGE_MS } : undefined;
  }
}
