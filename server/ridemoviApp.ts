import { open } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import areaCatalog from '../data/ridemovi-areas.json';
import { feedFields } from '../src/lib/feedFields';
import { boundsContainPoint, haversineM, polygonContainsPoint } from '../src/lib/geo';
import type { RegionalScooterSystem } from '../src/lib/regionalScooterSystems';
import type { CollectableScooterFeed, SourceVehicles } from '../src/lib/scooterFeeds';
import type { Vehicle } from '../src/lib/types';
import type { BikeType } from '../src/lib/vehicleKinds';
import type { BirdSweepScope } from './birdApp';
import { reportError, reportLoginNeeded, type LoginCause } from './errorReporting';
import { parseRidemoviRules, RidemoviRulesStore, type RidemoviRules } from './ridemoviRules';
import { heldSquare, sweepNearestArea, type NearestMap, type NearestSweep, type Ring, type SweepLimits } from './nearestSweep';
import { SweepCheckpoints } from './sweepCheckpoints';
import { currentCollection, Pacer, SweepProgress } from './sweeps';

const ORIGIN = 'https://api.ridemoviapp.com';
// Scooters, e-bikes and pedal bikes, in one list: on 30 November 2026 the map took the three together, and at Parma's centre
// listed 13 scooters, 9 e-bikes and 6 pedal bikes in one reply of 28. Until then it asked for scooters alone (`escooter`).
// The limit is of the areas and parking places it lists beside them: one of each, but in a town's daily read (ridemoviRules.ts).
const mapPath = (areaLimit: number) => `/bike/nearby?ridingStatus=0&vehicleType=escooter%2Cebike%2Cbike&areaLimit=${areaLimit}`;
// A reply of 30 vehicles is 23 KB. Köln's with its 985 areas was 1.07 MB on 24 December 2026.
const MAX_REPLY_BYTES = 2 * 1024 * 1024, MAX_AREAS_REPLY_BYTES = 4 * 1024 * 1024;
/**
 * RideMovi's `bikeType`s, each a scooter (none) or a bike (docs/bikes-beta.md): Ninebot's SN1 and Okai's SO1 scooters,
 * the E1 e-bike and the pedal bike `25`, whose battery figure is its lock's and whose range is 0. A type not listed
 * is left off the map and counted (ridemoviUnknownTypes); until 30 November 2026 it failed the town's whole sweep.
 */
const VEHICLE_TYPES = new Map<string, BikeType | undefined>([['SN1', undefined], ['SO1', undefined], ['E1', 'ebike'], ['25', 'bike']]);
/**
 * The vehicles of a type not in VEHICLE_TYPES that replies listed, by type, since the cache started
 * (scootradar_ridemovi_unknown_vehicles_total). Each still counts towards what its reply vouches for:
 * RideMovi listed it among the nearest. A type of more than 16 letters, digits, `_` or `-`, or past the
 * first 20, is counted as `other`, so a changed reply cannot grow the metric without end.
 */
export const ridemoviUnknownTypes = new Map<string, number>();
const MAX_UNKNOWN_TYPES = 20;
function countUnknownType(type: string) {
  const label = /^[\w-]{1,16}$/.test(type) && (ridemoviUnknownTypes.has(type) || ridemoviUnknownTypes.size < MAX_UNKNOWN_TYPES) ? type : 'other';
  ridemoviUnknownTypes.set(label, (ridemoviUnknownTypes.get(label) ?? 0) + 1);
  // One event an hour for each type: what it is should be looked at, and added once known (docs/ridemovi-app-map.md).
  reportError(`ridemovi_unknown_type:${label}`, new Error(`RideMovi lists a vehicle of an unknown type, left off the map: ${label}`));
}
export const RIDEMOVI_PAGE = 30;
export const RIDEMOVI_RADIUS_M = 2_000;
const RETRY_MS = 60_000;
// After two production sweeps (68 and 59 reads), the map alone returned an AWS HTML 403,
// while the same session still worked from the Mac and public metadata worked from Netcup.
// The quota is unpublished: keep subsequent sweeps slower and leave the edge a longer cooldown.
const QUERY_INTERVAL_MS = 5_000;
export const RIDEMOVI_FORBIDDEN_RETRY_MS = 15 * 60_000;
export const ridemoviMapRequests = { status: 0 };
interface ClientOptions { sessionPath?: string; fetch?: typeof fetch; now?: () => number; intervalMs?: number; timeoutMs?: number; startHoldMs?: number;
  /** Told once when the session needs an operator: by default, Sentry (reportLoginNeeded). */
  onLoginNeeded?: (cause: LoginCause) => void }
