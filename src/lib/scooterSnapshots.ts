import { SWISS_SCOOTER_AREAS, coverageIntersects } from '@/lib/feedCoverage';
import { feedLookup, feedsMeeting } from '@/lib/feedLookup';
import {
  REGIONAL_BIKE_CITIES, REGIONAL_BIKE_SYSTEMS, REGIONAL_SCOOTER_CITIES, REGIONAL_SCOOTER_SYSTEMS, COUNTRY_SOURCES, SCOOTER_TOWN_BIKE_BOUNDS, collectsParking, isAppMapFeed, isBikesOnlyFeed,
  isLimeGroupFeed, isRydeGroupFeed, isRegionalSource, regionalCityId, serviceAreas,
} from '@/lib/regionalScooterSystems';
import { boundsCenter, boundsContainPoint, crossesDateLine, haversineM } from '@/lib/geo';
import { emptiedAmong } from '@/lib/emptiedFeeds';
import { bikesAlone, feedRentsBikes, providersForViewport } from '@/lib/catalogCoverage';
import { CITY_OVERVIEW_MAX_ZOOM } from '@/lib/mapCoverage';
import { PARKING_MAX_AGE_MS, PARKING_MIN_ZOOM, spotShownTo, type ParkingSnapshot } from '@/lib/parking';
import { answerStations, type StationPlace } from '@/lib/bikeStations';
import { scooterResponse } from '@/lib/scooterResponse';
import { feedPaused, providersOnBreak, snapshotPaused, springPaused, type ProviderBreak } from '@/lib/seasonalPauses';
import { withUnsupported } from '@/lib/unsupportedProviders';
import { effectiveRange, passesMinimums, reportsBatteryOnly } from '@/lib/range';
import { addBatteryRanges, batteryFullRange } from '@/lib/batteryFullRanges';
import { skippedSources } from '@/lib/scooterSources';
import { isBike, kindOf, SCOOTERS_ONLY, wantsBikes, wantsKind, type VehicleKind } from '@/lib/vehicleKinds';
import { outlinedTown } from '@/lib/townOutlines';
import { ScooterFeedsUnavailableError, type FeedQuery, type FeedSourceStatus, type ScooterFetchMetadata } from '@/lib/scooterFeeds';
import type { MapBounds, ScooterCluster, ScooterResponse, ScooterResponseMeta, Vehicle } from '@/lib/types';
import { LAST_SEEN_MAX_AGE_MS, STANDS_STILL_MAX_AGE_MS, VEHICLE_MAX_AGE_MS } from './dataFreshness';

export { LAST_SEEN_MAX_AGE_MS, VEHICLE_MAX_AGE_MS } from './dataFreshness';
export const OVERVIEW_REFRESH_MS = 60 * 60_000;
const OVERVIEW_MAX_AGE_MS = 3 * OVERVIEW_REFRESH_MS;
/**
 * A failed feed that recovers rebuilds the city totals at most this often. On 25 October 2026, as
 * Italy's 188 Lime groups each came in for the first time, every one rebuilt them, seconds over 935,000
 * scooters, and the cache spent most of its processor on it while other operators' requests timed out.
 */
export const OVERVIEW_RECOVERY_MS = 5 * 60_000;
/** The delay a response suggests while the feeds it asked for are being collected again. */
export const REFRESHING_RETRY_SECONDS = 3;
/**
 * The delay it suggests while a sweep that began for the view has published nothing yet (firstComing). A Lime group's
 * sweep starts where the map looks and publishes each part as it is read: in the week to 25 December 2026 the first
 * scooters of 10,168 groups too old to show were on the server within a second of the request for 82% and within two for
 * 93%, while the map, told to ask again after 3 seconds, left them faded until then.
 */
export const FIRST_POSITIONS_RETRY_MS = 1_000;

export interface FeedSnapshot {
  parking?: ParkingSnapshot;
  /**
   * Of a feed that docks its bikes (RegionalScooterSystem.bikeStations), its stations, without their bikes: an answer
   * counts those from the bikes docked at each (bikeStations.ts).
   */
  stations?: StationPlace[];
  id: string;
  source: keyof ScooterFetchMetadata['sources'];
  provider: string;
  coverage: MapBounds[];
  vehicles: Vehicle[];
  observedAt: number;
  /**
   * Of a feed read over many minutes, as a Bird area's sweep (birdApp.ts): when each vehicle was read. Its
   * observedAt is then its first part's time, which a vehicle not named in it takes.
   */
  reads?: PositionReads;
  /**
   * An app map's sweep under way: the scooters it has found since it started, and the parts of
   * the area it has finished. The map shows them before the sweep ends; its end replaces them.
   */
  sweep?: { reads?: PositionReads; startedAt: number; vehicles: Vehicle[]; swept: MapBounds[] };
  attemptedAt: number;
  /** When the last successful collection finished; absent from snapshots saved before it existed. */
  collectedAt?: number;
  /** How long its successful collections take, smoothed (collectFeed.ts); absent until one is timed. */
  collectionMs?: number;
  stale: boolean;
  failed: boolean;
  skipped: boolean;
  /**
   * The operator says the feed's season is over (Whoosh's seasonIsOver): a pause it declares,
   * which ends when it says the season is open again (seasonalPauses.ts).
   */
  seasonOver?: boolean;
  /**
   * When the cache first saw the operator close the feed's season (seasonOver), epoch ms: the map tells the break by a
   * greyed chip for its first month (providersOnBreak). Absent for a season closed before 15 December 2026, whose
   * start the cache didn't keep: not told.
   */
  seasonOverSince?: number;
  /**
   * The kinds its last successful collection asked for, when not every kind (SourceVehicles.kinds): a Lime group's
   * sweep of scooters alone, while nobody views it with bikes. A request that asks for a kind left out has the feed
   * collected again at once, and is told it is on its way (lacksKinds).
   */
  kinds?: VehicleKind[];
  /**
   * Of a feed whose last collection left bikes out (kinds), the bikes of its last collection that asked for them, and
   * when it read them: they stand faded where they were seen for a request that asks for bikes (querySnapshot), until a
   * collection asks for them again. Absent where it found none.
   */
  keptBikes?: { observedAt: number; vehicles: Vehicle[] };
  /** Its file stands still for hours at a time and comes back by itself (RegionalScooterSystem.standsStill). */
  standsStill?: true;
}

/**
 * Whether the feed's last collection left out a kind the request asks for (`kinds`, scooters alone when absent): a Lime
 * group swept for scooters alone, asked for bikes. Its scooters show, but what it would list of the kind left out is
 * not known: the request has it collected again (snapshotServer.ts), and the answer says it is on its way.
 */
export const lacksKinds = (feed: Pick<FeedSnapshot, 'kinds'>, kinds: ReadonlySet<VehicleKind> | undefined): boolean =>
  feed.kinds !== undefined && [...(kinds ?? SCOOTERS_ONLY)].some(kind => !feed.kinds!.includes(kind));

/** When the positions of a feed read over many minutes were read (FeedSnapshot.reads). */
export interface PositionReads {
  /** When its last part was read. */
  lastAt: number;
  /** When each vehicle was read, by its vehicle_id. */
  at: Record<string, number>;
}

/**
 * The range minimums the city totals count exactly, in metres: every step of the filters' sliders, whole
 * kilometres up to 30 and whole miles up to 20 as the clients send them, 3 mi as 4,828 m (rangeSlider.ts,
 * the apps' ScooterRangeFilter), and every whole kilometre up to the API's 100 km (scooterQuery.ts). The
 * city totals count each app's scooters between one step and the next, and a minimum from its own step.
 */
export const REACH_STEPS = [
  ...Array.from({ length: 101 }, (_, kilometres) => kilometres * 1000),
  // A mile as the clients convert it (walking.ts's METERS_PER_MILE, a website file the cache leaves out).
  ...Array.from({ length: 20 }, (_, miles) => Math.round((miles + 1) * 1609.344)),
].sort((a, b) => a - b);
// Where each whole kilometre's step stands among them, to find a scooter's bin at once.
const KILOMETRE_STEPS = Array.from({ length: 101 }, (_, kilometres) => REACH_STEPS.indexOf(kilometres * 1000));

/** The bin of the city totals' reaches that counts a scooter going `reach` metres: that of the last step it attains. */
function reachBin(reach: number): number {
  const bin = KILOMETRE_STEPS[Math.min(100, Math.max(0, Math.floor(reach / 1000)))];
  // A kilometre holds at most one step in miles, after its own.
  return REACH_STEPS[bin + 1] <= reach ? bin + 1 : bin;
}

interface CityTotals {
  id: string;
  city: string;
  lat: number;
  lng: number;
  // Bins 0..100 hold known battery percentages; bin 101 is unknown. The older apps' minBattery reads them.
  batteries: Record<string, number[]>;
  // How far each can go as the range minimum judges it (range.ts): its range, or else its battery times its
  // app's full battery range. Bin i holds from REACH_STEPS[i] to the next step; the last step's, 100 km or
  // more; one more, neither. Totals saved before they were counted so have none, those counted by whole
  // kilometres alone none either, and are built again (overviewNeedsRefresh).
  joint?: Record<string, Record<string, number>>;
  reaches?: Record<string, number[]>;
  // The apps with a scooter here that says its battery and not its range, for the answer's batteryRanges,
  // in alphabetical order, so that totals built apart and joined are those built together.
  batteryOnly?: string[];
  // Each app's bikes here (vehicleKinds.ts), which the bins above leave out: no minimum judges a bike, so a
  // count is all they need. Totals saved before bikes were kept have none, and are built again.
  bikes?: Record<string, number>;
  sources: ScooterFetchMetadata['sources'];
  failedSources: string[];
  // The feeds of bikes alone here that failed (bikesOnly), named only to a request for bikes: they are not the
  // scooters', whose health the two above are.
  bikeFailedSources?: string[];
}

export interface MobilitySnapshot {
  version: 1;
  updatedAt: number;
  feeds: FeedSnapshot[];
  // feedIds lists the feeds the city totals were built from, waitingFeedIds those of them not yet
  // collected once (cityOverviewSteps). keepUntil: when the oldest data they count of a feed whose
  // data may be kept only so long passes its cap (buildCityOverview).
  overview: { generatedAt: number; feedIds: string[]; waitingFeedIds?: string[]; cities: CityTotals[]; keepUntil?: number };
}

function emptyHealth(): ScooterFetchMetadata {
  return { partial: false, stale: false, failedSources: [],
    sources: skippedSources() };
}

/** One scooter, whichever feeds list it. */
const vehicleKey = (vehicle: Vehicle) => `${vehicle.provider}:${vehicle.vehicle_id ?? `${vehicle.lat}:${vehicle.lng}`}`;

/**
 * The vehicles of an answer, each once by its app and its id, or its place without one (vehicleKey): the last given
 * stands, where the first did. It looks an id up among its app's as the feed gives it: a name made of the two for each
 * vehicle, over a city's 15,000, was a third of an answer.
 */
