import { expect, it, vi } from 'vitest';
import { collectSnapshotFeed, smoothedCollectionMs } from './collectFeed';
import { backInPause, bikesRunInPause, buildCityOverview, querySnapshot, type FeedSnapshot } from '../src/lib/scooterSnapshots';
import type { ParkingSnapshot } from '../src/lib/parking';
import { StatusTimestampError } from '../src/lib/feedValidation';
import { LimeAccountError } from './limeApp';

it('publishes fresh status despite stale metadata before optional parking completes', async () => {
  const now = Date.now();
  const bounds = { south: 47.3, west: 8.4, north: 47.5, east: 8.7 };
  const vehicle = { provider: 'lime', vehicle_id: 'live', lat: 47.377, lng: 8.542,
    battery: 80, range_m: null, distance_m: null, deep_link: null };
  const definition = { id: 'national:lime_zurich', provider: 'lime' as const, source: 'national' as const,
    host: 'test', coverage: [bounds], collect: async () => ({ vehicles: [vehicle], observedAt: now, stale: true }) };
  const old: FeedSnapshot = { ...definition, vehicles: [], observedAt: now - 360_000, attemptedAt: now - 360_000,
    failed: false, skipped: false, stale: false };
  let finishParking!: (result: ParkingSnapshot) => void;
  const published: FeedSnapshot[] = [];
  const pending = collectSnapshotFeed(definition, old, record => published.push(record),
    () => new Promise(resolve => { finishParking = resolve; }));
  await Promise.resolve();
  expect(published).toHaveLength(1);
  expect(published[0].observedAt).toBe(now);
  const response = querySnapshot({ version: 1, updatedAt: now, feeds: published, overview: buildCityOverview(published, now) },
    { bounds, minBattery: 0 }, 16, now);
  expect(response.vehicles).toEqual([vehicle]);
  expect(response.meta.stale).toBe(true);
  finishParking({ locations: [], observedAt: now, stale: false });
  await pending;
  expect(published).toHaveLength(2);
});

it('collects no parking for a skipped feed and drops the parking it had', async () => {
  const now = Date.now();
  const bounds = { south: 45.4, west: 6.9, north: 45.5, east: 7.0 };
  const definition = { id: 'france:dott_fr_tignes', provider: 'dott' as const, source: 'france' as const,
    host: 'test', coverage: [bounds], collect: async () => ({ vehicles: [], stale: false, skipped: true }) };
  const old: FeedSnapshot = { ...definition, vehicles: [], observedAt: now - 60_000, attemptedAt: now - 60_000,
    failed: false, skipped: false, stale: false, parking: { locations: [], observedAt: now - 60_000, stale: false } };
  let parkingRequests = 0;
  const published: FeedSnapshot[] = [];
  await collectSnapshotFeed(definition, old, record => published.push(record), async () => {
    parkingRequests++;
    return { locations: [], observedAt: now, stale: false };
  });
  expect(parkingRequests).toBe(0);
  expect(published).toHaveLength(1);
  expect(published[0]).toMatchObject({ skipped: true, parking: undefined });
});

it('takes the parking a collection brings with its vehicles, and keeps the last at a failure', async () => {
  const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const now = Date.now();
  const definition = { id: 'japan:luup_jp_shibuya', provider: 'luup' as const, source: 'japan' as const, host: 'test',
    coverage: [{ south: 35.6, west: 139.6, north: 35.8, east: 139.9 }] };
  const parking: ParkingSnapshot = { locations: [{ id: 'luup_jp_shibuya:1', provider: 'luup', name: '渋谷駅前', lat: 35.66, lng: 139.7, mandatory: true }],
    observedAt: now, stale: false };
  const published: FeedSnapshot[] = [];
  await collectSnapshotFeed({ ...definition, collect: async () => ({ vehicles: [], observedAt: now, stale: false, parking }) }, undefined,
    record => published.push(record));
  expect(published).toHaveLength(1);
  expect(published[0].parking).toEqual(parking);
  await collectSnapshotFeed({ ...definition, collect: async () => { throw new Error('LUUP request failed or timed out'); } }, published[0],
    record => published.push(record));
  expect(published[1]).toMatchObject({ failed: true, parking });
  warning.mockRestore();
});

