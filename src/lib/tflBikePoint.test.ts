import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { providerKeyForSystemId } from '@/generated/providers';
import { stationPlaces } from './bikeStations';
import { DOCKED_BIKE_TYPE, DOCKED_EBIKE_TYPE, dockedVehicles } from './dockedBikes';
import { regionalSource, serviceAreas, type RegionalScooterSystem } from './regionalScooterSystems';
import { bikeCollectableFeed } from './scooterFeeds';
import { buildCityOverview, querySnapshot, type FeedSnapshot, type MobilitySnapshot } from './scooterSnapshots';
import { bikePointStations, bikePointTime, validateBikePoints } from './tflBikePoint';
import { upstreamJsonCache } from './upstreamJsonCache';
// Four of TfL's BikePoints as its API gave them at 00:00 UTC on 2 December 2026, trimmed of each entry's $type, children
// and childrenUrls: River Street (six bikes and an e-bike), Warwick Row (one e-bike, and a RemovalDate of 2018 it has
// outlived), Clifford Street, made not installed, with two bikes, and Vereker Road, locked as it was, with three bikes,
// one electric, where it had none.
import fixture from './tflBikePoint.fixture.json';

// The newest `modified` of the four, River Street's.
const UPDATED = Date.parse('2026-12-01T23:24:38.727Z');

describe('TfL\'s BikePoints', () => {
  it('are a docked share\'s station feeds, by their own ids, a locked one closed', () => {
    const { information, status } = bikePointStations(fixture);
    expect(information.data.stations.map(station => [station.station_id, station.name])).toEqual([
      ['BikePoints_1', 'River Street, Clerkenwell'], ['BikePoints_316', 'Warwick Row, Westminster'],
      ['BikePoints_391', 'Clifford Street, Mayfair'], ['BikePoints_633', 'Vereker Road, West Kensington']]);
    expect(status.data.stations[0]).toEqual({ station_id: 'BikePoints_1', is_installed: true, is_renting: true, is_returning: true,
      num_docks_available: 5, num_bikes_available: 7, num_bikes_available_types: [{ mechanical: 6 }, { ebike: 1 }] });
    expect(status.data.stations.map(station => [station.is_installed, station.is_renting, station.is_returning])).toEqual([
      [true, true, true], [true, true, true], [false, false, false], [true, false, false]]);
    expect(status.last_updated).toBe(Math.floor(UPDATED / 1000));
    expect(bikePointTime([])).toEqual({});
  });

  it('make a bike or an e-bike at its station for each counted, none where not installed or locked', () => {
    const { information, status } = bikePointStations(fixture);
    const kinds = { [DOCKED_BIKE_TYPE]: 'bike', [DOCKED_EBIKE_TYPE]: 'ebike' } as const;
    const docked = dockedVehicles(information, status, new Set(), typeId => kinds[typeId as keyof typeof kinds] ?? null);
    expect(docked.map(vehicle => [vehicle.vehicle_id, vehicle.vehicle_type_id])).toEqual([
      ...[1, 2, 3, 4, 5, 6].map(n => [`station:BikePoints_1:bike:${n}`, DOCKED_BIKE_TYPE]),
      ['station:BikePoints_1:ebike:1', DOCKED_EBIKE_TYPE], ['station:BikePoints_316:ebike:1', DOCKED_EBIKE_TYPE]]);
    expect(docked[0]).toMatchObject({ station_id: 'BikePoints_1', lat: 51.529163, lon: -0.10997 });
    // The dock not installed is not on the street; the locked one is, grey, with no place to return a bike.
    const places = stationPlaces('santander', 'santander_cycles', information, status, () => true, 'gb');
    expect([...places.values()].map(place => [place.id, place.renting, place.docks])).toEqual([
      ['santander:BikePoints_1', true, 5], ['santander:BikePoints_316', true, 19], ['santander:BikePoints_633', false, 0]]);
  });

  it('are a list of Places with ids', () => {
    expect(() => validateBikePoints(fixture)).not.toThrow();
    expect(() => validateBikePoints({ $type: 'Tfl.Api.Presentation.Entities.ApiError' })).toThrow('BikePoint list is missing');
    expect(() => validateBikePoints([{ commonName: 'No id' }])).toThrow('Invalid BikePoint ID');
  });
});

// Santander Cycles as its catalog entry is to be at switch-on (docs/bikes-catalog-plan.md): its feed is held until then,
// so the entry is made here.
const santander: RegionalScooterSystem = {
  id: 'santander_cycles_gb_london', country: 'GB', provider: 'santander_cycles', city: 'London', timeZone: 'Europe/London',
  center: [51.5072, -0.1276], bounds: { south: 51.4499, north: 51.5524, west: -0.2398, east: 0.008 },
  discoveryUrl: 'https://api.tfl.gov.uk/BikePoint', tflBikePoint: true, dockedBikes: true, bikesOnly: true,
};