class VehiclesOnce {
  readonly list: Vehicle[] = [];
  private readonly apps = new Map<string, Map<string, number>>();
  private app = '';
  private places = new Map<string, number>();

  private placesOf(vehicle: Vehicle): Map<string, number> {
    if (vehicle.provider !== this.app) {
      const places = this.apps.get(vehicle.provider) ?? new Map<string, number>();
      this.apps.set(vehicle.provider, places);
      this.app = vehicle.provider;
      this.places = places;
    }
    return this.places;
  }

  private static idOf(vehicle: Vehicle): string {
    return vehicle.vehicle_id ?? `${vehicle.lat}:${vehicle.lng}`;
  }

  has(vehicle: Vehicle): boolean {
    return this.placesOf(vehicle).has(VehiclesOnce.idOf(vehicle));
  }

  /** `shown` is the vehicle as the answer gives it, when not as it is. */
  add(vehicle: Vehicle, shown = vehicle): void {
    const places = this.placesOf(vehicle), id = VehiclesOnce.idOf(vehicle);
    const place = places.get(id);
    if (place === undefined) places.set(id, this.list.push(shown) - 1);
    else this.list[place] = shown;
  }
}

/** When a feed's vehicle was read: its feed's time, or its own part's of a feed read over many minutes. */
const readAt = (feed: FeedSnapshot, vehicle: Vehicle) =>
  (vehicle.vehicle_id ? feed.reads?.at[vehicle.vehicle_id] : undefined) ?? feed.observedAt;
/** Whether a vehicle's position is recent enough to show on the map. */
const shows = (feed: FeedSnapshot, vehicle: Vehicle, now: number) => now - readAt(feed, vehicle) <= VEHICLE_MAX_AGE_MS;

/**
 * Whether a feed's positions are recent enough to show on the map: of a feed read over many minutes, those
 * of its last parts, those of its first standing faded once too old (readAt). A Bird area's sweep may take
 * longer than a position may be shown, as Austin's of 46 requests, 22 minutes (docs/bird-app-map.md): until
 * 10 November 2026 it came in whole as old as its start, every scooter faded (week review, finding 2.3).
 */
export const showsPositions = (feed: FeedSnapshot, now: number) => now - (feed.reads?.lastAt ?? feed.observedAt) <= VEHICLE_MAX_AGE_MS;

/**
 * Whether a feed known to stand still for hours at a time (FeedSnapshot.standsStill) does now: its positions
 * are too old to show, and young enough to stand faded where they were last seen, with their time. Read or not, it has
 * then nothing newer to give, which is no failure: until 23 December 2026 Pick-e-Bike's bikes left the map of Basel
 * after a quarter of an hour, for up to an hour and a half, and "feed stopped" fired each time.
 */
export const standsStill = (feed: FeedSnapshot, now: number) => feed.standsStill === true && !feed.skipped &&
  !showsPositions(feed, now) && now - feed.observedAt <= STANDS_STILL_MAX_AGE_MS && feed.vehicles.length > 0;

/**
 * When the oldest of a feed's positions the map shows were read, of one that shows them: of one read over many minutes
 * whose sweep under way shows beside them, of those the sweep has not read again, or else the sweep's, as old as its start.
 */
const oldestShown = (feed: FeedSnapshot, now: number, again?: SweptAgain) => !feed.reads ? feed.observedAt
  : feed.vehicles.reduce((oldest, vehicle) => shows(feed, vehicle, now) && !again?.last(vehicle) ? Math.min(oldest, readAt(feed, vehicle)) : oldest,
    again?.startedAt ?? feed.reads.lastAt);
/**
 * The read of a feed whose positions the map shows: when its last collection was, of one read over many minutes when
 * its last part was. It moves only when the feed is read again, where its oldest position shown (oldestShown) moves
 * on as its first parts grow too old to show: a walk took that for a new read of its scooter's app, and said a scooter
 * one Bird sweep of Austin's missed was taken a minute and a half later instead of after another (Android review of
 * 14 November 2026, S2).
 */
const lastRead = (feed: FeedSnapshot) => feed.reads?.lastAt ?? feed.observedAt;

/**
 * The sweep under way that the map shows, within 15 minutes of its start: of a feed read over many minutes, as a Bird
 * area's, beside its last positions, each where the other has not read (sweptAgain); of another, once its last
 * positions are too old to show, as its sweep ends within minutes. Until 14 November 2026 a Bird area's waited for that
 * as well: a town swept again soon, as a watched one, showed the parts its last sweep read first, the view someone
 * opened, faded where the sweep under way had read them again, and that sweep not at all (fresh-eyes review of
 * 14 November 2026, cache finding 2).
 */
const shownSweep = (feed: FeedSnapshot, now: number) =>
  (feed.reads || !showsPositions(feed, now)) && feed.sweep && now - (feed.sweep.reads?.lastAt ?? feed.sweep.startedAt) <= VEHICLE_MAX_AGE_MS ? feed.sweep : undefined;

/**
 * What a sweep under way shown beside its feed's last positions (shownSweep) has read again: the last sweep's scooters
 * in the parts it has swept, or that it names elsewhere, as Bird's map keeps most ids, leave the map to its own. Of
 * its own, those elsewhere, at the edges of its replies (a part swept is the square within a reply's circle), wait for
 * their part, unless the last sweep names them: under an id the map changed, one would show beside itself.
 */
interface SweptAgain {
  startedAt: number;
  /** Whether a scooter of the last sweep's has been read again, and leaves the map to the sweep's. */
  last(vehicle: Vehicle): boolean;
  /** Whether a scooter of the sweep's shows. */
  sweep(vehicle: Vehicle): boolean;
}

const sweepReadAt = (sweep: NonNullable<FeedSnapshot['sweep']>, vehicle: Vehicle) =>
  (vehicle.vehicle_id ? sweep.reads?.at[vehicle.vehicle_id] : undefined) ?? sweep.startedAt;

function sweptAgain(feed: FeedSnapshot, sweep: NonNullable<FeedSnapshot['sweep']>, now: number): SweptAgain {
  const inSwept = (vehicle: Vehicle) => sweep.swept.some(part => boundsContainPoint(part, vehicle.lat, vehicle.lng));
  const sweepNames = new Set(sweep.vehicles.map(vehicleKey)), lastNames = new Set(feed.vehicles.map(vehicleKey));
  return { startedAt: sweep.vehicles.reduce((oldest, vehicle) => {
    const at = sweepReadAt(sweep, vehicle);
    return now - at <= VEHICLE_MAX_AGE_MS ? Math.min(oldest, at) : oldest;
  }, sweep.reads?.lastAt ?? sweep.startedAt),
    last: vehicle => inSwept(vehicle) || sweepNames.has(vehicleKey(vehicle)),
    sweep: vehicle => inSwept(vehicle) || lastNames.has(vehicleKey(vehicle)) };
}

/**
 * A feed whose collection takes longer than a request can wait for it (COLD_WAIT_MS in
 * server/snapshotServer.ts), as an app map's sweep of a whole town: Lime's, Whoosh's or BinBin's
 * take from 25 seconds to 3 minutes, Dott's or a GBFS feed's under one. Until a collection is timed,
 * an app map's is taken to be.
 */
export const SLOW_COLLECTION_MS = 3_000;
export const collectsSlowly = (feed: FeedSnapshot) =>
  feed.collectionMs !== undefined ? feed.collectionMs > SLOW_COLLECTION_MS : isAppMapFeed(feed);

/**
 * Whether a slow feed's last positions stand, faded, where its scooters were last seen: those too
 * old to show, of `maxAgeMs` at most, while a request has it collected again. Its sweep would
 * otherwise leave the map empty of it for up to minutes. A feed quick to collect is waited for
 * instead, but for one that stands still (standsStill), which is likely to bring the same again. A Lime group a
 * wide view leaves idle (idleInView), which nothing collects for it, shows so whatever its pace.
 */
export const showsLastSeen = (feed: FeedSnapshot, now: number,
  { refreshing, idle }: { refreshing?: ReadonlySet<string>; idle?: ReadonlySet<string> }, maxAgeMs = LAST_SEEN_MAX_AGE_MS) =>
  !feed.skipped && !showsPositions(feed, now) && now - feed.observedAt <= maxAgeMs && feed.vehicles.length > 0 &&
  (idle?.has(feed.id) === true || ((collectsSlowly(feed) || standsStill(feed, now)) && refreshing?.has(feed.id) === true));

/**
 * Whether the map has something of the feed to show while its next collection waits for its client's requests, for
 * minutes maybe (FeedScheduler.held): positions recent enough, or old enough to stand faded only; and for a request its
 * last collection left out a kind of (`lacking`), the bikes last read (keptBikes).
 */
export const hasLastPositions = (feed: FeedSnapshot, now: number, lacking = false, maxAgeMs = LAST_SEEN_MAX_AGE_MS) =>
  (showsPositions(feed, now) || (feed.vehicles.length > 0 && now - feed.observedAt <= maxAgeMs)) &&
  (!lacking || (feed.keptBikes !== undefined && now - feed.keptBikes.observedAt <= maxAgeMs));

/**
 * Whether the operator's feed failed its last collection (an error, a missing
 * file, an old timestamp), unlike one the cache has yet to collect.
 */
const failedAtOperator = (feed: FeedSnapshot) => feed.failed && feed.attemptedAt > 0;

/**
 * A feed in its seasonal pause that serves nothing is expected to be quiet: neither failed nor served,
 * as if it had not been asked (seasonalPauses.ts). So is one collected again for a request, which
 * catches an operator back early: until it brings positions to show, the map shows the pause, not
 * "refreshing" over the faded scooters it last listed, which in Red Deer on 2 November 2026 were
 * Lime's of 31 October, the evening before its pause.
 */
function quietInPause(feed: FeedSnapshot, now: number, usable: (feed: FeedSnapshot) => boolean, kinds?: ReadonlySet<VehicleKind>): boolean {
  return !usable(feed) && snapshotPaused(feed, now) && !backInPause(feed) && !(wantsBikes(kinds) && bikesRunInPause(feed));
}

/**
 * Whether the feed's operator is back before its pause ends: its last read, itself in the pause, went through and listed
 * scooters. They are awaited, shown and counted as any other's, unlike those last read before the pause. Voi put 405
 * back in Kristiansand from 21 December 2026, in its pause "until the streets are clear": a map opened there more than
 * 15 minutes after the feed's last read showed none, and said nothing was coming. One that fails is quiet again, and one
 * whose operator says its season is over (seasonOver) is not back; nor is one read on the pause's first day, while its
 * operator still takes its scooters in.
 */
export const backInPause = (feed: FeedSnapshot): boolean => {
  if (feed.failed || feed.seasonOver || !feed.vehicles.some(vehicle => !isBike(vehicle))) return false;
  const read = feed.reads?.lastAt ?? feed.observedAt;
  return feedPaused(feed.id, read) && feedPaused(feed.id, read - 24 * 60 * 60_000);
};

