import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { searchCoveredCities } from '@/app/api/geocode/cities';
import { BIKE_CATALOG_CITIES, CATALOG_CITIES, isPointCovered, providersForViewport } from './catalogCoverage';
import { SWISS_SCOOTER_AREAS } from './feedCoverage';
import { COVERED_CITIES } from './coveredCities';
import { nothingToShow } from './nothingToShow';
import { toPlace } from './places';
import {
  REGIONAL_BIKE_CITIES, REGIONAL_BIKE_SYSTEMS, REGIONAL_SCOOTER_CITIES, REGIONAL_SCOOTER_SYSTEMS, SCOOTER_TOWN_BIKE_BOUNDS, collectsParking,
  isAppMapFeed, isBikesOnlyFeed, isLimeGroupFeed, regionalCityId, regionalSource, serviceAreas,
} from './regionalScooterSystems';
import { boundsContainPoint } from './geo';
import { bikeCollectableFeed, independentCollectableFeeds } from './scooterFeeds';
import { parseScooterQuery } from './scooterQuery';
import { buildCityOverview, demandedFeeds, feedsForQuery, LIME_GROUPS_PER_REQUEST, querySnapshot, type FeedSnapshot,
  type MobilitySnapshot } from './scooterSnapshots';
import { ALL_VEHICLE_KINDS } from './vehicleKinds';
import type { Vehicle } from './types';
import { upstreamJsonCache } from './upstreamJsonCache';

