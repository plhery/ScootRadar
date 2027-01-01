// @vitest-environment jsdom
// The map with bikes beside scooters: the filters per type, a station's card and a walk, whatever vehicles are chosen.
import { useEffect } from 'react';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { BikeStation, MapBounds, ParkingLocation, ScooterResponse, Vehicle } from '@/lib/types';
import { PROVIDERS } from '@/lib/types';
import Home from './page';
import { I18nProvider } from '@/lib/i18n';
import { recentPlace } from '@/lib/places';
import { loadCatalogCoverage } from '@/lib/useCatalogCoverage';

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));
const viewport = vi.hoisted(() => ({ bounds: { south: 47.36, west: 8.52, north: 47.39, east: 8.57 }, zoom: 16 }));
vi.mock('@/lib/startPlace', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/startPlace')>(), deviceTimeZone: () => 'UTC',
}));
vi.mock('@/components/MapWrapper', () => ({ default: function MapStub({
  onViewportChange, onVehicleSelect, vehicles, popover, walk, stations = [], selectedStationId, onStationSelect, markerLookupRef,
}: {
  markerLookupRef: { current: ((vehicleKey: string | null, parkingId: string | null, stationId?: string | null) => HTMLElement | null) | null };
  stations?: BikeStation[]; selectedStationId?: string | null; onStationSelect?: (station: BikeStation) => void;
  popover: { label: string; content: React.ReactNode } | null;
  onViewportChange: (bounds: MapBounds, zoom: number) => void; onVehicleSelect: (vehicle: Vehicle) => void;
  vehicles: Vehicle[]; parking: ParkingLocation[];
  walk: { phase: string } | null;
}) {
  useEffect(() => onViewportChange(viewport.bounds, viewport.zoom), [onViewportChange]);
  useEffect(() => { markerLookupRef.current = () => null; }, [markerLookupRef]);
  return <><span data-testid="drawn">{vehicles.map(vehicle => vehicle.vehicle_id).sort().join(' ')}</span>
    <span data-testid="route">{walk ? walk.phase : 'none'}</span>
    {popover && <div role="dialog" aria-label={popover.label}>{popover.content}</div>}
    {vehicles.map(vehicle => <button key={vehicle.vehicle_id} onClick={() => onVehicleSelect(vehicle)}>Marker {vehicle.vehicle_id}</button>)}
    {stations.map(station => <button key={station.id} aria-pressed={station.id === selectedStationId} onClick={() => onStationSelect?.(station)}>Station {station.id}</button>)}</>;
} }));
vi.mock('@/components/SearchIsland', () => ({ default: () => null }));
vi.mock('@/components/ControlSheet', () => ({ default: ({ onVehiclesChange, onProviderToggle }: {
  onVehiclesChange: (mode: string) => void; onProviderToggle: (provider: string, kind: 'scooter' | 'bike') => void;
}) => <>
  {['scooter', 'bike', 'both'].map(mode => <button key={mode} onClick={() => onVehiclesChange(mode)}>Choose {mode}</button>)}
  <button onClick={() => onProviderToggle('publibike', 'bike')}>PubliBike bikes in the filters</button>
  <button onClick={() => onProviderToggle('voi', 'scooter')}>Voi scooters in the filters</button></> }));
vi.mock('@/components/MapCredits', () => ({ default: () => null }));

const at = (provider: string, id: string, more: Partial<Vehicle> = {}): Vehicle => ({ provider, vehicle_id: id, lat: 47.377, lng: 8.542,
  battery: 80, range_m: null, distance_m: null, deep_link: null, ...more });