/**
 * Whether the feed rents bikes on through its scooters' pause, as Lime's in Mississauga, which lists e-bikes alone all
 * winter: it listed some when last read. A pause is its scooters' (docs/bikes-beta.md), so to a request for bikes the feed
 * is read, awaited, shown and named as any other. A feed of bikes alone is quiet in its own pause, as nextbike's in Žilina.
 */
export const bikesRunInPause = (feed: FeedSnapshot): boolean => !isBikesOnlyFeed(feed) && feed.vehicles.some(isBike);

// By a collection's own list, which is replaced and never changed: a request need not go through a town's scooters again.
const listsBike = new WeakMap<Vehicle[], boolean>();
const hasBike = (vehicles: Vehicle[]): boolean => {
  const known = listsBike.get(vehicles);
  if (known !== undefined) return known;
  const found = vehicles.some(isBike);
  listsBike.set(vehicles, found);
  return found;
};

const holdsBike = (feed: FeedSnapshot): boolean =>
  hasBike(feed.vehicles) || !!feed.keptBikes || (!!feed.sweep && hasBike(feed.sweep.vehicles));

/**
 * Whether the feed has nothing to say to this request, one for bikes alone: when last read for every kind it listed
 * scooters and no bike, as Bolt's in most towns. Late or failed, it made an answer of fresh bikes late, or named its app
 * as giving no data, over a map none of its vehicles stand on. One that listed nothing, or was never read, or was read
 * for scooters alone (lacksKinds), may have bikes, and counts as any other.
 */
const scootersAlone = (feed: FeedSnapshot, kinds: ReadonlySet<VehicleKind> | undefined): boolean =>
  bikesAlone(kinds) && feed.vehicles.length > 0 && !holdsBike(feed) && !lacksKinds(feed, kinds);

/**
 * Whether a request for bikes alone has nothing to wait for from the feed: its app rents none in the town (feedRentsBikes),
 * and it holds none. Empty, old or on its way, it may bring scooters, and no bike: RideMovi's in Bergen, whose collection
 * takes 15 to 33 minutes, had the map say "Finding bikes…" for as long, and ask again every 3 seconds.
 */
const withoutBikes = (feed: FeedSnapshot, kinds: ReadonlySet<VehicleKind> | undefined): boolean =>
  bikesAlone(kinds) && !feedRentsBikes(feed) && !holdsBike(feed);

/**
 * The feeds in view whose operator says their season is over, whichever providers are shown: the
 * dock shows their town paused for the season (seasonalPauses.ts). And those that list nothing in their catalog's
 * pause until spring, an end the apps published before 22 December 2026 can't read.
 */
function seasonOverIn(snapshot: MobilitySnapshot, bounds: MapBounds, now: number): Pick<ScooterResponseMeta, 'seasonOver'> {
  const seasonOver = feedsMeeting(snapshot.feeds, bounds)
    .filter(feed => feed.seasonOver || (!feed.vehicles.length && springPaused(feed.id, now)))
    .map(feed => feed.id).sort();
  return seasonOver.length ? { seasonOver } : {};
}

/**
 * `usable` decides which feeds count. `refreshing` lists feeds being collected
 * again for this request: one whose last collection succeeded and whose
 * positions are merely old, or one not collected yet, is on its way, not
 * failed, and makes its source stale. So does a feed querySnapshot finds late,
 * which it lists there too: idle and too old even to stand faded.
 */
function healthFor(feeds: FeedSnapshot[], now: number, usable: (feed: FeedSnapshot) => boolean = feed => showsPositions(feed, now),
  refreshing?: ReadonlySet<string>, kinds?: ReadonlySet<VehicleKind>): ScooterFetchMetadata {
  const meta = emptyHealth();
  for (const source of Object.keys(meta.sources) as Array<keyof typeof meta.sources>) {
    const relevant = feeds.filter(feed => feed.source === source && !feed.skipped && !quietInPause(feed, now, usable, kinds));
    if (!relevant.length) continue;
    const served = relevant.filter(usable);
    const coming = relevant.filter(feed => !usable(feed) && !failedAtOperator(feed) && refreshing?.has(feed.id));
    const failed = relevant.filter(feed => (feed.failed || !usable(feed)) && !coming.includes(feed));
    // A successfully collected feed is not a fallback just because its provider
    // publishes every few minutes. Observation age still controls hard expiry.
    const stale = served.some(feed => feed.stale || feed.failed) || coming.length > 0;
    meta.sources[source] = served.length + coming.length === 0 ? 'failed' : failed.length ? 'partial' : stale ? 'stale' : 'fresh';
    meta.failedSources.push(...failed.map(feed => feed.id));
    meta.stale ||= stale;
  }
  meta.partial = meta.failedSources.length > 0;
  return meta;
}

const BIKES_ALONE: ReadonlySet<VehicleKind> = new Set(['bike']);

// The towns of bikes alone too, as Paris (REGIONAL_BIKE_CITIES), which count bikes and never a scooter.
const regionalCities = [...REGIONAL_SCOOTER_CITIES, ...REGIONAL_BIKE_CITIES];
const BIKE_TOWN_IDS = new Set(REGIONAL_BIKE_CITIES.map(city => city.id));

/**
 * `counts` decides which feeds the city totals count. By default those whose
 * positions the map shows; the cache also counts an idle feed whose positions
 * are older but whose collections are on time, as totals are not positions.
 */
export function overviewNeedsRefresh(snapshot: Pick<MobilitySnapshot, 'overview'> | undefined, feeds: FeedSnapshot[], now: number,
  counts: (feed: FeedSnapshot) => boolean = feed => showsPositions(feed, now)): boolean {
  if (!snapshot || snapshot.overview.cities.length !== regionalCities.length + SWISS_SCOOTER_AREAS.length ||
    now - snapshot.overview.generatedAt >= OVERVIEW_REFRESH_MS) return true;
  // Totals saved before the reaches were counted could not answer a range minimum, those by whole
  // kilometres alone not one in miles.
  if (snapshot.overview.cities.some(city => !city.reaches || !city.batteryOnly || !city.joint || !city.bikes)) return true;
  // A feed discovered or retired since the totals were built would be missing from them or linger.
  // Totals saved before feedIds existed list none, so they refresh once.
  const built = new Set(snapshot.overview.feedIds);
  if (built.size !== feeds.length || feeds.some(feed => !built.has(feed.id))) return true;
  if (now - snapshot.overview.generatedAt < OVERVIEW_RECOVERY_MS) return false;
  // A feed the totals were built before its first collection, which has had one since.
  const waiting = new Set(snapshot.overview.waitingFeedIds);
  if (waiting.size && feeds.some(feed => waiting.has(feed.id) && feed.attemptedAt > 0)) return true;
  const recovered = new Set(feeds.filter(feed => !feed.failed && counts(feed)).map(feed => feed.id));
  return snapshot.overview.cities.some(city => [...city.failedSources, ...city.bikeFailedSources ?? []].some(id => recovered.has(id)));
}

interface OverviewTown {
  id: string;
  center: number[];
  bounds: MapBounds;
}

const areaKey = (bounds: MapBounds) => `${bounds.south},${bounds.west},${bounds.north},${bounds.east}`;
// The town of each service area the catalogs review for a feed, found by its
// bounds, which the feed's snapshot keeps as its coverage. Not the Swiss areas:
// they are generous envelopes around towns, and a Swiss system is given one by
// its name, though Bolt Zürich, for one, also runs Opfikon and Kloten.
const TOWNS_OF_AREA = new Map<string, Set<string>>();
for (const system of [...REGIONAL_SCOOTER_SYSTEMS, ...REGIONAL_BIKE_SYSTEMS]) {
  for (const area of serviceAreas(system)) {
    const key = areaKey(area.bounds);
    TOWNS_OF_AREA.set(key, (TOWNS_OF_AREA.get(key) ?? new Set()).add(regionalCityId(system, area)));
  }
}

/** The towns of the service areas a feed was reviewed for. */
function ownTowns(feed: FeedSnapshot): Set<string> {
  return new Set(feed.coverage.flatMap(bounds => [...TOWNS_OF_AREA.get(areaKey(bounds)) ?? []]));
}

function nearestTown<T extends OverviewTown>(vehicle: Pick<Vehicle, 'lat' | 'lng'>, towns: T[]): T {
  return towns.reduce((nearest, candidate) => (
    haversineM(vehicle.lat, vehicle.lng, candidate.center[0], candidate.center[1]) <
    haversineM(vehicle.lat, vehicle.lng, nearest.center[0], nearest.center[1]) ? candidate : nearest
  ));
}

// The towns whose box holds a point are found through a grid of tenth-degree cells, each listing the
// towns whose box meets it in their order: the city totals ask for every scooter, among up to a few
// hundred towns a country. None for a list with a town across the 180° line: all are tested.
const TOWN_GRIDS = new WeakMap<readonly OverviewTown[], Map<number, OverviewTown[]> | null>();
const GRID_CELLS_PER_DEGREE = 10;
const cellOf = (degrees: number) => Math.floor(degrees * GRID_CELLS_PER_DEGREE);
// Unique for every latitude and for longitudes within 500° either side; undefined past them, or for NaN.
function cellKey(lat: number, lng: number): number | undefined {
  const [row, column] = [cellOf(lat), cellOf(lng)];
  return Math.abs(row) < 1000 && Math.abs(column) < 5000 ? (row + 1000) * 10_000 + column + 5000 : undefined;
}

function townGrid(towns: readonly OverviewTown[]): Map<number, OverviewTown[]> | null {
  if (towns.some(town => crossesDateLine(town.bounds) || cellKey(town.bounds.south, town.bounds.west) === undefined ||
    cellKey(town.bounds.north, town.bounds.east) === undefined)) return null;
  const grid = new Map<number, OverviewTown[]>();
  for (const town of towns) {
    for (let row = cellOf(town.bounds.south); row <= cellOf(town.bounds.north); row++) {
      for (let column = cellOf(town.bounds.west); column <= cellOf(town.bounds.east); column++) {
        const key = (row + 1000) * 10_000 + column + 5000;
        grid.set(key, [...grid.get(key) ?? [], town]);
      }
    }
  }
  return grid;
}

/** The towns whose box holds the point, in their order: as filtering them all would give them. */
function townsHolding<T extends OverviewTown>(towns: readonly T[], lat: number, lng: number): T[] {
  let grid = TOWN_GRIDS.get(towns);
  if (grid === undefined) TOWN_GRIDS.set(towns, grid = townGrid(towns));
  const key = cellKey(lat, lng);
  const candidates = grid && key !== undefined ? (grid.get(key) ?? []) as T[] : towns;
  return candidates.filter(town => boundsContainPoint(town.bounds, lat, lng));
}

