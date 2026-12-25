import { PROVIDERS, PROVIDER_KEYS } from '@/generated/providers';
import type { CoveredCity, NearbyCoveredCity } from '@/lib/coveredCities';
import { formatList } from '@/lib/formatLocale';
import { viewportContainsPoint, type MapViewport } from '@/lib/geo';
import type { LoadFailure } from '@/lib/loadFailure';
import { nearestCities } from '@/lib/nearestCities';
import { formatMinimumRange } from '@/lib/rangeSlider';
import type { ScooterLoading } from '@/lib/scooterDataState';
import type { ScooterCluster, ScooterResponseMeta, Vehicle } from '@/lib/types';
import type { UiTextFormatter } from '@/lib/uiText';

/** How many cities the outside-coverage card offers. */
export const COVERAGE_CITY_COUNT = 3;

export interface FilterState {
  /** The range minimum in metres, on a step of the units in use (rangeSlider.ts); 0 or absent for none. */
  minRange?: number;
  enabledProviders: ReadonlySet<string>;
  /** Providers that operate in the viewport. */
  viewportProviders: readonly string[];
  /**
   * False with Both chosen while a provider here has one type off, though it is in enabledProviders for the other
   * (dockModel.ts): a town whose bikes are ticked off is hidden by the filters, not empty.
   */
  allProvidersOn?: boolean;
}

/** A filter is active when it can hide something here; providers elsewhere do not count. */
export function filtersActive({ minRange = 0, enabledProviders, viewportProviders, allProvidersOn = true }: FilterState): boolean {
  return minRange > 0 || !allProvidersOn || viewportProviders.some(provider => !enabledProviders.has(provider));
}

export type FilterSummaryPart =
  | { kind: 'providers'; names: string[] }
  /** In metres. */
  | { kind: 'range'; meters: number };

/** The parts of a line such as "Lime only · range 5 km or more", in that order. */
export function filterSummary({ minRange = 0, enabledProviders, viewportProviders }: FilterState): FilterSummaryPart[] {
  const parts: FilterSummaryPart[] = [];
  if (viewportProviders.some(provider => !enabledProviders.has(provider))) {
    const enabled = PROVIDER_KEYS.filter(key => enabledProviders.has(key));
    const here = enabled.filter(key => viewportProviders.includes(key));
    // The selection may consist of providers that only operate elsewhere.
    const names = (here.length > 0 ? here : enabled).map(key => PROVIDERS[key].name);
    if (names.length > 0) parts.push({ kind: 'providers', names });
  }
  if (minRange > 0) parts.push({ kind: 'range', meters: minRange });
  return parts;
}

export function formatFilterSummary(parts: readonly FilterSummaryPart[], formatter: UiTextFormatter): string {
  const { locale, region, t } = formatter;
  // "range 5 km or more", in whole kilometres or miles as the slider has it.
  const line = parts.map(part => part.kind === 'range'
    ? t('hidden.range', { distance: formatMinimumRange(part.meters, formatter) ?? '' })
    // "Lime and Voi", "Lime und Voi", "Lime et Voi", "Lime e Voi".
    : t('hidden.only', {
        names: formatList(part.names, locale, region),
      })
  ).join(' · ');
  // The range part starts in lower case because it usually follows the providers.
  return line.charAt(0).toLocaleUpperCase(locale) + line.slice(1);
}

/**
 * How many scooters the viewport holds when the filters are ignored: what the
 * filters hide once they hide everything. Null when the response cannot tell,
 * because the server already filtered by range or cut the list short.
 */
export function unfilteredCountInView({ meta, vehicles, clusters, viewport, serverMinRange = 0 }: {
  meta: Pick<ScooterResponseMeta, 'truncated'> | null;
  vehicles: readonly Pick<Vehicle, 'lat' | 'lng'>[];
  clusters: readonly Pick<ScooterCluster, 'lat' | 'lng' | 'providers'>[];
  viewport: MapViewport | null;
  /** The minRange of the query that produced the response, 0 or absent for none. */
  serverMinRange?: number;
}): number | null {
  if (!meta || !viewport || meta.truncated || serverMinRange > 0) return null;
  let count = 0;
  for (const vehicle of vehicles) {
    if (viewportContainsPoint(viewport, vehicle.lat, vehicle.lng)) count++;
  }
  for (const cluster of clusters) {
    if (!viewportContainsPoint(viewport, cluster.lat, cluster.lng)) continue;
    for (const providerCount of Object.values(cluster.providers)) count += providerCount;
  }
  return count;
}

