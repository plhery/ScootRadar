// @vitest-environment jsdom

import { act, fireEvent, render, screen, waitFor, within } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import BottomSheet from '@/components/BottomSheet';
import { COVERED_CITIES, COVERED_CITY_TOTAL, COVERED_COUNTRY_TOTAL } from '@/lib/coveredCities';
import { dockIssue, dockModel, providersAway, type DockInput } from '@/lib/dockModel';
import { formatLocale } from '@/lib/formatLocale';
import { I18nProvider } from '@/lib/i18n';
import { RENTAL_CURFEWS } from '@/lib/rentalCurfewCatalog';
import { PROVIDERS, type ParkingLocation, type ScooterResponseMeta, type Vehicle } from '@/lib/types';
import { formatClockTime } from '@/lib/uiText';
import '@/test/languages';

const NOW = Date.parse('2026-10-04T12:00:00Z');
const UPDATED = NOW - 30_000;
const SHOWING = formatClockTime(UPDATED, 'en');
// Data the server could not renew reads as delayed from five minutes.
const LATE = NOW - 6 * 60_000;
const SHOWING_LATE = formatClockTime(LATE, 'en');
const ZURICH = ['bolt', 'bird', 'dott', 'hopp', 'lime', 'voi', 'publibike'];

const meta = (overrides: Partial<ScooterResponseMeta> = {}): ScooterResponseMeta => ({
  partial: false, stale: false, failedSources: [], sources: {}, generatedAt: new Date(UPDATED).toISOString(),
  truncated: false, totalVehicles: 5, mode: 'vehicles', zoom: 16, ...overrides,
});

/** A healthy Zürich street with five scooters, changed by the overrides. */
function input(overrides: Partial<DockInput> = {}): DockInput {
  return {
    count: 5,
    originInViewport: false,
    nearest: null,
    loading: null,
    failure: null,
    outOfDate: false,
    hasData: true,
    meta: meta(),
    lastUpdated: UPDATED,
    now: NOW,
    representedCount: 5,
    viewportProviders: ZURICH,
    viewportCenter: [47.3769, 8.5417],
    cities: COVERED_CITIES,
    providerCounts: { bolt: 2, lime: 3 },
    providersInView: new Set(['bolt', 'lime']),
    enabledProviders: new Set(Object.keys(PROVIDERS)),
    unfilteredCount: 5,
    ...overrides,
  };
}

const dock = (overrides: Partial<DockInput> = {}) => dockModel(input(overrides));
/** The line above a card: the first that announces, the card has its own for the walk. */
const cardIssue = () => screen.getAllByRole('status')[0];
/** The dock and the line above a card, as the page derives both from one input. */
const data = (overrides: Partial<DockInput> = {}) => ({ dock: dock(overrides), issue: dockIssue(input(overrides)) });

const lime: Vehicle = {
  provider: 'lime', lat: 47.37, lng: 8.54, battery: 82, range_m: 14_000,
  vehicle_id: 'lime-1', deep_link: null, distance_m: null,
};

const bay: ParkingLocation = {
  id: 'lime:bay', provider: 'lime', name: 'Bahnhofplatz', lat: 47.377, lng: 8.54, mandatory: true,
};

function renderSheet(overrides: Partial<React.ComponentProps<typeof BottomSheet>> = {}) {
  const props: React.ComponentProps<typeof BottomSheet> = {
    ...data(),
    selectedVehicle: null,
    selectedParking: null,
    selectionAnchor: () => null,
    hidden: false,
    onShowAllProviders: vi.fn(),
    onProviderToggle: vi.fn(),
    onClearSelection: vi.fn(),
    onResetFilters: vi.fn(),
    onEditFilters: vi.fn(),
    onRetry: vi.fn(),
    onCitySelect: vi.fn(),
    onSelectNearest: vi.fn(),
    onLocate: vi.fn(),
    walk: { view: null, tooFar: false, onStart: vi.fn(), onHide: vi.fn() },
    ...overrides,
  };

  const view = render(<I18nProvider><BottomSheet {...props} /></I18nProvider>);
  return {
    ...props,
    /** Renders again with some props changed. */
    update: (changes: Partial<React.ComponentProps<typeof BottomSheet>>) =>
      view.rerender(<I18nProvider><BottomSheet {...props} {...changes} /></I18nProvider>),
  };
}

const count = () => document.querySelector('.sheet-count');
/** What a screen reader is told of the dock as it changes. */
const said = () => document.querySelector('.dock-said');
const chipNames = () => within(screen.getByRole('group', { name: 'Filter scooters by provider' }))
  .getAllByRole('button').map(chip => chip.getAttribute('aria-label'));

beforeEach(() => {
  localStorage.clear();
  vi.stubGlobal('ResizeObserver', class {
    observe() {}
    disconnect() {}
  });
});

