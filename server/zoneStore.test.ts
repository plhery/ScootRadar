import { describe, expect, it, vi } from 'vitest';
import { answerZones, createZoneStore, zonesLeft, zonesPaused } from './zoneStore';
import { REGIONAL_BIKE_SYSTEMS, regionalSource } from '../src/lib/regionalScooterSystems';
import type { CollectableScooterFeed } from '../src/lib/scooterFeeds';
import type { FeedSnapshot } from '../src/lib/scooterSnapshots';
import type { StoredZone } from '../src/lib/zones';

const zone = (id: string, provider = 'dott'): StoredZone => ({ id, provider, kind: 'noRide',
  polygons: [[[[47.37, 8.54], [47.37, 8.5415], [47.371, 8.5415], [47.37, 8.54]]]],
  bounds: { south: 47.37, west: 8.54, north: 47.371, east: 8.5415 }, points: 4 });
const later = <T,>() => {
  let resolve!: (value: T) => void, reject!: (error: unknown) => void;
  const promise = new Promise<T>((done, fail) => { resolve = done; reject = fail; });
  return { promise, resolve, reject };
};

describe('zone store', () => {
  it('reads a feed\'s zones once while asked for, and again after an hour', async () => {
    let clock = 0;
    const load = vi.fn(async () => [zone('a:0')]);
    const store = createZoneStore({ now: () => clock });
    store.demand([{ id: 'a', load }]);
    store.demand([{ id: 'a', load }]);
    expect(store.pending(['a'])).toBe(true);
    await store.wait(['a'], 1000);
    expect(store.pending(['a'])).toBe(false);
    expect(store.zones(['a', 'b']).map(item => item.id)).toEqual(['a:0']);
    clock = 3599_000;
    store.demand([{ id: 'a', load }]);
    expect(load).toHaveBeenCalledOnce();
    clock = 3600_000;
    store.demand([{ id: 'a', load }]);
    // The zones read before are drawn while the new ones come.
    expect(store.pending(['a'])).toBe(false);
    await store.wait(['a'], 1000);
    expect(load).toHaveBeenCalledTimes(2);
  });

  it('keeps the zones read before when a read fails, and tries again a minute later', async () => {
    let clock = 0;
    const onError = vi.fn();
    const load = vi.fn<() => Promise<StoredZone[]>>().mockResolvedValueOnce([zone('a:0')]).mockRejectedValue(new Error('HTTP 502'));
    const store = createZoneStore({ now: () => clock, onError });
    store.demand([{ id: 'a', load }]);
    await store.wait(['a'], 1000);
    clock = 3600_000;
    store.demand([{ id: 'a', load }]);
    await store.wait(['a'], 1000);
    expect(onError).toHaveBeenCalledWith('a', expect.any(Error));
    expect(store.zones(['a']).map(item => item.id)).toEqual(['a:0']);
    // They were read once: they stand for the feed's rules meanwhile.
    expect(store.unavailable(['a'])).toBe(false);
    clock += 59_000;
    store.demand([{ id: 'a', load }]);
    expect(load).toHaveBeenCalledTimes(2);
    clock += 1000;
    store.demand([{ id: 'a', load }]);
    expect(load).toHaveBeenCalledTimes(3);
  });

  it('says a feed whose first read failed is unavailable, not without zones, until a read succeeds', async () => {
    let clock = 0;
    const load = vi.fn<() => Promise<StoredZone[]>>().mockRejectedValueOnce(new Error('HTTP 502'))
      .mockRejectedValueOnce(new Error('HTTP 502')).mockResolvedValue([zone('a:0')]);
    const store = createZoneStore({ now: () => clock, onError: () => {} });
    store.demand([{ id: 'a', load }]);
    expect(store.unavailable(['a'])).toBe(false);
    await store.wait(['a'], 1000);
    expect(store.pending(['a'])).toBe(false);
    expect(store.unavailable(['a', 'b'])).toBe(true);
    expect(store.unavailable(['b'])).toBe(false);
    // Tried again a minute later, it is still unknown while that read is on its way, and after it fails too.
    clock = 60_000;
    store.demand([{ id: 'a', load }]);
    expect(store.unavailable(['a'])).toBe(true);
    await store.wait(['a'], 1000);
    expect(store.unavailable(['a'])).toBe(true);
    clock = 120_000;
    store.demand([{ id: 'a', load }]);
    await store.wait(['a'], 1000);
    expect(store.unavailable(['a'])).toBe(false);
    expect(store.zones(['a']).map(item => item.id)).toEqual(['a:0']);
  });

  it('stops waiting for a slow feed, and lets go of zones nobody asks for', async () => {
    let clock = 0;
    const slow = later<StoredZone[]>();
    const store = createZoneStore({ now: () => clock });
    store.demand([{ id: 'slow', load: () => slow.promise }, { id: 'quick', load: async () => [zone('quick:0')] }]);
    await store.wait(['slow', 'quick'], 10);
    expect(store.pending(['slow', 'quick'])).toBe(true);
    expect(store.zones(['quick'])).toHaveLength(1);
    slow.resolve([]);
    await store.wait(['slow'], 1000);
    clock = 6 * 3600_000 + 1;
    store.demand([]);
    expect(store.zones(['slow', 'quick'])).toEqual([]);
  });
});