const bike = (provider: string, id: string, more: Partial<Vehicle> = {}) => at(provider, id, { vehicle_type: 'ebike', ...more });
function data(vehicles: Vehicle[], more: Partial<ScooterResponse> = {}, meta: Partial<ScooterResponse['meta']> = {}): ScooterResponse {
  const generatedAt = new Date().toISOString();
  return { vehicles, clusters: [], providers: {}, parking: [], ...more,
    meta: { generatedAt, expiresAt: new Date(Date.now() + 120_000).toISOString(), parkingExpiresAt: new Date(Date.now() + 60_000).toISOString(),
      mode: 'vehicles', zoom: 16, partial: false, stale: false, failedSources: [], sources: {}, totalVehicles: vehicles.length, truncated: false,
      ...meta } };
}
/** The server: the kinds asked for, as the cache answers `vehicles=`. */
function serve(answer: () => ScooterResponse) {
  vi.stubGlobal('fetch', vi.fn(async (input: string, init?: RequestInit) => {
    if (input === '/api/walk') {
      const { from, to } = JSON.parse(String(init?.body));
      return Response.json({ path: [from, [to[0], from[1]], to], distanceM: 400 });
    }
    const kinds = (new URL(input, 'https://scootradar.test').searchParams.get('vehicles') ?? 'scooter').split(',');
    const body = answer();
    return Response.json({ ...body, vehicles: body.vehicles.filter(vehicle => kinds.includes(vehicle.vehicle_type ? 'bike' : 'scooter')) });
  }));
}
const settle = (ms = 400) => act(async () => { await vi.advanceTimersByTimeAsync(ms); });
const open = async () => { render(<I18nProvider><Home /></I18nProvider>); await settle(); };
const press = async (name: string | RegExp) => { await act(async () => { fireEvent.click(screen.getByRole('button', { name })); }); await settle(); };
const drawn = () => screen.getByTestId('drawn').textContent;
const saved = (key: string) => JSON.parse(localStorage.getItem(key) ?? 'null');
function stubDesktop() {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(min-width: 900px) and (pointer: fine)',
    addEventListener() {}, removeEventListener() {} }));
}

beforeEach(() => {
  vi.useFakeTimers();
  recentPlace.forget();
  localStorage.clear();
  viewport.zoom = 16;
  window.history.replaceState(null, '', '/map');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-CH']);
});
afterEach(() => {
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'geolocation');
});

const allOffBut = (...on: string[]) => JSON.stringify(Object.keys(PROVIDERS).filter(provider => !on.includes(provider)).sort());

it('shows the hidden bikes on "Show all" with Bikes chosen', async () => {
  localStorage.setItem('scooters-params', JSON.stringify({ vehicles: 'bike' }));
  localStorage.setItem('scooters-bike-providers-off', allOffBut('hopp'));
  serve(() => data([bike('publibike', 'pb-1'), bike('publibike', 'pb-2'), at('lime', 'scooter-1')]));
  await open();
  expect(screen.getByRole('heading', { name: '2 bikes hidden by your filters' })).toBeVisible();
  await press(/^Show all/);
  expect(drawn()).toBe('pb-1 pb-2');
});

it('shows the hidden scooters on "Show all" with Scooters chosen', async () => {
  localStorage.setItem('scooters-providers-off', allOffBut('hopp'));
  serve(() => data([bike('publibike', 'pb-1'), at('lime', 'scooter-1')]));
  await open();
  expect(screen.getByRole('heading', { name: '1 scooter hidden by your filters' })).toBeVisible();
  await press(/^Show all/);
  expect(drawn()).toBe('scooter-1');
});

const swiss = () => data([at('publibike', 'pb-scooter'), bike('publibike', 'pb-bike'), at('voi', 'voi-1'), at('lime', 'lime-1')]);

it('leaves another provider\'s bikes off when a chip is tapped with Both', async () => {
  localStorage.setItem('scooters-params', JSON.stringify({ vehicles: 'scooter,bike' }));
  serve(swiss);
  await open();
  await press('PubliBike bikes in the filters');
  expect(drawn()).toBe('lime-1 pb-scooter voi-1');
  expect(saved('scooters-bike-providers-off')).toEqual(['publibike']);
  // Voi off, by its chip in the dock.
  await press(/^Voi, /);
  expect(drawn()).toBe('lime-1 pb-scooter');
  expect(saved('scooters-bike-providers-off')).toEqual(['publibike', 'voi']);
});

it('turns off a chip\'s own provider alone when scooters and bikes have the same ticks', async () => {
  localStorage.setItem('scooters-params', JSON.stringify({ vehicles: 'scooter,bike' }));
  localStorage.setItem('scooters-providers-off', JSON.stringify(['lime']));
  localStorage.setItem('scooters-bike-providers-off', JSON.stringify(['lime']));
  serve(swiss);
  await open();
  expect(drawn()).toBe('pb-bike pb-scooter voi-1');
  await press(/^Voi, /);
  expect(drawn()).toBe('pb-bike pb-scooter');
});

