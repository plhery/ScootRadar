import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { providerKeyForSystemId } from '@/generated/providers';
import { stationPlaces } from './bikeStations';
import { validateVcubStations, vcubStations, vcubTime } from './bordeauxVcub';
import type { RegionalScooterSystem } from './regionalScooterSystems';
import { bikeCollectableFeed } from './scooterFeeds';
import { sourceShapeErrors } from './sourceShape';
import { upstreamJsonCache } from './upstreamJsonCache';
// Four of Le Vélo par TBM's stations as Bordeaux Métropole's dataset ci_vcub_p exported them, with the fields read alone,
// at 20:17 UTC on 13 December 2026: Meriadeck (2 bikes, 1 electric), Saint-Bruno (11, 4 electric), CAPC, in MAINTENANCE
// with 8, and Tourny, with none.
import fixture from './bordeauxVcub.fixture.json';

const UPDATED = Date.parse('2026-12-13T20:17:00Z');
const shapeErrors = () => sourceShapeErrors().get('bordeaux-vcub') ?? 0;

describe('Bordeaux Métropole\'s Le Vélo stations', () => {
  it('are a docked share\'s station feeds, by their numbers, one in maintenance closed, as of the dataset\'s update', () => {
    const { information, status } = vcubStations(fixture);
    expect(information.data.stations.map(station => [station.station_id, station.name])).toEqual([
      ['1', 'Meriadeck'], ['2', 'Saint-Bruno - Hôtel de Région'], ['59', 'CAPC'], ['19', 'Tourny']]);
    expect(information.data.stations[0]).toMatchObject({ lat: 44.83803, lon: -0.58437 });
    expect(status.data.stations[1]).toEqual({ station_id: '2', is_installed: true, is_renting: true, is_returning: true,
      num_docks_available: 6, num_bikes_available: 11, num_bikes_available_types: [{ mechanical: 7 }, { ebike: 4 }] });
    expect(status.data.stations.map(station => [station.is_renting, station.is_returning])).toEqual([
      [true, true], [true, true], [false, false], [true, true]]);
    expect(status.last_updated).toBe(UPDATED / 1000);
    expect(vcubTime([])).toEqual({});
  });

  it('are drawn with their bikes and places to return, the one in maintenance grey', () => {
    const { information, status } = vcubStations(fixture);
    const places = stationPlaces('tbm', 'le_velo_tbm', information, status, () => true, 'fr');
    expect([...places.values()].map(place => [place.id, place.renting, place.docks])).toEqual([
      ['tbm:1', true, 13], ['tbm:2', true, 6], ['tbm:59', false, 0], ['tbm:19', true, 29]]);
  });

  it('are a list of stations with numbers, at least one with a place, a state, counts and a time, and any other shape is counted', () => {
    const before = shapeErrors();
    expect(() => validateVcubStations(fixture)).not.toThrow();
    expect(() => validateVcubStations([])).not.toThrow();
    expect(shapeErrors()).toBe(before);
    expect(() => validateVcubStations({ results: fixture })).toThrow('station list is missing');
    expect(() => validateVcubStations([{ nom: 'No number' }])).toThrow('invalid station number');
    // A field renamed: no station reads.
    expect(() => validateVcubStations(fixture.map(({ nbvelos, ...station }) => ({ ...station, nb_velos: nbvelos }))))
      .toThrow('no station has a place, a state and counts');
    expect(() => validateVcubStations(fixture.map(({ mdate, ...station }) => ({ ...station, updated: mdate }))))
      .toThrow('no station has its time');
    expect(shapeErrors()).toBe(before + 4);
  });
});

// Le Vélo par TBM as its catalog entry is to be at switch-on (docs/bikes-catalog-plan.md): its feed is held until both
// apps carry the brand, so the entry is made here.
const bordeaux: RegionalScooterSystem = {
  id: 'le_velo_tbm_fr_bordeaux', country: 'FR', provider: 'le_velo_tbm', city: 'Bordeaux', timeZone: 'Europe/Paris',
  center: [44.8378, -0.5792], bounds: { south: 44.7772, north: 44.9023, west: -0.6661, east: -0.5042 },
  discoveryUrl: 'https://datahub.bordeaux-metropole.fr/api/explore/v2.1/catalog/datasets/ci_vcub_p/exports/json?select=ident,nom,etat,nbplaces,nbvelos,nbelec,nbclassiq,mdate,geo_point_2d',
  bordeauxVcub: true, dockedBikes: true, bikesOnly: true,
};

describe('Le Vélo par TBM', () => {
  let answer: unknown = fixture;
  const fetch = vi.fn(async (url: string) => {
    if (url === bordeaux.discoveryUrl) return new Response(JSON.stringify(answer));
    throw new Error(`Unexpected upstream ${url}`);
  });
  beforeEach(() => {
    answer = fixture;
    upstreamJsonCache.clear();
    vi.useFakeTimers({ toFake: ['Date'] });
    // 81 seconds after the dataset's update.
    vi.setSystemTime(UPDATED + 81_000);
    fetch.mockClear();
    vi.stubGlobal('fetch', fetch);
  });
  afterEach(() => { upstreamJsonCache.clear(); vi.useRealTimers(); vi.unstubAllGlobals(); });

  it('is collected in one request as a bike at its station for each counted, with its stations, as of the update', async () => {
    expect(providerKeyForSystemId(bordeaux.id)).toBe('le_velo_tbm');
    const feed = bikeCollectableFeed(bordeaux);
    expect(feed).toMatchObject({ id: 'france:le_velo_tbm_fr_bordeaux', host: 'datahub.bordeaux-metropole.fr', provider: 'le_velo_tbm' });
    const collected = await feed.collect();
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(collected.observedAt).toBe(UPDATED);
    // Meriadeck's 2 and Saint-Bruno's 11: CAPC's 8 are not to rent.
    expect(collected.vehicles.map(vehicle => vehicle.station_id).filter((id, index, all) => all.indexOf(id) === index))
      .toEqual(['le_velo_tbm_fr_bordeaux:1', 'le_velo_tbm_fr_bordeaux:2']);
    expect(collected.vehicles.filter(vehicle => vehicle.vehicle_type === 'ebike')).toHaveLength(5);
    expect(collected.vehicles[0]).toMatchObject({ provider: 'le_velo_tbm', rental_uris: { ios: null, android: null, web: null } });
    expect(collected.stations?.map(station => [station.id, station.renting, station.docks])).toEqual([
      ['le_velo_tbm_fr_bordeaux:1', true, 13], ['le_velo_tbm_fr_bordeaux:2', true, 6],
      ['le_velo_tbm_fr_bordeaux:59', false, 0], ['le_velo_tbm_fr_bordeaux:19', true, 29]]);
  });

  it('fails, rather than show old bikes, when the dataset has not been updated for over 15 minutes', async () => {
    vi.setSystemTime(UPDATED + 16 * 60_000);
    await expect(bikeCollectableFeed(bordeaux).collect()).rejects.toThrow();
  });

  it('fails, and counts it, when its answer changes shape', async () => {
    answer = { total_count: 4, results: fixture };
    const before = shapeErrors();
    await expect(bikeCollectableFeed(bordeaux).collect()).rejects.toThrow('station list is missing');
    expect(shapeErrors()).toBe(before + 1);
  });
});
