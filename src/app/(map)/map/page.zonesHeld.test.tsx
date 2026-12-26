// @vitest-environment jsdom
// "Zones not known here" only where the map holds no zones of the place: zoomed in on a street of Bochum without one,
// the line said so of a town whose no-parking areas the map had just drawn.
import { useEffect } from 'react';
import { act, cleanup, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { MapBounds, ScooterResponse } from '@/lib/types';
import Home from './page';
import { cityZones, loadCityZones } from '@/lib/cityZones';
import { I18nProvider } from '@/lib/i18n';
import { recentPlace } from '@/lib/places';
import { loadRuleCatalogs, resetRuleCatalogs } from '@/lib/useRuleCatalogs';
import { ZONE_CITIES } from '@/lib/zoneCityCatalog';

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));
/** A street in the east of Bochum, and one in Bergen's outskirts, which none of the city's zones is near. */
const BOCHUM: MapBounds = { south: 51.489, west: 7.305, north: 51.4915, east: 7.308 };
const BERGEN: MapBounds = { south: 60.309, west: 5.259, north: 60.311, east: 5.261 };
const view = vi.hoisted(() => ({ bounds: { south: 0, west: 0, north: 0, east: 0 }, zoom: 17 }));
vi.mock('@/lib/startPlace', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/startPlace')>(), deviceTimeZone: () => 'UTC',
}));
vi.mock('@/components/MapWrapper', () => ({ default: function MapStub({ onViewportChange }: {
  onViewportChange: (bounds: MapBounds, zoom: number) => void;
}) {
  useEffect(() => onViewportChange(view.bounds, view.zoom), [onViewportChange]);
  return null;
} }));
vi.mock('@/components/SearchIsland', () => ({ default: () => null }));
vi.mock('@/components/ControlSheet', () => ({ default: () => null }));
vi.mock('@/components/MapCredits', () => ({ default: () => null }));

/** The server: no scooter, and no zone in the area asked for, with what it says of it. */
function serve(meta: { near?: string[]; pending?: boolean; unavailable?: boolean }) {
  vi.stubGlobal('fetch', vi.fn(async (input: string) => {
    if (String(input).startsWith('/api/zones')) return Response.json({ zones: [], meta });
    const answer: ScooterResponse = { vehicles: [], clusters: [], providers: {}, parking: [],
      meta: { generatedAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 120_000).toISOString(),
        parkingExpiresAt: new Date(Date.now() + 60_000).toISOString(), mode: 'vehicles', zoom: view.zoom, partial: false, stale: false,
        failedSources: [], sources: {}, totalVehicles: 0, truncated: false } };
    return Response.json(answer);
  }));
}
async function open(bounds: MapBounds) {
  view.bounds = bounds;
  render(<I18nProvider><Home /></I18nProvider>);
  await act(async () => { await vi.advanceTimersByTimeAsync(1200); });
}
const legend = () => screen.queryByRole('group', { name: 'Zones' })?.textContent ?? null;

beforeEach(() => {
  vi.useFakeTimers();
  recentPlace.forget();
  localStorage.clear();
  window.history.replaceState(null, '', '/map');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-GB']);
});
afterEach(() => { cleanup(); resetRuleCatalogs(); vi.useRealTimers(); vi.unstubAllGlobals(); });

it('says they are not known where none are held, by an operator near or a city', async () => {
  serve({});
  await open(BOCHUM);
  expect(legend()).toBe('Zones not known here');
});

it('says nothing where an operator shown has zones near, though none in view', async () => {
  serve({ near: ['dott', 'voi'] });
  await open(BOCHUM);
  expect(legend()).toBeNull();
});

it('says they are not known where only an operator left out has zones near', async () => {
  localStorage.setItem('scooters-providers-off', JSON.stringify(['dott']));
  serve({ near: ['dott'] });
  await open(BOCHUM);
  expect(legend()).toBe('Zones not known here');
});

it('says still that the zones near are on their way or unavailable', async () => {
  serve({ near: ['dott'], pending: true });
  await open(BOCHUM);
  expect(legend()).toBe('No ridingNo parkingSlow');
  cleanup();
  serve({ near: ['dott'], unavailable: true });
  await open(BOCHUM);
  expect(legend()).toBe('Zones unavailable right now');
});

it('says nothing in a city whose own zones are loaded, though none in view', async () => {
  serve({});
  await open(BERGEN);
  const bergen = ZONE_CITIES.find(city => city.id === 'bergen')!;
  await act(async () => { await loadRuleCatalogs(); await loadCityZones(bergen); });
  await vi.waitFor(() => expect(cityZones.get().some(zone => zone.source === bergen.source)).toBe(true));
  await act(async () => { await vi.advanceTimersByTimeAsync(100); });
  expect(legend()).toBeNull();
});
