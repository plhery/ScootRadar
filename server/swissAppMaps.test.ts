import { afterEach, describe, expect, it, vi } from 'vitest';
import { VEHICLE_MAX_AGE_MS } from '../src/lib/dataFreshness';
import { StatusTimestampError } from '../src/lib/feedValidation';
import type { CollectableScooterFeed, SourceVehicles } from '../src/lib/scooterFeeds';
import type { FeedSnapshot } from '../src/lib/scooterSnapshots';
import type { Vehicle } from '../src/lib/types';
import { reportError } from './errorReporting';
import { LIME_STANDBY_INTERVAL_MS } from './limeAreas';
import { collectFromAppMap, mergeAppMap, readsSwissAppMap, eligibleForView, standingDown, withLimeStandby, withSwissAppMaps,
  type SwissAppMapState } from './swissAppMaps';

vi.mock('./errorReporting', () => ({ reportError: vi.fn() }));
afterEach(() => { vi.mocked(reportError).mockClear(); vi.restoreAllMocks(); });

const chf = (minute: number) => ({ currency: 'CHF', unlock_fee_minor_units: 100, minute_fee_minor_units: minute });
// About 1.1 m of latitude per 0.00001°.
const scooter = (id: string, lat: number, lng: number, extra: Partial<Vehicle> = {}): Vehicle =>
  ({ provider: 'bolt', vehicle_id: `bolt_zurich:${id}`, lat, lng, battery: null, range_m: null, deep_link: null, distance_m: null, ...extra });
const official = (id: string, lat: number, lng: number, minute = 42) => scooter(id, lat, lng, { battery: 50, range_m: 20_000,
  deep_link: `https://bolt.eu/${id}`, rental_uris: { android: `https://bolt.eu/${id}`, ios: `https://bolt.eu/${id}`, web: null }, pricing: chf(minute) });

describe('mergeAppMap', () => {
  it('gives each rider-map scooter the price, range and links of the national one standing on it, keeping its own battery and id', () => {
    const app = [scooter('a', 47.37, 8.54, { battery: 81 }), scooter('b', 47.38, 8.55)];
    expect(mergeAppMap(app, [official('n1', 47.37003, 8.54), official('n2', 47.38, 8.55002, 48)])).toEqual([
      { ...official('n1', 47.37, 8.54), vehicle_id: 'bolt_zurich:a', battery: 81 },
      { ...official('n2', 47.38, 8.55, 48), vehicle_id: 'bolt_zurich:b' },
    ]);
  });

  it('pairs the nearest first, so scooters parked together keep their own', () => {
    const app = [scooter('a', 47.37, 8.54), scooter('b', 47.37005, 8.54)];
    const merged = mergeAppMap(app, [official('n2', 47.37005, 8.54), official('n1', 47.37, 8.54)]);
    expect(merged.map(vehicle => vehicle.deep_link)).toEqual(['https://bolt.eu/n1', 'https://bolt.eu/n2']);
  });

  it('leaves a scooter that has moved without range or links, priced as the nearest scooter that has not', () => {
    const app = [scooter('a', 47.37, 8.54), scooter('b', 47.49, 8.7), scooter('moved', 47.3712, 8.54), scooter('far', 47.5, 8.7)];
    const merged = mergeAppMap(app, [official('n1', 47.37, 8.54), official('n2', 47.49, 8.7, 48), official('gone', 47.3, 8.5)]);
    // 130 m from where "a" stands, and 1.1 km from "b".
    expect(merged[2]).toEqual(scooter('moved', 47.3712, 8.54, { pricing: chf(42) }));
    expect(merged[3]).toEqual(scooter('far', 47.5, 8.7, { pricing: chf(48) }));
  });

  it('gives a bike only a national bike\'s attributes of its own type, never a scooter\'s price, range or battery', () => {
    const bike = (id: string, lat: number, lng: number, extra: Partial<Vehicle> = {}) => scooter(id, lat, lng, { vehicle_type: 'ebike', ...extra });
    const nationalBike = { ...official('nb', 47.40001, 8.6, 30), vehicle_type: 'ebike' };
    const app = [scooter('a', 47.37, 8.54), bike('standing-on-a-scooter', 47.37001, 8.54), bike('on-its-own', 47.40, 8.6),
      bike('moved', 47.41, 8.6), bike('pedal', 47.40002, 8.6, { vehicle_type: 'bike' })];
    const merged = mergeAppMap(app, [official('n1', 47.37, 8.54), nationalBike]);
    expect(merged[0]).toEqual({ ...official('n1', 47.37, 8.54), vehicle_id: 'bolt_zurich:a' });
    // Within a metre of a national scooter, and none of its attributes: priced as the nearest bike, 3 km away.
    expect(merged[1]).toEqual({ ...app[1], pricing: chf(30) });
    expect(merged[2]).toEqual({ ...nationalBike, vehicle_id: 'bolt_zurich:on-its-own', lat: 47.40, lng: 8.6 });
    // Priced as the nearest bike that stands still, not the scooter.
    expect(merged[3]).toEqual(bike('moved', 47.41, 8.6, { pricing: chf(30) }));
    // A pedal bike takes nothing of an e-bike's.
    expect(merged[4]).toEqual(app[4]);
    // Scooters alone, beside a national feed that lists bikes, merge as before.
    expect(mergeAppMap([scooter('a', 47.37, 8.54), scooter('b', 47.40001, 8.6)], [official('n1', 47.37, 8.54), nationalBike]))
      .toEqual([{ ...official('n1', 47.37, 8.54), vehicle_id: 'bolt_zurich:a' }, scooter('b', 47.40001, 8.6, { pricing: chf(42) })]);
  });

  it('keeps the rider map\'s scooters as they are without a national feed', () => {
    const app = [scooter('a', 47.37, 8.54, { battery: 12 })];
    expect(mergeAppMap(app, [])).toEqual(app);
  });
});

