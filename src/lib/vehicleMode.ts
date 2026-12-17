import { reachesRange } from '@/lib/range';
import type { Vehicle } from '@/lib/types';
import { isBike, parseVehicleKinds, type VehicleKind } from '@/lib/vehicleKinds';

// Bikes beside scooters, in beta (docs/bikes-beta.md): what the web map shows, chosen at the top of its filters.
// Scooters, the default, asks for what every request asked for before bikes, and sends nothing; Bikes and Both send
// vehicles=, in the request and in the page's address alike.

/** Scooters alone (the default), bikes alone, or both. */
export type VehicleMode = 'scooter' | 'bike' | 'both';

/** In the order of the filters' control. */
export const VEHICLE_MODES: readonly VehicleMode[] = ['scooter', 'bike', 'both'];

/** The vehicles= value of a mode: none for scooters, which a request without one is given. */
export function vehiclesParam(mode: VehicleMode): string | null {
  return mode === 'bike' ? 'bike' : mode === 'both' ? 'scooter,bike' : null;
}

/**
 * The mode a vehicles= value asks for, in either order ("bike,scooter" is Both); undefined for none, or a value the
 * cache would refuse.
 */
export function parseVehicleMode(value: string | null): VehicleMode | undefined {
  if (value === null) return undefined;
  const kinds = parseVehicleKinds(value);
  if (!kinds) return undefined;
  if (kinds.has('bike')) return kinds.has('scooter') ? 'both' : 'bike';
  return 'scooter';
}

export const showsBikes = (mode: VehicleMode): boolean => mode !== 'scooter';

const MODE_KINDS: Record<VehicleMode, ReadonlySet<VehicleKind>> = {
  scooter: new Set(['scooter']), bike: new Set(['bike']), both: new Set(['scooter', 'bike']),
};
/** The kinds a mode asks for, as the catalogs' coverage takes them (catalogCoverage.ts). */
export const modeKinds = (mode: VehicleMode): ReadonlySet<VehicleKind> => MODE_KINDS[mode];

/**
 * Whether the mode shows the vehicle: the answer for another mode stays on the map until the new one is in, as
 * it does for another view, and shows only what this one asks for meanwhile.
 */
export function showsVehicle(mode: VehicleMode, vehicle: Pick<Vehicle, 'vehicle_type'>): boolean {
  return mode === 'both' || (mode === 'bike') === isBike(vehicle);
}

/** What the map's words call what it shows: scooters as before, bikes, or vehicles for both. */
export type VehicleNoun = 'scooter' | 'bike' | 'vehicle';

export function vehicleNoun(mode: VehicleMode): VehicleNoun {
  return mode === 'bike' ? 'bike' : mode === 'both' ? 'vehicle' : 'scooter';
}

/**
 * The range minimum the mode applies, in metres: none with bikes alone, as the cache judges scooters alone by it
 * (no minRange is sent then).
 */
export function appliedMinimumRange(minRange: number, mode: VehicleMode): number {
  return mode === 'bike' ? 0 : minRange;
}

/**
 * Whether a vehicle the map filters itself reaches the range minimum, as the cache judges it: a scooter by its range,
 * or by its battery times `full`, how far a full battery takes its app's scooters (range.ts); every bike, which rides
 * with a flat battery and is never judged by its app's scooters' figure.
 */
export function reachesMinimumRange(vehicle: Pick<Vehicle, 'battery' | 'range_m' | 'vehicle_type'>, minRange: number, full: number): boolean {
  return isBike(vehicle) || reachesRange(vehicle, minRange, full);
}

/** "ebike" for a bike with a motor; "bike" for one pedalled, and for a kind this map does not know yet. */
export function bikeKind(vehicle: Pick<Vehicle, 'vehicle_type'>): 'ebike' | 'bike' | null {
  if (!isBike(vehicle)) return null;
  return vehicle.vehicle_type === 'ebike' ? 'ebike' : 'bike';
}

/** A cargo bike (Vehicle.cargo), as nextbike's CARGObikes: its card and its marker's name say so, beside its kind. */
export function isCargoBike(vehicle: Pick<Vehicle, 'vehicle_type' | 'cargo'>): boolean {
  return isBike(vehicle) && vehicle.cargo === true;
}

/** A bike that says no battery and is not an e-bike: pedalled, as its card says where the battery would be. */
export function isPedalBike(vehicle: Pick<Vehicle, 'vehicle_type' | 'battery'>): boolean {
  return bikeKind(vehicle) === 'bike' && vehicle.battery === null;
}
