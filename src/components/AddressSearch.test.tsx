// @vitest-environment jsdom

import { act, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, describe, expect, it, vi } from 'vitest';
import AddressSearch from '@/components/AddressSearch';
import { COVERED_CITIES } from '@/lib/coveredCities';
import { I18nProvider } from '@/lib/i18n';
import type { Place } from '@/lib/places';
import { loadCities } from '@/lib/useCatalogCoverage';
import '@/test/languages';

// The device's time zone, whose country goes with a search without a map centre; UTC has none.
const device = vi.hoisted(() => ({ timeZone: 'UTC' as string | undefined }));
vi.mock('@/lib/startPlace', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/startPlace')>(),
  deviceTimeZone: () => device.timeZone,
}));

// The answer of /api/geocode to "Paradeplatz": the places with scooter data first.
const PARADEPLATZ = [
  { lat: 47.369, lng: 8.539, display_name: 'Paradeplatz (ZH) - Zürich', title: 'Paradeplatz', subtitle: 'Zürich ZH', covered: true },
  { lat: 47.3695, lng: 8.5389, display_name: 'Paradeplatz 2 8001 Zürich', title: 'Paradeplatz 2', subtitle: '8001 Zürich', covered: true },
  { lat: 46.7741, lng: 8.1558, display_name: 'Paradeplatz (OW) - Lungern', title: 'Paradeplatz', subtitle: 'Lungern OW', covered: false },
];
const lille: Place = { lat: 50.6292, lng: 3.0573, display_name: 'Lille, France', title: 'Lille', subtitle: 'France', covered: true };
const lungern: Place = { lat: 46.7741, lng: 8.1558, display_name: 'Lungern, OW', title: 'Lungern', subtitle: 'OW', covered: false };

function renderSearch(overrides: Partial<React.ComponentProps<typeof AddressSearch>> = {}) {
  const props = { onSelect: vi.fn(), onSelectRecent: vi.fn(), onForgetRecent: vi.fn(), onLocate: vi.fn(), onCancel: vi.fn() };
  render(
    <I18nProvider>
      <AddressSearch recentPlace={null} nearbyCities={[]} {...props} {...overrides} />
    </I18nProvider>
  );
  return { ...props, input: screen.getByRole('combobox', { name: 'City or address' }) };
}

const answer = (rows: unknown, status = 200) => vi.fn(async () => new Response(JSON.stringify(rows), { status }));

/** Types into the field and lets the search answer. */
async function type(input: HTMLElement, text: string) {
  fireEvent.change(input, { target: { value: text } });
  await act(async () => vi.advanceTimersByTimeAsync(350));
}

// The page asks for the cities, and the open search for the time zones, before the first answer: a script that loads
// here waits for no timer.
beforeAll(async () => { await Promise.all([loadCities(), import('@/lib/timeZoneCountry')]); });

