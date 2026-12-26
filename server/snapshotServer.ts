import type { RydeBroker } from './rydeBridge';
import type { RydeWatchedViews } from './rydeWatchedViews';
import { createServer, type IncomingMessage, type ServerResponse } from 'node:http';
import { createHash, timingSafeEqual } from 'node:crypto';
import { isIP } from 'node:net';
import { clientNetwork } from '../src/lib/clientNetwork';
import { parseScooterAgent, parseScooterClient, parseScooterOurs, parseScooterPassCheck, parseScooterReferrer } from '../src/lib/scooterClient';
import { scooterView } from '../src/lib/scooterView';
import { parseScooterQuery, scooterAnswerZoom } from '../src/lib/scooterQuery';
import { shouldClusterAtZoom } from '../src/lib/clustering';
import { answerKeepUntil, backInPause, bikesRunInPause, collectsSlowly, demandedFeeds, feedsForQuery, hasLastPositions, lacksKinds, querySnapshot, showsPositions, VEHICLE_MAX_AGE_MS,
  type FeedSnapshot, type MobilitySnapshot } from '../src/lib/scooterSnapshots';
import { wantsBikes } from '../src/lib/vehicleKinds';
import { ScooterFeedsUnavailableError } from '../src/lib/scooterFeeds';
import { scooterResponseHeaders, serverTiming } from '../src/lib/scooterResponse';
import { collectsParking, isAppMapFeed } from '../src/lib/regionalScooterSystems';
import { snapshotPaused } from '../src/lib/seasonalPauses';
import { zoneQueryError, type ZoneResponse } from '../src/lib/zones';
import { townAt } from '../src/lib/catalogCoverage';
import { boundsCenter, boundsIntersect } from '../src/lib/geo';
import cityZones from '../data/city-zones.json';
import type { FeedQuery } from '../src/lib/scooterFeeds';
import type { MapBounds } from '../src/lib/types';
import { standbyNationalFeed } from '../src/lib/feedCoverage';
import { eligibleForView } from './swissAppMaps';
import { gaugedFeeds, type SnapshotMetrics } from './metrics';
import type { VisitorLedger } from './visitorLedger';
import type { PublicVehicleIds } from './publicVehicleIds';
import { reportError } from './errorReporting';
import { PHOTON_PATH, relayPhoton } from './photonRelay';
import { ALWAYS_FAST, feedState, parkingUp, type FeedCadence } from './feedStateLog';

/** Collects feeds on demand: the scheduler. */
export interface FeedRefresher {
  /**
   * Marks the feeds as watched, and collects at once those last collected over an active interval
   * ago; their sweeps start where `focus`, the area asked for, is. Returns the feeds it collects at once.
   * For a view too wide to show single scooters (`wide`), a feed that says how often such a view needs it
   * is collected only that often while its positions still show (FeedScheduler.demand). A feed in `lacking`, whose
   * last collection left out a kind the request asks for, is collected at once.
   */
  demand(ids: string[], now: number, focus?: MapBounds, wide?: boolean, lacking?: ReadonlySet<string>): string[];
  /** A collection a request asked for is queued or under way. */
  refreshing(id: string): boolean;
  /** Of those queued, one that waits for its client's requests, for minutes maybe, not for a slot (FeedScheduler.held). */
  held?(id: string): boolean;
  /** When the feed's collection under way began; none while it waits for its turn (FeedScheduler.collectingSince). */
  collectingSince?(id: string): number | undefined;
  /**
   * Resolves with true once the feeds' collections have finished, or the first of them with `first`,
   * or with false after timeoutMs.
   */
  wait(ids: string[], timeoutMs: number, first?: boolean): Promise<boolean>;
}

/**
 * How long a request waits at most for feeds quick to collect whose positions are too old to show.
 * The Worker gives the origin 5 seconds (src/lib/scooterProxy.ts).
 */