describe('collectFromAppMap', () => {
  const fresh = (): SwissAppMapState => ({ national: new Map(), failingSince: new Map(), nationalFailingSince: new Map() });
  const national = (vehicles: Vehicle[], observedAt = 1_000): SourceVehicles => ({ observedAt, stale: false, vehicles });
  const app = (vehicles: Vehicle[], observedAt = 9_000): SourceVehicles => ({ observedAt, stale: false, vehicles });

  it('serves the rider map\'s scooters at the time it saw them', async () => {
    const result = await collectFromAppMap('national:bolt_zurich', async () => national([official('n1', 47.37, 8.54)]),
      async () => app([scooter('a', 47.37, 8.54, { battery: 70 })]), { current: fresh() });
    expect(result).toEqual({ observedAt: 9_000, stale: false, vehicles: [{ ...official('n1', 47.37, 8.54), vehicle_id: 'bolt_zurich:a', battery: 70 }] });
  });

  it('serves the national feed while the rider map fails, and tells Sentry once it has failed ten minutes', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const current = fresh();
    let now = 0;
    const failing = async () => { throw new Error('Bolt map HTTP 503'); };
    const nationalResult = national([official('n1', 47.37, 8.54)]);
    await expect(collectFromAppMap('national:bolt_zurich', async () => nationalResult, failing, { current, now: () => now }))
      .resolves.toEqual(nationalResult);
    now = 10 * 60_000 - 1;
    await collectFromAppMap('national:bolt_zurich', async () => nationalResult, failing, { current, now: () => now });
    expect(reportError).not.toHaveBeenCalled();
    now = 10 * 60_000;
    await collectFromAppMap('national:bolt_zurich', async () => nationalResult, failing, { current, now: () => now });
    expect(reportError).toHaveBeenCalledWith('swiss-app-map:national:bolt_zurich', expect.any(Error));
    await expect(collectFromAppMap('national:bolt_zurich', async () => { throw new Error('sharedmobility.ch HTTP 502'); }, failing,
      { current, now: () => now })).rejects.toThrow('Bolt map HTTP 503');
    // The rider map back, its failures start again from nothing.
    await collectFromAppMap('national:bolt_zurich', async () => nationalResult, async () => app([]), { current, now: () => now });
    expect(current.failingSince.size).toBe(0);
  });

  it('gives the rider map\'s scooters the attributes the national feed gave last while it fails or is late', async () => {
    const current = fresh();
    const rider = async () => app([scooter('a', 47.37, 8.54)]);
    await collectFromAppMap('national:bolt_zurich', async () => national([official('n1', 47.37, 8.54)]), rider, { current });
    const failed = await collectFromAppMap('national:bolt_zurich', async () => { throw new Error('HTTP 502'); }, rider, { current });
    expect(failed.vehicles[0].deep_link).toBe('https://bolt.eu/n1');
    const late = await collectFromAppMap('national:bolt_zurich', () => new Promise<SourceVehicles>(() => undefined), rider,
      { current, graceMs: 10 });
    expect(late.vehicles[0].deep_link).toBe('https://bolt.eu/n1');
  });

  it('gives the scooters their listed price while the national feed has not answered since the cache started, and its own once it has', async () => {
    const current = fresh();
    const now = () => Date.parse('2026-12-22T12:00:00Z');
    const rider = async () => app([scooter('a', 47.37, 8.54), scooter('bike', 47.38, 8.54, { vehicle_type: 'ebike' })]);
    const prices = async (feed: () => Promise<SourceVehicles>) =>
      (await collectFromAppMap('national:bolt_zurich', feed, rider, { current, now })).vehicles.map(vehicle => vehicle.pricing);
    const listed = { ...chf(42), minute_fee_from: true, listed_on: '2026-12-22' };
    // A bike never gets the scooters'.
    expect(await prices(async () => { throw new Error('HTTP 502'); })).toEqual([listed, undefined]);
    expect(await prices(async () => national([]))).toEqual([listed, undefined]);
    expect(await prices(async () => national([official('n1', 47.37, 8.54, 48)]))).toEqual([chf(48), undefined]);
    expect(await prices(async () => { throw new Error('HTTP 502'); })).toEqual([chf(48), undefined]);
  });

  it('says once in the log that the national feed fails, stands still or lists nothing, and once that it is back', async () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const lines = () => [warn, log].flatMap(spy => spy.mock.calls.splice(0).map(([line]) => JSON.parse(line as string)));
    const current = fresh();
    let now = 0;
    const read = (feed: () => Promise<SourceVehicles>) =>
      collectFromAppMap('national:voiscooters.com', feed, async () => app([scooter('a', 47.37, 8.54)]), { current, now: () => now });
    const answer = async () => national([official('n1', 47.37, 8.54)]);
    await read(answer);
    expect(lines()).toEqual([]);
    await read(async () => { throw new StatusTimestampError(1_200); });
    expect(lines()).toEqual([{ event: 'swiss_national_feed_failed', feed: 'national:voiscooters.com',
      error: 'Status timestamp is missing or out of date', statusAgeSeconds: 1_200 }]);
    now = 90_000;
    await read(async () => { throw new Error('HTTP 502'); });
    expect(lines()).toEqual([]);
    await read(answer);
    expect(lines()).toEqual([{ event: 'swiss_national_feed_back', feed: 'national:voiscooters.com', failedSeconds: 90 }]);
    await read(async () => national([]));
    expect(lines()).toEqual([{ event: 'swiss_national_feed_failed', feed: 'national:voiscooters.com', error: 'No vehicles listed' }]);
  });
});

