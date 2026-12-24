import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { collectSnapshotFeed } from '../../server/collectFeed';
import { feedState, type FeedCadence } from '../../server/feedStateLog';
import { STANDS_STILL_MAX_AGE_MS, VEHICLE_MAX_AGE_MS } from './dataFreshness';
import { REGIONAL_BIKE_SYSTEMS, REGIONAL_SCOOTER_SYSTEMS } from './regionalScooterSystems';
import { bikeCollectableFeed, ScooterFeedsUnavailableError } from './scooterFeeds';
import { buildCityOverview, querySnapshot, type FeedSnapshot, type MobilitySnapshot } from './scooterSnapshots';
import { upstreamJsonCache } from './upstreamJsonCache';

const pickEBike = REGIONAL_BIKE_SYSTEMS.find(system => system.id === 'pick_e_bike_ch_basel')!;
const MINUTE = 60_000;
// The file of 08:27 UTC on 23 December 2026, which MobiData BW gave until 10:28.
const WRITTEN = Date.parse('2026-12-23T08:27:00Z');
const base = 'https://api.mobidata-bw.de/sharing/gbfs/v3/pickebike_basel/';
const bike = (id: string, lat: number, lon: number, type = '6') => ({ vehicle_id: `PEB:Vehicle:${id}`, lat, lon, is_reserved: false,
  is_disabled: false, vehicle_type_id: `PEB:VehicleType:${type}`, last_reported: '2026-12-23T08:26:48Z', current_range_meters: 42_400 });