describe('BottomSheet', () => {
  it('counts the scooters on this map, or nearby when the origin is in view', () => {
    renderSheet();
    expect(count()).toHaveTextContent(/^5\s*scooters on this map$/);
  });

  it('says nearby when your location or the searched place is on screen', () => {
    renderSheet({ dock: dock({ originInViewport: true }) });
    expect(count()).toHaveTextContent(/^5\s*scooters nearby$/);
  });

  it('uses the singular for one scooter', () => {
    renderSheet({ dock: dock({ count: 1, originInViewport: true, providerCounts: { lime: 1 } }) });
    expect(count()).toHaveTextContent(/^1\s*scooter nearby$/);
  });

  it('counts nothing in the singular in French', async () => {
    localStorage.setItem('scooters-locale', 'fr');
    const empty = { count: 0, originInViewport: true, providerCounts: {} };
    const sheet = renderSheet({ dock: dock(empty) });
    await vi.waitFor(() => expect(count()).toHaveTextContent(/^0\s*trottinette à proximité$/));
    sheet.update({ dock: dock({ ...empty, count: 2, providerCounts: { lime: 2 } }) });
    expect(count()).toHaveTextContent(/^2\s*trottinettes à proximité$/);
  });

  it('keeps the plural for nothing in English', () => {
    renderSheet({ dock: dock({ count: 0, providerCounts: {} }) });
    expect(count()).toHaveTextContent(/^0\s*scooters on this map$/);
  });

  describe('the nearest scooter', () => {
    const nearby = { originInViewport: true, nearest: { provider: 'lime', distanceM: 91, place: null } };

    it('leads the dock when the walk starts on screen, and opens its card', () => {
      const sheet = renderSheet({ dock: dock(nearby) });

      const lead = screen.getByRole('button', { name: 'Nearest scooter: Lime, 91 m away, 2 min on foot. Show details.' });
      expect(lead.querySelector('.dock-lead-figure')).toHaveTextContent(/^91m$/);
      expect(lead).toHaveTextContent('to the nearest scooter');
      expect(lead.querySelector('.dock-lead-detail')).toHaveTextContent(/^Lime, 2 min on foot$/);
      fireEvent.click(lead);
      expect(sheet.onSelectNearest).toHaveBeenCalledOnce();
    });

    it('leaves the count to "All" and to a screen reader, and does not say "Live"', async () => {
      renderSheet({ dock: dock(nearby) });

      expect(count()).toHaveClass('sr-only');
      await waitFor(() => expect(said()).toHaveTextContent('5 scooters nearby'));
      expect(count()).toHaveTextContent(/^5\s*scooters nearby$/);
      expect(screen.getByRole('button', { name: 'All providers, 5. Show all.' })).toHaveTextContent(/^All\s*5$/);
      expect(screen.queryByText('Live')).not.toBeInTheDocument();
    });

    it('still says what is not as it should be', () => {
      renderSheet({ dock: dock({ ...nearby, lastUpdated: NOW - 4 * 60_000 }) });

      expect(screen.getByRole('button', { name: /^Nearest scooter: Lime/ })).toBeVisible();
      expect(screen.getByText('Updated 4 min ago')).toBeVisible();
    });

    it('says which place the walk starts from', () => {
      renderSheet({ dock: dock({ ...nearby, nearest: { provider: 'bolt', distanceM: 1_420, place: 'Zürich HB' } }) });

      const lead = screen.getByRole('button', {
        name: 'Nearest scooter to Zürich HB: Bolt, 1.4 km away, 18 min on foot. Show details.',
      });
      expect(lead.querySelector('.dock-lead-figure')).toHaveTextContent(/^1\.4km$/);
      expect(lead.querySelector('.dock-lead-detail')).toHaveTextContent(/^Bolt, 18 min from Zürich HB$/);
    });

    it.each([
      ['de', 'Nächster Scooter: Lime, 91 m entfernt, 2 Min. zu Fuss. Details anzeigen.', 'bis zum nächsten Scooter', 'Lime, 2 Min. zu Fuss'],
      // French writes the narrow no-break space before a unit, as ICU and the apps do.
      ['fr', 'Trottinette la plus proche\u00a0: Lime, à 91\u202Fm, 2 min à pied. Afficher les détails.', 'Trottinette la plus proche', 'Lime, 2 min à pied'],
      ['it', 'Monopattino più vicino: Lime, a 91 m, 2 min a piedi. Mostra i dettagli.', 'al monopattino più vicino', 'Lime, 2 min a piedi'],
    ])('is written in %s', async (locale, name, label, detail) => {
      localStorage.setItem('scooters-locale', locale);
      renderSheet({ dock: dock(nearby) });

      const lead = await screen.findByRole('button', { name });
      expect(lead.querySelector('.dock-lead-label')).toHaveTextContent(label);
      expect(lead.querySelector('.dock-lead-detail')).toHaveTextContent(detail);
    });

    it('is not there when the walk starts off screen: the count is', () => {
      renderSheet({ dock: dock({ nearest: nearby.nearest }) });

      expect(document.querySelector('.dock-lead')).toBeNull();
      expect(count()).not.toHaveClass('sr-only');
    });
  });

  it('says it is finding scooters on the first load, without a count, status or chips', () => {
    renderSheet({ dock: dock({ hasData: false, loading: 'load', meta: null, lastUpdated: null }) });

    expect(count()).toHaveTextContent(/^Finding scooters…$/);
    expect(count()?.querySelector('.mini-spinner')).toBeInTheDocument();
    expect(document.querySelector('.sheet-sub')).not.toBeInTheDocument();
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
  });

  it('waits for scooter data while the first load has failed', () => {
    renderSheet({ dock: dock({ hasData: false, failure: 'offline', meta: null, lastUpdated: null }) });

    expect(count()).toHaveTextContent(/^Waiting for scooter data$/);
    expect(count()?.querySelector('.mini-spinner')).not.toBeInTheDocument();
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
  });

  it('marks fresh data as live with a green dot', () => {
    renderSheet();

    expect(screen.getByText('Live')).toBeVisible();
    expect(document.querySelector('.freshness-dot')).toBeInTheDocument();
    expect(screen.queryByText(/Filters active/)).not.toBeInTheDocument();
  });

  it('says how old older data is', () => {
    renderSheet({ dock: dock({ lastUpdated: NOW - 4 * 60_000 }) });

    expect(screen.getByText('Updated 4 min ago')).toBeVisible();
    expect(document.querySelector('.freshness-dot')).not.toBeInTheDocument();
  });

  it('says that data is delayed and which time it shows', () => {
    renderSheet({ dock: dock({ meta: meta({ stale: true }), lastUpdated: LATE }) });

    expect(screen.getByText(`Data delayed · showing ${SHOWING_LATE}`)).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
  });

  it('describes city totals and invites a tap on a city', () => {
    renderSheet({ dock: dock({
      count: 4952,
      meta: meta({ overview: true, mode: 'clusters', zoom: 8 }),
      lastUpdated: NOW - 40 * 60_000,
      providerCounts: { voi: 1479, bird: 826 },
    }) });

    // The thousands separator of the locale, whichever apostrophe the runtime uses.
    expect(count()).toHaveTextContent(/^4[’']952\s*scooters on this map$/);
    expect(screen.getByText('City totals · refreshed hourly')).toBeVisible();
    expect(screen.queryByText(/min ago/)).not.toBeInTheDocument();
    expect(screen.getByText('Tap a city to see its scooters.')).toBeVisible();
  });

  it('reports a failed refresh in the status line and offers to try again', () => {
    const props = renderSheet({ dock: dock({ failure: 'timeout' }) });

    const status = screen.getByText(`Couldn’t refresh · showing ${SHOWING}`);
    expect(status.closest('[role="status"]')).toBeInTheDocument();
    expect(status.closest('.sheet-sub')).toHaveClass('sheet-sub-warning');
    // The scooters stay as they are.
    expect(count()).toHaveTextContent(/^5\s*scooters on this map$/);
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(props.onRetry).toHaveBeenCalledOnce();
  });

  it('says so when the refresh failed because the device is offline', () => {
    renderSheet({ dock: dock({ failure: 'offline', loading: 'refresh' }) });

    expect(screen.getByText(`You’re offline · showing ${SHOWING}`)).toBeVisible();
    expect(screen.getByRole('button', { name: 'Try again' })).toHaveAttribute('aria-busy', 'true');
  });

  it('names a provider that is not sharing data, calmly, and draws its chip dashed after All', () => {
    renderSheet({ dock: dock({ meta: meta({ partial: true, failedSources: ['national:bird_zurich'] }) }) });

    const notice = screen.getByText('No data from Bird right now.');
    expect(notice.closest('[role="status"]')).toHaveClass('dock-notes');
    const chip = screen.getByRole('button', { name: 'Bird: no data right now' });
    expect(chip).toHaveClass('chip-down');
    expect(chip).not.toHaveClass('chip-selected');
    expect(chip.querySelector('.chip-warning')).toBeInTheDocument();
    expect(chip.querySelector('.chip-count')).not.toBeInTheDocument();
    expect(chipNames().slice(0, 2)).toEqual(['All providers, 5. Show all.', 'Bird: no data right now']);
  });

  it('lists the other notices one line each', () => {
    renderSheet({ dock: dock({
      representedCount: 2000,
      meta: meta({ failedSources: ['hopp', 'national:bird_zurich'], truncated: true, totalVehicles: 5412, parkingStatus: 'stale' }),
    }) });

    const notes = [...document.querySelectorAll('.dock-notes .dock-note')].map(note => note.textContent);
    expect(notes).toEqual([
      'No data from Bird or Hopp right now.',
      expect.stringMatching(/^Showing 2[’']000 of 5[’']412 — zoom in to see all$/),
      'Parking bays may be out of date',
    ]);
  });

  it('tells of a night ban with a moon, not a warning', () => {
    const night = Date.parse('2026-10-12T22:30:00Z');
    renderSheet({ dock: dock({ viewportCenter: [59.9139, 10.7522], curfews: RENTAL_CURFEWS, now: night, lastUpdated: night - 30_000 }) });

    const until = formatClockTime(Date.parse('2026-10-13T03:00:00Z'), 'en', undefined, 'Europe/Oslo');
    const note = screen.getByText(`Night ban in Oslo: no scooter rentals until ${until}`).closest('.dock-note');
    expect(note).toHaveClass('dock-note-calm');
    expect(note?.closest('[role="status"]')).toHaveClass('dock-notes');
  });

  it('orders the provider chips by their count, most first', () => {
    renderSheet({ dock: dock({ providerCounts: { bolt: 2, lime: 7, voi: 6, hopp: 4 }, count: 19 }) });

    expect(chipNames()).toEqual([
      'All providers, 19. Show all.',
      'Lime, 7. Shown.',
      'Voi, 6. Shown.',
      'Hopp, 4. Shown.',
      'Bolt, 2. Shown.',
      'Bird, 0. Shown.',
      'Dott, 0. Shown.',
      'PubliBike / Velospot, 0. Shown.',
    ]);
  });

  it('names one faded scooter of a provider in the singular, and more in the plural', async () => {
    localStorage.setItem('scooters-locale', 'it');
    const faded = (fadedCount: number, updating = false) =>
      dock({ fadedCounts: { lime: fadedCount }, lastSeenProviders: { lime: { seenAt: UPDATED, updating } } });
    const sheet = renderSheet({ dock: faded(1) });
    const lime = () => screen.getByRole('button', { name: /^Lime,/ }).getAttribute('aria-label');
    await vi.waitFor(() => expect(lime()).toMatch(/\. 1 con posizione sbiadita, rilevata \S+ alle [^,]+\.$/));
    sheet.update({ dock: faded(1, true) });
    expect(lime()).toMatch(/\. 1 con posizione sbiadita, rilevata \S+ alle .+, in aggiornamento\.$/);
    sheet.update({ dock: faded(2) });
    expect(lime()).toMatch(/\. 2 con posizione sbiadita, rilevata \S+ alle [^,]+\.$/);
  });

  it('names 21 faded scooters in the singular in Icelandic, and 11 in the plural', async () => {
    localStorage.setItem('scooters-locale', 'is');
    const faded = (fadedCount: number) =>
      dock({ fadedCounts: { lime: fadedCount }, lastSeenProviders: { lime: { seenAt: UPDATED, updating: false } } });
    const sheet = renderSheet({ dock: faded(21) });
    const lime = () => screen.getByRole('button', { name: /^Lime,/ }).getAttribute('aria-label');
    await vi.waitFor(() => expect(lime()).toMatch(/\. 21 dauft tákn, staðan \S+ kl\. .+\.$/));
    sheet.update({ dock: faded(11) });
    expect(lime()).toMatch(/\. 11 dauf tákn, staðan \S+ kl\. .+\.$/);
  });

  it('only offers providers in the current area without changing the saved selection', () => {
    const enabledProviders = new Set(Object.keys(PROVIDERS));
    renderSheet({ dock: dock({ enabledProviders, viewportProviders: ['dott'], providerCounts: { dott: 3 }, count: 3 }) });

    expect(screen.getByRole('button', { name: /^Dott, 3/ })).toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^PubliBike/ })).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: /^Hopp,/ })).not.toBeInTheDocument();
    expect(enabledProviders.has('publibike')).toBe(true);
  });

  it('supports explicit All and individual provider toggles', () => {
    const props = renderSheet({ dock: dock({ enabledProviders: new Set(['lime']), count: 3 }) });

    expect(screen.getByRole('button', { name: 'Lime, 3. Shown.' })).toHaveClass('chip-selected');
    expect(screen.getByRole('button', { name: 'Bolt, 2. Hidden.' })).toHaveAttribute('aria-pressed', 'false');
    fireEvent.click(screen.getByRole('button', { name: /^All providers/ }));
    fireEvent.click(screen.getByRole('button', { name: /^Bolt,/ }));

    expect(props.onShowAllProviders).toHaveBeenCalledOnce();
    expect(props.onProviderToggle).toHaveBeenCalledWith('bolt');
  });

  it('says that a covered area is empty and what to do about it', () => {
    renderSheet({ dock: dock({ count: 0, providerCounts: {}, unfilteredCount: 0 }) });

    expect(count()).toHaveTextContent(/^0\s*scooters on this map$/);
    const hint = screen.getByText('No scooters here right now. Zoom out or move the map.');
    expect(hint.closest('.dock-hint')).toBeInTheDocument();
    expect(hint.closest('[role="status"]')).toHaveClass('dock-hint-status');
    expect(screen.getByRole('group', { name: 'Filter scooters by provider' })).toBeVisible();
  });

  it('has the places of what it announces in the page before there is anything to say', () => {
    // A screen reader says what comes to stand in an announcing element that is already there.
    const sheet = renderSheet();
    const [status, notes, hint] = screen.getAllByRole('status');
    expect(status).toBeEmptyDOMElement();
    expect(notes).toHaveClass('dock-notes');
    expect(notes).toBeEmptyDOMElement();
    expect(hint).toHaveClass('dock-hint-status');
    expect(hint).toBeEmptyDOMElement();

    // A refresh fails, Bird stops sharing data: each line appears inside the place that was waiting.
    sheet.update({ dock: dock({ failure: 'timeout', meta: meta({ failedSources: ['national:bird_zurich'] }) }) });
    expect(screen.getAllByRole('status')).toEqual([status, notes, hint]);
    expect(status).toHaveTextContent(`Couldn’t refresh · showing ${SHOWING}`);
    expect(notes).toHaveTextContent('No data from Bird right now.');
    expect(hint).toBeEmptyDOMElement();

    // The area turns out to be empty.
    sheet.update({ dock: dock({ count: 0, providerCounts: {}, unfilteredCount: 0 }) });
    expect(screen.getAllByRole('status')).toEqual([status, notes, hint]);
    expect(hint).toHaveTextContent('No scooters here right now. Zoom out or move the map.');
    expect(notes).toBeEmptyDOMElement();
  });

  it('tells a screen reader of the count and of every card that takes its place, in one element that stays', () => {
    vi.useFakeTimers();
    try {
      const none = { count: 0, providerCounts: {}, unfilteredCount: 0 };
      const sheet = renderSheet({ dock: dock({ ...none, hasData: false, loading: 'load', meta: null }) });
      const line = said();
      const hold = () => act(() => { vi.advanceTimersByTime(300); });
      expect(line).toHaveAttribute('aria-live', 'polite');
      hold();
      expect(line).toHaveTextContent('Finding scooters…');

      sheet.update({ dock: dock() });
      hold();
      expect(line).toHaveTextContent('5 scooters on this map');
      sheet.update({ dock: dock({ ...none, viewportProviders: [], viewportCenter: [46.7741, 8.1558] }) });
      hold();
      expect(line).toHaveTextContent(/^No scooter data here yet\. ScootRadar covers \S+ cities in \d+ countries\.$/);
      sheet.update({ dock: dock({ ...none, enabledProviders: new Set(['lime']), unfilteredCount: 26 }) });
      hold();
      expect(line).toHaveTextContent('26 scooters hidden by your filters. Lime only');
      // "Show all" pressed: the count is told, though its place on the page is new.
      sheet.update({ dock: dock({ count: 26 }) });
      hold();
      expect(line).toHaveTextContent('26 scooters on this map');
      // The out-of-date card is an alert, which says itself.
      sheet.update({ dock: dock({ outOfDate: true, hasData: false, failure: 'offline', count: 0 }) });
      hold();
      expect(line).toBeEmptyDOMElement();
      expect(said()).toBe(line);
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not tell what is gone a moment later: the English a page opens in, or a zero before the card that explains it', () => {
    vi.useFakeTimers();
    try {
      const sheet = renderSheet({ dock: dock({ count: 0, providerCounts: {}, unfilteredCount: 0 }) });
      act(() => { vi.advanceTimersByTime(100); });
      expect(said()).toBeEmptyDOMElement();
      sheet.update({ dock: dock() });
      act(() => { vi.advanceTimersByTime(200); });
      expect(said()).toBeEmptyDOMElement();
      act(() => { vi.advanceTimersByTime(100); });
      expect(said()).toHaveTextContent('5 scooters on this map');
    } finally {
      vi.useRealTimers();
    }
  });

  it('leaves what it told out of the page a moment later, and does not tell it again when a card closes', () => {
    vi.useFakeTimers();
    try {
      const sheet = renderSheet();
      vi.advanceTimersByTime(300);
      expect(said()).toHaveTextContent('5 scooters on this map');
      vi.advanceTimersByTime(6_000);
      expect(said()).toBeEmptyDOMElement();

      // Under a card of the phone the dock keeps quiet, whatever a refresh brings.
      const selectedVehicle = { vehicle: lime, walk: null };
      sheet.update({ selectedVehicle, dock: dock({ count: 7 }) });
      vi.advanceTimersByTime(300);
      expect(said()).toBeEmptyDOMElement();
      sheet.update({ selectedVehicle: null });
      vi.advanceTimersByTime(300);
      expect(said()).toBeEmptyDOMElement();
      sheet.update({ selectedVehicle: null, dock: dock({ count: 7 }) });
      vi.advanceTimersByTime(300);
      expect(said()).toHaveTextContent('7 scooters on this map');
    } finally {
      vi.useRealTimers();
    }
  });

  it('does not announce the invitation to tap a city', () => {
    renderSheet({ dock: dock({ meta: meta({ overview: true, mode: 'clusters', zoom: 8 }), providerCounts: { lime: 5 } }) });

    const hint = screen.getByText('Tap a city to see its scooters.');
    expect(hint.closest('.dock-hint')).toBeInTheDocument();
    expect(hint.closest('[role="status"]')).toBeNull();
  });

  it('replaces count and chips with the out-of-date card, whose button tries again', () => {
    const props = renderSheet({ dock: dock({ outOfDate: true, hasData: false, failure: 'offline', count: 0 }) });

    expect(screen.getByRole('heading', { name: 'These positions are out of date' })).toBeVisible();
    expect(screen.getByRole('alert')).toHaveTextContent(`Last update ${SHOWING}. You’re offline. Check your connection.`);
    expect(count()).not.toBeInTheDocument();
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
    expect(screen.queryByRole('button', { name: 'Refresh' })).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
    expect(props.onRetry).toHaveBeenCalledOnce();
  });

  it('offers the closest cities where no provider operates', () => {
    const props = renderSheet({ dock: dock({
      count: 0, providerCounts: {}, unfilteredCount: 0, viewportProviders: [], viewportCenter: [46.7741, 8.1558],
    }) });

    expect(screen.getByRole('heading', { name: 'No scooter data here yet' })).toBeVisible();
    const cityTotal = new Intl.NumberFormat(formatLocale('en')).format(COVERED_CITY_TOTAL);
    expect(screen.getByText(`ScootRadar covers ${cityTotal} cities in ${COVERED_COUNTRY_TOTAL} countries.`)).toBeVisible();
    expect(count()).not.toBeInTheDocument();
    const cities = within(screen.getByRole('group', { name: 'Closest cities' })).getAllByRole('button');
    expect(cities).toHaveLength(3);
    expect(cities[0]).toHaveTextContent(/^Bern · 57 km$/);
    fireEvent.click(cities[0]);
    expect(props.onCitySelect).toHaveBeenCalledWith(expect.objectContaining({ city: 'Bern', id: 'ch:bern' }));
  });

  it('says how many scooters the filters hide and offers to show them or edit the filters', () => {
    const props = renderSheet({ dock: dock({
      count: 0, enabledProviders: new Set(['lime']), minRange: 6000, providerCounts: {}, unfilteredCount: 26,
    }) });

    expect(screen.getByRole('heading', { name: '26 scooters hidden by your filters' })).toBeVisible();
    expect(screen.getByText('Lime only · range 6 km or more')).toBeVisible();
    expect(count()).not.toBeInTheDocument();
    expect(screen.queryByRole('group')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Show all 26' }));
    expect(props.onResetFilters).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Edit filters' }));
    expect(props.onEditFilters).toHaveBeenCalledOnce();
  });

  it('does not invent a number when the hidden count is not known', () => {
    renderSheet({ dock: dock({ count: 0, minRange: 8000, providerCounts: {}, unfilteredCount: null }) });

    expect(screen.getByRole('heading', { name: 'No scooters match your filters here' })).toBeVisible();
    expect(screen.getByText('Range 8 km or more')).toBeVisible();
    expect(screen.getByRole('button', { name: 'Show all' })).toBeVisible();
  });

  it('does not say "Show all 1" for a single hidden scooter', () => {
    renderSheet({ dock: dock({ count: 0, minRange: 8000, providerCounts: {}, unfilteredCount: 1 }) });

    expect(screen.getByRole('heading', { name: '1 scooter hidden by your filters' })).toBeVisible();
    expect(screen.getByRole('button', { name: 'Show all' })).toBeVisible();
  });

  describe('in the words of what the map shows (bikes in beta)', () => {
    const nearby = { originInViewport: true, nearest: { provider: 'lime', distanceM: 91, place: null } };

    it('counts bikes, filters them by provider and names its controls for them', () => {
      renderSheet({ dock: dock({ vehicles: 'bike' }), vehicles: 'bike' });

      expect(count()).toHaveTextContent(/^5\s*bikes on this map$/);
      expect(screen.getByRole('region', { name: 'Bike search controls' })).toBeInTheDocument();
      expect(screen.getByRole('group', { name: 'Filter bikes by provider' })).toBeVisible();
    });

    it('leads with the nearest vehicle when both are shown', () => {
      renderSheet({ dock: dock({ ...nearby, vehicles: 'both' }), vehicles: 'both' });

      const lead = screen.getByRole('button', { name: 'Nearest vehicle: Lime, 91 m away, 2 min on foot. Show details.' });
      expect(lead).toHaveTextContent('to the nearest vehicle');
      expect(count()).toHaveTextContent(/^5\s*vehicles nearby$/);
    });

    it('says the nearest bike from a searched place', () => {
      renderSheet({
        dock: dock({ ...nearby, vehicles: 'bike', nearest: { provider: 'bolt', distanceM: 1_420, place: 'Zürich HB' } }),
        vehicles: 'bike',
      });

      expect(screen.getByRole('button', { name: 'Nearest bike to Zürich HB: Bolt, 1.4 km away, 18 min on foot. Show details.' }))
        .toHaveTextContent('to the nearest bike');
    });

    it('says what is hidden in their words', () => {
      renderSheet({ dock: dock({ vehicles: 'bike', count: 0, minRange: 0, enabledProviders: new Set(['bolt']), providerCounts: {}, unfilteredCount: 3 }), vehicles: 'bike' });

      expect(screen.getByText('3 bikes hidden by your filters')).toBeVisible();
    });

    it('opens the card of an e-bike as one, whatever is shown', () => {
      const props = renderSheet({ selectedVehicle: { vehicle: { ...lime, vehicle_type: 'ebike' }, walk: null }, vehicles: 'both' });

      expect(screen.getByRole('heading', { name: 'Lime E-bike' })).toBeVisible();
      fireEvent.click(screen.getByRole('button', { name: 'Close bike details' }));
      expect(props.onClearSelection).toHaveBeenCalledOnce();
    });
  });

  it('shows only the card while a scooter is selected', () => {
    const props = renderSheet({ selectedVehicle: { vehicle: lime, walk: null } });

    expect(screen.getByRole('heading', { name: 'Lime' })).toBeVisible();
    expect(count()).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Filter scooters by provider' })).not.toBeInTheDocument();
    expect(document.querySelector('.dock-issue')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close scooter details' }));
    expect(props.onClearSelection).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Turn on location to see walking time' }));
    expect(props.onLocate).toHaveBeenCalledOnce();
  });

  it('keeps a failed refresh in view above the card, with the same way to try again', () => {
    const props = renderSheet({
      ...data({ failure: 'unavailable' }),
      selectedVehicle: { vehicle: lime, walk: { distanceM: 126, place: null } },
    });

    // The line is announced; the button beside it is not part of what is read out.
    expect(cardIssue()).toHaveTextContent(new RegExp(`^Couldn’t refresh · showing ${SHOWING}$`));
    const issue = document.querySelector('.dock-issue') as HTMLElement;
    expect(issue).toContainElement(cardIssue());
    const retry = within(issue).getByRole('button', { name: 'Try again' });
    // The same pill as in the dock header.
    expect(retry).toHaveClass('dock-retry');
    fireEvent.click(retry);
    expect(props.onRetry).toHaveBeenCalledOnce();
    expect(screen.getByRole('heading', { name: 'Lime' })).toBeVisible();
  });

  it('keeps delayed data in view above the card, without a button', () => {
    renderSheet({
      ...data({ meta: meta({ stale: true }), lastUpdated: LATE }),
      selectedVehicle: { vehicle: lime, walk: null },
    });

    expect(cardIssue()).toHaveTextContent(`Data delayed · showing ${SHOWING_LATE}`);
    expect(within(document.querySelector('.dock-issue') as HTMLElement).queryByRole('button')).not.toBeInTheDocument();
  });

  it('has the place of the line above a card in the page while all is well, and says there what goes wrong', () => {
    const sheet = renderSheet({ selectedVehicle: { vehicle: lime, walk: null } });
    const place = cardIssue();
    expect(place).toBeEmptyDOMElement();
    expect(document.querySelector('.dock-issue')).not.toBeInTheDocument();

    sheet.update({ ...data({ failure: 'offline' }), selectedVehicle: { vehicle: lime, walk: null } });
    expect(cardIssue()).toBe(place);
    expect(place).toHaveTextContent(`You’re offline · showing ${SHOWING}`);
    expect(place.parentElement).toHaveClass('dock-issue');
  });

  it('shows only the card while a parking bay is selected', () => {
    const props = renderSheet({ selectedParking: { parking: bay, walk: { distanceM: 150, place: null } } });

    expect(screen.getByRole('heading', { name: 'Lime parking bay' })).toBeVisible();
    expect(document.querySelector('.card-title p')).toHaveTextContent(/^Bahnhofplatz · ≈2 min walk$/);
    expect(count()).not.toBeInTheDocument();
    expect(screen.queryByRole('group', { name: 'Filter scooters by provider' })).not.toBeInTheDocument();
    expect(document.querySelector('.dock-issue')).not.toBeInTheDocument();
    fireEvent.click(screen.getByRole('button', { name: 'Close parking details' }));
    expect(props.onClearSelection).toHaveBeenCalledOnce();
  });

  it('shows a selected bay instead of the card that says the filters hide every scooter', () => {
    renderSheet({
      ...data({ count: 0, minRange: 8000, providerCounts: {}, unfilteredCount: 26 }),
      selectedParking: { parking: bay, walk: null },
    });

    expect(screen.getByRole('heading', { name: 'Lime parking bay' })).toBeVisible();
    expect(screen.queryByRole('heading', { name: /hidden by your filters/ })).not.toBeInTheDocument();
  });

  it('keeps a failed refresh in view above the bay as well', () => {
    const props = renderSheet({
      ...data({ failure: 'offline' }),
      selectedParking: { parking: bay, walk: null },
    });

    expect(cardIssue()).toHaveTextContent(`You’re offline · showing ${SHOWING}`);
    const issue = document.querySelector('.dock-issue') as HTMLElement;
    fireEvent.click(within(issue).getByRole('button', { name: 'Try again' }));
    expect(props.onRetry).toHaveBeenCalledOnce();
    expect(screen.getByRole('heading', { name: 'Lime parking bay' })).toBeVisible();
  });

  it('moves the focus into the card when it opens, and back to the marker when it closes with the focus inside', () => {
    const marker = document.body.appendChild(document.createElement('button'));
    const other = document.body.appendChild(document.createElement('button'));
    const selectionAnchor = () => marker;
    marker.focus();
    const sheet = renderSheet({ selectionAnchor });
    expect(marker).toHaveFocus();

    // Named like the card beside a marker on a desktop, and announced when the focus arrives.
    sheet.update({ selectedVehicle: { vehicle: lime, walk: null } });
    const card = screen.getByRole('group', { name: 'Lime scooter' });
    expect(card).toHaveFocus();
    expect(within(card).getByRole('heading', { name: 'Lime' })).toBeVisible();

    // Closed from inside, with the close button: back to where the visitor was on the map.
    screen.getByRole('button', { name: 'Close scooter details' }).focus();
    sheet.update({ selectedVehicle: null });
    expect(marker).toHaveFocus();

    // A bay is named as a bay. Closed while the focus is elsewhere, the focus stays there.
    sheet.update({ selectedParking: { parking: bay, walk: null } });
    expect(screen.getByRole('group', { name: 'Lime parking bay' })).toHaveFocus();
    other.focus();
    sheet.update({ selectedParking: null });
    expect(other).toHaveFocus();
    marker.remove();
    other.remove();
  });

  it('gives the focus to the map when a card closes whose scooter has left it', () => {
    const map = document.body.appendChild(document.createElement('div'));
    map.className = 'map-container';
    map.tabIndex = 0;
    const sheet = renderSheet({ selectedVehicle: { vehicle: lime, walk: null }, selectionAnchor: () => null });
    expect(screen.getByRole('group', { name: 'Lime scooter' })).toHaveFocus();
    sheet.update({ selectedVehicle: null });
    expect(map).toHaveFocus();
    map.remove();
  });

  it('keeps the focus in the card when "Try again" above it leaves with the failure', () => {
    const selectedVehicle = { vehicle: lime, walk: null };
    const sheet = renderSheet({ ...data({ failure: 'offline' }), selectedVehicle });
    screen.getByRole('button', { name: 'Try again' }).focus();
    sheet.update({ ...data(), selectedVehicle });
    expect(screen.queryByRole('button', { name: 'Try again' })).not.toBeInTheDocument();
    expect(screen.getByRole('group', { name: 'Lime scooter' })).toHaveFocus();
  });

  it('does not take the focus again while the same card stays open', () => {
    const sheet = renderSheet({ selectedVehicle: { vehicle: lime, walk: null } });
    const close = screen.getByRole('button', { name: 'Close scooter details' });
    close.focus();
    // New data for the same scooter, a walking time that arrives: the card is drawn again.
    sheet.update({ selectedVehicle: { vehicle: { ...lime, battery: 81 }, walk: { distanceM: 80, place: null } } });
    expect(screen.getByRole('button', { name: 'Close scooter details' })).toHaveFocus();
  });

  it('makes the dock inert while searching', () => {
    renderSheet({ hidden: true });

    const sheet = document.querySelector('.sheet');
    expect(sheet).toHaveAttribute('inert');
    expect(sheet).toHaveAttribute('aria-hidden', 'true');
  });

  describe('on a desktop', () => {
    it('lists the providers one under the other, most scooters first, without "All"', () => {
      renderSheet({ desktop: true, dock: dock({ providerCounts: { bolt: 2, lime: 7, voi: 6, hopp: 4 }, count: 19 }) });

      expect(screen.getByRole('group', { name: 'Filter scooters by provider' })).toHaveClass('legend');
      expect(chipNames()).toEqual([
        'Lime, 7. Shown.',
        'Voi, 6. Shown.',
        'Hopp, 4. Shown.',
        'Bolt, 2. Shown.',
        'Bird, 0. Shown.',
        'Dott, 0. Shown.',
        'PubliBike / Velospot, 0. Shown.',
      ]);
      const lime = screen.getByRole('button', { name: 'Lime, 7. Shown.' });
      expect(lime.querySelector('.legend-name')).toHaveTextContent('Lime');
      expect(lime.querySelector('.legend-count')).toHaveTextContent('7');
      expect(lime.querySelector('.legend-check svg')).toBeInTheDocument();
      // The count and the status stay above the legend.
      expect(count()).toHaveTextContent(/^19\s*scooters on this map$/);
      expect(screen.getByText('Live')).toBeVisible();
    });

    it('says one faded scooter was seen in the singular under its count, and how many there are beside the count of those shown', async () => {
      localStorage.setItem('scooters-locale', 'fr');
      const faded = (count: number, fadedCount: number) => dock({ providerCounts: { lime: count }, count,
        fadedCounts: { lime: fadedCount }, lastSeenProviders: { lime: { seenAt: UPDATED, updating: false } } });
      const sheet = renderSheet({ desktop: true, dock: faded(0, 1) });
      const lime = () => screen.getByRole('button', { name: /^Lime,/ });
      await vi.waitFor(() => expect(lime().querySelector('.legend-faded')).toHaveTextContent(/^position de \S+ à /));
      expect(lime().querySelector('.legend-count')).toHaveTextContent('1');
      // Beside the 5 shown, "position de …" alone would seem to say when those were seen.
      sheet.update({ desktop: true, dock: faded(5, 1) });
      expect(lime().querySelector('.legend-count')).toHaveTextContent('5');
      expect(lime().querySelector('.legend-faded')).toHaveTextContent(/^1 en pâle, position de \S+ à .*[^.]$/);
      sheet.update({ desktop: true, dock: faded(0, 2) });
      expect(lime().querySelector('.legend-faded')).toHaveTextContent(/^positions de \S+ à /);
    });

    it('marks a row as shown with a check and toggles a provider like its chip', () => {
      const props = renderSheet({ desktop: true, dock: dock({ enabledProviders: new Set(['lime']), count: 3 }) });

      const lime = screen.getByRole('button', { name: 'Lime, 3. Shown.' });
      const bolt = screen.getByRole('button', { name: 'Bolt, 2. Hidden.' });
      expect(lime).toHaveAttribute('aria-pressed', 'true');
      expect(lime.querySelector('.legend-check svg')).toBeInTheDocument();
      expect(bolt).toHaveAttribute('aria-pressed', 'false');
      expect(bolt.querySelector('.legend-check svg')).not.toBeInTheDocument();
      // A hidden provider keeps its count: it says what switching it on would add.
      expect(bolt.querySelector('.legend-count')).toHaveTextContent('2');

      fireEvent.click(bolt);
      expect(props.onProviderToggle).toHaveBeenCalledWith('bolt');
      expect(props.onShowAllProviders).not.toHaveBeenCalled();
    });

    it('puts a provider that is not sharing data first, with a warning in place of its count and no check', () => {
      renderSheet({ desktop: true, dock: dock({ meta: meta({ partial: true, failedSources: ['national:bird_zurich'] }) }) });

      expect(screen.getByText('No data from Bird right now.')).toBeVisible();
      expect(chipNames()[0]).toBe('Bird: no data right now');
      const bird = screen.getByRole('button', { name: 'Bird: no data right now' });
      expect(bird).toHaveClass('legend-down');
      expect(bird.querySelector('.chip-warning')).toBeInTheDocument();
      expect(bird.querySelector('.legend-count')).not.toBeInTheDocument();
      expect(bird.querySelector('.legend-check svg')).not.toBeInTheDocument();
    });

    it('keeps the count, the status and the providers while a scooter or a bay is selected', () => {
      // Their card opens beside the marker, so the dock has nothing to replace.
      renderSheet({ desktop: true, selectedVehicle: { vehicle: lime, walk: null } });

      expect(count()).toHaveTextContent(/^5\s*scooters on this map$/);
      expect(screen.getByRole('group', { name: 'Filter scooters by provider' })).toBeInTheDocument();
      expect(document.querySelector('.dock-card')).not.toBeInTheDocument();
      expect(screen.queryByRole('button', { name: 'Close scooter details' })).not.toBeInTheDocument();
    });

    it('keeps a failed refresh in its status line while a bay is selected, with Try again', () => {
      const props = renderSheet({
        desktop: true,
        ...data({ failure: 'unavailable' }),
        selectedParking: { parking: bay, walk: null },
      });

      expect(screen.getByText(`Couldn’t refresh · showing ${SHOWING}`)).toBeVisible();
      expect(document.querySelector('.dock-issue')).not.toBeInTheDocument();
      expect(document.querySelector('.dock-card')).not.toBeInTheDocument();
      fireEvent.click(screen.getByRole('button', { name: 'Try again' }));
      expect(props.onRetry).toHaveBeenCalledOnce();
    });

    it('still replaces the count with the card that explains why there is nothing to show', () => {
      renderSheet({ desktop: true, dock: dock({ outOfDate: true, failure: 'offline' }) });

      expect(count()).not.toBeInTheDocument();
      expect(screen.queryByRole('group')).not.toBeInTheDocument();
      expect(screen.getByRole('heading', { name: 'These positions are out of date' })).toBeVisible();
    });
  });

  describe('a provider ScootRadar no longer shows', () => {
    const drammen = { count: 0, representedCount: 0, unfilteredCount: 0, viewportProviders: [], providerCounts: {},
      providersInView: new Set<string>(), unsupportedProviders: ['ryde'], viewportCenter: [59.7439, 10.2045] as [number, number] };

    it('greys its chip last, with an info icon and no count, and explains it when tapped instead of filtering', () => {
      const onUnsupportedInfo = vi.fn();
      const props = renderSheet({ dock: dock({ unsupportedProviders: ['ryde'] }), onUnsupportedInfo });

      expect(chipNames().at(-1)).toBe('Ryde: no longer shown here');
      const ryde = screen.getByRole('button', { name: 'Ryde: no longer shown here' });
      expect(ryde).toHaveClass('chip-unsupported');
      expect(ryde).not.toHaveAttribute('aria-pressed');
      expect(ryde).toHaveAttribute('aria-haspopup', 'dialog');
      expect(ryde.querySelector('.chip-info')).toBeInTheDocument();
      expect(ryde.querySelector('.chip-count')).not.toBeInTheDocument();
      // The chip says it: no notice beside providers that are shown.
      expect(screen.queryByText('ScootRadar no longer shows Ryde here.')).not.toBeInTheDocument();

      fireEvent.click(ryde);
      expect(onUnsupportedInfo).toHaveBeenCalledWith({ provider: 'ryde', name: 'Ryde', notYet: false });
      expect(props.onProviderToggle).not.toHaveBeenCalled();
    });

    it('says why the map is empty where it alone runs, with no card of a place outside coverage', () => {
      renderSheet({ dock: dock(drammen) });

      expect(count()).toHaveTextContent(/^0\s*scooters on this map$/);
      expect(screen.getByText('ScootRadar no longer shows Ryde here.').closest('.dock-note')).toHaveClass('dock-note-calm');
      expect(screen.queryByRole('heading', { name: /outside/i })).not.toBeInTheDocument();
      expect(document.querySelector('.dock-card')).not.toBeInTheDocument();
      expect(chipNames()).toEqual(['All providers, 0. Show all.', 'Ryde: no longer shown here']);
    });

    it('lists it last in the desktop legend, greyed with its note, and explains it when clicked', () => {
      const onUnsupportedInfo = vi.fn();
      renderSheet({ desktop: true, dock: dock({ unsupportedProviders: ['ryde'] }), onUnsupportedInfo });

      const ryde = screen.getByRole('button', { name: 'Ryde: no longer shown here' });
      expect(ryde).toHaveClass('legend-unsupported');
      expect(ryde).toHaveTextContent('RydeNo longer shown here');
      expect(ryde.querySelector('.legend-check')).not.toBeInTheDocument();
      fireEvent.click(ryde);
      expect(onUnsupportedInfo).toHaveBeenCalledWith({ provider: 'ryde', name: 'Ryde', notYet: false });
    });
  });

  describe('a brand ScootRadar doesn’t show yet', () => {
    const trott = { id: 'trott', name: 'Trott’' };

    it('greys its chip after those no longer shown, by its own name, and explains it when tapped', () => {
      const onUnsupportedInfo = vi.fn();
      const props = renderSheet({ dock: dock({ unsupportedProviders: ['ryde'], notYetBrands: [trott] }), onUnsupportedInfo });

      expect(chipNames().slice(-2)).toEqual(['Ryde: no longer shown here', 'Trott’: not on ScootRadar yet']);
      const chip = screen.getByRole('button', { name: 'Trott’: not on ScootRadar yet' });
      expect(chip).toHaveClass('chip-unsupported');
      expect(chip).toHaveAttribute('aria-haspopup', 'dialog');
      expect(chip.querySelector('.chip-count')).not.toBeInTheDocument();
      expect(screen.queryByText('ScootRadar doesn’t show Trott’ here yet.')).not.toBeInTheDocument();

      fireEvent.click(chip);
      expect(onUnsupportedInfo).toHaveBeenCalledWith({ provider: 'trott', name: 'Trott’', notYet: true });
      expect(props.onProviderToggle).not.toHaveBeenCalled();
    });

    it('says why the map is empty where it alone runs, with no card of a place outside coverage', () => {
      renderSheet({ dock: dock({ count: 0, representedCount: 0, unfilteredCount: 0, viewportProviders: [], providerCounts: {},
        providersInView: new Set<string>(), notYetBrands: [trott], viewportCenter: [46.6193, 7.0569] }) });

      expect(count()).toHaveTextContent(/^0\s*scooters on this map$/);
      expect(screen.getByText('ScootRadar doesn’t show Trott’ here yet.').closest('.dock-note')).toHaveClass('dock-note-calm');
      expect(document.querySelector('.dock-card')).not.toBeInTheDocument();
      expect(chipNames()).toEqual(['All providers, 0. Show all.', 'Trott’: not on ScootRadar yet']);
    });

    it('lists it in the desktop legend with its note', () => {
      renderSheet({ desktop: true, dock: dock({ notYetBrands: [trott] }) });

      const chip = screen.getByRole('button', { name: 'Trott’: not on ScootRadar yet' });
      expect(chip).toHaveClass('legend-unsupported');
      expect(chip).toHaveTextContent('Trott’Not on ScootRadar yet');
    });
  });

  describe('a provider gone from here or on a seasonal break', () => {
    const zurich = { south: 47.36, west: 8.52, north: 47.39, east: 8.56 };
    const away = providersAway({ answered: zurich, view: zurich, departed: [{ provider: 'bird', city: 'Zürich', left: '2026-12-07' }],
      onBreak: [{ provider: 'spin', city: 'Zürich', back: '2027-03-15' }], present: new Set() });

    it('greys its chip with a waving hand or a snowman in place of a count, and explains it when tapped', () => {
      const onUnsupportedInfo = vi.fn();
      const props = renderSheet({ dock: dock({ awayProviders: away, unsupportedProviders: ['ryde'] }), onUnsupportedInfo });

      expect(chipNames().slice(-3)).toEqual(['Bird: left this area', 'Spin: on a seasonal break', 'Ryde: no longer shown here']);
      const bird = screen.getByRole('button', { name: 'Bird: left this area' });
      expect(bird).toHaveClass('chip-unsupported');
      expect(bird).toHaveAttribute('aria-haspopup', 'dialog');
      expect(bird.querySelector('.chip-away')).toHaveTextContent('👋');
      expect(bird.querySelector('.chip-info')).not.toBeInTheDocument();
      expect(bird.querySelector('.chip-count')).not.toBeInTheDocument();
      expect(screen.getByRole('button', { name: 'Spin: on a seasonal break' }).querySelector('.chip-away')).toHaveTextContent('☃️');
      // The chip says it: no notice beside providers that are shown.
      expect(screen.queryByText('Bird has left Zürich.')).not.toBeInTheDocument();

      fireEvent.click(bird);
      expect(onUnsupportedInfo).toHaveBeenCalledWith({ provider: 'bird', name: 'Bird', notYet: false, away: away[0] });
      expect(props.onProviderToggle).not.toHaveBeenCalled();
    });

    it('says it has left where it alone ran', () => {
      renderSheet({ dock: dock({ count: 0, representedCount: 0, unfilteredCount: 0, viewportProviders: [], providerCounts: {},
        providersInView: new Set<string>(), awayProviders: away.slice(0, 1) }) });

      expect(count()).toHaveTextContent(/^0\s*scooters on this map$/);
      expect(screen.getByText('Bird has left Zürich.').closest('.dock-note')).toHaveClass('dock-note-calm');
      expect(document.querySelector('.dock-card')).not.toBeInTheDocument();
      expect(chipNames()).toEqual(['All providers, 0. Show all.', 'Bird: left this area']);
    });

    it('lists it in the desktop legend with its note', () => {
      const onUnsupportedInfo = vi.fn();
      renderSheet({ desktop: true, dock: dock({ awayProviders: away }), onUnsupportedInfo });

      const bird = screen.getByRole('button', { name: 'Bird: left this area' });
      expect(bird).toHaveClass('legend-unsupported');
      expect(bird).toHaveTextContent('BirdLeft this area👋');
      expect(screen.getByRole('button', { name: 'Spin: on a seasonal break' })).toHaveTextContent('SpinOn a seasonal break☃️');
      fireEvent.click(bird);
      expect(onUnsupportedInfo).toHaveBeenCalledWith({ provider: 'bird', name: 'Bird', notYet: false, away: away[0] });
    });
  });
});