/** Takes a brand out of the lists kept, as if they had been kept before the map had it. */
function keptBefore(brand: string) {
  for (const key of ['scooters-providers-off', 'scooters-bike-providers-off']) {
    localStorage.setItem(key, JSON.stringify(saved(key).filter((provider: string) => provider !== brand)));
  }
}

it.each([
  ['Both', 'scooter,bike', 'voi-1 voi-bike', 'lime-1 pb-bike pb-scooter voi-1 voi-bike'],
  ['Bikes', 'bike', 'voi-bike', 'pb-bike voi-bike'],
])('keeps one brand alone with %s when the map adds a brand, and a tap on its chip then shows all', async (_, vehicles, alone, all) => {
  localStorage.setItem('scooters-params', JSON.stringify({ vehicles }));
  serve(() => data([...swiss().vehicles, bike('voi', 'voi-bike')]));
  const first = render(<I18nProvider><Home /></I18nProvider>);
  await settle();
  await press(/^Voi, /);
  expect(drawn()).toBe(alone);
  expect(localStorage.getItem('scooters-bike-provider-only')).toBe('voi');
  first.unmount();

  // PubliBike comes on the map after that: its bikes stay off as its scooters do.
  keptBefore('publibike');
  await open();
  expect(drawn()).toBe(alone);
  expect(saved('scooters-bike-providers-off')).toContain('publibike');
  await press(/^Voi, /);
  expect(drawn()).toBe(all);
  expect(localStorage.getItem('scooters-bike-provider-only')).toBeNull();
  expect(saved('scooters-bike-providers-off')).toEqual([]);
});

/** The list kept by who left those given on before Long Beach Bike Share came on the map on 29 December 2026. */
const offBeforeLongBeach = (...on: string[]) =>
  JSON.stringify(Object.keys(PROVIDERS).filter(provider => provider !== 'long_beach_bike_share' && !on.includes(provider)).sort());
const longBeach = () => data([at('voi', 'voi-1'), bike('voi', 'voi-bike'), at('lime', 'lime-1'), bike('long_beach_bike_share', 'beach-1')]);

it('puts one brand alone back alone, whose bikes a brand added since had joined', async () => {
  localStorage.setItem('scooters-params', JSON.stringify({ vehicles: 'scooter,bike' }));
  localStorage.setItem('scooters-providers-off', allOffBut('voi'));
  localStorage.setItem('scooters-provider-only', 'voi');
  localStorage.setItem('scooters-providers-off-v2', '1');
  localStorage.setItem('scooters-bike-providers-off', offBeforeLongBeach('voi'));
  serve(longBeach);
  await open();
  expect(drawn()).toBe('voi-1 voi-bike');
  expect(localStorage.getItem('scooters-bike-provider-only')).toBe('voi');
  expect(localStorage.getItem('scooters-bike-providers-off-v2')).toBe('1');
  expect(saved('scooters-bike-providers-off')).toEqual(JSON.parse(allOffBut('voi')));
});

it('shows every brand again to who was left with the new one alone by a tap on their own, once', async () => {
  localStorage.setItem('scooters-params', JSON.stringify({ vehicles: 'scooter,bike' }));
  localStorage.setItem('scooters-providers-off', allOffBut());
  localStorage.setItem('scooters-providers-off-v2', '1');
  localStorage.setItem('scooters-bike-providers-off', offBeforeLongBeach());
  serve(longBeach);
  const first = render(<I18nProvider><Home /></I18nProvider>);
  await settle();
  expect(drawn()).toBe('beach-1 lime-1 voi-1 voi-bike');
  expect(saved('scooters-providers-off')).toEqual([]);
  expect(saved('scooters-bike-providers-off')).toEqual([]);
  first.unmount();

  // The same lists kept since are a choice, and read as kept.
  localStorage.setItem('scooters-providers-off', allOffBut());
  localStorage.setItem('scooters-bike-providers-off', offBeforeLongBeach());
  await open();
  expect(drawn()).toBe('beach-1');
});

it('says the filters hide a town\'s bikes that are ticked off, with Both', async () => {
  localStorage.setItem('scooters-params', JSON.stringify({ vehicles: 'scooter,bike' }));
  localStorage.setItem('scooters-bike-providers-off', JSON.stringify(['publibike']));
  serve(() => data([bike('publibike', 'pb-1'), bike('publibike', 'pb-2')]));
  await open();
  expect(drawn()).toBe('');
  expect(document.querySelector('.sheet')!.textContent).toMatch(/hidden by your filters/);
});

