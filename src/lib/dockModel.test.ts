import { describe, expect, it } from 'vitest';
import { COVERED_CITIES, COVERED_CITY_TOTAL, COVERED_COUNTRY_TOTAL } from '@/lib/coveredCities';
import { RENTAL_CURFEWS } from '@/lib/rentalCurfewCatalog';
import {
  coverageBody,
  dockChips,
  dockIssue,
  dockModel,
  formatCoverageCity,
  greyedChipViews,
  originInViewport,
  providersAway,
  unshownLabel,
  unshownNote,
  type DockInput,
  type DockModel,
} from '@/lib/dockModel';
import { SUPPORTED_LOCALES, translate, type AppLocale, type TranslationKey } from '@/lib/i18n';
import type { ScooterResponseMeta } from '@/lib/types';
import { formatUiText, type UiTextFormatter } from '@/lib/uiText';
import '@/test/languages';

const NOW = Date.parse('2026-10-03T12:03:00.000Z');
const ALL = ['bolt', 'bird', 'dott', 'hopp', 'lime', 'voi', 'pony', 'publibike'];
const ZURICH = ['bolt', 'bird', 'dott', 'hopp', 'lime', 'voi', 'publibike'];
const LUNGERN: [number, number] = [46.7741, 8.1558];

function meta(overrides: Partial<ScooterResponseMeta> = {}): ScooterResponseMeta {
  return {
    generatedAt: new Date(NOW - 30_000).toISOString(),
    partial: false,
    stale: false,
    failedSources: [],
    sources: {},
    truncated: false,
    totalVehicles: 22,
    mode: 'vehicles',
    zoom: 16,
    ...overrides,
  };
}

function input(overrides: Partial<DockInput> = {}): DockInput {
  return {
    count: 22,
    originInViewport: false,
    nearest: null,
    loading: null,
    failure: null,
    outOfDate: false,
    hasData: true,
    meta: meta(),
    lastUpdated: NOW - 30_000,
    now: NOW,
    representedCount: 22,
    viewportProviders: ZURICH,
    viewportCenter: [47.3769, 8.5417],
    cities: COVERED_CITIES,
    providerCounts: { lime: 7, voi: 9, bolt: 2, dott: 4 },
    providersInView: new Set(['lime', 'voi', 'bolt', 'dott']),
    enabledProviders: new Set(ALL),
    unfilteredCount: 22,
    ...overrides,
  };
}

function summary(overrides: Partial<DockInput> = {}): Extract<DockModel, { kind: 'summary' }> {
  const model = dockModel(input(overrides));
  if (model.kind !== 'summary') throw new Error(`Expected the summary, got ${model.kind}`);
  return model;
}

describe('originInViewport', () => {
  const viewport = { south: 47.36, west: 8.52, north: 47.39, east: 8.57 };

  it('is true only for an origin inside the viewport', () => {
    expect(originInViewport([47.377, 8.542], viewport)).toBe(true);
    expect(originInViewport([47.5, 8.542], viewport)).toBe(false);
    expect(originInViewport(null, viewport)).toBe(false);
    expect(originInViewport([47.377, 8.542], null)).toBe(false);
  });
});

describe('dock lead', () => {
  const nearest = { provider: 'voi', distanceM: 126, place: null };

  it('leads with the nearest scooter while the walk starts on screen', () => {
    expect(summary({ originInViewport: true, nearest }).lead)
      .toEqual({ provider: 'voi', name: 'Voi', distanceM: 126, minutes: 2, place: null });
  });

  it('says which place the walk starts from', () => {
    expect(summary({ originInViewport: true, nearest: { ...nearest, place: 'Zürich HB' } }).lead?.place).toBe('Zürich HB');
  });

  it('keeps the count in front when the walk starts off screen, or nowhere', () => {
    expect(summary({ nearest }).lead).toBeNull();
    expect(summary({ originInViewport: true }).lead).toBeNull();
  });

  it('has no nearest scooter when the filters leave none', () => {
    expect(summary({ originInViewport: true, nearest, count: 0, providerCounts: {} }).lead).toBeNull();
  });

  it('still counts for a screen reader behind the nearest scooter', () => {
    expect(summary({ originInViewport: true, nearest }).count.value).toBe(22);
  });
});

describe('dock count', () => {
  it('says "nearby" while the origin is in the viewport and "on this map" otherwise', () => {
    expect(summary({ originInViewport: true }).count)
      .toEqual({ value: 22, label: { key: 'dock.nearby.other', one: { key: 'dock.nearby.one', count: 22 } } });
    expect(summary().count).toEqual({ value: 22, label: { key: 'dock.onMap.other', one: { key: 'dock.onMap.one', count: 22 } } });
  });

  it('has singular forms', () => {
    // The model offers both forms with the count; the language decides which count takes the singular.
    const english: UiTextFormatter = { locale: 'en', t: key => key, formatNumber: String };
    const nearby = summary({ count: 1, originInViewport: true }).count;
    expect(nearby).toEqual({ value: 1, label: { key: 'dock.nearby.other', one: { key: 'dock.nearby.one', count: 1 } } });
    expect(formatUiText(nearby.label, english)).toBe('dock.nearby.one');
    expect(formatUiText(summary({ count: 1 }).count.label, english)).toBe('dock.onMap.one');
    expect(formatUiText(summary({ count: 2 }).count.label, english)).toBe('dock.onMap.other');
  });

  it('reads "Finding scooters…" on the first load, with nothing else', () => {
    const model = summary({ hasData: false, meta: null, lastUpdated: null, loading: 'load', count: 0, providerCounts: {} });
    expect(model).toEqual({
      kind: 'summary',
      phase: 'finding',
      count: { value: null, label: { key: 'dock.finding' } },
      lead: null,
      status: null,
      retry: false,
      busy: true,
      notices: [],
      chips: null,
      hint: null,
    });
  });

  it('reads "Waiting for scooter data" without count or chips when the first load failed', () => {
    const failed = { hasData: false, meta: null, lastUpdated: null, count: 0, providerCounts: {}, failure: 'offline' } as const;
    expect(summary(failed)).toMatchObject({
      phase: 'waiting',
      count: { value: null, label: { key: 'dock.waiting' } },
      status: null,
      retry: false,
      busy: false,
      notices: [],
      chips: null,
      hint: null,
    });
    // The same while a retry runs: the banner, not the dock, explains.
    expect(summary({ ...failed, loading: 'load' })).toMatchObject({ phase: 'waiting', busy: true });
  });

  it('reads "Finding scooters…" for a new view that shows nothing yet, and keeps the chips in place', () => {
    const model = summary({ loading: 'load', count: 0, providerCounts: {} });
    expect(model).toMatchObject({ phase: 'finding', count: { value: null, label: { key: 'dock.finding' } }, status: null, notices: [], hint: null });
    expect(model.chips?.providers).toHaveLength(ZURICH.length);
  });

  it('keeps the count of what is still in view while a new view loads', () => {
    expect(summary({ loading: 'load', count: 5 })).toMatchObject({ phase: 'ready', count: { value: 5 }, busy: true });
  });

  it('does not change during a refresh', () => {
    const { busy: idle, ...before } = summary();
    const { busy, ...during } = summary({ loading: 'refresh' });
    expect(during).toEqual(before);
    expect([idle, busy]).toEqual([false, true]);
  });
});