describe('a national feed that stands still for hours', () => {
  const fresh = (): SwissAppMapState => ({ national: new Map(), failingSince: new Map(), nationalFailingSince: new Map() });
  const dott = (id: string, lat: number, lng: number, extra: Partial<Vehicle> = {}) =>
    scooter(id, lat, lng, { provider: 'dott', vehicle_id: `dott_st-gallen:${id}`, ...extra });
  const listed = (id: string, lat: number, lng: number) => ({ ...official(id, lat, lng, 39), provider: 'dott' as const, battery: 95 });
  const late = async () => { throw new Error('Status timestamp is missing or out of date'); };
  const map = (vehicles: Vehicle[]) => async (): Promise<SourceVehicles> => ({ observedAt: 9_000, stale: false, vehicles });
  const ID = 'national:dott_st-gallen';

  it('keeps the battery and the link of a scooter that has not moved, and gives them to no other that parks there', async () => {
    const current = fresh();
    await collectFromAppMap(ID, async () => ({ observedAt: 1_000, stale: false, vehicles: [listed('A', 47.42, 9.37), listed('C', 47.43, 9.38)] }),
      map([dott('A', 47.42, 9.37), dott('C', 47.43, 9.38)]), { current });
    // A has left, B stands 8 m from where it was, C has not moved, and D is new in town.
    const { vehicles } = await collectFromAppMap(ID, late,
      map([dott('B', 47.42007, 9.37), dott('C', 47.43, 9.38), dott('D', 47.44, 9.38)]), { current });
    expect(vehicles[0]).toEqual(dott('B', 47.42007, 9.37, { pricing: chf(39) }));
    expect(vehicles[1]).toMatchObject({ battery: 95, deep_link: 'https://bolt.eu/C', pricing: chf(39) });
    expect(vehicles[2]).toEqual(dott('D', 47.44, 9.38, { pricing: chf(39) }));
    // Every scooter of the list gone, the price still is the town's.
    const later = await collectFromAppMap(ID, late, map([dott('E', 47.42, 9.37)]), { current });
    expect(later.vehicles).toEqual([dott('E', 47.42, 9.37, { pricing: chf(39) })]);
  });

  it('gives each town its own price, also where none of its scooters stands where it stood', async () => {
    const current = fresh();
    const VOI = 'national:voiscooters.com';
    // Winterthur's and Frauenfeld's, whose prices are made up.
    const winterthur = listed('W', 47.50, 8.73), frauenfeld = { ...listed('F', 47.555, 8.90), pricing: chf(35) };
    await collectFromAppMap(VOI, async () => ({ observedAt: 1_000, stale: false, vehicles: [winterthur, frauenfeld] }),
      map([dott('W', 47.50, 8.73), dott('F', 47.555, 8.90)]), { current });
    const { vehicles } = await collectFromAppMap(VOI, late, map([dott('W', 47.50, 8.73), dott('G', 47.56, 8.91)]), { current });
    expect(vehicles.map(vehicle => vehicle.pricing)).toEqual([chf(39), chf(35)]);
  });

  it('takes no listed price from the record, whose list may have changed since', async () => {
    const record = { id: 'national:bolt_zurich', source: 'national', provider: 'bolt', coverage: [], observedAt: 1, attemptedAt: 1, stale: false,
      failed: false, skipped: false, vehicles: [scooter('a', 47.37, 8.54, { pricing: { ...chf(99), listed_on: '2026-10-01' } })] } as FeedSnapshot;
    const { vehicles } = await collectFromAppMap('national:bolt_zurich', late, map([scooter('a', 47.37, 8.54), scooter('b', 47.38, 8.54)]),
      { current: fresh(), recordOf: () => record, now: () => Date.parse('2026-12-23T12:00:00Z') });
    const today = { ...chf(42), minute_fee_from: true, listed_on: '2026-12-22' };
    expect(vehicles.map(vehicle => vehicle.pricing)).toEqual([today, today]);
  });

  it('goes by the record from before a restart until the feed has answered again', async () => {
    const before = { ...listed('A', 47.42, 9.37), vehicle_id: 'dott_st-gallen:A' };
    const record = { id: ID, source: 'national', provider: 'dott', coverage: [], vehicles: [before], observedAt: 1, attemptedAt: 1,
      stale: false, failed: false, skipped: false } as FeedSnapshot;
    const current = fresh();
    const recordOf = (id: string) => id === ID ? record : undefined;
    const rider = map([dott('A', 47.42, 9.37), dott('B', 47.42007, 9.37)]);
    const { vehicles } = await collectFromAppMap(ID, late, rider, { current, recordOf });
    expect(vehicles).toEqual([before, dott('B', 47.42007, 9.37, { pricing: chf(39) })]);
    // The feed back, its own list counts and not the record.
    const back = await collectFromAppMap(ID, async () => ({ observedAt: 1_000, stale: false, vehicles: [{ ...listed('N', 47.42, 9.37), pricing: chf(45) }] }),
      rider, { current, recordOf });
    expect(back.vehicles.map(vehicle => vehicle.pricing)).toEqual([chf(45), chf(45)]);
    // Without a record either, they have the price listed for the system.
    expect((await collectFromAppMap(ID, late, rider, { current: fresh(), now: () => Date.parse('2026-12-23T12:00:00Z') })).vehicles[0].pricing)
      .toEqual({ ...chf(45), unlock_fee_minor_units: 120, listed_on: '2026-12-23' });
  });
});

