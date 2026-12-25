import { describe, expect, it } from 'vitest';
import { clusterVehicles, groupCityTotals, shouldClusterAtZoom } from '@/lib/clustering';
import type { ScooterCluster, Vehicle } from '@/lib/types';

function vehicle(id: string, provider: string, lat: number, lng: number): Vehicle {
  return {
    provider,
    lat,
    lng,
    battery: 80,
    range_m: 10_000,
    vehicle_id: id,
    deep_link: null,
    distance_m: null,
  };
}

describe('web clustering', () => {
  it('clusters through zoom 15 and separates scooters above it', () => {
    expect(shouldClusterAtZoom(14)).toBe(true);
    expect(shouldClusterAtZoom(15)).toBe(true);
    expect(shouldClusterAtZoom(16)).toBe(false);
  });

  it('rejects invalid zoom values', () => {
    expect(shouldClusterAtZoom(Number.NaN)).toBe(false);
    expect(shouldClusterAtZoom(Number.POSITIVE_INFINITY)).toBe(false);
  });

  it('groups nearby vehicles into deterministic provider-aware cells', () => {
    const result = clusterVehicles([
      vehicle('lime-1', 'lime', 47.37690, 8.54170),
      vehicle('lime-2', 'lime', 47.37691, 8.54171),
      vehicle('voi-1', 'voi', 47.37692, 8.54172),
      vehicle('far-away', 'bird', 47.39, 8.57),
    ], 15);

    expect(result.vehicles.map(item => item.vehicle_id)).toEqual(['far-away']);
    expect(result.clusters).toHaveLength(1);
    expect(result.clusters[0]).toMatchObject({
      count: 3,
      providers: { lime: 2, voi: 1 },
    });
    expect(result.clusters[0].id).toMatch(/^15:\d+:\d+$/);
    expect(result.clusters[0].lat).toBeCloseTo(47.37691);
    expect(result.clusters[0].lng).toBeCloseTo(8.54171);
  });

  it('puts each scooter in the cell its place on the map names, at every zoom, the centre and the counts of each its own', () => {
    // A town's worth, spread by steps of no even part of a cell, across the 180° line's edge and the equator too.
    const town = Array.from({ length: 1500 }, (_, i) => vehicle(String(i), i % 3 ? 'lime' : 'voi',
      [47.3, -0.05, 69.6][i % 3] + (i * 7919 % 1000) / 9973, [8.5, 179.9, -179.99][i % 3] + (i * 104729 % 1000) / 9973 % (180.0001 - Math.abs([8.5, 179.9, -179.99][i % 3]) || 1)));
    for (const zoom of [11, 13, 15]) {
      const cell = zoom === 15 ? 56 : zoom === 13 ? 64 : 80, world = 256 * 2 ** zoom;
      const expected = new Map<string, Vehicle[]>();
      for (const one of town) {
        const sin = Math.sin(one.lat * Math.PI / 180);
        const id = `${zoom}:${Math.floor((one.lng + 180) / 360 * world / cell)}:${Math.floor((0.5 - Math.log((1 + sin) / (1 - sin)) / (4 * Math.PI)) * world / cell)}`;
        expected.set(id, [...expected.get(id) ?? [], one]);
      }
      const { vehicles, clusters } = clusterVehicles(town, zoom);
      expect(vehicles).toEqual([...expected.values()].filter(held => held.length === 1).flat());
      expect(clusters.map(({ id, count, providers }) => [id, count, providers.lime ?? 0])).toEqual([...expected].filter(([, held]) => held.length > 1)
        .map(([id, held]) => [id, held.length, held.filter(one => one.provider === 'lime').length]).sort((a, b) => String(a[0]).localeCompare(String(b[0]))));
      for (const { id, lat, lng } of clusters) {
        const held = expected.get(id)!;
        expect([lat, lng]).toEqual([held.reduce((sum, one) => sum + one.lat, 0) / held.length, held.reduce((sum, one) => sum + one.lng, 0) / held.length]);
      }
    }
  });

  it('counts the bikes of each group apart, and says nothing of them in a group without any', () => {
    const result = clusterVehicles([
      { ...vehicle('lime-bike', 'lime', 47.37690, 8.54170), vehicle_type: 'ebike' },
      vehicle('lime-1', 'lime', 47.37691, 8.54171),
      { ...vehicle('voi-bike', 'voi', 47.37692, 8.54172), vehicle_type: 'bike' },
      vehicle('bird-1', 'bird', 47.39, 8.57),
      vehicle('bird-2', 'bird', 47.39001, 8.57001),
    ], 15);
    const [bikes, scooters] = [...result.clusters].sort((a, b) => b.count - a.count);
    expect(bikes).toMatchObject({ count: 3, bikes: 2, providers: { lime: 2, voi: 1 }, bikeProviders: { lime: 1, voi: 1 } });
    expect(scooters).not.toHaveProperty('bikes');
    expect(scooters).not.toHaveProperty('bikeProviders');
  });

  it('adds up the bikes of the city totals it groups, by provider, and names none where they have none', () => {
    const city = (id: string, lat: number, lng: number, providers: Record<string, number>, bikeProviders?: Record<string, number>) => ({
      id: `city:fr:${id}`, city: id, lat, lng, count: Object.values(providers).reduce((a, b) => a + b, 0), providers,
      ...(bikeProviders ? { bikes: Object.values(bikeProviders).reduce((a, b) => a + b, 0), bikeProviders } : {}),
    });
    const paris = city('Paris', 48.8566, 2.3522, { dott: 50, voi: 30 }, { dott: 50, voi: 10 });
    const boulogne = city('Boulogne', 48.8397, 2.2399, { lime: 20, voi: 5 }, { voi: 5 });
    const lyon = city('Lyon', 45.764, 4.8357, { lime: 40 });
    const [group, other] = groupCityTotals([paris, boulogne, lyon], 6);
    expect(group).toMatchObject({ count: 105, bikes: 65, bikeProviders: { dott: 50, voi: 15 }, providers: { dott: 50, voi: 35, lime: 20 } });
    expect(other).not.toHaveProperty('bikes');
    expect(other).not.toHaveProperty('bikeProviders');
    const [france] = groupCityTotals([paris, boulogne, lyon], 4, () => 'France');
    expect(france).toMatchObject({ count: 145, bikes: 65, bikeProviders: { dott: 50, voi: 15 } });
  });

  it('returns raw vehicles above the clustering threshold', () => {
    const vehicles = [
      vehicle('lime-1', 'lime', 47.3769, 8.5417),
      vehicle('lime-2', 'lime', 47.37691, 8.54171),
    ];

    expect(clusterVehicles(vehicles, 16)).toEqual({ vehicles, clusters: [] });
  });
});