describe('dock status', () => {
  it('is live for data younger than ninety seconds', () => {
    expect(summary().status).toEqual({ kind: 'live', text: { key: 'dock.live' } });
    expect(summary({ lastUpdated: NOW - 89_999 }).status?.kind).toBe('live');
    // A clock that runs behind the server does not produce a negative age.
    expect(summary({ lastUpdated: NOW + 5_000 }).status?.kind).toBe('live');
  });

  it('counts whole minutes from ninety seconds to an hour', () => {
    expect(summary({ lastUpdated: NOW - 90_000 }).status)
      .toEqual({ kind: 'updated', text: { key: 'dock.updatedMinutes', numbers: { count: 1 } } });
    expect(summary({ lastUpdated: NOW - 4 * 60_000 - 59_000 }).status)
      .toEqual({ kind: 'updated', text: { key: 'dock.updatedMinutes', numbers: { count: 4 } } });
    expect(summary({ lastUpdated: NOW - 3_599_999 }).status)
      .toEqual({ kind: 'updated', text: { key: 'dock.updatedMinutes', numbers: { count: 59 } } });
  });

  it('shows the clock time from an hour', () => {
    expect(summary({ lastUpdated: NOW - 3_600_000 }).status)
      .toEqual({ kind: 'updated', text: { key: 'dock.updatedAt', time: NOW - 3_600_000 } });
  });

  it('says the data is delayed when the server serves old feeds from five minutes', () => {
    const stale = meta({ stale: true });
    expect(summary({ meta: stale, lastUpdated: NOW - 5 * 60_000 }).status)
      .toEqual({ kind: 'delayed', text: { key: 'dock.delayed', time: NOW - 5 * 60_000 } });
    // Younger, it reads like any other data: its age says enough.
    expect(summary({ meta: stale }).status).toEqual({ kind: 'live', text: { key: 'dock.live' } });
    expect(summary({ meta: stale, lastUpdated: NOW - 5 * 60_000 + 1 }).status)
      .toEqual({ kind: 'updated', text: { key: 'dock.updatedMinutes', numbers: { count: 4 } } });
    const overview = meta({ overview: true, mode: 'clusters', zoom: 8, stale: true });
    expect(summary({ meta: overview, lastUpdated: NOW - 60_000 }).status)
      .toEqual({ kind: 'overview', text: { key: 'dock.cityTotals' } });
  });

  it('names the one app delayed, from its own time, when the server says which are', () => {
    const at = (ms: number) => new Date(NOW - ms).toISOString();
    const late = (staleProviders: Record<string, string>) => meta({ stale: true, staleProviders });
    // Lime's positions 12 minutes old; Voi's, collected again, a minute old.
    expect(summary({ meta: late({ lime: at(12 * 60_000), voi: at(60_000) }), lastUpdated: NOW - 12 * 60_000 }).status)
      .toEqual({ kind: 'delayed', text: { key: 'dock.delayed.one', values: { name: 'Lime' }, time: NOW - 12 * 60_000 } });
    // Two late: the data is, from the older's time.
    expect(summary({ meta: late({ lime: at(12 * 60_000), voi: at(7 * 60_000) }), lastUpdated: NOW - 12 * 60_000 }).status)
      .toEqual({ kind: 'delayed', text: { key: 'dock.delayed', time: NOW - 12 * 60_000 } });
    // Only the app switched off is late: nothing shown is delayed, and the answer's age says enough.
    expect(summary({ meta: late({ lime: at(12 * 60_000) }), lastUpdated: NOW - 12 * 60_000,
      enabledProviders: new Set(ALL.filter(provider => provider !== 'lime')) }).status)
      .toEqual({ kind: 'updated', text: { key: 'dock.updatedMinutes', numbers: { count: 12 } } });
    // Stale for an app with nothing shown yet, and another's positions old but renewed on time: no app is late.
    expect(summary({ meta: late({}), lastUpdated: NOW - 12 * 60_000 }).status?.kind).toBe('updated');
  });

  it('reads the app delayed on this device\'s clock, as the answer\'s own time', () => {
    const minutes = (count: number) => count * 60_000;
    // Lime's positions are 1 minute old on the server's clock, the device's 6 minutes fast: 1 minute old here too.
    const fast = minutes(6);
    const recent = meta({ stale: true, staleProviders: { lime: new Date(NOW - fast - minutes(1)).toISOString() } });
    expect(summary({ meta: recent, lastUpdated: NOW - minutes(1), clockOffsetMs: fast }).status?.kind).toBe('live');
    // Lime's 8 minutes old on the server's clock, the device's 6 minutes slow: delayed, at the device's time.
    const slow = -minutes(6);
    const old = meta({ stale: true, staleProviders: { lime: new Date(NOW - slow - minutes(8)).toISOString() } });
    expect(summary({ meta: old, lastUpdated: NOW - minutes(8), clockOffsetMs: slow }).status)
      .toEqual({ kind: 'delayed', text: { key: 'dock.delayed.one', values: { name: 'Lime' }, time: NOW - minutes(8) } });
  });

  it('says whose faded ones are being updated while they stand where they were last seen', () => {
    const seenAt = NOW - 40 * 60_000;
    const filling = { meta: meta({ stale: true, refreshing: true, lastSeenAt: new Date(seenAt).toISOString() }), lastSeenCount: 12,
      fadedCounts: { ryde: 12 }, lastSeenProviders: { ryde: { seenAt, updating: true } }, enabledProviders: new Set([...ALL, 'ryde', 'lime', 'bolt']) };
    expect(summary({ ...filling, count: 3 })).toMatchObject({
      phase: 'ready', count: { value: 3 }, status: { kind: 'updating', text: { key: 'dock.lastSeen', values: { name: 'Ryde' }, time: seenAt } },
    });
    // None counted yet: still finding them, the faded ones and the chips on screen, the notices kept, and the line saying whose.
    const curfew = summary({ ...filling, count: 0, providerCounts: {}, viewportCenter: [59.91, 10.75], curfews: RENTAL_CURFEWS, now: Date.parse('2026-10-03T23:30:00.000Z') });
    expect(curfew).toMatchObject({ phase: 'finding', count: { value: null, label: { key: 'dock.finding' } }, hint: null,
      status: { kind: 'updating' } });
    expect(curfew.notices.map(notice => notice.kind)).toContain('curfew');
    // Two apps are named, more are not; the time is the oldest of those named.
    const two = { ryde: { seenAt, updating: true }, lime: { seenAt: seenAt - 60_000, updating: true } };
    expect(summary({ ...filling, count: 3, fadedCounts: { ryde: 2, lime: 10 }, lastSeenProviders: two }).status?.text)
      .toEqual({ key: 'dock.lastSeen.two', values: { first: 'Lime', second: 'Ryde' }, time: seenAt - 60_000 });
    const three = { ...two, bolt: { seenAt, updating: true } };
    expect(summary({ ...filling, count: 3, fadedCounts: { ryde: 2, lime: 10, bolt: 1 }, lastSeenProviders: three }).status?.text)
      .toEqual({ key: 'dock.lastSeen.many', time: seenAt - 60_000 });
    // Delayed once the server stops collecting them, or with nothing faded in view, when the data is late.
    const late = NOW - 5 * 60_000;
    expect(summary({ ...filling, meta: meta({ stale: true }), lastSeenProviders: { ryde: { seenAt, updating: false } }, lastUpdated: late })
      .status?.kind).toBe('delayed');
    expect(summary({ ...filling, lastSeenCount: 0, lastUpdated: late }).status?.kind).toBe('delayed');
    // Seen on another day, as a Lime group swept days ago: with the day of the week.
    const daysAgo = NOW - 50 * 3_600_000;
    expect(summary({ ...filling, count: 3, lastSeenProviders: { ryde: { seenAt: daysAgo, updating: true } } }).status)
      .toEqual({ kind: 'updating', text: { key: 'dock.lastSeen', values: { name: 'Ryde' }, time: daysAgo, weekday: true } });
  });

  it('says whose faded ones nothing is collecting stand as last seen, rather than "Live" over them', () => {
    const seenAt = NOW - 3 * 3_600_000;
    const idle = { lastSeenCount: 40, fadedCounts: { lime: 40 }, lastSeenProviders: { lime: { seenAt, updating: false } } };
    expect(summary(idle).status).toEqual({ kind: 'lastSeen', text: { key: 'dock.lastSeen.idle', values: { name: 'Lime' }, time: seenAt } });
    // Not those of an app switched off, which are not drawn.
    expect(summary({ ...idle, lastSeenCount: 0, enabledProviders: new Set(['voi']) }).status?.kind).toBe('live');
    // With none counted and only faded ones: no "No scooters here", and no card of filters hiding them all.
    const alone = summary({ ...idle, count: 0, providerCounts: {}, unfilteredCount: 0 });
    expect(alone).toMatchObject({ phase: 'ready', count: { value: 0 }, hint: null, status: { kind: 'lastSeen' } });
    const filtered = dockModel(input({ ...idle, count: 0, enabledProviders: new Set(['lime']), unfilteredCount: 44 }));
    expect(filtered).toMatchObject({ kind: 'summary', status: { kind: 'lastSeen' } });
    // A failure says first that the map could not refresh.
    expect(summary({ ...idle, failure: 'timeout' }).status?.kind).toBe('failure');
  });

  it('gives each provider its faded ones, and whether they are being updated', () => {
    const seenAt = NOW - 60_000;
    const { providers } = dockChips({ viewportProviders: ['ryde', 'voi'], providerCounts: { voi: 3 }, enabledProviders: new Set(['ryde', 'voi']),
      down: [], fadedCounts: { ryde: 44 }, lastSeenProviders: { ryde: { seenAt, updating: true } } });
    expect(providers.map(chip => [chip.provider, chip.count, chip.faded])).toEqual([
      ['voi', 3, null],
      ['ryde', 0, { count: 44, seenAt, updating: true }],
    ]);
  });

  it('describes the city overview without an age', () => {
    const overview = meta({ overview: true, mode: 'clusters', zoom: 8 });
    expect(summary({ meta: overview, lastUpdated: NOW - 50 * 60_000 }).status)
      .toEqual({ kind: 'overview', text: { key: 'dock.cityTotals' } });
  });

  it('says that city totals are delayed, as at every other zoom', () => {
    const overview = meta({ overview: true, mode: 'clusters', zoom: 8, stale: true });
    expect(summary({ meta: overview, lastUpdated: NOW - 4 * 3_600_000 }).status)
      .toEqual({ kind: 'delayed', text: { key: 'dock.delayed', time: NOW - 4 * 3_600_000 } });
  });

  it('puts a failed refresh first, with the time of the data and a retry', () => {
    const failed = summary({ failure: 'timeout', meta: meta({ overview: true, stale: true }) });
    expect(failed.status).toEqual({ kind: 'failure', text: { key: 'dock.refreshFailed', time: NOW - 30_000 } });
    expect(failed.retry).toBe(true);
    for (const failure of ['busy', 'unavailable', 'failed'] as const) {
      expect(summary({ failure }).status).toEqual({ kind: 'failure', text: { key: 'dock.refreshFailed', time: NOW - 30_000 } });
    }
  });

  it('says so when the reason is being offline', () => {
    expect(summary({ failure: 'offline' })).toMatchObject({
      status: { kind: 'failure', text: { key: 'dock.offline', time: NOW - 30_000 } },
      retry: true,
    });
  });

  it('offers no retry while nothing failed', () => {
    expect(summary().retry).toBe(false);
    expect(summary({ meta: meta({ stale: true }) }).retry).toBe(false);
  });

  it('keeps the count and the chips when a refresh failed and nothing is in view', () => {
    const model = summary({ failure: 'offline', count: 0, providerCounts: {} });
    expect(model).toMatchObject({ phase: 'ready', count: { value: 0, label: { key: 'dock.onMap.other' } }, retry: true, hint: null });
    expect(model.chips?.providers).toHaveLength(ZURICH.length);
    // And never "Finding scooters…" while the retries run.
    expect(summary({ failure: 'offline', count: 0, loading: 'load' }).phase).toBe('ready');
  });

  it('explains a failed refresh instead of the coverage when the view moved outside it', () => {
    const model = summary({ failure: 'offline', count: 0, providerCounts: {}, viewportProviders: [] });
    expect(model).toMatchObject({ phase: 'ready', count: { value: 0 }, status: { kind: 'failure' }, retry: true, chips: null });
    // A provider this build does not know cannot be a chip either.
    expect(summary({ viewportProviders: ['tier'] }).chips).toBeNull();
  });
});

