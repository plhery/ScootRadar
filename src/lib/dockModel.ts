import { COVERED_CITY_TOTAL, COVERED_COUNTRY_TOTAL } from '@/generated/mapStart';
import { PROVIDERS, PROVIDER_KEYS } from '@/generated/providers';
import type { DepartedProvider, NotYetBrand, ProviderBreak } from '@/generated/scooterApi';
import type { CoveredCity, NearbyCoveredCity } from '@/lib/coveredCities';
import { deviceTime } from '@/lib/dataExpiry';
import { providerHealth, providersDownNotice, type ProviderHealth } from '@/lib/dataHealth';
import { boundsIntersect, viewportContainsPoint, type MapViewport } from '@/lib/geo';
import { failureReasonKey, type LoadFailure, type MapMaintenance } from '@/lib/loadFailure';
import { CITY_OVERVIEW_MAX_ZOOM } from '@/lib/mapCoverage';
import {
  nothingToShow,
  type FilterSummaryPart,
} from '@/lib/nothingToShow';
import { activeCurfew, type RentalCurfew } from '@/lib/rentalCurfews';
import type { ActiveSeasonalPause } from '@/lib/seasonalPauses';
import type { LastSeenStatus, ScooterLoading } from '@/lib/scooterDataState';
import type { MapBounds, ScooterResponseMeta } from '@/lib/types';
import type { UiText, UiTextFormatter } from '@/lib/uiText';
import type { VehicleMode } from '@/lib/vehicleMode';
import { vehicleText } from '@/lib/vehicleWords';
import { formatCityDistance, walkingMinutes } from '@/lib/walking';

const LIVE_MAX_AGE_MS = 90_000;
/** Data the server could not renew is called delayed from this age (ScooterDockStatus.delayedAfter on iOS). */
const DELAYED_MIN_AGE_MS = 5 * 60_000;
const MINUTE_MS = 60_000;
const HOUR_MS = 3_600_000;

export function originInViewport(origin: [number, number] | null, viewport: MapViewport | null): boolean {
  return origin !== null && viewport !== null && viewportContainsPoint(viewport, origin[0], origin[1]);
}

export interface DockChip {
  provider: string;
  name: string;
  /** Scooters of this provider in the viewport, whether or not it is switched on. */
  count: number;
  /** Switched on in the filters (aria-pressed). */
  enabled: boolean;
  /** Drawn as selected: switched on while at least one other provider here is off. */
  selected: boolean;
  /** Not sharing data, so nothing in view: dashed, never selected, with a warning icon. */
  down: boolean;
  /**
   * Runs here, but ScootRadar no longer shows it (data/unsupported-providers.json): greyed, last, with an info icon
   * and no count. A tap explains why rather than filtering anything.
   */
  unsupported: boolean;
  /**
   * A brand known to rent scooters here that ScootRadar doesn't show yet (data/not-yet-providers.json), which need not
   * be a provider of the catalog: greyed as an unsupported one, after those, and a tap says its scooters are in its app.
   */
  notYet: boolean;
  /**
   * Gone from the town for about a month, or on a seasonal break (providersAway): greyed after the providers counted,
   * a waving hand or a snowman in place of a count, never selected; a tap says it has left, or when it is back.
   */
  away?: ProviderAway;
  /**
   * Its scooters drawn faded in the viewport where they were last seen, counted apart: how many, when,
   * and whether new positions are on their way (a spinner). Null without any.
   */
  faded: { count: number; seenAt: number; updating: boolean } | null;
}

/** A greyed chip or row that was tapped: whose, by name, and whether no longer shown here, not shown yet, or away. */
export interface UnshownProvider {
  provider: string;
  name: string;
  notYet: boolean;
  away?: ProviderAway;
}

/**
 * A provider of the view listed greyed because it is away (meta.departed, meta.onBreak): gone from the town within
 * about a month, as Bird from Zürich on 7 December 2026, with the town and the day, or its scooters alone, where it
 * still rents bikes (bikesStay), as Dott in Bruxelles; or on a seasonal break in it, with when its scooters are back if
 * that is known.
 */
export type ProviderAway =
  | { kind: 'departed'; provider: string; name: string; city: string; left: string; bikesStay?: boolean }
  | { kind: 'onBreak'; provider: string; name: string; city: string; back?: string; untilClear?: boolean };

/** Why a provider is away, for its chip's words. */
type AwayReason = { kind: ProviderAway['kind']; bikesStay?: boolean };

/** A waving hand for a provider gone from here, a snowman for one on a break: in place of a count. */
export function awayEmoji(away: Pick<ProviderAway, 'kind'>): string {
  return away.kind === 'departed' ? '👋' : '☃️';
}

/**
 * The words a greyed chip or Filters row is read by: "Bird: left this area", "Dott: no longer rents scooters here",
 * "Voi: on a seasonal break", "Ryde: no longer shown here".
 */
export function unshownLabel(shown: { notYet: boolean; away?: AwayReason }):
  'dock.departed.chip' | 'dock.departedScooters.chip' | 'dock.onBreak.chip' | 'dock.notYet.chip' | 'dock.unsupported.chip' {
  if (shown.away?.kind === 'departed') return shown.away.bikesStay ? 'dock.departedScooters.chip' : 'dock.departed.chip';
  if (shown.away) return 'dock.onBreak.chip';
  return shown.notYet ? 'dock.notYet.chip' : 'dock.unsupported.chip';
}

