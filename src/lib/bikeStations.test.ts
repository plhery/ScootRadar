import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { answerStations, stationPlaces, withFreeDocks } from './bikeStations';
import { REGIONAL_BIKE_SYSTEMS, regionalSource, serviceAreas } from './regionalScooterSystems';
import { independentCollectableFeeds } from './scooterFeeds';
import { buildCityOverview, querySnapshot, type FeedSnapshot, type MobilitySnapshot } from './scooterSnapshots';
import { upstreamJsonCache } from './upstreamJsonCache';
import type { Vehicle } from './types';

const now = Date.parse('2026-12-01T12:00:00Z');
const response = (data: unknown) => new Response(JSON.stringify(data));
beforeEach(() => upstreamJsonCache.clear());
afterEach(() => { upstreamJsonCache.clear(); vi.unstubAllGlobals(); });

describe('a feed\'s stations', () => {
  const serves = (lat: number) => lat < 50;
  const information = { data: { stations: [
    { station_id: 'bay', name: 'marseille_parking_M01_07_zid9OK2JXRU', lat: 43.3, lon: 5.37, is_virtual_station: true },
    { station_id: 'dock', name: [{ language: 'en', text: 'Town Hall ' }, { language: 'fr', text: 'Hôtel de ville' }], lat: 43.31, lon: 5.38,
      rental_uris: { ios: 'https://beryl.app/gbfs?bay_id=1', android: 'https://beryl.app/gbfs?bay_id=1' } },
    { station_id: 'closed', name: 'Meadow Lane', lat: 43.32, lon: 5.39 },
    { station_id: 'full', name: 'Park Square', lat: 43.33, lon: 5.4 },
    { station_id: 'unknown', name: 'No status', lat: 43.34, lon: 5.41 },
    { station_id: 'far', name: 'Elsewhere', lat: 51, lon: 5.41 },
    { station_id: 'nowhere', name: 'No place', lat: 'x', lon: 5.41 },
  ] } };
  const status = { data: { stations: [
    // Pony says each of its virtual bays is not installed, and rents from them.
    { station_id: 'bay', is_installed: false, is_renting: true, is_returning: true, num_docks_available: 3 },
    { station_id: 'dock', is_installed: 1 as const, is_renting: 1 as const, is_returning: 1 as const, num_docks_available: 4 },
    { station_id: 'closed', is_installed: true, is_renting: false, is_returning: false, num_docks_available: 8 },
    { station_id: 'full', is_installed: true, is_renting: true, is_returning: false, num_docks_available: 2 },
    { station_id: 'far', is_installed: true, is_renting: true, num_docks_available: 1 },
    { station_id: 'nowhere', is_installed: true, is_renting: true },
  ] } };

  it('are those it says how they are, where it serves, a virtual one renting though not installed', () => {
    const places = stationPlaces('beryl_gb_leeds', 'beryl', information, status, serves, 'fr');
    expect([...places.values()]).toEqual([
      { id: 'beryl_gb_leeds:bay', provider: 'beryl', name: 'marseille_parking_M01_07_zid9OK2JXRU', lat: 43.3, lng: 5.37, virtual: true, renting: true },
      { id: 'beryl_gb_leeds:dock', provider: 'beryl', name: 'Hôtel de ville', lat: 43.31, lng: 5.38, virtual: false, renting: true,
        docks: 4, rental_uris: { ios: 'https://beryl.app/gbfs?bay_id=1', android: 'https://beryl.app/gbfs?bay_id=1', web: null } },
      { id: 'beryl_gb_leeds:closed', provider: 'beryl', name: 'Meadow Lane', lat: 43.32, lng: 5.39, virtual: false, renting: false, docks: 0 },
      // Not returning: no place to return a bike to, whatever it counts.
      { id: 'beryl_gb_leeds:full', provider: 'beryl', name: 'Park Square', lat: 43.33, lng: 5.4, virtual: false, renting: true, docks: 0 },
    ]);
    expect(stationPlaces('beryl_gb_leeds', 'beryl', information, status, serves, 'en').get('dock')?.name).toBe('Town Hall');
  });

  it('have their feed\'s names, a virtual one too, but for the codes of Lime and Pony and MEVO\'s, which has its address', () => {
    const spot = (name: string, address?: string) => ({ data: { stations: [
      { station_id: 'spot', name, address, lat: 48.1, lon: 11.5, is_virtual_station: true }] } });
    const open = { data: { stations: [{ station_id: 'spot', is_installed: true, is_renting: true, is_returning: true, num_docks_available: 0 }] } };
    const name = (provider: string, station: ReturnType<typeof spot>) => stationPlaces('feed', provider, station, open, serves, 'de').get('spot')?.name;
    expect(name('nextbike', spot('Moosacher St. Martins Platz'))).toBe('Moosacher St. Martins Platz');
    expect(name('donkey', spot(' Station Diemen I'))).toBe('Station Diemen I');
    expect(name('lime', spot('Audit Jan 26'))).toBe('');
    expect(name('pony', spot('marseille_parking_M01_07_zid9OK2JXRU'))).toBe('');
    expect(name('mevo', spot('SOP033', 'Polna 66/68, 81-740 Sopot'))).toBe('Polna 66/68, 81-740 Sopot');
    expect(name('mevo', spot('SOP033'))).toBe('SOP033');
  });

  it('say no places to return where nextbike counts none: 0 docks free of a capacity it does not give', () => {
    const docks = (provider: string, capacity?: number, free = 0, is_returning = true) => stationPlaces('feed', provider,
      { data: { stations: [{ station_id: 'a', name: 'Altstadt – Stadthalle', lat: 49.41, lon: 8.7, capacity }] } },
      { data: { stations: [{ station_id: 'a', is_installed: true, is_renting: true, is_returning, num_docks_available: free }] } }, serves, 'de').get('a')?.docks;
    expect([docks('nextbike'), docks('nextbike', 0)]).toEqual([undefined, undefined]);
    // Full, counted, closed to returns, and another app's.
    expect([docks('nextbike', 8), docks('nextbike', undefined, 3), docks('nextbike', undefined, 0, false), docks('hellocycling')]).toEqual([0, 3, 0, 0]);
  });

  it('count the bikes docked at each in an answer, its e-bikes apart, and stand in view', () => {
    const places = [...stationPlaces('beryl_gb_leeds', 'beryl', information, status, serves, 'en').values()];
    const bike = (id: string, station?: string, type: Vehicle['vehicle_type'] = 'ebike'): Vehicle => ({ provider: 'beryl', lat: 43.31,
      lng: 5.38, battery: null, range_m: null, vehicle_id: id, deep_link: null, distance_m: null, vehicle_type: type,
      ...(station ? { station_id: station } : {}) });
    const vehicles = [bike('a', 'beryl_gb_leeds:dock'), bike('b', 'beryl_gb_leeds:dock', 'bike'), bike('c', 'beryl_gb_leeds:bay'), bike('free')];
    const stations = answerStations(places, vehicles, station => station.lat < 43.325, [43.31, 5.38]);
    expect(stations.map(({ id, bikes, ebikes, distance_m }) => [id, bikes, ebikes, distance_m])).toEqual([
      ['beryl_gb_leeds:bay', 1, 1, 1375.2], ['beryl_gb_leeds:dock', 2, 1, 0], ['beryl_gb_leeds:closed', 0, 0, 1375.1]]);
    expect(answerStations(places, vehicles, () => true, null).every(station => station.distance_m === undefined)).toBe(true);
    // None of them is a cargo bike: no station says it has one.
    expect(stations.some(station => 'cargo' in station)).toBe(false);
  });

  it('count the cargo bikes docked at each among its bikes, electric or not', () => {
    const places = [...stationPlaces('nextbike_de_nn', 'nextbike', information, status, serves, 'en').values()];
    const bike = (id: string, type: Vehicle['vehicle_type'], cargo = false): Vehicle => ({ provider: 'nextbike', lat: 43.31,
      lng: 5.38, battery: null, range_m: null, vehicle_id: id, deep_link: null, distance_m: null, vehicle_type: type,
      station_id: 'nextbike_de_nn:dock', ...(cargo ? { cargo: true } : {}) });
    const [dock] = answerStations(places, [bike('a', 'bike'), bike('b', 'bike', true), bike('c', 'ebike', true), bike('d', 'ebike')],
      station => station.id === 'nextbike_de_nn:dock');
    expect(dock).toMatchObject({ bikes: 4, ebikes: 2, cargo: 2 });
  });
});

