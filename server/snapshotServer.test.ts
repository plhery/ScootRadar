import { afterEach, describe, expect, it, vi } from 'vitest';
import { once } from 'node:events';
import net, { type AddressInfo } from 'node:net';
import type { Server } from 'node:http';
import { createSnapshotServer, KEEP_ALIVE_MS } from './snapshotServer';
import { createSnapshotMetrics } from './metrics';
import { FeedScheduler } from './feedScheduler';
import { areaOf, AREAS_WATCHED_PER_WINDOW, createVisitorLedger, PASS_GRACE_REQUESTS, UNBROKEN_QUARTER_HOURS, VISITOR_DAY_MS,
  VISITOR_WINDOW_MS } from './visitorLedger';
import { createPublicVehicleIds } from './publicVehicleIds';
import { boundsCenter } from '../src/lib/geo';
import { clientNetwork } from '../src/lib/clientNetwork';
import { LAST_SEEN_MAX_AGE_MS } from '../src/lib/dataFreshness';
import { dockModel } from '../src/lib/dockModel';
import { buildCityOverview, LIME_GROUPS_PER_REQUEST, type FeedSnapshot, type MobilitySnapshot } from '../src/lib/scooterSnapshots';
import type { ScooterResponse } from '../src/lib/types';
import { REGIONAL_SCOOTER_SYSTEMS, regionalSource, serviceAreas } from '../src/lib/regionalScooterSystems';
import { RydeWatchedViews } from './rydeWatchedViews';

const token = 'a-test-origin-token-with-at-least-32-characters';
const servers: Server[] = [];
async function start(snapshot?: MobilitySnapshot, extra: Partial<Parameters<typeof createSnapshotServer>[0]> = {}) {
  const server = createSnapshotServer({ token, production: true, snapshot: () => snapshot, ...extra });
  servers.push(server);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  return { server, port: (server.address() as AddressInfo).port };
}
afterEach(async () => { for (const server of servers.splice(0)) { server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())); } });