/** A vehicle of RideMovi's map: a standing scooter, or, since 30 November 2026, an e-bike or a pedal bike (vehicle_type). */
export interface RidemoviScooter {
  id: string; lat: number; lng: number; battery: number | null; range_m: number | null;
  /** When a sweep read it (collectRidemoviArea): none in a reply, nor in a checkpoint saved before 24 November 2026. */
  readAt?: number;
  vehicle_type?: BikeType;
}
const object = (value: unknown): Record<string, unknown> | undefined =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
const finite = (value: unknown): value is number => typeof value === 'number' && Number.isFinite(value);

/**
 * The most scooters a reply may list and still vouch for its whole 2 km. RideMovi takes the 30
 * nearest scooters and then leaves out those a rider cannot rent, so a reply short of 30 says
 * nothing beyond its last scooter, unless it is this short: at least 25 of the 30 nearest would
 * have to be left out. On 22 November 2026, of 40 replies from five points in each of eight towns,
 * 34 listed 19 to 29 scooters, and 33 of them left out scooters that other replies showed within
 * its 2 km: Lecce's of 19, ending 527 m away, 52 of them; Bergen's of 26, ending 342 m away, 84.
 * None ever left out one nearer than its own last scooter.
 */
export const RIDEMOVI_SHORT = 5;

/**
 * The nearest vehicles, scooters and bikes, at most 30 and none farther than 2 km (RideMovi's distance). A reply vouches
 * for every vehicle nearer than its last one, and one of RIDEMOVI_SHORT or fewer, or none, for the
 * whole 2 km. On 5 November 2026 a scooter 1,990 m from the point asked was listed and at 2,010 m it
 * was not, and a point with no scooter within 2 km got `showNearbyBikes: false` and an empty list, as
 * one far outside the city did. That empty reply had failed every sweep since about 09:30 UTC:
 * Dresden's eastern edge had no scooter left within 2 km of it (SCOOTRADAR-CACHE-69). From then until
 * 22 November any reply short of 30 vouched for the whole 2 km. Replayed on Dresden's 641 scooters of
 * that morning, with one in 21 more left out, a sweep from no earlier positions missed 189 of them;
 * one planned from where they stood, as the cache's are, missed none, but a scooter left where none
 * stood before could be missed.
 *
 * A reply lists the nearest scooters of every RideMovi town, not only the one asked about: on 22
 * November 2026 one on the edge between Dortmund's area and Bochum's listed 18 of Dortmund's and 10 of
 * Bochum's. Each counts towards what the reply vouches for; a town publishes those in its outline.
 */