describe('dock notices', () => {
  it('has none for a healthy response', () => {
    expect(summary().notices).toEqual([]);
  });

  it('says first that the city in view bans renting at night, and until when', () => {
    const oslo: [number, number] = [59.9139, 10.7522];
    const night = Date.parse('2026-10-12T22:30:00Z');
    expect(summary({ viewportCenter: oslo, curfews: RENTAL_CURFEWS, now: night, lastUpdated: night - 30_000 }).notices[0]).toEqual({
      kind: 'curfew',
      text: { key: 'dock.curfew', values: { city: 'Oslo' }, time: Date.parse('2026-10-13T03:00:00Z'), timeZone: 'Europe/Oslo' },
    });
    expect(summary({ viewportCenter: oslo, curfews: RENTAL_CURFEWS }).notices).toEqual([]);
  });

  it('says nothing of a ban where the season says the scooters are away, unless some are in view', () => {
    // Trondheim, Saturday 26 December 2026, 00:30: its three operators are away until March.
    const trondheim: [number, number] = [63.4305, 10.3951];
    const night = Date.parse('2026-12-25T23:30:00Z');
    const here = { viewportCenter: trondheim, curfews: RENTAL_CURFEWS, now: night, lastUpdated: night - 30_000,
      seasonalPause: () => ({ city: 'Trondheim', month: 3 }) };
    const kinds = (over: Parameters<typeof summary>[0]) => summary({ ...here, ...over }).notices.map(notice => notice.kind);
    expect(kinds({ count: 0, providerCounts: {}, unfilteredCount: 0 })).toEqual(['season']);
    // With Both, the bikes in view say nothing of the scooters.
    expect(kinds({ vehicles: 'both', providerCounts: { trondheim_bysykkel: 12 }, unfilteredCount: 12, bikesInView: 12 })).toEqual(['season']);
    expect(kinds({ count: 2, providerCounts: { voi: 2 }, unfilteredCount: 2 })).toEqual(['curfew', 'season']);
    expect(kinds({ count: 0, providerCounts: {}, unfilteredCount: 0, seasonalPause: () => null })).toEqual(['curfew']);
  });

  it('says nothing of a ban while the page has yet to load the cities\' bans', () => {
    const oslo: [number, number] = [59.9139, 10.7522];
    const night = Date.parse('2026-10-12T22:30:00Z');
    expect(summary({ viewportCenter: oslo, now: night, lastUpdated: night - 30_000 }).notices).toEqual([]);
    expect(summary({ viewportCenter: oslo, curfews: [], now: night, lastUpdated: night - 30_000 }).notices).toEqual([]);
  });

  it('says that there is no data from a provider, in no language that it doesn\'t share it: the reason may be our own limit', () => {
    const says = Object.fromEntries(SUPPORTED_LOCALES.map(locale => [locale, translate(locale, 'dock.down.one', { name: 'Lime' })]));
    expect(says).toEqual({
      en: 'No data from Lime right now.', de: 'Zurzeit keine Daten von Lime.', fr: 'Pas de données Lime pour le moment.',
      it: 'Nessun dato da Lime al momento.', nb: 'Ingen data fra Lime akkurat nå.', nl: 'Op dit moment geen data van Lime.',
      pt: 'Sem dados de Lime de momento.', es: 'Sin datos de Lime ahora mismo.', is: 'Engin gögn frá Lime eins og er.',
    });
  });

  it('names providers that are not sharing data and have nothing in view', () => {
    const failed = (...failedSources: string[]) => summary({
      meta: meta({ partial: true, failedSources }),
      providerCounts: { lime: 7, voi: 9 },
      providersInView: new Set(['lime', 'voi']),
    }).notices;
    expect(failed('national:bird_zurich'))
      .toEqual([{ kind: 'providers', text: { key: 'dock.down.one', values: { name: 'Bird' } } }]);
    expect(failed('national:bird_zurich', 'national:dott_zurich')[0].text)
      .toEqual({ key: 'dock.down.two', values: { first: 'Bird', second: 'Dott' } });
    expect(failed('national:bird_zurich', 'national:dott_zurich', 'hopp')[0].text)
      .toEqual({ key: 'dock.down.many', numbers: { count: 3 } });
  });

  it('says nothing about a provider with a failed feed whose scooters are in view', () => {
    // One city feed failed; the provider's scooters on screen come from another.
    const model = summary({ meta: meta({ partial: true, failedSources: ['national:lime_uster', 'national:voi_winterthur'] }) });
    expect(model.notices).toEqual([]);
    expect(model.chips?.providers.some(chip => chip.down)).toBe(false);
    expect(model.chips?.providers.map(chip => chip.provider).slice(0, 2)).toEqual(['voi', 'lime']);
  });

  it('keeps calling a provider down whose scooters the filters would hide anyway', () => {
    // Dott has scooters here, but none with the range asked for: it is not down.
    const filtered = summary({
      meta: meta({ failedSources: ['national:dott_zurich', 'national:bird_zurich'] }),
      minRange: 6000,
      providerCounts: { lime: 7, voi: 9 },
      enabledProviders: new Set(['lime']),
      count: 7,
    });
    expect(filtered.notices).toEqual([{ kind: 'providers', text: { key: 'dock.down.one', values: { name: 'Bird' } } }]);
    expect(filtered.chips?.providers.filter(chip => chip.down).map(chip => chip.provider)).toEqual(['bird']);
    expect(filtered.chips?.providers.find(chip => chip.provider === 'dott')).toMatchObject({ count: 0, down: false });
  });

  it('names nobody while city totals are shown', () => {
    const overview = summary({
      meta: meta({
        overview: true, mode: 'clusters', zoom: 8, partial: true,
        failedSources: ['national:bird_zurich', 'france:dott_fr_lyon', 'city-overview'],
      }),
      count: 5727,
      providerCounts: { lime: 3000, voi: 2727 },
      providersInView: new Set(['lime', 'voi']),
    });
    expect(overview.status).toEqual({ kind: 'overview', text: { key: 'dock.cityTotals' } });
    expect(overview.notices).toEqual([]);
    expect(overview.chips?.providers.some(chip => chip.down)).toBe(false);
    expect(overview.chips?.providers.find(chip => chip.provider === 'bird')).toMatchObject({ count: 0, down: false });
  });

  it('names nobody while the data on screen was loaded for another view', () => {
    const elsewhere = { meta: meta({ failedSources: ['national:bird_zurich', 'national'] }), providersInView: null };
    // Part of the old area is still on screen while the new one loads, or after it failed to.
    for (const state of [{ loading: 'load' }, { failure: 'timeout' }] satisfies Partial<DockInput>[]) {
      const model = summary({ ...elsewhere, ...state });
      expect(model.notices).toEqual([]);
      expect(model.chips?.providers.some(chip => chip.down)).toBe(false);
    }
    const finding = summary({ ...elsewhere, loading: 'load', count: 0, providerCounts: {} });
    expect(finding.phase).toBe('finding');
    expect(finding.chips?.providers.some(chip => chip.down)).toBe(false);
  });

  it('keeps the provider that is down while a neighbouring view loads with what was known just before', () => {
    // The page hands on who had scooters in the view before the move; Bird had none.
    const nearby = {
      meta: meta({ failedSources: ['national:bird_zurich'] }),
      providersInView: new Set(['lime', 'voi']),
      loading: 'load',
    } satisfies Partial<DockInput>;
    const model = summary(nearby);
    expect(model.notices).toEqual([{ kind: 'providers', text: { key: 'dock.down.one', values: { name: 'Bird' } } }]);
    expect(model.chips?.providers[0]).toMatchObject({ provider: 'bird', down: true });
    // With nothing left on screen the count is on its way, and the chip stays dashed and first.
    const finding = summary({ ...nearby, count: 0, providerCounts: {} });
    expect(finding.phase).toBe('finding');
    expect(finding.chips?.providers[0]).toMatchObject({ provider: 'bird', down: true });
  });

  it('counts nothing in the singular in French, and in the plural in the other languages', () => {
    const empty = summary({ count: 0, providerCounts: {}, originInViewport: true }).count.label;
    const key = (locale: UiTextFormatter['locale']) => formatUiText(empty, { locale, t: text => text, formatNumber: String });
    // "0 trottinette à proximité", but "0 scooters nearby", "0 Scooter in der Nähe", "0 monopattini nelle vicinanze".
    expect(key('fr')).toBe('dock.nearby.one');
    expect(key('en')).toBe('dock.nearby.other');
    expect(key('de')).toBe('dock.nearby.other');
    expect(key('it')).toBe('dock.nearby.other');
  });

  it('stays vague about sources it cannot name and silent about providers elsewhere', () => {
    expect(summary({ meta: meta({ failedSources: ['national'] }) }).notices)
      .toEqual([{ kind: 'providers', text: { key: 'dock.down.some' } }]);
    expect(summary({ meta: meta({ failedSources: ['france:pony_fr_bordeaux'] }) }).notices).toEqual([]);
  });

  it('says how much of a truncated result is shown', () => {
    expect(summary({ meta: meta({ truncated: true, totalVehicles: 5412 }), representedCount: 2000 }).notices)
      .toEqual([{ kind: 'truncated', text: { key: 'dock.truncated', numbers: { shown: 2000, total: 5412 } } }]);
  });

  it('reports parking bays that are missing or old', () => {
    expect(summary({ meta: meta({ parkingStatus: 'failed' }) }).notices)
      .toEqual([{ kind: 'parking', text: { key: 'dock.parkingUnavailable' } }]);
    expect(summary({ meta: meta({ parkingStatus: 'partial' }) }).notices[0].text.key).toBe('dock.parkingUnavailable');
    expect(summary({ meta: meta({ parkingStatus: 'stale' }) }).notices)
      .toEqual([{ kind: 'parking', text: { key: 'dock.parkingStale' } }]);
    expect(summary({ meta: meta({ parkingStatus: 'fresh' }) }).notices).toEqual([]);
    expect(summary({ meta: meta({ parkingStatus: 'skipped' }) }).notices).toEqual([]);
  });

  it('says nothing of the parking bays with Parking spots turned off', () => {
    expect(summary({ meta: meta({ parkingStatus: 'failed' }), parking: false }).notices).toEqual([]);
    expect(summary({ meta: meta({ parkingStatus: 'stale' }), parking: false }).notices).toEqual([]);
    expect(summary({ meta: meta({ parkingStatus: 'stale' }), parking: true }).notices)
      .toEqual([{ kind: 'parking', text: { key: 'dock.parkingStale' } }]);
  });

  it('lists them in a fixed order, one line each', () => {
    expect(summary({
      meta: meta({ failedSources: ['hopp'], truncated: true, totalVehicles: 9000, parkingStatus: 'stale' }),
    }).notices.map(notice => notice.kind)).toEqual(['providers', 'truncated', 'parking']);
  });
});