/** The note under a greyed provider's name in the legend and the Filters: "Left this area", "On a seasonal break". */
export function unshownNote(shown: { notYet: boolean; away?: AwayReason }):
  'filter.departed' | 'filter.departedScooters' | 'filter.onBreak' | 'filter.notYet' | 'filter.unsupported' {
  if (shown.away?.kind === 'departed') return shown.away.bikesStay ? 'filter.departedScooters' : 'filter.departed';
  if (shown.away) return 'filter.onBreak';
  return shown.notYet ? 'filter.notYet' : 'filter.unsupported';
}

/**
 * The providers of the answer that have left the view's town or are on a break there, for their greyed chips: those the
 * catalog knows, but none with scooters in the view (`present`, faded ones too), which are counted as any other.
 * Gone before on a break; each in the answer's order, which is the catalogue's. None while the map shows a place the
 * box `answered` doesn't meet: Bird's 👋 of Zürich stood in Basel, where Bird rents scooters, until Basel's answer
 * came, or for as long as there was no connection.
 */
export function providersAway({ answered, view, departed = [], onBreak = [], present }: {
  /** The box the answer was asked for. */
  answered: MapBounds;
  view: MapBounds;
  departed?: readonly DepartedProvider[];
  onBreak?: readonly ProviderBreak[];
  present: ReadonlySet<string>;
}): ProviderAway[] {
  if (!boundsIntersect(answered, view)) return [];
  const away: ProviderAway[] = [];
  const listed = new Set<string>();
  for (const entry of departed) {
    if (!PROVIDERS[entry.provider] || present.has(entry.provider) || listed.has(entry.provider)) continue;
    listed.add(entry.provider);
    away.push({ kind: 'departed', provider: entry.provider, name: PROVIDERS[entry.provider].name, city: entry.city, left: entry.left,
      ...(entry.bikesStay ? { bikesStay: true } : {}) });
  }
  for (const entry of onBreak) {
    if (!PROVIDERS[entry.provider] || present.has(entry.provider) || listed.has(entry.provider)) continue;
    listed.add(entry.provider);
    away.push({ kind: 'onBreak', provider: entry.provider, name: PROVIDERS[entry.provider].name, city: entry.city,
      ...(entry.back ? { back: entry.back } : {}), ...(entry.untilClear ? { untilClear: true } : {}) });
  }
  return away;
}

export interface DockChips {
  allCount: number;
  /** The "All" chip is selected while every provider here is switched on. */
  allSelected: boolean;
  /** In display order, after "All". */
  providers: DockChip[];
}

function catalogueIndex(provider: string): number {
  const index = (PROVIDER_KEYS as string[]).indexOf(provider);
  return index < 0 ? PROVIDER_KEYS.length : index;
}

export function dockChips({ viewportProviders, providerCounts, enabledProviders, allProvidersOn = true, down, fadedCounts = {},
  lastSeenProviders = {}, unsupportedProviders = [], notYetBrands = [], awayProviders = [] }: {
  viewportProviders: readonly string[];
  providerCounts: Readonly<Record<string, number>>;
  enabledProviders: ReadonlySet<string>;
  /** DockInput's: false holds "All" unselected whatever enabledProviders has. */
  allProvidersOn?: boolean;
  /** Providers that are not sharing data, from providerHealth(). */
  down: readonly string[];
  fadedCounts?: Readonly<Record<string, number>>;
  lastSeenProviders?: Readonly<Record<string, LastSeenStatus>>;
  /** DockInput's: providers that run here but are no longer shown, as chips of their own after the others. */
  unsupportedProviders?: readonly string[];
  /** DockInput's: brands that run here but are not shown yet, as chips of their own after those. */
  notYetBrands?: readonly NotYetBrand[];
  /** DockInput's: providers gone from here or on a break, as chips of their own after those counted. */
  awayProviders?: readonly ProviderAway[];
}): DockChips {
  const awayKeys = new Set(awayProviders.map(entry => entry.provider));
  const keys = [...new Set(viewportProviders)]
    .filter(key => PROVIDERS[key] && !awayKeys.has(key))
    .sort((a, b) => catalogueIndex(a) - catalogueIndex(b));
  const allSelected = allProvidersOn && keys.every(key => enabledProviders.has(key));
  const chips = keys.map((provider): DockChip => {
    const count = providerCounts[provider] ?? 0;
    const enabled = enabledProviders.has(provider);
    const isDown = down.includes(provider);
    const fadedCount = fadedCounts[provider] ?? 0;
    const status = lastSeenProviders[provider];
    return {
      provider,
      name: PROVIDERS[provider].name,
      count,
      enabled,
      selected: enabled && !allSelected && !isDown,
      down: isDown,
      unsupported: false,
      notYet: false,
      faded: fadedCount > 0 && status ? { count: fadedCount, ...status } : null,
    };
  });
  const away = awayProviders.map((entry): DockChip => ({ provider: entry.provider, name: entry.name, count: 0, enabled: false,
    selected: false, down: false, unsupported: false, notYet: false, away: entry, faded: null }));
  const unsupported = PROVIDER_KEYS.filter(key => unsupportedProviders.includes(key) && !keys.includes(key) && !awayKeys.has(key))
    .map((provider): DockChip => ({ provider, name: PROVIDERS[provider].name, count: 0, enabled: false, selected: false,
      down: false, unsupported: true, notYet: false, faded: null }));
  const notYet = notYetBrands.filter(brand => !keys.includes(brand.id) && !unsupportedProviders.includes(brand.id) && !awayKeys.has(brand.id))
    .map((brand): DockChip => ({ provider: brand.id, name: brand.name, count: 0, enabled: false, selected: false,
      down: false, unsupported: false, notYet: true, faded: null }));
  return {
    allCount: chips.reduce((total, chip) => total + chip.count, 0),
    allSelected,
    // The sort is stable, so equal counts stay in catalogue order.
    providers: [
      ...chips.filter(chip => chip.down),
      ...chips.filter(chip => !chip.down).sort((a, b) => b.count - a.count),
      ...away,
      ...unsupported,
      ...notYet,
    ],
  };
}