export const COLD_WAIT_MS = 3_000;
// Longer than Traefik's idle connection timeout (90 seconds).
export const KEEP_ALIVE_MS = 100_000;
/**
 * Once the first of them is in, how long the answer waits for the others to join it, rather than
 * each coming in on a request of its own.
 */
export const JOIN_WAIT_MS = 300;
/**
 * How long after a Lime group's sweep began the map asks again every second for its first scooters
 * (FIRST_POSITIONS_RETRY_MS), rather than every 3: of the sweeps of the week to 25 December 2026, 96% had published some
 * by then. The other apps' sweeps publish their first later, LUUP's 22 seconds after the request and GCOO's 33, half of them.
 */
export const FIRST_POSITIONS_WITHIN_MS = 3_000;

interface ServerOptions {
  rydeBridge?: RydeBroker;
  rydeViews?: RydeWatchedViews;
  snapshot: () => MobilitySnapshot | undefined;
  token?: string;
  production?: boolean;
  version?: string;
  metrics?: SnapshotMetrics;
  /**
   * Opens /metrics to this bearer token; it answers 404 without one. It also opens /feeds and the detail of
   * /health and /ready, which are otherwise only for a request from inside the container (operator()).
   */
  metricsToken?: string;
  /**
   * Counts each visitor's requests and areas, and says whether a request may keep its view's feeds
   * collected (visitorLedger.ts). Without it every request may.
   */
  visitors?: VisitorLedger;
  /**
   * The ids the answers give scooters in place of the operators' own (publicVehicleIds.ts). Without it an
   * answer names each scooter as its feed does.
   */
  vehicleIds?: PublicVehicleIds;
  /** How often each feed is meant to be collected, which /ready judges it by. */
  cadence?: FeedCadence;
  refresher?: FeedRefresher;
  /** COLD_WAIT_MS by default. */
  coldWaitMs?: number;
  /** JOIN_WAIT_MS by default. */
  joinWaitMs?: number;
  /** How old a slow feed's last positions may be to stand faded: LAST_SEEN_MAX_AGE_MS by default. */
  lastSeenMaxAgeMs?: (feedId: string) => number | undefined;
  /** Answers /api/zones, the zones of the feeds in the area; it answers 404 without. */
  zones?: (query: FeedQuery) => Promise<ZoneResponse>;
  /** How long a feed's data may be kept, for those with a cap (retentionCaps in cadence.ts). */
  retention?: (feedId: string) => number | undefined;
  /**
   * Told the feeds a request that asks for bikes demands, whose sweeps then ask for them while it looks: Lime's groups'
   * (LimeBikeViews in limeApp.ts), which ask for scooters alone otherwise.
   */
  bikeViews?: { want(feedIds: Iterable<string>, now: number): void };
  /** Whether a deploy is stopping the container: /health and /ready answer 503 while the rest answers as
   * before, so Docker marks it unhealthy and Traefik moves its requests to the new one (DEPLOY.md). */
  draining?: () => boolean;
  /**
   * Whether the feed is paused, so /health does not count it failed: in its seasonal pause or closed
   * for the season (snapshotPaused, the default), or, in the cache, collected through a worker that
   * has stopped asking for jobs, as the Ryde bridge's paused on its Mac (scooter-cache.ts).
   */
  paused?: (feed: { id: string; seasonOver?: boolean }, now: number) => boolean;
  /**
   * How long the feeds /health and /ready name to an operator are given again rather than judged afresh, their status
   * judged at each request all the same: Docker's check asks every 2 seconds from inside the container, an operator,
   * and judging every feed for it was 0.6 seconds a minute of the main thread's work and a fifth of what it allocated
   * on 5 December 2026, all for a body it throws away. 0, the default: judged at each request.
   */
  healthDetailMs?: number;
  /** Asks Photon for the Worker's address searches (photonRelay.ts): fetch by default. */
  askPhoton?: typeof fetch;
}

