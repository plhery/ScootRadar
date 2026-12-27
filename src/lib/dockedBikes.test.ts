import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { SWISS_SCOOTER_AREAS } from './feedCoverage';
import { DOCKED_BIKE_TYPE, DOCKED_EBIKE_TYPE, dockedStatusTime, dockedVehicles, stationCounts, validateDockedStations, withStringIds } from './dockedBikes';
import { REGIONAL_BIKE_CITIES, REGIONAL_BIKE_SYSTEMS, REGIONAL_SCOOTER_CITIES, REGIONAL_SCOOTER_SYSTEMS, SCOOTER_TOWN_BIKE_BOUNDS, regionalCityId, regionalSource, serviceAreas } from './regionalScooterSystems';
import { independentCollectableFeeds } from './scooterFeeds';
import { outlinedTown, systemServesPoint } from './townOutlines';
import { buildCityOverview, querySnapshot, type FeedSnapshot, type MobilitySnapshot } from './scooterSnapshots';
import { upstreamJsonCache } from './upstreamJsonCache';

const response = (data: unknown) => new Response(JSON.stringify(data));
beforeEach(() => upstreamJsonCache.clear());
afterEach(() => { upstreamJsonCache.clear(); vi.unstubAllGlobals(); });

describe('a docked share\'s counts', () => {
  const lyftTypes = new Set(['1', '2', '3']);

  it('are by the feed\'s types, else Vélib\'s two kinds, else its e-bikes among its bikes, else its bikes', () => {
    // Citi Bike's: by type, a type the feed does not list left out.
    expect(stationCounts({ vehicle_types_available: [{ vehicle_type_id: '1', count: 11 }, { vehicle_type_id: '2', count: 4 },
      { vehicle_type_id: '9', count: 2 }, { vehicle_type_id: '3', count: 0 }], num_bikes_available: 17 }, lyftTypes))
      .toEqual([['1', 11], ['2', 4]]);
    // Vélib's, whose feed has no types.
    expect(stationCounts({ num_bikes_available: 18, num_bikes_available_types: [{ mechanical: 12 }, { ebike: 6 }] }, new Set()))
      .toEqual([[DOCKED_BIKE_TYPE, 12], [DOCKED_EBIKE_TYPE, 6]]);
    // BCycle's, as Indego's and Metro Bike Share's, an object: most of Indego's are e-bikes (21 December 2026).
    expect(stationCounts({ num_bikes_available: 11, num_bikes_available_types: { classic: 2, smart: 1, electric: 8 } }, new Set()))
      .toEqual([[DOCKED_BIKE_TYPE, 3], [DOCKED_EBIKE_TYPE, 8]]);
    expect(stationCounts({ num_bikes_available: 0, num_bikes_available_types: { classic: 0, smart: 0, electric: 0 } }, new Set())).toEqual([]);
    expect(stationCounts({ num_bikes_available: 7, num_ebikes_available: 3 }, new Set())).toEqual([[DOCKED_BIKE_TYPE, 4], [DOCKED_EBIKE_TYPE, 3]]);
    expect(stationCounts({ num_vehicles_available: 5 }, new Set())).toEqual([[DOCKED_BIKE_TYPE, 5]]);
    expect(stationCounts({ num_bikes_available: -1, num_ebikes_available: 2.5 }, new Set())).toEqual([]);
  });

  it('make a vehicle each at a station that rents, numbered by kind, the scooters\' ids as before bikes', () => {
    const information = { data: { stations: [
      { station_id: 'a', lat: 40.75, lon: -73.98, rental_uris: { ios: 'https://bkn.lft.to/lastmile_qr_scan' } },
      { station_id: 'shut', lat: 40.76, lon: -73.97 }, { station_id: 'gone', lat: 40.77, lon: -73.96 },
      { station_id: 'huge', lat: 40.78, lon: -73.95 },
    ] } };
    const status = { data: { stations: [
      { station_id: 'a', is_installed: 1 as const, is_renting: 1 as const, vehicle_types_available: [
        { vehicle_type_id: '1', count: 2 }, { vehicle_type_id: '2', count: 1 }, { vehicle_type_id: '3', count: 2 }] },
      { station_id: 'shut', is_installed: 1 as const, is_renting: 0 as const, vehicle_types_available: [{ vehicle_type_id: '1', count: 3 }] },
      { station_id: 'gone', is_installed: 0 as const, is_renting: 0 as const, vehicle_types_available: [{ vehicle_type_id: '1', count: 3 }] },
      { station_id: 'huge', is_installed: 1 as const, is_renting: 1 as const, vehicle_types_available: [
        { vehicle_type_id: '1', count: 2_001 }, { vehicle_type_id: '3', count: 51 }, { vehicle_type_id: '2', count: 1 }] },
    ] } };
    const kinds = { '1': 'bike', '2': 'ebike', '3': 'scooter' } as const;
    const docked = dockedVehicles(information, status, lyftTypes, typeId => kinds[typeId as keyof typeof kinds] ?? null);
    expect(docked.map(vehicle => [vehicle.vehicle_id, vehicle.vehicle_type_id, vehicle.station_id])).toEqual([
      ['station:a:bike:1', '1', 'a'], ['station:a:bike:2', '1', 'a'], ['station:a:ebike:1', '2', 'a'],
      ['station:a:1', '3', 'a'], ['station:a:2', '3', 'a'], ['station:huge:ebike:1', '2', 'huge']]);
    expect(docked[0]).toMatchObject({ lat: 40.75, lon: -73.98, rental_uris: { ios: 'https://bkn.lft.to/lastmile_qr_scan' } });
    // Without its scooters (a share that docks none), the same bikes.
    expect(dockedVehicles(information, status, lyftTypes, typeId => typeId === '3' ? null : kinds[typeId as keyof typeof kinds])
      .map(vehicle => vehicle.vehicle_id)).toEqual(['station:a:bike:1', 'station:a:bike:2', 'station:a:ebike:1', 'station:huge:ebike:1']);
  });

  it('read Vélib\'s stations, numbered, and its time where it writes it', () => {
    const feed = { lastUpdatedOther: 1796147514, data: { stations: [{ station_id: 213688169 }, { station_id: 'x' }] } };
    expect(() => validateDockedStations(feed)).not.toThrow();
    expect(withStringIds(feed).data.stations.map(station => station.station_id)).toEqual(['213688169', 'x']);
    expect(() => validateDockedStations({ data: { stations: [{ station_id: 1.5 }] } })).toThrow('Invalid station ID');
    expect(() => validateDockedStations({ data: {} })).toThrow('Station list is missing');
  });

  it('read OV-fiets\' time where openOV writes it, and its stations of hundreds of bikes', () => {
    expect(dockedStatusTime({ last_update: 1796261479, ttl: 60, data: { stations: [] } })).toEqual({ last_updated: 1796261479 });
    expect(dockedStatusTime({ last_updated: 1796261479, last_update: 1 })).toEqual({ last_updated: 1796261479 });
    const utrecht = { data: { stations: [{ station_id: 'ut001', lat: 52.0894, lon: 5.1101 }] } };
    const status = { data: { stations: [{ station_id: 'ut001', is_installed: 1 as const, is_renting: 1 as const, num_bikes_available: 863 }] } };
    expect(dockedVehicles(utrecht, status, new Set(), () => 'bike')).toHaveLength(863);
  });
});