// Pony's bikes in Marseille: most docked at its virtual bays, a few left between them.
const marseille = REGIONAL_BIKE_SYSTEMS.find(system => system.id === 'pony_fr_marseille')!;
const feedId = `${regionalSource(marseille)}:${marseille.id}`;

describe('a feed whose free docks are all its docks', () => {
  it('has the bikes in them taken off, broken ones too, and a dock it does not count left uncounted', () => {
    // Vélo Tanlib's La Brèche in Niort, whose operator's map had 9 docks free of 26 at the time.
    const free = withFreeDocks({ last_updated: 1, data: { stations: [
      { station_id: 'breche', is_renting: true, num_docks_available: 26, num_vehicles_available: 16, num_vehicles_disabled: 1 },
      { station_id: 'over', num_docks_available: 3, num_bikes_available: 4, num_bikes_disabled: 1 },
      { station_id: 'silent', num_vehicles_available: 2 },
    ] } });
    expect(free.last_updated).toBe(1);
    expect(free.data?.stations?.map(state => state.num_docks_available)).toEqual([9, 0, undefined]);
    expect(REGIONAL_BIKE_SYSTEMS.filter(system => system.docksHoldBikes).map(system => system.id).sort()).toEqual(
      ['bluebike_be_belgium', 'tanlib_fr_niort']);
  });
});

