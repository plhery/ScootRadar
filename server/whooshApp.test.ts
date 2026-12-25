import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { dockModel, type DockInput } from '../src/lib/dockModel';
import { translate, type AppLocale } from '../src/lib/i18n';
import { REGIONAL_SCOOTER_SYSTEMS, regionalSource } from '../src/lib/regionalScooterSystems';
import { independentCollectableFeeds } from '../src/lib/scooterFeeds';
import { buildCityOverview, querySnapshot, type FeedSnapshot, type MobilitySnapshot } from '../src/lib/scooterSnapshots';
import { activeSeasonalPause, snapshotPaused } from '../src/lib/seasonalPauses';
import { formatUiText } from '../src/lib/uiText';
import { fetchFeedZones } from '../src/lib/zoneFeeds';
import { collectSnapshotFeed } from './collectFeed';
import { createSnapshotMetrics } from './metrics';
import {
  WhooshClient, collectWhooshRegion, parseWhooshRideAreas, parseWhooshVehicles, rideAreaOvershootMeters, whooshMapViews, whooshRideAreaOvershoots,
  withWhooshAppCollectors,
} from './whooshApp';
import '@/test/languages';

const REGION = '11111111-1111-1111-1111-111111111111';
const coverage = { south: 1.001, north: 1.019, west: 2.001, east: 2.019 };
const areas = { areas: [{ enabled: true, type: 'LIMITED', borders: { coordinates: [
  { lat: 1.004, lng: 2.004 }, { lat: 1.016, lng: 2.004 }, { lat: 1.016, lng: 2.016 },
] } }] };
const id = (n: number) => `00000000-0000-0000-0000-${String(n).padStart(12, '0')}`;
const device = (n = 1, lat = 1.01, lng = 2.01) => ({ id: id(n), model: 'NB_S90L_25',
  state: { position: { point: { lat, lng } } }, battery: { power: 80, distanceToCharge: { amount: 19 } } });
const json = (body: unknown, status = 200) => new Response(JSON.stringify(body), { status });
const directories: string[] = [];
afterEach(async () => { await Promise.all(directories.splice(0).map(path => rm(path, { recursive: true, force: true }))); });

async function fixture(options: { closed?: boolean; map?: (body: Record<string, unknown>, count: number) => Response;
  info?: unknown; areas?: () => unknown; now?: () => number } = {}) {
  const dir = await mkdtemp(join(tmpdir(), 'whoosh-test-')); directories.push(dir);
  const sessionPath = join(dir, 'session.json');
  await writeFile(sessionPath, JSON.stringify({ version: 1, clientId: 'client123456', deviceId: 'device123456',
    refreshToken: 'private-refresh', apiKey: 'private-key' }), { mode: 0o600 });
  let maps = 0, renewals = 0;
  const mock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    if (url === 'https://cognito.whoosh.bike/') {
      renewals++;
      expect(JSON.parse(String(init?.body))).toMatchObject({ AuthFlow: 'REFRESH_TOKEN_AUTH',
        AuthParameters: { REFRESH_TOKEN: 'private-refresh' } });
      const claims = Buffer.from(JSON.stringify({ aud: 'client123456', exp: Math.floor((options.now?.() ?? Date.now()) / 1000) + 3600 })).toString('base64url');
      return json({ AuthenticationResult: { IdToken: `header.${claims}.signature`, AccessToken: 'private-access' } });
    }
    const headers = new Headers(init?.headers);
    expect(headers.get('x-region-id')).toBe(REGION);
    expect(headers.get('x-auth-token')).toBe('private-access');
    if (url.endsWith('/info')) return json(options.info ?? { region: { id: REGION, status: 'ACTIVE', seasonIsOver: options.closed ?? false } });
    if (url.endsWith('/areas')) return json(options.areas?.() ?? areas);
    if (url.endsWith('/client/devices/searches')) {
      maps++;
      const body = JSON.parse(String(init?.body));
      expect(body.clientSearchDevicesParams.regionIds).toEqual([REGION]);
      expect(body.clientSearchDevicesParams.type).toEqual(['scooter']);
      return options.map?.(body, maps) ?? json({ devices: [device()] });
    }
    throw new Error('Unexpected URL');
  });
  const client = new WhooshClient({ sessionPath, fetch: mock as typeof fetch, intervalMs: 0, now: options.now });
  return { client, mock, sessionPath, counts: () => ({ maps, renewals }) };
}