export function parseRidemoviReply(payload: unknown, lat: number, lng: number) {
  feedFields.noteReply('ridemovi/vehicles', payload);
  const envelope = object(payload), data = object(envelope?.data), bikes = data?.nearbyBikes;
  // Hidden with an empty list is RideMovi's answer where no scooter is within its radius.
  const none = data?.showNearbyBikes === false && Array.isArray(bikes) && !bikes.length;
  if (envelope?.code !== 1000 || !Array.isArray(bikes) || bikes.length > RIDEMOVI_PAGE ||
    !none && (data?.showNearbyBikes !== true || !bikes.length)) throw new Error('RideMovi map cannot establish nearby coverage');
  const scooters: RidemoviScooter[] = [], ids = new Set<number>();
  let farthest = 0;
  for (const entry of bikes) {
    const bike = object(entry);
    if (!bike || !Number.isSafeInteger(bike.id) || (bike.id as number) <= 0 ||
      !finite(bike.lat) || !finite(bike.lon) || Math.abs(bike.lat) > 85 || Math.abs(bike.lon) > 180 ||
      !finite(bike.distance) || bike.distance < 0 ||
      !(typeof bike.bikeType === 'string' && bike.bikeType || Number.isSafeInteger(bike.bikeType)) ||
      !Number.isSafeInteger(bike.cityId) || (bike.cityId as number) <= 0) {
      throw new Error('Invalid RideMovi vehicle');
    }
    if (ids.has(bike.id as number)) throw new Error('RideMovi map repeats a scooter');
    ids.add(bike.id as number);
    const measured = haversineM(lat, lng, bike.lat, bike.lon);
    if (Math.abs(measured - bike.distance) > 2 + bike.distance * 0.006) throw new Error('RideMovi distances disagree with its positions');
    if (bike.distance + 0.5 < farthest) throw new Error('RideMovi map is not nearest first');
    farthest = Math.max(farthest, bike.distance);
    // Another rider's: since 26 December 2026 the list has had some, seldom. It still tells how far the reply reaches.
    if (bike.reserved === true) continue;
    if (!VEHICLE_TYPES.has(String(bike.bikeType))) { countUnknownType(String(bike.bikeType)); continue; }
    // A pedal bike's charge is its lock's, and its range 0: it has neither. An e-bike's are its own, as a scooter's.
    const type = VEHICLE_TYPES.get(String(bike.bikeType)), pedal = type === 'bike';
    const battery = object(bike.bikePowerBatteryStatus)?.soc, range = bike.estimatedTravelDistanceInKM;
    scooters.push({ id: String(bike.id), lat: bike.lat, lng: bike.lon,
      battery: !pedal && finite(battery) && battery >= 0 && battery <= 100 ? Math.round(battery) : null,
      range_m: !pedal && finite(range) && range >= 0 && range <= 200 ? Math.round(range * 1000) : null, ...type && { vehicle_type: type } });
  }
  // Distances differ from haversine by about 0.3%: keep a margin. A pile within 5 m vouches for nothing:
  // the sweep asks closer in, and keeps what it saw there (sweepNearestArea's piles).
  const reach = bikes.length <= RIDEMOVI_SHORT ? RIDEMOVI_RADIUS_M : Math.min(farthest, RIDEMOVI_RADIUS_M);
  return { scooters, completeM: Math.max(0, reach * 0.99 - 5) };
}

async function jsonBody(response: Response, maxBytes: number): Promise<unknown> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('RideMovi returned an empty response');
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) throw new Error();
      chunks.push(value);
    }
  } catch {
    await reader.cancel().catch(() => undefined);
    throw new Error('RideMovi response was cut off or exceeded the size limit');
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new Error('RideMovi returned invalid JSON'); }
}

/** Only map reads. Login is an operator action; no OTP, payment or ride endpoint is called. */
export class RidemoviClient {
  private readonly sessionPath: string;
  private readonly fetch: typeof fetch;
  private readonly now: () => number;
  private readonly pace: Pacer;
  private readonly timeoutMs: number;
  private blockedUntil = 0;
  private rejectedToken?: string;
  private readonly onLoginNeeded: (cause: LoginCause) => void;
  /** Whether the session file was last found unreadable, told once until it is read again. */
  private unreadable = false;

  constructor(options: ClientOptions = {}) {
    this.sessionPath = options.sessionPath ?? process.env.RIDEMOVI_SESSION_PATH ??
      join(dirname(process.env.SCOOTER_SNAPSHOT_PATH ?? '/data/scooters.json'), 'ridemovi-session.json');
    this.fetch = options.fetch ?? fetch;
    this.now = options.now ?? Date.now;
    this.pace = new Pacer(options.intervalMs ?? QUERY_INTERVAL_MS, this.now, this.now() + (options.startHoldMs ?? 0));
    this.timeoutMs = options.timeoutMs ?? 20_000;
    this.onLoginNeeded = options.onLoginNeeded ?? (cause => reportLoginNeeded('RideMovi', cause));
  }

  private async token(): Promise<string> {
    try {
      const file = await open(this.sessionPath, 'r');
      try {
        const stat = await file.stat();
        if (!stat.isFile() || stat.size > 4_096 || (stat.mode & 0o077)) throw new Error();
        const session = object(JSON.parse(await file.readFile('utf8')));
        if (session?.version !== 1 || typeof session.token !== 'string' || !/^[a-fA-F0-9]{32}$/.test(session.token)) throw new Error();
        this.unreadable = false;
        return session.token;
      } finally { await file.close(); }
    } catch {
      if (!this.unreadable) {
        this.unreadable = true;
        console.warn(JSON.stringify({ event: 'ridemovi_session_unreadable' }));
        this.onLoginNeeded({ reason: 'SessionUnreadable', phrase: 'its session file is missing, invalid or not private (0600)' });
      }
      throw new Error('RideMovi session is missing, invalid or not private (0600)');
    }
  }