describe('snapshot origin boundary', () => {
  it('rejects a malformed request target without crashing and continues serving', async () => {
    const { port } = await start();
    const response = await new Promise<string>((resolve, reject) => {
      let data = '';
      const socket = net.connect(port, '127.0.0.1', () => socket.write('GET //[ HTTP/1.1\r\nHost: localhost\r\nConnection: close\r\n\r\n'));
      socket.on('data', chunk => data += chunk);
      socket.on('end', () => resolve(data));
      socket.on('error', reject);
    });
    expect(response).toContain('400 Bad Request');
    expect((await fetch(`http://127.0.0.1:${port}/health`)).status).toBe(503);
  });

  it('keeps an idle connection longer than Traefik does, so Traefik never sends a request on one it is closing', async () => {
    const { server, port } = await start();
    expect(server.keepAliveTimeout).toBe(KEEP_ALIVE_MS);
    expect(KEEP_ALIVE_MS).toBeGreaterThan(90_000);
    const socket = net.connect(port, '127.0.0.1');
    let data = '';
    socket.on('data', chunk => data += chunk);
    await once(socket, 'connect');
    const answered = () => new Promise<void>(resolve => { const check = () => /\r\n\r\n[^]*\}/.test(data) ? resolve() : setTimeout(check, 10); check(); });
    socket.write('GET /health HTTP/1.1\r\nHost: localhost\r\n\r\n');
    await answered();
    expect(data).toContain(`Keep-Alive: timeout=${KEEP_ALIVE_MS / 1000}`);
    data = '';
    socket.write('GET /health HTTP/1.1\r\nHost: localhost\r\n\r\n');
    await answered();
    expect(data).toContain('HTTP/1.1 503');
    socket.destroy();
  });

  it('requires a production secret and rejects unauthenticated origin reads', async () => {
    expect(() => createSnapshotServer({ production: true, snapshot: () => undefined })).toThrow('SCOOTER_SNAPSHOT_API_TOKEN');
    const { port } = await start();
    const url = `http://127.0.0.1:${port}/api/scooters`;
    expect((await fetch(url)).status).toBe(401);
    expect((await fetch(url, { headers: { Authorization: 'Bearer wrong' } })).status).toBe(401);
    expect((await fetch(url, { headers: { Authorization: `Bearer ${token}` } })).status).toBe(503);
  });

  it('does not count a skipped regional feed or an app map, which collects none, as failed parking', async () => {
    const now = Date.now();
    const feed = { source: 'france' as const, provider: 'dott' as const, coverage: [], vehicles: [],
      observedAt: now, attemptedAt: now, stale: false, failed: false };
    // Nor a feed of bikes alone, as Dott's in Paris, whose stations are its bikes'.
    const feeds = [{ ...feed, id: 'france:dott_fr_tignes', skipped: true }, { ...feed, id: 'france:dott_fr_lyon', skipped: false },
      { ...feed, id: 'france:dott_fr_paris', skipped: false },
      { ...feed, id: 'sweden:qick_se_orebro', source: 'sweden' as const, provider: 'qick' as const, skipped: false }];
    const { port } = await start({ version: 1, updatedAt: now, feeds, overview: buildCityOverview([], now) });
    const health = await (await fetch(`http://127.0.0.1:${port}/health`)).json() as { failedParkingFeeds: string[] };
    expect(health.failedParkingFeeds).toEqual(['france:dott_fr_lyon']);
  });

  it('lists a feed not collected yet, as one a deploy adds, as warming up rather than failed', async () => {
    const now = Date.now();
    const feed = { source: 'france' as const, provider: 'dott' as const, coverage: [], vehicles: [],
      observedAt: now, attemptedAt: now, stale: false, failed: false, skipped: false };
    const feeds = [{ ...feed, id: 'france:dott_fr_lyon' },
      { ...feed, id: 'france:dott_fr_paris', observedAt: 0, attemptedAt: 0, stale: true, failed: true }];
    const { port } = await start({ version: 1, updatedAt: now, feeds, overview: buildCityOverview([], now) });
    const ready = await (await fetch(`http://127.0.0.1:${port}/ready`)).json() as Record<string, unknown>;
    expect(ready).toMatchObject({ ready: true, usableFeeds: 1, failedFeeds: [], warmingFeeds: ['france:dott_fr_paris'] });
  });

  it('lists each feed with its state and scooters for the weekly check, without its error', async () => {
    const now = Date.now();
    const scooter = { vehicle_id: 'a', lat: 48.85, lng: 2.35, provider: 'dott', battery: 70, range_m: null, distance_m: null, deep_link: null };
    const feed = { source: 'france' as const, provider: 'dott' as const, coverage: [], vehicles: [scooter],
      observedAt: now, attemptedAt: now, stale: false, failed: false, skipped: false };
    const feeds = [{ ...feed, id: 'france:dott_fr_paris' },
      { ...feed, id: 'france:dott_fr_lyon', vehicles: [], failed: true, stale: true },
      { ...feed, id: 'france:dott_fr_tignes', vehicles: [], skipped: true },
      { ...feed, id: 'france:dott_fr_nice', vehicles: [], seasonOver: true },
      { ...feed, id: 'france:dott_fr_lille', vehicles: [], observedAt: 0, attemptedAt: 0, stale: true, failed: true }];
    const { port } = await start({ version: 1, updatedAt: now, feeds, overview: buildCityOverview([], now) });
    const response = await fetch(`http://127.0.0.1:${port}/feeds`);
    expect(response.status).toBe(200);
    expect(await response.json()).toEqual({ updatedAt: now, feeds: [
      { id: 'france:dott_fr_paris', state: 'ok', vehicles: 1, observedAt: now },
      { id: 'france:dott_fr_lyon', state: 'failing', vehicles: 0, observedAt: now },
      { id: 'france:dott_fr_tignes', state: 'skipped', vehicles: 0, observedAt: now },
      { id: 'france:dott_fr_nice', state: 'ok', seasonOver: true, vehicles: 0, observedAt: now },
      { id: 'france:dott_fr_lille', state: 'warming', vehicles: 0, observedAt: null },
    ] });
    // Before the first snapshot, as /health.
    const { port: empty } = await start();
    expect((await fetch(`http://127.0.0.1:${empty}/feeds`)).status).toBe(503);
  });

  it('shows the feeds and their states only from inside the container or to the metrics token', async () => {
    const now = Date.now();
    const feed = { source: 'france' as const, provider: 'dott' as const, coverage: [], vehicles: [],
      observedAt: now, attemptedAt: now, stale: false, failed: false, skipped: false };
    const feeds = [{ ...feed, id: 'france:dott_fr_lyon' },
      { ...feed, id: 'france:dott_fr_paris', observedAt: 0, attemptedAt: 0, stale: true, failed: true }];
    const metricsToken = 'a-test-metrics-token-with-at-least-32-characters';
    const { port } = await start({ version: 1, updatedAt: now, feeds, overview: buildCityOverview([], now) },
      { metrics: createSnapshotMetrics('abc123'), metricsToken, version: 'abc123' });
    // Through the tunnel, whose proxy passes on the visitor's address.
    const outside = { 'X-Forwarded-For': '203.0.113.9' };
    const feedsList = await fetch(`http://127.0.0.1:${port}/feeds`, { headers: outside });
    expect(feedsList.status).toBe(401);
    expect(await feedsList.text()).not.toContain('dott');
    expect((await fetch(`http://127.0.0.1:${port}/feeds`, { headers: { 'cf-connecting-ip': '203.0.113.9' } })).status).toBe(401);
    expect((await fetch(`http://127.0.0.1:${port}/feeds`, { headers: { ...outside, Authorization: `Bearer ${token}` } })).status).toBe(401);
    expect((await fetch(`http://127.0.0.1:${port}/feeds`, { headers: { ...outside, Authorization: `Bearer ${metricsToken}` } })).status)
      .toBe(200);
    for (const path of ['/health', '/ready']) {
      const response = await fetch(`http://127.0.0.1:${port}${path}`, { headers: outside });
      expect(response.status).toBe(200);
      expect(await response.json()).toEqual({ live: true, ready: true, draining: false, updatedAt: now, version: 'abc123' });
      const detail = await (await fetch(`http://127.0.0.1:${port}${path}`, { headers: { ...outside, Authorization: `Bearer ${metricsToken}` } }))
        .json() as Record<string, unknown>;
      expect(detail).toMatchObject({ warmingFeeds: ['france:dott_fr_paris'] });
    }
  });

  it('answers a view across the 180° line with the scooters on its west side', async () => {
    const now = Date.now();
    const scooter = (id: string, lng: number) => ({ vehicle_id: id, lat: -37.69, lng, provider: 'flamingo', battery: 70,
      range_m: null, distance_m: null, deep_link: null });
    const feeds: FeedSnapshot[] = [{ id: 'newzealand:flamingo_nz_tauranga', source: 'newzealand', provider: 'flamingo',
      coverage: [{ south: -37.75, west: 176.05, north: -37.62, east: 176.37 }], vehicles: [scooter('a', 176.16), scooter('b', 176.2)],
      observedAt: now, attemptedAt: now, stale: false, failed: false, skipped: false }];
    const { port } = await start({ version: 1, updatedAt: now, feeds, overview: buildCityOverview(feeds, now) });
    const headers = { Authorization: `Bearer ${token}` };
    const view = (zoom: number) => `http://127.0.0.1:${port}/api/scooters?south=-47.06&west=159.9&north=-25.98&east=-157.1&zoom=${zoom}`;
    // A street in Tauranga to past the line: a screen's width once cut at the east of what is covered.
    const street = await fetch(`http://127.0.0.1:${port}/api/scooters?south=-37.72&west=176.1&north=-37.66&east=-179.9&zoom=16`, { headers });
    expect(street.status).toBe(200);
    expect(((await street.json()) as ScooterResponse).vehicles.map(vehicle => vehicle.vehicle_id)).toEqual(['a', 'b']);
    const totals = (await (await fetch(view(6), { headers })).json()) as ScooterResponse;
    expect(totals.clusters.map(cluster => [cluster.id, cluster.count])).toEqual([['city:nz:bop:Tauranga', 2]]);
  });

  it('answers a range minimum in the street and in the city totals, and refuses one that is not whole metres', async () => {
    const now = Date.now();
    const scooter = (id: string, range: number | null, battery: number | null = null) => ({ vehicle_id: id, lat: -37.69, lng: 176.16,
      provider: 'flamingo', battery, range_m: range, distance_m: null, deep_link: null });
    // Flamingo's full battery takes its scooters 18.3 km at the least: 30% goes 5,490 m, 25% 4,575.
    const feeds: FeedSnapshot[] = [{ id: 'newzealand:flamingo_nz_tauranga', source: 'newzealand', provider: 'flamingo',
      coverage: [{ south: -37.75, west: 176.05, north: -37.62, east: 176.37 }],
      vehicles: [scooter('far', 21_000), scooter('near', 2_500, 90), scooter('unsaid', null), scooter('charged', null, 30),
        scooter('low', null, 25)],
      observedAt: now, attemptedAt: now, stale: false, failed: false, skipped: false }];
    const { port } = await start({ version: 1, updatedAt: now, feeds, overview: buildCityOverview(feeds, now) });
    const headers = { Authorization: `Bearer ${token}` };
    const ask = (zoom: number, minimum: string) =>
      fetch(`http://127.0.0.1:${port}/api/scooters?south=-37.72&west=176.1&north=-37.66&east=176.3&zoom=${zoom}&${minimum}`, { headers });
    const street = (await (await ask(16, 'minRange=5000')).json()) as ScooterResponse;
    expect(street.vehicles.map(vehicle => vehicle.vehicle_id).sort()).toEqual(['charged', 'far']);
    expect(street.batteryRanges).toEqual({ flamingo: 18_300 });
    const totals = (await (await ask(6, 'minRange=5000')).json()) as ScooterResponse;
    expect(totals.clusters.map(cluster => cluster.count)).toEqual([2]);
    expect(totals.batteryRanges).toEqual({ flamingo: 18_300 });
    expect(((await (await ask(6, 'minRange=0')).json()) as ScooterResponse).clusters.map(cluster => cluster.count)).toEqual([5]);
    // The App Store iPhone app's battery minimum, by the battery alone.
    const charged = (await (await ask(16, 'minBattery=30')).json()) as ScooterResponse;
    expect(charged.vehicles.map(vehicle => vehicle.vehicle_id).sort()).toEqual(['charged', 'near']);
    expect(((await (await ask(6, 'minBattery=30')).json()) as ScooterResponse).clusters.map(cluster => cluster.count)).toEqual([2]);
    expect((await ask(16, 'minRange=5000.5')).status).toBe(400);
    expect((await ask(16, 'minRange=-1000')).status).toBe(400);
  });

  it("answers the scooters under ids of the cache's own, the same from one answer to the next", async () => {
    const now = Date.now();
    const scooter = (id: string, lng: number) => ({ vehicle_id: id, lat: -37.69, lng, provider: 'flamingo', battery: 70,
      range_m: null, distance_m: null, deep_link: null });
    const feeds: FeedSnapshot[] = [{ id: 'newzealand:flamingo_nz_tauranga', source: 'newzealand', provider: 'flamingo',
      coverage: [{ south: -37.75, west: 176.05, north: -37.62, east: 176.37 }], vehicles: [scooter('a', 176.16), scooter('b', 176.2)],
      observedAt: now, attemptedAt: now, stale: false, failed: false, skipped: false }];
    const { port } = await start({ version: 1, updatedAt: now, feeds, overview: buildCityOverview(feeds, now) },
      { vehicleIds: createPublicVehicleIds() });
    const ids = async () => ((await (await fetch(`http://127.0.0.1:${port}/api/scooters?south=-37.72&west=176.1&north=-37.66&east=176.3&zoom=16`,
      { headers: { Authorization: `Bearer ${token}` } })).json()) as ScooterResponse).vehicles.map(vehicle => vehicle.vehicle_id);
    const first = await ids();
    expect(first).toHaveLength(2);
    expect(first).not.toContain('a');
    expect(first).not.toContain('b');
    expect(await ids()).toEqual(first);
  });

  it("tells the Worker how long it may keep an answer holding Bird's, Spin's or Bolt's data, and only then", async () => {
    const now = Date.now();
    const MINUTE = 60_000;
    const agen = REGIONAL_SCOOTER_SYSTEMS.find(system => system.id === 'bird_fr_agen')!;
    const lyon = REGIONAL_SCOOTER_SYSTEMS.find(system => system.id === 'dott_fr_lyon')!;
    const feed = (system: typeof agen, observedAt: number): FeedSnapshot => ({ id: `${regionalSource(system)}:${system.id}`,
      source: regionalSource(system), provider: system.provider, coverage: [system.bounds], observedAt, attemptedAt: now,
      stale: false, failed: false, skipped: false, vehicles: [{ vehicle_id: system.id, provider: system.provider, battery: 70,
        lat: (system.bounds.south + system.bounds.north) / 2, lng: (system.bounds.west + system.bounds.east) / 2,
        range_m: null, distance_m: null, deep_link: null }] });
    // Bird's last updated four minutes ago, the city totals counting it as it was a minute before.
    const feeds = [feed(agen, now - 4 * MINUTE), feed(lyon, now - 10 * MINUTE)];
    const retention = (id: string) => id === feeds[0].id ? 15 * MINUTE : undefined;
    const counted = [{ ...feeds[0], observedAt: now - 5 * MINUTE }, feeds[1]];
    const snapshot = { version: 1 as const, updatedAt: now, feeds, overview: buildCityOverview(counted, now, () => true, retention) };
    const view = (port: number, { south, west, north, east }: typeof agen.bounds, zoom: number) =>
      `http://127.0.0.1:${port}/api/scooters?south=${south}&west=${west}&north=${north}&east=${east}&zoom=${zoom}`;
    const keep = async (url: string) => {
      const response = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      expect(response.status).toBe(200);
      await response.text();
      return response.headers.get('X-Scooter-Keep-Seconds');
    };
    const { port } = await start(snapshot, { retention });
    expect(Number(await keep(view(port, agen.bounds, 16)))).toBeOneOf([659, 660]);
    expect(Number(await keep(view(port, agen.bounds, 8)))).toBeOneOf([599, 600]);
    expect(await keep(view(port, lyon.bounds, 16))).toBeNull();
    // City totals past the cap, which the cache never serves, may not be kept at all.
    const old = await start({ ...snapshot, overview: { ...snapshot.overview, keepUntil: now - 1_000 } }, { retention });
    expect(await keep(view(old.port, agen.bounds, 8))).toBe('0');
    // Without the caps, as before.
    const uncapped = await start(snapshot);
    expect(await keep(view(uncapped.port, agen.bounds, 16))).toBeNull();
  });

  it('rate limits authenticated clients, separates readiness, and prevents caching at the public origin', async () => {
    const now = Date.now();
    const snapshot: MobilitySnapshot = { version: 1, updatedAt: now, feeds: [], overview: buildCityOverview([], now) };
    const { port } = await start(snapshot);
    expect((await fetch(`http://127.0.0.1:${port}/health`)).status).toBe(200);
    expect((await fetch(`http://127.0.0.1:${port}/ready`)).status).toBe(503);
    const url = `http://127.0.0.1:${port}/api/scooters?zoom=16`;
    const headers = { Authorization: `Bearer ${token}`, 'X-Scooter-Client-IP': '192.0.2.1' };
    for (let i = 0; i < 60; i++) {
      const response = await fetch(url, { headers });
      expect(response.status).toBe(200);
      expect(response.headers.get('Cache-Control')).toBe('private, no-store');
      await response.text();
    }
    expect((await fetch(url, { headers })).status).toBe(429);
    expect((await fetch(url, { headers: { ...headers, 'X-Scooter-Client-IP': '192.0.2.2' } })).status).toBe(200);
  });

  it('fails /health and /ready while a deploy drains it, and answers the map as before', async () => {
    const now = Date.now();
    const feed = { id: 'france:dott_fr_paris', source: 'france' as const, provider: 'dott' as const, coverage: [], vehicles: [],
      observedAt: now, attemptedAt: now, stale: false, failed: false, skipped: false };
    const snapshot: MobilitySnapshot = { version: 1, updatedAt: now, feeds: [feed], overview: buildCityOverview([], now) };
    let draining = false;
    const { port } = await start(snapshot, { draining: () => draining });
    expect((await fetch(`http://127.0.0.1:${port}/ready`)).status).toBe(200);
    draining = true;
    const health = await fetch(`http://127.0.0.1:${port}/health`);
    expect(health.status).toBe(503);
    expect(await health.json()).toMatchObject({ live: true, ready: true, draining: true });
    expect((await fetch(`http://127.0.0.1:${port}/ready`)).status).toBe(503);
    const map = await fetch(`http://127.0.0.1:${port}/api/scooters?zoom=16`,
      { headers: { Authorization: `Bearer ${token}`, 'X-Scooter-Client-IP': '192.0.2.1' } });
    expect(map.status).toBe(200);
  });

  it('serves metrics only to the metrics token, counting routes without their query', async () => {
    const metricsToken = 'a-test-metrics-token-with-at-least-32-characters';
    expect(() => createSnapshotServer({ token, production: true, snapshot: () => undefined, metricsToken: 'short' }))
      .toThrow('METRICS_TOKEN');
    const closed = await start(undefined, { metrics: createSnapshotMetrics() });
    expect((await fetch(`http://127.0.0.1:${closed.port}/metrics`)).status).toBe(404);
    const { port } = await start(undefined, { metrics: createSnapshotMetrics('abc123'), metricsToken });
    await (await fetch(`http://127.0.0.1:${port}/api/scooters?south=47.3&west=8.5&north=47.4&east=8.6&zoom=16`)).text();
    await (await fetch(`http://127.0.0.1:${port}/elsewhere?south=47.3`)).text();
    await (await fetch(`http://127.0.0.1:${port}/internal/ryde/job`)).text();
    await (await fetch(`http://127.0.0.1:${port}/internal/ryde/status`, { method: 'POST', body: '{}' })).text();
    expect((await fetch(`http://127.0.0.1:${port}/metrics`, { headers: { Authorization: `Bearer ${token}` } })).status).toBe(401);
    const response = await fetch(`http://127.0.0.1:${port}/metrics`, { headers: { Authorization: `Bearer ${metricsToken}` } });
    expect(response.status).toBe(200);
    expect(response.headers.get('Content-Type')).toContain('text/plain; version=0.0.4');
    const text = await response.text();
    expect(text).toContain('scootradar_build_info{version="abc123"} 1');
    expect(text).toContain('scootradar_http_requests_total{route="/api/scooters",status="401"} 1');
    expect(text).toContain('scootradar_http_requests_total{route="other",status="404"} 1');
    expect(text).toContain('scootradar_http_requests_total{route="/internal/ryde/job",status="404"} 1');
    expect(text).toContain('scootradar_http_requests_total{route="/internal/ryde/status",status="404"} 1');
    expect(text).toContain('scootradar_http_requests_total{route="/metrics",status="401"} 1');
    expect(text).not.toContain('47.3');
    const counters = await (await fetch(`http://127.0.0.1:${port}/metrics?only=counters`,
      { headers: { Authorization: `Bearer ${metricsToken}` } })).text();
    expect(counters).toContain('scootradar_http_requests_total{route="/metrics",status="200"} 1');
    expect(counters).not.toContain('scootradar_build_info');
  });

  it('counts the requests the Worker\'s address searches sent to Geoapify, from the Worker only', async () => {
    const metrics = createSnapshotMetrics();
    const { port } = await start(undefined, { metrics });
    const url = (count: string) => `http://127.0.0.1:${port}/api/geocode-usage?geoapify=${count}`;
    const post = (count: string, authorization = `Bearer ${token}`) =>
      fetch(url(count), { method: 'POST', headers: { Authorization: authorization } }).then(response => response.status);
    expect(await post('2')).toBe(204);
    expect(await post('1')).toBe(204);
    expect(await post('3', 'Bearer wrong')).toBe(401);
    expect(await post('0')).toBe(400);
    expect(await post('1.5')).toBe(400);
    expect(await post('100')).toBe(400);
    expect((await fetch(url('1'), { headers: { Authorization: `Bearer ${token}` } })).status).toBe(405);
    expect((await fetch(`http://127.0.0.1:${port}/api/scooters`, { method: 'POST', headers: { Authorization: `Bearer ${token}` } })).status).toBe(405);
    expect(metrics.render(undefined)).toContain('scootradar_geoapify_requests_total{version="local"} 3');
  });
});

