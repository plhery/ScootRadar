import type { ScooterCluster, Vehicle } from '@/lib/types';
import type { VehicleMode } from '@/lib/vehicleMode';

/**
 * The providers ticked in the filters, for each type apart (Desk [552], design A): those whose scooters are shown and
 * those whose bikes are, so that PubliBike's bikes can be hidden and its scooters kept. With Scooters chosen the
 * Filters sheet ticks the first, with Bikes the second, with Both each in its group.
 */
export interface ProviderTicks {
  scooters: ReadonlySet<string>;
  bikes: ReadonlySet<string>;
}

export type ProviderKind = 'scooter' | 'bike';

/** A list of the Filters sheet: the providers of a type in view, that type's counts, and its ticks. */
export interface ProviderGroup {
  kind: ProviderKind;
  providers: readonly string[];
  counts: Readonly<Record<string, number>>;
  enabled: ReadonlySet<string>;
}

const isBike = (vehicle: Pick<Vehicle, 'vehicle_type'>) => vehicle.vehicle_type !== undefined;

/** Whether the vehicle's provider is ticked for its type. */
export const vehicleTicked = (vehicle: Pick<Vehicle, 'provider' | 'vehicle_type'>, ticks: ProviderTicks): boolean =>
  (isBike(vehicle) ? ticks.bikes : ticks.scooters).has(vehicle.provider);

/**
 * The group's bikes of the provider: its bikeProviders' count, or, in an answer from before them (5 December 2026),
 * all of them with Bikes chosen and none otherwise, so that its providers are judged by the scooters' ticks.
 */
function bikesOf(cluster: Pick<ScooterCluster, 'providers' | 'bikeProviders'>, provider: string, mode: VehicleMode): number {
  if (cluster.bikeProviders) return Math.min(cluster.bikeProviders[provider] ?? 0, cluster.providers[provider] ?? 0);
  return mode === 'bike' ? cluster.providers[provider] ?? 0 : 0;
}

/** Adds the group's vehicles to each type's counts by provider, whatever is ticked, as the filters' rows count them. */
export function countClusterKinds(cluster: Pick<ScooterCluster, 'providers' | 'bikeProviders'>, mode: VehicleMode,
  scooterCounts: Record<string, number>, bikeCounts: Record<string, number>): void {
  for (const [provider, count] of Object.entries(cluster.providers)) {
    const bikes = bikesOf(cluster, provider, mode);
    if (count - bikes > 0) scooterCounts[provider] = (scooterCounts[provider] ?? 0) + count - bikes;
    if (bikes > 0) bikeCounts[provider] = (bikeCounts[provider] ?? 0) + bikes;
  }
}

/**
 * The group as the ticks leave it: of each provider its scooters where they are ticked and its bikes where they are,
 * counted again; null where none is left.
 */
export function tickedCluster<T extends ScooterCluster>(cluster: T, mode: VehicleMode, ticks: ProviderTicks): T | null {
  const providers: Record<string, number> = {};
  const bikeProviders: Record<string, number> = {};
  let count = 0;
  let bikes = 0;
  for (const [provider, total] of Object.entries(cluster.providers)) {
    const providerBikes = bikesOf(cluster, provider, mode);
    const kept = (ticks.scooters.has(provider) ? total - providerBikes : 0) + (ticks.bikes.has(provider) ? providerBikes : 0);
    if (kept <= 0) continue;
    providers[provider] = kept;
    count += kept;
    if (ticks.bikes.has(provider) && providerBikes > 0 && cluster.bikeProviders) {
      bikeProviders[provider] = providerBikes;
      bikes += providerBikes;
    }
  }
  if (count === 0) return null;
  const left: T = { ...cluster, count, providers };
  delete left.bikes;
  delete left.bikeProviders;
  return bikes ? { ...left, bikes, bikeProviders } : left;
}

/** The providers that rent each type in the view, or have one in it. */
export interface ProvidersHere {
  scooters: ReadonlySet<string>;
  bikes: ReadonlySet<string>;
}

/**
 * The providers on in the chosen mode, for what is not of one type (zones, parking bays) and for the dock's chips:
 * the scooters' ticks, the bikes', or with Both those on for a type they have `here`: Bolt, which rents no bikes in
 * Zürich, is off there once its scooters are, though its bikes stay ticked. One of both types here, or of neither, is on
 * in either set; so is every one while `here` is not known, before the catalogs are in.
 */
export function providersOn(mode: VehicleMode, ticks: ProviderTicks, here: ProvidersHere | null = null): ReadonlySet<string> {
  if (mode === 'scooter') return ticks.scooters;
  if (mode === 'bike') return ticks.bikes;
  const either = new Set([...ticks.scooters, ...ticks.bikes]);
  if (!here) return either;
  return new Set([...either].filter(provider => {
    const scooters = here.scooters.has(provider);
    return scooters === here.bikes.has(provider) || (scooters ? ticks.scooters : ticks.bikes).has(provider);
  }));
}