describe('Whoosh map contract', () => {
  it('reads the nested point and defaults range to kilometres', () => {
    expect(parseWhooshVehicles({ devices: [device()] })).toEqual([
      { id: id(1), lat: 1.01, lng: 2.01, battery: 80, range: 19000 },
    ]);
    expect(() => parseWhooshVehicles({ error: { message: 'not a fleet' } })).toThrow();
    expect(() => parseWhooshVehicles({ devices: [{ ...device(), state: { position: { point: { lat: 91, lng: 2 } } } }] })).toThrow();
    expect(parseWhooshVehicles({ devices: [{ ...device(), battery: { power: 101, distanceToCharge: { amount: -1 } } }] })[0])
      .toMatchObject({ battery: null, range: null });
  });

  it('keeps the bikes it lists beside the scooters, Ninebot\'s as e-bikes, a BIKE as one when it reports a charge', () => {
    const vehicles = parseWhooshVehicles({ devices: [device(), { ...device(2), model: 'NB_A200' },
      { ...device(3), model: 'NB_B100', battery: { power: null } }, { ...device(4), model: 'BIKE', battery: { power: 55 } },
      { ...device(5), model: 'BIKE', battery: { distanceToCharge: { amount: 7 } } }, { ...device(6), model: 'NB_A200', state: { status: 'IN_USE' } },
      { ...device(7), model: 'BIKE', state: { position: { point: { lat: 91, lng: 2 } } } }] });
    expect(vehicles).toEqual([
      { id: id(1), lat: 1.01, lng: 2.01, battery: 80, range: 19000 },
      { id: id(2), lat: 1.01, lng: 2.01, battery: 80, range: 19000, vehicle_type: 'ebike' },
      { id: id(3), lat: 1.01, lng: 2.01, battery: null, range: null, vehicle_type: 'ebike' },
      { id: id(4), lat: 1.01, lng: 2.01, battery: 55, range: null, vehicle_type: 'ebike' },
      // No charge, no motor that the map tells of: pedalled, with no range either.
      { id: id(5), lat: 1.01, lng: 2.01, battery: null, range: null, vehicle_type: 'bike' },
    ]);
  });

  it('rounds a fractional charge to a whole percent, which the iPhone app needs to read the answer', () => {
    expect(parseWhooshVehicles({ devices: [{ ...device(), battery: { power: 57.5, distanceToCharge: { amount: 19 } } }] })[0])
      .toMatchObject({ battery: 58 });
  });

  it('covers disjoint ride areas without bridging the gap or accepting unreviewed expansion', () => {
    const ride = parseWhooshRideAreas(areas);
    const views = whooshMapViews([...ride, { south: 1.2, north: 1.21, west: 2.2, east: 2.21 }],
      { south: 1, north: 1.22, west: 2, east: 2.22 });
    expect(views.length).toBeLessThan(8);
    expect(views.every(v => v.north - v.south < 0.040001 && v.east - v.west < 0.040001)).toBe(true);
    expect(views.some(v => v.south > 1.08 && v.north < 1.16)).toBe(false);
    // 1.2 km past the coverage's north edge is an unreviewed expansion, and so is a global area.
    expect(() => whooshMapViews(ride, { ...coverage, north: 1.005 })).toThrow('exceeds reviewed');
    expect(() => whooshMapViews([{ south: -80, north: 80, west: -179, east: 179 }], coverage)).toThrow('exceeds reviewed');
    // 445 m is swept, over the coverage alone.
    const narrow = { ...coverage, north: 1.012 };
    const within = whooshMapViews(ride, narrow);
    expect(within.length).toBeGreaterThan(0);
    expect(within.every(view => view.south >= narrow.south && view.north <= narrow.north &&
      view.west >= narrow.west && view.east <= narrow.east)).toBe(true);
    // The nearest region's polygons, as Curitiba's in Joinville's list, are left to that region.
    const neighbour = { south: 3, north: 3.01, west: 4, east: 4.01 };
    expect(whooshMapViews([...ride, neighbour], coverage)).toEqual(whooshMapViews(ride, coverage));
    expect(() => whooshMapViews([neighbour], coverage)).toThrow('no ride area in its reviewed coverage');
    expect(() => parseWhooshRideAreas({ areas: [{ enabled: true, type: 'LIMITED', borders: { coordinates: [] } }] })).toThrow();
  });

  it('measures in metres how far a ride area reaches past the coverage, east and west at its latitude', () => {
    expect(rideAreaOvershootMeters({ south: 1.004, north: 1.016, west: 2.004, east: 2.016 }, coverage)).toBe(0);
    expect(rideAreaOvershootMeters({ south: 1.004, north: 1.016, west: 2.004, east: 2.016 }, { ...coverage, north: 1.012 }))
      .toBeCloseTo(445.3, 0);
    // São Paulo on 16 December 2026: its ride area 0.00058 degrees past the reviewed east bound, at 23.6° south.
    const saoPaulo = { south: -23.6305, north: -23.49574, west: -46.75008, east: -46.55206 };
    expect(Math.round(rideAreaOvershootMeters({ south: -23.62913, north: -23.49849, west: -46.74913, east: -46.55148 }, saoPaulo)))
      .toBe(59);
  });

  it('sweeps a region whose ride area reaches less than a kilometre past its coverage over the coverage, and says how far', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const searched: { south: number; north: number }[] = [];
      // Each view lists one scooter, inside the coverage: the strip past its north edge is not asked for.
      const { client } = await fixture({ map: body => {
        const area = body.clientSearchDevicesParams as { visibleArea: { upperLeft: { lat: number }; bottomRight: { lat: number } } };
        searched.push({ south: area.visibleArea.upperLeft.lat, north: area.visibleArea.bottomRight.lat });
        return json({ devices: [device(1, 1.01, 2.01)] });
      } });
      const narrow = { ...coverage, north: 1.012 };
      const said: number[] = [];
      const vehicles = await client.vehicles(REGION, narrow, { found: new Map(), done: () => undefined, overshoot: meters => said.push(meters) });
      expect(vehicles.map(vehicle => vehicle.id)).toEqual([id(1)]);
      expect(said).toEqual([446]);
      // No view leaves the reviewed coverage.
      expect(searched.length).toBeGreaterThan(0);
      expect(searched.every(view => view.north <= narrow.north)).toBe(true);
      await client.vehicles(REGION, narrow);
      const lines = warn.mock.calls.map(([line]) => JSON.parse(String(line))).filter(line => line.event === 'whoosh_area_crosses_coverage');
      expect(lines).toEqual([{ event: 'whoosh_area_crosses_coverage', region: REGION, coverage: narrow,
        areas: [{ south: 1.004, north: 1.016, west: 2.004, east: 2.016 }], meters: 446 }]);
      // Within it, 0.
      await client.vehicles(REGION, coverage, { found: new Map(), done: () => undefined, overshoot: meters => said.push(meters) });
      expect(said).toEqual([446, 0]);
    } finally { warn.mockRestore(); }
  });

  it('says once how far a ride area that grew more than a kilometre past the reviewed coverage reaches, and collects nothing of it', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const { client, counts } = await fixture();
      const narrow = { ...coverage, north: 1.005 };
      const said: number[] = [];
      const sweep = { found: new Map(), done: () => undefined, overshoot: (meters: number) => said.push(meters) };
      await expect(client.vehicles(REGION, narrow, sweep)).rejects.toThrow('exceeds reviewed coverage');
      await expect(client.vehicles(REGION, narrow)).rejects.toThrow('exceeds reviewed coverage');
      // Said before the sweep fails, so the metrics tell it too.
      expect(said).toEqual([1225]);
      const lines = warn.mock.calls.map(([line]) => JSON.parse(String(line))).filter(line => line.event === 'whoosh_area_crosses_coverage');
      expect(lines).toEqual([{ event: 'whoosh_area_crosses_coverage', region: REGION, coverage: narrow,
        areas: [{ south: 1.004, north: 1.016, west: 2.004, east: 2.016 }], meters: 1225 }]);
      expect(counts().maps).toBe(0);
      await client.vehicles(REGION, coverage);
      await expect(client.vehicles(REGION, narrow)).rejects.toThrow('exceeds reviewed coverage');
      expect(warn.mock.calls.filter(([line]) => String(line).includes('whoosh_area_crosses_coverage'))).toHaveLength(2);
    } finally { warn.mockRestore(); }
  });

  it('gives each swept feed\'s overshoot to the metrics by feed, as its last sweep found it', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      const { client } = await fixture();
      const system = { ...REGIONAL_SCOOTER_SYSTEMS.find(entry => entry.provider === 'whoosh' && entry.whooshAppRegion)!,
        whooshAppRegion: REGION, bounds: { ...coverage, north: 1.012 } };
      await collectWhooshRegion(system, client, 'brazil:whoosh_test');
      expect(whooshRideAreaOvershoots().get('brazil:whoosh_test')).toBe(446);
      const text = createSnapshotMetrics('test', { whooshRideAreaOvershoots }).render(undefined, Date.now());
      expect(text).toContain('scootradar_whoosh_ride_area_overshoot_meters{feed="brazil:whoosh_test"} 446');
      // The scrape of counters alone leaves the gauge to the scrape by name.
      expect(createSnapshotMetrics('test', { whooshRideAreaOvershoots }).render(undefined, Date.now(), true))
        .not.toContain('scootradar_whoosh_ride_area_overshoot_meters');
      await collectWhooshRegion({ ...system, bounds: coverage }, client, 'brazil:whoosh_test');
      expect(whooshRideAreaOvershoots().get('brazil:whoosh_test')).toBe(0);
    } finally { warn.mockRestore(); }
  });

  it('sweeps a region that lists only forbidden polygons over its reviewed coverage, as Campo Grande from 19 November 2026', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    try {
      let time = Date.parse('2026-11-19T22:00:00Z');
      const forbidden = { areas: [{ enabled: true, type: 'FORBIDDEN', borders: { coordinates: [
        { lat: 1.005, lng: 2.005 }, { lat: 1.006, lng: 2.005 }, { lat: 1.006, lng: 2.006 },
      ] } }] };
      let listed: unknown = forbidden;
      // Two scooters near the coverage's corners, outside the ride polygon the region listed before, and one inside it.
      // A view is a cell of the grid clamped to the coverage, so either way this coverage is searched in one view.
      const fleet = [device(1, 1.002, 2.002), device(2, 1.018, 2.018), device(3)];
      const searched: unknown[] = [];
      const { client } = await fixture({ now: () => time, areas: () => listed, map: body => {
        const view = (body.clientSearchDevicesParams as { visibleArea: {
          upperLeft: { lat: number; lng: number }; bottomRight: { lat: number; lng: number } } }).visibleArea;
        searched.push(view);
        const { upperLeft: a, bottomRight: b } = view;
        return json({ devices: fleet.filter(({ state: { position: { point: p } } }) =>
          p.lat >= a.lat && p.lat <= b.lat && p.lng >= a.lng && p.lng <= b.lng) });
      } });
      const said = () => warn.mock.calls.filter(([line]) => String(line).includes('whoosh_region_without_ride_area'))
        .map(([line]) => JSON.parse(String(line)));
      expect((await client.vehicles(REGION, coverage)).map(v => v.id)).toEqual([id(1), id(2), id(3)]);
      expect(searched).toEqual([{ upperLeft: { lat: 1.001, lng: 2.001 }, bottomRight: { lat: 1.019, lng: 2.019 } }]);
      await client.vehicles(REGION, coverage);
      expect(said()).toEqual([{ event: 'whoosh_region_without_ride_area', region: REGION, coverage }]);
      // Its ride polygon listed again, it is swept as before, and its loss is said again.
      listed = areas; time += 3600_001;
      expect(await client.vehicles(REGION, coverage)).toHaveLength(3);
      expect(said()).toHaveLength(1);
      listed = forbidden; time += 3600_001;
      expect(await client.vehicles(REGION, coverage)).toHaveLength(3);
      expect(said()).toHaveLength(2);
      expect(searched).toHaveLength(4);
      // A region with polygons, none in its coverage, still fails: they are the nearest region's.
      listed = { areas: [{ enabled: true, type: 'LIMITED', borders: { coordinates: [
        { lat: 3, lng: 4 }, { lat: 3.01, lng: 4 }, { lat: 3.01, lng: 4.01 },
      ] } }] }; time += 3600_001;
      await expect(client.vehicles(REGION, coverage)).rejects.toThrow('no ride area in its reviewed coverage');
    } finally { warn.mockRestore(); }
  });

  it('reads its forbidden areas as no-riding zones, from the list its sweeps read, and leaves out what it can\'t tell', async () => {
    const square = (south: number, west: number, name?: unknown) => ({ id: 7, enabled: true, type: 'FORBIDDEN', name, borders: { coordinates: [
      { lat: south, lng: west }, { lat: south + 0.002, lng: west }, { lat: south + 0.002, lng: west + 0.002 }, { lat: south, lng: west + 0.002 }] } });
    const closed = square(1.012, 2.012, 'NRZ closed ring');
    closed.borders.coordinates.push({ ...closed.borders.coordinates[0] });
    const listed = { areas: [...areas.areas, square(1.005, 2.005, 'Cementerio'), closed, square(3, 4, 'the nearest region\'s'),
      square(1.01, 2.01, 'no parking la granja'), { ...square(1.01, 2.01, 'off'), enabled: false }, square(1.01, 200, 'broken'),
      { ...square(1.01, 2.01, 'a line'), borders: { coordinates: [{ lat: 1, lng: 2 }, { lat: 1, lng: 2.1 }] } },
      { ...square(1.01, 2.01), borders: null }, { ...square(1.01, 2.01), type: 'SLOW' }] };
    const { client, mock } = await fixture({ areas: () => listed });
    const system = { ...REGIONAL_SCOOTER_SYSTEMS.find(entry => entry.provider === 'whoosh' && entry.whooshAppRegion)!,
      whooshAppRegion: REGION, bounds: coverage };
    const feed = withWhooshAppCollectors(independentCollectableFeeds(), [system], client).find(feed => feed.id.endsWith(`:${system.id}`))!;
    await feed.collect();
    const requests = mock.mock.calls.length;
    const zones = await fetchFeedZones(feed.id, feed.provider, feed.zoneSource!);
    expect(zones).toEqual([
      expect.objectContaining({ id: `whoosh:${REGION}:1`, provider: 'whoosh', kind: 'noRide',
        polygons: [[[[1.005, 2.005], [1.007, 2.005], [1.007, 2.007], [1.005, 2.007], [1.005, 2.005]]]] }),
      expect.objectContaining({ id: `whoosh:${REGION}:2`, kind: 'noRide' }),
    ]);
    expect(zones[1].polygons[0][0]).toHaveLength(5);
    // The sweep had read the list, so the zones ask the operator nothing.
    expect(mock).toHaveBeenCalledTimes(requests);
    const off = await fixture({ closed: true, areas: () => listed });
    expect(await off.client.forbidden(REGION, coverage)).toEqual([]);
  });

  it('renews one session for concurrent collections and binds requests to the reviewed region', async () => {
    const { client, counts } = await fixture();
    const results = await Promise.all([client.vehicles(REGION, coverage), client.vehicles(REGION, coverage)]);
    expect(results.map(r => r.length)).toEqual([1, 1]);
    expect(counts()).toEqual({ maps: 2, renewals: 1 });
  });

  it('publishes the bikes of its views, splits on every device as before, and leaves out a bike outside its view', async () => {
    const bike = (n: number, lat?: number, lng?: number) => ({ ...device(n, lat, lng), model: 'NB_A200' });
    const { client, counts } = await fixture({ map: (_body, count) => json({ devices: count === 1
      ? [...Array.from({ length: 299 }, (_, i) => bike(i + 10)), device(1)] : [device(count), bike(count + 500), bike(count + 900, 1.5, 2.5)] }) });
    const found = await client.vehicles(REGION, coverage);
    // The first view's 300 devices split it in four, 299 of them bikes.
    expect(counts().maps).toBe(5);
    expect(found.filter(vehicle => vehicle.vehicle_type === 'ebike').map(vehicle => vehicle.id).sort()).toEqual([502, 503, 504, 505].map(id).sort());
    expect(found.filter(vehicle => !vehicle.vehicle_type)).toHaveLength(4);
  });

  it('subdivides a capped response and deduplicates scooters on shared boundaries', async () => {
    const { client, counts } = await fixture({ map: (body, count) => {
      if (count === 1) return json({ devices: Array.from({ length: 300 }, (_, i) => device(i + 10)) });
      const params = body.clientSearchDevicesParams as { visibleArea: { upperLeft: { lat: number; lng: number }; bottomRight: { lat: number; lng: number } } };
      const { upperLeft: a, bottomRight: b } = params.visibleArea;
      return json({ devices: [device(1), device(count, (a.lat + b.lat) / 2, (a.lng + b.lng) / 2)] });
    } });
    expect(await client.vehicles(REGION, coverage)).toHaveLength(5);
    expect(counts().maps).toBe(5);
  });

  it('parts a cluster too dense for views of about 70 m, as São Paulo\'s 392 scooters on 3 November 2026', async () => {
    // 392 scooters within 0.0002 degrees, about 22 m, in one view of the sixth cut (0.018 / 64 degrees),
    // and one more elsewhere. Like Whoosh, each search returns the scooters in its view, at most 300.
    const cluster = Array.from({ length: 392 }, (_, i) =>
      device(i + 10, 1.010041 + (i % 14) * 0.0002 / 14, 2.010041 + Math.floor(i / 14) * 0.0002 / 28));
    const fleet = [device(1, 1.005, 2.005), ...cluster];
    const { client } = await fixture({ map: body => {
      const { upperLeft: a, bottomRight: b } = (body.clientSearchDevicesParams as { visibleArea: {
        upperLeft: { lat: number; lng: number }; bottomRight: { lat: number; lng: number } } }).visibleArea;
      return json({ devices: fleet.filter(({ state: { position: { point: p } } }) =>
        p.lat >= a.lat && p.lat <= b.lat && p.lng >= a.lng && p.lng <= b.lng).slice(0, 300) });
    } });
    expect(await client.vehicles(REGION, coverage)).toHaveLength(393);
  });

  it('fails the whole sweep when a later view fails', async () => {
    const { client } = await fixture({ map: (_body, count) => count === 1
      ? json({ devices: Array.from({ length: 300 }, (_, i) => device(i + 10)) }) : json({ error: 'failed' }, 503) });
    await expect(client.vehicles(REGION, coverage)).rejects.toThrow('HTTP 503');
  });

  it('fails rather than publishing a view that remains capped after repeated subdivision', async () => {
    const { client } = await fixture({ map: () => json({ devices: Array.from({ length: 300 }, (_, i) => device(i + 10)) }) });
    await expect(client.vehicles(REGION, coverage)).rejects.toThrow('remains capped');
  });

  it('does not turn HTTP-200 application errors or wrong region metadata into empty fleets', async () => {
    const broken = await fixture({ map: () => json({ error: { code: 'internal.service.error' } }) });
    await expect(broken.client.vehicles(REGION, coverage)).rejects.toThrow('application error');
    const wrong = await fixture({ info: { region: { id: id(9), status: 'ACTIVE', seasonIsOver: false } } });
    await expect(wrong.client.vehicles(REGION, coverage)).rejects.toThrow('region metadata');
    expect(wrong.counts().maps).toBe(0);
  });

  it('honours the operator season flag without issuing vehicle searches', async () => {
    const { client, counts } = await fixture({ closed: true });
    expect(await client.vehicles(REGION, coverage)).toEqual([]);
    expect(counts()).toEqual({ maps: 0, renewals: 1 });
  });

  it('backs off after rate limiting and sanitizes rejected authentication', async () => {
    const limited = await fixture({ map: () => new Response('', { status: 429, headers: { 'Retry-After': '120' } }) });
    await expect(limited.client.vehicles(REGION, coverage)).rejects.toThrow('HTTP 429');
    await expect(limited.client.vehicles(REGION, coverage)).rejects.toThrow('rate limited');
    expect(limited.counts().maps).toBe(1);
    const rejected = await fixture({ map: () => new Response('private server diagnostics', { status: 401 }) });
    await expect(rejected.client.vehicles(REGION, coverage)).rejects.toThrow('Whoosh map HTTP 401');
    await expect(rejected.client.vehicles(REGION, coverage)).rejects.toThrow('awaiting retry');
    expect(rejected.counts()).toEqual({ maps: 2, renewals: 2 });
  });
});