// Citi Bike, Lyft's docked share in New York and Jersey City: 34,600 bikes docked at 2,500 stations, none listed free.
const citiBike = REGIONAL_BIKE_SYSTEMS.find(system => system.id === 'lyft_us_new_york')!;
const feedId = `${regionalSource(citiBike)}:${citiBike.id}`;
const base = 'https://gbfs.lyft.com/gbfs/2.3/bkn/en/';
const link = 'https://bkn.lft.to/lastmile_qr_scan';
const seconds = () => Math.floor(Date.now() / 1000);

describe('a docked bike share', () => {
  const stub = (format: 'lyft' | 'velib', statusAge = 0) => vi.stubGlobal('fetch', vi.fn(async (url: string) => {
    const feeds = format === 'lyft'
      ? ['system_information', 'station_information', 'station_status', 'free_bike_status', 'vehicle_types']
      : ['system_information', 'station_information', 'station_status'];
    if (url === citiBike.discoveryUrl) return response({ version: '2.3', data: { en: { feeds: feeds.map(name => ({ name, url: `${base}${name}.json` })) } } });
    if (format === 'lyft') {
      if (url === `${base}vehicle_types.json`) return response({ version: '2.3', data: { vehicle_types: [
        { vehicle_type_id: '1', form_factor: 'bicycle', propulsion_type: 'human' },
        { vehicle_type_id: '2', form_factor: 'bicycle', propulsion_type: 'electric_assist' }] } });
      if (url === `${base}free_bike_status.json`) return response({ version: '2.3', last_updated: seconds(), data: { bikes: [] } });
      if (url === `${base}station_information.json`) return response({ version: '2.3', last_updated: seconds(), data: { stations: [
        { station_id: 'times-sq', name: 'Broadway & W 41 St', lat: 40.7551, lon: -73.9866, capacity: 40, rental_uris: { ios: link, android: link } },
        { station_id: 'closed', name: 'W 42 St & 8 Ave', lat: 40.7575, lon: -73.9900, capacity: 30 },
        { station_id: 'removed', name: 'W 41 St & 8 Ave', lat: 40.7564, lon: -73.9897, capacity: 30 },
      ] } });
      if (url === `${base}station_status.json`) return response({ version: '2.3', last_updated: seconds() - statusAge, data: { stations: [
        { station_id: 'times-sq', is_installed: 1, is_renting: 1, is_returning: 1, num_docks_available: 35, num_bikes_available: 5,
          vehicle_types_available: [{ vehicle_type_id: '1', count: 3 }, { vehicle_type_id: '2', count: 2 }] },
        { station_id: 'closed', is_installed: 1, is_renting: 0, is_returning: 0, num_docks_available: 0, num_bikes_available: 4,
          vehicle_types_available: [{ vehicle_type_id: '1', count: 4 }] },
        { station_id: 'removed', is_installed: 0, is_renting: 0, is_returning: 0, last_reported: 86400, num_bikes_available: 0 },
      ] } });
    } else {
      // As Vélib' writes its feeds: numbered stations, its time as lastUpdatedOther, its bikes by its two kinds.
      if (url === `${base}station_information.json`) return response({ lastUpdatedOther: seconds(), ttl: 3600, data: { stations: [
        { station_id: 213688169, stationCode: '16107', name: 'Benjamin Godard - Victor Hugo', lat: 40.7551, lon: -73.9866, capacity: 35 }] } });
      if (url === `${base}station_status.json`) return response({ lastUpdatedOther: seconds() - statusAge, ttl: 3600, data: { stations: [
        { station_id: 213688169, num_bikes_available: 18, num_bikes_available_types: [{ mechanical: 12 }, { ebike: 6 }],
          num_docks_available: 17, is_installed: 1, is_returning: 1, is_renting: 1, stationCode: '16107' }] } });
    }
    throw new Error(`Unexpected upstream ${url}`);
  }));
  const collect = () => independentCollectableFeeds().find(definition => definition.id === feedId)!.collect();

  it('is a feed of bikes alone in New York\'s boroughs and Jersey City, Bronx and Queens those of the scooters', () => {
    expect(citiBike).toMatchObject({ provider: 'lyft', bikesOnly: true, dockedBikes: true,
      discoveryUrl: 'https://gbfs.lyft.com/gbfs/2.3/bkn/gbfs.json' });
    expect(serviceAreas(citiBike).map(area => regionalCityId(citiBike, area))).toEqual(['us:ny:Manhattan', 'us:ny:Brooklyn', 'us:ny:Queens',
      'us:ny:Bronx', 'us:nj:Jersey City', 'us:nj:Hoboken']);
    expect(REGIONAL_SCOOTER_CITIES.filter(city => ['us:ny:Queens', 'us:ny:Bronx'].includes(city.id))).toHaveLength(2);
    expect(REGIONAL_BIKE_CITIES.map(city => city.id)).toEqual(expect.arrayContaining(['us:ny:Manhattan', 'us:ny:Brooklyn',
      'us:nj:Jersey City', 'us:nj:Hoboken']));
    for (const id of ['lyft_us_san_francisco', 'lyft_us_washington']) {
      expect(REGIONAL_BIKE_SYSTEMS.find(system => system.id === id)?.dockedBikes).toBe(true);
    }
  });

  it('is Bluebikes in its thirteen towns, Boston\'s first, none of them a scooter town', () => {
    const bluebikes = REGIONAL_BIKE_SYSTEMS.find(system => system.id === 'lyft_us_boston')!;
    expect(bluebikes).toMatchObject({ provider: 'lyft', bikesOnly: true, dockedBikes: true,
      discoveryUrl: 'https://gbfs.lyft.com/gbfs/2.3/bos/gbfs.json' });
    const towns = serviceAreas(bluebikes).map(area => regionalCityId(bluebikes, area));
    expect(towns).toEqual(['Boston', 'Cambridge', 'Somerville', 'Brookline', 'Medford', 'Salem', 'Newton', 'Everett',
      'Watertown', 'Revere', 'Arlington', 'Chelsea', 'Malden'].map(town => `us:ma:${town}`));
    expect(REGIONAL_BIKE_CITIES.map(city => city.id)).toEqual(expect.arrayContaining(towns));
    expect(REGIONAL_SCOOTER_CITIES.filter(city => city.id.startsWith('us:ma:'))).toEqual([]);
  });

  it('is Bay Wheels in San Francisco and at its stations of the East Bay and San Jose, towns of scooters', () => {
    const bayWheels = REGIONAL_BIKE_SYSTEMS.find(system => system.id === 'lyft_us_san_francisco')!;
    const towns = serviceAreas(bayWheels).map(area => regionalCityId(bayWheels, area));
    expect(towns).toEqual(['us:ca:San Francisco', 'us:ca:Oakland', 'us:ca:San Jose', 'us:ca:Berkeley', 'us:ca:Emeryville']);
    expect(REGIONAL_SCOOTER_CITIES.filter(city => towns.includes(city.id))).toHaveLength(5);
    expect(REGIONAL_BIKE_CITIES.filter(city => towns.includes(city.id))).toEqual([]);
    // Its stations reach a little past Oakland's scooters, to the east.
    expect(SCOOTER_TOWN_BIKE_BOUNDS.get('us:ca:Oakland')?.east).toBe(-122.1965);
    // Oakland, Berkeley and Emeryville have outlines, and Lyft no scooters there: its bikes are kept, being Lyft's towns of bikes.
    for (const [lat, lng, town] of [[37.82489, -122.26044, 'us:ca:Oakland'], [37.86282, -122.2903, 'us:ca:Berkeley'],
      [37.83119, -122.28563, 'us:ca:Emeryville'], [37.3393, -121.88994, undefined]] as const) {
      expect(outlinedTown(REGIONAL_SCOOTER_CITIES.filter(city => city.country === 'US'), lat, lng)?.id).toBe(town);
      expect(systemServesPoint(bayWheels, lat, lng), `${lat}, ${lng}`).toBe(true);
    }
  });

  it('is docomo\'s, whose feed names no type, with its bikes as the e-bikes they all are', async () => {
    const docomo = REGIONAL_BIKE_SYSTEMS.find(system => system.id === 'docomo_jp_japan')!;
    const root = 'https://api-public.odpt.org/api/v4/gbfs/docomo-cycle/';
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === docomo.discoveryUrl) return response({ version: '2.3', data: { ja: { feeds: ['station_information', 'station_status']
        .map(name => ({ name, url: `${root}${name}.json` })) } } });
      if (url === `${root}station_information.json`) return response({ version: '2.3', last_updated: seconds(), data: { stations: [
        { station_id: '00010001', name: 'A1-01', lat: 35.6834, lon: 139.7347 }] } });
      if (url === `${root}station_status.json`) return response({ version: '2.3', last_updated: seconds(), data: { stations: [
        { station_id: '00010001', is_installed: true, is_renting: true, is_returning: true, num_bikes_available: 2, num_docks_available: 6 }] } });
      throw new Error(`Unexpected upstream ${url}`);
    }));
    const collected = await independentCollectableFeeds().find(definition => definition.id === `${regionalSource(docomo)}:${docomo.id}`)!.collect();
    expect(collected.vehicles.map(vehicle => [vehicle.vehicle_id, vehicle.vehicle_type])).toEqual([
      ['docomo_jp_japan:station:00010001:ebike:1', 'ebike'], ['docomo_jp_japan:station:00010001:ebike:2', 'ebike']]);
  });

  it('is Blue-bike\'s, whose stations give all their places as free ones: those its bikes stand in are taken off', async () => {
    const bluebike = REGIONAL_BIKE_SYSTEMS.find(system => system.id === 'bluebike_be_belgium')!;
    const root = bluebike.discoveryUrl.replace(/gbfs\.json$/, '');
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === bluebike.discoveryUrl) return response({ version: '2.3', data: { nl: { feeds: ['station_information', 'station_status']
        .map(name => ({ name, url: `${root}${name}.json` })) } } });
      if (url === `${root}station_information.json`) return response({ version: '2.3', last_updated: seconds(), data: { stations: [
        { station_id: '1', name: 'Antwerpen-Centraal', lat: 51.2172, lon: 4.4211, capacity: 78 }] } });
      if (url === `${root}station_status.json`) return response({ version: '2.3', last_updated: seconds(), data: { stations: [
        { station_id: '1', is_installed: true, is_renting: true, is_returning: true, num_bikes_available: 72, num_docks_available: 78 }] } });
      throw new Error(`Unexpected upstream ${url}`);
    }));
    const collected = await independentCollectableFeeds().find(definition => definition.id === `${regionalSource(bluebike)}:${bluebike.id}`)!.collect();
    expect(collected.vehicles).toHaveLength(72);
    expect(collected.stations?.map(({ name, docks }) => [name, docks])).toEqual([['Antwerpen-Centraal', 6]]);
  });

  it('is carvelo\'s, whose feed lists its docked bikes again one by one, and whose bikes go back to their own station', async () => {
    const carvelo = REGIONAL_BIKE_SYSTEMS.find(system => system.id === 'carvelo_ch_switzerland')!;
    expect(carvelo).toMatchObject({ country: 'CH', bikesOnly: true, dockedBikes: true, listsDockedBikes: true });
    // Its towns are Switzerland's areas and its towns of bikes alone: none is new.
    const towns = serviceAreas(carvelo).map(area => regionalCityId(carvelo, area));
    expect(towns).toEqual(expect.arrayContaining(['ch:zurich', 'ch:biel', 'ch:Luzern']));
    const others = new Set(REGIONAL_BIKE_SYSTEMS.filter(system => system.country === 'CH' && system !== carvelo)
      .flatMap(system => serviceAreas(system).map(area => regionalCityId(system, area))));
    expect(towns.filter(town => !others.has(town) && !SWISS_SCOOTER_AREAS.some(area => area.id === town))).toEqual([]);

    const root = carvelo.discoveryUrl.replace(/gbfs$/, '');
    const links = { ios: 'https://www.carvelo.ch/applinks/booking?instance=1', android: 'https://www.carvelo.ch/applinks/booking?instance=1' };
    const asked: string[] = [];
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      asked.push(url);
      if (url === carvelo.discoveryUrl) return response({ version: '3.0', data: { feeds: ['station_information', 'station_status', 'vehicle_status',
        'vehicle_types'].map(name => ({ name, url: `${root}${name}` })) } });
      if (url === `${root}vehicle_types`) return response({ version: '3.0', last_updated: seconds(), data: { vehicle_types: [
        { vehicle_type_id: 'cs200', form_factor: 'cargo_bicycle', propulsion_type: 'electric_assist', max_range_meters: 100_000,
          return_constraint: 'roundtrip_station' }] } });
      if (url === `${root}station_information`) return response({ version: '3.0', last_updated: seconds(), data: { stations: [
        { station_id: 'hotel', name: [{ text: '25hours Hotel Zürich West', language: 'en' }], lat: 47.39097, lon: 8.509517, rental_uris: links },
        { station_id: 'shop', name: [{ text: 'A shop, closed at night', language: 'en' }], lat: 47.3739, lon: 8.518081 }] } });
      if (url === `${root}station_status`) return response({ version: '3.0', last_updated: seconds(), data: { stations: [
        { station_id: 'hotel', is_installed: true, is_renting: true, is_returning: true, num_vehicles_available: 1, num_docks_available: 0,
          vehicle_types_available: [{ vehicle_type_id: 'cs200', count: 1 }] },
        { station_id: 'shop', is_installed: true, is_renting: false, is_returning: false, num_vehicles_available: 1, num_docks_available: 0,
          vehicle_types_available: [{ vehicle_type_id: 'cs200', count: 1 }] }] } });
      throw new Error(`Unexpected upstream ${url}`);
    }));
    const collected = await independentCollectableFeeds().find(definition => definition.id === `${regionalSource(carvelo)}:${carvelo.id}`)!.collect();
    // The bike its feed lists at the hotel's point is the one the hotel counts: its list is not asked for.
    expect(asked.some(url => url.endsWith('vehicle_status'))).toBe(false);
    expect(collected.vehicles).toMatchObject([{ vehicle_id: 'carvelo_ch_switzerland:station:hotel:ebike:1', vehicle_type: 'ebike', cargo: true,
      station_id: 'carvelo_ch_switzerland:hotel', rental_uris: { ios: links.ios, android: links.android } }]);
    // No empty docks are said, which its bikes don't need: they go back to the hotel.
    expect(collected.stations!.map(({ name, renting, docks }) => [name, renting, docks])).toEqual([
      ['25hours Hotel Zürich West', true, undefined], ['A shop, closed at night', false, undefined]]);
  });

  it('has no station nor bike at its test docks, its workshop and its second copies, as Rosario\'s', async () => {
    const rosario = REGIONAL_BIKE_SYSTEMS.find(system => system.id === 'mibicitubici_ar_rosario')!;
    expect(rosario.testStations).toEqual(['86', '96', '107']);
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === rosario.discoveryUrl) return response({ version: '2.2', data: { es: { feeds: ['station_information', 'station_status']
        .map(name => ({ name, url: `https://www.mibicitubici.gob.ar/opendata/${name}.json` })) } } });
      if (url.endsWith('station_information.json')) return response({ version: '2.2', last_updated: seconds(), data: { stations: [
        { station_id: '96', name: 'Polo Tecnológico', lat: -32.9871, lon: -60.6502 },
        { station_id: '97', name: 'Polo Tecnológico', lat: -32.9871, lon: -60.6502 }] } });
      if (url.endsWith('station_status.json')) return response({ version: '2.2', last_updated: seconds(), data: { stations: ['96', '97'].map(id => (
        { station_id: id, is_installed: true, is_renting: true, is_returning: true, num_bikes_available: 2, num_docks_available: 8 })) } });
      throw new Error(`Unexpected upstream ${url}`);
    }));
    const collected = await independentCollectableFeeds().find(definition => definition.id === `${regionalSource(rosario)}:${rosario.id}`)!.collect();
    expect(collected.stations?.map(station => station.id)).toEqual(['mibicitubici_ar_rosario:97']);
    expect(collected.vehicles.map(vehicle => vehicle.station_id)).toEqual(['mibicitubici_ar_rosario:97', 'mibicitubici_ar_rosario:97']);
  });

  it('has e-bikes alone where every bike has a motor its feed\'s types leave out, as LastenVelo Freiburg\'s', async () => {
    const freiburg = REGIONAL_BIKE_SYSTEMS.find(system => system.id === 'lastenvelo_de_freiburg')!;
    expect(freiburg).toMatchObject({ motorisedBikes: true, listsDockedBikes: true });
    const root = freiburg.discoveryUrl.replace(/gbfs$/, '');
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === freiburg.discoveryUrl) return response({ version: '3.0', data: { feeds: ['station_information', 'station_status',
        'vehicle_types'].map(name => ({ name, url: `${root}${name}` })) } });
      if (url === `${root}vehicle_types`) return response({ version: '3.0', last_updated: seconds(), data: { vehicle_types: [
        { vehicle_type_id: 'motor', name: [{ text: '4-rädrig - mit Motor', language: 'de' }], form_factor: 'cargo_bicycle', propulsion_type: 'human' }] } });
      if (url === `${root}station_information`) return response({ version: '3.0', last_updated: seconds(), data: { stations: [
        { station_id: 'vauban', name: [{ text: 'Vauban', language: 'de' }], lat: 47.977, lon: 7.825 }] } });
      if (url === `${root}station_status`) return response({ version: '3.0', last_updated: seconds(), data: { stations: [
        { station_id: 'vauban', is_installed: true, is_renting: true, is_returning: true, num_vehicles_available: 1,
          vehicle_types_available: [{ vehicle_type_id: 'motor', count: 1 }] }] } });
      throw new Error(`Unexpected upstream ${url}`);
    }));
    const collected = await independentCollectableFeeds().find(definition => definition.id === `${regionalSource(freiburg)}:${freiburg.id}`)!.collect();
    expect(collected.vehicles.map(({ vehicle_type, cargo, station_id }) => [vehicle_type, cargo, station_id])).toEqual([
      ['ebike', true, 'lastenvelo_de_freiburg:vauban']]);
  });

  it('is closed in its winter break while it has no bike, as Trondheim\'s, whose stations say they rent all winter', async () => {
    const trondheim = REGIONAL_BIKE_SYSTEMS.find(system => system.id === 'trondheim_bysykkel_no_trondheim')!;
    expect(trondheim).toMatchObject({ country: 'NO', bikesOnly: true, dockedBikes: true, seasonal: { from: '12-01', until: 'spring' } });
    const root = trondheim.discoveryUrl.replace(/gbfs\.json$/, '');
    let bikes = 0;
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === trondheim.discoveryUrl) return response({ version: '2.3', data: { nb: { feeds: ['station_information', 'station_status']
        .map(name => ({ name, url: `${root}${name}.json` })) } } });
      if (url === `${root}station_information.json`) return response({ version: '2.3', last_updated: seconds(), data: { stations: [
        { station_id: '85', name: 'Dokkparken', lat: 63.434377, lon: 10.410282, capacity: 24 }] } });
      if (url === `${root}station_status.json`) return response({ version: '2.3', last_updated: seconds(), data: { stations: [
        { station_id: '85', is_installed: true, is_renting: true, is_returning: true, num_bikes_available: bikes, num_docks_available: 24 }] } });
      throw new Error(`Unexpected upstream ${url}`);
    }));
    const renting = async (day: string) => {
      vi.useFakeTimers({ now: new Date(day), toFake: ['Date'] });
      vi.resetModules();
      const { independentCollectableFeeds: feeds } = await import('./scooterFeeds');
      return (await feeds().find(definition => definition.id === `${regionalSource(trondheim)}:${trondheim.id}`)!.collect()).stations!
        .map(station => station.renting);
    };
    try {
      expect(await renting('2026-12-23T12:00:00Z')).toEqual([false]);
      // Out of bikes on a day of its season, a station is empty, not closed; and a share with bikes out is open.
      expect(await renting('2026-10-23T12:00:00Z')).toEqual([true]);
      bikes = 3;
      expect(await renting('2026-12-24T12:00:00Z')).toEqual([true]);
    } finally {
      vi.useRealTimers();
    }
  });

  it('reads Hamilton\'s by its server\'s slow clock, with its untyped bikes locked away from the stations', async () => {
    const hamilton = REGIONAL_BIKE_SYSTEMS.find(system => system.id === 'sobi_hamilton_ca_hamilton')!;
    expect(hamilton).toMatchObject({ country: 'CA', bikesOnly: true, dockedBikes: true, untypedFreeBikes: true });
    const root = hamilton.discoveryUrl.replace(/gbfs\.json$/, '');
    const slow = seconds() - 34 * 60;
    const documents: Record<string, unknown> = {
      gbfs: { en: { feeds: ['station_information', 'station_status', 'free_bike_status'].map(name => ({ name, url: `${root}${name}.json` })) } },
      station_information: { stations: [{ station_id: 'hub_435', name: 'Gore Park', lat: 43.25632, lon: -79.86867 }] },
      station_status: { stations: [{ station_id: 'hub_435', num_bikes_available: 2, num_docks_available: 12, is_installed: 1, is_renting: 1, is_returning: 1 }] },
      free_bike_status: { bikes: [{ bike_id: 'bike_3194', lat: 43.24822, lon: -79.89253, is_reserved: 0, is_disabled: 0 }] },
    };
    vi.stubGlobal('fetch', vi.fn(async (url: string) => new Response(
      JSON.stringify({ last_updated: slow - 60, ttl: 60, data: documents[url.slice(root.length).replace('.json', '')] }),
      { headers: { date: new Date(slow * 1000).toUTCString() } })));
    const collected = await independentCollectableFeeds()
      .find(definition => definition.id === `${regionalSource(hamilton)}:${hamilton.id}`)!.collect();
    expect(collected.vehicles.map(vehicle => [vehicle.vehicle_type, vehicle.station_id])).toEqual([
      ['bike', undefined], ['bike', 'sobi_hamilton_ca_hamilton:hub_435'], ['bike', 'sobi_hamilton_ca_hamilton:hub_435']]);
  });

  it('reads Long Beach\'s the same way, its server\'s clock being as slow, and gives its bikes the price its site lists', async () => {
    const share = REGIONAL_BIKE_SYSTEMS.find(system => system.id === 'long_beach_bike_share_us_long_beach')!;
    expect(share).toMatchObject({ country: 'US', city: 'Long Beach', bikesOnly: true, dockedBikes: true, untypedFreeBikes: true });
    const slow = seconds() - 33 * 60;
    const documents: Record<string, unknown> = {
      // The feed names its files by http, which are read by https.
      gbfs: { en: { feeds: ['station_information', 'station_status', 'free_bike_status']
        .map(name => ({ name, url: `http://www.longbeachbikeshare.com/opendata/${name}.json` })) } },
      station_information: { stations: [{ station_id: 'hub_1229', name: 'Aquarium of the Pacific', lat: 33.763152, lon: -118.196256 }] },
      station_status: { stations: [{ station_id: 'hub_1229', num_bikes_available: 1, num_docks_available: 11, is_installed: 1, is_renting: 1, is_returning: 1 }] },
      free_bike_status: { bikes: [{ bike_id: 'bike_38221', name: '4057', lat: 33.78699, lon: -118.138068, is_reserved: 0, is_disabled: 0 }] },
    };
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      expect(url).toMatch(/^https:\/\/www\.longbeachbikeshare\.com\/opendata\//);
      return new Response(JSON.stringify({ last_updated: slow - 60, ttl: 180, data: documents[url.replace(/^.*\/|\.json$/g, '')] }),
        { headers: { date: new Date(slow * 1000).toUTCString() } });
    }));
    const collected = await independentCollectableFeeds().find(definition => definition.id === `${regionalSource(share)}:${share.id}`)!.collect();
    expect(collected.vehicles.map(vehicle => [vehicle.vehicle_type, vehicle.station_id, vehicle.pricing?.minute_fee_minor_units])).toEqual([
      ['bike', undefined, 12], ['bike', 'long_beach_bike_share_us_long_beach:hub_1229', 12]]);
  });

  it('keeps its stations in a town inside its areas that has an outline and only other operators\' scooters', () => {
    const share = (id: string) => REGIONAL_BIKE_SYSTEMS.find(system => system.id === id)!;
    // V'lille's in Villeneuve-d'Ascq, Tourcoing, Croix, Wasquehal and Hem; Metro Bike Share's in Santa Monica.
    for (const [id, lat, lng, town] of [
      ['vlille_fr_lille', 50.619602, 3.13197, "fr:Villeneuve-d'Ascq"], ['vlille_fr_lille', 50.716907, 3.167436, 'fr:Tourcoing'],
      ['vlille_fr_lille', 50.679123, 3.155906, 'fr:Croix'], ['vlille_fr_lille', 50.669917, 3.13075, 'fr:Wasquehal'],
      ['vlille_fr_lille', 50.670865, 3.198875, 'fr:Hem'],
      ['metro_bike_share_us_los_angeles', 34.0141, -118.4914, 'us:ca:Santa Monica'],
    ] as const) {
      const country = share(id).country;
      expect(outlinedTown(REGIONAL_SCOOTER_CITIES.filter(city => city.country === country), lat, lng)?.id).toBe(town);
      expect(systemServesPoint(share(id), lat, lng), town).toBe(true);
    }
    // Outside its areas a station is still another place's: a depot, or 0° 0°.
    expect(systemServesPoint(share('vlille_fr_lille'), 0, 0)).toBe(false);
  });

  it('keeps the stations its operator has in the town\'s other districts and suburbs', () => {
    const systems = [...REGIONAL_BIKE_SYSTEMS, ...REGIONAL_SCOOTER_SYSTEMS];
    // Each stood past its town's box until 22 December 2026, in its own feed that night, and was not on the map.
    for (const [id, lat, lng, place] of [
      ['lyft_us_chicago', 41.7415, -87.6584, 'Loomis Blvd & 84th St'], ['lyft_us_chicago', 41.6485, -87.5461, 'Hegewisch'],
      ['lyft_us_chicago', 41.9489, -87.8068, 'Harlem Ave & Grace St'], ['lyft_us_chicago', 42.0483, -87.6982, 'Evanston'],
      ['lyft_us_washington', 38.9523, -77.3615, 'Reston'], ['lyft_us_washington', 38.9013, -77.2614, 'Vienna'],
      ['lyft_us_washington', 38.8997, -77.1888, 'West Falls Church'], ['lyft_us_washington', 39.0003, -76.878, 'Greenbelt'],
      ['lime_ca_mississauga', 43.7155, -79.6498, 'Malton'], ['dott_ae_dubai', 24.961, 55.15, 'Expo City'],
      ['beryl_gb_brighton', 50.8676, -0.0879, 'University of Sussex'], ['beryl_gb_plymouth', 50.4274, -4.1122, 'George Park and Ride'],
      ['nextbike_fr_ae', 48.5289, 7.7328, "Campus d'Illkirch"], ['nextbike_de_df', 48.0693, 7.8828, 'Denzlingen'],
      ['nextbike_de_dx', 50.9698, 13.8628, 'Heidenau'], ['nextbike_si_cc', 46.0526, 14.4201, 'Dobrova'],
      ['nextbike_es_bs', 41.2673, 2.0199, 'La Vela'], ['hellocycling_jp_japan', 34.5627, 135.7163, 'Kanmaki'],
    ] as const) {
      expect(systemServesPoint(systems.find(system => system.id === id)!, lat, lng), `${id}, ${place}`).toBe(true);
    }
  });

  it('keeps the stations past the boxes of the 22nd, in towns of their own or in the town they are of', () => {
    const systems = [...REGIONAL_BIKE_SYSTEMS, ...REGIONAL_SCOOTER_SYSTEMS];
    const town = (id: string, name: string) => {
      const system = systems.find(each => each.id === id)!;
      return { system, areas: serviceAreas(system).filter(area => area.city === name) };
    };
    // Each in its own feed on the morning of 22 December 2026, and past every box of its scheme before.
    for (const [id, name, lat, lng, place] of [
      ['bluebike_be_belgium', 'Evergem', 51.1755, 3.7888, 'Ertvelde'], ['bluebike_be_belgium', 'Knokke-Heist', 51.3402, 3.2845, 'Knokke Station'],
      ['bluebike_be_belgium', 'Brugge', 51.3298, 3.1839, 'Zeebrugge-Strand'], ['bluebike_be_belgium', 'Deinze', 51.0642, 3.5756, 'Landegem'],
      ['bluebike_be_belgium', 'Aalter', 51.0838, 3.488, 'Bellem'], ['donkey_be_antwerp', 'Beveren', 51.2881, 4.1867, 'Kieldrecht'],
      ['donkey_be_antwerp', 'Puurs-Sint-Amands', 51.077, 4.2836, 'Puurs Station'], ['donkey_nl_leiden', 'Krimpenerwaard', 51.9505, 4.8493, 'Schoonhoven'],
      ['donkey_nl_leiden', 'Alphen aan den Rijn', 52.1254, 4.6571, 'the station'], ['donkey_nl_amsterdam', 'Zaandam', 52.4576, 4.8053, 'Koog aan de Zaan'],
      ['nextbike_de_um', 'Wesenberg', 53.2865, 12.9628, 'Bahnhof'], ['nextbike_at_la', 'Baden', 48.0046, 16.2429, 'Bahnhof'],
      ['nextbike_be_hf', 'Halle', 50.7508, 4.2582, 'Buizingen'], ['mevo_pl_gdansk', 'Puck', 54.7207, 18.4115, 'PUC003'],
      ['nextbike_de_ur', 'Usedom', 54.1388, 13.7741, 'Peenemünde'], ['callabike_de_germany', 'Magdeburg', 52.1302, 11.6248, 'Hauptbahnhof'],
      ['hellocycling_jp_japan', 'Sakaide', 34.3168, 133.8601, '坂出市役所'], ['hellocycling_jp_japan', 'Yamaguchi', 34.1025, 131.3927, '小郡'],
      ['docomo_jp_japan', 'Onna', 26.5119, 127.8689, '瀬良垣'],
    ] as const) {
      const { system, areas } = town(id, name);
      expect(systemServesPoint(system, lat, lng), `${id}, ${place}`).toBe(true);
      expect(areas.some(({ bounds }) => lat >= bounds.south && lat <= bounds.north && lng >= bounds.west && lng <= bounds.east),
        `${place} in ${name}`).toBe(true);
    }
  });

  it('counts the bikes at the stations of three towns new on the 22nd in those towns', async () => {
    // Blue-bike's and docomo's stations count their bikes; nextbike lists each, docked at its station.
    for (const [id, city, lat, lng, listed] of [['bluebike_be_belgium', 'be:Evergem', 51.1106, 3.6992, false],
      ['docomo_jp_japan', 'jp:Onna', 26.5119, 127.8689, false], ['nextbike_hr_gt', 'hr:Klis', 43.5605, 16.5224, true]] as const) {
      const system = REGIONAL_BIKE_SYSTEMS.find(each => each.id === id)!;
      const root = new URL('.', system.discoveryUrl).href;
      const files = ['station_information', 'station_status', ...(listed ? ['free_bike_status', 'vehicle_types'] : [])];
      const data: Record<string, unknown> = {
        station_information: { stations: [{ station_id: '1', name: 'The station', lat, lon: lng }] },
        station_status: { stations: [{ station_id: '1', is_installed: true, is_renting: true, is_returning: true, num_bikes_available: 3 }] },
        vehicle_types: { vehicle_types: [{ vehicle_type_id: '150', form_factor: 'bicycle', propulsion_type: 'human' }] },
        free_bike_status: { bikes: ['a', 'b', 'c'].map(bike => ({ bike_id: bike, lat, lon: lng, is_reserved: false, is_disabled: false,
          vehicle_type_id: '150', station_id: '1' })) },
      };
      vi.stubGlobal('fetch', vi.fn(async (url: string) => {
        if (url === system.discoveryUrl) return response({ version: '2.3', data: { en: { feeds: files.map(name => ({ name, url: `${root}${name}.json` })) } } });
        const name = files.find(file => url === `${root}${file}.json`);
        if (!name) throw new Error(`Unexpected upstream ${url}`);
        return response({ version: '2.3', last_updated: seconds(), data: data[name] });
      }));
      const source = `${regionalSource(system)}:${system.id}`;
      const collected = await independentCollectableFeeds().find(definition => definition.id === source)!.collect();
      const record: FeedSnapshot = { id: source, source: regionalSource(system), provider: system.provider,
        coverage: serviceAreas(system).map(area => area.bounds), vehicles: collected.vehicles, stations: collected.stations,
        observedAt: collected.observedAt!, attemptedAt: Date.now(), stale: false, failed: false, skipped: false };
      const towns = buildCityOverview([record], Date.now()).cities.filter(each => Object.keys(each.bikes ?? {}).length);
      expect(towns.map(each => [each.id, each.bikes]), id).toEqual([[city, { [system.provider]: 3 }]]);
    }
  });

  it('is collected as a bike at its station for each its station status counts, with its stations', async () => {
    stub('lyft');
    const collected = await collect();
    expect(collected.vehicles.map(vehicle => [vehicle.vehicle_id, vehicle.vehicle_type, vehicle.station_id])).toEqual([
      ['lyft_us_new_york:station:times-sq:bike:1', 'bike', 'lyft_us_new_york:times-sq'],
      ['lyft_us_new_york:station:times-sq:bike:2', 'bike', 'lyft_us_new_york:times-sq'],
      ['lyft_us_new_york:station:times-sq:bike:3', 'bike', 'lyft_us_new_york:times-sq'],
      ['lyft_us_new_york:station:times-sq:ebike:1', 'ebike', 'lyft_us_new_york:times-sq'],
      ['lyft_us_new_york:station:times-sq:ebike:2', 'ebike', 'lyft_us_new_york:times-sq']]);
    expect(collected.vehicles[0]).toMatchObject({ provider: 'lyft', lat: 40.7551, lng: -73.9866, battery: null,
      rental_uris: { ios: link, android: link, web: null } });
    // The station's links, made safe once for its five bikes.
    expect(new Set(collected.vehicles.map(vehicle => vehicle.rental_uris)).size).toBe(1);
    // The dock not installed is not on the street; the closed one is, grey.
    expect(collected.stations?.map(station => [station.id, station.name, station.renting, station.docks])).toEqual([
      ['lyft_us_new_york:times-sq', 'Broadway & W 41 St', true, 35], ['lyft_us_new_york:closed', 'W 42 St & 8 Ave', false, 0]]);

    const record: FeedSnapshot = { id: feedId, source: regionalSource(citiBike), provider: 'lyft',
      coverage: serviceAreas(citiBike).map(area => area.bounds), vehicles: collected.vehicles, stations: collected.stations,
      observedAt: collected.observedAt!, attemptedAt: Date.now(), stale: false, failed: false, skipped: false };
    const cached: MobilitySnapshot = { version: 1, updatedAt: Date.now(), feeds: [record], overview: buildCityOverview([record], Date.now()) };
    const bounds = { south: 40.75, west: -73.995, north: 40.76, east: -73.98 };
    const answer = querySnapshot(cached, { bounds, minBattery: 0, vehicleKinds: new Set(['bike'] as const) }, 17, Date.now());
    expect(answer.stations?.map(({ id, bikes, ebikes, renting }) => [id, bikes, ebikes, renting])).toEqual([
      ['lyft_us_new_york:times-sq', 5, 2, true], ['lyft_us_new_york:closed', 0, 0, false]]);
    // A docked share's stations say so, their signs drawn from zoom 16.
    expect(answer.stations?.every(station => station.docked_share === true)).toBe(true);
    // Asked for scooters alone, none.
    const scooters = querySnapshot(cached, { bounds, minBattery: 0 }, 17, Date.now());
    expect([scooters.vehicles.length, scooters.stations]).toEqual([0, undefined]);
  });

  it('reads a share with no vehicle feed nor types, as Vélib\'s, by its two kinds', async () => {
    stub('velib');
    const collected = await collect();
    const kinds = collected.vehicles.map(vehicle => vehicle.vehicle_type);
    expect([kinds.length, kinds.filter(kind => kind === 'ebike').length]).toEqual([18, 6]);
    expect(collected.vehicles[0]).toMatchObject({ vehicle_id: 'lyft_us_new_york:station:213688169:bike:1',
      station_id: 'lyft_us_new_york:213688169' });
    expect(collected.stations?.map(station => [station.id, station.name, station.docks])).toEqual([
      ['lyft_us_new_york:213688169', 'Benjamin Godard - Victor Hugo', 17]]);
  });

  it('fails, rather than show no bike, when its station status is out of date', async () => {
    stub('lyft', 3600);
    await expect(collect()).rejects.toThrow();
    upstreamJsonCache.clear();
    stub('velib', 3600);
    await expect(collect()).rejects.toThrow();
  });
});