describe('withSwissAppMaps', () => {
  const feed = (id: string, provider: CollectableScooterFeed['provider'], source: CollectableScooterFeed['source'] = 'national') =>
    ({ id, provider, source, coverage: [], host: 'sharedmobility.ch', collect: async () => ({ stale: false, vehicles: [] }) }) as CollectableScooterFeed;

  it('reads Bolt\'s, Voi\'s and Dott\'s Swiss national feeds from their rider maps, and leaves the others', () => {
    const feeds = [feed('national:bolt_zurich', 'bolt'), feed('national:voiscooters.com', 'voi'), feed('national:dott_rorschach', 'dott'),
      feed('national:lime_zurich', 'lime'), feed('national:bolt_winterthur', 'bolt'), feed('germany:dott_zurich', 'dott', 'germany')];
    const wrapped = withSwissAppMaps(feeds);
    expect(wrapped.map(definition => definition.host)).toEqual(['user.live.boltsvc.net', 'api.voiapp.io', 'rider.api.ridedott.com',
      'sharedmobility.ch', 'sharedmobility.ch', 'sharedmobility.ch']);
    expect(wrapped.slice(3)).toEqual(feeds.slice(3));
    expect(feeds.map(readsSwissAppMap)).toEqual([true, true, true, false, false, false]);
  });
});

