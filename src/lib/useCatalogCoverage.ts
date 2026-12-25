'use client';

import { useEffect, useSyncExternalStore } from 'react';
import type { NotYetBrand } from '@/generated/scooterApi';
import type { ActiveSeasonalPause } from '@/lib/seasonalPauses';
import { afterStreets } from '@/lib/streetsFirst';
import type { MapBounds } from '@/lib/types';
import type { VehicleKind } from '@/lib/vehicleKinds';

// Where the operators run and when a town's season is closed, read from the catalogs of every country
// (catalogCoverage.ts, seasonalPauses.ts): 535 KB of the map page's code, 115 KB compressed. The first scooters
// need none of it: the start city and the closest cities come from the list of cities the catalogs' generator
// writes (coveredCities.ts), and each answer names the apps that run in its view (meta.availableProviders). So the
// page loads them once the map is up, its first answer is in and its first streets are drawn (streetsFirst.ts), after
// what these need rather than beside it; at once where the answer has nothing in view, as they then say why. Until then the filter and the dock go by the answer's apps, and by those it names as no longer shown
// (meta.unsupported) or not shown yet (meta.notYet), no season notice is given, and a remembered place has no "No data" tag. They are loaded once, and asked for again at the next answer if they failed.

export interface CatalogCoverage {
  /** With bikes in `kinds`, the providers of the feeds of bikes alone too (catalogCoverage.ts). */
  providersForViewport: (bounds: MapBounds, kinds?: ReadonlySet<VehicleKind>) => string[];
  bikeOnlyProvidersForViewport: (bounds: MapBounds) => string[];
  isPointCovered: (lat: number, lng: number, kinds?: ReadonlySet<VehicleKind>) => boolean;
  /** The season of the town at the point, its scooters' by default, its bikes' for a rider who asks for them (seasonAt). */
  seasonalPause: (point: [number, number] | null, now: number, seasonOver: ReadonlySet<string>, kinds?: ReadonlySet<VehicleKind>) => ActiveSeasonalPause | null;
  /** The providers ScootRadar no longer shows in the view, of those that run there (unsupportedProviders.ts). */
  unsupportedProvidersForViewport: (bounds: MapBounds, kinds?: ReadonlySet<VehicleKind>) => string[];
  /** The brands known to run in the view that ScootRadar doesn't show yet (unsupportedProviders.ts). */
  notYetBrandsForViewport: (bounds: MapBounds, kinds?: ReadonlySet<VehicleKind>) => NotYetBrand[];
}

let coverage: CatalogCoverage | null = null;
let failed = false;
let loading: Promise<void> | null = null;
const listeners = new Set<() => void>();

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => { listeners.delete(listener); };
}
const get = () => coverage;
const getServer = () => null;

/** Loads the catalogs, once; a load that failed is tried again at the next call. */
export function loadCatalogCoverage(): Promise<void> {
  if (coverage) return Promise.resolve();
  loading ??= Promise.all([import('@/lib/catalogCoverage'), import('@/lib/seasonalPauses'), import('@/lib/unsupportedProviders')]).then(
    ([{ providersForViewport, bikeOnlyProvidersForViewport, isPointCovered }, { seasonAt }, { unsupportedProvidersForViewport, notYetBrandsForViewport }]) => {
      coverage = {
        providersForViewport,
        bikeOnlyProvidersForViewport,
        isPointCovered,
        seasonalPause: seasonAt,
        unsupportedProvidersForViewport,
        notYetBrandsForViewport: (bounds, kinds) => notYetBrandsForViewport(bounds, kinds),
      };
      for (const listener of listeners) listener();
    },
    () => {
      loading = null;
      failed = true;
      for (const listener of listeners) listener();
    },
  );
  return loading;
}

/** Forgets the catalogs loaded: for the tests. */
export function resetCatalogCoverage(): void {
  coverage = null;
  failed = false;
  loading = null;
}

/** The catalogs' coverage, once `answer` is set (any value but null), the streets are drawn and they have loaded; null until then. */
export function useCatalogCoverage(answer: unknown): CatalogCoverage | null {
  useEffect(() => {
    if (answer !== null) return afterStreets(() => void loadCatalogCoverage());
  }, [answer]);
  return useSyncExternalStore(subscribe, get, getServer);
}

const getFailed = () => failed;
const getServerFailed = () => false;

/** Whether the catalogs failed to load, so that the map no longer waits for them; they are asked for again all the same. */
export function useCatalogCoverageFailed(): boolean {
  return useSyncExternalStore(subscribe, getFailed, getServerFailed);
}