beforeEach(() => {
  vi.useFakeTimers();
  device.timeZone = 'UTC';
  localStorage.setItem('scooters-locale', 'en');
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('with nothing typed', () => {
  it('starts on the empty field with Cancel beside it, and offers your location', () => {
    const { input, onLocate, onCancel } = renderSearch();

    expect(input).toHaveFocus();
    expect(input).toHaveValue('');
    expect(input).toHaveAttribute('aria-expanded', 'false');
    // Neither a title nor a shortcut to the filters.
    expect(screen.queryByRole('heading')).toBeNull();
    // Nothing to report yet; the place for it is there for screen readers.
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(screen.queryByRole('button', { name: 'Filters' })).toBeNull();
    // Nothing chosen before and no city to offer: no empty sections.
    expect(screen.queryByRole('button', { name: /^Recent/ })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Forget this place' })).toBeNull();
    expect(screen.queryByText('Cities with scooters')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull();

    fireEvent.click(screen.getByRole('button', { name: 'Use my location' }));
    expect(onLocate).toHaveBeenCalledOnce();
    fireEvent.click(screen.getByRole('button', { name: 'Cancel' }));
    expect(onCancel).toHaveBeenCalledOnce();
  });

  it('offers the place chosen last time, under your location, and chooses it again', () => {
    const { input, onSelect, onSelectRecent } = renderSearch({ recentPlace: lille });

    const buttons = screen.getAllByRole('button');
    const row = screen.getByRole('button', { name: 'Recent, Lille, France' });
    expect(buttons.indexOf(row)).toBe(buttons.indexOf(screen.getByRole('button', { name: 'Use my location' })) + 1);
    // One place, no heading over it.
    expect(screen.queryByText('Recent')).toBeNull();
    expect(within(row).getByText('Lille')).toBeVisible();
    expect(within(row).getByText('France')).toBeVisible();
    expect(within(row).queryByText('No data')).toBeNull();

    fireEvent.click(row);
    expect(onSelectRecent).toHaveBeenCalledExactlyOnceWith(lille);
    expect(onSelect).not.toHaveBeenCalled();
    expect(input).toHaveFocus();
  });

  it('says so when the place chosen last time has no scooter data', () => {
    renderSearch({ recentPlace: lungern });

    const row = screen.getByRole('button', { name: 'Recent, Lungern, OW, No data' });
    expect(within(row).getByText('No data')).toBeVisible();
  });

  it('forgets the place chosen last time with its ✕, and keeps the keyboard in the field', () => {
    const { input, onForgetRecent, onSelectRecent } = renderSearch({ recentPlace: lille });

    const forget = screen.getByRole('button', { name: 'Forget this place' });
    // The ✕ is a button of its own, beside the place and not inside it.
    expect(screen.getByRole('button', { name: 'Recent, Lille, France' })).not.toContainElement(forget);
    expect(fireEvent.mouseDown(forget)).toBe(false);
    fireEvent.click(forget);
    expect(onForgetRecent).toHaveBeenCalledOnce();
    expect(onSelectRecent).not.toHaveBeenCalled();
    expect(input).toHaveFocus();
  });

  it('offers the cities with scooters as chips, and a chip chooses the city as a place', () => {
    const cities = COVERED_CITIES.filter(city => ['ch:zurich', 'fr:Lyon'].includes(city.id));
    const { onSelect } = renderSearch({ nearbyCities: cities });

    const chips = within(screen.getByRole('group', { name: 'Cities with scooters' })).getAllByRole('button');
    expect(chips.map(chip => chip.textContent)).toEqual(['Zürich', 'Lyon']);

    fireEvent.click(chips[1]);
    const lyon = cities[1];
    expect(onSelect).toHaveBeenCalledExactlyOnceWith({
      lat: lyon.center[0], lng: lyon.center[1], display_name: 'Lyon, France',
      title: 'Lyon', subtitle: 'France', covered: true, city: true,
    });
  });
});

describe('typing', () => {
  it('waits for two characters before it searches', async () => {
    const fetcher = answer(PARADEPLATZ);
    vi.stubGlobal('fetch', fetcher);
    const { input } = renderSearch({ recentPlace: lille });

    await type(input, ' P ');
    expect(fetcher).not.toHaveBeenCalled();
    expect(screen.getByRole('button', { name: 'Recent, Lille, France' })).toBeVisible();

    fireEvent.change(input, { target: { value: 'Pa' } });
    // Searching replaces the suggestions at once, before the request leaves.
    expect(screen.getByRole('status')).toHaveTextContent('Searching…');
    expect(screen.queryByRole('button', { name: 'Recent, Lille, France' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Forget this place' })).toBeNull();
    expect(screen.queryByRole('button', { name: 'Use my location' })).toBeNull();
    expect(fetcher).not.toHaveBeenCalled();
    await act(async () => vi.advanceTimersByTimeAsync(350));
    expect(fetcher).toHaveBeenCalledExactlyOnceWith('/api/geocode', expect.objectContaining({
      method: 'POST',
      body: JSON.stringify({ q: 'Pa', lang: 'en', bikes: true }),
      cache: 'no-store',
    }));
  });

  it('sends the centre of the map it was given, so that places near it come first', async () => {
    const fetcher = answer(PARADEPLATZ);
    vi.stubGlobal('fetch', fetcher);
    const { input } = renderSearch({ near: [48.86, 2.35] });

    await type(input, 'Rue de Rivoli 10');

    expect(fetcher).toHaveBeenCalledExactlyOnceWith('/api/geocode', expect.objectContaining({
      body: JSON.stringify({ q: 'Rue de Rivoli 10', lang: 'en', near: [48.86, 2.35], bikes: true }),
    }));
  });

  it('sends the country of the device’s time zone instead, without a centre, so that its places come first', async () => {
    const fetcher = answer(PARADEPLATZ);
    vi.stubGlobal('fetch', fetcher);
    device.timeZone = 'America/Chicago';
    const { input } = renderSearch();

    await type(input, 'Congress Ave');

    expect(fetcher).toHaveBeenLastCalledWith('/api/geocode', expect.objectContaining({
      body: JSON.stringify({ q: 'Congress Ave', lang: 'en', country: 'US', bikes: true }),
    }));
  });

  it('sends no country with a centre, which says more', async () => {
    const fetcher = answer(PARADEPLATZ);
    vi.stubGlobal('fetch', fetcher);
    device.timeZone = 'America/Chicago';
    const { input } = renderSearch({ near: [30.27, -97.74] });

    await type(input, 'Congress Ave');

    expect(fetcher).toHaveBeenLastCalledWith('/api/geocode', expect.objectContaining({
      body: JSON.stringify({ q: 'Congress Ave', lang: 'en', near: [30.27, -97.74], bikes: true }),
    }));
  });

  it('searches in the language the interface is shown in, and names a city’s country in it', async () => {
    localStorage.setItem('scooters-locale', 'de');
    const fetcher = answer(PARADEPLATZ);
    vi.stubGlobal('fetch', fetcher);
    const lyon = COVERED_CITIES.filter(city => city.id === 'fr:Lyon');
    const { input, onSelect } = renderSearch({ nearbyCities: lyon });
    // The stored language applies right after the first render.
    await act(async () => vi.advanceTimersByTimeAsync(0));
    expect(input).toHaveAccessibleName('Stadt oder Adresse');

    await type(input, 'Genf');
    expect(fetcher).toHaveBeenCalledExactlyOnceWith('/api/geocode', expect.objectContaining({
      body: JSON.stringify({ q: 'Genf', lang: 'de', bikes: true }),
    }));

    await type(input, '');
    fireEvent.click(within(screen.getByRole('group', { name: 'Städte mit Scootern' })).getByRole('button', { name: 'Lyon' }));
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({
      title: 'Lyon', subtitle: 'Frankreich', display_name: 'Lyon, Frankreich',
    }));
  });

  it('chooses a typed city with scooter data as the whole city, and an address as the address', async () => {
    const zurich = COVERED_CITIES.find(city => city.id === 'ch:zurich')!;
    // What /api/geocode answers for "Zürich", and for a street: the response does not tell them apart.
    vi.stubGlobal('fetch', answer([
      { lat: zurich.center[0], lng: zurich.center[1], display_name: 'Zürich, Switzerland', title: 'Zürich', subtitle: 'Switzerland', covered: true },
      PARADEPLATZ[1],
    ]));
    const { input, onSelect } = renderSearch();
    await type(input, 'Zürich');

    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSelect).toHaveBeenLastCalledWith(expect.objectContaining({ title: 'Zürich', city: true }));
    fireEvent.click(screen.getByRole('option', { name: 'Paradeplatz 2, 8001 Zürich' }));
    expect(onSelect.mock.calls[1][0]).not.toHaveProperty('city');
  });

  it('shows each place with a title and a second line, and tags the ones without scooter data', async () => {
    vi.stubGlobal('fetch', answer(PARADEPLATZ));
    const { input } = renderSearch();
    await type(input, 'Paradeplatz');

    const options = within(screen.getByRole('listbox', { name: 'Suggestions' })).getAllByRole('option');
    expect(options.map(option => option.getAttribute('aria-label'))).toEqual([
      'Paradeplatz, Zürich ZH', 'Paradeplatz 2, 8001 Zürich', 'Paradeplatz, Lungern OW, No data',
    ]);
    expect(within(options[1]).getByText('Paradeplatz 2')).toBeVisible();
    expect(within(options[1]).getByText('8001 Zürich')).toBeVisible();
    // Only the place no operator serves is tagged, and its symbol is neutral.
    expect(screen.getAllByText('No data')).toHaveLength(1);
    expect(within(options[2]).getByText('No data')).toBeVisible();
    expect(options[2].querySelector('.place-tile')).toHaveClass('place-tile-muted');
    expect(options[0].querySelector('.place-tile')).not.toHaveClass('place-tile-muted');
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    expect(input).toHaveAttribute('aria-expanded', 'true');
  });

  it('highlights the first place, and Enter chooses it', async () => {
    vi.stubGlobal('fetch', answer(PARADEPLATZ));
    const { input, onSelect } = renderSearch();
    await type(input, 'Paradeplatz');

    const options = screen.getAllByRole('option');
    expect(options.map(option => option.getAttribute('aria-selected'))).toEqual(['true', 'false', 'false']);
    expect(input).toHaveAttribute('aria-activedescendant', options[0].id);

    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(PARADEPLATZ[0]);
  });

  it('moves the highlight with the arrow keys, around both ends, and chooses with a tap as well', async () => {
    vi.stubGlobal('fetch', answer(PARADEPLATZ));
    const { input, onSelect } = renderSearch();
    await type(input, 'Paradeplatz');
    const selected = () => screen.getAllByRole('option').findIndex(option => option.getAttribute('aria-selected') === 'true');

    fireEvent.keyDown(input, { key: 'ArrowUp' });
    expect(selected()).toBe(2);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(selected()).toBe(0);
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    expect(selected()).toBe(1);
    expect(input).toHaveAttribute('aria-activedescendant', screen.getAllByRole('option')[1].id);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSelect).toHaveBeenLastCalledWith(PARADEPLATZ[1]);

    fireEvent.click(screen.getAllByRole('option')[2]);
    expect(onSelect).toHaveBeenLastCalledWith(PARADEPLATZ[2]);
  });

  it('splits the label itself when the answer has neither label nor coverage, and gives no "No data" tag it does not say', async () => {
    vi.stubGlobal('fetch', answer([
      { lat: 47.378, lng: 8.54, display_name: 'Zürich HB, Switzerland' },
      { lat: 46.7741, lng: 8.1558, display_name: 'Lungern, OW' },
    ]));
    const { input, onSelect } = renderSearch();
    await type(input, 'Zürich HB');

    const options = screen.getAllByRole('option');
    expect(options.map(option => option.getAttribute('aria-label'))).toEqual(['Zürich HB, Switzerland', 'Lungern, OW']);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledExactlyOnceWith({
      lat: 47.378, lng: 8.54, display_name: 'Zürich HB, Switzerland', title: 'Zürich HB', subtitle: 'Switzerland', covered: true,
    });
  });

  it('empties the field with the clear button and brings the suggestions back', async () => {
    vi.stubGlobal('fetch', answer(PARADEPLATZ));
    const { input, onSelect, onCancel } = renderSearch({ recentPlace: lille });
    await type(input, 'Paradeplatz');
    expect(screen.getAllByRole('option')).toHaveLength(3);

    fireEvent.click(screen.getByRole('button', { name: 'Clear search' }));
    expect(input).toHaveValue('');
    expect(input).toHaveFocus();
    expect(screen.queryByRole('option')).toBeNull();
    expect(screen.getByRole('button', { name: 'Recent, Lille, France' })).toBeVisible();
    expect(screen.queryByRole('button', { name: 'Clear search' })).toBeNull();
    // Only the text goes: the search stays open and no place is chosen or dropped.
    expect(onSelect).not.toHaveBeenCalled();
    expect(onCancel).not.toHaveBeenCalled();
  });
});

describe('when there is nothing to list', () => {
  it('says that no place was found and how to search abroad', async () => {
    vi.stubGlobal('fetch', answer([]));
    const { input, onSelect } = renderSearch();
    await type(input, 'Xyzzy');

    expect(screen.getByRole('status')).toHaveTextContent(/^No places found\.$/);
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();
    expect(input).toHaveAttribute('aria-expanded', 'false');
    // Enter has nothing to choose.
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSelect).not.toHaveBeenCalled();
  });

  it('searches the same text again when the browser is back online, if the search had failed', async () => {
    const lost = vi.fn(async () => { throw new TypeError('Failed to fetch'); });
    vi.stubGlobal('fetch', lost);
    const { input } = renderSearch();
    window.dispatchEvent(new Event('online'));
    await type(input, 'Paradeplatz');
    expect(lost).toHaveBeenCalledTimes(1);
    const fetched = answer(PARADEPLATZ);
    vi.stubGlobal('fetch', fetched);
    await act(async () => { window.dispatchEvent(new Event('online')); });
    expect(screen.getAllByRole('option')).toHaveLength(3);
    await act(async () => { window.dispatchEvent(new Event('online')); });
    expect(fetched).toHaveBeenCalledTimes(1);
  });

  it('says that the search is not available and searches again at once with Try again', async () => {
    const fetcher = vi.fn()
      .mockImplementationOnce(async () => new Response('{}', { status: 502 }))
      .mockImplementation(async () => Response.json(PARADEPLATZ));
    vi.stubGlobal('fetch', fetcher);
    const { input } = renderSearch();
    await type(input, 'Paradeplatz');

    expect(screen.getByRole('status')).toHaveTextContent(/^Search isn’t available right now\.$/);
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Try again' })); });
    // No pause before the second attempt, and the keyboard stays with the field.
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher).toHaveBeenLastCalledWith('/api/geocode', expect.objectContaining({
      body: JSON.stringify({ q: 'Paradeplatz', lang: 'en', bikes: true }),
    }));
    expect(input).toHaveFocus();
    expect(screen.getAllByRole('option')).toHaveLength(3);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
  });

  it('keeps the places found before in view when a search is refused for being one too many, and searches again later', async () => {
    const refused = (retryAfter?: string) => async () => new Response('{"error":"Too many address searches."}', {
      status: 429, headers: retryAfter ? { 'Retry-After': retryAfter } : {},
    });
    const fetcher = vi.fn()
      .mockImplementationOnce(async () => Response.json(PARADEPLATZ))
      .mockImplementationOnce(refused('5'))
      .mockImplementation(async () => Response.json([PARADEPLATZ[1]]));
    vi.stubGlobal('fetch', fetcher);
    const { input, onSelect } = renderSearch();
    await type(input, 'Parade');
    expect(screen.getAllByRole('option')).toHaveLength(3);

    // Typing with pauses reaches the limit: it is not a failure, and the places stay to be tapped.
    await type(input, 'Paradeplatz 2');
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(screen.getAllByRole('option')).toHaveLength(3);
    expect(screen.getByRole('status')).toHaveTextContent(/^Searching…$/);
    expect(screen.queryByText('Search isn’t available right now.')).toBeNull();
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();

    // The same text is searched again when the server said it may be.
    await act(async () => vi.advanceTimersByTimeAsync(4_999));
    expect(fetcher).toHaveBeenCalledTimes(2);
    await act(async () => vi.advanceTimersByTimeAsync(1));
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(fetcher).toHaveBeenLastCalledWith('/api/geocode', expect.objectContaining({
      body: JSON.stringify({ q: 'Paradeplatz 2', lang: 'en', bikes: true }),
    }));
    expect(screen.getAllByRole('option').map(option => option.getAttribute('aria-label'))).toEqual(['Paradeplatz 2, 8001 Zürich']);
    expect(screen.getByRole('status')).toBeEmptyDOMElement();
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(PARADEPLATZ[1]);
  });

  it('chooses nothing found for another text with Enter while a search refused for being one too many waits', async () => {
    const bern = { lat: 46.948, lng: 7.4474, display_name: 'Bern', title: 'Bern', subtitle: 'Switzerland', covered: true };
    const fetcher = vi.fn()
      .mockImplementationOnce(async () => Response.json(PARADEPLATZ))
      .mockImplementationOnce(async () => new Response('{}', { status: 429, headers: { 'Retry-After': '5' } }))
      .mockImplementation(async () => Response.json([bern]));
    vi.stubGlobal('fetch', fetcher);
    const { input, onSelect } = renderSearch();
    await type(input, 'Paradeplatz');

    // Another place pasted over it, whose search is refused: Zürich's places are not Bern's.
    await type(input, 'Bern');
    expect(screen.getAllByRole('option')).toHaveLength(3);
    expect(screen.getAllByRole('option').map(option => option.getAttribute('aria-selected'))).toEqual(['false', 'false', 'false']);
    expect(input).not.toHaveAttribute('aria-activedescendant');
    fireEvent.keyDown(input, { key: 'ArrowDown' });
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSelect).not.toHaveBeenCalled();

    await act(async () => vi.advanceTimersByTimeAsync(5_000));
    expect(screen.getAllByRole('option').map(option => option.getAttribute('aria-selected'))).toEqual(['true']);
    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(expect.objectContaining({ title: 'Bern', lat: bern.lat }));
  });

  it('leaves Enter and the arrow keys to an input method while it composes a word, and searches what the field holds after a pause', async () => {
    const fetcher = answer(PARADEPLATZ);
    vi.stubGlobal('fetch', fetcher);
    const { input, onSelect } = renderSearch();
    await type(input, 'Parade');
    expect(fetcher).toHaveBeenCalledOnce();

    // The keys of a composition are not the search's: the browser marks them, and they are left to it.
    expect(fireEvent.keyDown(input, { key: 'ArrowDown', isComposing: true })).toBe(true);
    expect(fireEvent.keyDown(input, { key: 'Enter', isComposing: true })).toBe(true);
    expect(onSelect).not.toHaveBeenCalled();

    // Korean composes each syllable until the next key: after a pause, the field is searched with the one being composed.
    fireEvent.compositionStart(input);
    await type(input, 'Parade 서울');
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(fetcher).toHaveBeenLastCalledWith('/api/geocode', expect.objectContaining({
      body: JSON.stringify({ q: 'Parade 서울', lang: 'en', bikes: true }),
    }));
    // The Enter that commits it chooses no place, nor Safari's, which comes after the end with key code 229.
    expect(fireEvent.keyDown(input, { key: 'Enter', isComposing: true })).toBe(true);
    fireEvent.compositionEnd(input);
    expect(fireEvent.keyDown(input, { key: 'Enter', keyCode: 229 })).toBe(true);
    expect(onSelect).not.toHaveBeenCalled();

    fireEvent.keyDown(input, { key: 'Enter' });
    expect(onSelect).toHaveBeenCalledExactlyOnceWith(PARADEPLATZ[0]);
  });

  it('goes on searching when the first search is refused, and drops the wait when the text changes', async () => {
    const fetcher = vi.fn()
      .mockImplementationOnce(async () => new Response('{}', { status: 429 }))
      .mockImplementationOnce(async () => new Response('{}', { status: 429, headers: { 'Retry-After': '60' } }))
      .mockImplementation(async () => Response.json(PARADEPLATZ));
    vi.stubGlobal('fetch', fetcher);
    const { input } = renderSearch();
    await type(input, 'Parade');
    // Nothing was found before: the search is still on its way, not unavailable.
    expect(screen.getByRole('status')).toHaveTextContent(/^Searching…$/);
    expect(screen.queryByRole('button', { name: 'Try again' })).toBeNull();

    // Ten seconds when the server does not say how long.
    await act(async () => vi.advanceTimersByTimeAsync(10_000));
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(screen.getByRole('status')).toHaveTextContent(/^Searching…$/);

    // New text is searched after the usual pause; the wait for the old text is over.
    await type(input, 'Paradeplatz');
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(screen.getAllByRole('option')).toHaveLength(3);
    await act(async () => vi.advanceTimersByTimeAsync(120_000));
    expect(fetcher).toHaveBeenCalledTimes(3);
  });

  it('gives up on a search that stalls, and searches again when the text changes', async () => {
    const fetcher = vi.fn().mockImplementationOnce((_url: unknown, init: RequestInit) => new Promise((_resolve, reject) => {
      init.signal!.addEventListener('abort', () => reject(init.signal!.reason));
    })).mockImplementation(async () => Response.json([{ lat: 47.378, lng: 8.54, display_name: 'Zurich' }]));
    vi.stubGlobal('fetch', fetcher);
    const { input } = renderSearch();

    fireEvent.change(input, { target: { value: 'Zur' } });
    await act(async () => vi.advanceTimersByTimeAsync(12_349));
    expect(screen.getByRole('status')).toHaveTextContent('Searching…');
    await act(async () => vi.advanceTimersByTimeAsync(1));
    expect(screen.getByRole('status')).toHaveTextContent('Search isn’t available right now.');

    await type(input, 'Zurich');
    expect(screen.getByRole('option', { name: 'Zurich' })).toBeVisible();
  });

  it('ignores the answer to a text that has since changed', async () => {
    let release: (response: Response) => void = () => {};
    const fetcher = vi.fn()
      .mockImplementationOnce(() => new Promise<Response>(resolve => { release = resolve; }))
      .mockImplementation(async () => Response.json([PARADEPLATZ[1]]));
    vi.stubGlobal('fetch', fetcher);
    const { input } = renderSearch();
    await type(input, 'Parade');
    await type(input, 'Paradeplatz 2');
    expect(screen.getAllByRole('option')).toHaveLength(1);

    // The first answer arrives late: it must not replace what the field now asks for.
    await act(async () => { release(Response.json(PARADEPLATZ)); await vi.advanceTimersByTimeAsync(0); });
    expect(screen.getAllByRole('option').map(option => option.getAttribute('aria-label'))).toEqual(['Paradeplatz 2, 8001 Zürich']);
  });
});
