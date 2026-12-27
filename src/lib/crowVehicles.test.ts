import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { CROW_IDLE_PHASE, crowBikes, validateCrowVehicles } from './crowVehicles';
import { REGIONAL_BIKE_SYSTEMS } from './regionalScooterSystems';
import { bikeCollectableFeed } from './scooterFeeds';
import { sourceShapeErrors } from './sourceShape';
import { upstreamJsonCache } from './upstreamJsonCache';
// Eleven of the 26,087 vehicles CROW's list gave at 13:49:00 UTC on 27 December 2026: Lime's in Utrecht (two free),
// Rotterdam (out of order), one reserved and one free in Berkel en Rodenrijs, where Lime has no town; Dott's in Eindhoven,
// its propulsion left empty, and Groningen; Voi's in Loosdrecht; Bolt's in Enschede; and a bike and a moped of Check's.
import fixture from './crowVehicles.fixture.json';

const UPDATED = Date.parse('2026-12-27T13:49:00Z');
const LIST = 'https://api.datadeelmobiliteit.nl/vehicles';
const shapeErrors = () => sourceShapeErrors().get('crow-vehicles') ?? 0;
const systems = REGIONAL_BIKE_SYSTEMS.filter(system => system.crowVehicles);

describe('CROW\'s list of the Netherlands\' shared vehicles', () => {
  it('gives an operator\'s bikes, as a GBFS vehicle status lists them, its mopeds and the others\' left out', () => {
    expect(crowBikes(fixture, 'lime')).toHaveLength(5);
    expect(crowBikes(fixture, 'dott')[0]).toEqual({ vehicle_id: fixture.data.vehicles[5].vehicle_id, lat: fixture.data.vehicles[5].lat,
      lon: fixture.data.vehicles[5].lon, is_reserved: false, is_disabled: false, vehicle_type_id: 'ebike' });
    expect(crowBikes(fixture, 'check')).toHaveLength(1);
    expect(crowBikes(fixture, 'nobody')).toEqual([]);
    // A row without its place is left out, and not the others.
    const [first, ...rest] = fixture.data.vehicles;
    expect(crowBikes({ data: { vehicles: [{ ...first, lat: null }, ...rest] } }, 'lime')).toHaveLength(4);
  });

  it('is a list of vehicles with an operator, a place and their states, and any other shape is counted', () => {
    const before = shapeErrors();
    expect(() => validateCrowVehicles(fixture)).not.toThrow();
    expect(() => validateCrowVehicles({ data: { vehicles: [] } })).not.toThrow();
    expect(shapeErrors()).toBe(before);
    expect(() => validateCrowVehicles(fixture.data.vehicles)).toThrow('vehicle list is missing');
    // A field renamed: no vehicle reads.
    expect(() => validateCrowVehicles({ data: { vehicles: fixture.data.vehicles.map(({ system_id, ...vehicle }) => ({ ...vehicle, operator: system_id })) } }))
      .toThrow('no vehicle has an operator');
    expect(shapeErrors()).toBe(before + 2);
  });
});

describe('the operators read from it', () => {
  const fetch = vi.fn(async (url: string) => {
    if (url === LIST) return new Response(JSON.stringify(fixture));
    throw new Error(`Unexpected upstream ${url}`);
  });
  beforeEach(() => {
    upstreamJsonCache.clear();
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(UPDATED + 26_000);
    fetch.mockClear();
    vi.stubGlobal('fetch', fetch);
  });
  afterEach(() => { upstreamJsonCache.clear(); vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('are Lime, Dott, Voi and Bolt, come due together', () => {
    expect(systems.map(system => [system.id, system.provider, system.country, system.discoveryUrl])).toEqual([
      ['lime_nl_crow', 'lime', 'NL', LIST], ['dott_nl_crow', 'dott', 'NL', LIST], ['voi_nl_crow', 'voi', 'NL', LIST], ['bolt_nl_crow', 'bolt', 'NL', LIST]]);
    expect(systems.map(system => bikeCollectableFeed(system).idlePhase)).toEqual(systems.map(() => CROW_IDLE_PHASE));
  });

  it('share one request, each taking its own free e-bikes in its towns, as of the list\'s time', async () => {
    const collected = await Promise.all(systems.map(system => bikeCollectableFeed(system).collect()));
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(collected.map(({ vehicles }) => vehicles.map(vehicle => [vehicle.provider, vehicle.vehicle_type]))).toEqual([
      [['lime', 'ebike'], ['lime', 'ebike']], [['dott', 'ebike'], ['dott', 'ebike']], [['voi', 'ebike']], [['bolt', 'ebike']]]);
    expect(collected.map(({ observedAt, stale }) => [observedAt, stale])).toEqual(systems.map(() => [UPDATED, false]));
    // Neither a battery, a range nor a price: the list gives none.
    expect(collected[0].vehicles[0]).toEqual({ provider: 'lime', lat: fixture.data.vehicles[0].lat, lng: fixture.data.vehicles[0].lon,
      battery: null, range_m: null, vehicle_id: `lime_nl_crow:${fixture.data.vehicles[0].vehicle_id}`, deep_link: null,
      rental_uris: { ios: null, android: null, web: null }, distance_m: null, vehicle_type: 'ebike' });
  });

  it('fail, rather than show old bikes, when the list has not been renewed for over 15 minutes', async () => {
    vi.setSystemTime(UPDATED + 16 * 60_000);
    await expect(bikeCollectableFeed(systems[0]).collect()).rejects.toThrow('Status timestamp is missing or out of date');
  });
});