describe('dock chips', () => {
  const chips = (overrides: Partial<Parameters<typeof dockChips>[0]> = {}) => dockChips({
    viewportProviders: ZURICH,
    providerCounts: { lime: 7, voi: 9, bolt: 2, dott: 7 },
    enabledProviders: new Set(ALL),
    down: [],
    ...overrides,
  });

  it('sorts by count and keeps catalogue order between equal counts', () => {
    const { providers, allCount, allSelected } = chips();
    expect(providers.map(chip => `${chip.provider}:${chip.count}`))
      .toEqual(['voi:9', 'dott:7', 'lime:7', 'bolt:2', 'bird:0', 'hopp:0', 'publibike:0']);
    expect(allCount).toBe(25);
    expect(allSelected).toBe(true);
    expect(providers.every(chip => chip.enabled && !chip.selected && !chip.down)).toBe(true);
    expect(providers[0].name).toBe('Voi');
  });

  it('puts a provider that is down right after "All", dashed and unselected', () => {
    const { providers } = chips({ down: ['bird', 'publibike'], enabledProviders: new Set(['bird', 'lime']) });
    expect(providers.map(chip => chip.provider))
      .toEqual(['bird', 'publibike', 'voi', 'dott', 'lime', 'bolt', 'hopp']);
    expect(providers[0]).toEqual({ provider: 'bird', name: 'Bird', count: 0, enabled: true, selected: false, down: true, unsupported: false, notYet: false, faded: null });
    expect(providers[1]).toMatchObject({ provider: 'publibike', enabled: false, selected: false, down: true });
  });

  it('marks the providers that are on as selected once another one here is off', () => {
    const { providers, allSelected } = chips({ enabledProviders: new Set(['lime', 'voi', 'pony']) });
    expect(allSelected).toBe(false);
    expect(providers.filter(chip => chip.selected).map(chip => chip.provider)).toEqual(['voi', 'lime']);
    expect(providers.filter(chip => chip.enabled).map(chip => chip.provider)).toEqual(['voi', 'lime']);
  });

  it('leaves "All" unselected, with Both chosen, while one type of a provider is off and its chip on (Desk [552])', () => {
    const { providers, allSelected } = chips({ allProvidersOn: false });
    expect(allSelected).toBe(false);
    expect(providers.filter(chip => chip.selected).map(chip => chip.provider))
      .toEqual(['voi', 'dott', 'lime', 'bolt', 'bird', 'hopp', 'publibike']);
  });

  it('counts scooters of providers that are switched off in "All"', () => {
    expect(chips({ enabledProviders: new Set(['lime']) }).allCount).toBe(25);
  });

  it('shows only known providers that operate here, each once', () => {
    const { providers } = chips({
      viewportProviders: ['pony', 'dott', 'dott', 'tier'],
      providerCounts: { dott: 3, pony: 3, tier: 8, lime: 5 },
    });
    expect(providers.map(chip => chip.provider)).toEqual(['dott', 'pony']);
  });

  it('is part of the summary with the health of the response applied', () => {
    const model = summary({ meta: meta({ failedSources: ['national:bird_zurich'] }) });
    expect(model.chips?.providers[0]).toMatchObject({ provider: 'bird', down: true });
    expect(model.chips?.allCount).toBe(22);
  });
});

describe('dock hints', () => {
  it('invites a tap on a city in the overview', () => {
    const overview = meta({ overview: true, mode: 'clusters', zoom: 8 });
    expect(summary({ meta: overview, count: 5727 }).hint).toEqual({ kind: 'cityHint', text: { key: 'dock.cityHint' } });
    expect(summary().hint).toBeNull();
  });

  it('explains an empty covered area under the normal count', () => {
    const model = summary({ count: 0, providerCounts: {}, unfilteredCount: 0 });
    expect(model).toMatchObject({
      phase: 'ready',
      count: { value: 0, label: { key: 'dock.onMap.other' } },
      status: { kind: 'live' },
      hint: { kind: 'empty', text: { key: 'dock.empty' } },
    });
    expect(model.chips?.allCount).toBe(0);
    // Also in the overview, where there is then no city to tap.
    expect(summary({ count: 0, providerCounts: {}, unfilteredCount: 0, meta: meta({ overview: true }) }).hint?.kind).toBe('empty');
  });

  it('leaves the notice alone to explain an area whose every provider is down', () => {
    const leeds = (overrides: Partial<DockInput> = {}) => summary({
      count: 0, providerCounts: {}, providersInView: new Set(), unfilteredCount: 0, viewportProviders: ['beryl'],
      viewportCenter: [53.7997, -1.5492], meta: meta({ partial: true, failedSources: ['uk:beryl_gb_leeds'], totalVehicles: 0 }),
      ...overrides,
    });
    expect(leeds()).toMatchObject({ status: null, hint: null,
      notices: [{ kind: 'providers', text: { key: 'dock.down.one', values: { name: 'Beryl' } } }] });
    expect(leeds({ lastUpdated: NOW - 5 * 60_000 }).status).toBeNull();
    // A refresh that failed still says so.
    expect(leeds({ failure: 'unavailable' }).status?.kind).toBe('failure');
    // With a provider here that is not down, the area is merely empty.
    expect(summary({ count: 0, providerCounts: {}, providersInView: new Set(), unfilteredCount: 0,
      meta: meta({ partial: true, failedSources: ['national:bird_zurich'], totalVehicles: 0 }) }))
      .toMatchObject({ status: { kind: 'live' }, hint: { kind: 'empty' } });
  });
});