describe('a feed that docks its bikes at stations', () => {
  const base = 'https://proxy.transport.data.gouv.fr/resource/pony-marseille-gbfs/';
  const bike = { bike_id: 'free', lat: 43.2965, lon: 5.3698, is_reserved: false, is_disabled: false, vehicle_type_id: 'ebike' };
  const stub = (stationsFail = false) => vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    if (url === marseille.discoveryUrl) return response({ version: '2.2', last_updated: now / 1000, data: { fr: { feeds:
      ['vehicle_types', 'free_bike_status', 'station_information', 'station_status'].map(name => ({ name, url: `${base}${name}` })) } } });
    if (url === `${base}vehicle_types`) return response({ version: '2.2', data: { vehicle_types: [
      { vehicle_type_id: 'bike', form_factor: 'bicycle', propulsion_type: 'human' },
      { vehicle_type_id: 'ebike', form_factor: 'bicycle', propulsion_type: 'electric_assist' },
      { vehicle_type_id: 'scooter', form_factor: 'scooter', propulsion_type: 'electric' },
    ] } });
    if (url === `${base}free_bike_status`) return response({ version: '2.2', last_updated: Date.now() / 1000, data: { bikes: [
      bike, { ...bike, bike_id: 'docked', station_id: 'm01', lat: 43.29651 },
      { ...bike, bike_id: 'pedal', vehicle_type_id: 'bike', station_id: 'm01' },
      { ...bike, bike_id: 'shut', station_id: 'm02' },
      { ...bike, bike_id: 'stray', station_id: 'gone' },
    ] } });
    if (stationsFail) throw new Error('station feeds down');
    if (url === `${base}station_information`) return response({ version: '2.2', data: { stations: [
      { station_id: 'm01', name: 'marseille_parking_M01', lat: 43.2966, lon: 5.37, is_virtual_station: true },
      { station_id: 'm02', name: 'marseille_parking_M02', lat: 43.297, lon: 5.371, is_virtual_station: true },
      { station_id: 'm03', name: 'marseille_parking_M03', lat: 43.298, lon: 5.372, is_virtual_station: true },
    ] } });
    if (url === `${base}station_status`) return response({ version: '2.2', last_updated: Date.now() / 1000, data: { stations: [
      { station_id: 'm01', is_installed: false, is_renting: true, is_returning: true },
      { station_id: 'm02', is_installed: false, is_renting: false, is_returning: true },
      { station_id: 'm03', is_installed: false, is_renting: true, is_returning: true },
    ] } });
    throw new Error(`Unexpected upstream ${url}`);
  }));
  const collect = () => independentCollectableFeeds().find(definition => definition.id === feedId)!.collect();

  it('is collected with its stations, each bike docked at one that rents named with it, none at one closed', async () => {
    expect(marseille.bikeStations).toBe(true);
    stub();
    const collected = await collect();
    expect(collected.vehicles.map(vehicle => [vehicle.vehicle_id, vehicle.vehicle_type, vehicle.station_id]).sort()).toEqual([
      ['pony_fr_marseille:docked', 'ebike', 'pony_fr_marseille:m01'], ['pony_fr_marseille:free', 'ebike', undefined],
      ['pony_fr_marseille:pedal', 'bike', 'pony_fr_marseille:m01'], ['pony_fr_marseille:stray', 'ebike', undefined]]);
    expect(collected.stations?.map(station => [station.id, station.renting, station.name])).toEqual([
      ['pony_fr_marseille:m01', true, ''], ['pony_fr_marseille:m02', false, ''], ['pony_fr_marseille:m03', true, '']]);
  });

  it('shows its docked bikes as free ones where its stations cannot be read, and does not fail', async () => {
    stub(true);
    const collected = await collect();
    expect(collected.stations).toBeUndefined();
    expect(collected.vehicles.map(vehicle => [vehicle.vehicle_id, vehicle.station_id]).sort()).toEqual([
      ['pony_fr_marseille:docked', undefined], ['pony_fr_marseille:free', undefined], ['pony_fr_marseille:pedal', undefined],
      ['pony_fr_marseille:shut', undefined], ['pony_fr_marseille:stray', undefined]]);
  });

  it('answers its stations with their bikes to a rider asking for bikes, where they show one by one', async () => {
    stub();
    const collected = await collect();
    const record: FeedSnapshot = { id: feedId, source: regionalSource(marseille), provider: 'pony',
      coverage: serviceAreas(marseille).map(area => area.bounds), vehicles: collected.vehicles, stations: collected.stations,
      observedAt: now, attemptedAt: now, stale: false, failed: false, skipped: false };
    const cached: MobilitySnapshot = { version: 1, updatedAt: now, feeds: [record], overview: buildCityOverview([record], now) };
    const bounds = { south: 43.29, west: 5.36, north: 43.3, east: 5.38 };
    const bikes = { bounds, minBattery: 0, vehicleKinds: new Set(['bike'] as const), origin: [43.2965, 5.3698] as [number, number] };
    const street = querySnapshot(cached, bikes, 17, now);
    expect(street.stations?.map(({ id, bikes: count, ebikes, renting, virtual }) => [id, count, ebikes, renting, virtual])).toEqual([
      ['pony_fr_marseille:m01', 2, 1, true, true], ['pony_fr_marseille:m02', 0, 0, false, true], ['pony_fr_marseille:m03', 0, 0, true, true]]);
    expect(street.stations?.[0].distance_m).toBeGreaterThan(0);
    // The docked bikes are in the answer's vehicles too, for the apps that draw no stations, and in its counts.
    expect(street.vehicles.filter(vehicle => vehicle.station_id).length).toBe(2);
    expect(street.providers).toEqual({ pony: 4 });
    // Zoomed out, they join the groups as free bikes do; no station is answered.
    const city = querySnapshot(cached, bikes, 13, now);
    expect(city.stations).toBeUndefined();
    expect(city.clusters.reduce((sum, cluster) => sum + cluster.count, 0) + city.vehicles.length).toBe(4);
    // Asked for scooters alone, or with Pony filtered out, none.
    expect(querySnapshot(cached, { bounds, minBattery: 0 }, 17, now).stations).toBeUndefined();
    expect(querySnapshot(cached, { ...bikes, providers: new Set(['lime']) }, 17, now).stations).toBeUndefined();
  });
});