export interface NothingToShowInput extends FilterState {
  /** Scooters shown in the viewport with the current filters. */
  count: number;
  /** Scooters drawn faded there where they were last seen: the map is not empty, and the dock says whose they are. */
  lastSeenCount?: number;
  loading: ScooterLoading | null;
  failure: LoadFailure | null;
  hasData: boolean;
  /** For the closest cities; null before the map has reported its viewport. */
  viewportCenter: [number, number] | null;
  /** The cities with scooter data, once the page has loaded them (useCities in useCatalogCoverage.ts). */
  cities?: readonly CoveredCity[] | null;
  /** From unfilteredCountInView(). */
  unfilteredCount: number | null;
  /** The town's scooters are away for the season, and none is known here: the map is empty for that, not for its filters. */
  offSeason?: boolean;
  /**
   * Scooters chosen in a town of bikes alone, as Paris: no scooter provider runs in the view, but a feed of bikes
   * alone does (providersForViewport with bikes).
   */
  bikesHere?: boolean;
  /**
   * Bikes alone chosen where scooter providers run but none that rents bikes, so that viewportProviders names none: the
   * view is covered, and only has no bikes.
   */
  scootersHere?: boolean;
  /**
   * Providers that run in the view but ScootRadar no longer shows there (unsupportedProviders.ts): with none other
   * the view is not outside coverage, its riders are told why it is empty.
   */
  unsupportedProviders?: readonly string[];
  /** Brands known to run in the view that ScootRadar doesn't show yet (meta.notYet): as unsupportedProviders. */
  notYetBrands?: readonly { id: string }[];
  /**
   * Providers gone from the view's town or on a break there (meta.departed, meta.onBreak), none of viewportProviders:
   * as unsupportedProviders, a town on its winter break not being outside coverage.
   */
  awayProviders?: readonly { provider: string }[];
}

export type NothingToShow =
  /** No provider operates here. */
  | { kind: 'outsideCoverage'; cities: NearbyCoveredCity[] }
  /** No scooter provider operates here, but bikes are shared: a town of bikes alone, with scooters chosen. */
  | { kind: 'bikesHere' }
  /**
   * Only providers ScootRadar no longer shows operate here, as Ryde in Drammen since 14 December 2026, brands it
   * doesn't show yet, or providers gone or on a break.
   */
  | { kind: 'unsupported' }
  /** hiddenCount is null when it is not known. */
  | { kind: 'filtersHideAll'; hiddenCount: number | null; summary: FilterSummaryPart[] }
  /** A covered area that has no scooters at the moment, or with bikes alone chosen no bikes. */
  | { kind: 'empty' };

/**
 * Why the map is empty, or null when it is not, is still loading its first
 * answer for this view, or a failure already explains it. A refresh keeps the
 * answer it had.
 */
export function nothingToShow(input: NothingToShowInput): NothingToShow | null {
  if (input.count > 0 || (input.lastSeenCount ?? 0) > 0 || input.loading === 'load' || input.failure || !input.hasData) return null;
  if (input.viewportProviders.length === 0) {
    // Scooters no longer shown, not shown yet, gone or on a break come before the town's bikes, as in the apps: a town
    // whose Voi is on its winter break, as Moss, has scooters, and its dock says whose and until when.
    if ((input.unsupportedProviders?.length ?? 0) + (input.notYetBrands?.length ?? 0) + (input.awayProviders?.length ?? 0) > 0) {
      return { kind: 'unsupported' };
    }
    if (input.bikesHere) return { kind: 'bikesHere' };
    if (input.scootersHere) return { kind: 'empty' };
    return {
      kind: 'outsideCoverage',
      cities: input.viewportCenter && input.cities ? nearestCities(input.cities, input.viewportCenter, COVERAGE_CITY_COUNT) : [],
    };
  }
  // Filters that are set but hide nothing are not the reason the map is empty.
  if (filtersActive(input) && input.unfilteredCount !== 0 && !input.offSeason) {
    return { kind: 'filtersHideAll', hiddenCount: input.unfilteredCount, summary: filterSummary(input) };
  }
  return { kind: 'empty' };
}
