import { describe, expect, it } from 'vitest';
import { SWISS_PROVIDER_KEYS } from '@/generated/providers';
import { SWISS_SCOOTER_AREAS } from '@/lib/feedCoverage';
import { boundsContainPoint } from '@/lib/geo';
import { SWISS_WITHOUT_BIKES, SYSTEMS_WITHOUT_BIKES } from '@/generated/appBikes';
import { REGIONAL_SCOOTER_SYSTEMS } from '@/lib/regionalScooterSystems';
import townCentres from '../../data/town-centres.json';
import { ALL_VEHICLE_KINDS, type VehicleKind } from '@/lib/vehicleKinds';
import { appRentsBikes, BIKE_CATALOG_CITIES, CATALOG_CITIES, feedRentsBikes, isPointCovered, providersForViewport, swissProvidersForViewport, townAt } from './catalogCoverage';

describe('the towns of the catalog', () => {
  it('have their own centre in the area covered, or a town chosen last time in the search is said to have no data', () => {
    // Sandwell's was 86 m outside.
    const outside = [...CATALOG_CITIES, ...BIKE_CATALOG_CITIES].filter(({ center: [lat, lng] }) => !isPointCovered(lat, lng, ALL_VEHICLE_KINDS));
    expect(outside.map(({ id }) => id)).toEqual([]);
  });

  it('open where data/town-centres.json says, in their own box, where their first feed gives the middle of its area', () => {
    const towns = new Map([...CATALOG_CITIES, ...BIKE_CATALOG_CITIES].map(town => [town.id, town]));
    for (const [id, centre] of Object.entries(townCentres.centres)) {
      const town = towns.get(id);
      expect(town?.center, id).toEqual(centre);
      expect(boundsContainPoint(town!.bounds, centre[0], centre[1]), id).toBe(true);
    }
    // Bochum opened in an industrial area 2 km south-west of its town hall, Joinville 4 km from its centre with no scooter in view.
    expect(towns.get('de:Bochum')!.center).toEqual([51.48181, 7.21966]);
  });
});

describe('townAt', () => {
  it('names a town at its own centre, whatever smaller box holds it too', () => {
    // Neuss's box holds the middle of Düsseldorf, Windsor's that of Detroit, Ludwigshafen's that of Mannheim.
    const others = [...CATALOG_CITIES, ...BIKE_CATALOG_CITIES].filter(town => townAt(...town.center) !== town.id);
    expect(others.map(({ id }) => id)).toEqual([]);
    expect(townAt(51.2277, 6.7735)).toBe('de:Düsseldorf');
    expect(townAt(51.1983, 6.6917)).toBe('de:Neuss');
  });

  it('names the town whose box holds the point, the smallest where boxes overlap, towns of bikes alone too', () => {
    expect(townAt(47.3769, 8.5417)).toBe('ch:zurich');
    expect(townAt(-41.2092, 174.9081)).toBe('nz:wgn:Lower Hutt');
    expect(townAt(-43.6414, 172.4794)).toBe('nz:can:Lincoln');
    expect(townAt(48.8566, 2.3522)).toMatch(/Paris/);
    // The middle of the Atlantic.
    expect(townAt(30, -40)).toBeUndefined();
  });
});

describe('swissProvidersForViewport', () => {
  const view = (lat: number, lng: number, half = 0.01) => ({ south: lat - half, west: lng - half * 1.5, north: lat + half, east: lng + half * 1.5 });

  it('lists the operators of the town in view, not all seven Swiss ones', () => {
    // Bird left Zürich on 7 December 2026; Bern and Winterthur have Voi alone, St. Gallen Dott.
    expect(swissProvidersForViewport(view(47.3769, 8.5417))).toEqual(['bolt', 'dott', 'hopp', 'lime', 'voi', 'publibike']);
    expect(swissProvidersForViewport(view(46.948, 7.4474))).toEqual(['voi']);
    expect(swissProvidersForViewport(view(47.4997, 8.7241))).toEqual(['voi']);
    expect(swissProvidersForViewport(view(47.4239, 9.3748))).toEqual(['dott']);
    expect(swissProvidersForViewport(view(47.5596, 7.5886))).toContain('bird');
  });

  it('takes the town whose centre is nearest a view holding none, not every padded box it meets', () => {
    // Central Winterthur, 2 km from its centre: Zürich's and Frauenfeld's boxes meet the view too.
    expect(swissProvidersForViewport(view(47.49, 8.735, 0.004))).toEqual(['voi']);
  });

  it('joins the towns whose centres a wide view holds, and lists none outside Switzerland', () => {
    expect(swissProvidersForViewport({ south: 45.8, west: 5.9, north: 47.8, east: 10.5 }))
      .toEqual(['bolt', 'bird', 'dott', 'hopp', 'lime', 'voi', 'publibike']);
    expect(swissProvidersForViewport(view(48.8566, 2.3522))).toEqual([]);
  });

  it('gives each town a known Swiss operator at least', () => {
    for (const area of SWISS_SCOOTER_AREAS) {
      expect(area.providers.length, area.id).toBeGreaterThan(0);
      for (const provider of area.providers) expect(SWISS_PROVIDER_KEYS, area.id).toContain(provider);
    }
  });
});