  /**
   * RideMovi refused the token: it is not sent again, and the operator is told once (docs/ridemovi-app-map.md,
   * Login). Every town is read with it, so all of them stop until a fresh login replaces the file.
   */
  private reject(token: string, answer: string) {
    if (token === this.rejectedToken) return;
    this.rejectedToken = token;
    console.warn(JSON.stringify({ event: 'ridemovi_session_rejected', answer }));
    this.onLoginNeeded({ reason: 'TokenRefused', phrase: `its token was refused (${answer}); log in again` });
  }

  /**
   * The map around a point. With a limit of areas, also what it says of the town's rules: none when their lists cannot be
   * read, which is told and costs the sweep no vehicle.
   */
  async nearest(lat: number, lng: number, areaLimit = 1): Promise<ReturnType<typeof parseRidemoviReply> & { rules?: RidemoviRules }> {
    if (!finite(lat) || !finite(lng) ||
      Math.abs(lat) > 85 || Math.abs(lng) > 180) throw new Error('Invalid RideMovi map location');
    if (this.now() < this.blockedUntil) throw new Error('RideMovi requests are temporarily held');
    await this.pace.turn();
    if (this.now() < this.blockedUntil) throw new Error('RideMovi requests are temporarily held');
    // Reload each time: replacing an expired login recovers without restarting the cache.
    const token = await this.token();
    if (token === this.rejectedToken) throw new Error('RideMovi session needs a new operator login');
    ridemoviMapRequests.status++;
    let response: Response;
    try {
      response = await this.fetch(ORIGIN + mapPath(areaLimit), { redirect: 'error', signal: AbortSignal.timeout(this.timeoutMs),
        headers: { Authorization: `Bearer ${token}`, AppVersion: '5.2.0', Accept: 'application/json',
          'X-Vivi-Latitude': String(lat), 'X-Vivi-Longitude': String(lng) } });
    } catch {
      this.blockedUntil = this.now() + RETRY_MS;
      throw new Error('RideMovi request failed or timed out');
    }
    if (!response.ok) {
      await response.body?.cancel();
      // A generic 403 can come from an HTTP protection layer; it does not prove an expired login.
      if (response.status === 401) this.reject(token, 'HTTP 401');
      const retry = response.headers.get('retry-after');
      const minimum = response.status === 403 ? RIDEMOVI_FORBIDDEN_RETRY_MS : RETRY_MS;
      const delay = retry && /^\d+$/.test(retry) ? Number(retry) * 1000 : retry ? Date.parse(retry) - this.now() : minimum;
      this.blockedUntil = this.now() + Math.max(minimum, Math.min(3_600_000, delay || minimum));
      throw new Error(`RideMovi map HTTP ${response.status}`);
    }
    const payload = await jsonBody(response, areaLimit > 1 ? MAX_AREAS_REPLY_BYTES : MAX_REPLY_BYTES);
    if (object(payload)?.code === 15000) {
      this.reject(token, 'code 15000');
      throw new Error('RideMovi session needs a new operator login');
    }
    let map: ReturnType<typeof parseRidemoviReply>;
    try { map = parseRidemoviReply(payload, lat, lng); }
    catch (error) { this.blockedUntil = this.now() + RETRY_MS; throw error; }
    if (areaLimit <= 1) return map;
    try { return { ...map, rules: parseRidemoviRules(payload, lat, lng) }; }
    catch (error) { reportError('ridemovi_rules_unread', error); return map; }
  }
}

// A first cell's middle reaches its corners: half its 2.5 km diagonal is 1.77 km, within the 1.975 km a reply vouches for.
const MAP: NearestMap = { name: 'RideMovi', page: RIDEMOVI_PAGE, reachM: RIDEMOVI_RADIUS_M, cellM: 2_500 };
const AREAS = new Map(areaCatalog.areas.map(area => [area.id, area.rings as Ring[]]));
// Twelve requests a minute are shared by two sweeps at a time. Köln's first, from no earlier positions on 22 November
// 2026, took 286 requests and 49 minutes, most of them beside München's 237; a failed sweep keeps none of its scooters.
const LIMITS: SweepLimits = { requests: 600, milliseconds: 90 * 60_000, retryMs: 3_000 };
type Position = { lat: number; lng: number };
// A deploy's new cache waits two minutes before its first request, so that it does not double the pace.
const RIDEMOVI_START_HOLD_MS = 120_000;