it('reads no parking of a feed on its seasonal break until it lists vehicles again', async () => {
  const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const now = Date.now();
  const bounds = { south: 63.3, west: 10.2, north: 63.5, east: 10.6 };
  const scooter = { provider: 'dott', vehicle_id: 'n:s1', lat: 63.43, lng: 10.39, battery: 80, range_m: null, distance_m: null, deep_link: null };
  const definition = { id: 'norway:dott_no_trondheim', provider: 'dott' as const, source: 'norway' as const, host: 'test', coverage: [bounds] };
  let record: FeedSnapshot | undefined = { ...definition, vehicles: [scooter], observedAt: now - 60_000, attemptedAt: now - 60_000,
    failed: false, skipped: false, stale: false, parking: { locations: [], observedAt: now - 60_000, stale: false } };
  let parkingRequests = 0;
  const collect = (read: () => Promise<{ vehicles: typeof scooter[]; observedAt: number; stale: boolean }>, paused = true) =>
    collectSnapshotFeed({ ...definition, collect: read }, record, published => { record = published; }, async () => {
      parkingRequests++;
      return { locations: [], observedAt: now, stale: false };
    }, paused);
  await collect(async () => { throw new Error('GBFS request failed with HTTP 404'); });
  expect([parkingRequests, record.failed, record.parking]).toEqual([0, true, undefined]);
  await collect(async () => ({ vehicles: [], observedAt: now, stale: false }));
  expect([parkingRequests, record.failed, record.parking]).toEqual([0, false, undefined]);
  // Its operator back early, and one that fails outside a break.
  await collect(async () => ({ vehicles: [scooter], observedAt: now, stale: false }));
  expect([parkingRequests, record.parking?.stale]).toEqual([1, false]);
  await collect(async () => { throw new Error('GBFS request failed with HTTP 404'); }, false);
  expect([parkingRequests, record.failed]).toEqual([2, true]);
  warning.mockRestore();
});

it('lists nothing of Veo\'s in a break while the whole fleet stands in one yard, and all of it once some are out', async () => {
  const now = Date.now();
  const bounds = { south: 43.1, west: -77.7, north: 43.3, east: -77.5 };
  const scooter = (index: number, lat: number) => ({ provider: 'veo', vehicle_id: `v${index}`, lat, lng: -77.624, battery: 80, range_m: null,
    distance_m: null, deep_link: null });
  const yard = Array.from({ length: 40 }, (_, index) => scooter(index, 43.1476 + index % 4 * 0.0001));
  const out = Array.from({ length: 5 }, (_, index) => scooter(40 + index, 43.16 + index * 0.005));
  const definition = { id: 'us:veo_us_rochester', provider: 'veo' as const, source: 'us' as const, host: 'test', coverage: [bounds] };
  const listed = async (vehicles: typeof yard, paused: boolean) => {
    let record!: FeedSnapshot;
    await collectSnapshotFeed({ ...definition, collect: async () => ({ vehicles, observedAt: now, stale: false }) }, undefined,
      published => { record = published; }, undefined, paused);
    return record.vehicles.length;
  };
  expect(await listed(yard, true)).toBe(0);
  expect(await listed([...yard, ...out], true)).toBe(45);
  // Out of a break one spot says too little.
  expect(await listed(yard, false)).toBe(40);
});

it("lists nothing of a town its operator has left while the whole fleet stands in one spot, and all of it once some are out", async () => {
  vi.useFakeTimers({ now: Date.parse('2026-12-30T12:00:00Z'), toFake: ['Date'] });
  const scooter = (index: number, lat: number) => ({ provider: 'spin', vehicle_id: `s${index}`, lat, lng: -117.22, battery: 80, range_m: null,
    distance_m: null, deep_link: null });
  const stored = Array.from({ length: 143 }, (_, index) => scooter(index, 32.8805 + index % 5 * 0.00001));
  const out = Array.from({ length: 20 }, (_, index) => scooter(200 + index, 32.86 + index * 0.002));
  const listed = async (id: string, vehicles: typeof stored) => {
    let record!: FeedSnapshot;
    await collectSnapshotFeed({ id, provider: 'spin', source: 'us', host: 'test', coverage: [{ south: 32.8, west: -117.3, north: 33, east: -117.1 }],
      collect: async () => ({ vehicles, observedAt: Date.now(), stale: false }) }, undefined, published => { record = published; });
    return record.vehicles.length;
  };
  try {
    expect(await listed('us:spin_us_san_diego', stored)).toBe(0);
    expect(await listed('us:spin_us_san_diego', [...stored, ...out])).toBe(163);
    // Where Spin goes on, one spot says too little.
    expect(await listed('us:spin_us_lexington', stored)).toBe(143);
  } finally { vi.useRealTimers(); }
});

