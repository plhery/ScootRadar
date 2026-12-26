import { describe, expect, it } from 'vitest';
import { storedZone, zonesForAll, type MapZone, type ZoneKind } from '../src/lib/zones';
import type { Vehicle } from '../src/lib/types';
import { createZoneEdges } from './zoneEdges';

const LAT = 47, LNG = 8, KM_LAT = 1 / 110.54, KM_LNG = 1 / (111.32 * Math.cos(LAT * Math.PI / 180));
/** A square of `km` a side whose south-west corner lies that many km east of the town's. */
const square = (km: number, east = 0): [number, number][] => {
  const [s, w, n, e] = [LAT, LNG + east * KM_LNG, LAT + km * KM_LAT, LNG + (east + km) * KM_LNG];
  return [[s, w], [s, e], [n, e], [n, w], [s, w]];
};
const zone = (id: string, kind: ZoneKind, ...polygons: MapZone['polygons']) => storedZone({ id, provider: 'gcoo', kind, polygons });
/** Scooters on a line through the middle of the first km east of `east`. */
const stand = (count: number, east: number, type?: Vehicle['vehicle_type']) => Array.from({ length: count }, (_, index) => ({
  lat: LAT + KM_LAT / 2, lng: LNG + (east + (index + 0.5) / count) * KM_LNG, ...(type ? { vehicle_type: type } : {}) }) as Vehicle);
const coverage = [{ south: 46.5, west: 7.5, north: 47.5, east: 8.8 }];
const feed = (id: string, provider: string, vehicles: Vehicle[]) => ({ id, provider, coverage, vehicles });
const drawn = (zones: ReturnType<typeof zone>[]) => zonesForAll(zones, false).map(item => [item.id, item.polygons.length]);

describe('an operator\'s own edge', () => {
  // The town from 0 to 5 km east, and a stretch past the operator's edge from 10 km.
  const past = zone('past', 'noRide', [square(3, 10)]);
  const park = zone('park', 'noRide', [square(2, 3)]);

  it('is the area where the others\' scooters stand and next to none of its own', async () => {
    const told = createZoneEdges(() => [feed('gcoo', 'gcoo', [...stand(98, 0), ...stand(2, 10)]), feed('lime', 'lime', stand(20, 10))]);
    const zones = await told('gcoo', [past, park, zone('both', 'noParking', [square(3, 10)], [square(2, 3)])]);
    expect(drawn(zones)).toEqual([['park', 1], ['both', 1]]);
    // For its own riders alone, all of it.
    expect(zonesForAll(zones, true).map(item => [item.id, item.polygons.length])).toEqual([['past', 1], ['park', 1], ['both', 2]]);
  });

  it('is not told from few scooters, bikes, a small area, or one its own scooters stand in', async () => {
    const told = async (own: Vehicle[], others: Vehicle[], area = past) =>
      drawn(await createZoneEdges(() => [feed('gcoo', 'gcoo', own), feed('lime', 'lime', others)])('gcoo', [area])).length;
    expect(await told(stand(100, 0), stand(20, 10))).toBe(0);
    expect(await told(stand(100, 0), stand(9, 10))).toBe(1);
    expect(await told(stand(100, 0), stand(20, 10, 'bike'))).toBe(1);
    expect(await told(stand(19, 0), stand(20, 10))).toBe(1);
    expect(await told([...stand(97, 0), ...stand(3, 10)], stand(100, 10))).toBe(1);
    expect(await told([...stand(98, 0), ...stand(2, 10)], stand(19, 10))).toBe(1);
    expect(await told(stand(100, 0), stand(20, 10), zone('square', 'noRide', [square(0.9, 10)]))).toBe(1);
    expect(await told(stand(100, 0), stand(20, 10), zone('slow', 'slow', [square(3, 10)]))).toBe(1);
    // In a hole of it, as the town itself is of what lies around it.
    expect(await told(stand(100, 0), stand(20, 10), zone('around', 'noParking', [square(3, 10), square(1, 10)]))).toBe(1);
  });

  it('is not a place kept clear of everyone\'s, with fewer of the others\' scooters than around it', async () => {
    const airport = zone('airport', 'noRide', [square(3, 10)]);
    const told = async (around: number) => drawn(await createZoneEdges(() => [feed('gcoo', 'gcoo', stand(100, 0)),
      feed('lime', 'lime', [...stand(18, 10), ...stand(around, 13)]), feed('voi', 'voi', stand(500, 20))])('gcoo', [airport])).length;
    expect(await told(20)).toBe(0);
    expect(await told(60)).toBe(1);
  });

  it('is counted, as are the bans that many of the others\' scooters stand in and none of its own', async () => {
    const counts = async (inside: number, around: number, own = 0) => {
      const told = createZoneEdges(() => [feed('gcoo', 'gcoo', [...stand(100, 0), ...stand(own, 10)]),
        feed('lime', 'lime', [...stand(inside, 10), ...stand(around, 13)])]);
      await told('gcoo', [past]);
      return told.counts();
    };
    expect(await counts(20, 20)).toEqual([{ feed: 'gcoo', edges: 1, doubted: 0 }]);
    expect(await counts(20, 80)).toEqual([{ feed: 'gcoo', edges: 0, doubted: 1 }]);
    expect(await counts(19, 80)).toEqual([{ feed: 'gcoo', edges: 0, doubted: 0 }]);
    expect(await counts(20, 80, 1)).toEqual([{ feed: 'gcoo', edges: 0, doubted: 0 }]);
  });

  it('is told of a whole region from a tenth of its own scooters, but not of a town that parks at marked places alone', async () => {
    const region = zone('region', 'noParking', [square(8, 10)]);
    const told = async (inside: number, others: number) => drawn(await createZoneEdges(() => [
      feed('gcoo', 'gcoo', [...stand(100 - inside, 0), ...stand(inside, 10)]), feed('lime', 'lime', stand(others, 10))])('gcoo', [region])).length;
    expect(await told(10, 40)).toBe(0);
    expect(await told(10, 20)).toBe(1);
    expect(await told(95, 1000)).toBe(1);
  });

  it('stays one through the night, and until its own scooters stand there', async () => {
    let [own, others] = [stand(100, 0), stand(20, 10)];
    const told = createZoneEdges(() => [feed('gcoo', 'gcoo', own), feed('lime', 'lime', others)]);
    const count = async () => drawn(await told('gcoo', [past])).length;
    expect(await count()).toBe(0);
    others = stand(2, 10);
    expect(await count()).toBe(0);
    own = [];
    expect(await count()).toBe(0);
    own = [...stand(90, 0), ...stand(10, 10)];
    expect(await count()).toBe(1);
    own = stand(100, 0);
    expect(await count()).toBe(1);
  });
});