// Lyft's Bay Wheels in San Francisco: e-bikes left anywhere beside its stations, in a town of Lime's and Spin's scooters.
const bayWheels = REGIONAL_BIKE_SYSTEMS.find(system => system.id === 'lyft_us_san_francisco')!;
const bikeFeedId = `${regionalSource(bayWheels)}:${bayWheels.id}`;
const sanFrancisco = REGIONAL_SCOOTER_CITIES.find(city => city.id === 'us:ca:San Francisco')!;
const now = Date.parse('2026-11-30T12:00:00Z');
const response = (data: unknown) => new Response(JSON.stringify(data));
beforeEach(() => upstreamJsonCache.clear());
afterEach(() => { upstreamJsonCache.clear(); vi.unstubAllGlobals(); vi.restoreAllMocks(); });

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
  it('is in towns of the scooters or of bikes alone, and adds no town, provider, parking or zones to the scooters\'', () => {
    expect(REGIONAL_SCOOTER_SYSTEMS.filter(system => system.bikesOnly)).toEqual([]);
    for (const system of REGIONAL_BIKE_SYSTEMS) {
      for (const area of serviceAreas(system)) {
        // Switzerland's scooter towns are its areas, PubliBike's station bikes' among them.
        expect([...SWISS_SCOOTER_AREAS, ...REGIONAL_SCOOTER_CITIES, ...REGIONAL_BIKE_CITIES].some(city => city.id === regionalCityId(system, area)))
          .toBe(true);
      }
    }
    expect(REGIONAL_BIKE_CITIES.filter(city => REGIONAL_SCOOTER_CITIES.some(other => other.id === city.id))).toEqual([]);
    // The provider switches and the down notices name Lyft in San Francisco only once it has scooters there, or to a
    // rider asking for bikes.
    expect(providersForViewport(sanFrancisco.bounds)).not.toContain('lyft');
    expect(providersForViewport(sanFrancisco.bounds, new Set(['bike']))).toContain('lyft');
    expect(isPointCovered(37.7793, -122.4193)).toBe(true);
    expect(isBikesOnlyFeed({ id: bikeFeedId })).toBe(true);
    expect(isBikesOnlyFeed({ id: 'us:lime_us_san_francisco' })).toBe(false);
    expect(collectsParking({ id: bikeFeedId, source: 'us' })).toBe(false);
    const collector = independentCollectableFeeds().find(definition => definition.id === bikeFeedId)!;
    expect(collector).toMatchObject({ source: 'us', provider: 'lyft', host: 'gbfs.lyft.com' });
    expect(collector.zoneSource).toBeUndefined();
  });

  it('is collected for its bikes, one docked shown as a free one where its stations are not drawn, and none of its scooters', async () => {
    const base = 'https://gbfs.lyft.com/gbfs/2.3/bay/en/';
    const bike = { bike_id: 'free', lat: 37.7793, lon: -122.4193, is_reserved: false, is_disabled: false, vehicle_type_id: '2',
      current_range_meters: 30_000 };
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === bayWheels.discoveryUrl) return response({ version: '2.3', last_updated: now / 1000, data: { en: { feeds:
        ['vehicle_types', 'free_bike_status', 'station_information', 'station_status', 'system_pricing_plans']
          .map(name => ({ name, url: `${base}${name}.json` })) } } });
      if (url === `${base}system_pricing_plans.json`) return response({ version: '2.3', data: { plans: [['BIKE', 0.19], ['EBIKE', 0.49], ['SCOOTER', 0.49]]
        .map(([kind, rate]) => ({ plan_id: `${kind}_SINGLE_RIDE`, name: `${kind} SINGLE RIDE`, currency: 'USD', price: '1.00', is_taxable: true,
          per_min_pricing: [{ start: 0, rate, interval: 1 }] })) } });
      // Bay Wheels docks its bikes too (dockedBikes): no station in this one's feeds.
      if (url.startsWith(`${base}station_`)) return response({ version: '2.3', last_updated: Date.now() / 1000, data: { stations: [] } });
      if (url === `${base}vehicle_types.json`) return response({ version: '2.3', data: { vehicle_types: [
        { vehicle_type_id: '1', form_factor: 'bicycle', propulsion_type: 'human' },
        { vehicle_type_id: '2', form_factor: 'bicycle', propulsion_type: 'electric_assist', max_range_meters: 60_000 },
        { vehicle_type_id: '3', form_factor: 'scooter', propulsion_type: 'electric', max_range_meters: 40_000 },
        { vehicle_type_id: '4', form_factor: 'cargo_bicycle', propulsion_type: 'electric_assist' },
      ] } });
      if (url === `${base}free_bike_status.json`) return response({ version: '2.3', last_updated: Date.now() / 1000, data: { bikes: [
        bike, { ...bike, bike_id: 'docked', station_id: '42' }, { ...bike, bike_id: 'scooter', vehicle_type_id: '3' },
        { ...bike, bike_id: 'classic', vehicle_type_id: '1', current_range_meters: undefined },
        { ...bike, bike_id: 'cargo', vehicle_type_id: '4', current_range_meters: undefined },
        // Oakland is one of its areas, a town of Lime's scooters; Palo Alto, between them, is in none.
        { ...bike, bike_id: 'oakland', lat: 37.8044, lon: -122.2712 }, { ...bike, bike_id: 'palo-alto', lat: 37.4419, lon: -122.143 },
      ] } });
      throw new Error(`Unexpected upstream ${url}`);
    }));
    const collected = await independentCollectableFeeds().find(definition => definition.id === bikeFeedId)!.collect();
    expect(collected.vehicles.map(vehicle => [vehicle.vehicle_id, vehicle.vehicle_type, vehicle.station_id]).sort()).toEqual([
      ['lyft_us_san_francisco:cargo', 'ebike', undefined], ['lyft_us_san_francisco:classic', 'bike', undefined],
      ['lyft_us_san_francisco:docked', 'ebike', undefined], ['lyft_us_san_francisco:free', 'ebike', undefined],
      ['lyft_us_san_francisco:oakland', 'ebike', undefined]]);
    // A cargo bike keeps its kind, an e-bike here, and says it is one; no other does.
    expect(collected.vehicles.filter(vehicle => 'cargo' in vehicle).map(vehicle => [vehicle.vehicle_id, vehicle.cargo]))
      .toEqual([['lyft_us_san_francisco:cargo', true]]);
    expect(collected.stations).toEqual([]);
    // Each kind of ride's plan is its kind's, which no bike names; Lyft lists none for a cargo bike.
    expect(Object.fromEntries(collected.vehicles.map(vehicle => [vehicle.vehicle_id!.split(':')[1], vehicle.pricing?.minute_fee_minor_units])))
      .toEqual({ free: 49, docked: 49, oakland: 49, classic: 19, cargo: undefined });
  });

  it('gives a bike no range where its feed says 0 m but not that it is flat, as nextbike does', async () => {
    const nextbike = REGIONAL_BIKE_SYSTEMS.find(system => system.provider === 'nextbike' && system.country === 'DE')!;
    const bike = { lat: nextbike.center[0], lon: nextbike.center[1], is_reserved: false, is_disabled: false, vehicle_type_id: 'e', current_range_meters: 0 };
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url === nextbike.discoveryUrl) return response({ version: '2.3', data: { en: { feeds: ['vehicle_types', 'free_bike_status']
        .map(name => ({ name, url: new URL(`${name}.json`, nextbike.discoveryUrl).toString() })) } } });
      if (url.endsWith('vehicle_types.json')) return response({ version: '2.3', data: { vehicle_types: [
        { vehicle_type_id: 'e', form_factor: 'bicycle', propulsion_type: 'electric_assist', max_range_meters: 0 }] } });
      if (url.endsWith('free_bike_status.json')) return response({ version: '2.3', last_updated: Date.now() / 1000, data: { bikes: [
        { ...bike, bike_id: 'charged', current_fuel_percent: 0.78 }, { ...bike, bike_id: 'flat', current_fuel_percent: 0 },
        { ...bike, bike_id: 'unknown' }, { ...bike, bike_id: 'known', current_range_meters: 21_000, current_fuel_percent: 0.4 }] } });
      return new Response('', { status: 404 });
    }));
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const collected = await bikeCollectableFeed(nextbike).collect();
    expect(collected.vehicles.map(vehicle => [vehicle.vehicle_id!.split(':')[1], vehicle.battery, vehicle.range_m]))
      .toEqual([['charged', 78, null], ['flat', 0, 0], ['unknown', null, null], ['known', 40, 21_000]]);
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