/** A scooter as a checkpoint saved it, read back, with when it was read: none in one saved before 24 November 2026. */
const savedScooter = (value: unknown): value is RidemoviScooter => {
  const entry = object(value);
  return typeof entry?.id === 'string' && (entry.readAt === undefined || finite(entry.readAt)) && finite(entry.lat) && finite(entry.lng) &&
    (entry.battery === null || finite(entry.battery)) && (entry.range_m === null || finite(entry.range_m)) &&
    (entry.vehicle_type === undefined || entry.vehicle_type === 'ebike' || entry.vehicle_type === 'bike');
};
/**
 * Each town's sweep under way, saved after each reply as `tmp/ridemovi-sweep.<town>.tmp`, from which the
 * town's next sweep goes on after a deploy (SweepCheckpoints). On 22 November 2026 the first sweeps of
 * Köln, München and Bergen took 49, 42 and 27 minutes, and the cache was deployed about every 40. Each
 * scooter keeps when it was read, so a sweep resumed shows it as old as it is.
 */
export class RidemoviSweepCheckpoints extends SweepCheckpoints<RidemoviScooter> {
  constructor(options: { directory?: string; startHoldMs?: number } = {}) { super({ ...options, map: 'ridemovi', scooter: savedScooter }); }
}

/**
 * A complete sweep of the town's outline (sweepNearestArea), planned from where its scooters and bikes last stood:
 * since 30 November 2026 a reply's 30 count both, so a plan from the scooters alone would ask too far apart.
 * Given checkpoints, the cache's, a sweep a deploy stopped goes on where it stood, from its start.
 *
 * Each scooter is as old as the reply that last listed it, not as the sweep's start (sweepRead, as Bird's):
 * a sweep may take longer than the 15 minutes a position is shown. Until 24 November 2026 a whole sweep was
 * as old as its start, and 27 of 106 in the 48 hours before took longer (Köln's all 12, up to 49 minutes):
 * once one ended its every scooter stood faded, and a town watched through it would have read "expired" (week
 * review of 24 November 2026, C1).
 *
 * Given the towns' rules, the cache's, a sweep from its start on gathers its town's no-riding and no-parking areas and
 * parking places once a day, in the replies it asks for anyway (ridemoviRules.ts).
 */
