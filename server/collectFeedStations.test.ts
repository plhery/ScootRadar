import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REGIONAL_BIKE_SYSTEMS, regionalSource } from '../src/lib/regionalScooterSystems';
import { independentCollectableFeeds } from '../src/lib/scooterFeeds';
import { buildCityOverview, querySnapshot, type FeedSnapshot } from '../src/lib/scooterSnapshots';
import { upstreamJsonCache } from '../src/lib/upstreamJsonCache';
import { collectSnapshotFeed } from './collectFeed';

// A read whose station status fails leaves its docked bikes without a station (fetchBikeStations): with the last read's
// stations kept beside them, every sign of the town said 0 bikes, over the bikes shown as free ones.
const leipzig = REGIONAL_BIKE_SYSTEMS.find(system => system.id === 'nextbike_de_le')!;
const [lat, lon] = leipzig.center;
const base = leipzig.discoveryUrl.replace(/gbfs\.json$/, '');
const response = (data: unknown, status = 200) => new Response(JSON.stringify(data), { status });
let stationsUp = true;
const T = Date.parse('2026-12-14T10:00:00Z');
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'], now: T }); upstreamJsonCache.clear(); stationsUp = true;
  vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const last_updated = Math.floor(Date.now() / 1000), name = String(url).split('/').at(-1)!;
    if (url === leipzig.discoveryUrl) return response({ version: '2.3', last_updated, ttl: 0, data: { en: { feeds:
      ['vehicle_types', 'free_bike_status', 'station_information', 'station_status'].map(feed => ({ name: feed, url: `${base}${feed}.json` })) } } });
    if (name === 'vehicle_types.json') return response({ version: '2.3', last_updated, data: { vehicle_types: [
      { vehicle_type_id: 'bike', form_factor: 'bicycle', propulsion_type: 'human' }] } });
    if (name === 'free_bike_status.json') return response({ version: '2.3', last_updated, data: { bikes: [1, 2, 3].map(n => (
      { bike_id: `b${n}`, lat, lon, is_reserved: false, is_disabled: false, vehicle_type_id: 'bike', station_id: 'hbf' })) } });
    if (name === 'station_information.json') return response({ version: '2.3', last_updated, data: { stations: [
      { station_id: 'hbf', name: 'Hauptbahnhof', lat, lon }] } });
    if (name === 'station_status.json') return stationsUp ? response({ version: '2.3', last_updated, data: { stations: [
      { station_id: 'hbf', is_installed: true, is_renting: true, is_returning: true, num_docks_available: 4 }] } }) : response({}, 502);
    throw new Error(`Unexpected upstream ${url}`);
  }));
});
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); upstreamJsonCache.clear(); });

const feed = () => independentCollectableFeeds().find(definition => definition.id === `${regionalSource(leipzig)}:${leipzig.id}`)!;
const answer = (record: FeedSnapshot) => querySnapshot({ version: 1, updatedAt: Date.now(), feeds: [record],
  overview: buildCityOverview([record], Date.now()) } as never, { bounds: { south: lat - 0.01, north: lat + 0.01, west: lon - 0.01, east: lon + 0.01 },
  minBattery: 0, providers: null, vehicleKinds: new Set(['bike']) } as never, 17, Date.now());
async function collect(old?: FeedSnapshot) {
  let record: FeedSnapshot | undefined;
  await collectSnapshotFeed(feed(), old, next => { record = next; });
  return record!;
}

describe('a station whose three bikes stand at it', () => {
  it('says 3 on its sign', async () => {
    const shown = answer(await collect());
    expect(shown.stations?.map(station => [station.name, station.bikes])).toEqual([['Hauptbahnhof', 3]]);
    expect(shown.vehicles.every(vehicle => vehicle.station_id)).toBe(true);
  });
  it('has no sign, rather than one of 0 bikes, after a read whose station status failed', async () => {
    const first = await collect();
    vi.setSystemTime(T + 20 * 60_000); stationsUp = false;
    const shown = answer(await collect(first));
    expect(shown.vehicles).toHaveLength(3);
    expect(shown.stations).toBeUndefined();
    // The next good read brings it back.
    vi.setSystemTime(T + 40 * 60_000); stationsUp = true; upstreamJsonCache.clear();
    expect(answer(await collect(first)).stations?.map(station => station.bikes)).toEqual([3]);
  });
});