/**
 * The use counters of the greyed chips the dock shows, as "event:provider", each counted once a visit: departed_view of a
 * provider gone from here (👋), on_break_view of one on a break (☃️), not_yet_view of a brand not shown yet and
 * unsupported_view of a provider no longer shown. None over the city totals, where the dock lists those of a whole
 * country, which nobody there looked for: with those, the counters said how often the map was zoomed out.
 */
export function greyedChipViews(chips: DockChips | null, zoom: number): string[] {
  if (!chips || zoom <= CITY_OVERVIEW_MAX_ZOOM) return [];
  return chips.providers.filter(chip => chip.away || chip.notYet || chip.unsupported)
    .map(chip => `${chip.away ? (chip.away.kind === 'departed' ? 'departed_view' : 'on_break_view')
      : chip.notYet ? 'not_yet_view' : 'unsupported_view'}:${chip.provider}`);
}

export type DockStatus =
  /** Warning style; the header also carries a "Try again" pill. */
  | { kind: 'failure'; text: UiText }
  | { kind: 'overview'; text: UiText }
  | { kind: 'delayed'; text: UiText }
  /** With the green dot. */
  | { kind: 'live'; text: UiText }
  /** With a spinner: scooters stand faded where they were last seen while they are collected again. */
  | { kind: 'updating'; text: UiText }
  /** With a hollow dot: scooters stand faded where they were last seen, and nothing is on its way for them. */
  | { kind: 'lastSeen'; text: UiText }
  | { kind: 'updated'; text: UiText };

export interface DockNotice {
  /**
   * A curfew is the city's night ban on renting, shown with a moon rather than a warning; a
   * season, the part of the year the city has no scooters, with a calendar.
   */
  kind: 'curfew' | 'season' | 'providers' | 'unsupported' | 'notYet' | 'departed' | 'truncated' | 'parking';
  text: UiText;
}

export interface DockCoverageCity {
  /** The chip flies to city.center; city.distanceM is from the centre of the viewport. */
  city: NearbyCoveredCity;
}

/**
 * "ScootRadar covers 186 cities in 17 countries.", each count with the form of
 * its noun the language gives it: "21 stað í 21 landi" in Icelandic.
 */
export function coverageBody(cities: number, countries: number): UiText {
  const counted = (noun: 'cities' | 'countries', count: number): UiText => ({
    key: `coverage.${noun}.other`, numbers: { count }, one: { key: `coverage.${noun}.one`, count },
  });
  return { key: 'coverage.body', parts: { cities: counted('cities', cities), countries: counted('countries', countries) } };
}

/** "Bern · 61 km", or "Bern · 38 mi" where the region measures in miles. */
export function formatCoverageCity({ city }: DockCoverageCity, formatter: UiTextFormatter): string {
  return formatter.t('coverage.city', { city: city.city, distance: formatCityDistance(city.distanceM, formatter) });
}

/** The nearest scooter, as the first line of the dock: how far, whose, and how long on foot. */
export interface DockLead {
  provider: string;
  name: string;
  distanceM: number;
  minutes: number;
  /** The searched place the walk starts from; null when it starts from your location. */
  place: string | null;
}

