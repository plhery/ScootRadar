import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { collectSnapshotFeed } from '../../server/collectFeed';
import { NS_OVFIETS_URL, NsOvFietsClient, NsOvFietsEmptyError, nsOvFietsStations, validateNsOvFiets } from './nsOvFiets';
import { REGIONAL_BIKE_SYSTEMS } from './regionalScooterSystems';
import { bikeCollectableFeed, nsOvFietsClient } from './scooterFeeds';
import { buildCityOverview, querySnapshot, type FeedSnapshot, type MobilitySnapshot } from './scooterSnapshots';
import { sourceShapeErrors } from './sourceShape';
import { upstreamJsonCache } from './upstreamJsonCache';

// NS's list in the shape its Places API gives it, trimmed to the fields read and a few others: Utrecht Centraal's three
// locations, with counts of the test's own, a fourth with no count, which openOV leaves out too, Utrecht Centraal
// Jaarbeursplein again, and Utrecht Overvecht with a dot in its code.
const location = (code: string, description: string, lat: number, lng: number, rentalBikes?: string) => ({
  name: `UT - OV-fiets - ${description}`, description, stationCode: 'UT', lat, lng, open: 'Yes',
  openingHours: [{ dayOfWeek: 1, startTime: '00:00', endTime: '24:00', closesNextDay: true }],
  extra: { serviceType: 'Bemenst', ...(rentalBikes !== undefined ? { rentalBikes } : {}), locationCode: code, type: 'OV_FIETS' },
});
const LISTED = { links: {}, meta: {}, payload: [{
  type: 'stationfacility', name: 'OV-fiets', identifiers: ['ovfiets'],
  locations: [
    location('ut016', 'Utrecht Centraal Jaarbeursplein', 52.08895, 5.10756, '12'),
    location('ut020', 'Utrecht Centraal Stationsplein', 52.090746, 5.110702, '4'),
    location('ut021', 'Utrecht Centraal Knoop', 52.087374, 5.109469, '0'),
    location('ut904', 'Utrecht P+R Papendorp', 52.0743, 5.0819),
    location('ut016', 'Utrecht Centraal Jaarbeursplein', 52.08895, 5.10756, '12'),
    location('uto.002', 'Utrecht Overvecht', 52.109965, 5.123593, '7'),
  ],
}] };
// What it answered on 15 and 16 December 2026, for the country and for one station.
const EMPTY = { links: {}, payload: [], meta: {} };
const KEY = 'test-subscription-key';