describe('zones answer', () => {
  const source = { discoveryUrl: 'https://feeds.example/gbfs.json', baseUrl: 'https://feeds.example/' };
  const feed = (id: string, provider: string, zoneSource: typeof source | null = source) => ({
    id, provider, source: 'regional', host: 'feeds.example', collect: async () => ({ vehicles: [] }),
    coverage: [{ south: 47.3, west: 8.4, north: 47.45, east: 8.65 }], zoneSource: zoneSource ?? undefined,
  }) as unknown as CollectableScooterFeed;
  const query = { bounds: { south: 47.36, west: 8.53, north: 47.38, east: 8.55 }, minBattery: 0 };

  it('reads the zones of the feeds the view reaches, for the operators shown', async () => {
    const load = vi.fn(async (id: string, provider: string) => [zone(`${id}:0`, provider)]);
    const feeds = [feed('dott', 'dott'), feed('lime', 'lime'), feed('tier', 'tier', null),
      { ...feed('far', 'dott'), coverage: [{ south: 46, west: 7, north: 46.1, east: 7.1 }] }];
    const answer = await answerZones(createZoneStore(), feeds, { ...query, providers: new Set(['dott', 'tier']) }, 1000, load);
    expect(load.mock.calls.map(([id]) => id)).toEqual(['dott']);
    expect(answer).toMatchObject({ zones: [{ id: 'dott:0' }], meta: { pending: false, unavailable: false, truncated: false } });
  });

  it('names the operators with zones in the area or a few kilometres off it, of those shown', async () => {
    const at = (id: string, provider: string, lat: number) => ({ ...zone(id, provider), bounds: { south: lat, west: 8.54, north: lat + 0.001, east: 8.541 } });
    // In the area, 2 km north of it, 2 km south of it and 5 km north of it.
    const zones: Record<string, StoredZone[]> = { dott: [at('in', 'dott', 47.37)], voi: [at('north', 'voi', 47.398)],
      lime: [at('south', 'lime', 47.342), at('south2', 'lime', 47.341)], bird: [at('far', 'bird', 47.425)] };
    const load = async (id: string) => zones[id];
    const feeds = Object.keys(zones).map(id => feed(id, id));
    const answer = await answerZones(createZoneStore(), feeds, query, 1000, load);
    expect(answer.zones.map(item => item.id)).toEqual(['in']);
    expect(answer.meta.near).toEqual(['dott', 'lime', 'voi']);
    expect((await answerZones(createZoneStore(), feeds, { ...query, providers: new Set(['bird', 'voi']) }, 1000, load)).meta.near).toEqual(['voi']);
  });

  it('says the zones of a feed whose first read failed are unavailable, beside those of the others', async () => {
    const load = vi.fn(async (id: string, provider: string) => {
      if (id === 'lime') throw new Error('HTTP 502');
      return [zone(`${id}:0`, provider)];
    });
    const answer = await answerZones(createZoneStore({ onError: () => {} }), [feed('dott', 'dott'), feed('lime', 'lime')],
      query, 1000, load);
    // Dott's are drawn; Lime's rules are unknown, which is not the same as none.
    expect(answer).toMatchObject({ zones: [{ id: 'dott:0' }], meta: { pending: false, unavailable: true } });
  });

  it('says nothing of the zones of a feed its operator takes down for its seasonal pause', async () => {
    const load = vi.fn(async (id: string, provider: string) => {
      if (id === 'norway:dott_no_trondheim') throw new Error('HTTP 404');
      return [zone(`${id}:0`, provider)];
    });
    const answer = (day: string) => {
      vi.setSystemTime(new Date(`${day}T12:00:00Z`));
      return answerZones(createZoneStore({ onError: () => {} }), [feed('norway:dott_no_trondheim', 'dott'), feed('ryde', 'ryde')], query, 1000, load);
    };
    vi.useFakeTimers({ toFake: ['Date'] });
    try {
      expect(await answer('2026-12-21')).toMatchObject({ zones: [{ id: 'ryde:0' }], meta: { pending: false, unavailable: false } });
      // Not read out of its pause either, its rules are unknown.
      expect((await answer('2026-10-21')).meta.unavailable).toBe(true);
    } finally {
      vi.useRealTimers();
    }
  });

  it('leaves out what lies beyond an operator\'s service area where other scooters are, and keeps it where none are', async () => {
    const load = vi.fn(async (id: string, provider: string) => [{ ...zone(`${id}:0`, provider), within: null }, zone(`${id}:1`, provider)]);
    const drawn = async (feeds: CollectableScooterFeed[], providers?: Set<string>, paused: (id: string) => boolean = () => false) =>
      (await answerZones(createZoneStore(), feeds, { ...query, providers }, 1000, load, paused)).zones.map(item => item.id);
    const [voi, lime, [bikes]] = [feed('voi', 'voi'), feed('lime', 'lime', null), REGIONAL_BIKE_SYSTEMS];
    expect(await drawn([voi, lime])).toEqual(['voi:1']);
    expect(await drawn([voi])).toEqual(['voi:0', 'voi:1']);
    // Nobody rides the other's: not shown, in its winter break, somewhere else, or with bikes alone.
    expect(await drawn([voi, lime], new Set(['voi']))).toEqual(['voi:0', 'voi:1']);
    expect(await drawn([voi, lime], undefined, id => id === 'lime')).toEqual(['voi:0', 'voi:1']);
    expect(await drawn([voi, { ...lime, coverage: [{ south: 46, west: 7, north: 46.1, east: 7.1 }] }])).toEqual(['voi:0', 'voi:1']);
    expect(await drawn([voi, feed(`${regionalSource(bikes)}:${bikes.id}`, bikes.provider, null)])).toEqual(['voi:0', 'voi:1']);
  });

  it('reads no zones of a feed that lists nothing, or in its winter break', async () => {
    const load = vi.fn(async (id: string, provider: string) => [zone(`${id}:0`, provider)]);
    const answer = await answerZones(createZoneStore(), [feed('national:bird-biel', 'bird'), feed('voi', 'voi')], query, 1000, load,
      id => id === 'national:bird-biel');
    expect(load.mock.calls.map(([id]) => id)).toEqual(['voi']);
    expect(answer).toMatchObject({ zones: [{ id: 'voi:0' }], meta: { pending: false, unavailable: false } });
  });

  it('tells a feed\'s edge at each read of its zones', async () => {
    const edges = vi.fn((_id: string, zones: StoredZone[]) => zones.map(item => ({ ...item, within: null })));
    const load = async (id: string, provider: string) => [zone(`${id}:0`, provider)];
    const [voi, lime] = [feed('voi', 'voi'), feed('lime', 'lime', null)];
    const store = createZoneStore({ edges });
    expect((await answerZones(store, [voi, lime], query, 1000, load)).zones).toEqual([]);
    expect((await answerZones(store, [voi, lime], { ...query, providers: new Set(['voi']) }, 1000, load)).zones).toMatchObject([{ id: 'voi:0' }]);
    expect(edges.mock.calls.map(([id]) => id)).toEqual(['voi']);
  });

  it('reads no zones of an operator that has left the town', async () => {
    const load = vi.fn(async (id: string, provider: string) => [zone(`${id}:0`, provider)]);
    const answer = await answerZones(createZoneStore(), [feed('us:spin_us_san_francisco', 'spin'), feed('us:lime_us_san_francisco', 'lime')],
      query, 1000, load, undefined, id => id === 'us:spin_us_san_francisco');
    expect(load.mock.calls.map(([id]) => id)).toEqual(['us:lime_us_san_francisco']);
    expect(answer).toMatchObject({ zones: [{ id: 'us:lime_us_san_francisco:0' }], meta: { pending: false, unavailable: false } });
  });

  it('says it is pending while a feed it waited for is still being read', async () => {
    const slow = later<StoredZone[]>();
    const store = createZoneStore();
    const answer = await answerZones(store, [feed('dott', 'dott')], query, 5, () => slow.promise);
    expect(answer).toMatchObject({ zones: [], meta: { pending: true } });
    slow.resolve([zone('dott:0')]);
    expect(await answerZones(store, [feed('dott', 'dott')], query, 5, () => slow.promise))
      .toMatchObject({ zones: [{ id: 'dott:0' }], meta: { pending: false } });
  });
});