export type DockModel =
  /** The scooters were removed. A card with one button, no count and no chips. */
  | { kind: 'outOfDate'; title: UiText; body: UiText[]; action: UiText; busy: boolean }
  /** No provider operates in the viewport. A card with the closest cities, no count and no chips. */
  | { kind: 'outsideCoverage'; title: UiText; body: UiText; label: UiText; cities: DockCoverageCity[] }
  /** Scooters chosen in a town of bikes alone, as Paris. A card with one button, which shows the bikes. */
  | { kind: 'bikesHere'; title: UiText; body: UiText; action: UiText }
  /** A card with "Show all" (resets the filters) and "Edit filters". */
  | {
      kind: 'filtersHideAll';
      title: UiText;
      /** For formatFilterSummary(). */
      summary: FilterSummaryPart[];
      showAll: UiText;
      edit: UiText;
      hiddenCount: number | null;
    }
  | {
      kind: 'summary';
      /**
       * 'waiting': nothing has loaded and the load failed (the banner says why).
       * 'finding': the answer for this view is on its way. 'ready': the count is real.
       */
      phase: 'waiting' | 'finding' | 'ready';
      /** value is null while there is no count to show; then the label is the whole line. */
      count: { value: number | null; label: UiText };
      /**
       * The nearest scooter, shown in place of the count while the walk starts
       * inside the viewport: a tap opens its card. The count is then on "All".
       */
      lead: DockLead | null;
      status: DockStatus | null;
      /** Show the "Try again" pill at the right of the header. */
      retry: boolean;
      /** A request is running; a retry or refresh button can show progress. */
      busy: boolean;
      notices: DockNotice[];
      chips: DockChips | null;
      /** A row under the chips. */
      hint: { kind: 'cityHint' | 'empty'; text: UiText } | null;
    };

export interface DockInput {
  /** Scooters shown in the viewport with the current filters, markers and cluster totals together. */
  count: number;
  /** Scooters drawn faded in the viewport where they were last seen, counted apart (response.lastSeen). */
  lastSeenCount?: number;
  /** Of those, per provider, before the provider filter. */
  fadedCounts?: Readonly<Record<string, number>>;
  /** Of each app among them (useScooterData): when its were seen, and whether new positions are on their way. */
  lastSeenProviders?: Readonly<Record<string, LastSeenStatus>>;
  /** The origin for walking times (your location or the chosen place) lies inside the viewport. */
  originInViewport: boolean;
  /**
   * The scooter shown nearest to that origin, while single scooters are shown;
   * null further out, where they are counted in groups, and without an origin.
   */
  nearest: { provider: string; distanceM: number; place: string | null } | null;
  loading: ScooterLoading | null;
  failure: LoadFailure | null;
  outOfDate: boolean;
  hasData: boolean;
  /**
   * The server behind the scooter data is down for maintenance (useScooterData): the notice under the search bar
   * says so, and the dock calls what it shows delayed, without a warning or a Try again.
   */
  maintenance?: MapMaintenance | null;
  meta: ScooterResponseMeta | null;
  lastUpdated: number | null;
  now: number;
  /** How far this device's clock is ahead of the server's, for the times of that answer (useScooterData); 0 or absent for none. */
  clockOffsetMs?: number;
  /** Scooters the whole response stands for (vehicles plus cluster totals), for the truncation notice. */
  representedCount: number;
  /** Providers that operate in the viewport. */
  viewportProviders: readonly string[];
  /**
   * Providers that run in the viewport but ScootRadar no longer shows there, none of viewportProviders
   * (unsupportedProviders.ts, meta.unsupported). Greyed chips after the others; alone in the view, a notice too.
   */
  unsupportedProviders?: readonly string[];
  /**
   * Brands known to run in the viewport that ScootRadar doesn't show yet, by name (notYetBrandsForViewport,
   * meta.notYet): greyed chips after those no longer shown; alone in the view, a notice too.
   */
  notYetBrands?: readonly NotYetBrand[];
  /**
   * Providers gone from the viewport's town or on a break there, without scooters in view (providersAway), none of
   * viewportProviders: greyed chips after those counted; alone in the view, a notice of those gone too.
   */
  awayProviders?: readonly ProviderAway[];
  viewportCenter: [number, number] | null;
  /** The cities with scooter data, for the closest ones where there are none, once the page has loaded them (useCities). */
  cities?: readonly CoveredCity[] | null;
  /** The cities' night bans on renting, once the page has loaded them (useRuleCatalogs); none, and no notice, until then. */
  curfews?: readonly RentalCurfew[];
  /**
   * The season of the town at the point, as activeSeasonalPause tells it, once the page has loaded the catalogs
   * (useCatalogCoverage); none, and no notice, until then.
   */
  seasonalPause?: (point: [number, number] | null, now: number, seasonOver: ReadonlySet<string>) => ActiveSeasonalPause | null;
  /** Scooters per provider in the viewport, before the provider filter. */
  providerCounts: Readonly<Record<string, number>>;
  /** How many of those are bikes, with Both chosen; 0 or absent for none. */
  bikesInView?: number;
  /**
   * Providers with a scooter in the viewport before any filter, from
   * providersInView(). Null while what is on screen cannot tell.
   */
  providersInView: ReadonlySet<string> | null;
  enabledProviders: ReadonlySet<string>;
  /**
   * With Both chosen, false while one type of a provider here is off and the other on, as PubliBike's bikes off and its
   * scooters on (Desk [552]): its chip is on, as enabledProviders holds the providers on in either type, but "All" is
   * not selected, since the map does not show every vehicle. True or absent otherwise.
   */
  allProvidersOn?: boolean;
  /** In metres, as FilterState has it; 0 or absent for none. */
  minRange?: number;
  /** From unfilteredCountInView(). */
  unfilteredCount: number | null;
  /** Scooters chosen in a town of bikes alone, as Paris (nothingToShow.ts): the card offers its bikes. */
  bikesHere?: boolean;
  /** Bikes alone chosen in a town of scooters where no app rents bikes (nothingToShow.ts): it has no bikes, not no data. */
  scootersHere?: boolean;
  /**
   * While what the closest cities are taken from is still loading, or with Scooters or Bikes alone chosen the catalogs:
   * the map is not yet said to have no data here, with cities elsewhere, over a town of bikes alone or one of scooters
   * alone.
   */
  catalogsComing?: boolean;
  /** False with Parking spots turned off in the filters: the bays are not shown, nor any notice of them. */
  parking?: boolean;
  /**
   * What the map shows (bikes in beta), whose words the dock speaks: "12 bikes on this map", "No vehicles here";
   * scooters when absent. It filters nothing itself: an empty view of bikes is empty, not hidden by a filter.
   */
  vehicles?: VehicleMode;
}