describe('NS\'s list of OV-fiets locations', () => {
  it('is read as openOV writes it: by its code, named by its description, its bikes its count, each once', () => {
    const { information, status } = nsOvFietsStations(LISTED);
    expect(information.data.stations).toEqual([
      { station_id: 'ut016', name: 'Utrecht Centraal Jaarbeursplein', lat: 52.08895, lon: 5.10756 },
      { station_id: 'ut020', name: 'Utrecht Centraal Stationsplein', lat: 52.090746, lon: 5.110702 },
      { station_id: 'ut021', name: 'Utrecht Centraal Knoop', lat: 52.087374, lon: 5.109469 },
      { station_id: 'uto_002', name: 'Utrecht Overvecht', lat: 52.109965, lon: 5.123593 },
    ]);
    // No empty docks: NS gives none.
    expect(status.data.stations.map(station => [station.station_id, station.num_bikes_available, station.is_renting, 'num_docks_available' in station]))
      .toEqual([['ut016', 12, true, false], ['ut020', 4, true, false], ['ut021', 0, true, false], ['uto_002', 7, true, false]]);
  });

  it('rents nothing at a location that says it is closed, and holds e-bikes at one called OV-ebike', () => {
    const at = (code: string, description: string, open?: string) => ({ ...location(code, description, 52, 5, '21'), open });
    const { status } = nsOvFietsStations({ payload: [{ locations: [at('a', 'Utrecht Centraal Knoop', 'No'), at('b', 'Zwolle', 'Unknown'),
      at('c', 'Assen'), at('gn004', 'OV-ebike Groningen', 'Yes')] }] });
    // Its bikes go back all the same: a place shut for the night isn't one without a dock.
    expect(status.data.stations.map(station => [station.station_id, station.is_renting, station.is_returning, station.num_bikes_available_types]))
      .toEqual([['a', false, true, undefined], ['b', true, true, undefined], ['c', true, true, undefined],
        ['gn004', true, true, [{ mechanical: 0 }, { ebike: 21 }]]]);
  });

  it('is no data when it lists no location, and a change of shape, counted, when it can\'t be read', () => {
    const before = sourceShapeErrors().get('ns-ovfiets');
    expect(before).toBe(0);
    expect(() => validateNsOvFiets(LISTED)).not.toThrow();
    expect(() => validateNsOvFiets(EMPTY)).toThrow(NsOvFietsEmptyError);
    expect(() => validateNsOvFiets({ payload: [{ name: 'OV-fiets', locations: [] }] })).toThrow(NsOvFietsEmptyError);
    expect(sourceShapeErrors().get('ns-ovfiets')).toBe(0);
    expect(() => validateNsOvFiets([])).toThrow('ns-ovfiets: location list is missing');
    expect(() => validateNsOvFiets({ payload: [{ name: 'OV-fiets' }] })).toThrow('ns-ovfiets: facility without locations');
    expect(() => validateNsOvFiets({ payload: [{ locations: [{ name: 'OV-fiets', lat: 52, lng: 5 }] }] }))
      .toThrow('ns-ovfiets: no location has a code, a place and its bikes');
    expect(sourceShapeErrors().get('ns-ovfiets')).toBe(3);
  });

  it('is asked for at most once a minute, with the key in its header and nowhere else', async () => {
    let now = 1_000_000;
    const answers = [EMPTY, LISTED, LISTED];
    const fetch = vi.fn<(url: string, init?: RequestInit) => Promise<Response>>(async () => new Response(JSON.stringify(answers.shift())));
    const client = new NsOvFietsClient({ key: () => KEY, fetch: fetch as typeof globalThis.fetch, now: () => now });
    await expect(client.read()).rejects.toThrow(NsOvFietsEmptyError);
    // An empty answer is the answer for a minute, as a list is: NS is not asked again for it.
    now += 59_000;
    await expect(client.read()).rejects.toThrow(NsOvFietsEmptyError);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][0]).toBe(NS_OVFIETS_URL);
    expect(fetch.mock.calls[0][1]?.headers).toMatchObject({ 'Ocp-Apim-Subscription-Key': KEY });
    now += 1_000;
    const reading = await client.read();
    expect(reading.readAt).toBe(now);
    now += 30_000;
    expect(await client.read()).toBe(reading);
    expect([fetch.mock.calls.length, client.requests]).toEqual([2, 2]);

    // A refused key fails, and its message is the status alone.
    const refused = new NsOvFietsClient({ key: () => KEY, now: () => now,
      fetch: (async () => new Response('{"statusCode":401,"message":"Access denied due to invalid subscription key."}', { status: 401 })) as typeof globalThis.fetch });
    await expect(refused.read()).rejects.toThrow('NS answered HTTP 401');
    expect(new NsOvFietsClient({ key: () => undefined }).keyed).toBe(false);
  });
});

// OV-fiets as its catalog entry has it: NS's list first, openOV's copy of NS's data when NS lists nothing.
const ovFiets = REGIONAL_BIKE_SYSTEMS.find(system => system.id === 'ns_ov_fiets')!;
const OPENOV = 'https://gbfs.openov.nl/ovfiets/';
const seconds = () => Math.floor(Date.now() / 1000);