describe('Santander Cycles', () => {
  const fetch = vi.fn(async (url: string) => {
    if (url === santander.discoveryUrl) return new Response(JSON.stringify(fixture));
    throw new Error(`Unexpected upstream ${url}`);
  });
  beforeEach(() => {
    upstreamJsonCache.clear();
    vi.useFakeTimers({ toFake: ['Date'] });
    // 81 seconds after River Street last changed.
    vi.setSystemTime(UPDATED + 81_000);
    fetch.mockClear();
    vi.stubGlobal('fetch', fetch);
  });
  afterEach(() => { upstreamJsonCache.clear(); vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('is its provider\'s, read from TfL\'s API in one request a collection', async () => {
    expect(providerKeyForSystemId(santander.id)).toBe('santander_cycles');
    const feed = bikeCollectableFeed(santander);
    expect(feed).toMatchObject({ id: 'uk:santander_cycles_gb_london', host: 'api.tfl.gov.uk', provider: 'santander_cycles',
      coverage: [santander.bounds] });
    await feed.collect();
    expect(fetch).toHaveBeenCalledTimes(1);
    // Its answer is fresh for 30 seconds, as a station status: a collection then asks again.
    await feed.collect();
    expect(fetch).toHaveBeenCalledTimes(1);
    vi.setSystemTime(UPDATED + 112_000);
    await feed.collect();
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it('is collected as a bike at its station for each counted, with its stations, as of its latest change', async () => {
    const collected = await bikeCollectableFeed(santander).collect();
    expect(collected.observedAt).toBe(Math.floor(UPDATED / 1000) * 1000);
    expect(collected.vehicles.map(vehicle => [vehicle.vehicle_id, vehicle.vehicle_type, vehicle.station_id])).toEqual([
      ...[1, 2, 3, 4, 5, 6].map(n => [`santander_cycles_gb_london:station:BikePoints_1:bike:${n}`, 'bike',
        'santander_cycles_gb_london:BikePoints_1']),
      ['santander_cycles_gb_london:station:BikePoints_1:ebike:1', 'ebike', 'santander_cycles_gb_london:BikePoints_1'],
      ['santander_cycles_gb_london:station:BikePoints_316:ebike:1', 'ebike', 'santander_cycles_gb_london:BikePoints_316']]);
    // No link: Open in opens its app's store page.
    expect(collected.vehicles[0]).toMatchObject({ provider: 'santander_cycles', lat: 51.529163, lng: -0.10997, battery: null,
      deep_link: null, rental_uris: { ios: null, android: null, web: null } });
    expect(collected.stations?.map(station => [station.id, station.name, station.renting, station.docks, station.docked_share]))
      .toEqual([['santander_cycles_gb_london:BikePoints_1', 'River Street, Clerkenwell', true, 5, true],
        ['santander_cycles_gb_london:BikePoints_316', 'Warwick Row, Westminster', true, 19, true],
        ['santander_cycles_gb_london:BikePoints_633', 'Vereker Road, West Kensington', false, 0, true]]);

    // The station card: the bikes to rent, the e-bikes among them, and the places to return one.
    const record: FeedSnapshot = { id: 'uk:santander_cycles_gb_london', source: regionalSource(santander), provider: 'santander_cycles',
      coverage: serviceAreas(santander).map(area => area.bounds), vehicles: collected.vehicles, stations: collected.stations,
      observedAt: collected.observedAt!, attemptedAt: Date.now(), stale: false, failed: false, skipped: false };
    const cached: MobilitySnapshot = { version: 1, updatedAt: Date.now(), feeds: [record], overview: buildCityOverview([record], Date.now()) };
    const bounds = { south: 51.48, west: -0.22, north: 51.54, east: -0.09 };
    const answer = querySnapshot(cached, { bounds, minBattery: 0, vehicleKinds: new Set(['bike'] as const) }, 16, Date.now());
    expect(answer.stations?.map(({ id, bikes, ebikes, renting, docks }) => [id, bikes, ebikes, renting, docks])).toEqual([
      ['santander_cycles_gb_london:BikePoints_1', 7, 1, true, 5], ['santander_cycles_gb_london:BikePoints_316', 1, 1, true, 19],
      ['santander_cycles_gb_london:BikePoints_633', 0, 0, false, 0]]);
    // Asked for scooters alone, none.
    const scooters = querySnapshot(cached, { bounds, minBattery: 0 }, 16, Date.now());
    expect([scooters.vehicles.length, scooters.stations]).toEqual([0, undefined]);
  });

  it('fails, rather than show no bike, when no station has changed for over 15 minutes', async () => {
    vi.setSystemTime(UPDATED + 16 * 60_000);
    await expect(bikeCollectableFeed(santander).collect()).rejects.toThrow();
  });
});