it('says the filters hide them with Bikes alone', async () => {
  localStorage.setItem('scooters-params', JSON.stringify({ vehicles: 'bike' }));
  localStorage.setItem('scooters-bike-providers-off', JSON.stringify(['publibike']));
  serve(() => data([bike('publibike', 'pb-1'), bike('publibike', 'pb-2')]));
  await open();
  expect(drawn()).toBe('');
  expect(document.querySelector('.sheet')!.textContent).toMatch(/2 bikes hidden by your filters/);
});

it('names no app, nor leaves a line empty, on the card of vehicles hidden by one type of an app alone', async () => {
  localStorage.setItem('scooters-params', JSON.stringify({ vehicles: 'scooter,bike' }));
  localStorage.setItem('scooters-bike-providers-off', JSON.stringify(['publibike']));
  serve(() => data([bike('publibike', 'pb-1'), bike('publibike', 'pb-2')]));
  await open();
  expect(screen.getByRole('heading', { name: '2 vehicles hidden by your filters' })).toBeVisible();
  // PubliBike's scooters are on, so the card has no app to name.
  expect(document.querySelector('.state-copy p')).toBeNull();
});

it('shows an app as off with Both once the one type it rents here is off', async () => {
  localStorage.setItem('scooters-params', JSON.stringify({ vehicles: 'scooter,bike' }));
  // Bolt rents no bikes in Zürich, and its bikes are ticked all the same.
  localStorage.setItem('scooters-providers-off', JSON.stringify(['bolt']));
  localStorage.setItem('scooters-bike-providers-off', '[]');
  serve(() => data([...swiss().vehicles, at('bolt', 'bolt-1')]));
  await open();
  await act(async () => { await loadCatalogCoverage(); });
  await settle();
  expect(drawn()).toBe('lime-1 pb-bike pb-scooter voi-1');
  expect(screen.getByRole('button', { name: /^Bolt, / })).toHaveAttribute('aria-pressed', 'false');
  expect(screen.getByRole('button', { name: new RegExp(`^${PROVIDERS.publibike.name}, `) })).toHaveAttribute('aria-pressed', 'true');
  // A tap brings its scooters, where the first one changed nothing on the map.
  await press(/^Bolt, /);
  expect(drawn()).toBe('bolt-1 lime-1 pb-bike pb-scooter voi-1');
});

/** The map zoomed out, with groups of what was asked for: 850 scooters and 40 bikes. */
function serveGroups(online: () => boolean) {
  viewport.zoom = 13;
  vi.stubGlobal('fetch', vi.fn(async (input: string) => {
    if (!online()) throw new TypeError('Failed to fetch');
    const kinds = (new URL(input, 'https://scootradar.test').searchParams.get('vehicles') ?? 'scooter').split(',');
    const providers = { ...(kinds.includes('scooter') ? { lime: 500, voi: 350 } : {}), ...(kinds.includes('bike') ? { publibike: 40 } : {}) };
    const count = Object.values(providers).reduce((total, value) => total + value, 0);
    return Response.json(data([], { clusters: [{ id: '13:1:1', lat: 47.377, lng: 8.542, count, providers,
      ...(kinds.includes('bike') ? { bikes: 40, bikeProviders: { publibike: 40 } } : {}) }] }, { mode: 'clusters', zoom: 13, totalVehicles: count }));
  }));
}

it('does not count the groups of scooters as bikes until the bikes are in', async () => {
  let online = true;
  serveGroups(() => online);
  await open();
  const dock = () => document.querySelector('.sheet')!.textContent;
  expect(dock()).toMatch(/850\s*scooters/);
  online = false;
  await press('Choose bike');
  await settle(60_000);
  expect(dock()).not.toMatch(/850/);
  online = true;
  await settle(120_000);
  expect(dock()).toMatch(/40\s*bikes/);
  // Nor the bikes among those of both as scooters.
  await press('Choose both');
  expect(dock()).toMatch(/890\s*vehicles/);
  online = false;
  await press('Choose scooter');
  await settle(5_000);
  expect(dock()).not.toMatch(/890/);
});