it('counts our audit token used from none of our places, as the Worker alone tells it', async () => {
  const metrics = createSnapshotMetrics();
  const { port } = await start(undefined, { metrics });
  const post = (query: string, authorization = `Bearer ${token}`) => fetch(`http://127.0.0.1:${port}/api/own-checks${query}`,
    { method: 'POST', headers: { Authorization: authorization } }).then(response => response.status);
  const lastElsewhere = () => Number(/^scootradar_audit_token_elsewhere_timestamp_seconds (\S+)$/m.exec(metrics.render(undefined))?.[1]);
  // From the start, so that Prometheus sees the first one as a rise.
  expect(metrics.render(undefined, Date.now(), true)).toContain('scootradar_audit_token_places_total{place="elsewhere"} 0\n');
  expect(await post('?place=daily')).toBe(204);
  expect(lastElsewhere()).toBe(0);
  const before = Date.now() / 1000;
  expect(await post('?place=elsewhere')).toBe(204);
  expect(await post('?place=elsewhere')).toBe(204);
  expect(await post('?place=elsewhere', 'Bearer wrong')).toBe(401);
  expect(await post('?place=ours')).toBe(400);
  expect(await post('')).toBe(400);
  expect((await fetch(`http://127.0.0.1:${port}/api/own-checks?place=elsewhere`, { headers: { Authorization: `Bearer ${token}` } })).status).toBe(405);
  const counters = metrics.render(undefined, Date.now(), true);
  expect(counters).toContain('scootradar_audit_token_places_total{place="elsewhere"} 2\n');
  expect(counters).toContain('scootradar_audit_token_places_total{place="daily"} 1\n');
  expect(counters).not.toContain('scootradar_audit_token_elsewhere_timestamp_seconds');
  expect(lastElsewhere()).toBeGreaterThanOrEqual(Math.floor(before));
});