describe('withLimeStandby', () => {
  const now = 1_800_000_000_000;
  const seen = (id: string) => scooter(id, 47.37, 8.54, { provider: 'lime' });
  const record = (changes: Partial<FeedSnapshot>): FeedSnapshot => ({ id: 'national:lime_zurich', source: 'national', provider: 'lime',
    coverage: [], vehicles: [seen('n')], observedAt: now - 60_000, attemptedAt: now - 60_000, stale: false, failed: false, skipped: false, ...changes });
  const group = (id: string, collect = vi.fn(async (): Promise<SourceVehicles> => ({ vehicles: [seen('a')], stale: false }))) =>
    ({ id, source: 'switzerland', provider: 'lime', host: 'web-production.lime.bike', idleIntervalMs: 259_200_000, collect } as unknown as CollectableScooterFeed);
  const standing = (national: FeedSnapshot | undefined, id = 'switzerland:lime_ch_app_zurich_004') => {
    const feed = group(id);
    return { read: feed.collect, feed: withLimeStandby([feed], wanted => wanted === 'national:lime_zurich' ? national : undefined, () => now)[0] };
  };

  it('asks Lime for nothing while the national feed serves', async () => {
    const { feed, read } = standing(record({}));
    await expect(feed.collect()).resolves.toEqual({ vehicles: [], stale: false, skipped: true });
    expect(read).not.toHaveBeenCalled();
  });

  it.each<[string, FeedSnapshot | undefined]>([
    ['has been dropped from the registry', undefined],
    ['is failing with positions past the age limit', record({ failed: true, observedAt: now - VEHICLE_MAX_AGE_MS - 1 })],
    ['answers with the same old positions', record({ observedAt: now - VEHICLE_MAX_AGE_MS - 1 })],
    ['lists no scooter', record({ vehicles: [] })],
    ['is skipped', record({ skipped: true })],
  ])('reads the rider map when the national feed %s', async (_, national) => {
    const { feed, read } = standing(national);
    await expect(feed.collect()).resolves.toEqual({ vehicles: [seen('a')], stale: false });
    expect(read).toHaveBeenCalledOnce();
  });

  it('keeps reading the national feed for a moment of failure, within the age limit', async () => {
    const { feed, read } = standing(record({ failed: true, observedAt: now - VEHICLE_MAX_AGE_MS }));
    await expect(feed.collect()).resolves.toMatchObject({ skipped: true });
    expect(read).not.toHaveBeenCalled();
  });

  it('looks again as the national positions pass the age limit, and at its own turn once they have', () => {
    expect(standing(record({ observedAt: now - 60_000 })).feed.dueBy?.(now)).toBe(now - 60_000 + VEHICLE_MAX_AGE_MS + 1_000);
    expect(standing(record({ observedAt: now - VEHICLE_MAX_AGE_MS - 1 })).feed.dueBy?.(now)).toBeUndefined();
    expect(standing(undefined).feed.dueBy?.(now)).toBeUndefined();
    expect(standing(record({ vehicles: [] })).feed.dueBy?.(now)).toBeUndefined();
  });

  it('reads the market every hour rather than every three days, and leaves other Lime markets alone', () => {
    expect(standing(undefined).feed.idleIntervalMs).toBe(LIME_STANDBY_INTERVAL_MS);
    const kloten = group('switzerland:lime_ch_app_kloten_000');
    expect(withLimeStandby([kloten], () => undefined)[0]).toBe(kloten);
  });

  it('waits for its account\'s hour to read the rider map, and for nothing to skip it', () => {
    const view = { looked: false, shown: false }, startsAt = vi.fn(() => now + 60_000);
    const waiting = (national: FeedSnapshot | undefined) => withLimeStandby([{ ...group('switzerland:lime_ch_app_zurich_004'), startsAt }],
      () => national, () => now)[0].startsAt!(now, view);
    expect(waiting(undefined)).toBe(now + 60_000);
    expect(startsAt).toHaveBeenCalledWith(now, view);
    expect(waiting(record({}))).toBe(now);
  });

  describe('standingDown', () => {
    const groupRecord = (changes: Partial<FeedSnapshot> = {}) => record({ id: 'switzerland:lime_ch_app_zurich_004', source: 'switzerland' as FeedSnapshot['source'], ...changes });

    it('wakes a skipped group as soon as its national positions expire', () => {
      const skipped = groupRecord({ skipped: true });
      expect(eligibleForView(skipped, () => record({}), now)).toBe(false);
      expect(eligibleForView(skipped, () => record({}), now + VEHICLE_MAX_AGE_MS + 1)).toBe(true);
    });

    it('empties a standby group once its national feed serves, so nothing counts twice', () => {
      const sweep = { startedAt: now - 1_000, vehicles: [seen('a')], swept: [] };
      expect(standingDown(groupRecord({ sweep }), () => record({}), now)).toEqual({ ...groupRecord(), vehicles: [], sweep: undefined, skipped: true });
    });

    it('leaves it while the national feed serves nothing, and any other feed', () => {
      const up = groupRecord();
      expect(standingDown(up, () => record({ observedAt: now - VEHICLE_MAX_AGE_MS - 1 }), now)).toBe(up);
      expect(standingDown(up, () => undefined, now)).toBe(up);
      const kloten = groupRecord({ id: 'switzerland:lime_ch_app_kloten_000' });
      expect(standingDown(kloten, () => record({}), now)).toBe(kloten);
    });
  });
});