describe('dock cards', () => {
  it('shows the out-of-date card with the last update and the reason', () => {
    expect(dockModel(input({
      outOfDate: true, hasData: false, failure: 'offline', count: 0, lastUpdated: NOW - 400_000,
    }))).toEqual({
      kind: 'outOfDate',
      title: { key: 'fail.outOfDate.title' },
      body: [{ key: 'fail.outOfDate.body', time: NOW - 400_000 }, { key: 'fail.offline' }],
      action: { key: 'fail.refresh' },
      busy: false,
    });
  });

  it('keeps the out-of-date card while a refresh runs, whatever else is true', () => {
    const model = dockModel(input({
      outOfDate: true, hasData: false, failure: 'unavailable', count: 0, loading: 'load', viewportProviders: [],
    }));
    expect(model).toMatchObject({ kind: 'outOfDate', busy: true, body: [{ key: 'fail.outOfDate.body' }, { key: 'fail.unavailable' }] });
  });

  it('offers bikes, with scooters chosen, in a town of bikes alone, as Paris, rather than the closest cities', () => {
    const model = dockModel(input({ count: 0, providerCounts: {}, viewportProviders: [], viewportCenter: [48.8566, 2.3522], unfilteredCount: 0,
      bikesHere: true }));
    expect(model).toEqual({ kind: 'bikesHere', title: { key: 'bikesHere.title' }, body: { key: 'bikesHere.body' }, action: { key: 'bikesHere.action' } });
  });

  it('says a town of scooters alone has no bikes, with Bikes alone chosen, rather than no data', () => {
    const alone = { count: 0, providerCounts: {}, viewportProviders: [], unfilteredCount: 0, viewportCenter: [60.392, 5.323] as [number, number] };
    expect(dockModel(input({ ...alone, scootersHere: true }))).toMatchObject({ kind: 'summary', hint: { kind: 'empty' }, notices: [] });
    expect(dockModel(input(alone)).kind).toBe('outsideCoverage');
  });

  it('shows the closest cities outside coverage, with whole kilometres', () => {
    const model = dockModel(input({ count: 0, providerCounts: {}, viewportProviders: [], viewportCenter: LUNGERN, unfilteredCount: 0 }));
    expect(model).toMatchObject({
      kind: 'outsideCoverage',
      title: { key: 'coverage.title' },
      body: { key: 'coverage.body' },
      label: { key: 'coverage.closest' },
    });
    if (model.kind !== 'outsideCoverage') return;
    expect(model.cities.map(({ city }) => city.city)).toEqual(['Bern', 'Wädenswil', 'Zürich']);
    expect(model.cities[0].city.center).toEqual([46.948, 7.4474]);

    const templates: Record<string, string> = { 'coverage.city': '{city} · {distance}', 'distance.kilometers': '{count} km' };
    const i18n: UiTextFormatter = {
      locale: 'en',
      t: (key: TranslationKey, values = {}) => Object.entries(values).reduce(
        (text, [name, value]) => text.replaceAll(`{${name}}`, String(value)),
        templates[key] ?? key
      ),
      formatNumber: value => String(value),
    };
    expect(model.cities.map(city => formatCoverageCity(city, i18n)))
      .toEqual(['Bern · 57 km', 'Wädenswil · 64 km', 'Zürich · 73 km']);
    // In whole miles where the region measures in them.
    expect(model.cities.map(city => formatCoverageCity(city, { ...i18n, region: 'US' }).replace(/\u00a0/g, ' ')))
      .toEqual(['Bern · 36 mi', 'Wädenswil · 40 mi', 'Zürich · 45 mi']);
  });

  /** The coverage sentence of the card, as a language says it. */
  const say = (locale: AppLocale, cities: number, countries: number) => formatUiText(coverageBody(cities, countries), {
    locale,
    t: (key, values) => translate(locale, key, values),
    formatNumber: value => new Intl.NumberFormat(`${locale}-CH`).format(value),
  });
  /** A sentence as written here, each count held to its noun by a no-break space. */
  const held = (sentence: string) => sentence.replace(/(\d) /g, '$1\u00a0');

  it('says how many cities and countries are covered, each noun in the form its count takes', () => {
    const model = dockModel(input({ count: 0, providerCounts: {}, viewportProviders: [], viewportCenter: LUNGERN, unfilteredCount: 0 }));
    expect(model).toMatchObject({ kind: 'outsideCoverage', body: coverageBody(COVERED_CITY_TOTAL, COVERED_COUNTRY_TOTAL) });

    const locales = ['en', 'de', 'fr', 'it', 'nl', 'nb', 'pt', 'es', 'is'] as const;
    expect(new Set(locales)).toEqual(new Set(SUPPORTED_LOCALES));
    expect(say('en', COVERED_CITY_TOTAL, COVERED_COUNTRY_TOTAL))
      .toBe(held(`ScootRadar covers ${new Intl.NumberFormat('en-CH').format(COVERED_CITY_TOTAL)} cities in ${COVERED_COUNTRY_TOTAL} countries.`));
    expect(locales.map(locale => say(locale, 186, 17))).toEqual([
      'ScootRadar covers 186 cities in 17 countries.',
      'ScootRadar deckt 186 Städte in 17 Ländern ab.',
      'ScootRadar couvre 186 villes dans 17 pays.',
      'ScootRadar copre 186 città in 17 paesi.',
      'ScootRadar werkt in 186 steden in 17 landen.',
      'ScootRadar dekker 186 byer i 17 land.',
      'O ScootRadar abrange 186 cidades em 17 países.',
      'ScootRadar cubre 186 ciudades en 17 países.',
      'ScootRadar nær yfir 186 staði í 17 löndum.',
    ].map(held));
    expect(locales.map(locale => say(locale, 1, 1))).toEqual([
      'ScootRadar covers 1 city in 1 country.',
      'ScootRadar deckt 1 Stadt in 1 Land ab.',
      'ScootRadar couvre 1 ville dans 1 pays.',
      'ScootRadar copre 1 città in 1 paese.',
      'ScootRadar werkt in 1 stad in 1 land.',
      'ScootRadar dekker 1 by i 1 land.',
      'O ScootRadar abrange 1 cidade em 1 país.',
      'ScootRadar cubre 1 ciudad en 1 país.',
      'ScootRadar nær yfir 1 stað í 1 landi.',
    ].map(held));
    // Icelandic takes the singular for a count ending in 1, but not 11; each count picks its own form.
    expect(say('is', 21, 21)).toBe(held('ScootRadar nær yfir 21 stað í 21 landi.'));
    expect(say('is', 22, 22)).toBe(held('ScootRadar nær yfir 22 staði í 22 löndum.'));
    expect(say('is', 11, 11)).toBe(held('ScootRadar nær yfir 11 staði í 11 löndum.'));
    expect(say('is', 186, 21)).toBe(held('ScootRadar nær yfir 186 staði í 21 landi.'));
    expect(say('en', 21, 21)).toBe(held('ScootRadar covers 21 cities in 21 countries.'));
    expect(say('pt', 21, 21)).toBe(held('O ScootRadar abrange 21 cidades em 21 países.'));
    // Thousands are grouped as the app groups them.
    expect(say('de', 1200, 17)).toBe(held(`ScootRadar deckt ${new Intl.NumberFormat('de-CH').format(1200)} Städte in 17 Ländern ab.`));
  });

  it('keeps each count of the coverage on the line of its noun, in every language', () => {
    for (const locale of SUPPORTED_LOCALES) {
      for (const [cities, countries] of [[COVERED_CITY_TOTAL, COVERED_COUNTRY_TOTAL], [1, 1], [21, 22], [1200, 17]]) {
        const sentence = say(locale, cities, countries);
        expect(sentence, locale).not.toMatch(/\d /);
        expect(sentence.match(/\d\u00a0\p{L}/gu), `${locale}: ${sentence}`).toHaveLength(2);
      }
    }
  });

  it('shows how many scooters the filters hide and offers to show them', () => {
    expect(dockModel(input({
      count: 0, enabledProviders: new Set(['lime']), minRange: 6000, providerCounts: {}, unfilteredCount: 26,
    }))).toEqual({
      kind: 'filtersHideAll',
      title: { key: 'hidden.title.other', numbers: { count: 26 } },
      summary: [{ kind: 'providers', names: ['Lime'] }, { kind: 'range', meters: 6000 }],
      showAll: { key: 'hidden.showAll.count', numbers: { count: 26 } },
      edit: { key: 'hidden.edit' },
      hiddenCount: 26,
    });
  });

  it('says the same of a range minimum alone', () => {
    expect(dockModel(input({ count: 0, minRange: 5000, providerCounts: {}, unfilteredCount: 4 }))).toMatchObject({
      kind: 'filtersHideAll',
      title: { key: 'hidden.title.other', numbers: { count: 4 } },
      summary: [{ kind: 'range', meters: 5000 }],
    });
  });

  it('has a singular title for one hidden scooter', () => {
    expect(dockModel(input({ count: 0, minRange: 8000, unfilteredCount: 1 }))).toMatchObject({
      kind: 'filtersHideAll',
      title: { key: 'hidden.title.one' },
      showAll: { key: 'hidden.showAll.count', numbers: { count: 1 } },
    });
  });

  it('does not invent a number when the hidden count is unknown', () => {
    expect(dockModel(input({ count: 0, minRange: 3000, unfilteredCount: null }))).toMatchObject({
      kind: 'filtersHideAll',
      title: { key: 'hidden.title.unknown' },
      showAll: { key: 'hidden.showAll' },
      hiddenCount: null,
    });
  });

  it('shows no card while the view is loading or a refresh failed', () => {
    expect(dockModel(input({ count: 0, viewportProviders: [], loading: 'load' })).kind).toBe('summary');
    expect(dockModel(input({ count: 0, minRange: 3000, unfilteredCount: 9, failure: 'timeout' })).kind).toBe('summary');
  });

  it('keeps a card during a refresh', () => {
    expect(dockModel(input({ count: 0, viewportProviders: [], viewportCenter: LUNGERN, loading: 'refresh' })).kind)
      .toBe('outsideCoverage');
    expect(dockModel(input({ count: 0, minRange: 3000, unfilteredCount: 9, loading: 'refresh' })).kind).toBe('filtersHideAll');
  });
});