type StatusInput = Pick<DockInput, 'failure' | 'maintenance' | 'meta' | 'lastUpdated' | 'now' | 'clockOffsetMs' | 'lastSeenCount' |
  'fadedCounts' | 'lastSeenProviders' | 'enabledProviders'>;

/** The apps whose scooters are drawn faded on the map now, in catalogue order. */
function fadedShown(input: Partial<StatusInput>): { provider: string; status: LastSeenStatus }[] {
  if ((input.lastSeenCount ?? 0) === 0) return [];
  return Object.entries(input.lastSeenProviders ?? {})
    .filter(([provider]) => (input.fadedCounts?.[provider] ?? 0) > 0 && (input.enabledProviders?.has(provider) ?? true))
    .sort(([a], [b]) => catalogueIndex(a) - catalogueIndex(b))
    .map(([provider, status]) => ({ provider, status }));
}

/** Scooters stand faded where they were last seen while the server collects them again. */
const filling = (input: StatusInput) => !input.failure && fadedShown(input).some(({ status }) => status.updating);

/**
 * "Ryde updating · faded ones seen at 02:46", or of apps not updating, "Ryde: faded ones last seen at
 * 02:46": the oldest time of those named, with the day of the week when it is not today.
 */
function lastSeenText(apps: readonly { provider: string; status: LastSeenStatus }[], updating: boolean, now: number): UiText {
  const time = Math.min(...apps.map(({ status }) => status.seenAt));
  const names = apps.map(({ provider }) => PROVIDERS[provider]?.name ?? provider);
  const base = updating ? 'dock.lastSeen' : 'dock.lastSeen.idle';
  const weekday = new Date(time).toDateString() !== new Date(now).toDateString();
  const when = { time, ...(weekday ? { weekday } : {}) };
  if (names.length === 1) return { key: base, values: { name: names[0] }, ...when };
  if (names.length === 2) return { key: `${base}.two`, values: { first: names[0], second: names[1] }, ...when };
  return { key: `${base}.many`, ...when };
}

/**
 * The apps late in an answer of scooters, of those switched on: each the server is collecting again
 * or could not renew, whose oldest positions shown are DELAYED_MIN_AGE_MS old or more, oldest first,
 * each on this device's clock, as the answer's own time is.
 * Null when the answer does not name them (city totals, an answer kept from before, a server before
 * staleProviders): its data is then delayed or not as a whole.
 */
function delayedApps(input: StatusInput): { provider: string; at: number }[] | null {
  const named = input.meta?.staleProviders;
  if (!input.meta?.stale || !named) return null;
  return Object.entries(named)
    .filter(([provider]) => input.enabledProviders?.has(provider) ?? true)
    .map(([provider, at]) => ({ provider, at: Math.min(deviceTime(at, input.clockOffsetMs ?? 0), input.now) }))
    .filter(({ at }) => Number.isFinite(at) && input.now - at >= DELAYED_MIN_AGE_MS)
    .sort((a, b) => a.at - b.at || catalogueIndex(a.provider) - catalogueIndex(b.provider));
}

function dockStatus(input: StatusInput): { status: DockStatus | null; retry: boolean } {
  const { failure, meta, lastUpdated, now } = input;
  if (lastUpdated === null) return { status: null, retry: false };
  // The scooters shown are kept from before the server went down, whatever their age: the map asks again by itself.
  if (input.maintenance) return { status: { kind: 'delayed', text: { key: 'dock.delayed', time: lastUpdated } }, retry: false };
  if (failure) {
    return {
      status: { kind: 'failure', text: { key: failure === 'offline' ? 'dock.offline' : 'dock.refreshFailed', time: lastUpdated } },
      retry: true,
    };
  }
  // Rather than delayed: the faded scooters are the old positions, and the others are coming in.
  const faded = fadedShown(input);
  const updating = faded.filter(({ status }) => status.updating);
  if (updating.length > 0) return { status: { kind: 'updating', text: lastSeenText(updating, true, now) }, retry: false };
  const age = Math.max(0, now - lastUpdated);
  // Delayed data says so at every zoom, city totals included, once it is late:
  // before that its age or its time says enough. One app late is named.
  const late = delayedApps(input);
  if (late?.length === 1) {
    const [{ provider, at }] = late;
    return { status: { kind: 'delayed', text: { key: 'dock.delayed.one',
      values: { name: PROVIDERS[provider]?.name ?? provider }, time: at } }, retry: false };
  }
  if (late ? late.length > 1 : meta?.stale && age >= DELAYED_MIN_AGE_MS) {
    return { status: { kind: 'delayed', text: { key: 'dock.delayed', time: late?.[0].at ?? lastUpdated } }, retry: false };
  }
  if (meta?.overview) return { status: { kind: 'overview', text: { key: 'dock.cityTotals' } }, retry: false };
  // Faded scooters nothing is collecting stand as they were last seen, perhaps days ago, as Lime's
  // groups a wide view leaves idle: the line says so rather than "Live" over them.
  if (faded.length > 0) return { status: { kind: 'lastSeen', text: lastSeenText(faded, false, now) }, retry: false };
  if (age < LIVE_MAX_AGE_MS) return { status: { kind: 'live', text: { key: 'dock.live' } }, retry: false };
  return {
    status: {
      kind: 'updated',
      text: age < HOUR_MS
        ? { key: 'dock.updatedMinutes', numbers: { count: Math.floor(age / MINUTE_MS) } }
        : { key: 'dock.updatedAt', time: lastUpdated },
    },
    retry: false,
  };
}