it.each([['round one station', 12, 0], ['along the streets', 12, 0.005], ['nine at one station', 9, 0]])(
  "shows what another operator's feed lists in a break, which ends with it: %s", async (_, count, apart) => {
    const now = Date.parse('2027-01-20T17:00:00Z');
    const definition = { id: 'canada:bird_ca_ottawa', provider: 'bird' as const, source: 'canada' as const, host: 'test',
      coverage: [{ south: 45.2, west: -75.9, north: 45.6, east: -75.4 }] };
    const back = async (vehicle_type?: 'ebike') => {
      let record!: FeedSnapshot;
      const vehicles = Array.from({ length: count }, (_, index) => ({ provider: 'bird', vehicle_id: `v${index}`, lat: 45.42 + index * apart + index % 3 * 0.0004,
        lng: -75.69 + index % 4 * 0.0004, battery: 80, range_m: null, distance_m: null, deep_link: null, ...vehicle_type && { vehicle_type } }));
      await collectSnapshotFeed({ ...definition, collect: async () => ({ vehicles, observedAt: now, stale: false }) }, undefined,
        published => { record = published; }, undefined, true);
      return record;
    };
    const scooters = await back();
    expect([scooters.vehicles.length, backInPause(scooters)]).toEqual([count, true]);
    const bikes = await back('ebike');
    expect([bikes.vehicles.length, bikesRunInPause(bikes)]).toEqual([count, true]);
  });

it('keeps a region closed for the season closed through a failed collection', async () => {
  const now = Date.now();
  const bounds = { south: 51.0, west: 71.2, north: 51.3, east: 71.7 };
  const definition = { id: 'kazakhstan:whoosh_kz_nqz', provider: 'whoosh' as const, source: 'kazakhstan' as const,
    host: 'test', coverage: [bounds], collect: async () => ({ vehicles: [], observedAt: now, stale: false, seasonOver: true }) };
  const published: FeedSnapshot[] = [];
  await collectSnapshotFeed(definition, undefined, record => published.push(record));
  expect(published[0]).toMatchObject({ failed: false, seasonOver: true });
  await collectSnapshotFeed({ ...definition, collect: async () => { throw new Error('Whoosh map HTTP 502'); } },
    published[0], record => published.push(record));
  expect(published[1]).toMatchObject({ failed: true, seasonOver: true });
  await collectSnapshotFeed({ ...definition, collect: async () => ({ vehicles: [], observedAt: now, stale: false }) },
    published[1], record => published.push(record));
  expect(published[2].seasonOver).toBeUndefined();
});

it('remembers since when a region has been closed for the season, and knows nothing of one closed before it was kept', async () => {
  const bounds = { south: 51.0, west: 71.2, north: 51.3, east: 71.7 };
  const definition = { id: 'kazakhstan:whoosh_kz_nqz', provider: 'whoosh' as const, source: 'kazakhstan' as const,
    host: 'test', coverage: [bounds], collect: async () => ({ vehicles: [], observedAt: Date.now(), stale: false, seasonOver: true }) };
  const published: FeedSnapshot[] = [];
  const before = Date.now();
  await collectSnapshotFeed(definition, undefined, record => published.push(record));
  const since = published[0].seasonOverSince!;
  expect(since).toBeGreaterThanOrEqual(before);
  // The same day on through the next collections, a failed one too.
  await collectSnapshotFeed(definition, { ...published[0], observedAt: since - 1 }, record => published.push(record));
  await collectSnapshotFeed({ ...definition, collect: async () => { throw new Error('Whoosh map HTTP 502'); } },
    published[1], record => published.push(record));
  expect(published.map(record => record.seasonOverSince)).toEqual([since, since, since]);
  // A feed saved closed before the cache kept the day stays without one: the break's first month can't be told.
  const saved: FeedSnapshot = { ...published[0] };
  delete saved.seasonOverSince;
  await collectSnapshotFeed(definition, saved, record => published.push(record));
  expect(published[3]).toMatchObject({ seasonOver: true });
  expect(published[3]).not.toHaveProperty('seasonOverSince');
  // Open again, the day goes.
  await collectSnapshotFeed({ ...definition, collect: async () => ({ vehicles: [], observedAt: Date.now(), stale: false }) },
    published[1], record => published.push(record));
  expect(published[4]).not.toHaveProperty('seasonOverSince');
});

