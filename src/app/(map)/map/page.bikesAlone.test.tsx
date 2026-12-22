// @vitest-environment jsdom
// With Bikes alone chosen, the map lists the apps that rent bikes in the town, with their parking bays, whatever their
// feeds hold at the moment (Desk [796], docs/bikes-beta.md, "Bikes alone").
import { useEffect } from 'react';
import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { track as sendEvent } from '@/lib/analytics';
import type { MapBounds, ParkingLocation, ScooterResponse, Vehicle } from '@/lib/types';
import Home from './page';
import { I18nProvider } from '@/lib/i18n';
import { recentPlace } from '@/lib/places';
import { loadCatalogCoverage } from '@/lib/useCatalogCoverage';

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));
const track = vi.mocked(sendEvent);
const OSLO: MapBounds = { south: 59.905, west: 10.735, north: 59.921, east: 10.769 };
const BERLIN: MapBounds = { south: 52.512, west: 13.39, north: 52.528, east: 13.42 };
const BERGEN: MapBounds = { south: 60.384, west: 5.308, north: 60.4, east: 5.338 };
const view = vi.hoisted(() => ({ bounds: { south: 0, west: 0, north: 0, east: 0 }, zoom: 16 }));
vi.mock('@/lib/startPlace', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/startPlace')>(), deviceTimeZone: () => 'UTC',
}));
vi.mock('@/components/MapWrapper', () => ({ default: function MapStub({ onViewportChange, parking, zones }: {
  onViewportChange: (bounds: MapBounds, zoom: number) => void; parking: ParkingLocation[]; zones: { provider: string }[];
}) {
  useEffect(() => onViewportChange(view.bounds, view.zoom), [onViewportChange]);
  return <><span data-testid="bays">{parking.map(bay => bay.provider).sort().join(' ')}</span>
    <span data-testid="zones">{zones.map(zone => zone.provider).sort().join(' ')}</span></>;
} }));
vi.mock('@/components/SearchIsland', () => ({ default: () => null }));
vi.mock('@/components/ControlSheet', () => ({ default: ({ onVehiclesChange, providerGroups }: {
  onVehiclesChange: (mode: string) => void; providerGroups: { kind: string; providers: readonly string[] }[];
}) => <>{['scooter', 'bike', 'both'].map(mode => <button key={mode} onClick={() => onVehiclesChange(mode)}>Choose {mode}</button>)}
  <span data-testid="lists">{providerGroups.map(group => `${group.kind}: ${[...group.providers].sort().join(' ')}`).join('; ')}</span></> }));
vi.mock('@/components/MapCredits', () => ({ default: () => null }));

/** The server: vehicles of the kinds asked for, and of every app a bay and a zone in the middle of the view. */
function serve(vehicles: Vehicle[], apps: string[], lastSeen: Vehicle[] = []) {
  const { bounds } = view, lat = (bounds.south + bounds.north) / 2, lng = (bounds.west + bounds.east) / 2;
  vi.stubGlobal('fetch', vi.fn(async (input: string) => {
    if (String(input).startsWith('/api/zones')) {
      return Response.json({ zones: apps.map(provider => ({ id: `${provider}-zone`, provider, kind: 'noRide',
        polygons: [[[[lat, lng], [lat + 0.001, lng], [lat, lng + 0.001]]]] })), meta: {} });
    }
    const kinds = (new URL(input, 'https://scootradar.test').searchParams.get('vehicles') ?? 'scooter').split(',');
    const asked = (list: Vehicle[]) => list.filter(vehicle => kinds.includes(vehicle.vehicle_type ? 'bike' : 'scooter'))
      .map(vehicle => ({ ...vehicle, lat, lng }));
    const answer: ScooterResponse = { vehicles: asked(vehicles), clusters: [], providers: {}, lastSeen: { vehicles: asked(lastSeen), clusters: [] },
      parking: apps.map(provider => ({ id: `${provider}-bay`, provider, lat, lng, name: 'Bay', mandatory: true })),
      meta: { generatedAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 120_000).toISOString(),
        parkingExpiresAt: new Date(Date.now() + 60_000).toISOString(), mode: 'vehicles', zoom: view.zoom, partial: false, stale: false,
        failedSources: [], sources: {}, totalVehicles: asked(vehicles).length, truncated: false } };
    return Response.json(answer);
  }));
}
const at = (provider: string, id: string, more: Partial<Vehicle> = {}): Vehicle => ({ provider, vehicle_id: id, lat: 0, lng: 0,
  battery: 80, range_m: null, distance_m: null, deep_link: null, ...more });
