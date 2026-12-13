import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { providerKeyForSystemId } from '@/generated/providers';
import { stationPlaces } from './bikeStations';
import { DOCKED_BIKE_TYPE, DOCKED_EBIKE_TYPE, dockedVehicles } from './dockedBikes';
import type { RegionalScooterSystem } from './regionalScooterSystems';
import { bikeCollectableFeed } from './scooterFeeds';
import { sourceShapeErrors } from './sourceShape';
import { dockGroupStations, validateDockGroups } from './urbanSharingDockGroups';
import { upstreamJsonCache } from './upstreamJsonCache';
// Four of Malmö by bike's dock groups as Urban Sharing's rider API gave them at about 20:15 UTC on 13 December 2026,
// trimmed of their geofences: Kronprinsen (14 bikes), Isbergs gata, its 8 bikes made 6 bikes, 2 e-bikes and a cargo bike,
// Stortorget (none), made offline, and MalmoLager, a depot in "testing", made to hold 3 bikes.
import fixture from './urbanSharingDockGroups.fixture.json';

const shapeErrors = () => sourceShapeErrors().get('urbansharing-dock-groups') ?? 0;

describe('Urban Sharing\'s dock groups', () => {
  it('are a docked share\'s station feeds, by their own ids, one offline closed and one not active left out', () => {
    const { information, status } = dockGroupStations(fixture);
    expect(information.data.stations).toEqual([
      { station_id: '9433', name: '035 - Kronprinsen', lat: 55.5990581, lon: 12.986181 },
      { station_id: '9421', name: '022 - Isbergs gata', lat: 55.614592044, lon: 12.990169907 },
      { station_id: '9408', name: '005 - Stortorget', lat: 55.606473, lon: 12.999797 },
      { station_id: '9450', name: 'MalmoLager - MalmoLager', lat: 55.59717, lon: 13.03145 }]);
    expect(status.data.stations[0]).toEqual({ station_id: '9433', is_installed: true, is_renting: true, is_returning: true,
      num_docks_available: 8, num_bikes_available: 14, num_bikes_available_types: [{ mechanical: 14 }, { ebike: 0 }] });
    // Its cargo bike is no bike of Vélib's two kinds.
    expect(status.data.stations[1]).toMatchObject({ num_bikes_available: 8, num_bikes_available_types: [{ mechanical: 6 }, { ebike: 2 }] });
    expect(status.data.stations.map(station => [station.is_installed, station.is_renting, station.is_returning])).toEqual([
      [true, true, true], [true, true, true], [true, false, false], [false, false, false]]);
  });

  it('make a bike or an e-bike at its station for each counted, none at the depot', () => {
    const { information, status } = dockGroupStations(fixture);
    const kinds = { [DOCKED_BIKE_TYPE]: 'bike', [DOCKED_EBIKE_TYPE]: 'ebike' } as const;
    const docked = dockedVehicles(information, status, new Set(), typeId => kinds[typeId as keyof typeof kinds] ?? null);
    expect(docked.filter(vehicle => vehicle.station_id === '9433')).toHaveLength(14);
    expect(docked.filter(vehicle => vehicle.station_id === '9421').map(vehicle => vehicle.vehicle_type_id))
      .toEqual([...Array(6).fill(DOCKED_BIKE_TYPE), DOCKED_EBIKE_TYPE, DOCKED_EBIKE_TYPE]);
    expect(docked.some(vehicle => vehicle.station_id === '9450')).toBe(false);
    const places = stationPlaces('malmo', 'malmo_by_bike', information, status, () => true, 'se');
    expect([...places.values()].map(place => [place.id, place.renting, place.docks])).toEqual([
      ['malmo:9433', true, 8], ['malmo:9421', true, 16], ['malmo:9408', false, 0]]);
  });

  it('are a list of dock groups with ids, at least one with a place and counts, and any other shape is counted', () => {
    const before = shapeErrors();
    expect(() => validateDockGroups(fixture)).not.toThrow();
    expect(() => validateDockGroups({ data: [] })).not.toThrow();
    expect(shapeErrors()).toBe(before);
    expect(() => validateDockGroups([])).toThrow('dock group list is missing');
    expect(() => validateDockGroups({ data: [{ title: 'No id' }] })).toThrow('invalid dock group id');
    // A field renamed: no station reads.
    const renamed = { data: fixture.data.map(({ geometry, ...group }) => ({ ...group, location: geometry })) };
    expect(() => validateDockGroups(renamed)).toThrow('no dock group has a place and counts');
    expect(shapeErrors()).toBe(before + 3);
  });
});

// Malmö by bike as its catalog entry is to be at switch-on (docs/bikes-catalog-plan.md): its feed is held until both apps
// carry the brand, so the entry is made here.
const malmo: RegionalScooterSystem = {
  id: 'malmo_by_bike_se_malmo', country: 'SE', provider: 'malmo_by_bike', city: 'Malmö', timeZone: 'Europe/Stockholm',
  center: [55.605, 13.0038], bounds: { south: 55.5444, north: 55.6212, west: 12.9065, east: 13.06 },
  discoveryUrl: 'https://rider.api.urbansharing.com/systems/bmo-malmo/dock-groups', urbanSharingDockGroups: true,
  dockedBikes: true, bikesOnly: true,
};

describe('Malmö by bike', () => {
  let answer: unknown = fixture;
  const fetch = vi.fn(async (url: string) => {
    if (url === malmo.discoveryUrl) return new Response(JSON.stringify(answer));
    throw new Error(`Unexpected upstream ${url}`);
  });
  beforeEach(() => {
    answer = fixture;
    upstreamJsonCache.clear();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.parse('2026-12-13T20:16:00Z'));
    fetch.mockClear();
    vi.stubGlobal('fetch', fetch);
  });
  afterEach(() => { upstreamJsonCache.clear(); vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('is collected in one request as a bike at its station for each counted, with its stations, as of when it was read', async () => {
    expect(providerKeyForSystemId(malmo.id)).toBe('malmo_by_bike');
    const feed = bikeCollectableFeed(malmo);
    expect(feed).toMatchObject({ id: 'sweden:malmo_by_bike_se_malmo', host: 'rider.api.urbansharing.com', provider: 'malmo_by_bike' });
    const collected = await feed.collect();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(collected.observedAt).toBe(Date.now());
    expect(collected.vehicles).toHaveLength(22);
    expect(collected.vehicles[0]).toMatchObject({ provider: 'malmo_by_bike', vehicle_type: 'bike',
      station_id: 'malmo_by_bike_se_malmo:9433', rental_uris: { ios: null, android: null, web: null } });
    expect(collected.vehicles.filter(vehicle => vehicle.vehicle_type === 'ebike')).toHaveLength(2);
    expect(collected.stations?.map(station => [station.id, station.name, station.renting, station.docks])).toEqual([
      ['malmo_by_bike_se_malmo:9433', '035 - Kronprinsen', true, 8], ['malmo_by_bike_se_malmo:9421', '022 - Isbergs gata', true, 16],
      ['malmo_by_bike_se_malmo:9408', '005 - Stortorget', false, 0]]);
  });

  it('fails, and counts it, when its answer changes shape', async () => {
    answer = { dockGroups: fixture.data };
    const before = shapeErrors();
    await expect(bikeCollectableFeed(malmo).collect()).rejects.toThrow('dock group list is missing');
    expect(shapeErrors()).toBe(before + 1);
  });
});
