import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { REGIONAL_BIKE_SYSTEMS } from './regionalScooterSystems';
import { bikeCollectableFeed } from './scooterFeeds';
import { sourceShapeErrors } from './sourceShape';
import { stadtradStations, stadtradTime, validateStadtradStations } from './stadtradStations';
import { upstreamJsonCache } from './upstreamJsonCache';
// Seven of StadtRAD's stations as Hamburg's SensorThings API listed them at 00:32 UTC on 23 December 2026: Tiefstack (12
// bikes), Dammtor (12, placed at 0, 0), Christuskirche (3, and no cargo bike since 14 December), Lattenkamp (10 and a
// cargo bike), Dockville (a festival's, 1 since August), Fischbek (8, its place not written as GeoJSON) and
// Winterlindenweg (12, the last to move).
import fixture from './stadtradStations.fixture.json';

const MOVED = Date.parse('2026-12-23T00:31:02Z');
const shapeErrors = () => sourceShapeErrors().get('stadtrad-stations') ?? 0;

describe('Hamburg\'s StadtRAD stations', () => {
  it('are a docked share\'s station feeds, a station\'s bikes and cargo bikes together, as of the last count to move', () => {
    const { information, status } = stadtradStations(fixture);
    expect(information.data.stations[0]).toEqual({ station_id: '8039', name: 'S Tiefstack / Ausschläger Allee', lat: 53.5306, lon: 10.06528 });
    expect(information.data.stations.find(station => station.station_id === '16402')).toMatchObject({ lat: 53.47416, lon: 9.81811 });
    expect(information.data.stations).toHaveLength(7);
    expect(status.data.stations.find(station => station.station_id === '84')).toEqual({
      station_id: '84', is_installed: true, is_renting: true, is_returning: true, num_bikes_available: 11,
      vehicle_types_available: [{ vehicle_type_id: 'bike', count: 10 }, { vehicle_type_id: 'cargo', count: 1 }] });
    expect(status.last_updated).toBe(MOVED / 1000);
    expect(stadtradTime({ value: [] })).toEqual({});
  });

  it('are closed when no count of theirs has moved for a week, and open while one of them has', () => {
    const { status } = stadtradStations(fixture);
    expect(status.data.stations.filter(station => !station.is_renting).map(station => station.station_id)).toEqual(['16212']);
    // Christuskirche's cargo count is nine days old, its bikes' an hour and a half.
    expect(status.data.stations.find(station => station.station_id === '14')).toMatchObject({ is_renting: true, num_bikes_available: 3 });
  });

  it('are as of now in a quiet night, for an hour after the last count to move, and by day as of that count', () => {
    const at = (time: string) => Date.parse(time) / 1000;
    // Hamburg's 02:31 and 02:32, an hour after the last one.
    expect(stadtradTime(fixture, MOVED + 60 * 60_000)).toEqual({ last_updated: at('2026-12-23T01:31:02Z') });
    expect(stadtradTime(fixture, MOVED + 61 * 60_000)).toEqual({ last_updated: at('2026-12-23T00:31:02Z') });
    // Before one in the morning, and from six on.
    const moved = (time: string) => ({ value: fixture.value.map(stream => ({ ...stream, Observations: [{ result: 3, phenomenonTime: time }] })) });
    expect(stadtradTime(moved('2026-12-22T23:30:00Z'), Date.parse('2026-12-22T23:59:00Z'))).toEqual({ last_updated: at('2026-12-22T23:30:00Z') });
    expect(stadtradTime(moved('2026-12-23T04:30:00Z'), Date.parse('2026-12-23T04:59:00Z'))).toEqual({ last_updated: at('2026-12-23T04:59:00Z') });
    expect(stadtradTime(moved('2026-12-23T04:30:00Z'), Date.parse('2026-12-23T05:00:00Z'))).toEqual({ last_updated: at('2026-12-23T04:30:00Z') });
    // An hour earlier in UTC in summer.
    expect(stadtradTime(moved('2027-07-01T03:30:00Z'), Date.parse('2027-07-01T03:59:00Z'))).toEqual({ last_updated: at('2027-07-01T03:59:00Z') });
    expect(stadtradTime(moved('2027-07-01T03:30:00Z'), Date.parse('2027-07-01T04:00:00Z'))).toEqual({ last_updated: at('2027-07-01T03:30:00Z') });
  });

  it('are one list of counts by station, read whole, and any other shape is counted', () => {
    const before = shapeErrors();
    expect(() => validateStadtradStations(fixture)).not.toThrow();
    expect(() => validateStadtradStations({ value: [] })).not.toThrow();
    expect(shapeErrors()).toBe(before);
    expect(() => validateStadtradStations(fixture.value)).toThrow('station list is missing');
    expect(() => validateStadtradStations({ ...fixture, '@iot.nextLink': 'https://iot.hamburg.de/v1.1/Datastreams?$skip=1000' }))
      .toThrow('station list is cut in pages');
    expect(() => validateStadtradStations({ value: [{ properties: { layerName: 'Fahrraeder' } }] })).toThrow('invalid station number');
    expect(() => validateStadtradStations({ value: fixture.value.map(stream => ({ ...stream, properties: { layerName: 'Bikes' } })) }))
      .toThrow('no station has a place, a count and its time');
    expect(shapeErrors()).toBe(before + 4);
  });
});