export interface DockIssue {
  /** The failure or delayed status, with the same text as the dock's status line. */
  status: DockStatus;
  /** Show "Try again" beside it. */
  retry: boolean;
  busy: boolean;
}

/**
 * The card of a selected scooter or parking bay hides the count and the status
 * line. Trouble with the data then moves to one line above the card; healthy
 * data shows nothing there.
 */
export function dockIssue(input: StatusInput & Pick<DockInput, 'loading' | 'outOfDate'>): DockIssue | null {
  if (input.outOfDate) return null;
  const { status, retry } = dockStatus(input);
  if (status?.kind !== 'failure' && status?.kind !== 'delayed') return null;
  return { status, retry, busy: input.loading !== null };
}

/** DockInput's unsupportedProviders, known providers only, in catalogue order, without those that run here after all. */
function unsupportedHere(input: Pick<DockInput, 'unsupportedProviders' | 'viewportProviders'>): string[] {
  return PROVIDER_KEYS.filter(key => input.unsupportedProviders?.includes(key) && !input.viewportProviders.includes(key));
}

/** DockInput's notYetBrands, without those that run here after all or are no longer shown here, which says more. */
function notYetHere(input: Pick<DockInput, 'notYetBrands' | 'unsupportedProviders' | 'viewportProviders'>): NotYetBrand[] {
  const unsupported = unsupportedHere(input);
  return (input.notYetBrands ?? []).filter(brand => !input.viewportProviders.includes(brand.id) && !unsupported.includes(brand.id));
}

/** "ScootRadar doesn't show Trott' here yet.", of one or two named, of more not; null of none. */
export function notYetNotice(brands: readonly NotYetBrand[]): UiText | null {
  if (brands.length === 1) return { key: 'dock.notYet.one', values: { name: brands[0].name } };
  if (brands.length === 2) return { key: 'dock.notYet.two', values: { first: brands[0].name, second: brands[1].name } };
  return brands.length > 2 ? { key: 'dock.notYet.some' } : null;
}

/**
 * "Bird has left Zürich.", of one; of two named, "… have left this area."; of more not; null of none. Where one of them
 * still rents bikes, as Dott in Bruxelles, "… no longer rents scooters in Bruxelles.", which is true of them all.
 */
export function departedNotice(away: readonly ProviderAway[]): UiText | null {
  const departed = away.filter(entry => entry.kind === 'departed');
  const gone = departed.some(entry => entry.bikesStay) ? 'dock.departedScooters' : 'dock.departed';
  if (departed.length === 1) return { key: `${gone}.one`, values: { name: departed[0].name, city: departed[0].city } };
  if (departed.length === 2) return { key: `${gone}.two`, values: { first: departed[0].name, second: departed[1].name } };
  return departed.length > 2 ? { key: `${gone}.some` } : null;
}

/** "ScootRadar no longer shows Ryde here.", of one or two named, of more not; null of none. */
export function unsupportedNotice(providers: readonly string[]): UiText | null {
  const names = providers.map(key => PROVIDERS[key]?.name ?? key);
  if (names.length === 1) return { key: 'dock.unsupported.one', values: { name: names[0] } };
  if (names.length === 2) return { key: 'dock.unsupported.two', values: { first: names[0], second: names[1] } };
  return names.length > 2 ? { key: 'dock.unsupported.some' } : null;
}

/** How many vehicles are in view whatever the filters hide, or as far as the server's range minimum lets the map know. */
const knownInView = (input: Pick<DockInput, 'unfilteredCount' | 'providerCounts'>): number =>
  input.unfilteredCount ?? Object.values(input.providerCounts).reduce((total, count) => total + count, 0);

/** Those of them that are scooters: bikes in view, with Both, say nothing of the scooters. */
const scootersKnownInView = (input: Pick<DockInput, 'unfilteredCount' | 'providerCounts' | 'bikesInView'>): number =>
  Math.max(0, knownInView(input) - (input.bikesInView ?? 0));

