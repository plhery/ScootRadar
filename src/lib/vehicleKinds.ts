import type { Vehicle } from '@/generated/scooterApi';

// Bikes beside scooters, in beta: a vehicle with a vehicle_type is a bike, "ebike" or "bike"; one without, a
// standing e-scooter, as every vehicle was before. The cache keeps both, and answers bikes only to a request
// whose vehicles parameter asks for them, so the apps built before it are given scooters alone.

/** The kinds a request may ask for with vehicles=, as a comma-separated list: scooters, bikes, or both. */
export type VehicleKind = 'scooter' | 'bike';

export const VEHICLE_KINDS: readonly VehicleKind[] = ['scooter', 'bike'];

/** What every request asks for that names none. */
export const SCOOTERS_ONLY: ReadonlySet<VehicleKind> = new Set(['scooter']);

/** Scooters and bikes: where the website's search finds data, whatever its map shows (catalogCoverage.ts). */
export const ALL_VEHICLE_KINDS: ReadonlySet<VehicleKind> = new Set(VEHICLE_KINDS);

/** The values of Vehicle.vehicle_type the cache sets. A client shows one it does not know as a bike. */
export const BIKE_TYPES = ['ebike', 'bike'] as const;
export type BikeType = typeof BIKE_TYPES[number];

export const isBike = (vehicle: Pick<Vehicle, 'vehicle_type'>): boolean => vehicle.vehicle_type !== undefined;

export const kindOf = (vehicle: Pick<Vehicle, 'vehicle_type'>): VehicleKind => isBike(vehicle) ? 'bike' : 'scooter';

/** Whether a request asking for `kinds` (scooters alone when absent) is given the vehicle. */
export const wantsKind = (kinds: ReadonlySet<VehicleKind> | undefined, vehicle: Pick<Vehicle, 'vehicle_type'>): boolean =>
  (kinds ?? SCOOTERS_ONLY).has(kindOf(vehicle));

/** Whether a request asking for `kinds` (scooters alone when absent) is given bikes. */
export const wantsBikes = (kinds: ReadonlySet<VehicleKind> | undefined): boolean => (kinds ?? SCOOTERS_ONLY).has('bike');

/** The vehicles= parameter's kinds: null for one that names none, or a kind it does not know. */
export function parseVehicleKinds(value: string | null): ReadonlySet<VehicleKind> | null {
  if (value === null) return SCOOTERS_ONLY;
  const kinds = value.split(',').map(kind => kind.trim().toLowerCase()).filter(Boolean);
  if (!kinds.length || kinds.some(kind => !(VEHICLE_KINDS as readonly string[]).includes(kind))) return null;
  return new Set(kinds as VehicleKind[]);
}