function city(id: string, lat: number, lng: number, providers: Record<string, number>): ScooterCluster {
  const count = Object.values(providers).reduce((total, value) => total + value, 0);
  return { id: `city:${id}`, city: id, lat, lng, count, providers };
}

describe('city totals', () => {
  const paris = city('Paris', 48.8566, 2.3522, { dott: 3000, lime: 1000 });
  const boulogne = city('Boulogne', 48.8397, 2.2399, { dott: 200 });
  const lyon = city('Lyon', 45.764, 4.8357, { voi: 900 });

  it('draws neighbouring cities as one total on the largest of them', () => {
    const [group, other] = groupCityTotals([boulogne, lyon, paris], 6);
    expect(group).toMatchObject({
      id: 'group:city:Paris', city: 'Paris, Boulogne', lat: paris.lat, lng: paris.lng,
      count: 4200, providers: { dott: 3200, lime: 1000 },
      bounds: { south: boulogne.lat, west: boulogne.lng, north: paris.lat, east: paris.lng },
    });
    expect(other).toBe(lyon);
  });

  it('leaves cities apart once they can be told apart', () => {
    expect(groupCityTotals([paris, boulogne, lyon], 12)).toEqual([paris, lyon, boulogne]);
  });

  it('draws one total per country when zoomed out to a continent', () => {
    const fr = (name: string, lat: number, lng: number, count: number) =>
      ({ ...city(name, lat, lng, { dott: count }), id: `city:fr:${name}` });
    const de = { ...city('Berlin', 52.52, 13.405, { voi: 700 }), id: 'city:de:Berlin' };
    const names: Record<string, string> = { fr: 'France', de: 'Germany' };
    const totals = groupCityTotals([fr('Paris', 48.8566, 2.3522, 3000), fr('Bordeaux', 44.8378, -0.5792, 500), de], 4,
      code => names[code]);
    expect(totals).toEqual([
      { id: 'country:fr', city: 'France', lat: 46.6, lng: 2.4, count: 3500, providers: { dott: 3500 },
        bounds: { south: 44.8378, west: -0.5792, north: 48.8566, east: 2.3522 } },
      { id: 'country:de', city: 'Germany', lat: 51.1, lng: 10.4, count: 700, providers: { voi: 700 },
        bounds: { south: 52.52, west: 13.405, north: 52.52, east: 13.405 } },
    ]);
    expect(groupCityTotals([fr('Paris', 48.8566, 2.3522, 3000), fr('Bordeaux', 44.8378, -0.5792, 500)], 5)
      .map(total => total.id)).toEqual(['city:fr:Paris', 'city:fr:Bordeaux']);
  });
});