describe('collection on demand', () => {
  const lyon = { south: 45.70, west: 4.7, north: 45.9, east: 5.0 };
  const paris = { south: 48.8, west: 2.25, north: 48.9, east: 2.42 };
  const lyonUrl = (port: number, extra = '&zoom=16') => `http://127.0.0.1:${port}/api/scooters?south=45.74&west=4.82&north=45.77&east=4.87${extra}`;
  const headers = { Authorization: `Bearer ${token}`, 'X-Scooter-Client-IP': '192.0.2.1' };
  const vehicle = (id: string) => ({ provider: 'dott', vehicle_id: id, lat: 45.75, lng: 4.85, battery: 80,
    range_m: null, distance_m: null, deep_link: null });
  const feed = (id: string, coverage: typeof lyon, at: number, extra: Partial<FeedSnapshot> = {}): FeedSnapshot => ({ id,
    source: 'france', provider: 'dott', coverage: [coverage], vehicles: [vehicle(`${id}-old`)], observedAt: at,
    attemptedAt: at, collectedAt: at, stale: false, failed: false, skipped: false, ...extra });
  const minutes = (count: number) => count * 60_000;

  /** A scheduler whose collections take `delayMs` (forever when null) and then bring fresh positions. */
  // Each feed's collection takes delayMs, or its own; null never ends.
  function cache(feeds: FeedSnapshot[], delayMs: number | null | Record<string, number | null>) {
    let snapshot: MobilitySnapshot = { version: 1, updatedAt: Date.now(), feeds, overview: buildCityOverview(feeds, Date.now()) };
    const scheduler = new FeedScheduler<{ id: string; host: string }>(async definition => {
      const delay = delayMs !== null && typeof delayMs === 'object' ? delayMs[definition.id] : delayMs;
      if (delay === null) return new Promise(() => {});
      await new Promise(resolve => setTimeout(resolve, delay));
      const now = Date.now();
      snapshot = { ...snapshot, updatedAt: now, feeds: snapshot.feeds.map(candidate => candidate.id === definition.id
        ? { ...candidate, vehicles: [{ ...vehicle(`${candidate.id}-new`), vehicle_type: candidate.vehicles[0]?.vehicle_type }], observedAt: now, attemptedAt: now, collectedAt: now }
        : candidate) };
    }, { lastCollectedAt: definition => feeds.find(candidate => candidate.id === definition.id)?.collectedAt });
    scheduler.setFeeds(feeds.map(candidate => ({ id: candidate.id, host: candidate.id })));
    scheduler.start();
    return { scheduler, snapshot: () => snapshot };
  }
  const stops: Array<() => void> = [];
  afterEach(() => { for (const stop of stops.splice(0)) stop(); });

  it('starts Ryde before waiting for another provider and reads completed observations again afterwards', async () => {
    const now = Date.now();
    const old = feed('france:dott_fr_lyon', lyon, now - minutes(40), { collectionMs: 1 });
    const read = vi.fn(() => ({ observations: [], refreshing: new Set<string>(), awaitingView: new Set<string>(), listed: [] }));
    const views = { handles: () => false, read } as unknown as RydeWatchedViews;
    const wait = vi.fn(async () => { expect(read).toHaveBeenCalledTimes(1); return false; });
    const { port } = await start({ version: 1, updatedAt: now, feeds: [old], overview: buildCityOverview([old], now) }, {
      rydeViews: views, refresher: { demand: ids => ids, refreshing: () => true, wait } });
    await (await fetch(lyonUrl(port), { headers })).text();
    expect(wait).toHaveBeenCalled();
    expect(read).toHaveBeenCalledTimes(2);
  });

  it('tells the scheduler a view of groups of scooters from a street\'s', async () => {
    const now = Date.now();
    const feeds = [feed('france:dott_fr_lyon', lyon, now)];
    const wide: Array<boolean | undefined> = [];
    const { port } = await start({ version: 1, updatedAt: now, feeds, overview: buildCityOverview(feeds, now) }, {
      refresher: { demand: (ids, _now, _focus, far) => { if (ids.length) wide.push(far); return []; }, refreshing: () => false, wait: async () => true } });
    // Clusters from zoom 15 out; every scooter from 16 in, and without a zoom in a box a street fills.
    for (const extra of ['&zoom=11', '&zoom=15', '&zoom=16', '']) await (await fetch(lyonUrl(port, extra), { headers })).text();
    expect(wide).toEqual([true, true, false, false]);
  });

  it('marks as watched the feeds whose positions answer a request, and none for the city totals', async () => {
    const now = Date.now();
    const feeds = [feed('france:dott_fr_lyon', lyon, now), feed('france:dott_fr_paris', paris, now),
      feed('france:dott_fr_skipped', lyon, now, { skipped: true })];
    const demanded: string[][] = [];
    const { port } = await start({ version: 1, updatedAt: now, feeds, overview: buildCityOverview(feeds, now) }, {
      refresher: { demand: ids => { demanded.push(ids); return []; }, refreshing: () => false, wait: async () => true } });
    for (const extra of ['&zoom=16', '&zoom=8', '&zoom=16&provider=voi']) await (await fetch(lyonUrl(port, extra), { headers })).text();
    expect(demanded).toEqual([['france:dott_fr_lyon'], [], []]);
  });

  it('has a view of bikes sweep its feeds for them, and at once those last swept for scooters alone', async () => {
    const now = Date.now();
    // An app that rents bikes in its town (data/app-bikes.json), as Dott doesn't in Lyon.
    const feeds = [feed('france:dott_fr_bordeaux', lyon, now, { kinds: ['scooter'], collectionMs: 500 }), feed('france:dott_fr_paris', paris, now)];
    const demanded: { ids: string[]; lacking?: ReadonlySet<string> }[] = [];
    const wanted: string[][] = [];
    const { port } = await start({ version: 1, updatedAt: now, feeds, overview: buildCityOverview(feeds, now) }, {
      bikeViews: { want: ids => { wanted.push([...ids]); } },
      refresher: { demand: (ids, _now, _focus, _wide, lacking) => { demanded.push({ ids, lacking }); return []; }, refreshing: () => true,
        wait: async () => true } });
    const scooters = await (await fetch(lyonUrl(port), { headers })).json() as ScooterResponse;
    expect(scooters.vehicles.map(v => v.vehicle_id)).toEqual(['france:dott_fr_bordeaux-old']);
    const bikes = await (await fetch(lyonUrl(port, '&zoom=16&vehicles=bike'), { headers })).json() as ScooterResponse;
    await (await fetch(lyonUrl(port, '&zoom=16&vehicles=scooter,bike'), { headers })).text();
    expect(wanted).toEqual([['france:dott_fr_bordeaux'], ['france:dott_fr_bordeaux']]);
    expect(demanded.map(({ ids, lacking }) => [ids, [...lacking ?? []]])).toEqual([
      [['france:dott_fr_bordeaux'], []],
      [['france:dott_fr_bordeaux'], ['france:dott_fr_bordeaux']],
      [['france:dott_fr_bordeaux'], ['france:dott_fr_bordeaux']],
    ]);
    // Its scooters show, but not its bikes, which are on their way: the answer is asked again at once.
    expect(bikes.vehicles).toEqual([]);
    expect(bikes.meta).toMatchObject({ refreshing: true, followUpMs: 0 });
  });

  it('answers a box no screen shows at its zoom as the view it could be, collecting only what that view would', async () => {
    const now = Date.now();
    const feeds = [feed('france:dott_fr_lyon', lyon, now), feed('france:dott_fr_paris', paris, now)];
    const demanded: string[][] = [];
    const metrics = createSnapshotMetrics();
    const { port } = await start({ version: 1, updatedAt: now, feeds, overview: buildCityOverview(feeds, now) }, {
      metrics, refresher: { demand: ids => { demanded.push(ids); return []; }, refreshing: () => false, wait: async () => true } });
    // France at the zoom of a street: the city totals, which collect nothing.
    const france = await (await fetch(`http://127.0.0.1:${port}/api/scooters?south=42&west=-5&north=51&east=8&zoom=16`, { headers }))
      .json() as ScooterResponse;
    expect(france.meta).toMatchObject({ mode: 'clusters', overview: true });
    expect(france.vehicles).toEqual([]);
    // Without a zoom: every scooter only where the box fits at the first zoom without clusters.
    const all = await (await fetch(`http://127.0.0.1:${port}/api/scooters?south=42&west=-5&north=51&east=8`, { headers }))
      .json() as ScooterResponse;
    expect(all.vehicles).toEqual([]);
    expect(demanded).toEqual([[], []]);
    // A street is answered as it asks.
    const street = await (await fetch(lyonUrl(port), { headers })).json() as ScooterResponse;
    expect(street.vehicles.map(item => item.vehicle_id)).toEqual(['france:dott_fr_lyon-old']);
    expect(demanded[2]).toEqual(['france:dott_fr_lyon']);
    expect(metrics.render(undefined, now)).toContain('scootradar_scooter_zoom_lowered_total 2');
  });

  it("stops collecting the views of a visitor who has looked at more areas in a quarter hour than a map does", async () => {
    const now = Date.now();
    // Towns of the catalog, each in an area of its own.
    const towns = [...new Map(REGIONAL_SCOOTER_SYSTEMS.map(system => serviceAreas(system)[0].bounds)
      .map(area => [areaOf(area), boundsCenter(area)] as const)).values()]
      .slice(0, AREAS_WATCHED_PER_WINDOW + 2);
    const feeds = towns.map(([lat, lng], index) => feed(`france:dott_fr_${index}`,
      { south: lat - 0.01, west: lng - 0.01, north: lat + 0.01, east: lng + 0.01 }, now,
      { vehicles: [{ ...vehicle(`town-${index}`), lat, lng }] }));
    const demanded: string[] = [];
    const visitors = createVisitorLedger();
    const metrics = createSnapshotMetrics('local', { visitors: at => visitors.counts(at) });
    const { port } = await start({ version: 1, updatedAt: now, feeds, overview: buildCityOverview(feeds, now) }, {
      metrics, visitors, refresher: { demand: ids => { demanded.push(...ids); return []; }, refreshing: () => false, wait: async () => true } });
    const town = (index: number) => { const [lat, lng] = towns[index];
      return `http://127.0.0.1:${port}/api/scooters?south=${lat - 0.005}&west=${lng - 0.005}&north=${lat + 0.005}&east=${lng + 0.005}&zoom=16`; };
    for (const index of towns.keys()) {
      const response = await fetch(town(index), { headers });
      expect(response.status).toBe(200);
      // Each is still answered, from what the cache holds.
      expect(((await response.json()) as ScooterResponse).vehicles).toHaveLength(1);
    }
    expect(demanded).toHaveLength(AREAS_WATCHED_PER_WINDOW);
    expect(demanded).not.toContain(`france:dott_fr_${AREAS_WATCHED_PER_WINDOW}`);
    // Another visitor's view of the same town is collected.
    await (await fetch(town(AREAS_WATCHED_PER_WINDOW), { headers: { ...headers, 'X-Scooter-Client-IP': '192.0.2.2' } })).text();
    expect(demanded.at(-1)).toBe(`france:dott_fr_${AREAS_WATCHED_PER_WINDOW}`);
    expect(metrics.render(undefined, now)).toContain('scootradar_unwatched_requests_total 2');
    // One of our own scripts, as the Worker says after checking its token, is held the same and counted apart.
    const ours = { ...headers, 'X-Scooter-Client-IP': '192.0.2.3', 'X-Scooter-Client': 'verified', 'X-Scooter-Ours': 'audit' };
    for (const index of towns.keys()) await (await fetch(town(index), { headers: ours })).text();
    const text = metrics.render(undefined, now);
    expect(text).toContain('scootradar_unwatched_requests_total 2');
    expect(text).toContain('scootradar_own_checks_total{kind="uncollected"} 2');
    expect(text).toContain(`scootradar_own_checks_total{kind="requests"} ${AREAS_WATCHED_PER_WINDOW + 2}`);
  });

  it('answers a client the Worker found is none of our maps and apps from what it holds, collecting nothing', async () => {
    const now = Date.now();
    const feeds = [feed('france:dott_fr_lyon', lyon, now - minutes(5))];
    const demanded: string[] = [];
    const visitors = createVisitorLedger();
    const metrics = createSnapshotMetrics('local', { visitors: at => visitors.counts(at) });
    const refresher = { demand: (ids: string[]) => { demanded.push(...ids); return []; }, refreshing: () => false, wait: async () => true };
    const { port } = await start({ version: 1, updatedAt: now, feeds, overview: buildCityOverview(feeds, now) }, { metrics, visitors, refresher });
    const body = await (await fetch(lyonUrl(port), { headers: { ...headers, 'X-Scooter-Client': 'other' } })).json() as ScooterResponse;
    expect(body.vehicles.map(item => item.vehicle_id)).toEqual(['france:dott_fr_lyon-old']);
    expect(demanded).toEqual([]);
    await (await fetch(lyonUrl(port), { headers: { ...headers, 'X-Scooter-Client': 'map' } })).text();
    expect(demanded).toEqual(['france:dott_fr_lyon']);
    expect(metrics.render(undefined, now)).toContain('scootradar_scooter_requests_by_client_total{client="other"} 1');
  });

  it('takes who asks only from the Worker, which holds the token', async () => {
    const now = Date.now();
    const feeds = [feed('france:dott_fr_lyon', lyon, now - minutes(5))];
    const demanded: string[] = [];
    const { port } = await start({ version: 1, updatedAt: now, feeds, overview: buildCityOverview(feeds, now) }, { token: undefined,
      production: false, refresher: { demand: ids => { demanded.push(...ids); return []; }, refreshing: () => false, wait: async () => true } });
    await (await fetch(lyonUrl(port), { headers: { 'X-Scooter-Client': 'other' } })).text();
    expect(demanded).toEqual(['france:dott_fr_lyon']);
  });

  it('holds a browser without a pass past its allowance, as the Worker names it, and not an app', async () => {
    const day = 24 * 60 * 60_000;
    const now = Math.floor(Date.now() / day) * day + 9 * 15 * 60_000;
    vi.useFakeTimers({ now, toFake: ['Date'] });
    try {
      const feeds = [feed('france:dott_fr_lyon', lyon, now - minutes(5))];
      const demanded: string[] = [];
      const visitors = createVisitorLedger({ enforceAllowance: ['browser'] });
      const metrics = createSnapshotMetrics('local', { visitors: at => visitors.counts(at) });
      for (let quarter = 0; quarter < 8; quarter++) visitors.record('192.0.2.1', lyon, 16, now - (9 - quarter) * 15 * 60_000, 'map', 'browser');
      const refresher = { demand: (ids: string[]) => { demanded.push(...ids); return []; }, refreshing: () => false, wait: async () => true };
      const { port } = await start({ version: 1, updatedAt: now, feeds, overview: buildCityOverview(feeds, now) }, { metrics, visitors, refresher });
      const ask = async (agent: string, referrer = 'own') => (await fetch(lyonUrl(port), { headers: { ...headers, 'X-Scooter-Client': 'map',
        'X-Scooter-Agent': agent, 'X-Scooter-Referrer': referrer } })).text();
      await ask('browser');
      expect(demanded).toEqual([]);
      await ask('app', 'none');
      expect(demanded).toEqual(['france:dott_fr_lyon']);
      const rendered = metrics.render(undefined, now);
      expect(rendered).toContain('scootradar_held_requests_total{reason="allowance"} 1');
      // And the kind of referrer each carried, by agent.
      expect(rendered).toContain('scootradar_scooter_requests_by_referrer_total{agent="browser",referrer="own"} 1');
      expect(rendered).toContain('scootradar_scooter_requests_by_referrer_total{agent="app",referrer="none"} 1');
    } finally {
      vi.useRealTimers();
    }
  });

  it('holds a browser without a pass whose request carries no referrer of ours, as the Worker names it, and not the map, a pass or an app', async () => {
    const now = Date.now();
    vi.useFakeTimers({ now, toFake: ['Date'] });
    try {
      const feeds = [feed('france:dott_fr_lyon', lyon, now - minutes(5))];
      const demanded: string[] = [];
      const visitors = createVisitorLedger({ holdWithoutReferrer: true });
      const metrics = createSnapshotMetrics('local', { visitors: at => visitors.counts(at) });
      const refresher = { demand: (ids: string[]) => { demanded.push(...ids); return []; }, refreshing: () => false, wait: async () => true };
      const { port } = await start({ version: 1, updatedAt: now, feeds, overview: buildCityOverview(feeds, now) }, { metrics, visitors, refresher });
      const ask = async (client: string, agent: string, referrer: string) => (await fetch(lyonUrl(port), { headers: { ...headers,
        'X-Scooter-Client': client, 'X-Scooter-Agent': agent, 'X-Scooter-Referrer': referrer } })).status;
      // Answered from what the cache holds, collecting nothing.
      expect(await ask('map', 'browser', 'none')).toBe(200);
      expect(await ask('map', 'browser', 'other')).toBe(200);
      expect(demanded).toEqual([]);
      for (const [client, agent, referrer] of [['map', 'browser', 'own'], ['verified', 'browser', 'none'], ['map', 'app', 'none']]) {
        demanded.length = 0;
        expect(await ask(client, agent, referrer)).toBe(200);
        expect(demanded).toEqual(['france:dott_fr_lyon']);
      }
      const rendered = metrics.render(undefined, now);
      expect(rendered).toContain('scootradar_held_requests_total{reason="referrer"} 2');
      expect(rendered).toContain('scootradar_scooter_requests_by_referrer_total{agent="browser",referrer="none"} 2');
    } finally {
      vi.useRealTimers();
    }
  });

  it('asks a browser the Worker says Turnstile could check for its pass past its first requests of the day, and no one else', async () => {
    const day = 24 * 60 * 60_000;
    const now = Math.floor(Date.now() / day) * day + 9 * 15 * 60_000;
    vi.useFakeTimers({ now, toFake: ['Date'] });
    try {
      const feeds = [feed('france:dott_fr_lyon', lyon, now - minutes(5))];
      const visitors = createVisitorLedger({ requirePass: true });
      const metrics = createSnapshotMetrics('local', { visitors: at => visitors.counts(at) });
      for (let i = 0; i < PASS_GRACE_REQUESTS; i++) visitors.passRequired('192.0.2.1', true, 'map', now);
      const { port } = await start({ version: 1, updatedAt: now, feeds, overview: buildCityOverview(feeds, now) }, { metrics, visitors });
      const ask = (extra: Record<string, string>) => fetch(lyonUrl(port), { headers: { ...headers, 'X-Scooter-Client': 'map',
        'X-Scooter-Agent': 'browser', ...extra } });
      const refused = await ask({ 'X-Scooter-Pass-Check': 'turnstile' });
      expect(refused.status).toBe(428);
      expect(refused.headers.get('cache-control')).toBe('private, no-store');
      expect(await refused.json()).toEqual({ error: 'The map needs to check this browser before it shows scooters.' });
      // With its pass, or where Turnstile could not give it one, it is answered.
      expect((await ask({ 'X-Scooter-Pass-Check': 'turnstile', 'X-Scooter-Client': 'verified' })).status).toBe(200);
      expect((await ask({})).status).toBe(200);
      expect((await ask({ 'X-Scooter-Pass-Check': 'yes' })).status).toBe(200);
      expect(metrics.render(undefined, now)).toContain('scootradar_pass_required_total 1');
    } finally {
      vi.useRealTimers();
    }
  });

  it('asks for the Lime groups nearest the middle of a wide view, and shows the others where last seen', async () => {
    const now = Date.now();
    const groups = REGIONAL_SCOOTER_SYSTEMS.filter(system => system.id.startsWith('lime_de_app_berlin_')).map(system => {
      const coverage = serviceAreas(system).map(area => area.bounds);
      return feed(`${regionalSource(system)}:${system.id}`, coverage[0], now - minutes(40), { source: 'germany', provider: 'lime', coverage,
        vehicles: [{ ...vehicle(system.id), provider: 'lime', lat: (coverage[0].south + coverage[0].north) / 2,
          lng: (coverage[0].west + coverage[0].east) / 2 }] });
    });
    const demanded = new Set<string>();
    const { port } = await start({ version: 1, updatedAt: now, feeds: groups, overview: buildCityOverview(groups, now) }, {
      refresher: { demand: ids => { for (const id of ids) demanded.add(id); return []; }, refreshing: id => demanded.has(id), wait: async () => true } });
    const body = await (await fetch(`http://127.0.0.1:${port}/api/scooters?south=52.34&west=13.0&north=52.68&east=13.76&zoom=16`,
      { headers })).json() as ScooterResponse;
    expect(demanded.size).toBe(LIME_GROUPS_PER_REQUEST);
    expect(body.lastSeen?.vehicles).toHaveLength(groups.length);
    expect(body.meta).toMatchObject({ refreshing: true, failedSources: [], partial: false });
  });

  it('shows what it has of a Lime group whose account has spent its hour, with its age, and says nothing is on its way', async () => {
    const now = Date.now(), lime = REGIONAL_SCOOTER_SYSTEMS.find(system => system.id.startsWith('lime_de_app_berlin_'))!;
    const area = serviceAreas(lime)[0].bounds, id = `${regionalSource(lime)}:${lime.id}`;
    const middle = { lat: (area.south + area.north) / 2, lng: (area.west + area.east) / 2 };
    const asked = async (observedAt: number, changes: Partial<FeedSnapshot> = {}, held = true, query = '') => {
      const group = feed(id, area, observedAt, { source: 'germany', provider: 'lime', coverage: [area], collectionMs: 1_200,
        vehicles: [{ ...vehicle(lime.id), provider: 'lime', ...middle }], ...changes });
      const metrics = createSnapshotMetrics(), wait = vi.fn(async () => true);
      const { port } = await start({ version: 1, updatedAt: now, feeds: [group], overview: buildCityOverview([group], now) }, { metrics,
        refresher: { demand: ids => ids, refreshing: () => true, held: () => held, wait } });
      const url = `http://127.0.0.1:${port}/api/scooters?south=${middle.lat - .002}&west=${middle.lng - .002}&north=${middle.lat + .002}&east=${middle.lng + .002}&zoom=17&providers=lime${query}`;
      const body = await (await fetch(url, { headers })).json() as ScooterResponse;
      return { body, wait, text: metrics.render(undefined, now, true) };
    };
    // Too old to show live, its scooters stand faded with their age, though it is quick to collect, and nothing waits for it.
    const late = await asked(now - minutes(20));
    expect(late.body.vehicles).toEqual([]);
    expect(late.body.lastSeen?.vehicles).toHaveLength(1);
    expect(late.body.lastSeen?.providers?.lime).toEqual({ seenAt: new Date(now - minutes(20)).toISOString(), updating: false });
    expect(late.body.meta).toMatchObject({ refreshAfterSeconds: 60, failedSources: [] });
    expect(late.body.meta.refreshing).toBeUndefined();
    expect(late.wait).not.toHaveBeenCalled();
    expect(late.text).toContain('scootradar_lime_group_views_total{shown="3h",held="yes",market="other"} 1');
    // Its positions show: the map asks again a minute later, as if it were not asked for.
    const live = await asked(now - minutes(4));
    expect(live.body.vehicles).toHaveLength(1);
    expect(live.body.meta.refreshing).toBeUndefined();
    expect(live.body.meta.refreshAfterSeconds).toBe(60);
    expect(live.text).toContain('scootradar_lime_group_views_total{shown="5m",held="yes",market="other"} 1');
    // With nothing to show, or nothing of the bikes asked for, it is on its way, and no answer waits for it.
    const bikes = '&vehicles=scooter,bike', without = { kinds: ['scooter' as const] };
    for (const none of [await asked(now - minutes(200)), await asked(now - minutes(4), without, true, bikes)]) {
      expect(none.body.meta).toMatchObject({ refreshing: true, refreshAfterSeconds: 3 });
      expect(none.wait).not.toHaveBeenCalled();
    }
    // The bikes its last sweep with them read stand faded meanwhile.
    const kept = await asked(now - minutes(4), { ...without, keptBikes: { observedAt: now - minutes(30),
      vehicles: [{ ...vehicle(`${lime.id}-bike`), provider: 'lime', vehicle_type: 'bicycle', ...middle }] } }, true, bikes);
    expect(kept.body.vehicles).toHaveLength(1);
    expect(kept.body.lastSeen?.vehicles).toHaveLength(1);
    expect(kept.body.meta.refreshing).toBeUndefined();
    // Once its turn has come, an answer waits for it as for any feed quick to collect.
    const turn = await asked(now - minutes(20), {}, false);
    expect(turn.wait).toHaveBeenCalled();
    expect(turn.body.meta.refreshing).toBe(true);
    expect(turn.text).toContain('scootradar_lime_group_views_total{shown="3h",held="no",market="other"} 1');
  });

  it('times each refresh a request asks for, from that request, as cold where nothing live is left to show', async () => {
    const now = Date.now();
    const groups = REGIONAL_SCOOTER_SYSTEMS.filter(system => system.id.startsWith('lime_de_app_berlin_')).map(system => {
      const coverage = serviceAreas(system).map(area => area.bounds);
      return feed(`${regionalSource(system)}:${system.id}`, coverage[0], now - minutes(40), { source: 'germany', provider: 'lime', coverage });
    });
    const metrics = createSnapshotMetrics();
    const demanded = new Set<string>();
    const { port } = await start({ version: 1, updatedAt: now, feeds: groups, overview: buildCityOverview(groups, now) }, {
      metrics, refresher: { demand: ids => { for (const id of ids) demanded.add(id); return ids; }, refreshing: id => demanded.has(id),
        wait: async () => true } });
    await (await fetch(`http://127.0.0.1:${port}/api/scooters?south=52.34&west=13.0&north=52.68&east=13.76&zoom=16`, { headers })).text();
    expect(demanded.size).toBe(LIME_GROUPS_PER_REQUEST);
    for (const id of demanded) metrics.recordRefreshEnded(id, false, Date.now() + 20_000);
    const text = metrics.render(undefined, Date.now(), true);
    expect(text).toContain(`scootradar_refreshes_total{provider="lime",map="app",kind="cold",outcome="ok"} ${LIME_GROUPS_PER_REQUEST}`);
    expect(text).toContain(`scootradar_refresh_seconds_count{provider="lime",map="app",kind="cold",phase="done"} ${LIME_GROUPS_PER_REQUEST}`);
  });

  it('counts the Lime refreshes each visitor sets off in a quarter hour, keeping no address', async () => {
    const now = Date.now();
    const groups = REGIONAL_SCOOTER_SYSTEMS.filter(system => system.id.startsWith('lime_de_app_berlin_')).map(system => {
      const coverage = serviceAreas(system).map(area => area.bounds);
      return feed(`${regionalSource(system)}:${system.id}`, coverage[0], now - minutes(40), { source: 'germany', provider: 'lime', coverage });
    });
    const metrics = createSnapshotMetrics();
    const { port } = await start({ version: 1, updatedAt: now, feeds: groups, overview: buildCityOverview(groups, now) }, {
      metrics, refresher: { demand: ids => ids, refreshing: () => false, wait: async () => true } });
    const berlin = `http://127.0.0.1:${port}/api/scooters?south=52.34&west=13.0&north=52.68&east=13.76&zoom=16`;
    for (const client of ['192.0.2.1', '192.0.2.1', '192.0.2.2']) {
      await (await fetch(berlin, { headers: { Authorization: `Bearer ${token}`, 'X-Scooter-Client-IP': client } })).text();
    }
    // Counted once the window closes.
    expect(metrics.render(undefined, now)).toContain('scootradar_lime_wake_clients_total{refreshes="8-15"} 0');
    const text = metrics.render(undefined, now + minutes(15));
    expect(text).toContain('scootradar_lime_wake_clients_total{refreshes="8-15"} 1');
    expect(text).toContain(`scootradar_lime_wakes_total{refreshes="8-15"} ${2 * LIME_GROUPS_PER_REQUEST}`);
    expect(text).toContain('scootradar_lime_wake_clients_total{refreshes="4-7"} 1');
    expect(text).toContain(`scootradar_lime_wakes_total{refreshes="4-7"} ${LIME_GROUPS_PER_REQUEST}`);
    expect(text).not.toContain('192.0.2');
  });

  it('answers at once from positions still shown, and says a refresh is under way', async () => {
    const { scheduler, snapshot } = cache([feed('france:dott_fr_lyon', lyon, Date.now() - minutes(5))], 100);
    stops.push(() => scheduler.stop());
    const { port } = await start(undefined, { snapshot, refresher: scheduler });
    const started = Date.now();
    const first = await fetch(lyonUrl(port), { headers });
    const body = await first.json() as ScooterResponse;
    expect(Date.now() - started).toBeLessThan(100);
    expect(body.vehicles.map(item => item.vehicle_id)).toEqual(['france:dott_fr_lyon-old']);
    expect(body.meta).toMatchObject({ refreshing: true, refreshAfterSeconds: 3 });
    expect(first.headers.get('X-Scooter-Public-Cache-Control')).toBe('no-store');
    // Where its time went, and whose data it holds: Lyon's, in ASCII, as a header is.
    expect(first.headers.get('Server-Timing')).toMatch(/^read;dur=\d+\.\d, filter;dur=\d+\.\d, serialise;dur=\d+\.\d$/);
    expect(first.headers.get('X-Mobility-Data-Source')).toMatch(/^France: .*; All sources and licences: https:\/\/github\.com\/[^;]*$/);
    await new Promise(resolve => setTimeout(resolve, 150));
    const second = await (await fetch(lyonUrl(port), { headers })).json() as ScooterResponse;
    expect(second.vehicles.map(item => item.vehicle_id)).toEqual(['france:dott_fr_lyon-new']);
    expect(second.meta.refreshing).toBeUndefined();
    expect(second.meta.refreshAfterSeconds).toBe(60);
  });

  it('waits for the collection of positions too old to show', async () => {
    const { scheduler, snapshot } = cache([feed('france:dott_fr_lyon', lyon, Date.now() - minutes(20))], 100);
    stops.push(() => scheduler.stop());
    const metrics = createSnapshotMetrics();
    const { port } = await start(undefined, { snapshot, refresher: scheduler, metrics });
    const body = await (await fetch(lyonUrl(port), { headers })).json() as ScooterResponse;
    expect(body.vehicles.map(item => item.vehicle_id)).toEqual(['france:dott_fr_lyon-new']);
    expect(body.meta.refreshing).toBeUndefined();
    expect(body.meta.sources.france).toBe('fresh');
    expect(metrics.render(snapshot())).toContain('scootradar_request_waits_total{outcome="collected"} 1');
  });

  it('stops waiting for a slow collection without calling the feed failed', async () => {
    const { scheduler, snapshot } = cache([feed('france:dott_fr_lyon', lyon, Date.now() - minutes(20))], null);
    stops.push(() => scheduler.stop());
    const { port } = await start(undefined, { snapshot, refresher: scheduler, coldWaitMs: 100 });
    const response = await fetch(lyonUrl(port), { headers });
    expect(response.status).toBe(200);
    const body = await response.json() as ScooterResponse;
    expect(body.vehicles).toEqual([]);
    expect(body.meta).toMatchObject({ refreshing: true, failedSources: [], partial: false });
    expect(body.meta.sources.france).toBe('stale');
  });

  it('answers a slow feed\'s last-seen positions at once while its sweep goes on, with a quick feed beside it', async () => {
    const lime = REGIONAL_SCOOTER_SYSTEMS.find(system => system.limeAppMap)!;
    const id = `${regionalSource(lime)}:${lime.id}`;
    const { scheduler, snapshot } = cache([feed(id, lyon, Date.now() - minutes(40), { provider: 'lime' }),
      feed('france:dott_fr_lyon', lyon, Date.now() - minutes(20))], { [id]: null, 'france:dott_fr_lyon': 50 });
    stops.push(() => scheduler.stop());
    const { port } = await start(undefined, { snapshot, refresher: scheduler, coldWaitMs: 4_000 });
    const started = Date.now();
    const body = await (await fetch(lyonUrl(port), { headers })).json() as ScooterResponse;
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(body.vehicles.map(item => item.vehicle_id)).toEqual(['france:dott_fr_lyon-new']);
    expect(body.lastSeen?.vehicles.map(item => item.vehicle_id)).toEqual([`${id}-old`]);
    // Its sweep has just begun: its first scooters are asked for a second later.
    expect(body.meta).toMatchObject({ refreshing: true, refreshAfterSeconds: 3, followUpMs: 1_000, failedSources: [] });
    // Alone, it is not waited for at all.
    const alone = Date.now();
    await (await fetch(lyonUrl(port), { headers })).json();
    expect(Date.now() - alone).toBeLessThan(200);
  });

  it('has the first scooters of a Lime sweep asked for every second for its first three seconds alone', async () => {
    const lime = REGIONAL_SCOOTER_SYSTEMS.find(system => system.limeAppMap)!;
    const id = `${regionalSource(lime)}:${lime.id}`, now = Date.now();
    const followUp = async (provider: 'lime' | 'luup', begun: number | undefined) => {
      const old = feed(id, lyon, now - minutes(40), { provider, collectionMs: 20_000 });
      const { port } = await start({ version: 1, updatedAt: now, feeds: [old], overview: buildCityOverview([old], now) }, {
        refresher: { demand: ids => ids, refreshing: () => true, collectingSince: () => begun, wait: async () => true } });
      return (await (await fetch(lyonUrl(port), { headers })).json() as ScooterResponse).meta.followUpMs;
    };
    expect(await followUp('lime', now)).toBe(1_000);
    expect(await followUp('lime', now - 4_000)).toBe(3_000);
    // One that waits for its turn, and another app's, whose sweeps find their first later.
    expect(await followUp('lime', undefined)).toBe(3_000);
    expect(await followUp('luup', now)).toBe(3_000);
  });

  it('answers with the first quick feed in, and holds the follow-up it asks for until the next', async () => {
    const { scheduler, snapshot } = cache([feed('france:dott_fr_lyon', lyon, Date.now() - minutes(20)),
      feed('france:voi_fr_lyon', lyon, Date.now() - minutes(20))], { 'france:dott_fr_lyon': 50, 'france:voi_fr_lyon': 800 });
    stops.push(() => scheduler.stop());
    const { port } = await start(undefined, { snapshot, refresher: scheduler, coldWaitMs: 4_000, joinWaitMs: 100 });
    const started = Date.now();
    const first = await (await fetch(lyonUrl(port), { headers })).json() as ScooterResponse;
    expect(Date.now() - started).toBeLessThan(500);
    expect(first.vehicles.map(item => item.vehicle_id)).toEqual(['france:dott_fr_lyon-new']);
    expect(first.meta).toMatchObject({ refreshing: true, followUpMs: 0 });
    const second = await (await fetch(lyonUrl(port), { headers })).json() as ScooterResponse;
    expect(Date.now() - started).toBeGreaterThanOrEqual(750);
    expect(second.vehicles.map(item => item.vehicle_id).sort()).toEqual(['france:dott_fr_lyon-new', 'france:voi_fr_lyon-new']);
    expect(second.meta.refreshing).toBeUndefined();
    expect(second.meta.followUpMs).toBeUndefined();
  });

  it('waits for the quick feeds that come in with the first', async () => {
    const { scheduler, snapshot } = cache([feed('france:dott_fr_lyon', lyon, Date.now() - minutes(20)),
      feed('france:voi_fr_lyon', lyon, Date.now() - minutes(20))], { 'france:dott_fr_lyon': 50, 'france:voi_fr_lyon': 150 });
    stops.push(() => scheduler.stop());
    const { port } = await start(undefined, { snapshot, refresher: scheduler, coldWaitMs: 4_000, joinWaitMs: 300 });
    const body = await (await fetch(lyonUrl(port), { headers })).json() as ScooterResponse;
    expect(body.vehicles).toHaveLength(2);
    expect(body.meta.refreshing).toBeUndefined();
  });

  it('does not wait for a feed in its seasonal pause, and shows the pause rather than "refreshing"', async () => {
    // Closed for the season by its operator, as Whoosh's Almaty: a pause whatever the date.
    const { scheduler, snapshot } = cache([feed('france:dott_fr_lyon', lyon, Date.now() - minutes(20), { seasonOver: true })], null);
    stops.push(() => scheduler.stop());
    const { port } = await start(undefined, { snapshot, refresher: scheduler });
    const started = Date.now();
    const response = await fetch(lyonUrl(port), { headers });
    expect(response.status).toBe(200);
    const body = await response.json() as ScooterResponse;
    expect(Date.now() - started).toBeLessThan(1_000);
    // Still collected, should its operator come back early.
    expect(scheduler.refreshing('france:dott_fr_lyon')).toBe(true);
    expect(body.vehicles).toEqual([]);
    expect(body.lastSeen).toBeUndefined();
    expect(body.meta).toMatchObject({ failedSources: [], partial: false, stale: false, refreshAfterSeconds: 60, seasonOver: ['france:dott_fr_lyon'] });
    expect(body.meta.refreshing).toBeUndefined();
    expect(body.meta.sources.france).toBe('skipped');
  });

  it('waits for an operator back before its pause ends, as for any other', async () => {
    // Voi's Moss, paused from 17 December 2026 until the streets are clear: once it lists scooters again, a map opened
    // there more than 15 minutes after its last read showed none, and the pause.
    vi.useFakeTimers({ toFake: ['Date'], now: Date.UTC(2027, 1, 20, 12) });
    try {
      const { scheduler, snapshot } = cache([feed('norway:voi_no_moss', lyon, Date.now() - minutes(20), { provider: 'voi' })], 50);
      stops.push(() => scheduler.stop());
      const { port } = await start(undefined, { snapshot, refresher: scheduler });
      const body = await (await fetch(lyonUrl(port), { headers })).json() as ScooterResponse;
      expect(body.vehicles.map(item => item.vehicle_id)).toEqual(['norway:voi_no_moss-new']);
    } finally { vi.useRealTimers(); }
  });

  it('waits for the bikes a feed rents on through its scooters\' pause, for a request for bikes alone', async () => {
    // As Lime's in Mississauga, whose e-bikes stay out all winter: the first answer said "no bikes" and nothing of their coming.
    const paused = () => feed('france:dott_fr_lyon', lyon, Date.now() - minutes(20), { seasonOver: true,
      vehicles: [{ ...vehicle('last'), vehicle_type: 'ebike' }] });
    const first = async (kinds: string) => {
      const { scheduler, snapshot } = cache([paused()], 50);
      stops.push(() => scheduler.stop());
      const { port } = await start(undefined, { snapshot, refresher: scheduler });
      return await (await fetch(lyonUrl(port, `&zoom=16&vehicles=${kinds}`), { headers })).json() as ScooterResponse;
    };
    expect((await first('bike')).vehicles.map(item => item.vehicle_id)).toEqual(['france:dott_fr_lyon-new']);
    const scooters = await first('scooter');
    expect(scooters.vehicles).toEqual([]);
    expect(scooters.meta).toMatchObject({ failedSources: [], stale: false });
    expect(scooters.meta.refreshing).toBeUndefined();
  });

  it('does not wait for a feed whose last collection failed', async () => {
    const { scheduler, snapshot } = cache([feed('france:dott_fr_lyon', lyon, Date.now() - minutes(20), { failed: true })], null);
    stops.push(() => scheduler.stop());
    const { port } = await start(undefined, { snapshot, refresher: scheduler });
    const started = Date.now();
    const body = await (await fetch(lyonUrl(port), { headers })).json() as ScooterResponse;
    expect(Date.now() - started).toBeLessThan(1_000);
    expect(body.meta).toMatchObject({ refreshing: true, failedSources: ['france:dott_fr_lyon'] });
    expect(body.meta.sources.france).toBe('failed');
  });

  it('reads readiness by cadence: an idle feed with old positions is still usable', async () => {
    const now = Date.now();
    const feeds = [feed('france:dott_fr_lyon', lyon, now - minutes(18)), feed('france:dott_fr_paris', paris, now - minutes(40))];
    const { port } = await start({ version: 1, updatedAt: now, feeds, overview: buildCityOverview(feeds, now) },
      { cadence: { fastSince: () => undefined, idleExpiryMs: minutes(30) } });
    const ready = await (await fetch(`http://127.0.0.1:${port}/ready`)).json() as Record<string, unknown>;
    expect(ready).toMatchObject({ ready: true, usableFeeds: 1, servedFeeds: 0, failedFeeds: ['france:dott_fr_paris'] });
  });

  it('counts a paused feed apart from the failed ones, as the Ryde bridge\'s while its worker is silent', async () => {
    const now = Date.now();
    const feeds = [feed('france:dott_fr_lyon', lyon, now - minutes(40)), feed('france:dott_fr_paris', paris, now - minutes(40)),
      feed('norway:ryde_app_drammen', lyon, now - minutes(40), { failed: true }),
      feed('norway:ryde_app_drammen_001', lyon, 0, { attemptedAt: 0 })];
    const { port } = await start({ version: 1, updatedAt: now, feeds, overview: buildCityOverview(feeds, now) },
      { cadence: { fastSince: () => undefined, idleExpiryMs: minutes(30) }, paused: feed => feed.id.includes(':ryde_app_') });
    const health = await (await fetch(`http://127.0.0.1:${port}/health`)).json() as Record<string, unknown>;
    // As failedFeeds, of the feeds collected once at least: one not yet is warming.
    expect(health).toMatchObject({ failedFeeds: ['france:dott_fr_lyon', 'france:dott_fr_paris'], pausedFeeds: 1,
      warmingFeeds: ['norway:ryde_app_drammen_001'] });
  });

  it('counts the paused feeds scootradar_feed_paused marks, a skipped one outside sharedmobility.ch included', async () => {
    // Bird's MDS towns out of season answer an empty, undated list and are skipped; the metric counts them, as the
    // empty-feed alert does, but not a Swiss system sharedmobility.ch lists after its operator stopped.
    const now = Date.now();
    const feeds = [feed('canada:bird_ca_vaughan', lyon, now - minutes(2), { source: 'canada', provider: 'bird', skipped: true }),
      feed('canada:bird_ca_app_brampton', lyon, now - minutes(2), { source: 'canada', provider: 'bird' }),
      feed('national:stopped', lyon, now - minutes(2), { source: 'national', skipped: true }),
      feed('canada:bird_ca_oshawa', lyon, 0, { source: 'canada', provider: 'bird', attemptedAt: 0 })];
    const snapshot: MobilitySnapshot = { version: 1, updatedAt: now, feeds, overview: buildCityOverview(feeds, now) };
    const { port } = await start(snapshot, { paused: () => true });
    const health = await (await fetch(`http://127.0.0.1:${port}/health`)).json() as Record<string, unknown>;
    const marked = createSnapshotMetrics('local', { paused: () => true }).render(snapshot, now).split('\n')
      .filter(line => line.startsWith('scootradar_feed_paused{') && line.endsWith(' 1'));
    expect(marked).toHaveLength(2);
    expect(health.pausedFeeds).toBe(2);
  });

  it('names the feeds to Docker\'s check, every 2 seconds, as it judged them in the last 10, its status judged afresh', async () => {
    const now = Date.now();
    let feeds = [feed('france:dott_fr_lyon', lyon, now - minutes(2))];
    let current: MobilitySnapshot = { version: 1, updatedAt: now, feeds, overview: buildCityOverview(feeds, now) };
    let draining = false;
    const { port } = await start(undefined, { snapshot: () => current, draining: () => draining, healthDetailMs: 10_000 });
    const health = async () => {
      const response = await fetch(`http://127.0.0.1:${port}/health`);
      return { status: response.status, body: await response.json() as Record<string, unknown> };
    };
    try {
      expect(await health()).toMatchObject({ status: 200, body: { draining: false, feeds: 1, warmingFeeds: [] } });
      feeds = [...feeds, feed('france:dott_fr_paris', paris, 0, { attemptedAt: 0 })];
      current = { ...current, feeds };
      draining = true;
      expect(await health()).toMatchObject({ status: 503, body: { draining: true, feeds: 1, warmingFeeds: [] } });
      vi.useFakeTimers({ now: now + 11_000, toFake: ['Date'] });
      expect(await health()).toMatchObject({ status: 503, body: { feeds: 2, warmingFeeds: ['france:dott_fr_paris'] } });
    } finally {
      vi.useRealTimers();
    }
  });

  it('answers the zones of a street view to the Worker, and lets it keep a complete answer', async () => {
    const view = 'south=47.36&west=8.53&north=47.38&east=8.55';
    expect((await fetch(`http://127.0.0.1:${(await start()).port}/api/zones?${view}&zoom=15`,
      { headers: { Authorization: `Bearer ${token}` } })).status).toBe(404);
    let pending = false;
    let unavailable = false;
    let near: string[] = [];
    const zones = vi.fn(async () => ({
      zones: [], meta: { generatedAt: new Date().toISOString(), pending, unavailable, truncated: false, near },
    }));
    const metrics = createSnapshotMetrics('test');
    const recordNoZones = vi.spyOn(metrics, 'recordNoZones');
    const { port } = await start(undefined, { zones, metrics });
    const url = (query: string) => `http://127.0.0.1:${port}/api/zones?${query}`;
    const headers = { Authorization: `Bearer ${token}` };
    expect((await fetch(url(`${view}&zoom=15`))).status).toBe(401);
    expect((await fetch(url(`${view}&zoom=13`), { headers })).status).toBe(400);
    expect((await fetch(url('south=47&west=8&north=47.5&east=9.2&zoom=15'), { headers })).status).toBe(400);
    expect(zones).not.toHaveBeenCalled();
    const complete = await fetch(url(`${view}&zoom=15`), { headers });
    expect(complete.status).toBe(200);
    expect(complete.headers.get('Cache-Control')).toBe('private, no-store');
    expect(complete.headers.get('X-Scooter-Public-Cache-Control')).toBe('public, max-age=300');
    expect(complete.headers.get('Server-Timing')).toMatch(/^read;dur=\d+\.\d, serialise;dur=\d+\.\d$/);
    expect(zones).toHaveBeenCalledWith(expect.objectContaining({ bounds: { south: 47.36, west: 8.53, north: 47.38, east: 8.55 } }));
    pending = true;
    expect((await fetch(url(`${view}&zoom=15`), { headers })).headers.get('X-Scooter-Public-Cache-Control')).toBe('private, no-store');
    // Nor is one without the zones of a feed that failed: kept, it would say there are none for five minutes.
    pending = false;
    unavailable = true;
    expect((await fetch(url(`${view}&zoom=15`), { headers })).headers.get('X-Scooter-Public-Cache-Control')).toBe('private, no-store');
    // Counted by town, once every feed's zones were read and there were none there or near: not in Zürich, which sets its own.
    const winterthur = url('south=47.49&west=8.71&north=47.51&east=8.73&zoom=15');
    await fetch(winterthur, { headers });
    unavailable = false;
    near = ['voi'];
    await fetch(winterthur, { headers });
    expect(recordNoZones).not.toHaveBeenCalled();
    near = [];
    await fetch(winterthur, { headers });
    expect(recordNoZones.mock.calls).toEqual([['ch:winterthur']]);
  });
});

