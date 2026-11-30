import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isPointCovered, providersForViewport } from './catalogCoverage';
import {
  REGIONAL_BIKE_SYSTEMS, REGIONAL_SCOOTER_CITIES, REGIONAL_SCOOTER_SYSTEMS, collectsParking, isBikesOnlyFeed, regionalCityId,
  regionalSource, serviceAreas,
} from './regionalScooterSystems';
import { independentCollectableFeeds } from './scooterFeeds';
import { buildCityOverview, feedsForQuery, querySnapshot, type FeedSnapshot, type MobilitySnapshot } from './scooterSnapshots';
import type { Vehicle } from './types';
import { upstreamJsonCache } from './upstreamJsonCache';

// Lyft's Bay Wheels in San Francisco: e-bikes left anywhere beside its stations, in a town of Lime's and Spin's scooters.
const bayWheels = REGIONAL_BIKE_SYSTEMS.find(system => system.id === 'lyft_us_san_francisco')!;
const bikeFeedId = `${regionalSource(bayWheels)}:${bayWheels.id}`;
const sanFrancisco = REGIONAL_SCOOTER_CITIES.find(city => city.id === 'us:ca:San Francisco')!;
const now = Date.parse('2026-11-30T12:00:00Z');
const response = (data: unknown) => new Response(JSON.stringify(data));
beforeEach(() => upstreamJsonCache.clear());
afterEach(() => { upstreamJsonCache.clear(); vi.unstubAllGlobals(); });

const at = (provider: string, id: string, vehicleType?: Vehicle['vehicle_type']): Vehicle => ({
  vehicle_id: `${provider}-${id}`, lat: 37.7793, lng: -122.4193, provider, battery: 70, range_m: null, distance_m: null,
  deep_link: null, ...(vehicleType ? { vehicle_type: vehicleType } : {}),
});
const feed = (values: Partial<FeedSnapshot>): FeedSnapshot => ({
  id: 'us:lime_us_san_francisco', source: 'us', provider: 'lime', coverage: [sanFrancisco.bounds],
  observedAt: now, attemptedAt: now, vehicles: [at('lime', 'one')], stale: false, failed: false, skipped: false, ...values,
});
const bikes = (values: Partial<FeedSnapshot> = {}) => feed({ id: bikeFeedId, provider: 'lyft',
  coverage: serviceAreas(bayWheels).map(area => area.bounds), vehicles: [at('lyft', 'one', 'ebike'), at('lyft', 'two', 'ebike')], ...values });
const snapshot = (feeds: FeedSnapshot[]): MobilitySnapshot => ({ version: 1, updatedAt: now, feeds, overview: buildCityOverview(feeds, now) });

describe('a feed of bikes alone', () => {
  it('is in towns of the scooters, and adds no town, provider, parking or zones to them', () => {
    expect(REGIONAL_SCOOTER_SYSTEMS.filter(system => system.bikesOnly)).toEqual([]);
    for (const system of REGIONAL_BIKE_SYSTEMS) {
      for (const area of serviceAreas(system)) {
        expect(REGIONAL_SCOOTER_CITIES.some(city => city.id === regionalCityId(system, area))).toBe(true);
      }
    }
    // The provider switches and the down notices name Lyft in San Francisco only once it has scooters there.
    expect(providersForViewport(sanFrancisco.bounds)).not.toContain('lyft');
    expect(isPointCovered(37.7793, -122.4193)).toBe(true);
    expect(isBikesOnlyFeed({ id: bikeFeedId })).toBe(true);
    expect(isBikesOnlyFeed({ id: 'us:lime_us_san_francisco' })).toBe(false);
    expect(collectsParking({ id: bikeFeedId, source: 'us' })).toBe(false);
    const collector = independentCollectableFeeds().find(definition => definition.id === bikeFeedId)!;
    expect(collector).toMatchObject({ source: 'us', provider: 'lyft', host: 'gbfs.lyft.com' });
    expect(collector.zoneSource).toBeUndefined();
  });

  it('is collected for its bikes left out of a dock, and none of its scooters', async () => {
    const base = 'https://gbfs.lyft.com/gbfs/2.3/bay/en/';
    const bike = { bike_id: 'free', lat: 37.7793, lon: -122.4193, is_reserved: false, is_disabled: false, vehicle_type_id: '2',
      current_range_meters: 30_000 };
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === bayWheels.discoveryUrl) return response({ version: '2.3', last_updated: now / 1000, data: { en: { feeds:
        ['vehicle_types', 'free_bike_status'].map(name => ({ name, url: `${base}${name}.json` })) } } });
      if (url === `${base}vehicle_types.json`) return response({ version: '2.3', data: { vehicle_types: [
        { vehicle_type_id: '1', form_factor: 'bicycle', propulsion_type: 'human' },
        { vehicle_type_id: '2', form_factor: 'bicycle', propulsion_type: 'electric_assist', max_range_meters: 60_000 },
        { vehicle_type_id: '3', form_factor: 'scooter', propulsion_type: 'electric', max_range_meters: 40_000 },
      ] } });
      if (url === `${base}free_bike_status.json`) return response({ version: '2.3', last_updated: Date.now() / 1000, data: { bikes: [
        bike, { ...bike, bike_id: 'docked', station_id: '42' }, { ...bike, bike_id: 'scooter', vehicle_type_id: '3' },
        { ...bike, bike_id: 'classic', vehicle_type_id: '1', current_range_meters: undefined },
        { ...bike, bike_id: 'oakland', lat: 37.8044, lon: -122.2712 },
      ] } });
      throw new Error(`Unexpected upstream ${url}`);
    }));
    const collected = await independentCollectableFeeds().find(definition => definition.id === bikeFeedId)!.collect();
    expect(collected.vehicles.map(vehicle => [vehicle.vehicle_id, vehicle.vehicle_type]).sort()).toEqual([
      ['lyft_us_san_francisco:classic', 'bike'], ['lyft_us_san_francisco:free', 'ebike']]);
  });

  it('counts its bikes in the town, and its failures in no town\'s health nor an answer for scooters', () => {
    const counted = buildCityOverview([feed({}), bikes()], now).cities.find(city => city.id === sanFrancisco.id)!;
    expect(counted.bikes).toEqual({ lyft: 2 });
    expect(Object.keys(counted.batteries)).toEqual(['lime']);
    const failed = bikes({ failed: true, stale: true, vehicles: [], observedAt: 0 });
    const cached = snapshot([feed({}), failed]);
    const town = cached.overview.cities.find(city => city.id === sanFrancisco.id)!;
    expect(town).toMatchObject({ sources: { us: 'fresh' }, failedSources: [] });
    const street = { bounds: sanFrancisco.bounds, minBattery: 0 };
    expect(feedsForQuery(cached, street, 16).map(entry => entry.id)).toEqual(['us:lime_us_san_francisco']);
    expect(querySnapshot(cached, street, 16, now).meta).toMatchObject({ failedSources: [], partial: false });
    // Asked for bikes, the feed answers, and says when it fails.
    const asked = { ...street, vehicleKinds: new Set(['scooter', 'bike'] as const) };
    expect(feedsForQuery(cached, asked, 16).map(entry => entry.id)).toEqual(['us:lime_us_san_francisco', bikeFeedId]);
    expect(querySnapshot(cached, asked, 16, now).meta.failedSources).toEqual([bikeFeedId]);
    const answer = querySnapshot(snapshot([feed({}), bikes()]), asked, 16, now);
    expect(answer.vehicles.map(vehicle => vehicle.provider).sort()).toEqual(['lime', 'lyft', 'lyft']);
  });
});