describe('Lime\'s e-bikes past a scooter town\'s bounds: St. Petersburg\'s, beyond its scooter zone', () => {
  const groups = REGIONAL_BIKE_SYSTEMS.filter(system => system.id.startsWith('lime_us_app_st_petersburg_bikes_'));
  const town = REGIONAL_SCOOTER_CITIES.find(city => city.id === 'us:fl:St. Petersburg')!;
  // Lime's label for its bike zone, in the north of the town, past the scooters' bounds.
  const [lat, lng] = [27.900821, -82.670114];
  const group = groups.find(system => serviceAreas(system).some(area => boundsContainPoint(area.bounds, lat, lng)))!;
  const id = `${regionalSource(group)}:${group.id}`;
  const bikeGroup = (values: Partial<FeedSnapshot> = {}): FeedSnapshot => ({
    id, source: 'us', provider: 'lime', coverage: serviceAreas(group).map(area => area.bounds),
    observedAt: now, attemptedAt: now, stale: false, failed: false, skipped: false,
    vehicles: [{ ...at('lime', 'north', 'ebike'), lat, lng }], ...values,
  });

  it('is a market of its own beside the town\'s scooters, read for its bikes, its bounds the town\'s for bikes alone', () => {
    expect(groups.length).toBeGreaterThan(20);
    expect(groups.every(system => system.bikesOnly && system.limeAppRegion === 'IS6V6HOUMWVQ2' &&
      serviceAreas(system).every(area => regionalCityId(system, area) === town.id))).toBe(true);
    expect(REGIONAL_SCOOTER_SYSTEMS.some(system => system.id.includes('_bikes'))).toBe(false);
    expect(REGIONAL_BIKE_CITIES.some(city => city.id === town.id)).toBe(false);
    expect(boundsContainPoint(town.bounds, lat, lng)).toBe(false);
    expect(boundsContainPoint(SCOOTER_TOWN_BIKE_BOUNDS.get(town.id)!, lat, lng)).toBe(true);
    // Covered for bikes, not for scooters, which the apps' boxes keep to.
    expect(isPointCovered(lat, lng, ALL_VEHICLE_KINDS)).toBe(true);
    expect(isPointCovered(lat, lng)).toBe(false);
  });

  it('counts its bikes in the town, and names its failure there to a rider asking for bikes', () => {
    const counted = buildCityOverview([bikeGroup()], now).cities.find(city => city.id === town.id)!;
    expect(counted.bikes).toEqual({ lime: 1 });
    const failed = buildCityOverview([bikeGroup({ failed: true, stale: true, vehicles: [], observedAt: 0, attemptedAt: now })], now);
    expect(failed.cities.find(city => city.id === town.id)).toMatchObject({ failedSources: [], bikeFailedSources: [id] });
  });
});