const station: BikeStation = { id: 'velospot:1', provider: 'publibike', name: 'Bahnhof', lat: 47.377, lng: 8.542, virtual: false, renting: true,
  bikes: 3, ebikes: 1, docks: 4 };

it('closes the card of a bike station on Escape on a desktop', async () => {
  stubDesktop();
  viewport.zoom = 18;
  localStorage.setItem('scooters-params', JSON.stringify({ vehicles: 'bike' }));
  serve(() => data([bike('publibike', 'pb-1')], { stations: [station] } as Partial<ScooterResponse>, { zoom: 18 }));
  await open();
  await press('Station velospot:1');
  expect(screen.getByRole('dialog')).toBeVisible();
  await act(async () => { fireEvent.keyDown(document.body, { key: 'Escape' }); });
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('closes the card of a bike on Escape on a desktop', async () => {
  stubDesktop();
  viewport.zoom = 18;
  localStorage.setItem('scooters-params', JSON.stringify({ vehicles: 'bike' }));
  serve(() => data([bike('publibike', 'pb-1')], {}, { zoom: 18 }));
  await open();
  await press('Marker pb-1');
  expect(screen.getByRole('dialog')).toBeVisible();
  await act(async () => { fireEvent.keyDown(document.body, { key: 'Escape' }); });
  expect(screen.queryByRole('dialog')).toBeNull();
});

const TAKEN = 'No longer on the map. Someone may have taken it.';
const HERE = { coords: { latitude: 47.3769, longitude: 8.5417, accuracy: 5 }, timestamp: 0 } as GeolocationPosition;
async function walkToTheScooter() {
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: {
    getCurrentPosition: (success: PositionCallback) => success(HERE), watchPosition: vi.fn(() => 1), clearWatch: vi.fn() } });
  localStorage.setItem('scooters-params', JSON.stringify({ vehicles: 'scooter,bike' }));
  serve(() => {
    const read = new Date().toISOString();
    return data([at('dott', 'walked', { lat: 47.379, lng: 8.545 }), bike('dott', 'dott-bike', { lat: 47.375, lng: 8.539 })], {},
      { shownSince: { dott: read }, readThrough: { dott: read } });
  });
  await open();
  await press('Near me');
  await press('Marker walked');
  await press('Directions');
  expect(screen.getByTestId('route')).toHaveTextContent('shown');
}

it('does not say a scooter walked to is taken once Bikes is chosen', async () => {
  await walkToTheScooter();
  await press('Choose bike');
  // The scooter is still where it was: two refreshes a minute apart.
  await settle(61_000);
  await settle(61_000);
  expect(screen.queryByText(TAKEN)).toBeNull();
  expect(screen.getByTestId('route')).toHaveTextContent('shown');
});

it('goes on with the walk with Both chosen', async () => {
  await walkToTheScooter();
  await settle(61_000);
  await settle(61_000);
  expect(screen.queryByText(TAKEN)).toBeNull();
  expect(screen.getByTestId('route')).toHaveTextContent('shown');
  expect(within(document.body).getAllByText(/Dott/).length).toBeGreaterThan(0);
});

/** A walk to a scooter, a bike of the same app parked about 5 m from it. */
async function walkBesideABike() {
  Object.defineProperty(navigator, 'geolocation', { configurable: true, value: {
    getCurrentPosition: (success: PositionCallback) => success(HERE), watchPosition: vi.fn(() => 1), clearWatch: vi.fn() } });
  serve(() => {
    const read = new Date().toISOString();
    return data([at('dott', 'walked', { lat: 47.379, lng: 8.545, battery: 61 }), bike('dott', 'neighbour', { lat: 47.37904, lng: 8.54503, battery: 40 })], {},
      { shownSince: { dott: read }, readThrough: { dott: read } });
  });
  await open();
  await press('Near me');
  await press('Marker walked');
  await press('Directions');
  expect(screen.getByTestId('route')).toHaveTextContent('shown');
}
const card = () => document.querySelector('.dock-selection h2')!.textContent;

it('does not hand a walk to a scooter on to the bike beside it once Bikes is chosen', async () => {
  await walkBesideABike();
  expect(card()).toBe('Dott');
  await press('Choose bike');
  expect(card()).toBe('Dott');
});

it('keeps the walk the scooter\'s once Both is chosen', async () => {
  await walkBesideABike();
  await press('Choose both');
  expect(card()).toBe('Dott');
});
