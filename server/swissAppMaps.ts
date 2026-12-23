import type { ProviderKey } from '../src/generated/providers';
import { VEHICLE_MAX_AGE_MS } from '../src/lib/dataFreshness';
import { standbyNationalFeed } from '../src/lib/feedCoverage';
import { statusAge } from '../src/lib/feedValidation';
import { boundsCenter, haversineM, pairWithin } from '../src/lib/geo';
import { withListedPricing } from '../src/lib/listedPrices';
import type { RegionalScooterSystem } from '../src/lib/regionalScooterSystems';
import type { CollectableScooterFeed, SourceVehicles } from '../src/lib/scooterFeeds';
import type { FeedSnapshot } from '../src/lib/scooterSnapshots';
import type { Vehicle } from '../src/lib/types';
import { collectBoltRegion } from './boltApp';
import { collectDottRegion } from './dottApp';
import { reportError } from './errorReporting';
import type { CollectionView } from './feedScheduler';
import { LIME_STANDBY_INTERVAL_MS } from './limeAreas';
import { nearestFirst, SweepProgress } from './sweeps';
import { collectVoiRegion } from './voiApp';

/**
 * Bolt's, Voi's and Dott's Swiss scooters stand where their rider maps put them now, priced and
 * linked from sharedmobility.ch's national feeds. Bolt's, Voi's and Dott's bikes, which their rider maps list too, take
 * a national bike's attributes alone (mergeAppMap), and none where the national feed lists none. The national platform publishes Bolt and Dott about
 * every six minutes and Voi every eight, so a map of Zürich could be seven minutes old; the rider
 * maps answer with each scooter's last report. Their positions are the national feeds' where a scooter
 * stands still: on 28 October 2026, 933 of Bolt's 955 Zürich scooters were within 5 m of one there,
 * and 731 of Dott's 756 within 15 m.
 *
 * The national feeds keep their ids, towns, zones and alerts. Each collection reads both: a scooter
 * of the rider map takes the price, range and rental links of the national one standing on it, and
 * its battery when the rider map has none (Dott's). One the national feed has yet to see where it
 * stands takes the price of the nearest that it has. The national feed is refused while its time is
 * over 15 minutes old, for hours at a stretch: meanwhile the scooters that stand where they stood when
 * it last answered keep what it gave them, and the others take a price alone (withNational). Until it
 * has answered since the cache started, that is what the feed's record from before the restart says,
 * and without one the price listed for the system (data/listed-prices.json). The national feed alone
 * stands while a rider map fails.
 */
interface SwissAppMap {
  provider: Extract<ProviderKey, 'bolt' | 'voi' | 'dott'>;
  /** Where the rider map is read from, whose scheduler slots the feed takes (feedScheduler.ts). */
  host: string;
  /** Read in turn, the nearest to where people look first; their scooters have the feed's ids. */
  areas: RegionalScooterSystem[];
}

const BOLT_MAP_URL = 'https://user.live.boltsvc.net/micromobility/search/getVehicles/v2';
const VOI_MAP_URL = 'https://api.voiapp.io/v2/rides/vehicles';
const DOTT_MAP_URL = 'https://rider.api.ridedott.com/ridedott.rider.v1.Vehicles/WatchAvailableVehicles';

const area = (id: string, provider: SwissAppMap['provider'], city: string, [south, west, north, east]: readonly number[],
  keys: Partial<RegionalScooterSystem>): RegionalScooterSystem => {
  const bounds = { south, west, north, east };
  return { id, country: 'CH', provider, city, center: boundsCenter(bounds), bounds,
    discoveryUrl: provider === 'bolt' ? BOLT_MAP_URL : provider === 'voi' ? VOI_MAP_URL : DOTT_MAP_URL, ...keys };
};
const bolt = (id: string, city: string, center: [number, number], bounds: readonly number[], categories: string[]): SwissAppMap =>
  ({ provider: 'bolt', host: new URL(BOLT_MAP_URL).hostname, areas: [{ ...area(id, 'bolt', city, bounds,
    { boltAppCity: city, boltAppCategories: categories }), center }] });
const dott = (id: string, city: string, bounds: readonly number[], region: string): SwissAppMap =>
  ({ provider: 'dott', host: new URL(DOTT_MAP_URL).hostname, areas: [area(id, 'dott', city, bounds, { dottAppRegion: region })] });