it('times its collections, smoothed, and keeps the time through a failure', async () => {
  expect(smoothedCollectionMs(undefined, 900)).toBe(900);
  expect(smoothedCollectionMs(900, 30_000)).toBe(10_600);
  const definition = { id: 'national:lime_zurich', provider: 'lime' as const, source: 'national' as const, host: 'test', coverage: [],
    collect: async () => { await new Promise(resolve => setTimeout(resolve, 60)); return { vehicles: [], observedAt: Date.now(), stale: false }; } };
  const published: FeedSnapshot[] = [];
  await collectSnapshotFeed(definition, undefined, record => published.push(record));
  expect(published[0].collectionMs).toBeGreaterThanOrEqual(55);
  await collectSnapshotFeed({ ...definition, collect: async () => { throw new Error('down'); } }, { ...published[0], collectionMs: 4_000 },
    record => published.push(record));
  expect(published[1]).toMatchObject({ failed: true, collectionMs: 4_000 });
});

it('logs the age of the status document a failed collection refused for its time', async () => {
  const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const definition = { id: 'germany:voi_de_koeln', provider: 'voi' as const, source: 'germany' as const, host: 'test', coverage: [] };
  await collectSnapshotFeed({ ...definition, collect: async () => { throw new StatusTimestampError(1699); } }, undefined, () => undefined);
  await collectSnapshotFeed({ ...definition, collect: async () => { throw new Error('GBFS request failed with HTTP 503'); } }, undefined,
    () => undefined);
  expect(warning.mock.calls.map(([line]) => JSON.parse(String(line)))).toEqual([
    { event: 'snapshot_feed_failed', feed: 'germany:voi_de_koeln', error: 'Status timestamp is missing or out of date', statusAgeSeconds: 1699 },
    { event: 'snapshot_feed_failed', feed: 'germany:voi_de_koeln', error: 'GBFS request failed with HTTP 503' },
  ]);
  warning.mockRestore();
});

it('names the Lime account whose call failed, and whether it lent it, in the failure log line', async () => {
  const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const definition = { id: 'germany:lime_de_app_berlin_079', provider: 'lime' as const, source: 'germany' as const, host: 'test', coverage: [] };
  await collectSnapshotFeed({ ...definition, collect: async () => { throw new LimeAccountError(new Error('Lime map HTTP 429'), 'lime4', true); } },
    undefined, () => undefined);
  await collectSnapshotFeed({ ...definition, collect: async () => { throw new Error('Lime map completeness budget exceeded'); } },
    undefined, () => undefined);
  expect(warning.mock.calls.map(([line]) => JSON.parse(String(line)))).toEqual([
    { event: 'snapshot_feed_failed', feed: 'germany:lime_de_app_berlin_079', error: 'Lime map HTTP 429', account: 'lime4', lent: true },
    { event: 'snapshot_feed_failed', feed: 'germany:lime_de_app_berlin_079', error: 'Lime map completeness budget exceeded' },
  ]);
  warning.mockRestore();
});

it('logs only the first failure of a run while the feed is in its seasonal pause, marked paused', async () => {
  const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const definition = { id: 'czechia:nextbike_cz_ts', provider: 'nextbike' as const, source: 'czechia' as const, host: 'test', coverage: [],
    collect: async () => { throw new Error('GBFS request failed with HTTP 404'); } };
  let record: FeedSnapshot | undefined;
  const collect = (paused: boolean) => collectSnapshotFeed(definition, record, published => { record = published; }, undefined, paused);
  await collect(true);
  await collect(true);
  await collect(true);
  expect(record?.failed).toBe(true);
  // Out of the pause every failure is logged, as before.
  await collect(false);
  expect(warning.mock.calls.map(([line]) => JSON.parse(String(line)))).toEqual([
    { event: 'snapshot_feed_failed', feed: 'czechia:nextbike_cz_ts', error: 'GBFS request failed with HTTP 404', paused: true },
    { event: 'snapshot_feed_failed', feed: 'czechia:nextbike_cz_ts', error: 'GBFS request failed with HTTP 404' },
  ]);
  warning.mockRestore();
});

