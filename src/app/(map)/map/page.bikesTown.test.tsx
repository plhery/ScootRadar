// @vitest-environment jsdom
// The map in a town of bikes alone, with Scooters chosen.
import { useEffect } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { MapBounds } from '@/lib/types';
import Home from './page';
import { isPointCovered } from '@/lib/catalogCoverage';
import { loadCatalogCoverage, resetCatalogCoverage } from '@/lib/useCatalogCoverage';
import { I18nProvider } from '@/lib/i18n';
import { recentPlace } from '@/lib/places';

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));
const viewport = vi.hoisted(() => ({ bounds: { south: 48.85, west: 2.33, north: 48.87, east: 2.36 } }));
vi.mock('@/lib/startPlace', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/startPlace')>(), deviceTimeZone: () => 'UTC',
}));
vi.mock('@/components/MapWrapper', () => ({ default: function MapStub({ onViewportChange }: { onViewportChange: (bounds: MapBounds, zoom: number) => void }) {
  useEffect(() => onViewportChange(viewport.bounds, 14), [onViewportChange]);
  return null;
} }));
vi.mock('@/components/ControlSheet', () => ({ default: ({ onVehiclesChange }: { onVehiclesChange: (mode: string) => void }) =>
  <button onClick={() => onVehiclesChange('bike')}>Choose bike</button> }));
vi.mock('@/components/MapCredits', () => ({ default: () => null }));

// The catalogs are a chunk of their own, loaded after the first answer (useCatalogCoverage.ts).
const catalogsIn = () => act(async () => { await loadCatalogCoverage(); });
const coverageHeld = vi.hoisted(() => ({ until: Promise.resolve() as Promise<void> }));
vi.mock('@/lib/unsupportedProviders', async importOriginal => { await coverageHeld.until; return importOriginal(); });
const settle = (ms = 500) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
beforeEach(() => {
  vi.useFakeTimers();
  recentPlace.forget();
  resetCatalogCoverage();
  localStorage.clear();
  window.history.replaceState(null, '', '/map');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-FR']);
  vi.stubGlobal('fetch', vi.fn(async (input: string, init?: RequestInit) => {
    if (input === '/api/geocode') {
      const { bikes } = JSON.parse(String(init?.body));
      // As the route: covered by the scooters' areas, and by the bikes' when asked for.
      return Response.json([{ lat: 48.8566, lng: 2.3522, title: 'Paris', subtitle: 'France', display_name: 'Paris, France',
        covered: isPointCovered(48.8566, 2.3522, new Set(bikes ? ['scooter', 'bike'] as const : ['scooter'] as const)) }]);
    }
    return Response.json({ vehicles: [], clusters: [], providers: {}, parking: [], meta: { generatedAt: new Date().toISOString(),
      expiresAt: new Date(Date.now() + 120_000).toISOString(), parkingExpiresAt: new Date(Date.now() + 60_000).toISOString(), mode: 'vehicles',
      zoom: 14, partial: false, stale: false, failedSources: [], sources: {}, totalVehicles: 0, truncated: false } });
  }));
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

async function searchParis() {
  render(<I18nProvider><Home /></I18nProvider>);
  await settle();
  await act(async () => { fireEvent.click(document.querySelector('.bar-button')!); });
  await act(async () => { fireEvent.change(screen.getByRole('combobox'), { target: { value: 'Paris' } }); });
  await settle();
  await act(async () => { fireEvent.click(screen.getByRole('option', { name: /Paris/ })); });
  await settle();
}
const bar = () => document.querySelector('.bar-button')!.textContent;

const card = () => screen.queryAllByRole('heading').map(heading => heading.textContent);
// The first test: the catalogs' modules are read once per file.
it('does not say Paris has no data, with cities elsewhere, before the catalogs are in', async () => {
  let release = () => {};
  coverageHeld.until = new Promise<void>(resolve => { release = resolve; });
  render(<I18nProvider><Home /></I18nProvider>);
  await settle();
  const before = card();
  const finding = document.querySelector('.sheet')!.textContent!.includes('Finding');
  release();
  await catalogsIn();
  expect(card()).toContain('No scooters here, but bikes');
  expect(before).not.toContain('No scooter data here yet');
  expect(finding).toBe(true);
});

it('does not promise scooters near Paris in the bar while the dock says there are none', async () => {
  await searchParis();
  await catalogsIn();
  expect(screen.getByRole('heading', { name: 'No scooters here, but bikes' })).toBeTruthy();
  expect(bar()).not.toContain('Scooters near this place');
});

it('hands the focus to the search bar when "Show bikes" leaves with its card', async () => {
  await searchParis();
  await catalogsIn();
  const show = screen.getByRole('button', { name: 'Show bikes' });
  show.focus();
  await act(async () => { fireEvent.click(show); });
  await settle();
  expect(screen.queryByRole('button', { name: 'Show bikes' })).toBeNull();
  expect(document.querySelector('.bar-button')).toHaveFocus();
});

it('says bikes near this place with Bikes chosen', async () => {
  await searchParis();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Choose bike' })); });
  await settle();
  expect(bar()).toContain('Bikes near this place');
});