const voiZone = (city: string, bounds: readonly number[], zone: string) =>
  area('voiscooters.com', 'voi', city, bounds, { voiAppZone: zone });

/**
 * The national feeds read from rider maps, by the national system's id, with the scooters' extent on
 * 28 October 2026 and some margin. Bolt answers with a whole market from its centre, which its
 * categories tell apart (boltApp.ts); Dott streams the scooters within a box, which its region keeps
 * to the town's. Voi's national feed is its eight Swiss zones, of system_regions; Nyon's, 401, has
 * no scooters.
 */
const SWISS_APP_MAPS: ReadonlyMap<string, SwissAppMap> = new Map([
  // Zürich's market reaches Wädenswil and Richterswil; category 1166 holds its CHF 0.48 a minute scooters.
  ['bolt_zurich', bolt('bolt_zurich', 'Zürich', [47.3769, 8.5417], [47.14, 8.32, 47.51, 8.75], ['735', '1166', '1212'])],
  ['bolt_basel', bolt('bolt_basel', 'Basel', [47.5596, 7.5886], [47.47, 7.52, 47.62, 7.67], ['899'])],
  ['voiscooters.com', { provider: 'voi', host: new URL(VOI_MAP_URL).hostname, areas: [
    voiZone('Zürich', [47.30, 8.41, 47.49, 8.63], '194'),
    voiZone('Winterthur', [47.45, 8.65, 47.55, 8.81], '128'),
    voiZone('Basel', [47.48, 7.50, 47.62, 7.69], '206'),
    voiZone('Bern', [46.90, 7.32, 47.01, 7.55], '222'),
    voiZone('Biel/Bienne', [47.09, 7.19, 47.19, 7.33], '418'),
    voiZone('Frauenfeld', [47.51, 8.80, 47.60, 8.95], '201'),
    voiZone('Schaffhausen', [47.65, 8.55, 47.77, 8.70], '427'),
    voiZone('Illnau-Effretikon', [47.38, 8.65, 47.47, 8.76], '319'),
  ] }],
  ['dott_zurich', dott('dott_zurich', 'Zürich', [47.30, 8.45, 47.49, 8.65], 'zEBJyMoJdpzyuuk16Hd1')],
  ['dott_basel', dott('dott_basel', 'Basel', [47.50, 7.51, 47.61, 7.71], 'JB9dQMwum2vjEkSYVY1P')],
  // St. Gallen's region reaches Wil; Friedrichshafen's, across the lake, is Dott's in Germany.
  ['dott_st-gallen', dott('dott_st-gallen', 'St. Gallen', [47.30, 9.00, 47.52, 9.45], 'C2y1sl8DjcGL8Q2GVoOH')],
  ['dott_romanshorn', dott('dott_romanshorn', 'Romanshorn', [47.49, 9.24, 47.60, 9.40], 'rSubanYKx8YBSyfsmvu9')],
  ['dott_rorschach', dott('dott_rorschach', 'Rorschach', [47.36, 9.40, 47.52, 9.69], 'HwAiI92HUtiKjDUhhoce')],
]);

/** A scooter of the rider map is the national one standing within this of it, the nearest pairs first. */
export const MATCH_METRES = 15;
/** How long a collection waits for the national feed once the rider map has answered. */
const NATIONAL_GRACE_MS = 2_000;
/** How long a rider map fails before Sentry hears of it: the national feed stands meanwhile. */
const FAILURE_REPORT_MS = 10 * 60_000;

/**
 * The rider map's scooters and bikes, given the attributes of the national ones of their kind standing on them:
 * a scooter a scooter's, a bike only a bike's of its own vehicle_type, so that no bike takes a scooter's price,
 * range or battery, nor a pedal bike an e-bike's. One that does not `stand` where the national list knew it takes a
 * price alone.
 */
export function mergeAppMap(app: readonly Vehicle[], national: readonly Vehicle[], stands?: (vehicle: Vehicle) => boolean): Vehicle[] {
  const kind = (vehicle: Vehicle) => vehicle.vehicle_type ?? '';
  const kinds = new Set(app.map(kind));
  if (kinds.size <= 1 && national.every(vehicle => kinds.has(kind(vehicle)))) return mergeKind(app, national, stands);
  const merged: Vehicle[] = [...app];
  for (const type of kinds) {
    const indexes = app.flatMap((vehicle, index) => kind(vehicle) === type ? [index] : []);
    mergeKind(indexes.map(index => app[index]), national.filter(vehicle => kind(vehicle) === type), stands)
      .forEach((vehicle, position) => { merged[indexes[position]] = vehicle; });
  }
  return merged;
}