describe('dock issue, for the line above a card', () => {
  it('is nothing while the data is healthy', () => {
    expect(dockIssue(input())).toBeNull();
    expect(dockIssue(input({ lastUpdated: NOW - 20 * 60_000 }))).toBeNull();
    expect(dockIssue(input({ meta: meta({ overview: true, mode: 'clusters', zoom: 8 }) }))).toBeNull();
  });

  it('repeats a failed refresh with the same words and a retry', () => {
    const failed = input({ failure: 'timeout', loading: 'refresh' });
    expect(dockIssue(failed)).toEqual({
      status: summary({ failure: 'timeout' }).status,
      retry: true,
      busy: true,
    });
    expect(dockIssue(input({ failure: 'offline' }))).toEqual({
      status: { kind: 'failure', text: { key: 'dock.offline', time: NOW - 30_000 } },
      retry: true,
      busy: false,
    });
  });

  it('repeats delayed data without a retry, also where a card has replaced the count', () => {
    const hidden = input({ count: 0, minRange: 3000, unfilteredCount: 9, meta: meta({ stale: true }), lastUpdated: NOW - 6 * 60_000 });
    expect(dockModel(hidden).kind).toBe('filtersHideAll');
    expect(dockIssue(hidden)).toEqual({
      status: { kind: 'delayed', text: { key: 'dock.delayed', time: NOW - 6 * 60_000 } },
      retry: false,
      busy: false,
    });
    // Before then the card's line stays empty, as for healthy data.
    expect(dockIssue(input({ meta: meta({ stale: true }) }))).toBeNull();
  });

  it('leaves the explanation to the out-of-date card', () => {
    expect(dockIssue(input({ outOfDate: true, hasData: false, failure: 'offline' }))).toBeNull();
  });
});

describe('the server down for maintenance', () => {
  it('calls the scooters shown delayed, from their time, with no warning and no Try again', () => {
    for (const failure of [null, 'maintenance'] as const) {
      expect(summary({ maintenance: { backAround: null }, failure, meta: meta({ stale: true }) }))
        .toMatchObject({ status: { kind: 'delayed', text: { key: 'dock.delayed', time: NOW - 30_000 } }, retry: false });
    }
    expect(dockIssue(input({ maintenance: { backAround: null }, failure: 'maintenance' })))
      .toMatchObject({ status: { kind: 'delayed' }, retry: false });
  });

  it('waits, rather than showing the out-of-date card, once the scooters shown are gone', () => {
    const model = dockModel(input({ outOfDate: true, hasData: false, failure: 'maintenance', maintenance: { backAround: null },
      count: 0, lastUpdated: NOW - 960_000 }));
    expect(model).toMatchObject({ kind: 'summary', phase: 'waiting', count: { value: null, label: { key: 'dock.waiting' } }, retry: false });
  });

  it('has its sentences in every language, with the time where it goes', () => {
    for (const locale of SUPPORTED_LOCALES) {
      for (const key of ['maint.paused', 'maint.backAround'] as const) expect(translate(locale, key)).toContain('{time}');
      for (const key of ['maint.down', 'maint.late'] as const) expect(translate(locale, key)).not.toContain('{');
      if (locale !== 'en') {
        for (const key of ['maint.paused', 'maint.down', 'maint.backAround', 'maint.late'] as const) expect(translate(locale, key)).not.toBe(translate('en', key));
      }
    }
  });
});

describe('the dock in the words of what the map shows (bikes in beta)', () => {
  const nearest = { provider: 'voi', distanceM: 126, place: null };

  it('is the dock it was for scooters, word for word', () => {
    const scenes: Partial<DockInput>[] = [
      {}, { originInViewport: true, nearest }, { hasData: false, meta: null, lastUpdated: null, loading: 'load', count: 0 },
      { count: 0, providerCounts: {}, unfilteredCount: 0 }, { count: 0, minRange: 6000, providerCounts: {}, unfilteredCount: 26 },
      { count: 0, providerCounts: {}, viewportProviders: [], viewportCenter: LUNGERN, unfilteredCount: 0 },
    ];
    for (const scene of scenes) expect(dockModel(input({ ...scene, vehicles: 'scooter' }))).toEqual(dockModel(input(scene)));
  });

  it('counts bikes, or vehicles for both, near by and on the map, singular too', () => {
    expect(summary({ vehicles: 'bike', originInViewport: true }).count.label)
      .toEqual({ key: 'dock.nearby.other.bike', one: { key: 'dock.nearby.one.bike', count: 22 } });
    expect(summary({ vehicles: 'both' }).count.label)
      .toEqual({ key: 'dock.onMap.other.vehicle', one: { key: 'dock.onMap.one.vehicle', count: 22 } });
    const english: UiTextFormatter = { locale: 'en', t: (key, values = {}) => translate('en', key, values), formatNumber: String };
    expect(formatUiText(summary({ vehicles: 'bike', count: 1 }).count.label, english)).toBe(translate('en', 'dock.onMap.one.bike'));
    expect(translate('en', 'dock.onMap.one.bike')).toMatch(/bike/);
    expect(translate('en', 'dock.onMap.other.vehicle')).toMatch(/vehicles/);
  });

  it('finds them, and waits for them, in their words', () => {
    expect(summary({ vehicles: 'bike', hasData: false, meta: null, lastUpdated: null, loading: 'load', count: 0, providerCounts: {} }).count.label)
      .toEqual({ key: 'dock.finding.bike' });
    const waiting = dockModel(input({ vehicles: 'both', outOfDate: true, hasData: false, failure: 'maintenance', maintenance: { backAround: null },
      count: 0, lastUpdated: NOW - 960_000 }));
    expect(waiting).toMatchObject({ kind: 'summary', count: { label: { key: 'dock.waiting.vehicle' } } });
  });

  it('says an area is empty of bikes, and invites a tap on a city of them', () => {
    expect(summary({ vehicles: 'bike', count: 0, providerCounts: {}, unfilteredCount: 0 }).hint)
      .toEqual({ kind: 'empty', text: { key: 'dock.empty.bike' } });
    const overview = meta({ overview: true, mode: 'clusters', zoom: 8 });
    expect(summary({ vehicles: 'both', meta: overview, count: 5727 }).hint).toEqual({ kind: 'cityHint', text: { key: 'dock.cityHint.vehicle' } });
  });

  it('says how many bikes the filters hide, and where there is no data on them', () => {
    expect(dockModel(input({ vehicles: 'bike', count: 0, enabledProviders: new Set(['lime']), providerCounts: {}, unfilteredCount: 26 })))
      .toMatchObject({
        kind: 'filtersHideAll',
        title: { key: 'hidden.title.other.bike', numbers: { count: 26 } },
        showAll: { key: 'hidden.showAll.count', numbers: { count: 26 } },
        edit: { key: 'hidden.edit' },
      });
    expect(dockModel(input({ vehicles: 'both', count: 0, minRange: 8000, unfilteredCount: 1 })))
      .toMatchObject({ kind: 'filtersHideAll', title: { key: 'hidden.title.one.vehicle' } });
    expect(dockModel(input({ vehicles: 'bike', count: 0, providerCounts: {}, viewportProviders: [], viewportCenter: LUNGERN, unfilteredCount: 0 })))
      .toMatchObject({ kind: 'outsideCoverage', title: { key: 'coverage.title.bike' }, body: { key: 'coverage.body' } });
  });

  it('keeps a night ban a scooters\' rule, in its own words with both', () => {
    const oslo: [number, number] = [59.9139, 10.7522];
    const night = Date.parse('2026-10-12T22:30:00Z');
    expect(summary({ vehicles: 'both', viewportCenter: oslo, curfews: RENTAL_CURFEWS, now: night, lastUpdated: night - 30_000 }).notices[0])
      .toMatchObject({ kind: 'curfew', text: { key: 'dock.curfew' } });
  });
});