describe('Lime\'s e-bikes in Barcelona, a region of its rider map with no scooter zone', () => {
  const groups = REGIONAL_BIKE_SYSTEMS.filter(system => system.id.startsWith('lime_es_app_barcelona_'));
  const barcelona = REGIONAL_BIKE_CITIES.find(city => city.id === 'es:Barcelona')!;
  const ids = groups.map(system => `${regionalSource(system)}:${system.id}`);
  const group = (id: string, values: Partial<FeedSnapshot> = {}): FeedSnapshot => ({
    id, source: 'spain', provider: 'lime', coverage: serviceAreas(groups[ids.indexOf(id)]).map(area => area.bounds),
    observedAt: now, attemptedAt: now, stale: false, failed: false, skipped: false,
    vehicles: [{ ...at('lime', id, 'ebike'), lat: 41.39, lng: 2.17 }], ...values,
  });

  it('is a town of bikes alone, in groups of Lime\'s grid read as its scooter towns\' are', () => {
    expect(groups.length).toBeGreaterThan(LIME_GROUPS_PER_REQUEST);
    expect(REGIONAL_SCOOTER_SYSTEMS.some(system => system.id.startsWith('lime_es_app_barcelona'))).toBe(false);
    for (const [index, system] of groups.entries()) {
      expect(system).toMatchObject({ provider: 'lime', limeAppMap: true, bikesOnly: true, timeZone: 'Europe/Madrid' });
      expect(serviceAreas(system).every(area => regionalCityId(system, area) === 'es:Barcelona')).toBe(true);
      expect(isBikesOnlyFeed({ id: ids[index] }) && isLimeGroupFeed({ id: ids[index] }) && isAppMapFeed({ id: ids[index] })).toBe(true);
      expect(collectsParking({ id: ids[index], source: 'spain' })).toBe(false);
    }
    expect(providersForViewport(barcelona.bounds)).not.toContain('lime');
    const definitions = independentCollectableFeeds().filter(definition => ids.includes(definition.id));
    expect(definitions).toHaveLength(groups.length);
    expect(definitions.every(definition => definition.host === 'web-production.lime.bike' && !definition.zoneSource)).toBe(true);
  });

  it('answers a rider asking for bikes, and wakes only the nearest groups, never a rider asking for scooters', () => {
    const cached = snapshot(ids.map(id => group(id)));
    const town = { bounds: barcelona.bounds, minBattery: 0 };
    expect(feedsForQuery(cached, town, 16)).toEqual([]);
    expect(querySnapshot(cached, town, 16, now).vehicles).toEqual([]);
    const asked = { ...town, vehicleKinds: new Set(['bike'] as const) };
    expect(feedsForQuery(cached, asked, 16).map(feed => feed.id).sort()).toEqual([...ids].sort());
    expect(demandedFeeds(feedsForQuery(cached, asked, 16), barcelona.bounds, now)).toHaveLength(LIME_GROUPS_PER_REQUEST);
    expect(querySnapshot(cached, asked, 16, now).vehicles.every(vehicle => vehicle.provider === 'lime' && vehicle.vehicle_type === 'ebike')).toBe(true);
    // Its bikes count in the town, and a failing group in none of its scooters' health.
    const failing = snapshot([group(ids[0], { failed: true, stale: true, vehicles: [], observedAt: 0 }), group(ids[1])]);
    expect(failing.overview.cities.find(city => city.id === barcelona.id)).toMatchObject({ bikes: { lime: 1 }, failedSources: [] });
  });
});