function mergeKind(app: readonly Vehicle[], national: readonly Vehicle[], stands?: (vehicle: Vehicle) => boolean): Vehicle[] {
  const standing = app.flatMap((vehicle, index) => !stands || stands(vehicle) ? [index] : []);
  const matchOf = new Map([...pairWithin(standing.map(index => app[index]), national, MATCH_METRES)]
    .map(([position, other]) => [standing[position], national[other]]));
  const pricedOf = (vehicle: Vehicle, pricing: Vehicle['pricing']) => pricing ? [{ lat: vehicle.lat, lng: vehicle.lng, pricing }] : [];
  // Of an old list, whose scooters may all have left one of Voi's towns, the places it had them at say the price of each.
  const priced = stands ? onePerCell(national).flatMap(vehicle => pricedOf(vehicle, vehicle.pricing))
    : app.flatMap((vehicle, index) => pricedOf(vehicle, matchOf.get(index)?.pricing));
  return app.map((vehicle, index) => {
    const match = matchOf.get(index);
    if (match) {
      return { ...vehicle, battery: vehicle.battery ?? match.battery, range_m: match.range_m, deep_link: match.deep_link,
        ...(match.rental_uris ? { rental_uris: match.rental_uris } : {}), ...(match.pricing ? { pricing: match.pricing } : {}) };
    }
    let nearest: (typeof priced)[number] | undefined, nearestMetres = Infinity;
    for (const other of priced) {
      const metres = haversineM(vehicle.lat, vehicle.lng, other.lat, other.lng);
      if (metres < nearestMetres) { nearest = other; nearestMetres = metres; }
    }
    return nearest ? { ...vehicle, pricing: nearest.pricing } : vehicle;
  });
}

/** One scooter of each price in each cell of some 400 metres: a town has one or two prices, and Voi's list 2,400 scooters. */
function onePerCell(vehicles: readonly Vehicle[]): Vehicle[] {
  const cells = new Map<string, Vehicle>();
  for (const vehicle of vehicles) {
    if (!vehicle.pricing) continue;
    const cell = `${Math.round(vehicle.lat * 250)}:${Math.round(vehicle.lng * 200)}:${JSON.stringify(vehicle.pricing)}`;
    if (!cells.has(cell)) cells.set(cell, vehicle);
  }
  return [...cells.values()];
}

/** The scooters a national feed listed last. */
export interface NationalList {
  vehicles: Vehicle[];
  /** Where the rider map had its own, by id, at the first collection that used the list; none before it. */
  standing?: ReadonlyMap<string, Vehicle>;
}
export interface SwissAppMapState {
  /** The last list of each national feed, whose attributes stand while it fails or is late. */
  national: Map<string, NationalList>;
  /** Since when each rider map fails. */
  failingSince: Map<string, number>;
  /** Since when each national feed fails, is refused for its age or lists nothing. */
  nationalFailingSince: Map<string, number>;
}
const state: SwissAppMapState = { national: new Map(), failingSince: new Map(), nationalFailingSince: new Map() };

const errorText = (error: unknown) => (error instanceof Error ? error.message : String(error)).slice(0, 300);

/**
 * One line in the log as a national feed stops answering, stands still or lists nothing, and one as it is back: the
 * rider map covers for it, so nothing else says so. On 22 December 2026 Voi's stood still from 17:20 UTC and Dott's
 * St. Gallen from 19:28, and 2,900 scooters lost their price with nothing in the log.
 */
function logNational(id: string, current: SwissAppMapState, at: number, failure?: unknown): void {
  const since = current.nationalFailingSince.get(id);
  if (failure === undefined) {
    if (since === undefined) return;
    current.nationalFailingSince.delete(id);
    console.log(JSON.stringify({ event: 'swiss_national_feed_back', feed: id, failedSeconds: Math.round((at - since) / 1000) }));
  } else if (since === undefined) {
    current.nationalFailingSince.set(id, at);
    console.warn(JSON.stringify({ event: 'swiss_national_feed_failed', feed: id, error: errorText(failure), ...statusAge(failure) }));
  }
}