describe('a feed whose file stands still for hours at a time (standsStill)', () => {
  let written = WRITTEN;
  const fetch = vi.fn(async (url: string | URL | Request) => {
    const name = String(url).slice(base.length);
    const data = name === 'gbfs' ? { feeds: ['vehicle_status', 'vehicle_types'].map(feed => ({ name: feed, url: base + feed })) }
      : name === 'vehicle_types' ? { vehicle_types: [
        { vehicle_type_id: 'PEB:VehicleType:6', form_factor: 'bicycle', propulsion_type: 'electric_assist', max_range_meters: 60_000 },
        { vehicle_type_id: 'PEB:VehicleType:5', form_factor: 'moped', propulsion_type: 'electric', max_range_meters: 60_000 }] }
        : { vehicles: [bike('2209', 47.5561, 7.58905), bike('1157', 47.5476, 7.5897), bike('3001', 47.55, 7.59, '5')] };
    return Response.json({ last_updated: new Date(written).toISOString(), ttl: 60, version: '3.0', data });
  });
  let record: FeedSnapshot | undefined;
  const collect = () => collectSnapshotFeed(bikeCollectableFeed(pickEBike), record, published => { record = published; });
  const snapshot = (feeds: FeedSnapshot[]): MobilitySnapshot => ({ version: 1, updatedAt: Date.now(), feeds, overview: buildCityOverview(feeds, Date.now()) });
  const basel = { bounds: { south: 47.54, west: 7.57, north: 47.57, east: 7.61 }, minBattery: 0, vehicleKinds: new Set(['bike' as const]) };
  // How old its last positions may be, as the cache takes it from the feed's definition (server/scooter-cache.ts).
  const lastSeenMaxAgeMs = () => bikeCollectableFeed(pickEBike).lastSeenMaxAgeMs;
  const answer = (options = {}, now = Date.now()) => querySnapshot(snapshot([record!]), basel, 16, now, { lastSeenMaxAgeMs, ...options });
  // Watched since an hour ago, as by a map left open on Basel.
  const watched: FeedCadence = { fastSince: (_id, now) => now - 60 * MINUTE, idleExpiryMs: 30 * MINUTE };

  beforeEach(() => {
    written = WRITTEN;
    record = undefined;
    upstreamJsonCache.clear();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(WRITTEN + 2 * MINUTE);
    vi.stubGlobal('fetch', fetch);
    vi.spyOn(console, 'warn').mockImplementation(() => {});
  });
  afterEach(() => { upstreamJsonCache.clear(); vi.useRealTimers(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

  it('shows its bikes live while its file moves', async () => {
    await collect();
    expect(answer().vehicles.map(vehicle => vehicle.vehicle_id)).toHaveLength(2);
    expect(answer().lastSeen).toBeUndefined();
    expect(feedState(record!, Date.now(), watched)).toBe('ok');
  });

  it('shows them faded with the time of its file once that is too old, and neither fails nor stops', async () => {
    await collect();
    for (const minutes of [16, 60, 122, 181, 360, 479]) {
      vi.setSystemTime(WRITTEN + minutes * MINUTE);
      await collect();
      expect(record).toMatchObject({ failed: false, observedAt: WRITTEN });
      const response = answer();
      expect(response.vehicles).toEqual([]);
      expect(response.lastSeen?.vehicles).toHaveLength(2);
      // Nothing is on its way, so the map asks again at its usual pace and says when they were seen.
      expect(response.lastSeen?.providers).toEqual({ pick_e_bike: { seenAt: new Date(WRITTEN).toISOString(), updating: false } });
      expect(response.meta).toMatchObject({ failedSources: [], partial: false, stale: false, refreshAfterSeconds: 60 });
      expect(response.meta.refreshing).toBeUndefined();
      expect(feedState(record!, Date.now(), watched)).toBe('ok');
    }
    // The file moves on: its bikes show live again.
    written = WRITTEN + 480 * MINUTE;
    vi.setSystemTime(written + 2 * MINUTE);
    await collect();
    expect(answer().vehicles).toHaveLength(2);
    expect(answer().lastSeen).toBeUndefined();
  });

  it('is read as of its own time by a cache that starts while it stands still', async () => {
    vi.setSystemTime(WRITTEN + 40 * MINUTE);
    await collect();
    expect(record).toMatchObject({ failed: false, observedAt: WRITTEN });
    expect(answer().lastSeen?.vehicles).toHaveLength(2);
  });

  it('keeps them faded while it is read again for the view, which says so', async () => {
    vi.setSystemTime(WRITTEN + 40 * MINUTE);
    await collect();
    const response = answer({ refreshing: new Set([record!.id]) });
    expect(response.lastSeen?.providers?.pick_e_bike.updating).toBe(true);
    expect(response.meta).toMatchObject({ refreshing: true, failedSources: [] });
  });

  it('counts them in no city total while it stands still, however lately the totals were built', async () => {
    await collect();
    // The cache counts a feed collected on time, whatever the age of its positions (countedAt in scooter-cache.ts).
    const built = buildCityOverview([record!], Date.now(), () => true);
    const totals = (now: number, overview = built) => querySnapshot({ ...snapshot([record!]), overview },
      { bounds: { south: 47, west: 7, north: 48, east: 8 }, minBattery: 0, vehicleKinds: new Set(['bike' as const]) }, 9, now);
    expect(totals(Date.now())).toMatchObject({ providers: { pick_e_bike: 2 }, meta: { totalVehicles: 2 } });
    vi.setSystemTime(WRITTEN + 6 * 60 * MINUTE);
    await collect();
    for (const overview of [{ ...built, generatedAt: Date.now() }, buildCityOverview([record!], Date.now(), () => true)]) {
      const response = totals(Date.now(), overview);
      expect([response.clusters, response.providers, response.meta.totalVehicles]).toEqual([[], {}, 0]);
      expect(response.meta).toMatchObject({ failedSources: [], partial: false });
    }
  });

  it('has failed, and its bikes leave the map, once its file is eight hours old', async () => {
    expect(STANDS_STILL_MAX_AGE_MS).toBe(8 * 60 * MINUTE);
    await collect();
    vi.setSystemTime(WRITTEN + STANDS_STILL_MAX_AGE_MS + MINUTE);
    await collect();
    expect(record).toMatchObject({ failed: true, observedAt: WRITTEN });
    const response = answer();
    expect([response.vehicles, response.lastSeen]).toEqual([[], undefined]);
    expect(response.meta.failedSources).toEqual([record!.id]);
    expect(feedState(record!, Date.now(), watched)).toBe('expired');
  });

  it('changes nothing for a feed not known to: it fails when its file is over 15 minutes old', async () => {
    const other = { ...pickEBike, standsStill: undefined };
    expect(bikeCollectableFeed(other).lastSeenMaxAgeMs).toBeUndefined();
    vi.setSystemTime(WRITTEN + VEHICLE_MAX_AGE_MS + MINUTE);
    await expect(bikeCollectableFeed(other).collect()).rejects.toThrow('Status timestamp is missing or out of date');
    const old: FeedSnapshot = { id: `switzerland:${other.id}`, source: 'switzerland', provider: 'pick_e_bike', coverage: [pickEBike.bounds],
      vehicles: [], observedAt: WRITTEN, attemptedAt: Date.now(), stale: false, failed: false, skipped: false };
    expect(() => querySnapshot(snapshot([old]), basel, 16)).toThrow(ScooterFeedsUnavailableError);
    expect(feedState(old, Date.now(), watched)).toBe('expired');
  });

  it('is of bikes alone, as only the cache reads a file that old, and says how old', () => {
    expect(REGIONAL_BIKE_SYSTEMS.filter(system => system.standsStill).map(system => system.id)).toEqual(['pick_e_bike_ch_basel']);
    expect(REGIONAL_SCOOTER_SYSTEMS.filter(system => system.standsStill)).toEqual([]);
  });
});