describe('Lime\'s e-bikes in Dresden, Sophia Antipolis and Paris-Saclay, from its public feeds', () => {
  const systems = ['lime_de_dresden', 'lime_fr_sophia_antipolis', 'lime_fr_paris_saclay']
    .map(id => REGIONAL_BIKE_SYSTEMS.find(system => system.id === id)!);

  it('are no longer read from its rider map, Dresden\'s in the town of RideMovi\'s and Bolt\'s scooters', () => {
    expect(systems.map(system => [regionalCityId(system, serviceAreas(system)[0]), new URL(system.discoveryUrl).hostname, system.bikeStations])).toEqual([
      ['de:Dresden', 'data.lime.bike', true], ['fr:Sophia Antipolis', 'data.lime.bike', true], ['fr:Paris-Saclay', 'data.lime.bike', true]]);
    expect(REGIONAL_BIKE_SYSTEMS.filter(system => system.limeAppMap && ['Dresden', 'Sophia Antipolis', 'Paris-Saclay'].includes(system.city))).toEqual([]);
    expect(REGIONAL_SCOOTER_CITIES.some(city => city.id === 'de:Dresden')).toBe(true);
    expect(REGIONAL_BIKE_CITIES.filter(city => ['fr:Sophia Antipolis', 'fr:Paris-Saclay'].includes(city.id))).toHaveLength(2);
    expect(systems.every(system => !isAppMapFeed({ id: `${regionalSource(system)}:${system.id}` }))).toBe(true);
  });

  it('give the range the rider map doesn\'t, and count a docked bike at its station', async () => {
    const base = 'https://data.lime.bike/api/partners/v2/gbfs/dresden';
    const time = Math.floor(Date.now() / 1000);
    // As Dresden's feed gave them on 27 December 2026: a free e-bike and one at Salzgasse, a virtual station.
    const documents: Record<string, unknown> = {
      [`${base}/gbfs.json`]: { version: '2.2', data: { en: { feeds: ['station_information', 'station_status', 'free_bike_status', 'vehicle_types']
        .map(name => ({ name, url: `${base}/${name}` })) } } },
      [`${base}/vehicle_types`]: { data: { vehicle_types: [{ vehicle_type_id: '1', form_factor: 'scooter', propulsion_type: 'electric', max_range_meters: 24140 },
        { vehicle_type_id: '3', form_factor: 'bicycle', propulsion_type: 'electric_assist', max_range_meters: 85000 }] } },
      [`${base}/free_bike_status`]: { last_updated: time, data: { bikes: [
        { bike_id: 'a1effa03', lat: 51.079909, lon: 13.713751, is_reserved: false, is_disabled: false, current_range_meters: 8481, vehicle_type_id: '3' },
        { bike_id: 'b2', lat: 51.0513, lon: 13.7445, is_reserved: false, is_disabled: false, current_range_meters: 42149, vehicle_type_id: '3', station_id: '0c0d6fd1' }] } },
      [`${base}/station_information`]: { data: { stations: [{ station_id: '0c0d6fd1', name: '6 Salzgasse', lat: 51.0513, lon: 13.7445, is_virtual_station: true, capacity: 20 }] } },
      [`${base}/station_status`]: { last_updated: time, data: { stations: [{ station_id: '0c0d6fd1', num_bikes_available: 1,
        vehicle_types_available: [{ vehicle_type_id: '3', count: 1 }], num_docks_available: 19, is_installed: true, is_renting: true, is_returning: true }] } },
    };
    vi.stubGlobal('fetch', vi.fn(async (url: string) => {
      if (url in documents) return response(documents[url]);
      throw new Error(`Unexpected upstream ${url}`);
    }));
    const { vehicles, stations } = await bikeCollectableFeed(systems[0]).collect();
    expect(vehicles.map(vehicle => [vehicle.vehicle_type, vehicle.range_m, vehicle.station_id])).toEqual([
      ['ebike', 8481, undefined], ['ebike', 42149, 'lime_de_dresden:0c0d6fd1']]);
    expect(stations?.map(station => [station.id, station.renting])).toEqual([['lime_de_dresden:0c0d6fd1', true]]);
  });
});