describe('Whoosh closed seasons', () => {
  // Whoosh closed these three on 24 October 2026; Jet still runs in Almaty.
  const towns = ['whoosh_kz_ala', 'whoosh_kz_nqz', 'whoosh_mx_zap'].map(id => REGIONAL_SCOOTER_SYSTEMS.find(system => system.id === id)!);
  const feedId = (system: (typeof towns)[number]) => `${regionalSource(system)}:${system.id}`;
  const sample = (text: string, line: string) => text.split('\n').find(candidate => candidate.startsWith(`${line} `))?.split(' ')[1];
  afterEach(() => { vi.useRealTimers(); });

  // Synthetic region info: each town's season is over until `open` lists its region.
  async function regions(open: Set<string>) {
    const dir = await mkdtemp(join(tmpdir(), 'whoosh-test-')); directories.push(dir);
    const sessionPath = join(dir, 'session.json');
    await writeFile(sessionPath, JSON.stringify({ version: 1, clientId: 'client123456', deviceId: 'device123456',
      refreshToken: 'private-refresh', apiKey: 'private-key' }), { mode: 0o600 });
    const byRegion = new Map(towns.map(system => [system.whooshAppRegion!, system]));
    let maps = 0;
    const mock = vi.fn(async (input: string | URL | Request, init?: RequestInit) => {
      const url = String(input);
      if (url === 'https://cognito.whoosh.bike/') {
        const claims = Buffer.from(JSON.stringify({ aud: 'client123456', exp: Math.floor(Date.now() / 1000) + 86_400 })).toString('base64url');
        return json({ AuthenticationResult: { IdToken: `header.${claims}.signature`, AccessToken: 'private-access' } });
      }
      const region = new Headers(init?.headers).get('x-region-id')!;
      const [lat, lng] = byRegion.get(region)!.center;
      if (url.endsWith('/info')) return json({ region: { id: region, status: 'ACTIVE', seasonIsOver: !open.has(region) } });
      if (url.endsWith('/areas')) return json({ areas: [{ enabled: true, type: 'LIMITED', borders: { coordinates: [
        { lat: lat - 0.004, lng: lng - 0.004 }, { lat: lat + 0.004, lng: lng - 0.004 },
        { lat: lat + 0.004, lng: lng + 0.004 }, { lat: lat - 0.004, lng: lng + 0.004 },
      ] } }] });
      if (url.endsWith('/client/devices/searches')) {
        maps++;
        const { upperLeft, bottomRight } = JSON.parse(String(init?.body)).clientSearchDevicesParams.visibleArea;
        const inView = lat >= upperLeft.lat && lat <= bottomRight.lat && lng >= upperLeft.lng && lng <= bottomRight.lng;
        return json({ devices: inView ? [device(1, lat, lng)] : [] });
      }
      throw new Error('Unexpected URL');
    });
    return { client: new WhooshClient({ sessionPath, fetch: mock as typeof fetch, intervalMs: 0 }), maps: () => maps };
  }

  it('pauses Almaty, Astana and Zapopan while Whoosh says their season is over, until it opens again', async () => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.parse('2026-10-28T09:00:00Z'));
    const open = new Set<string>();
    const { client, maps } = await regions(open);
    const records = new Map<string, FeedSnapshot>();
    const collect = async () => {
      for (const system of towns) {
        await collectSnapshotFeed({ id: feedId(system), source: regionalSource(system), provider: 'whoosh',
          coverage: [system.bounds], host: 'api.whoosh.bike', collect: () => collectWhooshRegion(system, client) },
        records.get(feedId(system)), record => records.set(record.id, record));
      }
      const feeds = [...records.values()];
      return { version: 1, updatedAt: Date.now(), feeds, overview: buildCityOverview(feeds, Date.now()) } satisfies MobilitySnapshot;
    };
    const paused = (snapshot: MobilitySnapshot) => {
      const text = createSnapshotMetrics('test').render(snapshot, Date.now());
      return Object.fromEntries(towns.map(system => [system.city,
        sample(text, `scootradar_feed_paused{feed="${feedId(system)}",source="${regionalSource(system)}",provider="whoosh"}`)]));
    };
    const street = (snapshot: MobilitySnapshot, system: (typeof towns)[number]) =>
      querySnapshot(snapshot, { bounds: system.bounds, minBattery: 0 }, 15, Date.now());
    const dock = (snapshot: MobilitySnapshot, system: (typeof towns)[number]) => {
      const response = street(snapshot, system);
      const input: DockInput = {
        count: response.vehicles.length, originInViewport: false, nearest: null, loading: null, failure: null,
        outOfDate: false, hasData: true, meta: response.meta, lastUpdated: Date.now() - 30_000, now: Date.now(),
        representedCount: response.vehicles.length, viewportProviders: ['whoosh'], viewportCenter: system.center,
        providerCounts: {}, providersInView: new Set(), enabledProviders: new Set(['whoosh']),
        unfilteredCount: response.vehicles.length,
        seasonalPause: (point, now, seasonOver) => activeSeasonalPause(point, now, undefined, seasonOver),
      };
      const model = dockModel(input);
      if (model.kind !== 'summary') throw new Error(`Expected the summary, got ${model.kind}`);
      return model.notices.find(entry => entry.kind === 'season');
    };

    const closed = await collect();
    expect(maps()).toBe(0);
    for (const system of towns) {
      const record = records.get(feedId(system))!;
      expect(record).toMatchObject({ vehicles: [], failed: false, skipped: false, seasonOver: true });
      // Sentry is not told the feed stopped, and the answer names it rather than failing.
      expect(snapshotPaused(record, Date.now())).toBe(true);
      expect(street(closed, system).meta).toMatchObject({ seasonOver: [feedId(system)], failedSources: [], partial: false });
    }
    // "Feed empty" and "feed stopped" ignore a paused feed.
    expect(paused(closed)).toEqual({ Almaty: '1', Astana: '1', Zapopan: '1' });
    // The website shows Astana and Zapopan paused for the season; Almaty has Jet.
    const [almaty, astana, zapopan] = towns;
    expect(activeSeasonalPause(almaty.center, Date.now(), undefined, new Set([feedId(almaty)]))).toBeNull();
    expect(dock(closed, almaty)).toBeUndefined();
    expect(dock(closed, astana)).toEqual({ kind: 'season', text: { key: 'dock.seasonOver', values: { city: 'Astana' } } });
    const notice = dock(closed, zapopan)!;
    expect(notice).toEqual({ kind: 'season', text: { key: 'dock.seasonOver', values: { city: 'Zapopan' } } });
    const say = (locale: AppLocale, region?: string) => formatUiText(notice.text, { locale, region,
      t: (key, values) => translate(locale, key, values, region), formatNumber: String });
    expect(say('en')).toBe('Off season in Zapopan: scooters are back when the operator reopens');
    expect(say('es', 'MX')).toBe('Pausa de temporada en Zapopan: los scooters vuelven cuando el operador reabra');
    expect(say('de')).toBe('Saisonpause in Zapopan: Scooter wieder, sobald der Anbieter die Saison eröffnet');

    // Whoosh opens the season again: once its region info is read again, within the hour, the towns are back.
    for (const system of towns) open.add(system.whooshAppRegion!);
    vi.setSystemTime(Date.now() + 61 * 60_000);
    const reopened = await collect();
    expect(maps()).toBeGreaterThanOrEqual(3);
    for (const system of towns) {
      const record = records.get(feedId(system))!;
      expect(record.vehicles).toHaveLength(1);
      expect(record.seasonOver).toBeUndefined();
      expect(snapshotPaused(record, Date.now())).toBe(false);
      expect(street(reopened, system).meta.seasonOver).toBeUndefined();
      expect(dock(reopened, system)).toBeUndefined();
    }
    expect(paused(reopened)).toEqual({ Almaty: '0', Astana: '0', Zapopan: '0' });
  });
});