// Switzerland's open data and its catalog's app maps, which count in the same towns, its areas.
const isSwissSource = (source: string) => !isRegionalSource(source) || source === COUNTRY_SOURCES.CH;

/** A town as its bikes reach: London past its scooter zone, as far as Lime's e-bike zones (SCOOTER_TOWN_BIKE_BOUNDS). */
function bikeReach<T extends OverviewTown & { id: string }>(town: T): T {
  const bounds = SCOOTER_TOWN_BIKE_BOUNDS.get(town.id);
  return bounds ? { ...town, bounds } : town;
}

// Switzerland's towns for its bikes: its areas, each as far as its bikes reach, and the towns of PubliBike's station bikes
// alone, as Fribourg (REGIONAL_BIKE_CITIES). A bike in none of their boxes counts in the nearest area, as before them.
const SWISS_BIKE_TOWNS: OverviewTown[] = [...SWISS_SCOOTER_AREAS.map(bikeReach),
  ...REGIONAL_BIKE_CITIES.filter(city => city.country === 'CH')];

// Each catalog source's towns, the same list each time, so its grid is built once: for its bikes, with the towns
// of bikes alone, and each town as far as its bikes reach; for its scooters, without, so that none counts in Paris
// for being nearer its middle.
const TOWNS_OF_SOURCE = new Map<string, typeof regionalCities>();
const townsOfSource = (source: string, bikes: boolean) => TOWNS_OF_SOURCE.get(`${source}|${bikes}`) ?? TOWNS_OF_SOURCE.set(`${source}|${bikes}`,
  regionalCities.filter(city => COUNTRY_SOURCES[city.country] === source && (bikes || !BIKE_TOWN_IDS.has(city.id)))
    .map(city => bikes ? bikeReach(city) : city)).get(`${source}|${bikes}`)!;

/**
 * The town a scooter counts under: the town whose outline holds it, where the
 * towns' bounds overlap too much to tell them apart, as around Tel Aviv or
 * Lille (townOutlines.ts); else the nearest centre among the towns whose bounds
 * hold it, those of its own feed first, or the nearest centre of all when none
 * does, of `nearest` if given. The nearest centre alone is not enough: most of east Oslo is nearer
 * Lørenskog's, and much of Lisbon nearer Almada's across the river.
 */
function townOf<T extends OverviewTown>(vehicle: Vehicle, towns: T[], own: Set<string>, nearest: T[] = towns): T {
  const outlined = outlinedTown(towns, vehicle.lat, vehicle.lng);
  if (outlined) return outlined;
  const holding = townsHolding(towns, vehicle.lat, vehicle.lng);
  const owned = holding.filter(town => own.has(town.id));
  return nearestTown(vehicle, owned.length ? owned : holding.length ? holding : nearest);
}

/**
 * The regional town of scooters at the point: the one whose outline holds it, else the nearest centre of those whose
 * box does, as boxes overlap. Judged by every box around, a break in Brampton was not told in its centre, which
 * Mississauga's box holds too, and Lime's break in Mississauga was, where Lime never ran; Detroit was told Windsor's,
 * across the river (21 December 2026). None in Switzerland, whose towns have no pauses.
 */
function townAround([lat, lng]: [number, number]): (typeof REGIONAL_SCOOTER_CITIES)[number] | undefined {
  if (SWISS_SCOOTER_AREAS.some(area => boundsContainPoint(area.bounds, lat, lng))) return undefined;
  const holding = townsHolding(REGIONAL_SCOOTER_CITIES, lat, lng);
  return holding.find(town => outlinedTown([town], lat, lng)) ?? (holding.length > 1 ? nearestTown({ lat, lng }, holding) : holding[0]);
}

/**
 * `retention` gives the cap of a feed whose data may be kept only so long (server/cadence.ts): the
 * totals say, as keepUntil, when the oldest data they count of such a feed passes it.
 */
export function buildCityOverview(feeds: FeedSnapshot[], now: number,
  counts: (feed: FeedSnapshot) => boolean = feed => showsPositions(feed, now),
  retention?: (feedId: string) => number | undefined): MobilitySnapshot['overview'] {
  const steps = cityOverviewSteps(feeds, now, counts, retention);
  for (;;) {
    const step = steps.next();
    if (step.done) return step.value;
  }
}

/**
 * buildCityOverview a step at a time: a town's sources, then a feed's scooters. Over a million
 * scooters the whole build takes seconds, which the cache spends between steps on the map's requests.
 *
 * A feed in its seasonal pause counts only while the map shows its positions: an operator who brings
 * its scooters back early, as one until the streets are clear may, is counted, and as any other's after
 * that (backInPause). Those read before the pause are not, though `counts` takes them: Lime's groups nobody looks at are swept every three days (limeAreas.ts),
 * and Red Deer's, paused from 1 November 2026, still counted 151 scooters read on 31 October the
 * next morning. Not counted, it is quiet in the town's health (quietInPause), neither failed nor stale. The bikes
 * of one that rents them on (bikesRunInPause) count as any other's, and its failure is named to a request for bikes.
 */
export function* cityOverviewSteps(feeds: FeedSnapshot[], now: number, countsUnpaused: (feed: FeedSnapshot) => boolean,
  retention?: (feedId: string) => number | undefined): Generator<void, MobilitySnapshot['overview']> {
  const pausedBikes = (feed: FeedSnapshot) => !showsPositions(feed, now) && snapshotPaused(feed, now) && bikesRunInPause(feed);
  const counts = (feed: FeedSnapshot) => countsUnpaused(feed) && (showsPositions(feed, now) || !snapshotPaused(feed, now) || backInPause(feed));
  const countsBikes = (feed: FeedSnapshot) => counts(feed) || (countsUnpaused(feed) && pausedBikes(feed));
  // A feed not yet collected since the cache registered it, as one the catalog added before a restart, is on its
  // way, not failed: its source is stale in its towns' health, until a build after its first collection
  // (overviewNeedsRefresh). Named failed, it showed as down in the town totals for the first minutes.
  const waiting = new Set(feeds.filter(feed => !feed.skipped && !feed.attemptedAt).map(feed => feed.id));
  const totals = new Map<string, CityTotals>();
  for (const city of [...regionalCities, ...SWISS_SCOOTER_AREAS]) {
    const country = regionalCities.find(candidate => candidate.id === city.id)?.country;
    // A Swiss town of bikes alone is Switzerland's, as its areas are.
    const countrySource = country && country !== 'CH' ? COUNTRY_SOURCES[country] : null;
    // A bike feed's bikes count in the town, but its failures are not its scooters' (bikesOnly): they are named
    // apart, to a request for bikes.
    const near = (bounds: MapBounds) => feeds.filter(feed => (countrySource ? feed.source === countrySource : isSwissSource(feed.source)) &&
      coverageIntersects(feed.coverage, bounds));
    const health = healthFor(near(city.bounds).filter(feed => !isBikesOnlyFeed(feed)), now, counts, waiting);
    const bikeFeeds = near(SCOOTER_TOWN_BIKE_BOUNDS.get(city.id) ?? city.bounds)
      .filter(feed => isBikesOnlyFeed(feed) || pausedBikes(feed));
    const bikeFailedSources = bikeFeeds.length ? healthFor(bikeFeeds, now, countsBikes, waiting, BIKES_ALONE).failedSources : [];
    totals.set(city.id, { id: city.id, city: city.city, lat: city.center[0], lng: city.center[1],
      batteries: {}, reaches: {}, joint: {}, batteryOnly: [], bikes: {}, sources: health.sources, failedSources: health.failedSources,
      ...(bikeFailedSources.length ? { bikeFailedSources } : {}) });
    yield;
  }
  const seen = new Set<string>();
  let keepUntil = Infinity;
  for (const feed of feeds) {
    if (feed.skipped || !countsBikes(feed)) continue;
    const scootersCount = counts(feed);
    const swiss = isSwissSource(feed.source);
    const cities = swiss ? SWISS_BIKE_TOWNS : townsOfSource(feed.source, true);
    const scooterCities = swiss ? SWISS_SCOOTER_AREAS : townsOfSource(feed.source, false);
    if (!cities.length) continue;
    const cap = feed.vehicles.length ? retention?.(feed.id) : undefined;
    if (cap !== undefined) keepUntil = Math.min(keepUntil, feed.observedAt + cap);
    const own = ownTowns(feed);
    for (const vehicle of feed.vehicles) {
      const key = vehicleKey(vehicle);
      if (seen.has(key)) continue;
      seen.add(key);
      // Assign each scooter once, including where neighbouring service areas overlap.
      const bike = isBike(vehicle);
      if (!bike && (!scootersCount || !scooterCities.length)) continue;
      const total = totals.get(townOf(vehicle, bike ? cities : scooterCities, own,
        bike && swiss ? SWISS_SCOOTER_AREAS : undefined).id)!;
      if (bike) {
        total.bikes![vehicle.provider] = (total.bikes![vehicle.provider] ?? 0) + 1;
        continue;
      }
      const bins = total.batteries[vehicle.provider] ??= Array<number>(102).fill(0);
      bins[vehicle.battery ?? 101]++;
      const reaches = total.reaches![vehicle.provider] ??= Array<number>(REACH_STEPS.length + 1).fill(0);
      const reach = effectiveRange(vehicle, batteryFullRange(vehicle.provider));
      if (vehicle.battery !== null && reach !== null) {
        const joint = total.joint![vehicle.provider] ??= {};
        const key = vehicle.battery + ':' + reach;
        joint[key] = (joint[key] ?? 0) + 1;
      }
      reaches[reach === null ? REACH_STEPS.length : reachBin(reach)]++;
      if (reportsBatteryOnly(vehicle) && !total.batteryOnly!.includes(vehicle.provider)) total.batteryOnly!.push(vehicle.provider);
    }
    yield;
  }
  for (const total of totals.values()) total.batteryOnly!.sort();
  return { generatedAt: now, feedIds: feeds.map(feed => feed.id), ...(waiting.size ? { waitingFeedIds: [...waiting] } : {}),
    cities: [...totals.values()].sort((a, b) => a.id.localeCompare(b.id)), ...(keepUntil < Infinity ? { keepUntil } : {}) };
}

/**
 * The city totals `built` before, or built again when they need it (overviewNeedsRefresh), or when the
 * oldest data they count of a feed with a retention cap would pass it within `aheadMs`.
 */
export function refreshedOverview(built: MobilitySnapshot['overview'] | undefined, feeds: FeedSnapshot[], now: number,
  counts: (feed: FeedSnapshot) => boolean, retention: (feedId: string) => number | undefined, aheadMs: number): MobilitySnapshot['overview'] {
  return built && !overviewDue(built, feeds, now, counts, aheadMs) ? built : buildCityOverview(feeds, now, counts, retention);
}