describe('a town of bikes alone: Paris, with Dott\'s and Voi\'s e-bikes and no scooter', () => {
  const paris = REGIONAL_BIKE_CITIES.find(city => city.id === 'fr:Paris')!;
  const dott = REGIONAL_BIKE_SYSTEMS.find(system => system.id === 'dott_fr_paris')!;
  const voi = REGIONAL_BIKE_SYSTEMS.find(system => system.id === 'voi_fr_352')!;
  const houilles = REGIONAL_SCOOTER_CITIES.find(city => city.id === 'fr:Houilles')!;
  const bikeAt = (provider: string, id: string, lat = 48.8566, lng = 2.3522): Vehicle => ({ ...at(provider, id, 'ebike'), lat, lng });
  const parisFeed = (system: typeof dott, values: Partial<FeedSnapshot> = {}): FeedSnapshot => ({
    id: `${regionalSource(system)}:${system.id}`, source: 'france', provider: system.provider,
    coverage: serviceAreas(system).map(area => area.bounds), observedAt: now, attemptedAt: now, stale: false, failed: false, skipped: false,
    vehicles: [bikeAt(system.provider, 'one'), bikeAt(system.provider, 'two')], ...values,
  });
  // Lime's scooters in Houilles, whose box Voi's Paris reaches, at the edge nearest Paris.
  const limeHouilles = (): FeedSnapshot => ({ id: 'france:lime_fr_paris_west', source: 'france', provider: 'lime',
    coverage: [houilles.bounds], observedAt: now, attemptedAt: now, stale: false, failed: false, skipped: false,
    vehicles: [{ ...at('lime', 'scooter'), lat: 48.925, lng: 2.205 }, { ...at('lime', 'bike', 'ebike'), lat: 48.925, lng: 2.205 }] });

  it('is a town of its own, for bikes alone, in none of the scooter lists', () => {
    expect(paris).toMatchObject({ city: 'Paris', country: 'FR' });
    expect([dott, voi].every(system => system.bikesOnly && serviceAreas(system).every(area => regionalCityId(system, area) === 'fr:Paris'))).toBe(true);
    expect(REGIONAL_SCOOTER_CITIES.some(city => city.id === 'fr:Paris')).toBe(false);
    expect(COVERED_CITIES.some(city => city.id === 'fr:Paris')).toBe(false);
    expect(CATALOG_CITIES.some(city => city.id === 'fr:Paris')).toBe(false);
    expect(BIKE_CATALOG_CITIES.some(city => city.id === 'fr:Paris')).toBe(true);
  });

  it('is covered, and names Dott and Voi, for a rider asking for bikes alone', () => {
    const box = { south: '48.85', west: '2.33', north: '48.87', east: '2.37', zoom: '15' };
    const scooters = parseScooterQuery(new URLSearchParams(box));
    const bikes = parseScooterQuery(new URLSearchParams({ ...box, vehicles: 'bike' }));
    expect(scooters.ok && scooters.query.outsideCoverage).toBe(true);
    expect(bikes.ok && bikes.query.outsideCoverage).toBe(false);
    const view = { south: 48.85, west: 2.33, north: 48.87, east: 2.37 };
    expect(providersForViewport(view)).toEqual([]);
    expect(providersForViewport(view, new Set(['bike']))).toEqual(expect.arrayContaining(['dott', 'voi']));
    expect(isPointCovered(48.8566, 2.3522)).toBe(false);
    expect(isPointCovered(48.8566, 2.3522, ALL_VEHICLE_KINDS)).toBe(true);
    const cached = snapshot([parisFeed(dott), parisFeed(voi)]);
    const street = { bounds: view, minBattery: 0, vehicleKinds: new Set(['bike'] as const) };
    // Four bikes at one spot, in one cluster.
    expect(querySnapshot(cached, street, 15, now).providers).toEqual({ dott: 2, voi: 2 });
    expect(querySnapshot(cached, street, 15, now).meta.availableProviders).toEqual(expect.arrayContaining(['dott', 'voi']));
  });

  it('counts its bikes, and never a scooter, which counts in its own town', () => {
    const cached = snapshot([parisFeed(dott), parisFeed(voi), limeHouilles()]);
    const counted = cached.overview.cities.find(city => city.id === 'fr:Paris')!;
    expect(counted).toMatchObject({ bikes: { dott: 2, voi: 2 }, batteries: {} });
    expect(cached.overview.cities.find(city => city.id === houilles.id)).toMatchObject({ bikes: { lime: 1 } });
    expect(Object.keys(cached.overview.cities.find(city => city.id === houilles.id)!.batteries)).toEqual(['lime']);
    const france = { bounds: { south: 48.5, west: 1.9, north: 49.1, east: 2.8 }, minBattery: 0 };
    const zoomedOut = (kinds?: ReadonlySet<'scooter' | 'bike'>) =>
      querySnapshot(cached, { ...france, ...(kinds ? { vehicleKinds: kinds } : {}) }, 9, now).clusters.map(cluster => cluster.id);
    expect(zoomedOut()).not.toContain('city:fr:Paris');
    expect(zoomedOut(new Set(['bike']))).toContain('city:fr:Paris');
  });

  it('names a failing feed of its bikes only to a rider asking for them, zoomed out too', () => {
    const cached = snapshot([parisFeed(dott, { failed: true, stale: true, vehicles: [], observedAt: 0 }), parisFeed(voi)]);
    expect(cached.overview.cities.find(city => city.id === 'fr:Paris')).toMatchObject({ failedSources: [], bikeFailedSources: ['france:dott_fr_paris'] });
    const france = { bounds: { south: 48.5, west: 1.9, north: 49.1, east: 2.8 }, minBattery: 0 };
    expect(querySnapshot(cached, france, 9, now).meta.failedSources).toEqual([]);
    expect(querySnapshot(cached, { ...france, vehicleKinds: new Set(['bike'] as const) }, 9, now).meta.failedSources).toEqual(['france:dott_fr_paris']);
  });

  it('offers its bikes to a rider who chose scooters, and is found by the website\'s search', () => {
    const empty = { count: 0, loading: null, failure: null, hasData: true, viewportProviders: [], viewportCenter: [48.8566, 2.3522] as [number, number],
      enabledProviders: new Set<string>(), unfilteredCount: 0 };
    expect(nothingToShow({ ...empty, bikesHere: true })).toEqual({ kind: 'bikesHere' });
    expect(nothingToShow(empty)?.kind).toBe('outsideCoverage');
    const paris = searchCoveredCities('Paris', 'fr', true)[0];
    expect(paris).toMatchObject({ title: 'Paris', subtitle: 'France', covered: true, city: true });
    // Chosen, it is a city, which the map opens at city zoom, as Lyon, though the map page has no list of bike towns.
    expect(toPlace(paris, COVERED_CITIES).city).toBe(true);
    expect(searchCoveredCities('Lyon', 'fr', true)[0]).not.toHaveProperty('city');
    // The apps' builds know no town of bikes alone.
    expect(searchCoveredCities('Paris', 'fr').some(city => city.title === 'Paris')).toBe(false);
  });
});
