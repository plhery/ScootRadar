import { createHash, randomBytes } from 'node:crypto';
import { monitorEventLoopDelay } from 'node:perf_hooks';
import { COUNTRY_NAMES } from '../src/generated/countries';
import { LAST_SEEN_MAX_AGE_MS, VEHICLE_MAX_AGE_MS } from '../src/lib/dataFreshness';
import { standbyNationalFeed } from '../src/lib/feedCoverage';
import { COUNTRY_SOURCES, collectsParking, isBikesOnlyFeed } from '../src/lib/regionalScooterSystems';
import type { MobilitySnapshot } from '../src/lib/scooterSnapshots';
import { feedCurfewed } from '../src/lib/feedCurfews';
import { feedPaused } from '../src/lib/seasonalPauses';
import { feedLeft } from '../src/lib/departedProviders';
import type { Vehicle } from '../src/lib/types';
import { isBike } from '../src/lib/vehicleKinds';
import { ALWAYS_FAST, feedState, parkingUp, type FeedCadence, type FeedState } from './feedStateLog';
import type { CollectionReason, FeedCadenceMode } from './feedScheduler';
import type { VisitorCounts } from './visitorLedger';
import type { MapChecks } from './mapChecks';

interface FeedLabels { id: string; source: string; provider: string }
type Labels = Record<string, string>;

const FEED_STATES: FeedState[] = ['ok', 'failing', 'expired'];
// The country of each catalog's source; the others (national, hopp, publibike) are Swiss.
const COUNTRY_OF_SOURCE = new Map<string, string>(Object.entries(COUNTRY_SOURCES)
  .map(([country, source]) => [source, COUNTRY_NAMES[country as keyof typeof COUNTRY_SOURCES].en]));
const countryOf = (source: string) => COUNTRY_OF_SOURCE.get(source) ?? COUNTRY_NAMES.CH.en;
const EVENT_LOOP_RESOLUTION_MS = 20;
const LIME_WAKE_WINDOW_MS = 15 * 60_000;
// The visitors of a window by the Lime refreshes they set off in it: up to 1, 3, 7, 15, and more.
const LIME_WAKE_BUCKETS: [string, number][] = [['1', 1], ['2-3', 3], ['4-7', 7], ['8-15', 15], ['16+', Infinity]];
const LIME_WAKE_MAX_CLIENTS = 10_000;
/** How old a Lime group's positions were when a request looked at it (recordLimeGroupView): faded past 15 minutes. */
const LIME_VIEW_AGES: [string, number][] = [['1m', 60_000], ['2m', 2 * 60_000], ['5m', 5 * 60_000], ['15m', VEHICLE_MAX_AGE_MS], ['3h', LAST_SEEN_MAX_AGE_MS]];
/** The bounds, in seconds, of the buckets of the refreshes' times. */
export const REFRESH_BUCKETS = [1, 2, 3, 5, 7.5, 10, 15, 20, 30, 45, 60, 90, 120, 180, 300, 600, 1200];
/** A refresh asked for whose collection has not ended after this is forgotten. */
const REFRESH_FORGET_MS = 60 * 60_000;
/**
 * How long a visitor waited, from the request that asked for the feed: for its collection to start
 * (a slot on its host or account), for its first scooters to be published (a sweep's nearest the
 * view, or all of them), and for it to end.
 */
type RefreshPhase = 'start' | 'first' | 'done';
/**
 * How a refresh asked for ended: its collection succeeded or failed, or its watch lapsed before it started
 * (abandoned: a group the visitor panned past, which then waits as an idle feed, FeedScheduler.lapse).
 */
type RefreshOutcome = 'ok' | 'failed' | 'abandoned';

interface MetricsSources {
  /** How often each feed is meant to be collected, which its state is judged by. */
  cadence?: FeedCadence;
  /** How many feeds are on each cadence now. */
  cadenceModes?: (now: number) => Record<FeedCadenceMode, number>;
  /** Requests sent to operators since the start, by kind. */
  upstreamRequests?: () => Record<string, number>;
  /** Lime requests by a manifest's non-secret account id, including idle accounts at zero, and Lime's 429s to them. */
  limeAccountRequests?: () => readonly { account: string; status: number; metadata: number; lent?: number; throttled?: number; bikes?: number }[];
  /** The Lime calls the address's budget held though their account had a turn, and how long in all (PaceGate). */
  limeAddressHeld?: () => { requests: number; ms: number };
  /** The capped Lime views read again after those under them, and the vehicles only those reads listed. */
  limeParentReads?: () => { views: number; vehicles: number };
  /** RideMovi vehicles of a type the cache does not know, left off the map, by type (ridemoviUnknownTypes). */
  ridemoviUnknownTypes?: () => ReadonlyMap<string, number>;
  /** Answers of a docked share's own station list whose shape its reader does not know, by reader (src/lib/sourceShape.ts). */
  sourceShapeErrors?: () => ReadonlyMap<string, number>;
  /** Fields of the replies that data/feed-fields.json doesn't know, by reader, and how many hosts fill each (src/lib/feedFields.ts). */
  feedFieldsUnread?: () => { reader: string; field: string; hosts: number }[];
  /** What a rider would see wrong though every feed answers (server/mapChecks.ts), once looked for. */
  mapChecks?: () => MapChecks | undefined;
  /** Of each feed whose zones were read, the areas told to be its operator's edge, and the bans to look at (server/zoneEdges.ts). */
  zoneEdges?: () => { feed: string; edges: number; doubted: number }[];
  /** How far each swept Whoosh feed's ride area reached past its reviewed coverage, in metres (whooshRideAreaOvershoots). */
  whooshRideAreaOvershoots?: () => ReadonlyMap<string, number>;
  /** Voi's NRW.Mobidrom feeds: whether each one's rider-map zone stands in now, its stops and their calls (nrwVoiFallback.ts). */
  voiFallback?: () => readonly { feed: string; active: boolean; stops: number; calls: number }[];
  /** Pricing plans fetched again for scooters naming plans they did not list, by outcome. */
  planRefreshes?: () => Record<string, number>;
  /** How full the cache of operators' documents is, and how many it dropped to make room. */
  upstreamCache?: () => { entries: number; capacity: number; evictions: number };
  /**
   * Whether the feed is in its seasonal pause; feedPaused from the catalogs by default. A feed whose operator says
   * its season is over is paused too, and in the cache one collected through a silent worker (scooter-cache.ts).
   */
  paused?: (feedId: string, now: number) => boolean;
  /** Whether a night ban holds at every service area of the feed; feedCurfewed by default. */
  curfewed?: (feedId: string, now: number) => boolean;
  /** The visitors of the closed quarter hours by requests and areas (visitorLedger.ts). */
  visitors?: (now: number) => VisitorCounts;
}