// The Worker's address searches report here how many requests they sent to Geoapify.
const GEOCODE_USAGE_PATH = '/api/geocode-usage';
// The Worker tells here of our audit token used from none of our places (src/lib/auditPlaces.ts).
const OWN_CHECKS_PATH = '/api/own-checks';
const ZONES_PATH = '/api/zones';
// The Ryde bridge's paths are listed too (rydeBridge.ts): until 7 November 2026 they counted as 'other'.
const ROUTES = new Set(['/api/scooters', ZONES_PATH, GEOCODE_USAGE_PATH, OWN_CHECKS_PATH, PHOTON_PATH, '/health', '/ready', '/feeds', '/metrics',
  '/internal/ryde/job', '/internal/ryde/result', '/internal/ryde/status']);

export function createSnapshotServer(options: ServerOptions) {
  if (options.production && (!options.token || options.token.length < 32)) {
    throw new Error('SCOOTER_SNAPSHOT_API_TOKEN must contain at least 32 characters in production');
  }
  if (options.production && options.metricsToken && options.metricsToken.length < 32) {
    throw new Error('METRICS_TOKEN must contain at least 32 characters in production');
  }
  const tokenHash = options.token ? createHash('sha256').update(`Bearer ${options.token}`).digest() : null;
  const metricsTokenHash = options.metricsToken ? createHash('sha256').update(`Bearer ${options.metricsToken}`).digest() : null;
  const clients = new Map<string, { count: number; resetAt: number }>();
  let activeResponses = 0;
  const cadence = options.cadence ?? ALWAYS_FAST;
  const paused = options.paused ?? snapshotPaused;
  const loopback = (request: IncomingMessage) => ['127.0.0.1', '::1', '::ffff:127.0.0.1'].includes(request.socket.remoteAddress ?? '');
  const fromWorker = (request: IncomingMessage) => tokenHash
    ? timingSafeEqual(tokenHash, createHash('sha256').update(request.headers.authorization ?? '').digest())
    : loopback(request);
  const hasMetricsToken = (request: IncomingMessage) => !!metricsTokenHash &&
    timingSafeEqual(metricsTokenHash, createHash('sha256').update(request.headers.authorization ?? '').digest());
  // The feeds' list and states, which name the operators' apps the cache reads: for the metrics token, or from
  // inside the container (Coolify's health check, `docker exec … wget`), which no proxy has passed on.
  // The feeds /health and /ready last named to an operator, and when (healthDetailMs).
  let healthDetail: { at: number; detail: Record<string, unknown> } | undefined;
  const operator = (request: IncomingMessage) => hasMetricsToken(request) ||
    (loopback(request) && !request.headers['x-forwarded-for'] && !request.headers['cf-connecting-ip']);
  async function handle(request: IncomingMessage, response: ServerResponse) {
    response.setHeader('Content-Type', 'application/json; charset=utf-8');
    response.setHeader('X-Content-Type-Options', 'nosniff');
    response.setHeader('Cache-Control', 'private, no-store');
    let url: URL;
    try { url = new URL(request.url ?? '/', 'http://localhost'); }
    catch { response.writeHead(400); response.end('{"error":"Invalid request URL"}'); return; }
    if (url.pathname.startsWith('/internal/ryde/')) {
      if (!options.rydeBridge) { response.writeHead(404); response.end('{}'); return; }
      await options.rydeBridge.handle(request, response); return;
    }
    const method = [GEOCODE_USAGE_PATH, OWN_CHECKS_PATH, PHOTON_PATH].includes(url.pathname) ? 'POST' : 'GET';
    if (request.method !== method) { response.writeHead(405, { Allow: method }); response.end('{}'); return; }
    if (url.pathname === GEOCODE_USAGE_PATH) {
      if (!fromWorker(request)) { response.writeHead(401); response.end('{}'); return; }
      // A search sends Geoapify one to three requests.
      const requests = Number(url.searchParams.get('geoapify'));
      if (!Number.isInteger(requests) || requests < 1 || requests > 10) { response.writeHead(400); response.end('{}'); return; }
      options.metrics?.recordGeoapifyRequests(requests);
      response.writeHead(204); response.end(); return;
    }
    if (url.pathname === OWN_CHECKS_PATH) {
      if (!fromWorker(request)) { response.writeHead(401); response.end('{}'); return; }
      const place = url.searchParams.get('place');
      if (place !== 'elsewhere' && place !== 'daily') { response.writeHead(400); response.end('{}'); return; }
      options.metrics?.recordAuditPlace(place);
      response.writeHead(204); response.end(); return;
    }
    if (url.pathname === PHOTON_PATH) {
      if (!fromWorker(request)) { response.writeHead(401); response.end('{}'); return; }
      await relayPhoton(request, response, options.askPhoton);
      return;
    }
    let snapshot = options.snapshot();
    const now = Date.now();
    if (url.pathname === '/health' || url.pathname === '/ready') {
      const live = !!snapshot && now - snapshot.updatedAt < VEHICLE_MAX_AGE_MS;
      // Usable: collected as often as its cadence promises, so served at once or on the next request.
      const usable = (feed: FeedSnapshot) => !feed.skipped && feedState(feed, now, cadence) !== 'expired';
      const ready = live && !!snapshot?.feeds.some(usable);
      const draining = options.draining?.() ?? false;
      response.writeHead(!draining && (url.pathname === '/health' ? live : ready) ? 200 : 503);
      // To anyone else, the state alone: the feeds failing and warming name what the cache reads.
      if (!operator(request)) {
        response.end(JSON.stringify({ live, ready, draining, updatedAt: snapshot?.updatedAt, version: options.version ?? 'local' }));
        return;
      }
      if (!healthDetail || now - healthDetail.at >= (options.healthDetailMs ?? 0)) {
        const feeds = (snapshot?.feeds ?? []).filter(feed => !feed.skipped);
        // Not attempted yet, as a feed a deploy adds: warming up, not failed.
        const attempted = feeds.filter(feed => feed.attemptedAt > 0);
        const usableFeeds = feeds.filter(usable);
        healthDetail = { at: now, detail: { feeds: snapshot?.feeds.length ?? 0, usableFeeds: usableFeeds.length,
          // Positions recent enough to show without collecting again.
          servedFeeds: feeds.filter(feed => showsPositions(feed, now)).length,
          // A paused feed is expected to stop: counted apart, as the feed-stopped alert leaves it out, and as
          // scootradar_feed_paused counts them, a skipped one outside sharedmobility.ch included (gaugedFeeds).
          failedFeeds: attempted.filter(feed => feedState(feed, now, cadence) !== 'ok' && !paused(feed, now)).map(feed => feed.id),
          pausedFeeds: gaugedFeeds(snapshot?.feeds ?? []).filter(feed => paused(feed, now)).length,
          warmingFeeds: feeds.filter(feed => feed.attemptedAt === 0).map(feed => feed.id),
          oldestUsableAgeSeconds: usableFeeds.length ? Math.round(Math.max(...usableFeeds.map(feed => now - feed.observedAt)) / 1000) : null,
          parkingLocations: feeds.reduce((sum, feed) => sum + (feed.parking?.locations.length ?? 0), 0),
          // The app maps collect no parking, so only the feeds that do can miss it.
          failedParkingFeeds: attempted.filter(feed => collectsParking(feed) && !parkingUp(feed, now, cadence)).map(feed => feed.id),
          cities: snapshot?.overview.cities.length } };
      }
      response.end(JSON.stringify({ live, ready, draining, updatedAt: snapshot?.updatedAt, ...healthDetail.detail,
        version: options.version ?? 'local' }));
      return;
    }
    if (url.pathname === '/feeds') {
      // Each feed's state and scooters, which the weekly catalog check reads for the app maps
      // (--apps=cache): only the cache holds their sessions. No error text, which can name a key.
      if (!operator(request)) { response.writeHead(401, { 'WWW-Authenticate': 'Bearer' }); response.end('{}'); return; }
      response.writeHead(snapshot ? 200 : 503);
      const feeds = snapshot?.feeds ?? [];
      const byId = new Map(feeds.map(feed => [feed.id, feed]));
      response.end(JSON.stringify({ updatedAt: snapshot?.updatedAt, feeds: feeds.map(feed => {
        const national = standbyNationalFeed(feed.id);
        const servedBy = national && !eligibleForView(feed, id => byId.get(id), now) ? national : undefined;
        return {
          id: feed.id,
          servedBy,
          state: servedBy ? 'standby' : feed.skipped && !national ? 'skipped'
            : feed.skipped || feed.attemptedAt === 0 ? 'warming' : feedState(feed, now, cadence),
          ...(feed.seasonOver && { seasonOver: true }),
          vehicles: feed.vehicles.length,
          observedAt: feed.observedAt || null,
        };
      }) }));
      return;
    }
    if (url.pathname === '/metrics' && metricsTokenHash && options.metrics) {
      if (!hasMetricsToken(request)) {
        response.writeHead(401, { 'WWW-Authenticate': 'Bearer' }); response.end('{}'); return;
      }
      response.writeHead(200, { 'Content-Type': 'text/plain; version=0.0.4; charset=utf-8' });
      // Part by part, the event loop free between them: the collections that end meanwhile, the requests and the
      // other job's scrape no longer wait for the whole 9.8 MB (metrics.chunks).
      for (const chunk of options.metrics.chunks(snapshot, now, url.searchParams.get('only') === 'counters')) {
        if (response.destroyed) return;
        if (chunk) response.write(chunk);
        await new Promise(resolve => setImmediate(resolve));
      }
      if (response.destroyed) return;
      response.end((options.rydeBridge?.metrics() ?? '') + (options.rydeViews?.metrics() ?? ''));
      return;
    }
    const zones = url.pathname === ZONES_PATH && options.zones;
    if (url.pathname !== '/api/scooters' && !zones) { response.writeHead(404); response.end('{}'); return; }
    if (!fromWorker(request)) { response.writeHead(401); response.end('{}'); return; }
    // Only an authenticated Worker may supply a client IP. It replaces any incoming header.
    const forwarded = request.headers['x-scooter-client-ip'];
    const key = clientNetwork(tokenHash && typeof forwarded === 'string' && isIP(forwarded)
      ? forwarded : request.socket.remoteAddress ?? 'unknown');
    for (const [ip, entry] of clients) if (entry.resetAt <= now) clients.delete(ip);
    const client = clients.get(key) ?? { count: 0, resetAt: now + 60_000 };
    if (client.count >= 60 || activeResponses >= 32 || (!clients.has(key) && clients.size >= 10_000)) {
      response.writeHead(429, { 'Retry-After': '60' }); response.end('{}'); return;
    }
    client.count++; clients.set(key, client);
    activeResponses++;
    response.once('close', () => activeResponses--);
    const parsed = parseScooterQuery(url.searchParams);
    if (!parsed.ok) { response.writeHead(400); response.end(JSON.stringify({ error: parsed.error })); return; }
    if (zones) {
      const error = zoneQueryError(parsed.zoom, parsed.query.bounds);
      if (error) { response.writeHead(400); response.end(JSON.stringify({ error })); return; }
      const asked = performance.now();
      const body = await zones(parsed.query);
      const read = performance.now();
      if (!body.zones.length && !body.meta.near?.length && !body.meta.pending && !body.meta.unavailable) {
        // A city that sets its own zones has them on the map from its own files.
        const town = cityZones.cities.some(city => boundsIntersect(city.bounds, parsed.query.bounds))
          ? null : townAt(...boundsCenter(parsed.query.bounds));
        if (town) options.metrics?.recordNoZones(town);
      }
      const json = JSON.stringify(body);
      // Zones change rarely: a complete answer may be kept for five minutes. One that lacks some feeds' zones,
      // on their way or failed, is not kept: asked again, it has them.
      response.writeHead(200, { 'Cache-Control': 'private, no-store',
        'X-Scooter-Public-Cache-Control': body.meta.pending || body.meta.unavailable ? 'private, no-store' : 'public, max-age=300',
        'Server-Timing': serverTiming({ read: read - asked, serialise: performance.now() - read }) });
      response.end(json);
      return;
    }
    if (!snapshot) { response.writeHead(503, { 'Retry-After': '5' }); response.end('{"error":"Scooter data is warming up."}'); return; }
    // Server-Timing: reading the snapshot, waiting for the view's cold feeds included; filtering it to the view;
    // writing the answer.
    const asked = performance.now();
    // A box no screen shows at its zoom is answered as the view it could be: clusters, or the city totals.
    const zoom = scooterAnswerZoom(parsed.zoom, parsed.query.bounds);
    // One of our own scripts or browser checks, by its token, which the Worker checks: counted apart from the riders'.
    const ours = tokenHash ? parseScooterOurs(request.headers['x-scooter-ours']) : false;
    if (zoom !== parsed.zoom) options.metrics?.recordLoweredZoom(ours);
    // A visitor past their areas of the quarter hour, as a sweep of a country, collects nothing more, nor does a
    // client the Worker found is none of our maps and apps (src/lib/scooterClient.ts); only it may say so, as it
    // alone may name the agent and the kind of referrer.
    const asker = parseScooterClient(tokenHash ? request.headers['x-scooter-client'] : undefined);
    const agent = tokenHash ? parseScooterAgent(request.headers['x-scooter-agent']) : null;
    const referrer = tokenHash ? parseScooterReferrer(request.headers['x-scooter-referrer']) : null;
    // A browser without a pass that Turnstile could have given one, past its network's few answers of the day: none
    // until it holds one (visitorLedger.ts, PASS_GRACE_REQUESTS). The web map then asks for its pass at once and asks
    // again with it (src/lib/useScooterData.ts).
    if (options.visitors?.passRequired(key, tokenHash ? parseScooterPassCheck(request.headers['x-scooter-pass-check']) : false, asker, now)) {
      response.writeHead(428, { 'Content-Type': 'application/json', 'Cache-Control': 'private, no-store' });
      response.end(JSON.stringify({ error: 'The map needs to check this browser before it shows scooters.' }));
      return;
    }
    const watches = options.visitors?.record(key, parsed.query.bounds, zoom, now, asker, agent, referrer, ours) ?? asker !== 'other';
    let refreshing: Set<string> | undefined;
    let idleInView: Set<string> | undefined;
    let comingSoon: Set<string> | undefined;
    let firstComing: Set<string> | undefined;
    const refresher = options.refresher;
    const records = snapshot.feeds;
    const inView = feedsForQuery(snapshot, parsed.query, zoom)
      .filter(feed => eligibleForView(feed, id => records.find(record => record.id === id), now));
    const viewHeader = request.headers['x-scooter-view'];
    const view = scooterView(typeof viewHeader === 'string' ? viewHeader : undefined);
    const viewer = view && { ...view, id: createHash('sha256').update(`${key}:${view.id}`).digest('hex') };
    // Start the native queue before awaiting other providers, then re-read its observations below.
    options.rydeViews?.read(inView, parsed.query.bounds, watches, Date.now(), viewer);
    if (refresher) {
      // The feeds this answer uses are watched for a while, and collected again now if their data is over a minute old:
      // those within DEMAND_REACH_DEGREES of the middle of the view, the area its visitor is charged for and around it,
      // but the Lime groups past the few nearest that middle, which Lime's pace could not keep up.
      // A view of groups of scooters, from zoom 15 out, has the app maps collected every ten minutes, not every one.
      // Ryde's watched reads bypass long full-group scans. Keep those scans on their idle schedule.
      const watched = watches ? demandedFeeds(inView.filter(feed => !options.rydeViews?.handles(feed)), parsed.query.bounds, now) : [];
      const demanded = new Set(watched.map(feed => feed.id));
      idleInView = new Set(inView.filter(feed => !demanded.has(feed.id)).map(feed => feed.id));
      // A view of bikes has its Lime groups swept for them while it looks, and at once those last swept without them,
      // whose scooters show but not their bikes: the answer waits for them as for a feed with nothing to show.
      if (wantsBikes(parsed.query.vehicleKinds)) options.bikeViews?.want(demanded, now);
      const lacking = new Set(watched.filter(feed => lacksKinds(feed, parsed.query.vehicleKinds)).map(feed => feed.id));
      const started = new Set(refresher.demand([...demanded], now, parsed.query.bounds, zoom !== null && shouldClusterAtZoom(zoom), lacking));
      // A Lime group whose account has spent the calls of its hour is collected minutes later (LimeAccountPool.startsAt).
      // Until then the map shows what the cache has of it, faded with its age once too old to show live, as it does of a
      // feed left idle, and is not told that it is on its way, which would have it ask again every 3 seconds. One
      // with nothing to show at all is on its way all the same, but no answer waits for it.
      const held = (feed: FeedSnapshot) => refresher.held?.(feed.id) === true;
      const stands = (feed: FeedSnapshot) => held(feed) && hasLastPositions(feed, now, lacking.has(feed.id), options.lastSeenMaxAgeMs?.(feed.id));
      // How long the visitor waits for each refresh: the first request asking times it (metrics.ts).
      for (const feed of watched) {
        if (feed.provider === 'lime' && isAppMapFeed(feed) && !feed.skipped && !snapshotPaused(feed, now)) {
          options.metrics?.recordLimeGroupView(feed, held(feed), now, options.lastSeenMaxAgeMs?.(feed.id));
        }
        if (refresher.refreshing(feed.id) && !(showsPositions(feed, now) && stands(feed))) options.metrics?.recordRefreshAsked(feed, isAppMapFeed(feed), !showsPositions(feed, now), now);
      }
      // Lime's rider-map accounts are shared by every visitor: how many of their refreshes each one sets off.
      options.metrics?.recordLimeWakes(key,
        watched.filter(feed => feed.provider === 'lime' && isAppMapFeed(feed) && started.has(feed.id)).length, now);
      // Positions too old to show would leave the map empty of a feed quick to collect: the answer waits
      // for the first such feed to come back, and the others that come with it. A slow feed's sweep is
      // not waited for: its last positions stand faded, and its sweep's finds come in on the next requests.
      // Nor is a feed in its seasonal pause: the map shows the pause, and an operator back early comes in
      // on the next request, and is waited for from then on (backInPause). One that rents bikes on is, by a
      // request for them (bikesRunInPause).
      const quick = watched.filter(feed => !feed.failed && (!showsPositions(feed, now) || lacking.has(feed.id)) && !collectsSlowly(feed) &&
        (!snapshotPaused(feed, now) || backInPause(feed) || (wantsBikes(parsed.query.vehicleKinds) && bikesRunInPause(feed))) && refresher.refreshing(feed.id) && !held(feed)).map(feed => feed.id);
      if (quick.length) {
        const coldWaitMs = options.coldWaitMs ?? COLD_WAIT_MS;
        const came = await refresher.wait(quick, coldWaitMs, true);
        if (came) await refresher.wait(quick, Math.max(0, Math.min(options.joinWaitMs ?? JOIN_WAIT_MS, now + coldWaitMs - Date.now())));
        options.metrics?.recordWait(came);
        snapshot = options.snapshot() ?? snapshot;
      }
      const standing = new Set(watched.filter(stands).map(feed => feed.id));
      for (const feed of watched) if (standing.has(feed.id) && !showsPositions(feed, now)) idleInView.add(feed.id);
      refreshing = new Set(watched.filter(feed => refresher.refreshing(feed.id) && !standing.has(feed.id)).map(feed => feed.id));
      comingSoon = new Set(quick.filter(id => refreshing!.has(id)));
      const begunAfter = Date.now() - FIRST_POSITIONS_WITHIN_MS;
      firstComing = new Set(watched.filter(feed => feed.provider === 'lime' && refreshing!.has(feed.id) &&
        (refresher.collectingSince?.(feed.id) ?? -Infinity) > begunAfter).map(feed => feed.id));
    }
    const rydeViews = options.rydeViews?.read(inView, parsed.query.bounds, watches, Date.now(), viewer);
    if (rydeViews) {
      refreshing ??= new Set();
      for (const id of rydeViews.refreshing) refreshing.add(id);
    }
    const read = performance.now();
    const answeredAt = Date.now();
    const answer = querySnapshot(snapshot, parsed.query, zoom, answeredAt, { refreshing, idleInView, comingSoon, firstComing,
      observations: rydeViews?.observations, listedAreas: rydeViews?.listed, awaitingView: rydeViews?.awaitingView,
      lastSeenMaxAgeMs: options.lastSeenMaxAgeMs });
    const body = options.vehicleIds?.publish(answer, answeredAt) ?? answer;
    const keepUntil = options.retention && answerKeepUntil(snapshot, parsed.query, zoom, answeredAt, options.retention);
    const filtered = performance.now();
    const json = JSON.stringify(body);
    const headers = scooterResponseHeaders(body);
    // The origin only serves authenticated traffic. Public caching is set at the Worker, which keeps
    // an answer holding a capped feed's data no longer than X-Scooter-Keep-Seconds (0: not at all).
    response.writeHead(200, { ...headers, 'Cache-Control': 'private, no-store',
      'X-Scooter-Public-Cache-Control': headers['Cache-Control'],
      ...(keepUntil !== undefined ? { 'X-Scooter-Keep-Seconds': String(Math.max(0, Math.floor((keepUntil - answeredAt) / 1000))) } : {}),
      'Server-Timing': serverTiming({ read: read - asked, filter: filtered - read, serialise: performance.now() - filtered }) });
    response.end(json);
  }
  const server = createServer((request, response) => {
    if (options.metrics) {
      const started = performance.now();
      // The path only, without its query, and only a known one.
      const path = (request.url ?? '/').split('?')[0];
      const route = ROUTES.has(path) ? path : 'other';
      response.once('finish', () => options.metrics?.recordRequest(route, response.statusCode, (performance.now() - started) / 1000));
    }
    handle(request, response).catch((error: unknown) => {
      if (response.headersSent) { response.destroy(); return; }
      const unavailable = error instanceof ScooterFeedsUnavailableError;
      if (!unavailable) {
        console.error('Snapshot request failed', error instanceof Error ? error.name : 'UnknownError');
        reportError('request', error);
      }
      response.writeHead(unavailable ? 503 : 500, { 'Retry-After': '30', 'Cache-Control': 'private, no-store' });
      response.end('{"error":"Scooter data is temporarily unavailable."}');
    });
  });
  server.requestTimeout = 10_000;
  server.headersTimeout = 10_000;
  server.timeout = 10_000;
  // Traefik keeps an idle connection for 90 seconds and ignores Keep-Alive's timeout, so the cache must not close one
  // first. With Node's 5 seconds, a request Traefik sent as the cache closed it failed, and Traefik answered a POST,
  // which it never resends, with a 502: about four a day in November 2026. An idle connection still closes after this,
  // as the request timeouts above apply only once a request begins.
  server.keepAliveTimeout = KEEP_ALIVE_MS;
  return server;
}