describe('a docked share whose feed lists its depot\'s bikes at no station', () => {
  const helsinki = REGIONAL_BIKE_SYSTEMS.find(system => system.id === 'hsl_city_bikes_fi_helsinki')!;
  const base = 'https://gbfs.theta.fifteen.eu/gbfs/2.2/helsinki/en/';
  const bike = { lat: 60.17, lon: 24.94, is_reserved: false, is_disabled: false, vehicle_type_id: 'bike' };

  it('shows the bikes at its stations that rent, and none of its depot\'s', async () => {
    expect(helsinki).toMatchObject({ bikeStations: true, stationedBikesOnly: true });
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === helsinki.discoveryUrl) return response({ version: '2.2', last_updated: Date.now() / 1000, data: { en: { feeds:
        ['vehicle_types', 'free_bike_status', 'station_information', 'station_status'].map(name => ({ name, url: `${base}${name}.json` })) } } });
      if (url === `${base}vehicle_types.json`) return response({ version: '2.2', data: { vehicle_types: [
        { vehicle_type_id: 'bike', form_factor: 'bicycle', propulsion_type: 'human' },
      ] } });
      if (url === `${base}free_bike_status.json`) return response({ version: '2.2', last_updated: Date.now() / 1000, data: { bikes: [
        { ...bike, bike_id: 'docked', station_id: 'kauppatori' },
        { ...bike, bike_id: 'closed', station_id: 'rautatientori' },
        // The depot, at Pitäjänmäki.
        { ...bike, bike_id: 'depot', lat: 60.248, lon: 24.842 },
      ] } });
      if (url === `${base}station_information.json`) return response({ version: '2.2', data: { stations: [
        { station_id: 'kauppatori', name: 'Kauppatori', lat: 60.1675, lon: 24.9525 },
        { station_id: 'rautatientori', name: 'Rautatientori', lat: 60.171, lon: 24.9435 },
      ] } });
      if (url === `${base}station_status.json`) return response({ version: '2.2', last_updated: Date.now() / 1000, data: { stations: [
        { station_id: 'kauppatori', is_installed: true, is_renting: true, is_returning: true, num_docks_available: 4 },
        { station_id: 'rautatientori', is_installed: true, is_renting: false, is_returning: false, num_docks_available: 9 },
      ] } });
      throw new Error(`Unexpected upstream ${url}`);
    }));
    const feed = independentCollectableFeeds().find(definition => definition.id === `${regionalSource(helsinki)}:${helsinki.id}`)!;
    const collected = await feed.collect();
    expect(collected.vehicles.map(vehicle => [vehicle.vehicle_id, vehicle.station_id])).toEqual([
      ['hsl_city_bikes_fi_helsinki:docked', 'hsl_city_bikes_fi_helsinki:kauppatori']]);
    // Its stations are a docked share's, whose signs are drawn from zoom 16, not close up as a parking spot's.
    expect(collected.stations?.map(({ name, renting, docks, docked_share }) => [name, renting, docks, docked_share])).toEqual([
      ['Kauppatori', true, 4, true], ['Rautatientori', false, 0, true]]);
  });
});