describe('the feeds whose zones bind nobody', () => {
  const DAY_MS = 86_400_000;
  const record = (id: string, scooters: number, readAt: number, more: Partial<FeedSnapshot> = {}) => ({ id, source: id.split(':')[0], provider: 'voi',
    coverage: [], observedAt: readAt, attemptedAt: readAt, collectedAt: readAt, failed: false, stale: false, skipped: false,
    vehicles: Array.from({ length: scooters }, (_, i) => ({ provider: 'voi', vehicle_id: String(i), lat: 59.4, lng: 10.7, battery: 80, range_m: null,
      distance_m: null, deep_link: null })), ...more }) as FeedSnapshot;

  it('are those in their winter break, but not one whose operator is back before it ends', () => {
    // Voi put 405 scooters back in Kristiansand from 21 December 2026; its Moss feed's pause runs from the 17th.
    const [moss, later] = ['norway:voi_no_moss', Date.UTC(2026, 11, 21, 23)];
    const paused = (feed: FeedSnapshot | { id: string }) => zonesPaused(feed, later);
    expect(paused(record(moss, 1, later - 60_000))).toBe(false);
    // Listing none, last read before the pause, failing since, not read at all, or said by its operator to be over.
    expect(paused(record(moss, 0, later - 60_000))).toBe(true);
    expect(paused(record(moss, 1, later - 6 * DAY_MS))).toBe(true);
    expect(paused(record(moss, 1, later - 60_000, { failed: true }))).toBe(true);
    expect(paused({ id: moss })).toBe(true);
    expect(paused(record(moss, 1, later - 60_000, { seasonOver: true }))).toBe(true);
    // One that lists nothing in the town, whatever the day; one out of any pause.
    expect(paused(record('national:bird-biel', 0, later, { skipped: true }))).toBe(true);
    expect(paused(record('switzerland:voi-zurich', 1, later))).toBe(false);
  });

  it('are those whose operator has left the town, once it lists no more than the few it left behind', () => {
    const [tampa, evening] = ['us:spin_us_tampa', Date.UTC(2027, 0, 1, 0, 30)];
    // Half past seven on New Year's Eve in Tampa, its scooters on the map.
    expect(zonesLeft(tampa, record(tampa, 471, evening), evening)).toBe(false);
    expect(zonesLeft(tampa, record(tampa, 38, evening), evening)).toBe(true);
    expect(zonesLeft(tampa, undefined, evening)).toBe(true);
    // Its feed taken down that evening: its last scooters stay on the map for three hours, and in the record until it goes.
    const down = record(tampa, 471, evening, { failed: true, stale: true });
    expect(zonesLeft(tampa, down, evening + 2 * 3_600_000)).toBe(false);
    expect(zonesLeft(tampa, down, evening + 4 * 3_600_000)).toBe(true);
    // The day before, whatever it lists; and a town it stays in.
    expect(zonesLeft(tampa, record(tampa, 0, evening - 3_600_000), evening - 3_600_000)).toBe(false);
    expect(zonesLeft('us:spin_us_orlando', record('us:spin_us_orlando', 0, evening), evening)).toBe(false);
  });
});