/**
 * The season the dock tells, of the town in the middle of the view; null where it tells none. A pause until the streets
 * are clear, or until spring, has no end to wait for: it gives way once scooters are in view. So does a town whose
 * operators have closed its season, as they say when it opens again, and one beside a town that has scooters, whose
 * they may be. Bikes in view, with Both, say nothing of the scooters. The season of a town's bikes gives way to any bike.
 * Not while a provider ScootRadar no longer shows, or doesn't show yet, runs in the view: it may run through the
 * season (Ryde in Jyväskylä).
 */
function seasonHere(input: DockInput): ActiveSeasonalPause | null {
  if (unsupportedHere(input).length > 0 || notYetHere(input).length > 0) return null;
  const season = input.seasonalPause?.(input.viewportCenter, input.now, new Set(input.meta?.seasonOver)) ?? null;
  if (season?.bikes) return knownInView(input) > 0 ? null : season;
  if (!season || ('month' in season && !season.besideOpen)) return season;
  return scootersKnownInView(input) > 0 ? null : season;
}

function dockNotices(input: DockInput, health: ProviderHealth): DockNotice[] {
  const { meta } = input;
  const notices: DockNotice[] = [];
  // Its operators may list nothing or stop answering: they are not named as down (scooterSnapshots.ts).
  const season = seasonHere(input);
  // Some operators keep listing their scooters through the ban, so it comes first. Not said where the season says the
  // scooters are away and none is in view: "no scooter rentals until 05:00" would promise them for the morning, as in
  // Trondheim each Friday and Saturday night of the winter.
  const curfew = season && scootersKnownInView(input) === 0 ? null : activeCurfew(input.viewportCenter, input.now, input.curfews ?? []);
  if (curfew) {
    notices.push({ kind: 'curfew', text: { key: 'dock.curfew', values: { city: curfew.city }, time: curfew.until, timeZone: curfew.timeZone } });
  }
  if (season) {
    const text: UiText = 'month' in season
      ? { key: 'dock.season', values: { city: season.city }, month: season.month }
      : 'from' in season
        ? { key: 'dock.seasonUntilClear', values: { city: season.city }, date: season.from }
        : { key: 'spring' in season ? 'dock.seasonUntilSpring' : 'dock.seasonOver', values: { city: season.city } };
    notices.push({ kind: 'season', text: season.bikes ? vehicleText(text, 'bike') : text });
  }
  const providers = providersDownNotice(health);
  if (providers) notices.push({ kind: 'providers', text: providers });
  // Only they run here: the notice says why the map is empty. Beside others, their chips say it.
  const unsupported = input.viewportProviders.length === 0 ? unsupportedNotice(unsupportedHere(input)) : null;
  if (unsupported) notices.push({ kind: 'unsupported', text: unsupported });
  const notYet = input.viewportProviders.length === 0 ? notYetNotice(notYetHere(input)) : null;
  if (notYet) notices.push({ kind: 'notYet', text: notYet });
  // Only providers gone from here ran here: the notice says why the map is empty (on a break, the season's says it).
  const departed = input.viewportProviders.length === 0 ? departedNotice(input.awayProviders ?? []) : null;
  if (departed) notices.push({ kind: 'departed', text: departed });
  if (meta?.truncated) {
    notices.push({
      kind: 'truncated',
      text: { key: 'dock.truncated', numbers: { shown: input.representedCount, total: meta.totalVehicles } },
    });
  }
  if (input.parking === false) {
    // No bays on the map, so nothing to say of them.
  } else if (meta?.parkingStatus === 'failed' || meta?.parkingStatus === 'partial') {
    notices.push({ kind: 'parking', text: { key: 'dock.parkingUnavailable' } });
  } else if (meta?.parkingStatus === 'stale') {
    notices.push({ kind: 'parking', text: { key: 'dock.parkingStale' } });
  }
  return notices;
}

/**
 * Everything the dock shows while no scooter or parking bay is selected. The
 * caller renders it as it is; the texts go through formatUiText().
 */
export function dockModel(input: DockInput): DockModel {
  return inVehicleWords(scooterDockModel(input), input.vehicles ?? 'scooter');
}

/** The dock's sentences in the words of what the map shows (vehicleWords.ts); those without others stay as they are. */
function inVehicleWords(model: DockModel, mode: VehicleMode): DockModel {
  if (mode === 'scooter') return model;
  const word = (text: UiText) => vehicleText(text, mode);
  switch (model.kind) {
    case 'outOfDate':
      return { ...model, title: word(model.title), body: model.body.map(word), action: word(model.action) };
    case 'outsideCoverage':
      return { ...model, title: word(model.title), body: word(model.body), label: word(model.label) };
    case 'bikesHere':
      return model;
    case 'filtersHideAll':
      return { ...model, title: word(model.title), showAll: word(model.showAll), edit: word(model.edit) };
    case 'summary':
      return {
        ...model,
        count: { ...model.count, label: word(model.count.label) },
        status: model.status && { ...model.status, text: word(model.status.text) },
        notices: model.notices.map(notice => ({ ...notice, text: word(notice.text) })),
        hint: model.hint && { ...model.hint, text: word(model.hint.text) },
      };
  }
}