/** Whether the city totals `built` need building again, as refreshedOverview decides. */
export function overviewDue(built: MobilitySnapshot['overview'], feeds: FeedSnapshot[], now: number,
  counts: (feed: FeedSnapshot) => boolean, aheadMs: number): boolean {
  return overviewNeedsRefresh({ overview: built }, feeds, now, counts) || (built.keepUntil ?? Infinity) <= now + aheadMs;
}

/** A source's state over two cities, or two sets of feeds, from each one's: as healthFor would give it over both. */
function joinStatus(previous: FeedSourceStatus, status: FeedSourceStatus): FeedSourceStatus {
  return previous === 'skipped' || previous === status ? status
    : status === 'skipped' ? previous
      : previous === 'failed' || status === 'failed' || previous === 'partial' || status === 'partial' ? 'partial'
        : previous === 'stale' || status === 'stale' ? 'stale' : 'fresh';
}

/**
 * The city totals of two sets of feeds built apart, joined: the same as built together, provided no
 * scooter is listed in both sets. As old as the older.
 */
export function joinCityOverviews(a: MobilitySnapshot['overview'], b: MobilitySnapshot['overview']): MobilitySnapshot['overview'] {
  const others = new Map(b.cities.map(city => [city.id, city]));
  const keepUntil = Math.min(a.keepUntil ?? Infinity, b.keepUntil ?? Infinity);
  const waitingFeedIds = [...a.waitingFeedIds ?? [], ...b.waitingFeedIds ?? []];
  return { generatedAt: Math.min(a.generatedAt, b.generatedAt), feedIds: [...a.feedIds, ...b.feedIds],
    ...(waitingFeedIds.length ? { waitingFeedIds } : {}),
    cities: a.cities.map(city => {
      const other = others.get(city.id);
      if (!other) return city;
      const joinBins = (mine: Record<string, number[]>, theirs: Record<string, number[]>) => {
        const joined = { ...mine };
        for (const [provider, bins] of Object.entries(theirs)) {
          joined[provider] = joined[provider]?.map((count, bin) => count + bins[bin]) ?? bins;
        }
        return joined;
      };
      const batteries = joinBins(city.batteries, other.batteries);
      // Without the reaches of either, the two together have none.
      const counted = city.reaches && other.reaches && city.batteryOnly && other.batteryOnly;
      const reaches = counted ? joinBins(city.reaches!, other.reaches!) : undefined;
      const joint = city.joint && other.joint ? { ...city.joint } : undefined;
      if (joint) for (const [provider, counts] of Object.entries(other.joint!)) {
        const merged = { ...joint[provider] };
        for (const [key, count] of Object.entries(counts)) merged[key] = (merged[key] ?? 0) + count;
        joint[provider] = merged;
      }
      const batteryOnly = counted ? [...new Set([...city.batteryOnly!, ...other.batteryOnly!])].sort() : undefined;
      let bikes: Record<string, number> | undefined;
      if (city.bikes && other.bikes) {
        bikes = { ...city.bikes };
        for (const [provider, count] of Object.entries(other.bikes)) bikes[provider] = (bikes[provider] ?? 0) + count;
      }
      const sources = { ...city.sources };
      for (const source of Object.keys(sources) as Array<keyof typeof sources>) {
        sources[source] = joinStatus(sources[source], other.sources[source] ?? 'skipped');
      }
      const bikeFailedSources = [...city.bikeFailedSources ?? [], ...other.bikeFailedSources ?? []];
      return { ...city, batteries, reaches, joint, batteryOnly, bikes, sources, failedSources: [...city.failedSources, ...other.failedSources],
        ...(bikeFailedSources.length ? { bikeFailedSources } : {}) };
    }),
    ...(keepUntil < Infinity ? { keepUntil } : {}) };
}

function overviewResponse(snapshot: MobilitySnapshot, query: FeedQuery, zoom: number, now: number): ScooterResponse {
  if (now - snapshot.overview.generatedAt > OVERVIEW_MAX_AGE_MS) {
    throw new ScooterFeedsUnavailableError(['city-overview']);
  }
  const clusters: ScooterCluster[] = [];
  const providers: Record<string, number> = {};
  const bikeProviders: Record<string, number> = {};
  const batteryRanges: Record<string, number> = {};
  const scooters = wantsKind(query.vehicleKinds, {}), bikes = wantsBikes(query.vehicleKinds);
  const meta = emptyHealth();
  const minRange = query.minRange ?? 0;
  // From the minimum's own step, exact in kilometres and in miles, as at street zoom. One between two steps,
  // which only the API may send, counts from the next: what surely reaches it, perhaps short of the street's;
  // one past the last, which the API refuses, none.
  const fromStep = minRange > REACH_STEPS.at(-1)! ? REACH_STEPS.length : REACH_STEPS.findIndex(step => step >= minRange);
  const sum = (bins: number[], from: number, to: number) => bins.slice(from, to).reduce((a, b) => a + b, 0);
  // The bikes of an app whose file stands still (standsStill) stand faded in the town, counted apart: they are in no
  // total before its file moves again, whenever the totals were built. Such an app has that one feed alone.
  const standing = new Set(bikes ? feedLookup(snapshot.feeds).standsStill.filter(feed => !showsPositions(feed, now)).map(feed => feed.provider) : []);
  for (const city of snapshot.overview.cities) {
    if (!boundsContainPoint(query.bounds, city.lat, city.lng)) continue;
    // Totals saved before the reaches were counted are built again within seconds: a range
    // minimum is not answered with none meanwhile, as when the totals are too old.
    if (scooters && minRange > 0 && !city.reaches) throw new ScooterFeedsUnavailableError(['city-overview']);
    // Totals saved before bikes were kept have none, which would answer a request for them with none: they are
    // built again within seconds.
    if (bikes && !city.bikes) throw new ScooterFeedsUnavailableError(['city-overview']);
    // Of every app, whichever the provider filter keeps.
    if (scooters) for (const provider of city.batteryOnly ?? []) batteryRanges[provider] = batteryFullRange(provider);
    const counts: Record<string, number> = {};
    const cityBikeProviders: Record<string, number> = {};
    let cityBikes = 0;
    if (bikes) for (const [provider, count] of Object.entries(city.bikes!)) {
      if ((query.providers && !query.providers.has(provider)) || count <= 0 || standing.has(provider)) continue;
      // No minimum judges a bike.
      counts[provider] = count;
      cityBikeProviders[provider] = count;
      providers[provider] = (providers[provider] ?? 0) + count;
      bikeProviders[provider] = (bikeProviders[provider] ?? 0) + count;
      cityBikes += count;
    }
    if (scooters) for (const [provider, bins] of Object.entries(city.batteries)) {
      if (query.providers && !query.providers.has(provider)) continue;
      const charged = sum(bins, query.minBattery, query.minBattery > 0 ? 101 : 102);
      let count = minRange > 0 ? sum(city.reaches?.[provider] ?? [], fromStep, REACH_STEPS.length) : charged;
      if (minRange > 0 && query.minBattery > 0) {
        if (!city.joint) throw new ScooterFeedsUnavailableError(['city-overview']);
        count = 0;
        for (const [key, vehicles] of Object.entries(city.joint[provider] ?? {})) {
          const [battery, reach] = key.split(':').map(Number);
          if (battery >= query.minBattery && reach >= minRange) count += vehicles;
        }
      }
      if (count > 0) {
        counts[provider] = (counts[provider] ?? 0) + count;
        providers[provider] = (providers[provider] ?? 0) + count;
      }
    }
    const count = Object.values(counts).reduce((a, b) => a + b, 0);
    if (count) clusters.push({ id: `city:${city.id}`, city: city.city, lat: city.lat, lng: city.lng, count,
      ...(cityBikes ? { bikes: cityBikes } : {}), providers: counts, ...(cityBikes ? { bikeProviders: cityBikeProviders } : {}) });
    for (const source of Object.keys(meta.sources) as Array<keyof typeof meta.sources>) {
      meta.sources[source] = joinStatus(meta.sources[source], city.sources[source] ?? 'skipped');
    }
    meta.failedSources.push(...city.failedSources, ...bikes ? city.bikeFailedSources ?? [] : []);
  }
  meta.failedSources = [...new Set(meta.failedSources)];
  meta.partial = meta.failedSources.length > 0;
  meta.stale = Object.values(meta.sources).some(source => source === 'stale') || now - snapshot.overview.generatedAt > OVERVIEW_REFRESH_MS + 120_000;
  const attempted = Object.values(meta.sources).filter(source => source !== 'skipped');
  // As at street zoom: an operator whose feed fails is named, so the map says it is not sharing data.
  const failing = new Set(feedLookup(snapshot.feeds).failed.filter(failedAtOperator).map(feed => feed.id));
  // Every feed in view not yet collected when the totals were built, as when the cache starts without saved
  // feeds: unavailable, as before cityOverviewSteps took them as on their way, rather than an empty map.
  const waiting = new Set(snapshot.overview.waitingFeedIds);
  const inView = waiting.size ? feedsMeeting(snapshot.feeds, query.bounds)
    .filter(feed => !feed.skipped && (bikes || !isBikesOnlyFeed(feed))) : [];
  if (inView.length > 0 && inView.every(feed => waiting.has(feed.id) && !failing.has(feed.id))) {
    throw new ScooterFeedsUnavailableError(inView.map(feed => feed.id));
  }
  if (attempted.length > 0 && attempted.every(source => source === 'failed') && !meta.failedSources.some(id => failing.has(id))) {
    throw new ScooterFeedsUnavailableError(meta.failedSources);
  }
  if (bikes && !scooters && meta.failedSources.length) {
    const silent = new Set(feedLookup(snapshot.feeds).failed.filter(feed => failing.has(feed.id) &&
      (scootersAlone(feed, query.vehicleKinds) || withoutBikes(feed, query.vehicleKinds))).map(feed => feed.id));
    meta.failedSources = meta.failedSources.filter(id => !silent.has(id));
    meta.partial = meta.failedSources.length > 0;
  }
  return {
    vehicles: [], clusters, providers,
    ...(Object.keys(bikeProviders).length ? { bikeProviders } : {}),
    ...(Object.keys(batteryRanges).length ? { batteryRanges } : {}),
    meta: { ...meta, generatedAt: new Date(snapshot.overview.generatedAt).toISOString(),
      expiresAt: new Date(snapshot.overview.generatedAt + OVERVIEW_MAX_AGE_MS).toISOString(),
      truncated: false, totalVehicles: Object.values(providers).reduce((a, b) => a + b, 0),
      mode: 'clusters', zoom, overview: true, refreshAfterSeconds: 3600,
      availableProviders: providersForViewport(query.bounds, query.vehicleKinds), ...seasonOverIn(snapshot, query.bounds, now) },
  };
}

/**
 * The feeds whose positions answer the query: none for the city totals of
 * the zoomed-out map, which are a snapshot of their own.
 */
