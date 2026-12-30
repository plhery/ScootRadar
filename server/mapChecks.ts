import type { FeedSnapshot } from '../src/lib/scooterSnapshots';
import type { MapBounds } from '../src/lib/types';
import { isBike } from '../src/lib/vehicleKinds';
import { runInSlices } from './inSlices';

// What a rider would see wrong on the map though every feed answers, looked for in the snapshot a few times a day: a
// look at 100 towns on 25 December 2026 found scooters in a storehouse shown as free, and towns opening on nothing.
// docs/OBSERVABILITY.md, "What a rider would see wrong".

/** A spot is three by three of these cells, some 180 m a side. */
const CELL_DEG = 1 / 1_855;
/** Half of a feed's vehicles in one spot, and no fewer than this, are in a storehouse rather than in the street. */
const HEAP_MIN = 30;
const HEAP_SHARE = 0.5;
/** Nine in ten of a feed's vehicles in one spot, and no fewer than this, are its whole fleet, taken in (inStorehouse). */
const TAKEN_IN_MIN = 10;
const TAKEN_IN_SHARE = 0.9;
/** What a phone shows of a town as it opens, at zoom 16: 1 km up and down, half a km to each side. */
const VIEW_LAT = 1 / 111.2;
const VIEW_KM_LNG = 0.5;
/** A town with fewer vehicles may well have none at its centre. */
const TOWN_MIN = 20;
/** Towns are looked up by square of a tenth of a degree. */
const SQUARES = 10;
const SLICE_MS = 20;
const VEHICLES_A_STEP = 2_000;

type CheckedFeed = Pick<FeedSnapshot, 'id' | 'provider' | 'vehicles'>;
export interface CheckedTown { id: string; center: readonly [number, number]; bounds: MapBounds; /** A town of bikes alone. */ bikes: boolean }

export interface MapChecks {
  at: number;
  /** The feeds with half their vehicles or more in one spot, with how many stand there. */
  heaps: { feed: string; provider: string; vehicles: number; heap: number }[];
  /** The towns that open on none of the vehicles they have, with how many those are. */
  openOnNothing: { town: string; vehicles: number }[];
}

/** How many of the vehicles stand in the fullest spot; not those at a station, which stand together anywhere. */
export function fullestSpot(vehicles: CheckedFeed['vehicles'], atLeast = HEAP_MIN): { free: number; heap: number } {
  const free = vehicles.filter(vehicle => !vehicle.station_id);
  if (free.length < atLeast) return { free: free.length, heap: 0 };
  const cells = new Map<number, number>();
  // One row's cells are as wide as the feed's first vehicle's: a feed is a town or a region.
  const lngCells = Math.cos(free[0].lat * Math.PI / 180) / CELL_DEG;
  const key = (row: number, column: number) => row * 1_000_000 + column;
  for (const { lat, lng } of free) {
    const at = key(Math.floor((lat + 90) / CELL_DEG), Math.floor((lng + 180) * lngCells));
    cells.set(at, (cells.get(at) ?? 0) + 1);
  }
  let heap = 0;
  for (const at of cells.keys()) {
    let spot = 0;
    for (const row of [-1, 0, 1]) for (const column of [-1, 0, 1]) spot += cells.get(at + key(row, column)) ?? 0;
    heap = Math.max(heap, spot);
  }
  return { free: free.length, heap };
}

/**
 * Whether a feed's vehicles are its fleet in the storehouse: next to all of them in one spot. In a season's break they are
 * not to rent, whatever the feed says: Veo's lists its fleet in store as free all winter (collectFeed.ts, which asks this
 * of Veo's then, and of any feed whose operator has left the town). Otherwise it says too little to hide them, as ten
 * scooters may well wait at one railway station.
 */
export const inStorehouse = (vehicles: CheckedFeed['vehicles']): boolean => vehicles.length >= TAKEN_IN_MIN
  && fullestSpot(vehicles, TAKEN_IN_MIN).heap >= vehicles.length * TAKEN_IN_SHARE;

/** Looks through the vehicles of all the feeds, in slices between which others are answered. */
export async function checkMap(feeds: readonly CheckedFeed[], towns: readonly CheckedTown[], now = Date.now()): Promise<MapChecks> {
  return runInSlices(function* () {
    const counted = towns.map(town => ({ ...town, vehicles: 0, inView: 0, viewLng: VIEW_KM_LNG / (111.32 * Math.cos(town.center[0] * Math.PI / 180)) }));
    const square = (lat: number, lng: number) => Math.floor((lat + 90) * SQUARES) * 10_000 + Math.floor((lng + 180) * SQUARES);
    const bySquare = new Map<number, typeof counted>();
    for (const town of counted) {
      const { south, west, north, east } = town.bounds;
      for (let row = Math.floor((south + 90) * SQUARES); row <= Math.floor((north + 90) * SQUARES); row++) {
        for (let column = Math.floor((west + 180) * SQUARES); column <= Math.floor((east + 180) * SQUARES); column++) {
          const at = row * 10_000 + column;
          const here = bySquare.get(at);
          if (here) here.push(town); else bySquare.set(at, [town]);
        }
      }
      yield;
    }
    const heaps: MapChecks['heaps'] = [];
    for (const { id, provider, vehicles } of feeds) {
      const { free, heap } = fullestSpot(vehicles);
      if (heap >= HEAP_MIN && heap >= free * HEAP_SHARE) heaps.push({ feed: id, provider, vehicles: free, heap });
      yield;
      for (let index = 0; index < vehicles.length; index++) {
        const { lat, lng } = vehicles[index];
        const bike = isBike(vehicles[index]);
        for (const town of bySquare.get(square(lat, lng)) ?? []) {
          const { south, west, north, east } = town.bounds;
          if (town.bikes !== bike || lat < south || lat > north || lng < west || lng > east) continue;
          town.vehicles++;
          if (Math.abs(lat - town.center[0]) <= VIEW_LAT && Math.abs(lng - town.center[1]) <= town.viewLng) town.inView++;
        }
        if (index % VEHICLES_A_STEP === VEHICLES_A_STEP - 1) yield;
      }
    }
    return { at: now, heaps, openOnNothing: counted.filter(town => town.vehicles >= TOWN_MIN && !town.inView)
      .map(({ id, vehicles }) => ({ town: id, vehicles })) };
  }(), SLICE_MS);
}