const byId = (vehicles: readonly Vehicle[]) =>
  new Map(vehicles.flatMap(vehicle => vehicle.vehicle_id === null ? [] : [[vehicle.vehicle_id, vehicle] as const]));

/**
 * The rider map's scooters with a national list's attributes. A list the feed has just given goes by place alone. An
 * older one, which can be hours old, gives its battery, range and link only to a scooter that stands where it stood when
 * the list came: another one parked there since showed the battery and the link of the one that had left. The list is
 * the feed's last, or else, since a restart, the feed's record from before it, which carries what the list gave: not its
 * listed prices, which are read from data/listed-prices.json each time.
 */
function withNational(app: readonly Vehicle[], list: NationalList | undefined, record: FeedSnapshot | undefined): Vehicle[] {
  const { vehicles, standing } = list ?? {
    vehicles: (record?.vehicles ?? []).map(vehicle => vehicle.pricing?.listed_on ? { ...vehicle, pricing: undefined } : vehicle),
    standing: byId(record?.vehicles ?? []) };
  return mergeAppMap(app, vehicles, standing && (vehicle => {
    const before = vehicle.vehicle_id === null ? undefined : standing.get(vehicle.vehicle_id);
    return before !== undefined && haversineM(before.lat, before.lng, vehicle.lat, vehicle.lng) <= MATCH_METRES;
  }));
}

/**
 * A collection of a national feed read from a rider map: the rider map's scooters, given the
 * attributes of the national feed's, or the national feed's alone should the rider map fail.
 */
export async function collectFromAppMap(id: string, national: () => Promise<SourceVehicles>, app: () => Promise<SourceVehicles>,
  { now = Date.now, current = state, graceMs = NATIONAL_GRACE_MS, recordOf = () => undefined }: {
    now?: () => number; current?: SwissAppMapState; graceMs?: number; recordOf?: (id: string) => FeedSnapshot | undefined } = {}): Promise<SourceVehicles> {
  const official = national().then(result => {
    if (result.vehicles.length) current.national.set(id, { vehicles: result.vehicles });
    logNational(id, current, now(), result.vehicles.length ? undefined : 'No vehicles listed');
    return result;
  });
  // Its failure is that of the collection only when the rider map fails too.
  official.catch(error => { logNational(id, current, now(), error); });
  let own: SourceVehicles;
  try {
    own = await app();
  } catch (error) {
    const since = current.failingSince.get(id) ?? now();
    current.failingSince.set(id, since);
    console.warn(JSON.stringify({ event: 'swiss_app_map_failed', feed: id, error: errorText(error) }));
    if (now() - since >= FAILURE_REPORT_MS) reportError(`swiss-app-map:${id}`, error);
    return official.catch(() => { throw error; });
  }
  current.failingSince.delete(id);
  // sharedmobility.ch late or failing leaves the scooters with the attributes it gave last.
  let timer: NodeJS.Timeout | undefined;
  await Promise.race([official.catch(() => undefined), new Promise(resolve => { timer = setTimeout(resolve, graceMs); })]);
  clearTimeout(timer);
  const list = current.national.get(id);
  const vehicles = withNational(own.vehicles, list, recordOf(id));
  if (list && !list.standing) list.standing = byId(own.vehicles);
  return { ...own, vehicles: withListedPricing({ id: id.slice(id.indexOf(':') + 1) }, vehicles, now()) };
}

async function readAppMap(id: string, map: SwissAppMap, current: SwissAppMapState,
  recordOf: (id: string) => FeedSnapshot | undefined): Promise<SourceVehicles> {
  if (map.provider === 'bolt') return collectBoltRegion(map.areas[0]);
  if (map.provider === 'dott') return collectDottRegion(map.areas[0]);
  // Voi's zones one at a time, as its client spaces them anyway: the one in view first, shown as it comes.
  const found: Vehicle[] = [];
  let observedAt = Infinity;
  const progress = new SweepProgress(() => withNational(found, current.national.get(id), recordOf(id)));
  for (const zone of nearestFirst(map.areas, zone => zone.bounds)) {
    const result = await collectVoiRegion(zone);
    observedAt = Math.min(observedAt, result.observedAt ?? Date.now());
    found.push(...result.vehicles);
    progress.done(zone.bounds);
  }
  return { observedAt, stale: false, vehicles: found };
}