describe('OV-fiets', () => {
  let ns: object | number;
  let openOvAge: number;
  const requests = { ns: 0, openOv: 0 };
  const fetch = vi.fn(async (url: string) => {
    if (url === NS_OVFIETS_URL) {
      requests.ns++;
      return typeof ns === 'number' ? new Response('', { status: ns }) : new Response(JSON.stringify(ns));
    }
    requests.openOv++;
    // As openOV writes it: GBFS 1.0, its feeds listed over http, its time as last_update.
    if (url === ovFiets.discoveryUrl) return new Response(JSON.stringify({ last_update: seconds(), ttl: 3660, data: { nl: { feeds:
      ['system_information', 'station_information', 'station_status'].map(name => ({ name, url: `http://gbfs.openov.nl/ovfiets/${name}.json` })) } } }));
    if (url === `${OPENOV}station_information.json`) return new Response(JSON.stringify({ last_update: seconds() - openOvAge, ttl: 3660,
      data: { stations: [{ station_id: 'ut016', region_id: 'ut016', name: 'Utrecht Centraal Jaarbeursplein', lat: 52.08895, lon: 5.10756,
        rental_methods: ['TRANSITCARD'] }] } }));
    if (url === `${OPENOV}station_status.json`) return new Response(JSON.stringify({ last_update: seconds() - openOvAge, ttl: 60,
      data: { stations: [{ station_id: 'ut016', num_bikes_available: 2, num_docks_available: 1, is_installed: 1, is_renting: 1,
        is_returning: 1, last_reported: seconds() - openOvAge }] } }));
    throw new Error(`Unexpected upstream ${url}`);
  });
  const collect = () => bikeCollectableFeed(ovFiets).collect();
  const stations = (collected: Awaited<ReturnType<typeof collect>>) =>
    collected.stations?.map(station => [station.id, station.name, station.docks]);
  const warnings = () => (console.warn as unknown as { mock: { calls: unknown[][] } }).mock.calls.map(call => String(call[0]));

  beforeEach(() => {
    upstreamJsonCache.clear();
    nsOvFietsClient.clear();
    requests.ns = 0;
    requests.openOv = 0;
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(Date.parse('2026-12-16T00:00:00Z'));
    vi.stubGlobal('fetch', fetch);
    vi.stubEnv('NS_API_KEY', KEY);
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  });
  afterEach(() => {
    upstreamJsonCache.clear();
    nsOvFietsClient.clear();
    vi.useRealTimers();
    vi.unstubAllGlobals();
    vi.unstubAllEnvs();
    vi.restoreAllMocks();
  });

  it('is read from NS and openOV, NS\'s list first', () => {
    expect(ovFiets).toMatchObject({ provider: 'ovfiets', nsOvFiets: true, dockedBikes: true, bikesOnly: true,
      discoveryUrl: 'https://gbfs.openov.nl/ovfiets/gbfs.json' });
  });

  it('changes nothing while NS lists nothing and openOV\'s copy stands still: the feed fails with openOV\'s error, as before', async () => {
    ns = EMPTY;
    // openOV's copy as it stood from 11:21 UTC on 14 December 2026.
    openOvAge = 36 * 3600;
    vi.stubEnv('NS_API_KEY', '');
    const without = await collect().then(() => undefined, (error: Error) => error.message);
    expect(requests.ns).toBe(0);
    vi.stubEnv('NS_API_KEY', KEY);
    upstreamJsonCache.clear();
    const withNs = await collect().then(() => undefined, (error: Error) => error.message);
    expect(requests.ns).toBe(1);
    expect(withNs).toBe(without);
    expect(withNs).toBe('Status timestamp is missing or out of date');

    // So the map says OV-fiets isn't sharing data, with no station and no bike.
    let record: FeedSnapshot | undefined;
    await collectSnapshotFeed(bikeCollectableFeed(ovFiets), undefined, published => { record = published; });
    expect(record).toMatchObject({ id: 'netherlands:ns_ov_fiets', failed: true, vehicles: [], observedAt: 0 });
    expect(record?.stations).toBeUndefined();
    const snapshot: MobilitySnapshot = { version: 1, updatedAt: Date.now(), feeds: [record!], overview: buildCityOverview([record!], Date.now()) };
    const utrecht = { south: 52.08, west: 5.10, north: 52.10, east: 5.12 };
    const answer = querySnapshot(snapshot, { bounds: utrecht, minBattery: 0, vehicleKinds: new Set(['bike'] as const) }, 16, Date.now());
    expect([answer.vehicles, answer.stations ?? [], answer.meta.failedSources]).toEqual([[], [], ['netherlands:ns_ov_fiets']]);
    // NS's state is logged once, with no key.
    expect(warnings().filter(line => line.includes('ns_ovfiets_state'))).toEqual(['{"event":"ns_ovfiets_state","state":"empty"}']);
    expect(warnings().some(line => line.includes(KEY))).toBe(false);
  });

  it('is NS\'s list while it lists locations, as of when NS answered, and openOV\'s copy is not read', async () => {
    ns = LISTED;
    openOvAge = 30;
    const collected = await collect();
    expect(requests).toEqual({ ns: 1, openOv: 0 });
    expect(collected.observedAt).toBe(Date.now());
    expect(stations(collected)).toEqual([
      ['ns_ov_fiets:ut016', 'Utrecht Centraal Jaarbeursplein', undefined], ['ns_ov_fiets:ut020', 'Utrecht Centraal Stationsplein', undefined],
      ['ns_ov_fiets:ut021', 'Utrecht Centraal Knoop', undefined], ['ns_ov_fiets:uto_002', 'Utrecht Overvecht', undefined]]);
    expect(collected.vehicles.filter(vehicle => vehicle.station_id === 'ns_ov_fiets:ut016')).toHaveLength(12);
    expect(collected.vehicles).toHaveLength(23);
    expect(warnings()).toEqual(['{"event":"ns_ovfiets_state","state":"listing","stations":4}']);

    // Collected again within the minute, NS's answer is the one it gave; a minute on, NS is asked again.
    vi.setSystemTime(Date.now() + 59_000);
    expect((await collect()).observedAt).toBe(Date.now() - 59_000);
    expect(requests.ns).toBe(1);
    vi.setSystemTime(Date.now() + 1_000);
    expect((await collect()).observedAt).toBe(Date.now());
    expect(requests).toEqual({ ns: 2, openOv: 0 });
  });

  it('is openOV\'s copy when NS lists nothing, can\'t be read, or lists nothing in the Netherlands', async () => {
    openOvAge = 30;
    for (const answer of [EMPTY, 401, { payload: [{ locations: [location('xx001', 'Nowhere', 0, 0, '9')] }] }]) {
      upstreamJsonCache.clear();
      nsOvFietsClient.clear();
      ns = answer;
      const collected = await collect();
      expect(stations(collected)).toEqual([['ns_ov_fiets:ut016', 'Utrecht Centraal Jaarbeursplein', 1]]);
      expect(collected.vehicles).toHaveLength(2);
      expect(collected.observedAt).toBe((seconds() - 30) * 1000);
    }
    expect(warnings().filter(line => line.includes('ns_ovfiets_state'))).toEqual([
      '{"event":"ns_ovfiets_state","state":"empty"}', '{"event":"ns_ovfiets_state","state":"failed","error":"NS answered HTTP 401"}',
      '{"event":"ns_ovfiets_state","state":"empty","listed":1}']);
  });

  it('is openOV\'s copy alone where there is no key, as on the website', async () => {
    vi.stubEnv('NS_API_KEY', '');
    ns = LISTED;
    openOvAge = 30;
    expect(stations(await collect())).toEqual([['ns_ov_fiets:ut016', 'Utrecht Centraal Jaarbeursplein', 1]]);
    expect(requests.ns).toBe(0);
  });
});
