import { expect, it } from 'vitest';
import type { Vehicle } from '../src/lib/types';
import { checkMap, fullestSpot, inStorehouse, type CheckedTown } from './mapChecks';

const at = (lat: number, lng: number, more: Partial<Vehicle> = {}) => ({ lat, lng, ...more }) as Vehicle;
const many = (count: number, make: (index: number) => Vehicle) => Array.from({ length: count }, (_, index) => make(index));
/** Vehicles a kilometre or more apart, and some within 60 m of one spot. */
const spread = (count: number) => many(count, index => at(43 + Math.floor(index / 10) * 0.01, -77.6 + index % 10 * 0.02));
const heap = (count: number, more: Partial<Vehicle> = {}) => many(count, index => at(43.2 + index % 5 * 0.0001, -77.6 + index % 7 * 0.0001, more));

it('counts how many vehicles stand in the fullest spot of 180 m, not those at a station', () => {
  expect(fullestSpot([...spread(20), ...heap(40)])).toEqual({ free: 60, heap: 40 });
  expect(fullestSpot([...spread(40), ...heap(40, { station_id: 'depot' })]).heap).toBe(1);
  expect(fullestSpot(heap(29))).toEqual({ free: 29, heap: 0 });
});

it('tells a whole fleet in its storehouse from one with some still out, bikes at stations or a handful', () => {
  expect(inStorehouse(heap(13))).toBe(true);
  expect(inStorehouse([...spread(1), ...heap(93)])).toBe(true);
  // Syracuse's, with 17 scooters out; Zenica's, with 14 bikes at stations; ten scooters are too few to tell from nine.
  expect(inStorehouse([...spread(8), ...heap(64)])).toBe(false);
  expect(inStorehouse([...heap(35), ...many(14, index => at(43.21 + index * 0.003, -77.6, { station_id: `s${index}` }))])).toBe(false);
  expect(inStorehouse(heap(9))).toBe(false);
  expect(inStorehouse([])).toBe(false);
});

it('names the feeds with half their vehicles or more in one spot', async () => {
  const { heaps } = await checkMap([
    { id: 'us:veo_us_rochester', provider: 'veo', vehicles: [...spread(20), ...heap(40)] },
    { id: 'us:lime_us_rochester', provider: 'lime', vehicles: [...spread(41), ...heap(40)] },
  ], []);
  expect(heaps).toEqual([{ feed: 'us:veo_us_rochester', provider: 'veo', vehicles: 60, heap: 40 }]);
});

it('names the towns that open on none of the vehicles they have', async () => {
  const bounds = { south: 47.9, west: 7.7, north: 48.1, east: 8 };
  const towns: CheckedTown[] = [
    { id: 'de:Beside', center: [48, 7.85], bounds, bikes: false },
    { id: 'de:There', center: [48.05, 7.9], bounds, bikes: false },
    { id: 'de:Bikes', center: [48.05, 7.9], bounds, bikes: true },
    { id: 'de:Elsewhere', center: [52, 13], bounds: { south: 51.9, west: 12.9, north: 52.1, east: 13.1 }, bikes: false },
  ];
  // 0.9 km north of the second centre, and 0.6 km east of the first.
  const vehicles = [...many(15, () => at(48.058, 7.9)), ...many(5, () => at(48, 7.8582)), ...many(20, () => at(48, 7.95, { vehicle_type: 'bike' }))];
  expect((await checkMap([{ id: 'germany:x', provider: 'bolt', vehicles }], towns)).openOnNothing)
    .toEqual([{ town: 'de:Beside', vehicles: 20 }, { town: 'de:Bikes', vehicles: 20 }]);
  // Too few vehicles to tell.
  expect((await checkMap([{ id: 'germany:x', provider: 'bolt', vehicles: vehicles.slice(1) }], towns)).openOnNothing).toHaveLength(1);
});
