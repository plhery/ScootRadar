import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { providerKeyForSystemId } from '@/generated/providers';
import { REGIONAL_BIKE_CITIES, REGIONAL_BIKE_SYSTEMS, regionalSource, serviceAreas, SCOOTER_TOWN_BIKE_BOUNDS } from './regionalScooterSystems';
import { bikeCollectableFeed, independentCollectableFeeds } from './scooterFeeds';
import { buildCityOverview, querySnapshot, type FeedSnapshot, type MobilitySnapshot } from './scooterSnapshots';
import { upstreamJsonCache } from './upstreamJsonCache';
import { validateVelospotStations, velospotStations } from './velospotStations';
// Six of the PubliBike app's stations as its list gave them at 01:30 UTC on 2 December 2026: one of the Paul Scherrer
// Institute's (e-bikes and a cargo e-bike, in none of the catalog's areas), one in Vevey with two bikes of type 3, one in
// Biel with eight e-scooters too, one in Basel out of service with six bikes, one on St Peter's Island, Biel's, with a
// cargo e-bike, and one in Bern.
import fixture from './velospotStations.fixture.json';

describe('The PubliBike app\'s stations', () => {
  it('are a docked share\'s station feeds, by their own ids, each virtual and unnamed, one out of service closed', () => {
    const { information, status } = velospotStations(fixture);
    expect(information.data.stations.map(station => station.station_id)).toEqual(['195', '224', '259', '494', '1293', '1678']);
    expect(information.data.stations[5]).toEqual({ station_id: '1678', lat: 46.94923575350112, lon: 7.436816793865777,
      is_virtual_station: true });
    // Types 1 and 3 pedalled, 2 electric, 4 a cargo e-bike, 5, the e-scooters, none.
    expect(status.data.stations.map(station => [station.station_id, station.is_renting, station.num_bikes_available,
      ...station.vehicle_types_available.map(type => type.count)])).toEqual([
      ['195', true, 7, 0, 6, 1], ['224', true, 6, 6, 0, 0], ['259', true, 34, 16, 18, 0], ['494', false, 6, 1, 5, 0],
      ['1293', true, 32, 30, 1, 1], ['1678', true, 4, 1, 3, 0]]);
    expect(status.data.stations[3]).toMatchObject({ is_installed: true, is_returning: false });
    // A station without an id is none, and counts that are not whole and positive none.
    expect(velospotStations([{ latitude: 47, longitude: 7, out_of_service: false }, { id: '1', latitude: 47, longitude: 7,
      available_vehicles: [{ type: 1, count: -2 }, { type: 2, count: 1.5 }, { type: '1', count: 3 }, null] }]).status.data.stations)
      .toEqual([{ station_id: '1', is_installed: true, is_renting: false, is_returning: false, num_bikes_available: 0,
        vehicle_types_available: [{ vehicle_type_id: 'docked:bike', count: 0 }, { vehicle_type_id: 'docked:ebike', count: 0 },
          { vehicle_type_id: 'docked:cargo_ebike', count: 0 }] }]);
  });

  it('are a list of stations with ids', () => {
    expect(() => validateVelospotStations(fixture)).not.toThrow();
    expect(() => validateVelospotStations({ error: 'Not found' })).toThrow('PubliBike stations response is not an array');
    expect(() => validateVelospotStations([{ latitude: 47, longitude: 7 }])).toThrow('Invalid PubliBike station ID');
  });
});

const publibike = REGIONAL_BIKE_SYSTEMS.find(system => system.id === 'publibike_ch_bikes')!;