const bike = (provider: string, id: string) => at(provider, id, { vehicle_type: 'ebike' });
const settle = (ms = 600) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const choose = async (mode: string) => { await act(async () => { fireEvent.click(screen.getByRole('button', { name: `Choose ${mode}` })); }); await settle(); };
/** The map open on the view with its first answer and the catalogs in. */
async function open(vehicles?: string) {
  if (vehicles) localStorage.setItem('scooters-params', JSON.stringify({ vehicles }));
  render(<I18nProvider><Home /></I18nProvider>);
  await settle();
  await act(async () => { await loadCatalogCoverage(); });
  await settle();
}
const lists = () => screen.getByTestId('lists').textContent;
const bays = () => screen.getByTestId('bays').textContent;
const zones = () => screen.getByTestId('zones').textContent;
const chips = () => [...document.querySelectorAll('.sheet button[aria-pressed]')].map(chip => chip.getAttribute('aria-label') ?? chip.textContent);
const counted = () => track.mock.calls.filter(([event]) => event === 'bikes_only_view').map(([, data]) => data);

beforeEach(() => {
  vi.useFakeTimers();
  recentPlace.forget();
  localStorage.clear();
  track.mockClear();
  Object.assign(view, { bounds: OSLO, zoom: 16 });
  window.history.replaceState(null, '', '/map');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-NO']);
});
afterEach(() => { cleanup(); vi.useRealTimers(); vi.unstubAllGlobals(); });

const OSLO_APPS = ['bolt', 'oslo_bysykkel', 'ryde', 'voi'];

it('leaves out the apps without bikes in Oslo, and their bays, with Bikes alone', async () => {
  serve([at('voi', 'v'), at('ryde', 'r'), bike('oslo_bysykkel', 'o')], OSLO_APPS);
  await open('bike');
  expect(lists()).toBe('bike: oslo_bysykkel');
  expect(chips().join()).toMatch(/Oslo Bysykkel/);
  expect(chips().join()).not.toMatch(/Voi|Bolt|Ryde/);
  expect(bays()).toBe('oslo_bysykkel');
  // The no-riding and slow zones stay, whoever's they are.
  expect(zones()).toBe(OSLO_APPS.join(' '));
});

it('changes nothing with Scooters or Both', async () => {
  serve([at('voi', 'v'), at('ryde', 'r'), bike('oslo_bysykkel', 'o')], OSLO_APPS);
  await open();
  expect(lists()).toBe('scooter: bolt ryde voi');
  expect(bays()).toBe(OSLO_APPS.join(' '));
  await choose('both');
  expect(lists()).toBe('scooter: bolt ryde voi; bike: oslo_bysykkel');
  expect(bays()).toBe(OSLO_APPS.join(' '));
  expect(counted()).toEqual([]);
  // And back from Bikes alone.
  await choose('bike');
  expect(bays()).toBe('oslo_bysykkel');
  await choose('scooter');
  expect(lists()).toBe('scooter: bolt ryde voi');
  expect(bays()).toBe(OSLO_APPS.join(' '));
});

it('keeps an app that rents bikes in the town, and its bays, while its feed lists none', async () => {
  view.bounds = BERLIN;
  serve([at('voi', 'v'), at('dott', 'd')], ['bolt', 'dott', 'lime', 'voi']);
  await open('bike');
  // Dott rents scooters alone in Berlin.
  expect(lists()).toBe('bike: bolt callabike lime nextbike voi');
  expect(bays()).toBe('bolt lime voi');
});

it('lists an app with a bike in view, a faded one too, whatever the catalogs say', async () => {
  serve([bike('voi', 'v')], OSLO_APPS, [bike('ryde', 'r')]);
  await open('bike');
  expect(lists()).toBe('bike: oslo_bysykkel ryde voi');
  expect(bays()).toBe('oslo_bysykkel ryde voi');
});

it('says a town of scooters alone has no bikes, rather than no data', async () => {
  view.bounds = BERGEN;
  serve([at('ryde', 'r')], ['lime', 'ryde']);
  await open('bike');
  expect(lists()).toBe('bike: ');
  expect(bays()).toBe('');
  expect(document.querySelector('.sheet')!.textContent).toContain('0bikes on this mapLiveNo bikes here right now.');
});

it('counts each time Bikes alone is chosen over a town, with the apps it hides', async () => {
  serve([bike('oslo_bysykkel', 'o')], OSLO_APPS);
  await open('bike');
  expect(counted()).toEqual([{ count: 3 }]);
  await choose('scooter');
  await choose('bike');
  expect(counted()).toEqual([{ count: 3 }, { count: 3 }]);
});

it('does not count the city totals, zoomed out', async () => {
  view.zoom = 9;
  serve([bike('oslo_bysykkel', 'o')], OSLO_APPS);
  await open('bike');
  expect(counted()).toEqual([]);
});