export function feedsForQuery(snapshot: MobilitySnapshot, query: FeedQuery, zoom: number | null): FeedSnapshot[] {
  if (query.outsideCoverage || (zoom !== null && zoom <= CITY_OVERVIEW_MAX_ZOOM)) return [];
  // A feed of bikes alone answers only a request for bikes: it is neither collected for nor named down to the others.
  const bikes = wantsBikes(query.vehicleKinds);
  return feedsMeeting(snapshot.feeds, query.bounds).filter(feed =>
    (!query.providers || query.providers.has(feed.provider)) && (bikes || !isBikesOnlyFeed(feed)));
}

/**
 * How many of Lime's refresh groups a request collects again: those nearest the middle of the view,
 * which cover a phone's view at zoom 14. A request keeps its groups collected every minute, at four
 * or five Lime requests each, and Lime's accounts make 36 a minute for every Lime town. On 25
 * October 2026 a view of Berlin asked for its 128 groups: the other Lime towns people looked at
 * waited a quarter of an hour for theirs, and expired, and new towns' first collections stalled.
 */
export const LIME_GROUPS_PER_REQUEST = 6;
/** Native Ryde reads share one worker; a wide map must not queue a whole town ahead of its street view. */
export const RYDE_GROUPS_PER_REQUEST = 2;

/**
 * How far from the middle of the view a feed a request collects again may be, in degrees of latitude
 * (about 80 km). A 1920 by 1080 screen's view at zoom 11, or a 4K one's at 12, fits in it whole but within
 * 8° of the equator, and none centred on a town of the catalog leaves a feed out. A visitor is charged for the area the middle
 * of their view is in (server/visitorLedger.ts), and a box as wide as a country, which no screen shows
 * but which is answered at zoom 11 as clusters (scooterAnswerZoom), otherwise had every feed in it
 * collected every minute: 181 in one such box checked in November 2026, 122 of them operators' rider apps.
 */
export const DEMAND_REACH_DEGREES = 0.75;

/** How far the feed's coverage is from a point, in degrees of latitude: 0 for one that holds it. */
function offPoint(feed: FeedSnapshot, [lat, lng]: [number, number]): number {
  const scale = Math.cos(lat * Math.PI / 180);
  return Math.min(...feed.coverage.map(area => Math.hypot(Math.max(area.south - lat, lat - area.north, 0),
    Math.max(area.west - lng, lng - area.east, 0) * scale)));
}

/**
 * The feeds in view that a request collects again: those within DEMAND_REACH_DEGREES of its middle, of
 * which only the nearest few Lime and Ryde groups. The others stay idle and the answer shows them as they are.
 */
export function demandedFeeds(feeds: FeedSnapshot[], bounds: MapBounds, now = Date.now()): FeedSnapshot[] {
  const middle = boundsCenter(bounds);
  let selected = feeds.filter(feed => offPoint(feed, middle) <= DEMAND_REACH_DEGREES);
  for (const [matches, limit] of [[isLimeGroupFeed, LIME_GROUPS_PER_REQUEST], [isRydeGroupFeed, RYDE_GROUPS_PER_REQUEST]] as const) {
    const groups = selected.filter(matches);
    if (groups.length <= limit) continue;
    // Once a Ryde batch is fresh, move on to the faded groups still in view rather
    // than refreshing the same centre forever. Pending/partial batches retain their
    // old feed timestamp, so polling does not enqueue the whole city at once.
    const nearest = new Set(groups.map((feed, index) => ({ feed, index, off: offPoint(feed, middle),
      fresh: matches === isRydeGroupFeed && showsPositions(feed, now) ? 1 : 0 }))
      .sort((a, b) => a.fresh - b.fresh || a.off - b.off || a.index - b.index).slice(0, limit).map(({ feed }) => feed));
    selected = selected.filter(feed => !matches(feed) || nearest.has(feed));
  }
  return selected;
}

/**
 * Until when an answer to the query may be kept (X-Scooter-Keep-Seconds): until the oldest data
 * it holds of a feed whose data may be kept only so long (`retention`, server/cadence.ts) passes
 * its cap; for the zoomed-out map, that of the city totals. undefined for an answer holding none.
 */
export function answerKeepUntil(snapshot: MobilitySnapshot, query: FeedQuery, zoom: number | null, now: number,
  retention: (feedId: string) => number | undefined): number | undefined {
  if (query.outsideCoverage) return undefined;
  if (zoom !== null && zoom <= CITY_OVERVIEW_MAX_ZOOM) return snapshot.overview.keepUntil;
  const until = feedsForQuery(snapshot, query, zoom).flatMap(feed => {
    const cap = retention(feed.id);
    return cap !== undefined && !feed.skipped && feed.vehicles.length && showsPositions(feed, now) ? [feed.observedAt + cap] : [];
  });
  return until.length ? Math.min(...until) : undefined;
}

/** The id of a feed's reads of the viewport, among the observations (rydeWatchedViews.ts). */
export const viewReadsOf = (feedId: string) => `${feedId}_view`;

/**
 * A circle a read listed every scooter of some feeds in, at `at`: their positions seen there before it
 * are gone, live or faded. In Augsburg on 7 November 2026 Ryde's read of the view drew its scooters
 * where they now were, and their old positions stood faded beside them.
 */
export interface ListedArea {
  feeds: ReadonlySet<string>;
  at: number;
  lat: number;
  lng: number;
  radiusM: number;
}

export interface SnapshotQueryOptions {
  /** Recent positive observations of the viewport; never full-feed replacements. */
  observations?: FeedSnapshot[];
  /** Where the observations listed every scooter: the only absence they claim. */
  listedAreas?: readonly ListedArea[];
  /**
   * Feeds being collected again for this request, which the response did not
   * wait for. It says so with meta.refreshing and asks to be polled again soon.
   */
  refreshing?: ReadonlySet<string>;
  /** First reads of a new viewport: recent observations elsewhere must not delay their follow-up. */
  awaitingView?: ReadonlySet<string>;
  /**
   * Feeds in view the request left idle (demandedFeeds). One whose positions are too old to show
   * stands faded where its scooters were last seen, and counts neither as served nor as failed; too
   * old to stand faded, of an app the answer holds nothing else of, it makes the answer stale and its
   * app named late (querySnapshot's `late`). So does one asked for whose collection waits for its client's requests,
   * with nothing recent to show (FeedScheduler.held).
   */
  idleInView?: ReadonlySet<string>;
  /**
   * Of the feeds refreshing, those quick to collect with no positions to show yet: the response
   * asks to be polled again at once (followUpMs 0), and the next request waits for them.
   */
  comingSoon?: ReadonlySet<string>;
  /**
   * Of the feeds refreshing, those slow to collect whose sweep has just begun and publishes its first scooters within a
   * second or two: until it has, the response asks to be polled again after FIRST_POSITIONS_RETRY_MS.
   */
  firstComing?: ReadonlySet<string>;
  /** How old a slow feed's last positions may be to stand faded: LAST_SEEN_MAX_AGE_MS when not given. */
  lastSeenMaxAgeMs?: (feedId: string) => number | undefined;
}

/**
 * The answer with the feeds of its box whose operator's map has emptied without a word (emptiedFeeds.ts) among its
 * failedSources: the map then says it has no data from the operator, rather than that no scooter stands there. It names
 * only an operator with no scooter in view (dataHealth.ts). They were read, so partial and sources stay as they were.
 * One beside the town in view is left out where another feed of its operator answers for the middle of the box: Akron's
 * streets beside Kent have their own data from Spin.
 */
function withEmptied(response: ScooterResponse, snapshot: MobilitySnapshot, query: FeedQuery, zoom: number | null): ScooterResponse {
  if (!(query.vehicleKinds ?? SCOOTERS_ONLY).has('scooter')) return response;
  const feeds = feedsForQuery(snapshot, query, zoom), ids = new Set(emptiedAmong(feeds));
  if (!ids.size) return response;
  const middle = boundsCenter(query.bounds);
  const answering = new Set(feeds.filter(feed => !ids.has(feed.id) && offPoint(feed, middle) === 0).map(feed => feed.provider));
  const emptied = feeds.filter(feed => ids.has(feed.id) && (!answering.has(feed.provider) || offPoint(feed, middle) === 0)).map(feed => feed.id);
  if (!emptied.length) return response;
  return { ...response, meta: { ...response.meta, failedSources: [...new Set([...response.meta.failedSources, ...emptied])] } };
}

/**
 * The answer to the query from the snapshot, naming the providers ScootRadar no longer shows in its box
 * (withUnsupported), whose towns are outside coverage when no other operator runs there, as Ryde's in Umeå.
 */
export function querySnapshot(snapshot: MobilitySnapshot, query: FeedQuery, zoom: number | null, now = Date.now(),
  options: SnapshotQueryOptions = {}): ScooterResponse {
  const response = withUnsupported(withEmptied(answerSnapshot(snapshot, query, zoom, now, options), snapshot, query, zoom),
    query.bounds, query.vehicleKinds, now);
  const onBreak = onBreakIn(snapshot, query.bounds, query.vehicleKinds, now, response.meta.availableProviders);
  return onBreak.length ? { ...response, meta: { ...response.meta, onBreak } } : response;
}

/**
 * The providers of the view on a break in the town at its centre (providersOnBreak, meta.onBreak), in catalogue order:
 * by the catalogs' pauses, and by the feeds whose operator has closed their season, with since when the cache has
 * seen them closed. Of the providers that run in the view (the answer's availableProviders, when given), for scooters
 * alone.
 */
export function onBreakIn(snapshot: MobilitySnapshot, bounds: MapBounds, kinds: ReadonlySet<VehicleKind> | undefined,
  now: number, running: readonly string[] = providersForViewport(bounds, kinds)): ProviderBreak[] {
  if (!(kinds ?? SCOOTERS_ONLY).has('scooter') || !running.length) return [];
  const town = townAround(boundsCenter(bounds));
  if (!town) return [];
  const closed = new Map(feedLookup(snapshot.feeds).seasonOver.map(feed => [feed.id, feed.seasonOverSince ?? null]));
  return providersOnBreak(town, now, closed)
    .filter(entry => running.includes(entry.provider))
    .sort((a, b) => running.indexOf(a.provider) - running.indexOf(b.provider));
}