export function withSwissAppMaps(feeds: CollectableScooterFeed[],
  recordOf: (id: string) => FeedSnapshot | undefined = () => undefined): CollectableScooterFeed[] {
  return feeds.map(feed => {
    const map = feed.source === 'national' ? SWISS_APP_MAPS.get(feed.id.slice(feed.id.indexOf(':') + 1)) : undefined;
    if (!map || map.provider !== feed.provider) return feed;
    return { ...feed, host: map.host, collect: () => collectFromAppMap(feed.id, feed.collect,
      () => readAppMap(feed.id, map, state, recordOf), { recordOf }) };
  });
}

/** Whether the feed is a national one read from a rider map, collected as the app maps are rather than every minute. */
export const readsSwissAppMap = (feed: Pick<CollectableScooterFeed, 'id' | 'source'>) =>
  feed.source === 'national' && SWISS_APP_MAPS.has(feed.id.slice(feed.id.indexOf(':') + 1));

/**
 * How long past its interval (LIME_STANDBY_INTERVAL_MS) a standby group nobody looks at may wait for its account's hour,
 * behind every other group's, before it is told as stopped.
 */
export const LIME_STANDBY_GRACE_MS = 2 * 60 * 60_000;

/** Whether a national feed has scooters to show. A feed that stops or freezes passes the age limit, one that was dropped has no record. */
const nationalServes = (record: FeedSnapshot | undefined, now: number) =>
  record !== undefined && !record.skipped && record.vehicles.length > 0 && now - record.observedAt <= VEHICLE_MAX_AGE_MS;

/** Past the national positions' age limit, so that a standby group's next look finds them gone (nationalServes). */
const STANDBY_LAPSE_MARGIN_MS = 1_000;

/**
 * Lime's Zürich, Basel and Uster stand by for their national feeds, which give prices, ranges and
 * rental links where the rider map gives none: while one serves, its market's groups are skipped
 * without asking Lime, so they spend none of its accounts' 36 requests a minute. Once it has served
 * nothing for 15 minutes they are read as any Lime market, and a view wakes the groups it shows. The
 * 126 local views of the three, every hour, are about 2 requests a minute.
 *
 * A group that skipped looks again as the national positions pass that age (dueBy), not at its next half
 * hour: on 27 November 2026 sharedmobility.ch's Lime Basel stopped at 14:23:40 UTC, and the groups, the last
 * skipped at 14:37:40 while those positions still showed, read Basel from Lime only from 14:57 to 15:08 while
 * nobody looked (SCOOTRADAR-CACHE-6D). A skip asks Lime nothing.
 */
export function withLimeStandby(feeds: CollectableScooterFeed[], recordOf: (id: string) => FeedSnapshot | undefined,
  now = Date.now): CollectableScooterFeed[] {
  return feeds.map(feed => {
    const national = standbyNationalFeed(feed.id);
    if (!national) return feed;
    const skips = () => nationalServes(recordOf(national), now());
    return { ...feed, idleIntervalMs: LIME_STANDBY_INTERVAL_MS, idleGraceMs: LIME_STANDBY_GRACE_MS,
      // A skip asks Lime nothing, so it waits for no account's hour.
      ...(feed.startsAt ? { startsAt: (at: number, view: CollectionView) => skips() ? at : feed.startsAt!(at, view) } : {}),
      dueBy: () => {
        const record = recordOf(national);
        return record && nationalServes(record, now()) ? record.observedAt + VEHICLE_MAX_AGE_MS + STANDBY_LAPSE_MARGIN_MS : undefined;
      },
      collect: async () => skips() ? { vehicles: [], stale: false, skipped: true } : feed.collect() };
  });
}

/** A visible standby follows the current national positions, even after a skipped collection. */
export function eligibleForView(feed: FeedSnapshot, recordOf: (id: string) => FeedSnapshot | undefined, now: number) {
  const national = standbyNationalFeed(feed.id);
  return national ? !nationalServes(recordOf(national), now) : !feed.skipped;
}

/** A standby group's record once its national feed serves again, emptied, as the two would count the same scooters. */
export function standingDown(record: FeedSnapshot, recordOf: (id: string) => FeedSnapshot | undefined, now: number): FeedSnapshot {
  if (!record.vehicles.length && !record.sweep && !record.keptBikes) return record;
  const national = standbyNationalFeed(record.id);
  if (!national || !nationalServes(recordOf(national), now)) return record;
  return { ...record, vehicles: [], sweep: undefined, keptBikes: undefined, skipped: true };
}
