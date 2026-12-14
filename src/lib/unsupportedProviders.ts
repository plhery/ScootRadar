import catalog from '../../data/unsupported-providers.json';
import { PROVIDER_KEYS } from '@/generated/providers';
import { providersForViewport } from '@/lib/catalogCoverage';
import { boundsIntersect } from '@/lib/geo';
import type { MapBounds, ScooterResponse } from '@/lib/types';
import { SCOOTERS_ONLY, type VehicleKind } from '@/lib/vehicleKinds';

// Where an operator still rents scooters that ScootRadar no longer shows (data/unsupported-providers.json), as Ryde
// in its Swedish, German, Finnish and Norwegian towns since 14 December 2026, when Ryde blocked the account and the
// address the Mac's bridge read its map with (docs/ryde-bridge.md). The map lists the operator there greyed out,
// without a count, and a tap on it says why, so that a rider looking for it knows it is not a gap in the data.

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

/**
 * The answer with the providers ScootRadar no longer shows in the view (meta.unsupported), and their areas in
 * meta.failedSources as `unsupported:<area id>`: the apps built before meta.unsupported then show the provider as not
 * sharing data, greyed out as before, rather than with none of its scooters (docs/ryde-bridge.md). They are no failure
 * of the answer's own, so meta.partial is left as it was.
 */
export function withUnsupported<T extends Pick<ScooterResponse, 'meta'>>(response: T, bounds: MapBounds,
  kinds?: ReadonlySet<VehicleKind>): T {
  const unsupported = unsupportedProvidersForViewport(bounds, kinds);
  if (!unsupported.length) return response;
  const areas = UNSUPPORTED_AREAS
    .filter(area => unsupported.includes(area.provider) && boundsIntersect(area.bounds, bounds))
    .map(area => `${UNSUPPORTED_SOURCE}:${area.id}`);
  const failedSources = [...new Set([...response.meta.failedSources ?? [], ...areas])];
  return { ...response, meta: { ...response.meta, unsupported, failedSources } };
}