describe('providers ScootRadar no longer shows (data/unsupported-providers.json)', () => {
  const JYVASKYLA: [number, number] = [62.2407, 25.7444];
  // Voi's Jyväskylä pause until the streets are clear, as activeSeasonalPause gives it in January.
  const voiAway = () => ({ city: 'Jyväskylä', from: '11-03' });

  it('greys Ryde after the others, with no count and nothing to toggle, and leaves "All" as it was', () => {
    const { chips, notices } = summary({ unsupportedProviders: ['ryde'] });
    expect(chips!.allSelected).toBe(true);
    expect(chips!.allCount).toBe(22);
    expect(chips!.providers.at(-1)).toEqual({ provider: 'ryde', name: 'Ryde', count: 0, enabled: false, selected: false,
      down: false, unsupported: true, notYet: false, faded: null });
    expect(chips!.providers.filter(chip => chip.unsupported)).toHaveLength(1);
    // Beside providers that are shown, the chip says it: no notice.
    expect(notices).toEqual([]);
  });

  it('shows the count, the greyed chip and why where Ryde alone runs, not the card of a place outside coverage', () => {
    const model = summary({ count: 0, representedCount: 0, unfilteredCount: 0, viewportProviders: [], providerCounts: {},
      providersInView: new Set(), unsupportedProviders: ['ryde'], viewportCenter: [59.7439, 10.2045] });
    expect(model.count.value).toBe(0);
    expect(model.notices).toEqual([{ kind: 'unsupported', text: { key: 'dock.unsupported.one', values: { name: 'Ryde' } } }]);
    expect(model.chips!.providers.map(chip => [chip.provider, chip.unsupported])).toEqual([['ryde', true]]);
    // Neither "Live" over nothing nor "No scooters here right now".
    expect(model.status).toBeNull();
    expect(model.hint).toBeNull();
  });

  it('names two, and of more says some', () => {
    const alone = { count: 0, representedCount: 0, unfilteredCount: 0, viewportProviders: [], providerCounts: {},
      providersInView: new Set<string>() };
    expect(summary({ ...alone, unsupportedProviders: ['voi', 'ryde'] }).notices)
      .toEqual([{ kind: 'unsupported', text: { key: 'dock.unsupported.two', values: { first: 'Voi', second: 'Ryde' } } }]);
    expect(summary({ ...alone, unsupportedProviders: ['voi', 'ryde', 'lime'] }).notices)
      .toEqual([{ kind: 'unsupported', text: { key: 'dock.unsupported.some' } }]);
  });

  it('leaves out a provider that runs here after all, and one it does not know', () => {
    const { chips } = summary({ unsupportedProviders: ['lime', 'nobody'] });
    expect(chips!.providers.some(chip => chip.unsupported)).toBe(false);
    expect(chips!.providers.filter(chip => chip.provider === 'lime')).toHaveLength(1);
  });

  it('keeps the off season unsaid while Ryde, which may run through it, is no longer shown', () => {
    const winter = { count: 0, representedCount: 0, unfilteredCount: 0, viewportProviders: ['voi'], providerCounts: {},
      providersInView: new Set<string>(), viewportCenter: JYVASKYLA, seasonalPause: voiAway };
    expect(summary(winter).notices.map(notice => notice.kind)).toEqual(['season']);
    expect(summary({ ...winter, unsupportedProviders: ['ryde'] }).notices).toEqual([]);
  });

  it('has its texts in every language', () => {
    for (const locale of SUPPORTED_LOCALES) {
      for (const key of ['dock.unsupported.chip', 'dock.unsupported.one', 'dock.unsupported.two', 'dock.unsupported.some',
        'unsupported.title', 'unsupported.body', 'unsupported.ok', 'filter.unsupported'] as TranslationKey[]) {
        expect(translate(locale, key, { name: 'Ryde', first: 'Voi', second: 'Ryde' })).not.toMatch(/\{|^$/);
      }
    }
  });
});

describe('brands ScootRadar doesn’t show yet (data/not-yet-providers.json)', () => {
  const trott = { id: 'trott', name: 'Trott’' };
  const alone = { count: 0, representedCount: 0, unfilteredCount: 0, viewportProviders: [], providerCounts: {},
    providersInView: new Set<string>(), viewportCenter: [46.6193, 7.0569] as [number, number] };

  it('greys a brand the catalog doesn’t know after those no longer shown, by its own name', () => {
    const { chips, notices } = summary({ unsupportedProviders: ['ryde'], notYetBrands: [trott] });
    expect(chips!.allCount).toBe(22);
    expect(chips!.providers.slice(-2).map(chip => [chip.provider, chip.unsupported, chip.notYet])).toEqual([
      ['ryde', true, false], ['trott', false, true]]);
    expect(chips!.providers.at(-1)).toEqual({ provider: 'trott', name: 'Trott’', count: 0, enabled: false, selected: false,
      down: false, unsupported: false, notYet: true, faded: null });
    // Beside providers that are shown, the chip says it: no notice.
    expect(notices).toEqual([]);
  });

  it('leaves out a brand that runs here after all, and one no longer shown here, which says more', () => {
    const { chips } = summary({ unsupportedProviders: ['ryde'], notYetBrands: [{ id: 'lime', name: 'Lime' }, { id: 'ryde', name: 'Ryde' }] });
    expect(chips!.providers.some(chip => chip.notYet)).toBe(false);
    expect(chips!.providers.filter(chip => chip.provider === 'ryde')).toHaveLength(1);
  });

  it('shows the count, the greyed chip and why where it alone runs, not the card of a place outside coverage', () => {
    const model = summary({ ...alone, notYetBrands: [trott] });
    expect(model.count.value).toBe(0);
    expect(model.notices).toEqual([{ kind: 'notYet', text: { key: 'dock.notYet.one', values: { name: 'Trott’' } } }]);
    expect(model.chips!.providers.map(chip => chip.provider)).toEqual(['trott']);
    expect(model.status).toBeNull();
    expect(model.hint).toBeNull();
  });

  it('names two, and of more says some, beside the notice of those no longer shown', () => {
    expect(summary({ ...alone, notYetBrands: [trott, { id: 'zeus', name: 'Zeus' }] }).notices)
      .toEqual([{ kind: 'notYet', text: { key: 'dock.notYet.two', values: { first: 'Trott’', second: 'Zeus' } } }]);
    expect(summary({ ...alone, unsupportedProviders: ['ryde'], notYetBrands: [trott, { id: 'zeus', name: 'Zeus' }, { id: 'hive', name: 'Hive' }] })
      .notices).toEqual([
      { kind: 'unsupported', text: { key: 'dock.unsupported.one', values: { name: 'Ryde' } } },
      { kind: 'notYet', text: { key: 'dock.notYet.some' } },
    ]);
  });

  it('keeps the off season unsaid while a brand not shown yet, which may run through it, runs here', () => {
    const winter = { ...alone, viewportProviders: ['voi'], viewportCenter: [62.2407, 25.7444] as [number, number],
      seasonalPause: () => ({ city: 'Jyväskylä', from: '11-03' }) };
    expect(summary(winter).notices.map(notice => notice.kind)).toEqual(['season']);
    expect(summary({ ...winter, notYetBrands: [trott] }).notices).toEqual([]);
  });

  it('has its texts in every language', () => {
    for (const locale of SUPPORTED_LOCALES) {
      for (const key of ['dock.notYet.chip', 'dock.notYet.one', 'dock.notYet.two', 'dock.notYet.some',
        'notYet.title', 'notYet.body', 'filter.notYet'] as TranslationKey[]) {
        expect(translate(locale, key, { name: 'Trott’', first: 'Trott’', second: 'Zeus' })).not.toMatch(/\{|^$/);
      }
    }
  });
});

describe('providers gone from here or on a seasonal break (meta.departed, meta.onBreak)', () => {
  const left = { provider: 'bird', city: 'Zürich', left: '2026-12-07' };
  const zurich = { south: 47.36, west: 8.52, north: 47.39, east: 8.56 };
  const inZurich = { answered: zurich, view: zurich };
  const bird = providersAway({ ...inZurich, departed: [left], present: new Set() });
  const alone = { count: 0, representedCount: 0, unfilteredCount: 0, viewportProviders: [], providerCounts: {},
    providersInView: new Set<string>() };

  it('takes those gone first, then those on a break, each once, and none with scooters in view or unknown', () => {
    expect(providersAway({
      ...inZurich,
      departed: [left, { provider: 'nobody', city: 'Zürich', left: '2026-12-07' }],
      onBreak: [{ provider: 'bird', city: 'Zürich', back: '2027-03-15' }, { provider: 'spin', city: 'East Lansing, MI', untilClear: true },
        { provider: 'lime', city: 'Zürich' }],
      present: new Set(['lime']),
    })).toEqual([
      { kind: 'departed', provider: 'bird', name: 'Bird', city: 'Zürich', left: '2026-12-07' },
      { kind: 'onBreak', provider: 'spin', name: 'Spin', city: 'East Lansing, MI', untilClear: true },
    ]);
    expect(providersAway({ ...inZurich, present: new Set() })).toEqual([]);
  });

  it('says nothing of a town the map has left, whose answer it still has', () => {
    const away = { answered: zurich, departed: [left], onBreak: [{ provider: 'spin', city: 'Zürich', back: '2027-03-15' }], present: new Set<string>() };
    // Moved a little, the answer for the new view on its way: its chips stay.
    expect(providersAway({ ...away, view: { ...zurich, west: 8.55, east: 8.59 } })).toHaveLength(2);
    expect(providersAway({ ...away, view: { south: 47.54, west: 7.57, north: 47.57, east: 7.61 } })).toEqual([]);
  });

  it('greys Bird after the providers counted and before those no longer shown, with no count and nothing to toggle', () => {
    const { chips, notices } = summary({ awayProviders: bird, unsupportedProviders: ['ryde'], notYetBrands: [{ id: 'trott', name: 'Trott’' }] });
    expect(chips!.allSelected).toBe(true);
    expect(chips!.allCount).toBe(22);
    expect(chips!.providers.slice(-3).map(chip => chip.provider)).toEqual(['bird', 'ryde', 'trott']);
    expect(chips!.providers.filter(chip => chip.provider === 'bird')).toEqual([{ provider: 'bird', name: 'Bird', count: 0, enabled: false,
      selected: false, down: false, unsupported: false, notYet: false, away: bird[0], faded: null }]);
    // Beside providers that are shown, the chip says it: no notice.
    expect(notices).toEqual([]);
  });

  it('counts each greyed chip as shown by what it says, past the city totals only, and none of the providers shown', () => {
    const resting = providersAway({ ...inZurich, departed: [left], onBreak: [{ provider: 'spin', city: 'Zürich', back: '2027-03-15' }], present: new Set() });
    const { chips } = summary({ awayProviders: resting, unsupportedProviders: ['ryde'], notYetBrands: [{ id: 'trott', name: 'Trott’' }] });
    expect(greyedChipViews(chips, 11)).toEqual(['departed_view:bird', 'on_break_view:spin', 'unsupported_view:ryde', 'not_yet_view:trott']);
    expect(greyedChipViews(chips, 10)).toEqual([]);
    expect(greyedChipViews(chips, 5)).toEqual([]);
    expect(greyedChipViews(summary().chips, 16)).toEqual([]);
    expect(greyedChipViews(null, 16)).toEqual([]);
  });

  it('says it has left where it alone ran, with its town, not the card of a place outside coverage', () => {
    const model = summary({ ...alone, awayProviders: bird });
    expect(model.count.value).toBe(0);
    expect(model.notices).toEqual([{ kind: 'departed', text: { key: 'dock.departed.one', values: { name: 'Bird', city: 'Zürich' } } }]);
    expect(model.chips!.providers.map(chip => [chip.provider, chip.away?.kind])).toEqual([['bird', 'departed']]);
    expect(model.status).toBeNull();
    expect(model.hint).toBeNull();
  });

  it('names two, and of more says some; of those on a break the season\'s notice says it', () => {
    const two = providersAway({ ...inZurich, departed: [left, { provider: 'spin', city: 'Zürich', left: '2026-12-01' }], present: new Set() });
    expect(summary({ ...alone, awayProviders: two }).notices)
      .toEqual([{ kind: 'departed', text: { key: 'dock.departed.two', values: { first: 'Bird', second: 'Spin' } } }]);
    const three = providersAway({ ...inZurich, departed: ['bird', 'spin', 'lime'].map(provider => ({ ...left, provider })), present: new Set() });
    expect(summary({ ...alone, awayProviders: three }).notices).toEqual([{ kind: 'departed', text: { key: 'dock.departed.some' } }]);
    const resting = providersAway({ ...inZurich, onBreak: [{ provider: 'bird', city: 'Bloomington, IN', back: '2027-03-15' }], present: new Set() });
    expect(summary({ ...alone, awayProviders: resting }).notices).toEqual([]);
    expect(summary({ ...alone, awayProviders: resting, viewportCenter: LUNGERN,
      seasonalPause: () => ({ city: 'Bloomington, IN', month: 3 }) }).notices.map(notice => notice.kind)).toEqual(['season']);
  });

  it('says that Dott no longer rents scooters in Bruxelles, where its e-bikes stay, not that it has left', () => {
    const inBrussels = { city: 'Bruxelles', left: '2026-12-18', bikesStay: true };
    const dott = providersAway({ ...inZurich, departed: [{ provider: 'dott', ...inBrussels }], present: new Set() });
    expect(dott).toEqual([{ kind: 'departed', provider: 'dott', name: 'Dott', ...inBrussels }]);
    const says = (away: typeof dott) => summary({ ...alone, awayProviders: away }).notices.map(notice => {
      const text = notice.text as { key: TranslationKey; values?: Record<string, string> };
      return translate('en', text.key, text.values);
    });
    expect(says(dott)).toEqual(['Dott no longer rents scooters in Bruxelles.']);
    expect(translate('en', unshownLabel({ notYet: false, away: dott[0] }), { name: 'Dott' })).toBe('Dott: no longer rents scooters here');
    expect(translate('en', unshownNote({ notYet: false, away: dott[0] }))).toBe('No longer rents scooters here');
    // Bird left its town.
    expect(says(bird)).toEqual(['Bird has left Zürich.']);
    expect(translate('en', unshownLabel({ notYet: false, away: bird[0] }), { name: 'Bird' })).toBe('Bird: left this area');
    expect(translate('en', unshownNote({ notYet: false, away: bird[0] }))).toBe('Left this area');
    // Bolt beside it from January; and one that left beside one whose bikes stay.
    const bolt = providersAway({ ...inZurich, departed: [{ provider: 'bolt', ...inBrussels }], present: new Set() });
    expect(says([...bolt, ...dott])).toEqual(['Bolt and Dott no longer rent scooters here.']);
    expect(says([...bird, ...dott])).toEqual(['Bird and Dott no longer rent scooters here.']);
    expect(says([...bird, ...bolt, ...dott])).toEqual(['Some providers no longer rent scooters here.']);
  });

  it('tells a town of bikes whose scooters are on their winter break, as Moss, the break rather than offering its bikes, as the apps', () => {
    const voi = providersAway({ ...inZurich, onBreak: [{ provider: 'voi', city: 'Moss', untilClear: true }], present: new Set() });
    const model = dockModel(input({ ...alone, awayProviders: voi, bikesHere: true, viewportCenter: [59.4344, 10.6574],
      seasonalPause: () => ({ city: 'Moss', from: '12-17' }) }));
    expect(model.kind).toBe('summary');
    const moss = model as Extract<typeof model, { kind: 'summary' }>;
    expect(moss.chips!.providers.map(chip => [chip.provider, chip.away?.kind])).toEqual([['voi', 'onBreak']]);
    expect(moss.notices).toEqual([{ kind: 'season', text: { key: 'dock.seasonUntilClear', values: { city: 'Moss' }, date: '12-17' } }]);
    // With none away, the town's bikes are offered, as in Paris.
    expect(dockModel(input({ ...alone, bikesHere: true })).kind).toBe('bikesHere');
  });

  it('has its texts in every language', () => {
    for (const locale of SUPPORTED_LOCALES) {
      for (const key of ['dock.departed.chip', 'dock.onBreak.chip', 'dock.departed.one', 'dock.departed.two', 'dock.departed.some',
        'dock.departedScooters.chip', 'dock.departedScooters.one', 'dock.departedScooters.two', 'dock.departedScooters.some',
        'departedScooters.title', 'filter.departedScooters', 'departed.title', 'departed.body', 'onBreak.title', 'onBreak.back', 'onBreak.untilClear', 'onBreak.unknown',
        'filter.departed', 'filter.onBreak'] as TranslationKey[]) {
        const text = translate(locale, key, { name: 'Bird', city: 'Zürich', date: '7 December', month: 'March', first: 'Bird', second: 'Spin' });
        expect(text).not.toMatch(/\{|^$/);
      }
    }
  });
});