const hamburg = REGIONAL_BIKE_SYSTEMS.find(system => system.id === 'stadtrad_de_hamburg')!;

describe('StadtRAD Hamburg', () => {
  let answer: unknown = fixture;
  const fetch = vi.fn(async (url: string) => {
    if (url === hamburg.discoveryUrl) return new Response(JSON.stringify(answer));
    throw new Error(`Unexpected upstream ${url}`);
  });
  beforeEach(() => {
    answer = fixture;
    upstreamJsonCache.clear();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(MOVED + 60_000);
    fetch.mockClear();
    vi.stubGlobal('fetch', fetch);
  });
  afterEach(() => { upstreamJsonCache.clear(); vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('is collected in one request, a bike at its station for each counted, cargo bikes as such', async () => {
    const collected = await bikeCollectableFeed(hamburg).collect();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(collected.observedAt).toBe(MOVED + 60_000);
    const at = (id: string) => collected.vehicles.filter(vehicle => vehicle.station_id === `stadtrad_de_hamburg:${id}`);
    // Dammtor's 12 have no place, and Dockville's is not to rent.
    expect(collected.vehicles).toHaveLength(12 + 3 + 11 + 8 + 12);
    expect([at('171'), at('16212')]).toEqual([[], []]);
    expect(at('84').filter(vehicle => vehicle.vehicle_type !== 'bike').map(vehicle => vehicle.vehicle_type)).toHaveLength(1);
    expect(collected.stations?.map(station => [station.id, station.renting])).toContainEqual(['stadtrad_de_hamburg:16212', false]);
  });

  it('fails, rather than show old bikes, when no count has moved for over an hour at night or 15 minutes by day', async () => {
    vi.setSystemTime(MOVED + 45 * 60_000);
    expect((await bikeCollectableFeed(hamburg).collect()).vehicles).toHaveLength(46);
    upstreamJsonCache.clear();
    vi.setSystemTime(MOVED + 61 * 60_000);
    await expect(bikeCollectableFeed(hamburg).collect()).rejects.toThrow('Status timestamp is missing or out of date');
    // The same counts at noon.
    answer = { value: fixture.value.map(stream => ({ ...stream, Observations: [{ result: 3, phenomenonTime: '2026-12-23T11:00:00Z' }] })) };
    upstreamJsonCache.clear();
    vi.setSystemTime(Date.parse('2026-12-23T11:16:00Z'));
    await expect(bikeCollectableFeed(hamburg).collect()).rejects.toThrow('Status timestamp is missing or out of date');
  });
});