export async function collectRidemoviArea(system: RegionalScooterSystem, previous: readonly Position[],
  api: Pick<RidemoviClient, 'nearest'>, limits = LIMITS, checkpoints?: RidemoviSweepCheckpoints,
  rules?: RidemoviRulesStore): Promise<SourceVehicles> {
  const rings = system.ridemoviAppArea ? AREAS.get(system.ridemoviAppArea) : undefined;
  if (!rings || system.provider !== 'ridemovi') throw new Error('Not a RideMovi app map area');
  const scope = currentCollection() as BirdSweepScope | undefined;
  // When the last reply came, and each scooter's (readAt): when the sweep ends, those of its last 15 minutes show live,
  // the others faded.
  let lastReadAt: number | undefined;
  const resume = await checkpoints?.resumable(system.id, limits);
  // One that goes on from a checkpoint has not the areas of the replies before it: the next sweep reads them.
  const gathered = resume ? undefined : await rules?.begin(system.id);
  const reading = { nearest: async (lat: number, lng: number) => {
    const reply = gathered ? await api.nearest(lat, lng, gathered.limit(lat, lng)) : await api.nearest(lat, lng);
    gathered?.add(lat, lng, reply.rules);
    const readAt = Date.now();
    lastReadAt = readAt;
    return { ...reply, scooters: reply.scooters.map(scooter => ({ ...scooter, readAt })) };
  } };
  // Each part the sweep reports lists every scooter found so far: whether one stands in the town is worked out once
  // for each time it was read. A profile of 2 minutes on 25 December 2026, a town being swept, had the main thread at it
  // for 0.36 of the 7.7 seconds it worked.
  const inTown = new WeakMap<RidemoviScooter, boolean>();
  const standsInTown = (scooter: RidemoviScooter): boolean => {
    let inside = inTown.get(scooter);
    if (inside === undefined) {
      inside = boundsContainPoint(system.bounds, scooter.lat, scooter.lng) &&
        rings.some(ring => polygonContainsPoint(ring, scooter.lat, scooter.lng));
      inTown.set(scooter, inside);
    }
    return inside;
  };
  const published = (scooters: Iterable<RidemoviScooter>): Vehicle[] => {
    const vehicles: Vehicle[] = [], at: Record<string, number> = {};
    for (const scooter of scooters) {
      if (!standsInTown(scooter)) continue;
      const vehicle_id = `ridemovi:${scooter.id}`;
      vehicles.push({ provider: 'ridemovi', vehicle_id, lat: scooter.lat, lng: scooter.lng,
        battery: scooter.battery, range_m: scooter.range_m, deep_link: null, distance_m: null,
        ...scooter.vehicle_type && { vehicle_type: scooter.vehicle_type } });
      if (scooter.readAt !== undefined) at[vehicle_id] = scooter.readAt;
    }
    if (lastReadAt !== undefined) scope?.sweepRead?.({ lastAt: lastReadAt, at });
    return vehicles;
  };
  const found = new Map<string, RidemoviScooter>();
  const progress = new SweepProgress(() => published(found.values()));
  if (resume) {
    // The map shows at once what the stopped sweep had found, and where, each scooter as old as its read, or as that
    // sweep's start in a checkpoint saved without read times.
    scope?.sweepStarted?.(resume.startedAt);
    for (const seen of resume.scooters) {
      found.set(seen.id, seen);
      if (seen.readAt !== undefined) lastReadAt = Math.max(lastReadAt ?? resume.startedAt, seen.readAt);
    }
    progress.done(...resume.discs.map(({ lat, lng, r }) => heldSquare(lat, lng, r)));
  }
  const checkpoint = checkpoints?.track(system.id);
  let sweep: NearestSweep<RidemoviScooter>;
  try {
    sweep = await sweepNearestArea(MAP, reading, rings, previous, limits, found,
      (part, state) => {
        progress.done(part);
        checkpoint?.save(state, [...found.values()]);
      }, resume);
  } catch (error) {
    if (gathered) rules!.failed(system.id);
    throw error;
  } finally { await checkpoint?.end(); }
  // Empty replies cover their radius, so a map hidden everywhere would read as an empty city.
  if (!found.size) throw new Error('RideMovi sweep found no scooter anywhere');
  // A pile, scooters within metres of each other with nothing else listed, keeps the scooters seen there,
  // as Bird's and BinBin's do: more would take 30 scooters, rentable or not, within those metres.
  const bikes = sweep.scooters.filter(scooter => scooter.vehicle_type).length;
  console.log(JSON.stringify({ event: 'ridemovi_sweep', system: system.id, scooters: sweep.scooters.length - bikes, bikes,
    requests: sweep.requests, planned: sweep.planned, piles: sweep.piles,
    ...resume ? { resumed: true, resumedRequests: resume.requests } : {}, seconds: Math.round((Date.now() - sweep.startedAt) / 1000) }));
  if (gathered) await rules!.finish(system, gathered);
  return { observedAt: sweep.startedAt, stale: false, vehicles: published(sweep.scooters) };
}

let scriptClient: RidemoviClient | undefined;
export const collectRidemoviRegion = (system: RegionalScooterSystem) => collectRidemoviArea(system, [], scriptClient ??= new RidemoviClient());
const client = new RidemoviClient({ startHoldMs: RIDEMOVI_START_HOLD_MS });
/** The cache's sweeps' checkpoints, read once its client's start hold is over. Scripts' sweeps keep none. */
const sweepCheckpoints = new RidemoviSweepCheckpoints({ startHoldMs: RIDEMOVI_START_HOLD_MS });
/** The towns' no-riding and no-parking areas and parking places, as the cache's sweeps read them. */
export const ridemoviRules = new RidemoviRulesStore();
/** Each town's sweep is planned from the positions the cache last published for it, and resumed after a deploy. */
export function withRidemoviAppCollectors(feeds: CollectableScooterFeed[], systems: readonly RegionalScooterSystem[],
  previous: (feedId: string) => readonly Position[] | undefined, api: Pick<RidemoviClient, 'nearest'> = client,
  checkpoints = sweepCheckpoints, rules = ridemoviRules) {
  const regions = new Map(systems.filter(system => system.ridemoviAppArea).map(system => [system.id, system]));
  return feeds.map(feed => {
    const system = regions.get(feed.id.slice(feed.id.indexOf(':') + 1));
    return system ? { ...feed, watchMs: 2 * 60_000, paced: true, zoneSource: { read: () => rules.zones(system.id) },
      collect: () => collectRidemoviArea(system, previous(feed.id) ?? [], api, undefined, checkpoints, rules) } : feed;
  });
}