function answerSnapshot(snapshot: MobilitySnapshot, query: FeedQuery, zoom: number | null, now: number,
  options: SnapshotQueryOptions): ScooterResponse {
  if (query.outsideCoverage) return scooterResponse({ vehicles: [], meta: emptyHealth() }, zoom, { availableProviders: [] });
  if (zoom !== null && zoom <= CITY_OVERVIEW_MAX_ZOOM) return overviewResponse(snapshot, query, zoom, now);
  // A feed that listed scooters alone still counts while its collection is on its way and it has nothing to show: it may
  // bring bikes, unless its app rents none in the town.
  const candidates = [...feedsForQuery(snapshot, { ...query, providers: undefined }, zoom)
    .filter(feed => !withoutBikes(feed, query.vehicleKinds) && (!scootersAlone(feed, query.vehicleKinds) ||
      (options.refreshing?.has(feed.id) === true && !showsPositions(feed, now)))),
  ...(options.observations ?? [])];
  const relevant = candidates.filter(feed => !query.providers || query.providers.has(feed.provider));
  // One that stands still, read again for this request or not, has nothing newer on its way: it stands as an idle one's.
  const idleInView = new Set([...(options.idleInView ?? []),
    ...candidates.filter(feed => standsStill(feed, now) && !options.refreshing?.has(feed.id)).map(feed => feed.id)]);
  const counted = relevant.filter(feed => !idleInView.has(feed.id) || showsPositions(feed, now));
  const meta = healthFor(counted, now, undefined, options.refreshing, query.vehicleKinds);
  const showing = (feed: FeedSnapshot) => showsPositions(feed, now);
  const quiet = (feed: FeedSnapshot) => quietInPause(feed, now, showing, query.vehicleKinds);
  // Collected again for this request, but quiet in its pause: it is not said to be on its way. Nor is a slow
  // feed whose positions still show: the next request at the usual pace finds its sweep ended, or a Bird
  // area's under way beside them (shownSweep). Watched, it is collected again every minute, so said to be on
  // its way, it kept a map left open on Zürich from 23:37 UTC on 31 October 2026 asking every 3 seconds for
  // 14 hours, about 1,250 requests an hour, by Lime's, Bolt's, Dott's and Bird's rider maps there.
  // A slow feed whose last collection left out a kind asked for (lacksKinds), as a Lime group swept for scooters alone
  // asked for bikes, is on its way all the same: what it would show of that kind comes with its sweep.
  const lacking = (feed: FeedSnapshot) => lacksKinds(feed, query.vehicleKinds);
  const coming = relevant.filter(feed => !feed.skipped && options.refreshing?.has(feed.id) && !quiet(feed) &&
    !(collectsSlowly(feed) && showsPositions(feed, now) && !options.awaitingView?.has(feed.id) && !lacking(feed)));
  const refreshing = coming.length > 0;
  const followUpMs = coming.some(feed => options.comingSoon?.has(feed.id)) ? 0
    : coming.some(feed => options.firstComing?.has(feed.id) && !showsPositions(feed, now) && !shownSweep(feed, now)) ? FIRST_POSITIONS_RETRY_MS
      : REFRESHING_RETRY_SECONDS * 1000;
  // A city whose every feed is in its seasonal pause has nothing to show, which is no failure.
  const asked = counted.filter(feed => !feed.skipped && !quiet(feed));
  // Nothing to show is unavailable only while the cache is behind or starting. When an operator's
  // feed fails, the answer names it, and the map says who is not sharing data rather than
  // that it could not refresh.
  if (asked.length > 0 && !refreshing && asked.every(feed => !showsPositions(feed, now) && !failedAtOperator(feed))) {
    throw new ScooterFeedsUnavailableError(meta.failedSources);
  }
  const requested = (vehicle: Vehicle) => (!query.providers || query.providers.has(vehicle.provider)) &&
    wantsKind(query.vehicleKinds, vehicle) && passesMinimums(vehicle, query, batteryFullRange);
  const { bounds, origin } = query;
  const pick = (into: VehiclesOnce, vehicles: Vehicle[], skip?: (vehicle: Vehicle) => boolean) => {
    for (const vehicle of vehicles) {
      if (!boundsContainPoint(bounds, vehicle.lat, vehicle.lng) || skip?.(vehicle)) continue;
      into.add(vehicle, origin ? { ...vehicle,
        distance_m: Math.round(haversineM(...origin, vehicle.lat, vehicle.lng) * 10) / 10,
      } : vehicle);
    }
  };
  // A position seen before a read that listed its spot without it.
  const gone = (feed: FeedSnapshot, at: number, vehicle: Vehicle) => options.listedAreas?.some(area =>
    area.feeds.has(feed.id) && at < area.at && haversineM(area.lat, area.lng, vehicle.lat, vehicle.lng) <= area.radiusM) === true;
  const unique = new VehiclesOnce();
  // Of each feed read over many minutes whose sweep under way shows beside its last positions, what the sweep has read again.
  const beside = new Map(candidates.flatMap(feed => {
    const sweep = !feed.skipped && showsPositions(feed, now) ? shownSweep(feed, now) : undefined;
    return sweep ? [[feed, sweptAgain(feed, sweep, now)] as const] : [];
  }));
  // Only viewport-observed identities need reconciliation with the full feeds. An observation
  // outside the box can still confirm that its old marker in the box has moved away.
  const newest = new Map<string, number>();
  for (const feed of options.observations ?? []) {
    if (feed.skipped || !showsPositions(feed, now)) continue;
    for (const vehicle of feed.vehicles) {
      const key = vehicleKey(vehicle);
      newest.set(key, Math.max(feed.observedAt, newest.get(key) ?? -Infinity));
    }
  }
  const later = (vehicle: Vehicle, at: number) => {
    const key = vehicleKey(vehicle);
    if (newest.has(key)) newest.set(key, Math.max(at, newest.get(key)!));
  };
  const observed = (vehicle: Vehicle) => newest.size > 0 && newest.has(vehicleKey(vehicle));
  // Whether the view's own reads saw the vehicle after `at`.
  const seenSince = (vehicle: Vehicle, at: number) => newest.size > 0 && at < (newest.get(vehicleKey(vehicle)) ?? -Infinity);
  if (newest.size) for (const feed of candidates) {
    if (feed.skipped) continue;
    const sweep = shownSweep(feed, now), again = beside.get(feed);
    if (showsPositions(feed, now)) for (const vehicle of feed.vehicles) if (!again?.last(vehicle)) later(vehicle, readAt(feed, vehicle));
    if (sweep) for (const vehicle of sweep.vehicles) if (again?.sweep(vehicle) !== false) later(vehicle, sweepReadAt(sweep, vehicle));
  }
  // When each feed's positions shown were seen: its last collection's, the oldest shown of one read over many
  // minutes (beside its sweep under way, of those the sweep has not read again), or its sweep's under way. Per app,
  // the oldest of them, and the oldest and newest of its feeds' reads (lastRead): beside a sweep under way, still
  // its last sweep's, which moves when the next ends (S2).
  const shownSince: number[] = [];
  const oldestShownByProvider = new Map<string, number>();
  const readByProvider = new Map<string, number>();
  const readThroughByProvider = new Map<string, number>();
  const earliest = (times: Map<string, number>, provider: string, at: number) =>
    times.set(provider, Math.min(times.get(provider) ?? Infinity, at));
  // The apps with a feed in view whose read is not complete, as a Lime group waiting for its first after the cache
  // restarts, or partly swept, while another group beside it is read: what that feed would list is not known, so the
  // answer names no read of the app, and a walk cannot take the other group's reads for its scooter's own (fresh-eyes
  // review of 20 November 2026). A viewport observation only adds to its app's feeds, and an app in its pause has none.
  const observations = new Set(options.observations ?? []);
  const unread = new Set<string>();
  for (const feed of candidates) {
    if (feed.skipped) continue;
    const sweep = shownSweep(feed, now), again = beside.get(feed);
    const last = showsPositions(feed, now);
    if (!query.providers || query.providers.has(feed.provider)) {
      if (!last && !observations.has(feed) && !quiet(feed)) unread.add(feed.provider);
      if (last) shownSince.push(oldestShown(feed, now, again));
      else if (sweep) shownSince.push(sweep.vehicles.reduce((oldest, vehicle) => {
        const at = sweepReadAt(sweep, vehicle);
        return now - at <= VEHICLE_MAX_AGE_MS ? Math.min(oldest, at) : oldest;
      }, sweep.reads?.lastAt ?? sweep.startedAt));
      else continue;
      earliest(oldestShownByProvider, feed.provider, shownSince.at(-1)!);
      if (last && feed.observedAt > 0) {
        // A completed empty read counts too. Partial sweeps cannot confirm an absence.
        const read = lastRead(feed);
        earliest(readByProvider, feed.provider, read);
        readThroughByProvider.set(feed.provider, Math.max(readThroughByProvider.get(feed.provider) ?? -Infinity, read));
      }
    }
    // Read at once, with nothing read since: the feed's vehicles all show.
    if (last) pick(unique, feed.vehicles, !feed.reads && !newest.size && !options.listedAreas?.length ? undefined
      : vehicle => !shows(feed, vehicle, now) || again?.last(vehicle) === true ||
        seenSince(vehicle, readAt(feed, vehicle)) || gone(feed, readAt(feed, vehicle), vehicle));
    if (sweep) pick(unique, sweep.vehicles, vehicle => again?.sweep(vehicle) === false ||
      now - sweepReadAt(sweep, vehicle) > VEHICLE_MAX_AGE_MS ||
      seenSince(vehicle, sweepReadAt(sweep, vehicle)) || gone(feed, sweepReadAt(sweep, vehicle), vehicle));
    // Of a feed whose positions show without a kind asked for, as a Lime group swept for scooters alone asked for
    // bikes, its sweep under way shows what it has found of that kind, as a cold feed's shows all it has found.
    const filling = last && !sweep && feed.sweep && lacking(feed) &&
      now - (feed.sweep.reads?.lastAt ?? feed.sweep.startedAt) <= VEHICLE_MAX_AGE_MS ? feed.sweep : undefined;
    if (filling) pick(unique, filling.vehicles, vehicle => feed.kinds!.includes(kindOf(vehicle)) ||
      now - sweepReadAt(filling, vehicle) > VEHICLE_MAX_AGE_MS ||
      seenSince(vehicle, sweepReadAt(filling, vehicle)) || gone(feed, sweepReadAt(filling, vehicle), vehicle));
  }
  // Each scooter last seen where the sweep under way has yet to look, unless it has been seen since.
  const lastSeen = new VehiclesOnce();
  const lastSeenTimes: number[] = [];
  // Per app, when its were seen and whether a collection on its way for this view replaces them: an idle
  // feed's stand as they are until a visit has it collected, which the map says rather than that they are coming.
  const lastSeenProviders = new Map<string, { seenAt: number; updating: boolean }>();
  const comingIds = new Set(coming.map(feed => feed.id));
  const fading = { refreshing: options.refreshing, idle: idleInView };
  for (const feed of candidates) {
    // Of a feed read over many minutes whose last parts show, its first parts' too old to show stand faded, whatever
    // collects it: they are its last, and a scooter a walk heads for does not leave the map as its part grows old.
    const firstParts = !feed.skipped && feed.reads !== undefined && showsPositions(feed, now);
    const maxAgeMs = options.lastSeenMaxAgeMs?.(feed.id);
    // Of a feed in its pause that rents its bikes on (bikesRunInPause), the scooters it last listed are away.
    const bikesAlone = !showing(feed) && snapshotPaused(feed, now) && !backInPause(feed);
    if (!(firstParts || showsLastSeen(feed, now, fading, maxAgeMs)) || quiet(feed)) continue;
    // Where the sweep under way has looked; beside the last positions, what it has read again (sweptAgain).
    const swept = shownSweep(feed, now)?.swept ?? [], again = beside.get(feed);
    const readAgain = (vehicle: Vehicle) => again ? again.last(vehicle) : swept.some(part => boundsContainPoint(part, vehicle.lat, vehicle.lng));
    let seenAt = Infinity;
    pick(lastSeen, feed.vehicles, vehicle => {
      const at = readAt(feed, vehicle);
      if ((bikesAlone && !isBike(vehicle)) || now - at <= VEHICLE_MAX_AGE_MS || now - at > (maxAgeMs ?? LAST_SEEN_MAX_AGE_MS) || unique.has(vehicle) || observed(vehicle) ||
        readAgain(vehicle) || gone(feed, at, vehicle)) return true;
      if (requested(vehicle)) seenAt = Math.min(seenAt, at);
      return false;
    });
    if (!Number.isFinite(seenAt)) continue;
    lastSeenTimes.push(seenAt);
    const known = lastSeenProviders.get(feed.provider);
    const updating = comingIds.has(feed.id) || comingIds.has(viewReadsOf(feed.id));
    lastSeenProviders.set(feed.provider, {
      seenAt: Math.min(known?.seenAt ?? Infinity, seenAt),
      updating: (known?.updating ?? false) || updating,
    });
  }
  // A feed swept without bikes, asked for them (lacksKinds): the bikes its last sweep with them read stand faded where
  // they were seen (keptBikes), as a slow feed's last positions do while it is collected again, and its app is said to be
  // updating while that collection is on its way. Without them, the map and the apps said "No bikes here right now"
  // over a Lime town until its sweep for bikes ended.
  for (const feed of candidates) {
    const kept = feed.keptBikes;
    if (!kept || feed.skipped || !lacking(feed) || quiet(feed) ||
      now - kept.observedAt > (options.lastSeenMaxAgeMs?.(feed.id) ?? LAST_SEEN_MAX_AGE_MS)) continue;
    let seen = false;
    pick(lastSeen, kept.vehicles, vehicle => {
      if (unique.has(vehicle) || observed(vehicle) || gone(feed, kept.observedAt, vehicle)) return true;
      if (requested(vehicle)) seen = true;
      return false;
    });
    if (!seen) continue;
    lastSeenTimes.push(kept.observedAt);
    const known = lastSeenProviders.get(feed.provider);
    lastSeenProviders.set(feed.provider, {
      seenAt: Math.min(known?.seenAt ?? Infinity, kept.observedAt),
      updating: (known?.updating ?? false) || comingIds.has(feed.id),
    });
  }
  const batteryRanges = addBatteryRanges(addBatteryRanges({}, unique.list), lastSeen.list);
  const vehicles = unique.list.filter(requested);
  const previous = lastSeen.list.filter(requested);
  if (query.origin) for (const list of [vehicles, previous]) list.sort((a, b) => (a.distance_m ?? 0) - (b.distance_m ?? 0));
  const observedAt = Math.min(now, ...shownSince);
  const byApp = (times: Map<string, number>, apps?: Set<string>) => Object.fromEntries([...times]
    .filter(([provider]) => !apps || apps.has(provider))
    .map(([provider, at]) => [provider, new Date(Math.min(now, at)).toISOString()]));
  // Each app with positions shown, with when they were read, in every answer. generatedAt holds the oldest position of
  // every app's, so it stays put while one app in view is late or mid-sweep: a walk told a new read of its scooter's
  // app from the same one served again by generatedAt, and never said a scooter was taken. An app's oldest read
  // (shownSince) moves also when another of its feeds in view is read, as one of Lime's groups beside the walked
  // scooter's, or when one comes into or leaves the view; beside it, its newest (readThrough): once the oldest is later
  // than an answer's newest, every feed of the app in view was read since that answer (Desk [373] S-1).
  for (const provider of unread) {
    readByProvider.delete(provider);
    readThroughByProvider.delete(provider);
  }
  const shownSinceByApp = byApp(readByProvider);
  // The apps that make the answer stale (healthFor) and have positions shown, with the oldest's time:
  // the map names the one late app, where in Augsburg on 7 November 2026 it said "Data delayed" without
  // saying whose positions were 14 minutes old.
  const staleApps = new Set(counted.filter(feed => !feed.skipped && !quiet(feed) &&
    (showsPositions(feed, now) ? feed.stale || feed.failed : !failedAtOperator(feed) && options.refreshing?.has(feed.id) === true))
    .map(feed => feed.provider));
  // An app the answer holds nothing of but idle feeds whose positions are too old to show, and too old to stand faded, is
  // late, not absent: as a Ryde group a held visitor's view leaves to its sweeps, every 1 to 3 days, whose positions stand
  // faded 3 hours at most (rydeApp.ts). Such a feed counted neither as served nor as failed, and the answer of Karlstad,
  // where only Ryde runs, had no scooter, said its source skipped and was fresh: the map and the apps said "Live" over "No
  // scooters here right now" (week review of 24 November 2026, C2). It now makes its source stale, as a feed on its way
  // does, and the answer names its app late from its last read (staleProviders), which the map and the apps since
  // 7 November 2026 say as "Ryde data delayed · showing 09:00"; one whose operator failed is named failed, as when asked
  // for. An app with anything else in the answer, positions shown, faded or swept, a read of the view, a collection on
  // its way or a feed counted, as the Lime groups a wide view collects beside those it leaves idle, is left as it was.
  const heard = new Set([...counted.filter(feed => !feed.skipped && !quiet(feed)).map(feed => feed.provider),
    ...oldestShownByProvider.keys(), ...lastSeenProviders.keys()]);
  const late = relevant.filter(feed => idleInView.has(feed.id) && !feed.skipped && !heard.has(feed.provider) &&
    (feed.observedAt > 0 || failedAtOperator(feed)) && !showsPositions(feed, now) && !quiet(feed) &&
    now - feed.observedAt > (options.lastSeenMaxAgeMs?.(feed.id) ?? LAST_SEEN_MAX_AGE_MS));
  const health = late.length ? healthFor([...counted, ...late], now, undefined,
    new Set([...options.refreshing ?? [], ...late.map(feed => feed.id)]), query.vehicleKinds) : meta;
  const lateSince = new Map<string, number>();
  for (const feed of late) if (!failedAtOperator(feed)) earliest(lateSince, feed.provider, feed.observedAt);
  const staleProviders = { ...byApp(oldestShownByProvider, staleApps), ...byApp(lateSince) };
  const response = scooterResponse({ vehicles, meta: health, batteryRanges }, zoom, {
    ...(health.stale ? { staleProviders } : {}),
    ...(readByProvider.size ? { shownSince: shownSinceByApp, readThrough: byApp(readThroughByProvider) } : {}),
    generatedAt: new Date(observedAt).toISOString(),
    expiresAt: new Date(observedAt + VEHICLE_MAX_AGE_MS).toISOString(),
    refreshAfterSeconds: refreshing ? REFRESHING_RETRY_SECONDS : 60,
    ...(refreshing ? { refreshing: true, followUpMs } : {}),
    ...(lastSeenTimes.length ? { lastSeenAt: new Date(Math.min(...lastSeenTimes)).toISOString() } : {}),
    availableProviders: providersForViewport(query.bounds, query.vehicleKinds),
    ...seasonOverIn(snapshot, query.bounds, now),
  }, previous, Object.fromEntries([...lastSeenProviders].map(([provider, { seenAt, updating }]) =>
    [provider, { seenAt: new Date(seenAt).toISOString(), updating }])));
  // The bike stations in view, where the bikes show one by one: those of the feeds whose positions show, with the bikes of
  // the answer docked at each counted (docs/bikes-beta.md, "Stations").
  if (response.meta.mode === 'vehicles' && wantsBikes(query.vehicleKinds)) {
    const stations = answerStations(relevant.filter(feed => !feed.skipped && feed.stations && showsPositions(feed, now))
      .flatMap(feed => feed.stations!), vehicles, station => boundsContainPoint(query.bounds, station.lat, station.lng), query.origin);
    if (stations.length) response.stations = stations;
  }
  if (zoom !== null && zoom >= PARKING_MIN_ZOOM) {
    // Bays that came with the feed's last read stand as long as its scooters: one nobody looks at is read every 20 minutes,
    // and the first answer of a street there showed its scooters with "Parking bays unavailable right now" until the next,
    // 3 seconds later. Those the last reads came without, as when the station status fails, go after 5 minutes.
    const baysUntil = (feed: FeedSnapshot) => feed.parking!.until ?? feed.parking!.observedAt +
      (feed.observedAt - feed.parking!.observedAt <= PARKING_MAX_AGE_MS ? VEHICLE_MAX_AGE_MS : PARKING_MAX_AGE_MS);
    const shown = (feed: FeedSnapshot) => !!feed.parking && now <= baysUntil(feed);
    // The app maps' feeds collect no parking, so none of theirs is missing: RideMovi's are shown where it lists them. Nor is that of a feed whose operator lists
    // nothing (skipped), as Dott's in Düsseldorf or Bird's in Lisbon and New York, nor of one taken down for its seasonal
    // pause, as Dott's in Trondheim until March: the dock said there "Parking data unavailable right now", whatever the
    // other operators' bays, until December 2026. Nor of one that answers in its pause with an empty list, as Ryde's and
    // Voi's there: the cache reads no parking of it (collectFeed.ts).
    // With bikes alone, the bays of the apps that rent bikes in the town, by the catalogs (Desk [796]), or list one: not by
    // the feeds that count above, which left out Ryde's bays in Bærum, whose bikes were away for the winter.
    const parks = bikesAlone(query.vehicleKinds)
      ? feedsForQuery(snapshot, query, zoom).filter(feed => feedRentsBikes(feed) || hasBike(feed.vehicles)) : relevant;
    const unread = (feed: FeedSnapshot) => feed.skipped || quiet(feed) || (snapshotPaused(feed, now) && (feed.failed || !feed.vehicles.length));
    const systems = parks.filter(feed => shown(feed) || (collectsParking(feed) && !unread(feed)));
    const available = systems.filter(shown);
    response.meta.parkingExpiresAt = new Date(Math.min(available.length ? Infinity : now + PARKING_MAX_AGE_MS, ...available.map(baysUntil))).toISOString();
    response.parking = available.flatMap(feed => feed.parking!.locations)
      .filter(location => boundsContainPoint(query.bounds, location.lat, location.lng) && spotShownTo(query.vehicleKinds, location))
      .map(({ id, provider, name, lat, lng, mandatory }) => ({ id, provider, name, lat, lng, mandatory }));
    response.meta.parkingStatus = !systems.length ? 'skipped' : available.length === 0 ? 'failed'
      : available.length < systems.length ? 'partial' : available.some(feed => feed.parking!.stale) ? 'stale' : 'fresh';
  }
  return response;
}