describe('PubliBike\'s station bikes', () => {
  const fetch = vi.fn(async (url: string) => {
    if (url === publibike.discoveryUrl) return new Response(JSON.stringify(fixture));
    throw new Error(`Unexpected upstream ${url}`);
  });
  const NOW = Date.parse('2026-12-02T01:30:15Z');
  beforeEach(() => {
    upstreamJsonCache.clear();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    fetch.mockClear();
    vi.stubGlobal('fetch', fetch);
  });
  afterEach(() => { upstreamJsonCache.clear(); vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('are PubliBike\'s, in Switzerland\'s areas and its towns of bikes alone', () => {
    expect(providerKeyForSystemId(publibike.id)).toBe('publibike');
    expect(publibike).toMatchObject({ country: 'CH', bikesOnly: true, dockedBikes: true, velospotStations: true });
    const towns = REGIONAL_BIKE_CITIES.filter(city => city.country === 'CH').map(city => city.id);
    expect(towns).toContain('ch:Fribourg');
    // Bern, Zürich and the other areas are scooter towns, which their bikes count in.
    expect(towns.filter(id => /^ch:[a-z-]+$/.test(id))).toEqual([]);
    // Sion's stations reach past its area, to Ardon and Vétroz.
    expect(SCOOTER_TOWN_BIKE_BOUNDS.get('ch:sion')?.west).toBe(7.2511);
  });

  it('are read in one request with the e-scooters at the same stations, once in 30 seconds', async () => {
    const feed = bikeCollectableFeed(publibike);
    expect(feed).toMatchObject({ id: 'switzerland:publibike_ch_bikes', host: 'velospot.info', provider: 'publibike' });
    const scooters = independentCollectableFeeds().find(candidate => candidate.id === 'publibike-stations')!;
    await feed.collect();
    const collected = await scooters.collect();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(collected.vehicles.map(vehicle => vehicle.vehicle_id)).toEqual([1, 2, 3, 4, 5, 6, 7, 8].map(n => `publibike-station:259:${n}`));
    vi.setSystemTime(NOW + 31_000);
    await scooters.collect();
    await feed.collect();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('are collected as a bike at its station for each counted, with its stations, as of the request', async () => {
    const collected = await bikeCollectableFeed(publibike).collect();
    expect(collected.observedAt).toBe(NOW);
    const count = (station: string, kind: string) => collected.vehicles.filter(vehicle =>
      vehicle.station_id === `publibike_ch_bikes:${station}` && vehicle.vehicle_type === kind).length;
    // None at the institute's station, in no area, nor at Basel's out of service.
    expect([['224', 'bike'], ['224', 'ebike'], ['259', 'bike'], ['259', 'ebike'], ['1293', 'bike'], ['1293', 'ebike'],
      ['1678', 'bike'], ['1678', 'ebike'], ['195', 'ebike'], ['494', 'bike'], ['494', 'ebike']]
      .map(([station, kind]) => count(station, kind))).toEqual([6, 0, 16, 18, 30, 2, 1, 3, 0, 0, 0]);
    expect(collected.vehicles.length).toBe(76);
    // St Peter's Island's cargo e-bike, an e-bike that says it carries loads.
    expect(collected.vehicles.filter(vehicle => vehicle.cargo).map(vehicle => [vehicle.vehicle_id, vehicle.vehicle_type]))
      .toEqual([['publibike_ch_bikes:station:1293:ebike:2', 'ebike']]);
    expect(collected.vehicles[0]).toMatchObject({ vehicle_id: 'publibike_ch_bikes:station:224:bike:1', provider: 'publibike',
      lat: 46.456211197331626, lng: 6.853484885272223, battery: null, deep_link: null, rental_uris: { ios: null, android: null, web: null } });
    expect(collected.stations?.map(station => [station.id, station.name, station.virtual, station.renting, station.docks,
      station.docked_share])).toEqual([
      ['publibike_ch_bikes:224', '', true, true, undefined, true], ['publibike_ch_bikes:259', '', true, true, undefined, true],
      ['publibike_ch_bikes:494', '', true, false, undefined, true], ['publibike_ch_bikes:1293', '', true, true, undefined, true],
      ['publibike_ch_bikes:1678', '', true, true, undefined, true]]);

    // The station card: the bikes to take, the e-bikes among them, and no dock.
    const record: FeedSnapshot = { id: 'switzerland:publibike_ch_bikes', source: regionalSource(publibike), provider: 'publibike',
      coverage: serviceAreas(publibike).map(area => area.bounds), vehicles: collected.vehicles, stations: collected.stations,
      observedAt: collected.observedAt!, attemptedAt: Date.now(), stale: false, failed: false, skipped: false };
    const overview = buildCityOverview([record], Date.now());
    const cached: MobilitySnapshot = { version: 1, updatedAt: Date.now(), feeds: [record], overview };
    const bounds = { south: 46.94, west: 7.43, north: 46.955, east: 7.45 };
    const answer = querySnapshot(cached, { bounds, minBattery: 0, vehicleKinds: new Set(['bike'] as const) }, 16, Date.now());
    expect(answer.stations?.map(({ id, name, bikes, ebikes, renting, docks }) => [id, name, bikes, ebikes, renting, docks]))
      .toEqual([['publibike_ch_bikes:1678', '', 4, 3, true, undefined]]);
    // Asked for scooters alone, none.
    const scooters = querySnapshot(cached, { bounds, minBattery: 0 }, 16, Date.now());
    expect([scooters.vehicles.length, scooters.stations]).toEqual([0, undefined]);
    // Counted in the towns: Vevey, a town of bikes alone, and Biel, Bern's, the island's in Biel's.
    const bikes = Object.fromEntries(overview.cities.filter(city => city.bikes?.publibike).map(city => [city.id, city.bikes!.publibike]));
    expect(bikes).toEqual({ 'ch:Vevey': 6, 'ch:biel': 66, 'ch:bern': 4 });
  });
});