it('keeps the bikes of a Lime group\'s last sweep for them while its sweeps ask for scooters alone, and stands them faded for a view of bikes', async () => {
  const now = Date.now();
  const bounds = { south: 52.4, west: 13.3, north: 52.6, east: 13.5 };
  const scooter = { provider: 'lime', vehicle_id: 'g:s1', lat: 52.5, lng: 13.4, battery: 80, range_m: null, distance_m: null, deep_link: null };
  const bike = { ...scooter, vehicle_id: 'g:e1', lat: 52.51, vehicle_type: 'ebike' as const };
  let next: () => Promise<{ vehicles: typeof scooter[]; observedAt: number; stale: boolean; kinds?: ('scooter' | 'bike')[] }>;
  const definition = { id: 'germany:lime_de_app_berlin_001', provider: 'lime' as const, source: 'germany' as const,
    host: 'test', coverage: [bounds], collect: () => next() };
  let record: FeedSnapshot | undefined;
  const sweep = async (result: typeof next) => { next = result; await collectSnapshotFeed(definition, record, published => { record = published; }); };
  await sweep(async () => ({ vehicles: [scooter, bike], observedAt: now - 20 * 60_000, stale: false }));
  expect(record).not.toHaveProperty('kinds');
  expect(record).not.toHaveProperty('keptBikes');
  await sweep(async () => ({ vehicles: [scooter], observedAt: now - 10 * 60_000, stale: false, kinds: ['scooter'] }));
  expect(record).toMatchObject({ kinds: ['scooter'], keptBikes: { observedAt: now - 20 * 60_000, vehicles: [bike] } });
  await sweep(async () => ({ vehicles: [scooter], observedAt: now - 60_000, stale: false, kinds: ['scooter'] }));
  expect(record).toMatchObject({ kinds: ['scooter'], keptBikes: { observedAt: now - 20 * 60_000, vehicles: [bike] } });
  // A failure keeps them, and what its scooters were swept for.
  await sweep(async () => { throw new Error('Lime map HTTP 429'); });
  expect(record).toMatchObject({ failed: true, kinds: ['scooter'], keptBikes: { vehicles: [bike] } });
  const swept = { ...record!, failed: false, collectionMs: 60_000 };
  const snapshot = (feeds: FeedSnapshot[]) => ({ version: 1 as const, updatedAt: now, feeds, overview: buildCityOverview(feeds, now) });
  // A view of scooters is as before.
  const scooters = querySnapshot(snapshot([swept]), { bounds, minBattery: 0 }, 16, now, { refreshing: new Set([swept.id]) });
  expect(scooters.vehicles.map(v => v.vehicle_id)).toEqual(['g:s1']);
  expect(scooters).not.toHaveProperty('lastSeen');
  expect(scooters.meta.refreshing).toBeUndefined();
  // A view of bikes: the bikes stand faded, said updating, and the answer asks again while the sweep for them is on its way.
  const bikes = { bounds, minBattery: 0, vehicleKinds: new Set(['bike'] as const) };
  const asked = querySnapshot(snapshot([swept]), bikes, 16, now, { refreshing: new Set([swept.id]) });
  expect(asked.vehicles).toEqual([]);
  expect(asked.lastSeen?.vehicles.map(v => v.vehicle_id)).toEqual(['g:e1']);
  expect(asked.lastSeen?.providers).toEqual({ lime: { seenAt: new Date(now - 20 * 60_000).toISOString(), updating: true } });
  expect(asked.meta.refreshing).toBe(true);
  // The bikes its sweep under way has found show beside them, and the bike it found again only once.
  const moved = { ...bike, lat: 52.52 }, found = { ...bike, vehicle_id: 'g:e2', lng: 13.41 };
  const filling = querySnapshot(snapshot([{ ...swept, sweep: { startedAt: now - 5_000, vehicles: [scooter, moved, found], swept: [bounds] } }]),
    bikes, 16, now, { refreshing: new Set([swept.id]) });
  expect(filling.vehicles.map(v => [v.vehicle_id, v.lat])).toEqual([['g:e1', 52.52], ['g:e2', 52.51]]);
  expect(filling).not.toHaveProperty('lastSeen');
  // Its sweep for them done, the group lists them as any other.
  await sweep(async () => ({ vehicles: [scooter, moved], observedAt: now, stale: false }));
  expect(record).not.toHaveProperty('kinds');
  expect(record).not.toHaveProperty('keptBikes');
  expect(querySnapshot(snapshot([record!]), bikes, 16, now).vehicles.map(v => v.vehicle_id)).toEqual(['g:e1']);
});