function scooterDockModel(input: DockInput): DockModel {
  const busy = input.loading !== null;

  // Gone out of date while the server is down: no warning card, the notice under the search bar says it all.
  if (input.outOfDate && !input.maintenance) {
    return {
      kind: 'outOfDate',
      title: { key: 'fail.outOfDate.title' },
      body: [
        ...(input.lastUpdated === null ? [] : [{ key: 'fail.outOfDate.body', time: input.lastUpdated } satisfies UiText]),
        { key: failureReasonKey(input.failure ?? 'failed') },
      ],
      action: { key: 'fail.refresh' },
      busy,
    };
  }

  // No count yet: one line, without a status or a hint, and without notices unless it lasts.
  const pending = (phase: 'waiting' | 'finding', chips: DockChips | null, notices: DockNotice[] = []): Extract<DockModel, { kind: 'summary' }> => ({
    kind: 'summary',
    phase,
    count: { value: null, label: { key: phase === 'waiting' ? 'dock.waiting' : 'dock.finding' } },
    lead: null,
    status: null,
    retry: false,
    busy,
    notices,
    chips,
    hint: null,
  });
  if (!input.hasData) return pending(input.failure ? 'waiting' : 'finding', null);

  // With a range minimum the server leaves the scooters under it out, and the map can't tell whether there are any: in a
  // town whose scooters are away for the season, the season is why it is empty, not the filter.
  const nothing = nothingToShow({ ...input, offSeason: input.unfilteredCount === null && knownInView(input) === 0 && seasonHere(input) !== null });
  if (nothing?.kind === 'outsideCoverage') {
    if (input.catalogsComing) return pending('finding', null);
    return {
      kind: 'outsideCoverage',
      title: { key: 'coverage.title' },
      body: coverageBody(COVERED_CITY_TOTAL, COVERED_COUNTRY_TOTAL),
      label: { key: 'coverage.closest' },
      cities: nothing.cities.map(city => ({ city })),
    };
  }
  if (nothing?.kind === 'bikesHere') {
    return { kind: 'bikesHere', title: { key: 'bikesHere.title' }, body: { key: 'bikesHere.body' }, action: { key: 'bikesHere.action' } };
  }
  if (nothing?.kind === 'filtersHideAll') {
    const { hiddenCount } = nothing;
    return {
      kind: 'filtersHideAll',
      title: hiddenCount === null
        ? { key: 'hidden.title.unknown' }
        : hiddenCount === 1
          ? { key: 'hidden.title.one' }
          : { key: 'hidden.title.other', numbers: { count: hiddenCount } },
      summary: nothing.summary,
      showAll: hiddenCount === null
        ? { key: 'hidden.showAll' }
        : { key: 'hidden.showAll.count', numbers: { count: hiddenCount } },
      edit: { key: 'hidden.edit' },
      hiddenCount,
    };
  }

  const health = providerHealth({
    meta: input.meta,
    viewportProviders: input.viewportProviders,
    inView: input.providersInView,
  });
  const providerChips = dockChips({ ...input, down: health.down, unsupportedProviders: unsupportedHere(input),
    notYetBrands: notYetHere(input) });
  // "All" on its own filters nothing, so there are chips only where providers operate.
  const chips = providerChips.providers.length > 0 ? providerChips : null;
  // A failure already explains an empty view, so it never reads "Finding scooters…".
  if (input.loading === 'load' && input.count === 0 && !input.failure) return pending('finding', chips);
  // None counted yet, only faded ones: the server's sweep is finding them, which may take a minute or two.
  // The line under says whose and since when.
  if (filling(input) && input.count === 0) {
    return { ...pending('finding', chips, dockNotices(input, health)), status: dockStatus(input).status };
  }

  const scope = input.originInViewport ? 'nearby' : 'onMap';
  // Every provider here is down: the notice explains the empty map, which is then
  // neither live, of no scooters at all, nor empty for the want of any.
  const allDown = health.down.length > 0 && input.viewportProviders.every(provider => health.down.some(key => key === provider));
  // Only providers ScootRadar no longer shows, or doesn't show yet, run here: their notice explains the empty map.
  const onlyUnsupported = nothing?.kind === 'unsupported';
  const { status, retry } = dockStatus(input);
  return {
    kind: 'summary',
    phase: 'ready',
    count: {
      value: input.count,
      // Which counts take the singular depends on the language: French says "0 trottinette".
      label: { key: `dock.${scope}.other`, one: { key: `dock.${scope}.one`, count: input.count } },
    },
    lead: input.originInViewport && input.nearest && input.count > 0
      ? {
          provider: input.nearest.provider,
          name: PROVIDERS[input.nearest.provider]?.name ?? input.nearest.provider,
          distanceM: input.nearest.distanceM,
          minutes: walkingMinutes(input.nearest.distanceM),
          place: input.nearest.place,
        }
      : null,
    status: (allDown || onlyUnsupported) && (status?.kind === 'live' || status?.kind === 'updated') ? null : status,
    retry,
    busy,
    notices: dockNotices(input, health),
    chips,
    hint: nothing?.kind === 'empty' && !allDown
      ? { kind: 'empty', text: { key: 'dock.empty' } }
      : input.meta?.overview && input.count > 0
        ? { kind: 'cityHint', text: { key: 'dock.cityHint' } }
        : null,
  };
}
