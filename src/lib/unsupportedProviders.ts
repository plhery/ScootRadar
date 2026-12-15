import catalog from '../../data/unsupported-providers.json';
import notYetCatalog from '../../data/not-yet-providers.json';
import { PROVIDER_KEYS } from '@/generated/providers';
import type { NotYetBrand } from '@/generated/scooterApi';
import { providersForViewport } from '@/lib/catalogCoverage';
import { departedProvidersForViewport } from '@/lib/departedProviders';
import { boundsIntersect } from '@/lib/geo';
import type { MapBounds, ScooterResponse } from '@/lib/types';
import { SCOOTERS_ONLY, type VehicleKind } from '@/lib/vehicleKinds';

// Where an operator still rents scooters that ScootRadar no longer shows (data/unsupported-providers.json), as Ryde
// in its Swedish, German, Finnish and Norwegian towns since 14 December 2026, when Ryde blocked the account and the
// address the Mac's bridge read its map with (docs/ryde-bridge.md). The map lists the operator there greyed out,
// without a count, and a tap on it says why, so that a rider looking for it knows it is not a gap in the data.
// So are the brands known to rent scooters in a town where ScootRadar shows none of theirs yet
// (data/not-yet-providers.json), each with the first-party source that says so: their scooters are in their own app.

export interface UnsupportedArea {
  /** The id of the feed that was read there, as `ryde_app_se_umea`. */
  id: string;
  provider: string;
  city: string;
  country: string;
  bounds: MapBounds;
}

/**
 * The source of the failedSources entries that name an unsupported area, for the apps before meta.unsupported. The
 * map's own is dataHealth.ts's, kept apart so that the cache is not built from the map's code (unsupportedProviders.test.ts).
 */
const UNSUPPORTED_SOURCE = 'unsupported';

export const UNSUPPORTED_AREAS: readonly UnsupportedArea[] = catalog.providers.flatMap(({ provider, areas }) =>
  areas.map(area => ({ ...area, provider })));

/**
 * The providers ScootRadar no longer shows in the view, in catalogue order: those with an area of
 * UNSUPPORTED_AREAS meeting it, unless a feed of theirs that is still read meets it too (providersForViewport), as
 * Ryde's public feeds in Norway do. Scooters only: none for a view of bikes alone.
 */
export function unsupportedProvidersForViewport(bounds: MapBounds, kinds?: ReadonlySet<VehicleKind>): string[] {
  if (!(kinds ?? SCOOTERS_ONLY).has('scooter')) return [];
  const here = new Set(UNSUPPORTED_AREAS.filter(area => boundsIntersect(area.bounds, bounds)).map(area => area.provider));
  if (!here.size) return [];
  const supported = new Set(providersForViewport(bounds, kinds));
  return PROVIDER_KEYS.filter(key => here.has(key) && !supported.has(key));
}

/** A town where a brand rents scooters that ScootRadar doesn't show yet (data/not-yet-providers.json). */
export interface NotYetArea {
  /** As `lime_fr_le_havre`. */
  id: string;
  brand: NotYetBrand;
  city: string;
  country: string;
  bounds: MapBounds;
}

/** A brand of data/not-yet-providers.json, its id a provider key when ScootRadar shows it elsewhere. */
export interface NotYetCatalogBrand {
  id: string;
  name: string;
  areas: { id: string; city: string; country: string; bounds: MapBounds; source: string; checked: string; note?: string }[];
}

export const NOT_YET_BRANDS: readonly NotYetCatalogBrand[] = (notYetCatalog as { brands: NotYetCatalogBrand[] }).brands;

export const NOT_YET_AREAS: readonly NotYetArea[] = NOT_YET_BRANDS.flatMap(({ id, name, areas }) =>
  areas.map(area => ({ id: area.id, brand: { id, name }, city: area.city, country: area.country, bounds: area.bounds })));

/**
 * The brands known to rent scooters in the view that ScootRadar doesn't show yet, by name: those with an area of
 * NOT_YET_AREAS meeting it, unless a feed of theirs that is read meets it too (providersForViewport) or they are no
 * longer shown here (unsupportedProvidersForViewport), which says more. Scooters only.
 */
export function notYetBrandsForViewport(bounds: MapBounds, kinds?: ReadonlySet<VehicleKind>,
  areas: readonly NotYetArea[] = NOT_YET_AREAS): NotYetBrand[] {
  if (!(kinds ?? SCOOTERS_ONLY).has('scooter')) return [];
  const here = areas.filter(area => boundsIntersect(area.bounds, bounds));
  if (!here.length) return [];
  const shown = new Set([...providersForViewport(bounds, kinds), ...unsupportedProvidersForViewport(bounds, kinds)]);
  const brands = new Map<string, NotYetBrand>();
  for (const { brand } of here) if (!shown.has(brand.id)) brands.set(brand.id, brand);
  return [...brands.values()].sort((a, b) => a.name.localeCompare(b.name, 'en'));
}

/**
 * The answer with the providers ScootRadar no longer shows in the view (meta.unsupported), and their areas in
 * meta.failedSources as `unsupported:<area id>`: the apps built before meta.unsupported then show the provider as not
 * sharing data, greyed out as before, rather than with none of its scooters (docs/ryde-bridge.md). They are no failure
 * of the answer's own, so meta.partial is left as it was. With the brands not shown yet too (meta.notYet), and the
 * providers that have left the view's town within about a month (meta.departed, departedProviders.ts).
 */
export function withUnsupported<T extends Pick<ScooterResponse, 'meta'>>(response: T, bounds: MapBounds,
  kinds?: ReadonlySet<VehicleKind>, now = Date.now()): T {
  const unsupported = unsupportedProvidersForViewport(bounds, kinds);
  const notYet = notYetBrandsForViewport(bounds, kinds);
  const departed = departedProvidersForViewport(bounds, now, kinds);
  if (!unsupported.length && !notYet.length && !departed.length) return response;
  const meta = { ...response.meta };
  if (unsupported.length) {
    const areas = UNSUPPORTED_AREAS
      .filter(area => unsupported.includes(area.provider) && boundsIntersect(area.bounds, bounds))
      .map(area => `${UNSUPPORTED_SOURCE}:${area.id}`);
    meta.unsupported = unsupported;
    meta.failedSources = [...new Set([...response.meta.failedSources ?? [], ...areas])];
  }
  // The brands not shown yet are not in failedSources: the apps built before meta.notYet say nothing of them.
  if (notYet.length) meta.notYet = notYet;
  // Nor are those that have left the view's town: the apps built before meta.departed show them as before.
  if (departed.length) meta.departed = departed;
  return { ...response, meta };
}