describe('a held visitor in a town where only one app map runs', () => {
  // Dachau, where only Lime's map is read, its group's last positions given 3 hours to stand faded, as Ryde's groups had
  // in Karlstad until Ryde blocked its bridge on 14 December 2026 (rydeApp.ts, lastSeenMaxAgeMs). A visitor the ledger
  // holds collects nothing: every feed in view is idle (week review of 24 November 2026, C2).
  const system = REGIONAL_SCOOTER_SYSTEMS.find(candidate => candidate.id.startsWith('lime_de_app_dachau'))!;
  const feedId = `${regionalSource(system)}:${system.id}`;
  // The middle of the group's own box, and a street's view there.
  const lat = (system.bounds.south + system.bounds.north) / 2, lng = (system.bounds.west + system.bounds.east) / 2;
  const view = { south: lat - 0.003, west: lng - 0.006, north: lat + 0.003, east: lng + 0.006 };
  const network = '198.51.100.7';
  afterEach(() => vi.useRealTimers());

  /** What a visitor sees of Dachau at 14:00 UTC, the town's Lime group last scanned `scannedHoursAgo` ago. */
  async function dachau(scannedHoursAgo: number, held: boolean) {
    const now = Math.floor(Date.now() / VISITOR_DAY_MS) * VISITOR_DAY_MS + 14 * 60 * 60_000;
    vi.useFakeTimers({ now, toFake: ['Date'] });
    const at = now - scannedHoursAgo * 60 * 60_000;
    const vehicles = Array.from({ length: 12 }, (_, index) => ({ provider: 'lime', vehicle_id: `lime-app:${index}`,
      lat: lat + (index - 6) * 0.0001, lng: lng + (index - 6) * 0.0002, battery: null, range_m: null, distance_m: null, deep_link: null }));
    const feeds: FeedSnapshot[] = [{ id: feedId, source: regionalSource(system), provider: 'lime', coverage: [system.bounds], vehicles,
      observedAt: at, attemptedAt: at, collectedAt: at, collectionMs: 600_000, stale: false, failed: false, skipped: false }];
    const visitors = createVisitorLedger({ enforceAllowance: ['browser'], holdSustained: true, requirePass: true });
    // A map left open on the network, asking every minute through the morning's nine quarter hours in a row: it asks
    // all day, and collects nothing more today (visitorLedger.ts).
    if (held) {
      for (let quarter = 0; quarter <= UNBROKEN_QUARTER_HOURS; quarter++) {
        for (let minute = 0; minute < VISITOR_WINDOW_MS / 60_000; minute++) {
          visitors.record(clientNetwork(network), view, 16, now - (UNBROKEN_QUARTER_HOURS + 2 - quarter) * VISITOR_WINDOW_MS + minute * 60_000,
            'verified', 'browser');
        }
      }
    }
    const demanded: string[] = [];
    const { port } = await start({ version: 1, updatedAt: now, feeds, overview: buildCityOverview(feeds, now, () => true) }, { visitors,
      refresher: { demand: ids => { demanded.push(...ids); return ids; }, refreshing: id => demanded.includes(id), wait: async () => false },
      // As scooter-cache.ts gave Ryde's feeds (withRydeAppCollectors' lastSeenMaxAgeMs).
      lastSeenMaxAgeMs: () => LAST_SEEN_MAX_AGE_MS });
    const response = await fetch(`http://127.0.0.1:${port}/api/scooters?south=${view.south}&west=${view.west}&north=${view.north}&east=${view.east}&zoom=16`,
      { headers: { Authorization: `Bearer ${token}`, 'X-Scooter-Client-IP': network, 'X-Scooter-Client': 'verified', 'X-Scooter-Agent': 'browser' } });
    const answer = await response.json() as ScooterResponse;
    const lastSeenCount = answer.lastSeen?.vehicles.length ?? 0;
    // What the web map's dock makes of it; the iPhone and Android apps read the same fields alike (ScooterDockSummary).
    const dock = dockModel({ count: answer.vehicles.length, lastSeenCount, fadedCounts: lastSeenCount ? { lime: lastSeenCount } : {},
      lastSeenProviders: Object.fromEntries(Object.entries(answer.lastSeen?.providers ?? {}).map(([provider, status]) =>
        [provider, { seenAt: Date.parse(status.seenAt), updating: status.updating }])),
      originInViewport: false, nearest: null, loading: null, failure: null, outOfDate: false, hasData: true, meta: answer.meta,
      lastUpdated: Math.min(Date.parse(answer.meta.generatedAt), now), now, representedCount: answer.vehicles.length,
      viewportProviders: answer.meta.availableProviders ?? [], viewportCenter: [lat, lng], providerCounts: {},
      providersInView: new Set(answer.vehicles.map(vehicle => vehicle.provider)), enabledProviders: new Set(['lime']), unfilteredCount: answer.vehicles.length });
    return { demanded, answer, at, status: response.headers.get('x-mobility-data-status'), lastSeenCount,
      dock: dock.kind === 'summary' ? { status: dock.status?.text, hint: dock.hint?.text.key ?? null } : { kind: dock.kind } };
  }

  it('control: not held, the group is collected for the view and the answer says so', async () => {
    const { demanded, answer } = await dachau(5, false);
    expect(demanded).toEqual([feedId]);
    expect(answer.meta.refreshing).toBe(true);
  });

  it('control: held, a group scanned 2 hours ago stands faded, and the dock says when it was seen', async () => {
    const { demanded, lastSeenCount, dock, at } = await dachau(2, true);
    expect(demanded).toEqual([]);
    expect(lastSeenCount).toBe(12);
    expect(dock).toEqual({ status: { key: 'dock.lastSeen.idle', values: { name: 'Lime' }, time: at }, hint: null });
  });

  it('held, a group scanned 5 hours ago, too old to stand faded, is said to be delayed, not live', async () => {
    const { demanded, answer, at, status, lastSeenCount, dock } = await dachau(5, true);
    expect(demanded).toEqual([]);
    // Until then: no scooter, every source skipped, fresh, and the dock "Live" over "No scooters here right now".
    expect({ vehicles: answer.vehicles.length, lastSeenCount, stale: answer.meta.stale, refreshing: answer.meta.refreshing ?? false,
      failedSources: answer.meta.failedSources, germany: answer.meta.sources?.[regionalSource(system) as keyof typeof answer.meta.sources],
      staleProviders: answer.meta.staleProviders, status }).toEqual({ vehicles: 0, lastSeenCount: 0, stale: true, refreshing: false,
      failedSources: [], germany: 'stale', staleProviders: { lime: new Date(at).toISOString() }, status: 'stale' });
    // "Lime data delayed · showing 09:00".
    expect(dock).toEqual({ status: { key: 'dock.delayed.one', values: { name: 'Lime' }, time: at }, hint: 'dock.empty' });
  });
});