/**
 * The feeds the gauges of each feed's state cover, scootradar_feed_paused among them, as /health's pausedFeeds
 * does: those attempted, as in the feed state log a feed not attempted yet has no state to speak of. A
 * skipped feed, whose operator lists nothing at all (Bird out of season, a Dott region it has paused), has
 * no state either, but holds no scooter, which the empty-feed alert counts. Not the Swiss systems
 * sharedmobility.ch keeps listing after their operator stopped: they are skipped as inactive for good. Nor
 * Lime's groups standing by for a national feed that serves.
 */
export function gaugedFeeds<F extends { id: string; source: string; attemptedAt: number; skipped: boolean }>(feeds: readonly F[]): F[] {
  return feeds.filter(feed => feed.attemptedAt > 0 && (!feed.skipped || (feed.source !== 'national' && !standbyNationalFeed(feed.id))));
}

/**
 * Prometheus metrics of the snapshot server, in the text exposition format.
 * Labels hold feed ids, sources, providers, routes and status codes only:
 * never a map URL, coordinates or a caller's address. Feed states come from
 * the snapshot at scrape time; collections and requests are counted as they
 * happen, from zero since the process started.
 */
export function createSnapshotMetrics(version = 'local', sources: MetricsSources = {}) {
  const cadence = sources.cadence ?? ALWAYS_FAST;
  const paused = sources.paused ?? feedPaused;
  const curfewed = sources.curfewed ?? feedCurfewed;
  // Each feed's labels, written once, and the counts of each list of vehicles, which a feed collected again
  // replaces with a new one and never changes in place. Rendered afresh, the gauges of 7,900 feeds and 1.24
  // million vehicles, three passes over them since the bikes, held the event loop about half a second at
  // each scrape by name, twice a minute, and a second or more 19 times on 30 November 2026.
  const feedLabels = new Map<string, { source: string; provider: string; text: string }>();
  const feedLabelText = (feed: FeedLabels) => {
    let entry = feedLabels.get(feed.id);
    if (entry?.source !== feed.source || entry.provider !== feed.provider) {
      entry = { source: feed.source, provider: feed.provider, text: labelText({ feed: feed.id, source: feed.source, provider: feed.provider }) };
      feedLabels.set(feed.id, entry);
    }
    return entry.text;
  };
  const vehicleCounts = new WeakMap<readonly Vehicle[], { scooters: number; priced: number; bikes: number }>();
  const countsOf = (vehicles: readonly Vehicle[]) => {
    let counts = vehicleCounts.get(vehicles);
    if (!counts) {
      counts = { scooters: 0, priced: 0, bikes: 0 };
      for (const vehicle of vehicles) {
        if (isBike(vehicle)) counts.bikes++;
        else if (vehicle.pricing) { counts.scooters++; counts.priced++; } else counts.scooters++;
      }
      vehicleCounts.set(vehicles, counts);
    }
    return counts;
  };
  const collections = new Map<string, { text: string; ok: number; failed: number; seconds: number }>();
  const starts = new Map<CollectionReason, number>();
  const waits = { collected: 0, timeout: 0 };
  const requests = new Map<string, { labels: Labels; count: number }>();
  const requestSeconds = new Map<string, { count: number; seconds: number }>();
  let geoapifyRequests = 0;
  const noZones = new Map<string, number>();
  const auditPlaces = { elsewhere: 0, daily: 0 };
  let auditElsewhereAt = 0;
  let loweredZooms = 0;
  let ownLoweredZooms = 0;
  let discoveredAt = 0;
  const eventLoop = monitorEventLoopDelay({ resolution: EVENT_LOOP_RESOLUTION_MS });
  eventLoop.enable();
  // The Lime refreshes each visitor set off in the current 15 minutes (UTC quarter hours), by a hash of
  // their address salted afresh by each process: no address is kept, and the hashes go when the window
  // closes, into the buckets' counts. They tell whether a few visitors take most of Lime's accounts'
  // requests, for a cap on each visitor, or everyone, for a fourth account.
  const salt = randomBytes(16);
  let limeWindow = 0;
  const limeWakesOf = new Map<string, number>();
  const limeWakeClients = new Map(LIME_WAKE_BUCKETS.map(([bucket]) => [bucket, 0]));
  const limeWakes = new Map(LIME_WAKE_BUCKETS.map(([bucket]) => [bucket, 0]));
  // The Lime groups the requests looked at, by what the map had of each (recordLimeGroupView).
  const limeGroupViews = new Map<string, { labels: Labels; count: number }>();
  // The refreshes requests asked for, by feed, until their collection ends; and their times and outcomes, by kind.
  const running = new Set<string>();
  const asked = new Map<string, { labels: Labels; at: number; startedAt?: number; firstAt?: number }>();
  const refreshTimes = new Map<string, { labels: Labels; buckets: number[]; seconds: number; count: number }>();
  const refreshOutcomes = new Map<string, { labels: Labels; count: number }>();
  const countRefresh = (labels: Labels, outcome: RefreshOutcome) => {
    const key = `${labels.provider} ${labels.map} ${labels.kind} ${outcome}`;
    const counted = refreshOutcomes.get(key) ?? { labels: { ...labels, outcome }, count: 0 };
    counted.count++;
    refreshOutcomes.set(key, counted);
  };
  const observeRefresh = (labels: Labels, phase: RefreshPhase, ms: number) => {
    const key = `${labels.provider} ${labels.map} ${labels.kind} ${phase}`;
    const entry = refreshTimes.get(key) ?? { labels: { ...labels, phase }, buckets: REFRESH_BUCKETS.map(() => 0), seconds: 0, count: 0 };
    const seconds = Math.max(0, ms) / 1000;
    REFRESH_BUCKETS.forEach((bound, index) => { if (seconds <= bound) entry.buckets[index]++; });
    entry.seconds += seconds;
    entry.count++;
    refreshTimes.set(key, entry);
  };
  const closeLimeWindow = (now: number) => {
    const window = Math.floor(now / LIME_WAKE_WINDOW_MS);
    // Two renders under way at once each close it as of their own time: one of a time gone by closes nothing.
    if (window <= limeWindow) return;
    for (const count of limeWakesOf.values()) {
      const [bucket] = LIME_WAKE_BUCKETS.find(([, most]) => count <= most)!;
      limeWakeClients.set(bucket, limeWakeClients.get(bucket)! + 1);
      limeWakes.set(bucket, limeWakes.get(bucket)! + count);
    }
    limeWakesOf.clear();
    limeWindow = window;
  };

  return {
    recordCollection(feed: FeedLabels, failed: boolean, seconds: number) {
      const entry = collections.get(feed.id)
        ?? { text: labelText({ feed: feed.id, source: feed.source, provider: feed.provider }), ok: 0, failed: 0, seconds: 0 };
      if (failed) entry.failed++; else entry.ok++;
      entry.seconds += seconds;
      collections.set(feed.id, entry);
    },
    recordRequest(route: string, status: number, seconds: number) {
      const key = `${route} ${status}`;
      const entry = requests.get(key) ?? { labels: { route, status: String(status) }, count: 0 };
      entry.count++;
      requests.set(key, entry);
      const timing = requestSeconds.get(route) ?? { count: 0, seconds: 0 };
      timing.count++;
      timing.seconds += seconds;
      requestSeconds.set(route, timing);
    },
    recordDiscovery(at = Date.now()) { discoveredAt = at; },
    recordCollectionStart(reason: CollectionReason) { starts.set(reason, (starts.get(reason) ?? 0) + 1); },
    /** A request waited for the collection of feeds whose positions had expired. */
    recordWait(collected: boolean) { waits[collected ? 'collected' : 'timeout']++; },
    /** An answer about a town's zones that had none there or near, though all were read: its map says "Zones not known here". */
    recordNoZones(town: string) { noZones.set(town, (noZones.get(town) ?? 0) + 1); },
    /** Requests an address search on the Worker sent to Geoapify. */
    recordGeoapifyRequests(count: number) { geoapifyRequests += count; },
    /** A request with our audit token from none of our places, as the Worker tells (src/lib/auditPlaces.ts). */
    recordAuditPlace(place: 'elsewhere' | 'daily', now = Date.now()) {
      auditPlaces[place]++;
      if (place === 'elsewhere') auditElsewhereAt = now;
    },
    /** A request for scooters whose box was too large for its zoom, answered at a lower one (scooterAnswerZoom). */
    /** `ours`: asked by one of our own scripts, counted apart (scootradar_own_checks_total). */
    recordLoweredZoom(ours = false) { if (ours) ownLoweredZooms++; else loweredZooms++; },
    /**
     * A request asked for the feed to be collected again, as its data was over a minute old: `cold` when it
     * had no position recent enough to show, so the visitor waits for its scooters, else `warm`. The first
     * request times the refresh; the others asking meanwhile join it.
     */
    recordRefreshAsked(feed: FeedLabels, app: boolean, cold: boolean, now = Date.now()) {
      for (const [id, entry] of asked) if (!running.has(id) && now - entry.at > REFRESH_FORGET_MS) asked.delete(id);
      if (asked.has(feed.id)) return;
      asked.set(feed.id, { labels: { provider: feed.provider, map: app ? 'app' : 'feed', kind: cold ? 'cold' : 'warm' }, at: now });
    },
    /**
     * Nobody asks for the feed any more: its watch lapsed before its collection started, which then goes on
     * as an idle one (FeedScheduler's onLapse). Its wait is no visitor's, so it is not timed, but it counts as
     * abandoned: it had not started a whole watch (a minute at least, two to ten in production) after the last
     * request asking, so not within 15 seconds of the first. A request asking for the feed again times a refresh of its own.
     */
    recordRefreshLapsed(id: string) {
      if (running.has(id)) return;
      const entry = asked.get(id);
      if (!entry) return;
      asked.delete(id);
      countRefresh(entry.labels, 'abandoned');
    },
    /** The feed's collection started; one under way when the request came answers it from then. */
    recordRefreshStarted(id: string, now = Date.now()) {
      running.add(id);
      const entry = asked.get(id);
      if (entry && entry.startedAt === undefined) entry.startedAt = now;
    },
    /** A sweep of the feed published the scooters it had found so far. */
    recordRefreshProgress(id: string, now = Date.now(), vehicleCount = 1) {
      if (vehicleCount === 0) return;
      const entry = asked.get(id);
      if (entry && entry.firstAt === undefined) entry.firstAt = now;
    },
    /** The feed's collection ended and its scooters were published, or it failed. */
    recordRefreshEnded(id: string, failed: boolean, now = Date.now()) {
      running.delete(id);
      const entry = asked.get(id);
      if (!entry) return;
      asked.delete(id);
      countRefresh(entry.labels, failed ? 'failed' : 'ok');
      if (failed) return;
      observeRefresh(entry.labels, 'start', (entry.startedAt ?? entry.at) - entry.at);
      observeRefresh(entry.labels, 'first', (entry.firstAt ?? now) - entry.at);
      observeRefresh(entry.labels, 'done', now - entry.at);
    },
    /** A visitor's request (`client`, its address) set off the refresh of `count` Lime rider-map feeds. */
    recordLimeWakes(client: string, count: number, now = Date.now()) {
      if (!count) return;
      closeLimeWindow(now);
      const id = createHash('sha256').update(salt).update(client).digest('base64url');
      if (!limeWakesOf.has(id) && limeWakesOf.size >= LIME_WAKE_MAX_CLIENTS) return;
      limeWakesOf.set(id, (limeWakesOf.get(id) ?? 0) + count);
    },
    /**
     * A request looked at a Lime rider-map group: how old the positions it was shown were (LIME_VIEW_AGES), `none` past
     * `fadesMs`, how old they may be to stand faded, or before its first collection; `held` when its next collection
     * waited for its account's hour (LIME_HOUR in limeApp.ts), and whether it stands by for a Swiss national feed.
     */
    recordLimeGroupView(feed: { id: string; observedAt: number }, held: boolean, now = Date.now(), fadesMs = LAST_SEEN_MAX_AGE_MS) {
      const age = now - feed.observedAt;
      const labels: Labels = { shown: age > Math.max(fadesMs, VEHICLE_MAX_AGE_MS) ? 'none' : LIME_VIEW_AGES.find(([, most]) => age <= most)?.[0] ?? '3d', held: held ? 'yes' : 'no',
        market: standbyNationalFeed(feed.id) ? 'swiss' : 'other' };
      const key = `${labels.shown} ${labels.held} ${labels.market}`;
      const counted = limeGroupViews.get(key) ?? { labels, count: 0 };
      counted.count++;
      limeGroupViews.set(key, counted);
    },
    /**
     * countersOnly: the counters alone, for Prometheus's scrape of each container by its address, whose
     * job keeps only them (summed across the two containers of a deploy); the scrape by name reads the
     * gauges. It skips the per-feed gauges, most of a render's work, and leaves the event loop's delay
     * to the scrape by name, which then reads it over the 30 s since its own previous scrape rather
     * than the 15 s since the other job's.
     */
    render(snapshot: MobilitySnapshot | undefined, now = Date.now(), countersOnly = false): string {
      return [...this.chunks(snapshot, now, countersOnly)].join('');
    },
    /**
     * The render in parts, a family of each feed's gauges or a few families of counters at a time, which together
     * make the same text: the server sends each as it comes and lets the event loop run between them. Whole, the
     * full render held the loop 100 to 300 ms with its 9.8 MB of text, and the collections that ended meanwhile
     * waited behind it, as did the other job's scrape a second later (docs/OBSERVABILITY.md, Metrics).
     */
    *chunks(snapshot: MobilitySnapshot | undefined, now = Date.now(), countersOnly = false): Generator<string, void, undefined> {
      const out: string[] = [];
      // The lines since the previous part, each ending in a line break.
      const flush = () => {
        const text = out.length ? `${out.join('\n')}\n` : '';
        out.length = 0;
        return text;
      };
      const header = (name: string, type: string, help: string) => out.push(`# HELP ${name} ${help}`, `# TYPE ${name} ${type}`);
      const metric = (name: string, type: string, help: string, samples: [Labels, number][]) => {
        header(name, type, help);
        for (const [labels, value] of samples) out.push(`${name}${formatLabels(labels)} ${value}`);
      };
      // One sample of each feed, its labels and then `more` of them (",name=\"value\"").
      const feedMetric = <F extends FeedLabels>(name: string, type: string, help: string, of: readonly F[], value: (feed: F) => number,
        more: (feed: F) => string = () => '') => {
        header(name, type, help);
        for (const feed of of) out.push(`${name}{${feedLabelText(feed)}${more(feed)}} ${value(feed)}`);
      };
      // As in the feed state log, a feed not attempted yet has no state to speak of.
      const feeds = (snapshot?.feeds ?? []).filter(feed => feed.attemptedAt > 0 && !feed.skipped);
      const counted = gaugedFeeds(snapshot?.feeds ?? []);
      // A feed retired from the catalog stops counting.
      if (snapshot) {
        const catalog = new Set(snapshot.feeds.map(feed => feed.id));
        for (const id of collections.keys()) if (!catalog.has(id)) collections.delete(id);
        for (const id of feedLabels.keys()) if (!catalog.has(id)) feedLabels.delete(id);
      }

      if (!countersOnly) {
        metric('scootradar_build_info', 'gauge', 'The running commit.', [[{ version }, 1]]);
        metric('scootradar_snapshot_updated_timestamp_seconds', 'gauge', 'When a collection last changed the snapshot.',
          snapshot ? [[{}, seconds(snapshot.updatedAt)]] : []);
        metric('scootradar_overview_generated_timestamp_seconds', 'gauge', 'When the city totals were last rebuilt.',
          snapshot ? [[{}, seconds(snapshot.overview.generatedAt)]] : []);
        metric('scootradar_discovery_success_timestamp_seconds', 'gauge', 'When the feed catalog was last discovered.',
          discoveredAt ? [[{}, seconds(discoveredAt)]] : []);
        yield flush();
        // Each feed's state, judged once for all its gauges.
        const states = new Map<string, FeedState>();
        const stateOf = (feed: typeof counted[number]) => {
          let state = states.get(feed.id);
          if (state === undefined) states.set(feed.id, state = feedState(feed, now, cadence));
          return state;
        };
        header('scootradar_feed_state', 'gauge',
          'ok: served. failing: the last collection failed, the previous positions are still served. expired: nothing is served and the map says the provider is not sharing data.');
        for (const feed of feeds) {
          const state = stateOf(feed), labels = feedLabelText(feed);
          for (const candidate of FEED_STATES) out.push(`scootradar_feed_state{${labels}${STATE_LABELS[candidate]}} ${candidate === state ? 1 : 0}`);
        }
        yield flush();
        feedMetric('scootradar_feed_paused', 'gauge',
          'Whether every service area of the feed is in its seasonal pause, as Montréal each winter, or its operator says its season is over, as Whoosh in Almaty: it may serve nothing, the map says the town is paused for the season, and the feed-stopped and feed-empty alerts ignore it. In the cache, a feed collected through a worker that has stopped asking for jobs, as the Ryde bridge paused on its Mac, is paused too until the worker asks again, though the map does not say so.',
          counted, feed => feed.seasonOver || paused(feed.id, now) ? 1 : 0);
        yield flush();
        feedMetric('scootradar_feed_left', 'gauge',
          '1 for a feed still read in a town its operator has left (data/departed-providers.json); the others have none.',
          counted.filter(feed => feedLeft(feed.id, now)), () => 1);
        yield flush();
        feedMetric('scootradar_feed_curfewed', 'gauge',
          'Whether a night ban holds at every service area of the feed, as in Trondheim on Friday and Saturday nights, or at the one its operator closes them all for, as Voi closes Sandnes with Stavanger: its operator may take the feed down until morning, and the feed-stopped alert waits for the ban to end.',
          counted, feed => curfewed(feed.id, now) ? 1 : 0);
        yield flush();
        // The scooters and the bikes beside them (docs/bikes-beta.md) apart: the feed-empty alert and the panels count scooters.
        const held = (feed: typeof counted[number], kind: 'scooters' | 'priced' | 'bikes') =>
          stateOf(feed) === 'expired' ? 0 : countsOf(feed.vehicles)[kind];
        // A feed of bikes alone has no scooters to count, nor to miss: the feed-empty alert would call it empty.
        const scooterFeeds = counted.filter(feed => !isBikesOnlyFeed(feed));
        feedMetric('scootradar_feed_vehicles', 'gauge', 'Available standing scooters held for the feed, 0 once it has expired or while its operator lists none. Not its bikes, scootradar_feed_bikes, nor a feed of bikes alone.',
          scooterFeeds, feed => held(feed, 'scooters'));
        yield flush();
        feedMetric('scootradar_feed_priced_vehicles', 'gauge', 'Of those, the scooters with a price: the rest name no plan, a plan the feed does not list, or one the app cannot show.',
          scooterFeeds, feed => held(feed, 'priced'));
        yield flush();
        feedMetric('scootradar_feed_bikes', 'gauge', 'Available bikes and e-bikes held for the feed beside its scooters (in beta, docs/bikes-beta.md), which the map shows to a reader asking for them; 0 once it has expired.',
          counted, feed => held(feed, 'bikes'));
        yield flush();
        feedMetric('scootradar_feed_info', 'gauge', 'The country of the feed, in English, for the alerts to name.',
          counted, () => 1, feed => countryLabelOf(feed.source));
        yield flush();
        feedMetric('scootradar_feed_observation_timestamp_seconds', 'gauge', 'The source timestamp of the positions held for the feed.',
          feeds.filter(feed => feed.observedAt > 0), feed => seconds(feed.observedAt));
        yield flush();
        feedMetric('scootradar_feed_attempt_timestamp_seconds', 'gauge', 'When the feed was last collected, successfully or not.',
          feeds, feed => seconds(feed.attemptedAt));
        yield flush();
        feedMetric('scootradar_feed_parking_up', 'gauge', 'Whether the feed\'s parking availability is as fresh as its cadence promises, for the regional feeds that collect parking (not the app maps).',
          feeds.filter(collectsParking), feed => parkingUp(feed, now, cadence) ? 1 : 0);
        yield flush();
        if (sources.cadenceModes) {
          metric('scootradar_feeds_by_cadence', 'gauge',
            'Feeds by cadence: always (collected every minute), watched (someone looked recently, every minute), idle.',
            Object.entries(sources.cadenceModes(now)).map(([mode, count]) => [{ cadence: mode }, count]));
        }
        yield flush();
      }
      metric('scootradar_collections_started_total', 'counter',
        'Collections started, by reason: always, watched, wake (a request found the data over a minute old), wide (an app map a view of groups of scooters keeps shown, every ten minutes), idle, retry (an idle feed that failed).',
        [...starts].map(([reason, count]) => [{ reason }, count]));
      metric('scootradar_request_waits_total', 'counter',
        'Requests that waited for feeds whose positions had expired, by whether their collection finished in time.',
        Object.entries(waits).map(([outcome, count]) => [{ outcome }, count]));
      if (sources.upstreamRequests) {
        metric('scootradar_upstream_requests_total', 'counter',
          'Requests sent to operators, by kind: status (positions, parking) or metadata (kept an hour or more).',
          Object.entries(sources.upstreamRequests()).map(([kind, count]) => [{ kind }, count]));
      }
      if (sources.limeAccountRequests) {
        metric('scootradar_lime_account_requests_total', 'counter',
          'Lime requests sent by independently paced production account and request kind.',
          sources.limeAccountRequests().flatMap(row => (['status', 'metadata'] as const).map((kind): [Labels, number] => [{ account: row.account, kind }, row[kind]])));
        metric('scootradar_lime_account_lent_requests_total', 'counter',
          'Of a Lime account\'s status requests, those it made for another account\'s group someone was looking at, whose own account had no turn as soon.',
          sources.limeAccountRequests().map((row): [Labels, number] => [{ account: row.account }, row.lent ?? 0]));
        metric('scootradar_lime_account_bike_requests_total', 'counter',
          'Of a Lime account\'s status requests, those that asked for e-bikes beside scooters, for a group someone viewed with bikes just before (LimeBikeViews in limeApp.ts); the others asked for scooters alone.',
          sources.limeAccountRequests().map((row): [Labels, number] => [{ account: row.account }, row.bikes ?? 0]));
        metric('scootradar_lime_account_throttled_total', 'counter',
          'Of a Lime account\'s requests, those Lime answered with HTTP 429, lent or not: it counts the calls of the cache\'s one address, whichever accounts make them, and the account then cools down for its Retry-After, a minute at least.',
          sources.limeAccountRequests().map((row): [Labels, number] => [{ account: row.account }, row.throttled ?? 0]));
      }
      if (sources.limeParentReads) {
        const again = sources.limeParentReads();
        metric('scootradar_lime_parent_reads_total', 'counter',
          'Lime map views read again after the views they were split into, as Lime listed only the nearest part of what they hold.',
          [[{}, again.views]]);
        metric('scootradar_lime_parent_only_vehicles_total', 'counter',
          'Vehicles those reads listed that the views under them had not: 0 for long means they need not be made.',
          [[{}, again.vehicles]]);
      }
      if (sources.limeAddressHeld) {
        const held = sources.limeAddressHeld();
        metric('scootradar_lime_address_held_total', 'counter',
          'Lime requests held for the fifty calls in any ten seconds the accounts share from the cache\'s one address, though their own account had a turn: how often that budget is reached.',
          [[{}, held.requests]]);
        metric('scootradar_lime_address_held_seconds_total', 'counter',
          'How long those requests waited for it, in all, from when their own account would have let them start.',
          [[{}, round(held.ms / 1000)]]);
      }
      if (sources.ridemoviUnknownTypes) {
        metric('scootradar_ridemovi_unknown_vehicles_total', 'counter',
          'RideMovi vehicles of a type the cache does not know, by type, left off the map: each still counts towards what its reply vouches for, and its type should be looked at (docs/ridemovi-app-map.md).',
          [...sources.ridemoviUnknownTypes()].map(([type, count]): [Labels, number] => [{ type }, count]));
      }
      if (sources.sourceShapeErrors) {
        metric('scootradar_source_shape_errors_total', 'counter',
          'Answers of a docked share\'s own station list, where it has no GBFS feed we read (Malmö by bike\'s, Le Vélo par TBM\'s), whose shape its reader does not know, by reader: its owner changed it, and the reader needs looking at (src/lib/sourceShape.ts).',
          [...sources.sourceShapeErrors()].map(([reader, count]): [Labels, number] => [{ reader }, count]));
      }
      if (sources.feedFieldsUnread && !countersOnly) {
        metric('scootradar_feed_field_unread', 'gauge',
          'Hosts that fill a field no reader of ours has decided on, by reader and field, since the cache started: read it, or say in data/feed-fields.json why not (src/lib/feedFields.ts).',
          sources.feedFieldsUnread().map(({ reader, field, hosts }): [Labels, number] => [{ reader, field }, hosts]));
      }
      const checks = countersOnly ? undefined : sources.mapChecks?.();
      if (checks) {
        metric('scootradar_map_checked_timestamp_seconds', 'gauge', 'When the snapshot was last looked through for what a rider would see wrong.', [[{}, seconds(checks.at)]]);
        metric('scootradar_feed_heap_vehicles', 'gauge',
          'Vehicles of the feed that stand in one spot of 180 m, for the feeds with half of theirs there and 30 or more: a storehouse, as a rule.',
          checks.heaps.map(({ feed, provider, heap }): [Labels, number] => [{ feed, provider }, heap]));
        metric('scootradar_town_opens_on_nothing_vehicles', 'gauge',
          'Vehicles of the town, for the towns that have 20 or more and none in a phone\'s first view of them: their centre (data/town-centres.json) is not where the scooters are.',
          checks.openOnNothing.map(({ town, vehicles }): [Labels, number] => [{ town }, vehicles]));
      }
      if (sources.zoneEdges && !countersOnly) {
        const told = sources.zoneEdges();
        metric('scootradar_zone_edges', 'gauge',
          'No-riding and no-parking areas of the feed told to be its operator\'s own edge, which are drawn when it is shown alone.',
          told.filter(({ edges }) => edges).map(({ feed, edges }): [Labels, number] => [{ feed }, edges]));
        metric('scootradar_zone_bans_doubted', 'gauge',
          'No-riding and no-parking areas of the feed over 1 km² that stay bans for all, though 20 or more of the others\' scooters stand in them and none of its own: fewer than around them, as at an airport.',
          told.filter(({ doubted }) => doubted).map(({ feed, doubted }): [Labels, number] => [{ feed }, doubted]));
      }
      if (sources.whooshRideAreaOvershoots && !countersOnly) {
        metric('scootradar_whoosh_ride_area_overshoot_meters', 'gauge',
          'How far a Whoosh region\'s ride area reached past its reviewed coverage at its last sweep, in metres, by feed: 0 within it. Up to 1 km the region is still swept over its coverage, without the strip beyond; further fails the sweep. Over 0, its bounds need reviewing (docs/whoosh-app-map.md).',
          [...sources.whooshRideAreaOvershoots()].map(([feed, meters]): [Labels, number] => [{ feed }, meters]));
      }
      if (sources.voiFallback) {
        const fallbacks = sources.voiFallback();
        metric('scootradar_voi_fallback_stops_total', 'counter',
          'Stops of a Voi NRW.Mobidrom feed its rider-map zone stood in for, by feed: from the zone\'s first read, once the feed had given no fresh positions for 10 minutes, to the feed serving again (nrwVoiFallback.ts).',
          fallbacks.map(({ feed, stops }): [Labels, number] => [{ feed }, stops]));
        metric('scootradar_voi_fallback_calls_total', 'counter',
          'Calls to Voi\'s rider map made in those stops, by feed: at most one every 2 minutes a feed.',
          fallbacks.map(({ feed, calls }): [Labels, number] => [{ feed }, calls]));
        if (!countersOnly) {
          metric('scootradar_voi_fallback_active', 'gauge', 'Whether the feed\'s rider-map zone stands in for it now: 1 in a stop.',
            fallbacks.map(({ feed, active }): [Labels, number] => [{ feed }, active ? 1 : 0]));
        }
      }
      if (sources.planRefreshes) {
        metric('scootradar_pricing_plan_refreshes_total', 'counter',
          'Pricing plans fetched again because a scooter named a plan they did not list, by outcome: listed (they list it now) or unlisted (still not, or the fetch failed).',
          Object.entries(sources.planRefreshes()).map(([outcome, count]) => [{ outcome }, count]));
      }
      if (sources.upstreamCache) {
        const cache = sources.upstreamCache();
        if (!countersOnly) {
          metric('scootradar_upstream_cache_entries', 'gauge',
            'Operators\' documents held in memory (used) and the most the cache holds (capacity), sized from the feed count.',
            [[{ kind: 'used' }, cache.entries], [{ kind: 'capacity' }, cache.capacity]]);
        }
        metric('scootradar_upstream_cache_evictions_total', 'counter',
          'Documents dropped, least recently used first, to make room while they could still be served.',
          [[{}, cache.evictions]]);
      }
      yield flush();
      closeLimeWindow(now);
      metric('scootradar_lime_wake_clients_total', 'counter',
        'Visitors whose requests set off refreshes of Lime rider-map feeds, counted as each 15-minute window closes, by how many they set off in it (refreshes: 1, 2-3, 4-7, 8-15, 16+).',
        [...limeWakeClients].map(([refreshes, count]) => [{ refreshes }, count]));
      metric('scootradar_lime_wakes_total', 'counter',
        'The Lime rider-map refreshes those visitors set off, by the same buckets.',
        [...limeWakes].map(([refreshes, count]) => [{ refreshes }, count]));
      metric('scootradar_lime_group_views_total', 'counter',
        'Lime rider-map groups the requests for scooters looked at, one a group and request, by how old the positions shown were (shown: 1m, 2m, 5m, 15m, faded 3h and 3d, none), whether the next collection waited for the calls Lime lets its account make in an hour (held), and whether the group stands by for a Swiss national feed (market: swiss, other).',
        [...limeGroupViews.values()].map(({ labels, count }) => [labels, count]));
      metric('scootradar_scooter_zoom_lowered_total', 'counter',
        'Requests for scooters whose box no screen shows at their zoom, answered at the highest zoom it fits: clusters or the city totals instead of every scooter.',
        [[{}, loweredZooms]]);
      if (sources.visitors) {
        const visitors = sources.visitors(now);
        metric('scootradar_visitors_total', 'counter',
          'Visitors of each closed UTC quarter hour, told apart by a hash of their address salted by each process and kept only that quarter hour (an IPv6 one by its /64), by the requests for scooters they made in it.',
          visitors.byRequests.map(([requests, count]) => [{ requests }, count]));
        metric('scootradar_visitor_areas_total', 'counter',
          'The same visitors, by the areas (cells of half a degree) their requests at a zoom past the city totals asked for. A map is looked at in one or a few; a scraper sweeping a country asks for dozens.',
          visitors.byAreas.map(([areas, count]) => [{ areas }, count]));
        metric('scootradar_unwatched_requests_total', 'counter',
          'Requests for scooters answered from what the cache holds without collecting their view again: their visitor had already asked for 32 other areas that quarter hour.',
          [[{}, visitors.unwatched]]);
        metric('scootradar_scooter_requests_by_client_total', 'counter',
          'Requests for scooters by the client the Worker made them out to be: verified (a browser with a map pass from Turnstile), map (a map of ours naming its view), app (our iPhone or Android app too old to name it), other (none of these, as a script: answered from what the cache holds, collecting nothing).',
          visitors.byClient.map(([client, count]) => [{ client }, count]));
        metric('scootradar_visitor_days_total', 'counter',
          'Visitors of each closed UTC day, told apart as the quarter hours\' are, by the quarter hours their requests kept feeds collected (1, 2-3, 4-8, 9-15, 16-31, 32+), those without a map pass (unverified: maps not yet verified, apps, or clients claiming to be one) and with one (verified) apart. Unverified ones are allowed 8.',
          (['unverified', 'verified'] as const).flatMap(client => visitors.days[client]
            .map(([quarter_hours, count]): [Labels, number] => [{ client, quarter_hours }, count])));
        metric('scootradar_past_allowance_requests_total', 'counter',
          'Requests for scooters without a map pass past their visitor\'s 8 quarter hours of the UTC day, browsers and apps: those of browsers are held (scootradar_held_requests_total), those of apps counted.',
          [[{}, visitors.pastAllowance]]);
        metric('scootradar_held_requests_total', 'counter',
          'Requests for scooters answered from what the cache holds, collecting nothing: until the UTC day ends, a browser without a map pass past its 8 quarter hours (allowance), a visitor that asked in 12 quarter hours with 20 requests or more (busy) or in more than 8 in a row (unbroken), or a network past 1,500 requests in the day (daily); until the UTC hour ends, a network past 300 in the hour (hourly); and any request of a browser without a map pass that carries another referrer than a page of https://scootradar.com, or none (referrer).',
          visitors.held.map(([reason, count]) => [{ reason }, count]));
        metric('scootradar_pass_required_total', 'counter',
          'Requests for scooters of browsers without a map pass, which Turnstile could have given them, past their network\'s 20 answers of the UTC day: answered 428, no scooters, until they hold one. The web map has its pass after two or three requests; a script naming a view under a browser\'s user agent does not.',
          [[{}, visitors.passRequired]]);
        metric('scootradar_scooter_requests_by_referrer_total', 'counter',
          'Requests for scooters by the agent the Worker named (browser or app, by the user agent) and the kind of referrer they carried: own (a page of https://scootradar.com), other, or none. Every request is counted, held or not; those of browsers without a map pass and without own are held (scootradar_held_requests_total{reason="referrer"}).',
          visitors.byReferrer.map(([agent, referrer, count]) => [{ agent, referrer }, count]));
        metric('scootradar_town_requests_total', 'counter',
          'Requests for scooters that kept their view collected, at a zoom past the city totals, by the town whose box holds the view\'s centre (the smallest where boxes overlap; a town of bikes alone too) and the agent the Worker named (browser, app, or unknown). An open map asks about once a minute, so a town\'s count is near the minutes its map was looked at. Counted from the request alone, linked to no visitor; requests held or outside every town are not counted.',
          visitors.byTown.map(([agent, town, count]) => [{ town, agent }, count]));
        metric('scootradar_own_checks_total', 'counter',
          'Requests for scooters of our own scripts and browser checks, which carry the audit token (X-Scooter-Audit) the Worker checks, left out of every count of visitors and requests above: all of them (requests), those answered without collecting their view, as past 32 areas in a quarter hour (uncollected), those for a box no screen shows (zoom_lowered), and the quarter hours in which one of our addresses asked for 32 areas or more (sweeps).',
          [...Object.entries(visitors.own), ['zoom_lowered', ownLoweredZooms] as const].map(([kind, count]) => [{ kind }, count]));
        if (!countersOnly) {
          metric('scootradar_visitor_max_requests', 'gauge', 'The most requests for scooters one visitor made in the last closed quarter hour.',
            [[{}, visitors.lastWindow.requests]]);
          metric('scootradar_visitor_max_quarter_hours', 'gauge', 'The most quarter hours one visitor without a map pass has kept feeds collected today (UTC), out of the 8 allowed.',
            [[{}, visitors.mostUnverifiedToday]]);
          metric('scootradar_visitor_max_areas', 'gauge', 'The most areas one visitor asked for in the last closed quarter hour, up to 64.',
            [[{}, visitors.lastWindow.areas]]);
        }
      }
      yield flush();
      // By build: during a deploy the old and the new container both answer for a minute,
      // and one count read from each in turn would look reset again and again.
      metric('scootradar_town_no_zones_total', 'counter',
        'Answers to a map of the town that had no zone there or within 3 km though every feed\'s were read, by town: it says "Zones not known here". Not the maps answered from Cloudflare\'s copy of the last five minutes.',
        [...noZones].map(([town, count]): [Labels, number] => [{ town }, count]));
      metric('scootradar_geoapify_requests_total', 'counter',
        'Requests address searches sent to Geoapify, as the Worker reports them: its free plan allows 3,000 a day.',
        [[{ version }, geoapifyRequests]]);
      metric('scootradar_audit_token_places_total', 'counter',
        'Requests to the website with our own audit token (X-Scooter-Audit) from none of the places the Worker secret SCOOTER_AUDIT_PLACES names, as the Worker reports them, whatever was asked for: the daily live contract\'s one request (daily), which GitHub sends from another address each day, or any other (elsewhere), all of them while the secret names no place.',
        Object.entries(auditPlaces).map(([place, count]) => [{ place }, count]));
      if (!countersOnly) metric('scootradar_audit_token_elsewhere_timestamp_seconds', 'gauge',
        'When the last request counted as elsewhere came, 0 when none has since the start: it tells of one that came before Prometheus first read this container\'s counters.',
        [[{}, seconds(auditElsewhereAt)]]);
      metric('scootradar_refreshes_total', 'counter',
        'Collections requests asked for, as the feed\'s data was over a minute old, by provider, map (app: a rider app\'s map; feed: a public feed), kind (cold: no position recent enough to show; warm: the map still showed its scooters) and outcome (ok, failed, or abandoned: its watch lapsed before it started, as a group the visitor panned past).',
        [...refreshOutcomes.values()].map(entry => [entry.labels, entry.count]));
      metric('scootradar_refresh_seconds', 'histogram',
        'Of those that succeeded, the seconds from the request that asked for them until their collection started (phase start), published its first scooters (first: a sweep\'s nearest the view, or completion for an entirely empty collection) and ended (done). The map asks again every 3 seconds while a feed refreshes.',
        []);
      for (const entry of refreshTimes.values()) {
        REFRESH_BUCKETS.forEach((bound, index) => out.push(`scootradar_refresh_seconds_bucket${formatLabels({ ...entry.labels, le: String(bound) })} ${entry.buckets[index]}`));
        out.push(`scootradar_refresh_seconds_bucket${formatLabels({ ...entry.labels, le: '+Inf' })} ${entry.count}`,
          `scootradar_refresh_seconds_sum${formatLabels(entry.labels)} ${round(entry.seconds)}`,
          `scootradar_refresh_seconds_count${formatLabels(entry.labels)} ${entry.count}`);
      }
      yield flush();
      header('scootradar_feed_collections_total', 'counter', 'Feed collections by outcome.');
      for (const entry of collections.values()) {
        out.push(`scootradar_feed_collections_total{${entry.text},outcome="ok"} ${entry.ok}`,
          `scootradar_feed_collections_total{${entry.text},outcome="failed"} ${entry.failed}`);
      }
      yield flush();
      header('scootradar_feed_collection_duration_seconds', 'summary', 'Time spent collecting the feed.');
      for (const entry of collections.values()) {
        out.push(`scootradar_feed_collection_duration_seconds_sum{${entry.text}} ${round(entry.seconds)}`,
          `scootradar_feed_collection_duration_seconds_count{${entry.text}} ${entry.ok + entry.failed}`);
      }
      yield flush();
      metric('scootradar_http_requests_total', 'counter', 'Requests answered, by route and status.',
        [...requests.values()].map(entry => [entry.labels, entry.count]));
      metric('scootradar_http_request_duration_seconds', 'summary', 'Time spent answering requests, by route.', []);
      for (const [route, timing] of requestSeconds) {
        out.push(`scootradar_http_request_duration_seconds_sum${formatLabels({ route })} ${round(timing.seconds)}`,
          `scootradar_http_request_duration_seconds_count${formatLabels({ route })} ${timing.count}`);
      }

      const cpu = process.cpuUsage();
      metric('process_cpu_seconds_total', 'counter', 'User and system CPU time spent.', [[{}, round((cpu.user + cpu.system) / 1e6)]]);
      if (countersOnly) { yield flush(); return; }
      const memory = process.memoryUsage();
      metric('process_start_time_seconds', 'gauge', 'When the process started.',
        [[{}, Math.round(performance.timeOrigin / 1000)]]);
      metric('process_resident_memory_bytes', 'gauge', 'Resident memory size.', [[{}, memory.rss]]);
      metric('nodejs_heap_used_bytes', 'gauge', 'V8 heap in use.', [[{}, memory.heapUsed]]);
      // Over the time since the previous scrape. Each sample spans the sampling interval too.
      const lag = (nanoseconds: number) => round(Math.max(0, nanoseconds / 1e6 - EVENT_LOOP_RESOLUTION_MS) / 1000);
      metric('nodejs_eventloop_lag_p99_seconds', 'gauge', 'The 99th percentile of event loop delay.',
        [[{}, lag(eventLoop.percentile(99))]]);
      metric('nodejs_eventloop_lag_max_seconds', 'gauge', 'The longest event loop delay.', [[{}, lag(eventLoop.max)]]);
      eventLoop.reset();
      yield flush();
    },
  };
}

export type SnapshotMetrics = ReturnType<typeof createSnapshotMetrics>;

const seconds = (milliseconds: number) => round(milliseconds / 1000);
const round = (value: number) => Math.round(value * 1000) / 1000;

function formatLabels(labels: Labels): string {
  const text = labelText(labels);
  return text ? `{${text}}` : '';
}

/** The labels as they stand between the braces: name="value", one after another, the values escaped. */
function labelText(labels: Labels): string {
  return Object.entries(labels)
    .map(([key, value]) => `${key}="${value.replace(/\\/g, '\\\\').replace(/"/g, '\\"').replace(/\n/g, '\\n')}"`).join(',');
}

const STATE_LABELS = Object.fromEntries(FEED_STATES.map(state => [state, `,${labelText({ state })}`])) as Record<FeedState, string>;
const countryLabels = new Map<string, string>();
/** The country label of a feed of the source, after its own (",country=\"…\""). */
const countryLabelOf = (source: string) => {
  let text = countryLabels.get(source);
  if (text === undefined) countryLabels.set(source, text = `,${labelText({ country: countryOf(source) })}`);
  return text;
};