// Desk [796]: with Bikes alone chosen the map lists the apps that rent bikes in the town (data/app-bikes.json).
describe('providersForViewport with bikes alone', () => {
  const view = (lat: number, lng: number, half = 0.01) => ({ south: lat - half, west: lng - half * 1.5, north: lat + half, east: lng + half * 1.5 });
  const kinds = (...of: VehicleKind[]) => new Set<VehicleKind>(of);
  const bikes = kinds('bike'), both = kinds('scooter', 'bike');
  const OSLO = view(59.913, 10.752), BERLIN = view(52.52, 13.405), BERGEN = view(60.392, 5.323);

  it('leaves out the apps that rent scooters alone in the town', () => {
    expect(providersForViewport(OSLO, bikes)).toEqual(['oslo_bysykkel']);
    // Dott's scooters stand in Berlin beside Lime's and Voi's scooters and bikes.
    expect(providersForViewport(BERLIN, bikes)).toEqual(expect.arrayContaining(['lime', 'voi', 'nextbike']));
    expect(providersForViewport(BERLIN, bikes)).not.toContain('dott');
    expect(providersForViewport(BERGEN, bikes)).toEqual([]);
  });

  it('changes nothing with scooters, or both', () => {
    expect(providersForViewport(OSLO)).toEqual(['bolt', 'voi', 'ryde']);
    expect(providersForViewport(OSLO, kinds('scooter'))).toEqual(['bolt', 'voi', 'ryde']);
    expect(providersForViewport(OSLO, both)).toEqual(['bolt', 'voi', 'ryde', 'oslo_bysykkel']);
    expect(providersForViewport(BERLIN, both)).toContain('dott');
    expect(swissProvidersForViewport(view(47.3769, 8.5417), both)).toEqual(['bolt', 'dott', 'hopp', 'lime', 'voi', 'publibike']);
  });

  it('goes by the town in Switzerland too', () => {
    expect(swissProvidersForViewport(view(47.3769, 8.5417), bikes)).toEqual(['lime', 'voi', 'publibike']);
    expect(swissProvidersForViewport(view(47.4997, 8.7241), bikes)).toEqual(['voi']);
    // St. Gallen has Dott alone, with scooters.
    expect(swissProvidersForViewport(view(47.4239, 9.3748), bikes)).toEqual([]);
  });

  it('keeps an app nothing is known of, and takes a Lime market\'s refresh groups as one', () => {
    expect(appRentsBikes({ id: 'a_new_feed' })).toBe(true);
    const bergen = REGIONAL_SCOOTER_SYSTEMS.filter(system => system.id.startsWith('lime_no_app_bergen'));
    expect(bergen.length).toBeGreaterThan(0);
    expect(bergen.some(appRentsBikes)).toBe(false);
    // As the cache names them.
    expect(bergen.some(system => feedRentsBikes({ id: `norway:${system.id}` }))).toBe(false);
    expect(feedRentsBikes({ id: 'norway:voi_no_oslo' })).toBe(false);
    expect(feedRentsBikes({ id: 'norway:ryde_no_baerum' })).toBe(true);
  });

  it('names feeds and Swiss towns of the catalogs only', () => {
    const ids = new Set(REGIONAL_SCOOTER_SYSTEMS.map(system => system.limeMapTiles ? system.id.replace(/_\d+$/, '') : system.id));
    expect(SYSTEMS_WITHOUT_BIKES.filter(id => !ids.has(id))).toEqual([]);
    for (const [town, providers] of Object.entries(SWISS_WITHOUT_BIKES)) {
      expect(SWISS_SCOOTER_AREAS.find(area => area.id === town)?.providers, town).toEqual(expect.arrayContaining([...providers]));
    }
  });
});
