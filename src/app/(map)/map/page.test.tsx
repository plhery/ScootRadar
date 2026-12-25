// @vitest-environment jsdom
import { useEffect } from 'react';
import { renderToString } from 'react-dom/server';
import { act, cleanup, fireEvent, render, screen, within } from '@testing-library/react';
import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import type { BikeStation, MapBounds, ParkingLocation, ScooterResponse, Vehicle } from '@/lib/types';
import { PROVIDERS } from '@/lib/types';
import Home from './page';
import { track as sendEvent } from '@/lib/analytics';
import { I18nProvider } from '@/lib/i18n';
import { COVERED_CITIES } from '@/lib/coveredCities';
import { START_PLACES } from '@/lib/firstScootersScript';
import { RECENT_PLACE_STORAGE_KEY, recentPlace } from '@/lib/places';
import { formatClockTime } from '@/lib/uiText';
import { UNSUPPORTED_AREAS } from '@/lib/unsupportedProviders';

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));
const track = vi.mocked(sendEvent);

const viewport = vi.hoisted(() => ({ bounds: { south: 47.36, west: 8.52, north: 47.39, east: 8.57 } }));
// The device's time zone, which picks where the map opens; UTC opens on Switzerland.
const device = vi.hoisted(() => ({ timeZone: 'UTC' as string | undefined }));
vi.mock('@/lib/startPlace', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/startPlace')>(),
  deviceTimeZone: () => device.timeZone,
}));
vi.mock('@/components/MapWrapper', () => ({ default: function MapStub({
  origin, initialZoom, onViewportChange, onVehicleSelect, onParkingSelect, selectedParkingId, vehicles, parking, focusLocation, focusZoom, destination,
  hoverTips, popover, zoomStep, selectedVehicleKey, onMapClick, markerLookupRef, userLocation, walk, stations = [], selectedStationId, onStationSelect,
}: {
  origin: [number, number]; initialZoom: number;
  userLocation: [number, number] | null;
  markerLookupRef: { current: ((vehicleKey: string | null, parkingId: string | null, stationId?: string | null) => HTMLElement | null) | null };
  stations?: BikeStation[]; selectedStationId?: string | null; onStationSelect?: (station: BikeStation) => void;
  hoverTips: boolean; popover: { label: string; content: React.ReactNode } | null; zoomStep: { direction: number; version: number };
  onViewportChange: (bounds: MapBounds, zoom: number) => void; onVehicleSelect: (vehicle: Vehicle) => void;
  onParkingSelect: (location: ParkingLocation) => void; selectedParkingId: string | null;
  selectedVehicleKey: string | null; onMapClick: (() => void) | undefined;
  vehicles: Vehicle[]; parking: ParkingLocation[]; focusLocation: [number, number] | null; focusZoom: number | null;
  destination: { display_name: string } | null;
  walk: { phase: string; line: [number, number][]; routeId: number | null; remainingM: number | null } | null;
}) {
  useEffect(() => onViewportChange(viewport.bounds, 16), [onViewportChange]);
  useEffect(() => {
    markerLookupRef.current = (vehicleKey, parkingId, stationId) => document.querySelector(`[data-marker="${vehicleKey ?? parkingId ?? stationId}"]`);
  }, [markerLookupRef]);
  return <><span data-testid="vehicles">{vehicles.length}</span><span data-testid="parking">{parking.length}</span>
    <span data-testid="focus">{focusLocation ? `${focusLocation.join(',')} zoom ${focusZoom}` : 'none'}</span>
    <span data-testid="start">{`${origin.join(',')} zoom ${initialZoom}`}</span>
    <span data-testid="pin">{destination ? destination.display_name : 'none'}</span>
    <span data-testid="dot">{userLocation ? 'shown' : 'none'}</span>
    <span data-testid="route">{walk ? `${walk.phase} ${walk.line.length} ${walk.routeId}` : 'none'}</span>
    <span data-testid="tips">{String(hoverTips)}</span><span data-testid="zoom-steps">{zoomStep.version}:{zoomStep.direction}</span>
    <span data-testid="selected">{selectedVehicleKey ?? selectedParkingId ?? 'none'}</span><button onClick={onMapClick}>Tap the map</button>
    {popover && <div role="dialog" aria-label={popover.label}>{popover.content}</div>}
    {vehicles.map(vehicle => <button key={vehicle.vehicle_id} data-marker={`${vehicle.provider}:${vehicle.vehicle_id}`} onClick={() => onVehicleSelect(vehicle)}>Marker {vehicle.vehicle_id}</button>)}
    {parking.map(location => <button key={location.id} data-marker={location.id} aria-pressed={location.id === selectedParkingId} onClick={() => onParkingSelect(location)}>Parking {location.id}</button>)}
    {stations.map(station => <button key={station.id} data-marker={station.id} aria-pressed={station.id === selectedStationId} onClick={() => onStationSelect?.(station)}>Station {station.id}</button>)}
    {[8, 15, 16, 18].map(zoom => <button key={zoom} onClick={() => onViewportChange(viewport.bounds, zoom)}>Zoom to {zoom}</button>)}</>;
} }));
vi.mock('@/components/SearchIsland', () => ({ default: ({
  place, placeHasData, locating, recentPlace, nearbyCities, onExpandedChange, onSelect, onSelectRecent, onForgetRecent, onClear,
  expanded, onShowFilters,
}: {
  expanded: boolean; onShowFilters: () => void;
  place: { title: string } | null; placeHasData: boolean; locating: boolean;
  recentPlace: { title: string } | null; nearbyCities: { city: string }[];
  onExpandedChange: (expanded: boolean) => void; onSelect: (place: object) => void; onClear: () => void;
  onSelectRecent: (place: object) => void; onForgetRecent: () => void;
}) => <><button onClick={() => onSelect({ lat: 47.3779, lng: 8.5403, display_name: 'Zürich HB, Train', title: 'Zürich HB', subtitle: 'Train', covered: true })}>Search Zürich HB</button>
  <button onClick={() => onSelect({ lat: 46.7741, lng: 8.1558, display_name: 'Lungern, OW', title: 'Lungern', subtitle: 'OW', covered: false })}>Search Lungern</button>
  <button onClick={() => onSelect({ lat: 47.1662, lng: 8.5155, display_name: 'Zug, Switzerland', title: 'Zug', subtitle: 'Switzerland', covered: true, city: true })}>Choose the city of Zug</button>
  <button className="bar-button" onClick={() => onExpandedChange(true)}>Open the search</button><button onClick={() => onExpandedChange(false)}>Close the search</button>
  <button onClick={onClear}>Clear the place</button><span data-testid="place-has-data">{String(placeHasData)}</span>
  <button onClick={onShowFilters}>Open the filters</button><span data-testid="search">{expanded ? 'open' : 'closed'}</span>
  <span data-testid="bar">{place ? place.title : locating ? 'locating' : 'search field'}</span>
  <span data-testid="recent">{recentPlace?.title}</span>
  {recentPlace && <button onClick={() => onSelectRecent(recentPlace)}>Choose the recent place</button>}
  {recentPlace && <button onClick={onForgetRecent}>Forget the recent place</button>}
  <span data-testid="cities">{nearbyCities.map(city => city.city).join(', ')}</span></> }));
vi.mock('@/components/ControlSheet', () => ({ default: ({
  showCount, providerGroups, downProviders, hasActiveFilters, theme, mapStyle, minRange, batteryRanges,
  onProviderToggle, onMinRangeChange, onResetFilters, onThemeChange, onMapStyleChange, open, onClose,
}: {
  open: boolean; onClose: () => void;
  showCount: number | null; providerGroups: { kind: string; providers: readonly string[]; counts: Record<string, number>; enabled: ReadonlySet<string> }[];
  downProviders: string[]; hasActiveFilters: boolean;
  theme: string; mapStyle: string; minRange: number; batteryRanges: Record<string, number>;
  onProviderToggle: (provider: string, kind: 'scooter' | 'bike') => void;
  onMinRangeChange: (meters: number) => void; onResetFilters: () => void;
  onThemeChange: (theme: string) => void; onMapStyleChange: (style: string) => void;
}) => <><button onClick={() => onProviderToggle('lime', 'scooter')}>Lime in the filters</button>
  <button onClick={() => onProviderToggle('lime', 'bike')}>Lime bikes in the filters</button>
  <span data-testid="provider-groups">{JSON.stringify(providerGroups.map(group => ({ kind: group.kind,
    providers: [...group.providers].sort(), counts: group.counts, off: group.providers.filter(provider => !group.enabled.has(provider)) })))}</span>
  <button onClick={() => onMinRangeChange(5000)}>At least 5 km in the filters</button>
  <button onClick={onResetFilters}>Reset the filters</button>
  <span data-testid="minimums">{`range ${minRange}`}</span>
  <span data-testid="battery-ranges">{JSON.stringify(batteryRanges)}</span>
  <span data-testid="filters">{JSON.stringify({ show: showCount, counts: providerGroups[0]?.counts ?? {}, down: downProviders, active: hasActiveFilters })}</span>
  {['auto', 'light', 'dark'].map(name => <button key={name} onClick={() => onThemeChange(name)}>Appearance {name}</button>)}
  {['calm', 'detailed'].map(name => <button key={name} onClick={() => onMapStyleChange(name)}>Map {name}</button>)}
  <span data-testid="settings">{theme} {mapStyle}</span>
  {open && <button onClick={onClose}>Close the sheet</button>}</> }));
vi.mock('@/components/MapCredits', () => ({ default: () => null }));

const response = (): ScooterResponse => ({ vehicles: [{ provider: 'lime', vehicle_id: 'one', lat: 47.377, lng: 8.542,
  battery: 80, range_m: null, distance_m: null, deep_link: null }], clusters: [], providers: { lime: 1 },
  parking: [{ id: 'bay', provider: 'lime', lat: 47.377, lng: 8.542, name: 'Bay', mandatory: true }],
  meta: { generatedAt: new Date().toISOString(), expiresAt: new Date(Date.now() + 120_000).toISOString(),
    parkingExpiresAt: new Date(Date.now() + 60_000).toISOString(),
    mode: 'vehicles', zoom: 16, partial: false, stale: false, failedSources: [], sources: {}, totalVehicles: 1, truncated: false } });
const mount = () => render(<I18nProvider><Home /></I18nProvider>);

const position = { coords: { latitude: 47.3769, longitude: 8.5417, accuracy: 5 }, timestamp: 0 } as GeolocationPosition;
const refused = { code: 1, PERMISSION_DENIED: 1, POSITION_UNAVAILABLE: 2, TIMEOUT: 3, message: '' } as GeolocationPositionError;
function stubNavigator(name: 'geolocation' | 'permissions', value: unknown) {
  Object.defineProperty(navigator, name, { configurable: true, value });
}
/** A browser whose location answers with a fix, or refuses when there is none. */
function stubGeolocation(fix: GeolocationPosition | null) {
  const getCurrentPosition = vi.fn((success: PositionCallback, failure?: PositionErrorCallback | null) => {
    if (fix) success(fix);
    else failure?.(refused);
  });
  stubNavigator('geolocation', { getCurrentPosition, watchPosition: vi.fn(() => 1), clearWatch: vi.fn() });
  return getCurrentPosition;
}
/** A browser that takes its time to locate: the fix arrives when the returned function is called. */
function stubSlowGeolocation() {
  let arrive: PositionCallback = () => {};
  const getCurrentPosition = vi.fn((success: PositionCallback) => { arrive = success; });
  stubNavigator('geolocation', { getCurrentPosition, watchPosition: vi.fn(() => 1), clearWatch: vi.fn() });
  return () => arrive(position);
}

const dockCount = () => document.querySelector('.sheet-count');

/** Keeps the providers given on and every other off, as the filters store them. */
const keepOnly = (...on: string[]) =>
  localStorage.setItem('scooters-providers-off', JSON.stringify(Object.keys(PROVIDERS).filter(provider => !on.includes(provider)).sort()));

beforeEach(() => {
  vi.useFakeTimers();
  track.mockClear();
  recentPlace.forget();
  localStorage.clear();
  viewport.bounds = { south: 47.36, west: 8.52, north: 47.39, east: 8.57 };
  window.history.replaceState(null, '', '/map');
  vi.spyOn(console, 'error').mockImplementation(() => {});
  vi.stubGlobal('ResizeObserver', class { observe() {} disconnect() {} });
  // The visitor is in Switzerland, where the fixtures are; jsdom's browser asks for en-US.
  vi.spyOn(navigator, 'languages', 'get').mockReturnValue(['en-CH']);
  device.timeZone = 'UTC';
  // As the page's own script leaves them.
  window.scooterStarts = START_PLACES;
});
afterEach(() => {
  // Unmount first: the location watch is stopped through the stub removed below.
  cleanup();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  Reflect.deleteProperty(navigator, 'geolocation');
  Reflect.deleteProperty(navigator, 'permissions');
  Reflect.deleteProperty(document, 'visibilityState');
});

it('expires parking and scooters separately even when subsequent refreshes fail', async () => {
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json(response())).mockRejectedValue(new Error('offline'));
  vi.stubGlobal('fetch', fetcher);
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(screen.getByTestId('vehicles')).toHaveTextContent('1');
  expect(screen.getByTestId('parking')).toHaveTextContent('1');
  await act(async () => vi.advanceTimersByTimeAsync(60_000));
  expect(screen.getByTestId('vehicles')).toHaveTextContent('1');
  expect(screen.getByTestId('parking')).toHaveTextContent('0');
  await act(async () => vi.advanceTimersByTimeAsync(60_000));
  expect(screen.getByTestId('vehicles')).toHaveTextContent('0');
});

it('keeps the scooters and shows no error when a healthy response arrives seconds before its expiry', async () => {
  // The oldest feed in the response is almost five minutes old, so it expires in three seconds.
  const fetcher = vi.fn(async () => {
    const body = response();
    return Response.json({ ...body, meta: { ...body.meta,
      generatedAt: new Date(Date.now() - 297_000).toISOString(), expiresAt: new Date(Date.now() + 3_000).toISOString() } });
  });
  vi.stubGlobal('fetch', fetcher);
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(screen.getByTestId('vehicles')).toHaveTextContent('1');
  for (let second = 0; second < 45; second++) {
    await act(async () => vi.advanceTimersByTimeAsync(1_000));
    expect(screen.getByTestId('vehicles')).toHaveTextContent('1');
    expect(screen.queryByRole('alert')).toBeNull();
  }
  expect(fetcher.mock.calls.length).toBeGreaterThanOrEqual(4);
});

it('explains a real load failure under the search bar and clears it when Try again succeeds', async () => {
  const fetcher = vi.fn().mockRejectedValueOnce(new Error('offline')).mockImplementation(async () => Response.json(response()));
  vi.stubGlobal('fetch', fetcher);
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(screen.getByRole('alert')).toHaveTextContent('Couldn’t load scooters.');
  // Nothing has loaded: no count and no chips to filter by.
  expect(dockCount()).toHaveTextContent(/^Waiting for scooter data$/);
  expect(screen.queryByRole('group', { name: 'Filter scooters by provider' })).toBeNull();
  await act(async () => { fireEvent.click(within(screen.getByRole('alert')).getByRole('button', { name: 'Try again' })); });
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByTestId('vehicles')).toHaveTextContent('1');
  expect(dockCount()).toHaveTextContent(/^1\s*scooter on this map$/);
  expect(screen.getByText('Live')).toBeVisible();
});

it('waits for the request that is running when Try again is tapped again', async () => {
  let answer: (response: Response) => void = () => {};
  const fetcher = vi.fn<() => Promise<Response>>().mockRejectedValueOnce(new Error('offline'))
    .mockImplementation(() => new Promise<Response>(resolve => { answer = resolve; }));
  vi.stubGlobal('fetch', fetcher);
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  const retry = () => within(screen.getByRole('alert')).getByRole('button', { name: 'Try again' });
  track.mockClear();

  // A slow connection: the spinner turns, and an impatient second and third tap follow.
  await act(async () => { fireEvent.click(retry()); });
  expect(retry()).toHaveAttribute('aria-busy', 'true');
  await act(async () => { fireEvent.click(retry()); });
  await act(async () => { fireEvent.click(retry()); });
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(track.mock.calls).toEqual([['refresh']]);

  // The one request answers; nothing was reported as failed on the way.
  await act(async () => { answer(Response.json(response())); await vi.advanceTimersByTimeAsync(0); });
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByTestId('vehicles')).toHaveTextContent('1');
  expect(track.mock.calls).toEqual([['refresh'], ['refresh_result', { result: 'success' }]]);
});

it('keeps the scooters and says so in the dock when a refresh fails, then shows the out-of-date card once they expire', async () => {
  // Mid-minute, so that the scooters are fetched in the minute the test reads now.
  vi.setSystemTime(new Date('2026-10-24T10:43:30Z'));
  const fetcher = vi.fn().mockResolvedValueOnce(Response.json(response())).mockRejectedValue(new Error('down'));
  vi.stubGlobal('fetch', fetcher);
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  const shown = formatClockTime(Date.now(), 'en', 'CH');
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Marker one' })); });
  expect(screen.getByRole('heading', { name: 'Lime' })).toBeVisible();

  // The refresh after a minute fails; the data is good for another minute.
  await act(async () => vi.advanceTimersByTimeAsync(61_000));
  expect(fetcher.mock.calls.length).toBeGreaterThanOrEqual(2);
  expect(screen.getByTestId('vehicles')).toHaveTextContent('1');
  expect(screen.queryByRole('alert')).toBeNull();
  // The card hides the status line, so the failure sits above it with its own way to try again.
  const issue = document.querySelector('.dock-issue') as HTMLElement;
  expect(issue).toHaveTextContent(`Couldn’t refresh · showing ${shown}`);
  expect(within(issue).getByRole('button', { name: 'Try again' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Close scooter details' }));
  expect(dockCount()).toHaveTextContent(/^1\s*scooter on this map$/);
  expect(screen.getByText(`Couldn’t refresh · showing ${shown}`)).toBeVisible();
  expect(screen.getByRole('button', { name: 'Lime, 1. Shown.' })).toBeVisible();

  // Past expiry with the retries still failing: the scooters go, and the dock says why.
  await act(async () => vi.advanceTimersByTimeAsync(70_000));
  expect(screen.getByTestId('vehicles')).toHaveTextContent('0');
  expect(screen.getByRole('heading', { name: 'These positions are out of date' })).toBeVisible();
  expect(screen.getByRole('alert')).toHaveTextContent(`Last update ${shown}. Couldn’t load scooters.`);
  expect(dockCount()).toBeNull();
  expect(screen.queryByRole('group', { name: 'Filter scooters by provider' })).toBeNull();

  fetcher.mockImplementation(async () => Response.json(response()));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Try again' })); });
  expect(screen.getByTestId('vehicles')).toHaveTextContent('1');
  expect(screen.queryByRole('alert')).toBeNull();
  expect(dockCount()).toHaveTextContent(/^1\s*scooter on this map$/);
  expect(screen.getByText('Live')).toBeVisible();
});

it('measures walking time from a searched place until locating or clearing it', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  stubGeolocation(position);
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(dockCount()).toHaveTextContent(/^1\s*scooter on this map$/);
  expect(screen.getByTestId('place-has-data')).toHaveTextContent('true');

  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Marker one' })); });
  expect(dockCount()).toBeNull();
  expect(screen.getByRole('button', { name: 'Turn on location to see walking time' })).toBeVisible();

  // The place is the origin: some 160 m from the scooter, and inside the viewport.
  fireEvent.click(screen.getByRole('button', { name: 'Search Zürich HB' }));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Marker one' })); });
  expect(screen.getByText(/^≈3 min walk from Zürich HB · 16\d m$/)).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Close scooter details' }));
  expect(dockCount()).toHaveTextContent(/^1\s*scooter nearby$/);

  fireEvent.click(screen.getByRole('button', { name: 'Clear the place' }));
  expect(dockCount()).toHaveTextContent(/^1\s*scooter on this map$/);

  // A place without scooter data: the search bar is told at once, before the map has arrived there.
  fireEvent.click(screen.getByRole('button', { name: 'Search Lungern' }));
  expect(screen.getByTestId('place-has-data')).toHaveTextContent('false');
  fireEvent.click(screen.getByRole('button', { name: 'Clear the place' }));
  expect(screen.getByTestId('place-has-data')).toHaveTextContent('true');

  // Locating from the card: your location replaces the place as the origin.
  fireEvent.click(screen.getByRole('button', { name: 'Search Zürich HB' }));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Marker one' })); });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Near me' })); });
  expect(screen.getByText(/^≈1 min walk · \d+ m$/)).toBeVisible();
  expect(screen.queryByText(/Zürich HB ·/)).toBeNull();
});

it('tells the search bar about a location on its way and a place; once located it is a search field again', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  const fixArrives = stubSlowGeolocation();
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  const bar = screen.getByTestId('bar');
  expect(bar).toHaveTextContent('search field');

  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Near me' })); });
  expect(bar).toHaveTextContent('locating');
  await act(async () => fixArrives());
  // The dot on the map says where you are; the bar goes back to the search prompt.
  expect(bar).toHaveTextContent('search field');
  expect(screen.getByTestId('dot')).toHaveTextContent('shown');
  expect(screen.getByTestId('focus')).toHaveTextContent('47.3769,8.5417 zoom 17');

  // A place wins over your location until it is cleared, and has its pin on the map.
  expect(screen.getByTestId('pin')).toHaveTextContent('none');
  fireEvent.click(screen.getByRole('button', { name: 'Search Zürich HB' }));
  expect(bar).toHaveTextContent('Zürich HB');
  expect(screen.getByTestId('pin')).toHaveTextContent(/^Zürich HB, Train$/);
  fireEvent.click(screen.getByRole('button', { name: 'Clear the place' }));
  expect(bar).toHaveTextContent('search field');
  expect(screen.getByTestId('pin')).toHaveTextContent('none');
});

it('clears the place as soon as locating starts, also when the location turns out to be off', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  const fixArrives = stubSlowGeolocation();
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  fireEvent.click(screen.getByRole('button', { name: 'Search Zürich HB' }));
  expect(dockCount()).toHaveTextContent(/^1\s*scooter nearby$/);

  // The bar says that your location is on its way; the place no longer counts.
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Near me' })); });
  expect(screen.getByTestId('bar')).toHaveTextContent('locating');
  expect(dockCount()).toHaveTextContent(/^1\s*scooter on this map$/);
  await act(async () => fixArrives());
  expect(screen.getByTestId('bar')).toHaveTextContent('search field');
  expect(screen.getByTestId('dot')).toHaveTextContent('shown');

  stubGeolocation(null);
  fireEvent.click(screen.getByRole('button', { name: 'Search Zürich HB' }));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Near me' })); });
  expect(screen.getByText('Location is off')).toBeVisible();
  expect(screen.getByTestId('bar')).not.toHaveTextContent('Zürich HB');
  // The place is still one tap away.
  expect(screen.getByTestId('recent')).toHaveTextContent('Zürich HB');
});

it('keeps the map on a place chosen while the location was on its way', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  const fixArrives = stubSlowGeolocation();
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Near me' })); });
  fireEvent.click(screen.getByRole('button', { name: 'Search Zürich HB' }));
  expect(screen.getByTestId('focus')).toHaveTextContent('47.3779,8.5403 zoom null');

  // The place is the later wish: the fix neither moves the map nor replaces the place.
  await act(async () => fixArrives());
  expect(screen.getByTestId('focus')).toHaveTextContent('47.3779,8.5403 zoom null');
  expect(screen.getByTestId('bar')).toHaveTextContent('Zürich HB');
  expect(localStorage.getItem('scooters-located-once')).toBe('1');
  // Your location is known all the same, and takes over once the place is cleared.
  fireEvent.click(screen.getByRole('button', { name: 'Clear the place' }));
  expect(screen.getByTestId('bar')).toHaveTextContent('search field');
  expect(screen.getByTestId('dot')).toHaveTextContent('shown');
});

it('remembers the last place chosen for the next search, under its own key and nowhere else', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  const first = mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(screen.getByTestId('recent')).toHaveTextContent(/^$/);

  for (const name of ['Search Zürich HB', 'Search Lungern', 'Choose the city of Zug']) {
    fireEvent.click(screen.getByRole('button', { name }));
  }
  expect(screen.getByTestId('recent')).toHaveTextContent(/^Zug$/);
  // Clearing the place from the bar does not forget it.
  fireEvent.click(screen.getByRole('button', { name: 'Clear the place' }));
  expect(screen.getByTestId('recent')).toHaveTextContent(/^Zug$/);

  // The privacy notice says the last place chosen stays in this browser: there, and in nothing else.
  await act(async () => vi.advanceTimersByTimeAsync(1_000));
  expect(JSON.parse(localStorage.getItem(RECENT_PLACE_STORAGE_KEY)!)).toMatchObject({ title: 'Zug', lat: 47.1662, lng: 8.5155, city: true });
  const kept = [localStorage, sessionStorage].flatMap(storage =>
    Array.from({ length: storage.length }, (_, index) => storage.key(index)!)
      .filter(key => storage !== localStorage || key !== RECENT_PLACE_STORAGE_KEY)
      .map(key => `${key} ${storage.getItem(key)}`));
  expect([...kept, window.location.href, document.cookie].join(' ')).not.toMatch(/Lungern|Zug|Zürich|46\.77|47\.16|47\.37/);
  expect(JSON.stringify(track.mock.calls)).not.toMatch(/Lungern|Zug|Zürich|46\.77|47\.16|47\.37/);
  first.unmount();
});

it('chooses the place chosen last time again, and forgets it on request', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  fireEvent.click(screen.getByRole('button', { name: 'Search Lungern' }));
  fireEvent.click(screen.getByRole('button', { name: 'Clear the place' }));
  track.mockClear();

  fireEvent.click(screen.getByRole('button', { name: 'Choose the recent place' }));
  expect(track).toHaveBeenCalledWith('search_select', { result: 'recent' });
  expect(screen.getByTestId('bar')).toHaveTextContent('Lungern');
  expect(screen.getByTestId('focus')).toHaveTextContent('46.7741,8.1558 zoom null');

  // Forgetting it leaves the place the map shows as it is.
  fireEvent.click(screen.getByRole('button', { name: 'Forget the recent place' }));
  expect(track).toHaveBeenCalledWith('search_forget');
  expect(screen.getByTestId('recent')).toHaveTextContent(/^$/);
  expect(localStorage.getItem(RECENT_PLACE_STORAGE_KEY)).toBeNull();
  expect(screen.getByTestId('bar')).toHaveTextContent('Lungern');
});

it('shows a chosen city as a whole and any other place at street level', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  fireEvent.click(screen.getByRole('button', { name: 'Choose the city of Zug' }));
  expect(screen.getByTestId('focus')).toHaveTextContent('47.1662,8.5155 zoom 13');
  expect(screen.getByTestId('bar')).toHaveTextContent('Zug');
  fireEvent.click(screen.getByRole('button', { name: 'Search Zürich HB' }));
  expect(screen.getByTestId('focus')).toHaveTextContent('47.3779,8.5403 zoom null');
});

it('offers the six covered cities nearest to the map while the search is open', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(screen.getByTestId('cities')).toHaveTextContent(/^$/);
  fireEvent.click(screen.getByRole('button', { name: 'Open the search' }));
  // The map is on Zürich.
  const cities = screen.getByTestId('cities').textContent!.split(', ');
  expect(cities).toHaveLength(6);
  expect(cities[0]).toBe('Zürich');
  expect(cities).toContain('Uster');
  fireEvent.click(screen.getByRole('button', { name: 'Close the search' }));
  expect(screen.getByTestId('cities')).toHaveTextContent(/^$/);
});

it('asks for both sides of the 180° line and counts the scooters on both', async () => {
  // A view off Tauranga that reaches past 180°, as the map reports it: west greater than east.
  viewport.bounds = { south: -37.72, west: 179.98, north: -37.66, east: -179.98 };
  const scooter = (id: string, lng: number): Vehicle => ({ provider: 'lime', vehicle_id: id, lat: -37.69, lng,
    battery: 80, range_m: null, distance_m: null, deep_link: null });
  const asked: URLSearchParams[] = [];
  vi.stubGlobal('fetch', vi.fn(async (input: string) => {
    asked.push(new URL(input, 'https://scootradar.test').searchParams);
    return Response.json(data([scooter('west', 179.99), scooter('east', -179.99), scooter('far', 179.5)], []));
  }));
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));

  // One request, padded on either side of the line.
  expect(asked).toHaveLength(1);
  expect(Number(asked[0].get('west'))).toBeCloseTo(179.97, 5);
  expect(Number(asked[0].get('east'))).toBeCloseTo(-179.97, 5);
  // The two on screen, not the one beyond its west edge.
  expect(screen.getByTestId('vehicles')).toHaveTextContent('2');
  expect(dockCount()).toHaveTextContent(/^2\s*scooters on this map$/);
  // The middle of the view is on the line, not in the Atlantic: Napier, 333 km off, is the nearest town, then Tauranga, 336.
  fireEvent.click(screen.getByRole('button', { name: 'Open the search' }));
  expect(screen.getByTestId('cities').textContent!.split(', ').slice(0, 2)).toEqual(['Napier', 'Tauranga']);
});

it('locates from the scooter card without moving the map away from the scooter', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  stubGeolocation(position);
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Marker one' })); });
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Turn on location to see walking time' })); });
  expect(screen.getByText(/^≈1 min walk · \d+ m$/)).toBeVisible();
  expect(screen.getByTestId('focus')).toHaveTextContent('none');
  expect(localStorage.getItem('scooters-located-once')).toBe('1');

  // The locate button still brings the map to you.
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Near me' })); });
  expect(screen.getByTestId('focus')).toHaveTextContent('47.3769,8.5417 zoom 17');
});

it('says in the scooter card that the location is on its way, and cannot be asked for twice', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  const fixArrives = stubSlowGeolocation();
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  fireEvent.click(screen.getByRole('button', { name: 'Marker one' }));
  const card = screen.getByRole('group', { name: 'Lime scooter' });
  const offer = within(card).getByRole('button', { name: 'Turn on location to see walking time' });
  offer.focus();
  await act(async () => { fireEvent.click(offer); });

  // The link is gone until the fix arrives or fails; the focus stays with the card.
  expect(within(card).getByText('Finding your location…')).toBeVisible();
  expect(within(card).queryByRole('button', { name: 'Turn on location to see walking time' })).toBeNull();
  expect(card).toHaveFocus();
  expect(navigator.geolocation.getCurrentPosition).toHaveBeenCalledOnce();
  expect(track.mock.calls.filter(([event]) => event === 'locate')).toHaveLength(1);

  await act(async () => fixArrives());
  expect(within(card).getByText(/^≈1 min walk · \d+ m$/)).toBeVisible();
  expect(within(card).queryByText('Finding your location…')).toBeNull();
});

it('opens a parking bay in the dock, and only one of a bay and a scooter at a time', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  const parking = () => screen.getByRole('button', { name: 'Parking bay' });
  expect(parking()).toHaveAttribute('aria-pressed', 'false');

  fireEvent.click(parking());
  expect(screen.getByRole('heading', { name: 'Lime parking bay' })).toBeVisible();
  // No origin: the name of the bay alone.
  expect(document.querySelector('.card-title p')).toHaveTextContent(/^Bay$/);
  expect(screen.getByText('You must park in a bay in this zone.')).toBeVisible();
  expect(screen.getByText('Check the Lime app before you end your ride.')).toBeVisible();
  expect(dockCount()).toBeNull();
  expect(parking()).toHaveAttribute('aria-pressed', 'true');

  // A scooter takes the bay's place...
  fireEvent.click(screen.getByRole('button', { name: 'Marker one' }));
  expect(screen.getByRole('button', { name: 'Close scooter details' })).toBeVisible();
  expect(screen.queryByRole('heading', { name: 'Lime parking bay' })).toBeNull();
  expect(parking()).toHaveAttribute('aria-pressed', 'false');

  // ...and a bay the scooter's.
  fireEvent.click(parking());
  expect(screen.getByRole('heading', { name: 'Lime parking bay' })).toBeVisible();
  expect(screen.queryByRole('button', { name: 'Close scooter details' })).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Close parking details' }));
  expect(parking()).toHaveAttribute('aria-pressed', 'false');
  expect(dockCount()).toHaveTextContent(/^1\s*scooter on this map$/);
  // Closing the bay does not bring the scooter's card back.
  expect(screen.queryByRole('button', { name: 'Close scooter details' })).toBeNull();
});

it('draws a bike station\'s sign close in, with its docked bikes counted on it, and opens its card', async () => {
  localStorage.setItem('scooters-params', JSON.stringify({ vehicles: 'bike' }));
  const bike = (id: string, station?: string): Vehicle => ({ provider: 'lime', vehicle_id: id, vehicle_type: 'ebike', lat: 47.377, lng: 8.542,
    battery: 80, range_m: null, distance_m: null, deep_link: null, ...(station ? { station_id: station } : {}) });
  const answer: ScooterResponse = { ...response(), vehicles: [bike('free'), bike('docked-1', 'lime_x:spot'), bike('docked-2', 'lime_x:spot')],
    parking: [], providers: { lime: 3 },
    stations: [{ id: 'lime_x:spot', provider: 'lime', name: '', lat: 47.3771, lng: 8.5421, virtual: true, renting: true, bikes: 2, ebikes: 2 }] };
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(answer)));
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  // At street zoom the docked bikes are dots, as free ones.
  expect(screen.getByTestId('vehicles')).toHaveTextContent('3');
  expect(screen.queryByRole('button', { name: 'Station lime_x:spot' })).toBeNull();

  // Close in, the sign counts them, and they are not drawn.
  fireEvent.click(screen.getByRole('button', { name: 'Zoom to 18' }));
  expect(screen.getByTestId('vehicles')).toHaveTextContent('1');
  const station = screen.getByRole('button', { name: 'Station lime_x:spot' });
  fireEvent.click(station);
  expect(screen.getByRole('heading', { name: 'Lime parking spot' })).toBeVisible();
  expect(station).toHaveAttribute('aria-pressed', 'true');
  expect(screen.getByText('e-bikes to rent')).toBeVisible();
  expect(screen.getByText('No dock')).toBeVisible();
  expect(screen.queryByText('of them electric')).toBeNull();
  expect(screen.getByRole('button', { name: 'Directions' })).toBeVisible();

  // A bike takes the station's place.
  fireEvent.click(screen.getByRole('button', { name: 'Marker free' }));
  expect(screen.queryByRole('heading', { name: 'Lime parking spot' })).toBeNull();
  expect(station).toHaveAttribute('aria-pressed', 'false');
  fireEvent.click(station);
  fireEvent.click(screen.getByRole('button', { name: 'Close station details' }));
  expect(screen.queryByRole('heading', { name: 'Lime parking spot' })).toBeNull();

  // Back out, the signs go and the card with them.
  fireEvent.click(station);
  fireEvent.click(screen.getByRole('button', { name: 'Zoom to 16' }));
  expect(screen.queryByRole('heading', { name: 'Lime parking spot' })).toBeNull();
  expect(screen.getByTestId('vehicles')).toHaveTextContent('3');
});

it('draws a docked share\'s sign from zoom 16, its bikes counted on it, and a parking spot\'s from the close-up', async () => {
  localStorage.setItem('scooters-params', JSON.stringify({ vehicles: 'bike' }));
  const bike = (id: string, provider: string, station: string): Vehicle => ({ provider, vehicle_id: id, vehicle_type: 'bike',
    lat: 47.377, lng: 8.542, battery: null, range_m: null, distance_m: null, deep_link: null, station_id: station });
  const answer: ScooterResponse = { ...response(), parking: [], providers: { lime: 1, lyft: 3 },
    vehicles: [bike('lime-1', 'lime', 'lime_x:spot'), ...['1', '2', '3'].map(n => bike(`lyft-${n}`, 'lyft', 'lyft_x:dock'))],
    stations: [
      { id: 'lime_x:spot', provider: 'lime', name: '', lat: 47.3771, lng: 8.5421, virtual: true, renting: true, bikes: 1, ebikes: 0 },
      { id: 'lyft_x:dock', provider: 'lyft', name: 'Broadway & W 48 St', lat: 47.3772, lng: 8.5422, virtual: false, renting: true,
        bikes: 3, ebikes: 0, docks: 16, docked_share: true },
    ] };
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(answer)));
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  // At zoom 16 the share's dock is a sign, counting its three bikes; the parking spot's bike is a dot.
  expect(screen.getByRole('button', { name: 'Station lyft_x:dock' })).toBeInTheDocument();
  expect(screen.queryByRole('button', { name: 'Station lime_x:spot' })).toBeNull();
  expect(screen.getByTestId('vehicles')).toHaveTextContent('1');

  fireEvent.click(screen.getByRole('button', { name: 'Zoom to 18' }));
  expect(screen.getByRole('button', { name: 'Station lime_x:spot' })).toBeInTheDocument();
  expect(screen.getByTestId('vehicles')).toHaveTextContent('0');

  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Zoom to 15' })); });
  expect(screen.queryByRole('button', { name: 'Station lyft_x:dock' })).toBeNull();
});

it('draws no station with scooters alone', async () => {
  const answer: ScooterResponse = { ...response(),
    stations: [{ id: 'lime_x:spot', provider: 'lime', name: 'Spot', lat: 47.3771, lng: 8.5421, virtual: false, renting: true, bikes: 0, ebikes: 0, docks: 4 }] };
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(answer)));
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  fireEvent.click(screen.getByRole('button', { name: 'Zoom to 18' }));
  expect(screen.queryByRole('button', { name: 'Station lime_x:spot' })).toBeNull();
});

it('measures the walk to a parking bay from your location or from the searched place', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  stubGeolocation(position);
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Near me' })); });
  fireEvent.click(screen.getByRole('button', { name: 'Parking bay' }));
  expect(document.querySelector('.card-title p')).toHaveTextContent(/^Bay · ≈1 min walk$/);

  // Some 160 m from the place, and the place wins over your location.
  fireEvent.click(screen.getByRole('button', { name: 'Search Zürich HB' }));
  fireEvent.click(screen.getByRole('button', { name: 'Parking bay' }));
  expect(document.querySelector('.card-title p')).toHaveTextContent(/^Bay · ≈3 min walk from Zürich HB$/);
});

it('shows parking bays from street level, and closes the card of a bay that leaves the map', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  fireEvent.click(screen.getByRole('button', { name: 'Parking bay' }));
  expect(screen.getByRole('heading', { name: 'Lime parking bay' })).toBeVisible();

  // Further out there are no bays on the map, so there is none to describe.
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Zoom to 15' })); });
  expect(screen.getByTestId('parking')).toHaveTextContent('0');
  expect(screen.queryByRole('heading', { name: 'Lime parking bay' })).toBeNull();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Zoom to 16' })); });
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(screen.getByTestId('parking')).toHaveTextContent('1');
  // The bay is back on the map; its card is not, until it is chosen again.
  expect(screen.queryByRole('heading', { name: 'Lime parking bay' })).toBeNull();
  expect(screen.getByRole('button', { name: 'Parking bay' })).toHaveAttribute('aria-pressed', 'false');
  expect(screen.getByTestId('selected')).toHaveTextContent('none');

  // Switching its provider off in the filters removes the bay, and its card with it.
  fireEvent.click(screen.getByRole('button', { name: 'Parking bay' }));
  expect(screen.getByRole('heading', { name: 'Lime parking bay' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Lime in the filters' }));
  expect(screen.getByTestId('parking')).toHaveTextContent('0');
  expect(screen.queryByRole('heading', { name: 'Lime parking bay' })).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Lime in the filters' }));
  expect(screen.getByTestId('parking')).toHaveTextContent('1');
  expect(screen.queryByRole('heading', { name: 'Lime parking bay' })).toBeNull();
  expect(screen.getByTestId('selected')).toHaveTextContent('none');
});

it('keeps the card of a scooter closed once the scooter has left the map, also when it is back', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  const moveTo = async (bounds: MapBounds) => {
    viewport.bounds = bounds;
    await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Zoom to 16' })); });
    await act(async () => vi.advanceTimersByTimeAsync(180));
  };
  const zurich = viewport.bounds;
  fireEvent.click(screen.getByRole('button', { name: 'Marker one' }));
  expect(screen.getByRole('heading', { name: 'Lime' })).toBeVisible();
  expect(screen.getByTestId('selected')).toHaveTextContent('lime:one');

  // A refresh that still holds the scooter leaves its card open.
  await act(async () => vi.advanceTimersByTimeAsync(60_000));
  expect(screen.getByRole('heading', { name: 'Lime' })).toBeVisible();

  // Dragged out of view: the card closes, and nothing is selected any more.
  await moveTo({ south: 47.40, west: 8.52, north: 47.43, east: 8.57 });
  expect(screen.getByTestId('vehicles')).toHaveTextContent('0');
  expect(screen.queryByRole('heading', { name: 'Lime' })).toBeNull();
  expect(screen.getByTestId('selected')).toHaveTextContent('none');

  // Back in view, the scooter is there and its card stays closed.
  await moveTo(zurich);
  expect(screen.getByTestId('vehicles')).toHaveTextContent('1');
  expect(screen.queryByRole('heading', { name: 'Lime' })).toBeNull();
  expect(screen.getByTestId('selected')).toHaveTextContent('none');
  expect(dockCount()).toHaveTextContent(/^1\s*scooter on this map$/);

  // The same when its provider is switched off and on again.
  fireEvent.click(screen.getByRole('button', { name: 'Marker one' }));
  expect(screen.getByRole('heading', { name: 'Lime' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Lime in the filters' }));
  fireEvent.click(screen.getByRole('button', { name: 'Lime in the filters' }));
  expect(screen.getByTestId('vehicles')).toHaveTextContent('1');
  expect(screen.queryByRole('heading', { name: 'Lime' })).toBeNull();
  expect(screen.getByTestId('selected')).toHaveTextContent('none');
});

it('closes the card of a scooter or a bay with a tap on the map', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  track.mockClear();
  fireEvent.click(screen.getByRole('button', { name: 'Marker one' }));
  expect(screen.getByRole('heading', { name: 'Lime' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Tap the map' }));
  expect(screen.queryByRole('heading', { name: 'Lime' })).toBeNull();
  expect(screen.getByTestId('selected')).toHaveTextContent('none');
  expect(track).toHaveBeenCalledWith('vehicle_dismiss');

  fireEvent.click(screen.getByRole('button', { name: 'Parking bay' }));
  expect(screen.getByRole('heading', { name: 'Lime parking bay' })).toBeVisible();
  fireEvent.click(screen.getByRole('button', { name: 'Tap the map' }));
  expect(screen.queryByRole('heading', { name: 'Lime parking bay' })).toBeNull();
  expect(dockCount()).toHaveTextContent(/^1\s*scooter on this map$/);

  // With nothing open a tap does nothing.
  track.mockClear();
  fireEvent.click(screen.getByRole('button', { name: 'Tap the map' }));
  expect(track).not.toHaveBeenCalled();
});

it('counts a greyed chip as shown once a visit, and not while the map is zoomed out to the city totals', async () => {
  const answer = response();
  answer.meta.onBreak = [{ provider: 'bird', city: 'Zürich', back: '2027-03-15' }];
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(answer)));
  mount();
  fireEvent.click(screen.getByRole('button', { name: 'Zoom to 8' }));
  await act(async () => vi.advanceTimersByTimeAsync(180));
  const views = () => track.mock.calls.filter(([event]) => event === 'on_break_view');
  expect(screen.getByRole('button', { name: /^Bird/ })).toBeVisible();
  expect(views()).toEqual([]);

  fireEvent.click(screen.getByRole('button', { name: 'Zoom to 16' }));
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(views()).toEqual([['on_break_view', { provider: 'bird' }]]);
  fireEvent.click(screen.getByRole('button', { name: 'Zoom to 8' }));
  fireEvent.click(screen.getByRole('button', { name: 'Zoom to 16' }));
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(views()).toHaveLength(1);
});

// Some 340 m north-east of `position` in a straight line, some 480 m along the streets.
const FAR: Vehicle = { provider: 'lime', vehicle_id: 'far', lat: 47.379, lng: 8.545, battery: 80, range_m: null,
  distance_m: null, deep_link: null };
const OTHER: Vehicle = { ...FAR, provider: 'voi', vehicle_id: 'two', lat: 47.3745, lng: 8.538 };
// Some 330 m south-east of `position` in a straight line, some 440 m along the streets.
const FAR_BAY: ParkingLocation = { id: 'bay', provider: 'lime', lat: 47.3755, lng: 8.5455, name: 'Bay', mandatory: true };
const HERE: [number, number] = [position.coords.latitude, position.coords.longitude];
const TAKEN = 'No longer on the map. Someone may have taken it.';

/** Scooter data as `response()` has it, with these scooters and bays: a new update each time. */
function data(vehicles: Vehicle[], parking: ParkingLocation[] = [], meta: Partial<ScooterResponse['meta']> = {}): ScooterResponse {
  const body = response();
  return { ...body, vehicles, parking, meta: { ...body.meta, shownSince: { lime: body.meta.generatedAt, bird: body.meta.generatedAt }, totalVehicles: vehicles.length, ...meta } };
}
type Way = { from: [number, number]; to: [number, number] };
/** Along two streets: north or south first, then east or west. */
const alongStreets = ({ from, to }: Way) => Response.json({ path: [from, [to[0], from[1]], to], distanceM: 0 });
/**
 * The server: what `scooters()` has inside the area asked for, and the ways on
 * foot of `walk`. Returns what was asked of /api/walk.
 */
function stubServer(scooters: () => ScooterResponse, walk: (way: Way) => Response = alongStreets) {
  const walks: (Way & { method?: string })[] = [];
  vi.stubGlobal('fetch', vi.fn(async (input: string, init?: RequestInit) => {
    if (input === '/api/walk') {
      const way = JSON.parse(String(init?.body)) as Way;
      walks.push({ method: init?.method, ...way });
      return walk(way);
    }
    const area = new URL(input, 'https://scootradar.test').searchParams;
    const [south, west, north, east] = ['south', 'west', 'north', 'east'].map(side => Number(area.get(side)));
    const inside = ({ lat, lng }: { lat: number; lng: number }) => lat >= south && lat <= north && lng >= west && lng <= east;
    const body = scooters();
    return Response.json({ ...body, vehicles: body.vehicles.filter(inside), parking: body.parking?.filter(inside) });
  }));
  return walks;
}

const routeOnMap = () => screen.getByTestId('route');
const scooterCard = () => screen.getByRole('group', { name: 'Lime scooter' });
/** The map loaded on Zürich, with your location found at `position`. */
async function mountLocated() {
  stubGeolocation(position);
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Near me' })); });
}
/** Presses Directions on a card and lets the server answer. */
async function pressDirections(card: HTMLElement) {
  await act(async () => {
    fireEvent.click(within(card).getByRole('button', { name: 'Directions' }));
    await vi.advanceTimersByTimeAsync(0);
  });
}
// The data is refreshed every minute.
const refreshData = () => act(async () => vi.advanceTimersByTimeAsync(61_000));

it('draws the walk from your location when Directions is pressed, and keeps the card until the route is hidden', async () => {
  const walks = stubServer(() => data([FAR]));
  await mountLocated();
  fireEvent.click(screen.getByRole('button', { name: 'Marker far' }));
  // In a straight line until there is a way.
  expect(within(scooterCard()).getByText(/^≈5 min walk · 34\d m$/)).toBeInTheDocument();
  track.mockClear();

  await pressDirections(scooterCard());
  expect(walks).toEqual([{ method: 'POST', from: HERE, to: [FAR.lat, FAR.lng] }]);
  expect(routeOnMap()).toHaveTextContent('shown 3 1');
  // What is left of the way, not the straight line.
  expect(within(scooterCard()).getByText(/^≈7 min walk · 48\d m$/)).toBeInTheDocument();
  expect(within(scooterCard()).getByText(/^Route shown: ≈7 min walk · 48\d m$/)).toBeInTheDocument();
  expect(track.mock.calls).toEqual([
    ['directions_open', { provider: 'lime', target: 'vehicle', result: 'route' }],
    ['route_result', { result: 'success' }],
  ]);

  // A stray tap on the map leaves the card and its way.
  fireEvent.click(screen.getByRole('button', { name: 'Tap the map' }));
  expect(within(scooterCard()).getByRole('heading', { name: 'Lime' })).toBeVisible();
  expect(routeOnMap()).toHaveTextContent('shown 3 1');
  expect(track).not.toHaveBeenCalledWith('vehicle_dismiss');

  fireEvent.click(within(scooterCard()).getByRole('button', { name: 'Hide route' }));
  expect(routeOnMap()).toHaveTextContent('none');
  expect(within(scooterCard()).getByRole('button', { name: 'Directions' })).toBeVisible();
  expect(within(scooterCard()).getByText(/^≈5 min walk · 34\d m$/)).toBeInTheDocument();
  expect(screen.getByTestId('selected')).toHaveTextContent('lime:far');
  fireEvent.click(screen.getByRole('button', { name: 'Tap the map' }));
  expect(screen.queryByRole('group', { name: 'Lime scooter' })).toBeNull();
  expect(screen.getByTestId('selected')).toHaveTextContent('none');
  expect(walks).toHaveLength(1);
});

it('finds your location first when Directions is pressed without one, and asks for the way once it has come', async () => {
  const walks = stubServer(() => data([FAR]));
  const fixArrives = stubSlowGeolocation();
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  fireEvent.click(screen.getByRole('button', { name: 'Marker far' }));
  track.mockClear();

  await pressDirections(scooterCard());
  const directions = within(scooterCard()).getByRole('button', { name: 'Directions' });
  expect(directions).toHaveAttribute('aria-busy', 'true');
  expect(within(scooterCard()).getByText('Finding the way…')).toBeInTheDocument();
  expect(routeOnMap()).toHaveTextContent('locating 0 null');
  expect(navigator.geolocation.getCurrentPosition).toHaveBeenCalledOnce();
  expect(track.mock.calls.filter(([event]) => event === 'locate')).toHaveLength(1);
  // Pressed again while it is on its way: nothing more is asked.
  fireEvent.click(directions);
  expect(navigator.geolocation.getCurrentPosition).toHaveBeenCalledOnce();
  expect(walks).toEqual([]);

  await act(async () => { fixArrives(); await vi.advanceTimersByTimeAsync(0); });
  expect(walks).toEqual([{ method: 'POST', from: HERE, to: [FAR.lat, FAR.lng] }]);
  expect(routeOnMap()).toHaveTextContent('shown 3 1');
  expect(within(scooterCard()).getByRole('button', { name: 'Hide route' })).toHaveAttribute('aria-busy', 'false');
  // The map stays on the scooter.
  expect(screen.getByTestId('focus')).toHaveTextContent('none');
});

it('forgets your location when it is taken back while the map is open, so that Directions cannot send where you were', async () => {
  const walks = stubServer(() => data([FAR]));
  let watchFails: PositionErrorCallback | null | undefined;
  // The first fix, and then a refusal.
  const getCurrentPosition = vi.fn((success: PositionCallback, failure?: PositionErrorCallback | null) => {
    if (getCurrentPosition.mock.calls.length === 1) success(position);
    else failure?.(refused);
  });
  const watchPosition = vi.fn((_success: PositionCallback, failure?: PositionErrorCallback | null) => {
    watchFails = failure;
    return 1;
  });
  stubNavigator('geolocation', { getCurrentPosition, watchPosition, clearWatch: vi.fn() });
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Near me' })); });
  fireEvent.click(screen.getByRole('button', { name: 'Marker far' }));
  await pressDirections(scooterCard());
  expect(walks).toEqual([{ method: 'POST', from: HERE, to: [FAR.lat, FAR.lng] }]);

  // Location turned off for the site in the browser's settings.
  await act(async () => { watchFails?.(refused); await vi.advanceTimersByTimeAsync(0); });
  // The walk from where you were ends, and the card no longer measures from there.
  expect(routeOnMap()).toHaveTextContent('none');
  expect(within(scooterCard()).queryByText(/min walk/)).toBeNull();

  // Directions asks for your location again, which is refused: the old one is not sent.
  await pressDirections(scooterCard());
  expect(getCurrentPosition).toHaveBeenCalledTimes(2);
  expect(within(scooterCard()).getByText('Couldn’t find your location.')).toBeVisible();
  expect(walks).toHaveLength(1);
});

it('says when Directions cannot find your location, and offers Google Maps instead', async () => {
  const walks = stubServer(() => data([FAR]));
  stubGeolocation(null);
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  fireEvent.click(screen.getByRole('button', { name: 'Marker far' }));
  await pressDirections(scooterCard());
  expect(within(scooterCard()).getByText('Couldn’t find your location.')).toBeVisible();
  expect(within(scooterCard()).getByRole('link', { name: 'Open in Google Maps' }))
    .toHaveAttribute('href', expect.stringContaining('travelmode=walking'));
  expect(within(scooterCard()).queryByRole('button', { name: 'Directions' })).toBeNull();
  expect(routeOnMap()).toHaveTextContent('failed 0 null');
  expect(walks).toEqual([]);
});

it('ends the walk when another scooter is chosen or the card closes, and keeps it when the same one is pressed again', async () => {
  const walks = stubServer(() => data([FAR, OTHER]));
  await mountLocated();
  fireEvent.click(screen.getByRole('button', { name: 'Marker far' }));
  await pressDirections(scooterCard());
  expect(routeOnMap()).toHaveTextContent('shown 3 1');

  fireEvent.click(screen.getByRole('button', { name: 'Marker far' }));
  expect(routeOnMap()).toHaveTextContent('shown 3 1');
  expect(within(scooterCard()).getByRole('button', { name: 'Hide route' })).toBeVisible();

  fireEvent.click(screen.getByRole('button', { name: 'Marker two' }));
  expect(screen.getByTestId('selected')).toHaveTextContent('voi:two');
  expect(routeOnMap()).toHaveTextContent('none');
  expect(within(screen.getByRole('group', { name: 'Voi scooter' })).getByRole('button', { name: 'Directions' })).toBeVisible();

  fireEvent.click(screen.getByRole('button', { name: 'Marker far' }));
  await pressDirections(scooterCard());
  expect(routeOnMap()).toHaveTextContent('shown 3 1');
  fireEvent.click(within(scooterCard()).getByRole('button', { name: 'Close scooter details' }));
  expect(routeOnMap()).toHaveTextContent('none');
  expect(screen.getByTestId('selected')).toHaveTextContent('none');
  expect(walks).toHaveLength(2);
});

it('walks to a parking bay too, and keeps the bay and its way below the zoom of bays', async () => {
  const walks = stubServer(() => data([], [FAR_BAY]));
  await mountLocated();
  fireEvent.click(screen.getByRole('button', { name: 'Parking bay' }));
  const bayCard = () => screen.getByRole('group', { name: 'Lime parking bay' });
  expect(document.querySelector('.card-title p')).toHaveTextContent(/^Bay · ≈5 min walk$/);
  track.mockClear();

  await pressDirections(bayCard());
  expect(walks).toEqual([{ method: 'POST', from: HERE, to: [FAR_BAY.lat, FAR_BAY.lng] }]);
  expect(routeOnMap()).toHaveTextContent('shown 3 1');
  expect(document.querySelector('.card-title p')).toHaveTextContent(/^Bay · ≈6 min walk$/);
  expect(track).toHaveBeenCalledWith('directions_open', { provider: 'lime', target: 'parking', result: 'route' });
  expect(track).toHaveBeenCalledWith('route_result', { result: 'success' });

  // Further out no bays are shown, but the one walked to stays, with its card and its way.
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Zoom to 15' })); });
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(screen.getByTestId('parking')).toHaveTextContent('1');
  expect(within(bayCard()).getByRole('button', { name: 'Hide route' })).toBeVisible();
  expect(routeOnMap()).toHaveTextContent('shown 3 1');

  fireEvent.click(within(bayCard()).getByRole('button', { name: 'Close parking details' }));
  expect(routeOnMap()).toHaveTextContent('none');
  expect(screen.getByTestId('parking')).toHaveTextContent('0');
});

it('keeps the scooter walked to and its card while the map is away from it, its provider switched off too', async () => {
  stubServer(() => data([FAR]));
  await mountLocated();
  fireEvent.click(screen.getByRole('button', { name: 'Marker far' }));
  await pressDirections(scooterCard());

  // Dragged out of view, where the data does not have it: without a walk the card would close.
  viewport.bounds = { south: 47.40, west: 8.52, north: 47.43, east: 8.57 };
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Zoom to 16' })); });
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(screen.getByRole('button', { name: 'Marker far' })).toBeInTheDocument();
  expect(screen.getByTestId('vehicles')).toHaveTextContent('1');
  expect(screen.getByTestId('selected')).toHaveTextContent('lime:far');
  expect(within(scooterCard()).getByRole('button', { name: 'Hide route' })).toBeVisible();
  expect(routeOnMap()).toHaveTextContent('shown 3 1');
  // Data for another area says nothing of whether it was taken.
  await refreshData();
  await refreshData();
  expect(screen.queryByText(TAKEN)).toBeNull();
  expect(routeOnMap()).toHaveTextContent('shown 3 1');

  // As in the apps: the walk is what the rider is doing, the filters are for browsing.
  fireEvent.click(screen.getByRole('button', { name: 'Lime in the filters' }));
  expect(within(scooterCard()).getByRole('button', { name: 'Hide route' })).toBeVisible();
  expect(routeOnMap()).toHaveTextContent('shown 3 1');
  expect(screen.getByRole('button', { name: 'Marker far' })).toBeInTheDocument();
  expect(screen.getByTestId('selected')).toHaveTextContent('lime:far');

  fireEvent.click(within(scooterCard()).getByRole('button', { name: 'Close scooter details' }));
  expect(routeOnMap()).toHaveTextContent('none');
  expect(screen.getByTestId('selected')).toHaveTextContent('none');
  fireEvent.click(screen.getByRole('button', { name: 'Lime in the filters' }));
  expect(screen.queryByRole('group', { name: 'Lime scooter' })).toBeNull();
  expect(screen.getByTestId('vehicles')).toHaveTextContent('0');
});

it('keeps a walk, its scooter on the map and its card when its app is switched off, and closes a card without one', async () => {
  let vehicles = [FAR];
  stubServer(() => data(vehicles));
  await mountLocated();
  fireEvent.click(screen.getByRole('button', { name: 'Marker far' }));
  await pressDirections(scooterCard());

  fireEvent.click(screen.getByRole('button', { name: 'Lime in the filters' }));
  expect(within(scooterCard()).getByRole('button', { name: 'Hide route' })).toBeVisible();
  expect(routeOnMap()).toHaveTextContent('shown 3 1');
  expect(screen.getByTestId('vehicles')).toHaveTextContent('1');
  expect(screen.getByRole('button', { name: 'Marker far' })).toBeInTheDocument();
  await refreshData();
  expect(routeOnMap()).toHaveTextContent('shown 3 1');
  expect(screen.getByTestId('vehicles')).toHaveTextContent('1');

  // The route hidden, it is a card like any other, and goes with its app.
  fireEvent.click(within(scooterCard()).getByRole('button', { name: 'Hide route' }));
  expect(screen.queryByRole('group', { name: 'Lime scooter' })).toBeNull();
  expect(screen.getByTestId('selected')).toHaveTextContent('none');
  expect(screen.getByTestId('vehicles')).toHaveTextContent('0');

  fireEvent.click(screen.getByRole('button', { name: 'Lime in the filters' }));
  fireEvent.click(screen.getByRole('button', { name: 'Marker far' }));
  fireEvent.click(screen.getByRole('button', { name: 'Lime in the filters' }));
  expect(screen.queryByRole('group', { name: 'Lime scooter' })).toBeNull();
  expect(screen.getByTestId('selected')).toHaveTextContent('none');

  // Taken, the walk is over: its card goes with its app, as in the apps.
  fireEvent.click(screen.getByRole('button', { name: 'Lime in the filters' }));
  fireEvent.click(screen.getByRole('button', { name: 'Marker far' }));
  await pressDirections(scooterCard());
  fireEvent.click(screen.getByRole('button', { name: 'Lime in the filters' }));
  vehicles = [];
  await refreshData();
  expect(routeOnMap()).toHaveTextContent('shown 3 1');
  await refreshData();
  expect(screen.queryByRole('group', { name: 'Lime scooter' })).toBeNull();
  expect(routeOnMap()).toHaveTextContent('none');
  expect(screen.getByTestId('vehicles')).toHaveTextContent('0');
});

it('keeps a bay walked to and its card when its app is switched off', async () => {
  stubServer(() => data([], [FAR_BAY]));
  await mountLocated();
  fireEvent.click(screen.getByRole('button', { name: 'Parking bay' }));
  const bayCard = () => screen.getByRole('group', { name: 'Lime parking bay' });
  await pressDirections(bayCard());

  fireEvent.click(screen.getByRole('button', { name: 'Lime in the filters' }));
  expect(within(bayCard()).getByRole('button', { name: 'Hide route' })).toBeVisible();
  expect(routeOnMap()).toHaveTextContent('shown 3 1');
  expect(screen.getByTestId('parking')).toHaveTextContent('1');

  fireEvent.click(within(bayCard()).getByRole('button', { name: 'Hide route' }));
  expect(screen.queryByRole('group', { name: 'Lime parking bay' })).toBeNull();
  expect(screen.getByTestId('parking')).toHaveTextContent('0');
});

it('says the scooter walked to was taken once two updates of the data that would show it no longer have it', async () => {
  let vehicles = [FAR];
  stubServer(() => data(vehicles));
  await mountLocated();
  fireEvent.click(screen.getByRole('button', { name: 'Marker far' }));
  await pressDirections(scooterCard());

  // Missing from one update: it may be back with the next, so the way stays.
  vehicles = [];
  await refreshData();
  expect(screen.queryByText(TAKEN)).toBeNull();
  expect(routeOnMap()).toHaveTextContent('shown 3 1');
  expect(screen.getByRole('button', { name: 'Marker far' })).toBeInTheDocument();
  vehicles = [FAR];
  await refreshData();
  vehicles = [];
  await refreshData();
  expect(screen.queryByText(TAKEN)).toBeNull();

  // Missing from a second, later update as well.
  await refreshData();
  expect(within(scooterCard()).getByText(TAKEN)).toBeVisible();
  expect(routeOnMap()).toHaveTextContent('gone 0 null');
  expect(within(scooterCard()).queryByRole('link')).toBeNull();
  expect(within(scooterCard()).queryByRole('button', { name: /^(Directions|Hide route)$/ })).toBeNull();
});

it('says the scooter walked to was taken from two reads of its app, while another app in view holds the time of the data', async () => {
  // Bird's feed in view was last read 6 minutes ago: every answer has that time as its own, and only Lime's
  // own time says when Lime's scooters were read again.
  const bird: Vehicle = { ...OTHER, provider: 'bird', vehicle_id: 'bird' };
  const elsewhere: Vehicle = { ...OTHER, vehicle_id: 'elsewhere', lng: OTHER.lng + 0.001 };
  const birdRead = new Date(Date.now() - 6 * 60_000).toISOString();
  let limeRead = new Date().toISOString();
  let vehicles = [FAR, elsewhere, bird];
  stubServer(() => data(vehicles, [], { generatedAt: birdRead, shownSince: { lime: limeRead, bird: birdRead } }));
  await mountLocated();
  fireEvent.click(screen.getByRole('button', { name: 'Marker far' }));
  await pressDirections(scooterCard());

  // Lime read again without it, then that read served again for minutes: nothing more is known of it.
  vehicles = [elsewhere, bird];
  limeRead = new Date().toISOString();
  for (let minute = 0; minute < 4; minute++) {
    await refreshData();
    expect(screen.queryByText(TAKEN)).toBeNull();
    expect(routeOnMap()).toHaveTextContent('shown 3 1');
  }

  // A second read of Lime without it.
  limeRead = new Date().toISOString();
  await refreshData();
  expect(within(scooterCard()).getByText(TAKEN)).toBeVisible();
  expect(routeOnMap()).toHaveTextContent('gone 0 null');
});

it('says the scooter walked to was taken only once every group of its app in view was read after the one that missed it', async () => {
  // Two of Lime's groups in view, the walked scooter's (A) and another (B), each read on its own: the app's oldest
  // read (shownSince) moves when B is read or the view moves, with A read once without the scooter (fresh-eyes
  // review of 14 November 2026, cache finding 1).
  const start = Date.now();
  const at = (seconds: number) => new Date(start + seconds * 1000).toISOString();
  const elsewhere: Vehicle = { ...OTHER, vehicle_id: 'elsewhere', lng: OTHER.lng + 0.001 };
  let vehicles = [FAR, elsewhere];
  let reads = { a: -70, b: -40, bInView: true };
  stubServer(() => {
    const shown = reads.bInView ? [reads.a, reads.b] : [reads.a];
    return data(vehicles, [], { shownSince: { lime: at(Math.min(...shown)) }, readThrough: { lime: at(Math.max(...shown)) } });
  });
  await mountLocated();
  fireEvent.click(screen.getByRole('button', { name: 'Marker far' }));
  await pressDirections(scooterCard());

  // A read again without it: missed once, with A's read the newest.
  vehicles = [elsewhere];
  reads = { ...reads, a: -10 };
  await refreshData();
  expect(screen.queryByText(TAKEN)).toBeNull();
  // B alone read again: Lime's oldest read is A's, the same that missed it.
  reads = { ...reads, b: 20 };
  await refreshData();
  expect(screen.queryByText(TAKEN)).toBeNull();
  expect(routeOnMap()).toHaveTextContent('shown 3 1');
  // B leaves the view, and comes back: nothing read again.
  reads = { ...reads, b: -40, bInView: false };
  await refreshData();
  reads = { ...reads, b: 20, bInView: true };
  await refreshData();
  expect(screen.queryByText(TAKEN)).toBeNull();

  // A read again without it: taken.
  reads = { ...reads, a: 50 };
  await refreshData();
  expect(within(scooterCard()).getByText(TAKEN)).toBeVisible();
  expect(routeOnMap()).toHaveTextContent('gone 0 null');
});

it('keeps where a scooter taken was beside its card, and gives Directions back if it returns', async () => {
  let vehicles = [FAR];
  stubServer(() => data(vehicles));
  await mountLocated();
  fireEvent.click(screen.getByRole('button', { name: 'Marker far' }));
  await pressDirections(scooterCard());
  vehicles = [];
  await refreshData();
  await refreshData();
  expect(within(scooterCard()).getByText(TAKEN)).toBeVisible();
  // The map draws it as where it was, so that a card beside its marker keeps its place.
  expect(routeOnMap()).toHaveTextContent('gone 0 null');
  expect(screen.getByRole('button', { name: 'Marker far' })).toBeInTheDocument();
  expect(screen.getByTestId('selected')).toHaveTextContent('lime:far');

  vehicles = [FAR];
  await refreshData();
  expect(screen.queryByText(TAKEN)).toBeNull();
  expect(routeOnMap()).toHaveTextContent('none');
  expect(within(scooterCard()).getByRole('button', { name: 'Directions' })).toBeVisible();
});

it('leaves the card of a walk that failed to the view, as any other', async () => {
  stubServer(() => data([FAR]), () => Response.json({ reason: 'no_route' }, { status: 422 }));
  await mountLocated();
  fireEvent.click(screen.getByRole('button', { name: 'Marker far' }));
  await pressDirections(scooterCard());
  expect(routeOnMap()).toHaveTextContent('failed 0 null');

  viewport.bounds = { south: 47.40, west: 8.52, north: 47.43, east: 8.57 };
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Zoom to 16' })); });
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(screen.queryByRole('group', { name: 'Lime scooter' })).toBeNull();
  expect(routeOnMap()).toHaveTextContent('none');
  expect(screen.getByTestId('vehicles')).toHaveTextContent('0');
});

it('never takes the scooter walked to for gone from data that cannot tell', async () => {
  let vehicles = [FAR];
  let meta: Partial<ScooterResponse['meta']> = {};
  stubServer(() => data(vehicles, [], meta));
  await mountLocated();
  fireEvent.click(screen.getByRole('button', { name: 'Marker far' }));
  await pressDirections(scooterCard());
  vehicles = [];

  // A feed of Lime failed, the answer was cut short, the scooters came in groups, or the answer names no read of Lime's,
  // as while one of its groups in view has not completed one (scooterSnapshots: fresh-eyes review of 20 November 2026).
  for (const cannotTell of [
    { failedSources: ['national:lime_zurich'], partial: true },
    { truncated: true },
    { mode: 'clusters' as const },
    { shownSince: { bird: new Date(Date.now() + 60_000).toISOString() } },
  ]) {
    meta = cannotTell;
    await refreshData();
    await refreshData();
    expect(screen.queryByText(TAKEN)).toBeNull();
    expect(routeOnMap()).toHaveTextContent('shown 3 1');
  }

  // Further out the server leaves out the scooters under the minimum range.
  meta = {};
  fireEvent.click(screen.getByRole('button', { name: 'Zoom to 15' }));
  fireEvent.click(screen.getByRole('button', { name: 'At least 5 km in the filters' }));
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(vi.mocked(fetch).mock.calls.at(-1)![0]).toContain('minRange=5000');
  await refreshData();
  expect(screen.queryByText(TAKEN)).toBeNull();
  expect(routeOnMap()).toHaveTextContent('shown 3 1');

  // Back at street level, where every scooter is sent: another provider's failed feed does not matter.
  meta = { failedSources: ['national:bird_zurich'], partial: true };
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Zoom to 16' })); });
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(screen.queryByText(TAKEN)).toBeNull();
  await refreshData();
  expect(within(scooterCard()).getByText(TAKEN)).toBeVisible();
});

it('follows the scooter walked to when its app gives it a new id a few metres away', async () => {
  let vehicles = [FAR];
  const walks = stubServer(() => data(vehicles));
  await mountLocated();
  fireEvent.click(screen.getByRole('button', { name: 'Marker far' }));
  await pressDirections(scooterCard());

  // Neither a Voi on the same spot nor a Lime 30 m away is it.
  vehicles = [{ ...FAR, provider: 'voi', vehicle_id: 'voi-here' }, { ...FAR, vehicle_id: 'lime-near', lat: FAR.lat + 0.00027 }];
  await refreshData();
  expect(screen.getByTestId('selected')).toHaveTextContent('lime:far');

  // The same Lime some 9 m on, under another id, is.
  vehicles = [{ ...FAR, vehicle_id: 'renamed', lat: FAR.lat + 0.00008 }];
  await refreshData();
  expect(screen.getByTestId('selected')).toHaveTextContent('lime:renamed');
  expect(within(scooterCard()).getByRole('button', { name: 'Hide route' })).toBeVisible();
  expect(routeOnMap()).toHaveTextContent('shown 3 1');
  expect(screen.getAllByRole('button', { name: /^Marker / }).map(marker => marker.textContent)).toEqual(['Marker renamed']);
  await refreshData();
  expect(screen.queryByText(TAKEN)).toBeNull();
  // Pressed on the map, it is the same walk.
  fireEvent.click(screen.getByRole('button', { name: 'Marker renamed' }));
  expect(routeOnMap()).toHaveTextContent('shown 3 1');
  expect(walks).toHaveLength(1);
});

it('does not hand the walk to another scooter of its app already listed beside it', async () => {
  // Some 9 m apart, as at a parking spot, the other almost flat.
  const neighbour: Vehicle = { ...FAR, vehicle_id: 'neighbour', lat: FAR.lat + 0.00008, battery: 10 };
  let vehicles = [FAR, neighbour];
  stubServer(() => data(vehicles));
  await mountLocated();
  fireEvent.click(screen.getByRole('button', { name: 'Marker far' }));
  await pressDirections(scooterCard());

  vehicles = [neighbour];
  await refreshData();
  expect(screen.getByTestId('selected')).toHaveTextContent('lime:far');
  expect(within(scooterCard()).getByText('Battery 80%')).toBeInTheDocument();
  await refreshData();
  expect(screen.getByTestId('selected')).toHaveTextContent('lime:far');
  expect(within(scooterCard()).getByText(TAKEN)).toBeVisible();
  expect(routeOnMap()).toHaveTextContent('gone 0 null');
});

// Some 9 m from FAR, as at a parking spot, almost flat.
const BESIDE: Vehicle = { ...FAR, vehicle_id: 'neighbour', lat: FAR.lat + 0.00008, battery: 10 };

/** Walks to FAR, with BESIDE listed beside it, through answers of `vehicles()`, groups from zoom 15 out as the server sends them. */
async function walkToFarBeside(vehicles: () => ScooterResponse) {
  stubServer(vehicles);
  const single = vi.mocked(fetch).getMockImplementation()!;
  vi.mocked(fetch).mockImplementation(async (input: string | URL | Request, init?: RequestInit) => {
    const url = String(input);
    if (url === '/api/walk' || Number(new URL(url, 'https://scootradar.test').searchParams.get('zoom')) > 15) {
      return single(input as string, init);
    }
    const listed = vehicles().vehicles;
    return Response.json({ ...data([]), clusters: [{ id: 'c', lat: FAR.lat, lng: FAR.lng, count: listed.length, providers: { lime: listed.length } }],
      meta: { ...data([]).meta, mode: 'clusters', zoom: 15, totalVehicles: listed.length } });
  });
  await mountLocated();
  fireEvent.click(screen.getByRole('button', { name: 'Marker far' }));
  await pressDirections(scooterCard());
  expect(routeOnMap()).toHaveTextContent('shown 3 1');
}
/** The page hidden, as on a phone locked, for `minutes`, then back. */
async function hideFor(minutes: number) {
  const visibility = (state: DocumentVisibilityState) => {
    Object.defineProperty(document, 'visibilityState', { configurable: true, get: () => state });
    document.dispatchEvent(new Event('visibilitychange'));
  };
  visibility('hidden');
  await act(async () => vi.advanceTimersByTimeAsync(minutes * 60_000));
  visibility('visible');
  await act(async () => vi.advanceTimersByTimeAsync(180));
}
const settle = () => act(async () => vi.advanceTimersByTimeAsync(180));

it('does not hand the walk to a scooter of its app that stood beside it while its app stood faded', async () => {
  let answer = () => data([FAR, BESIDE]);
  await walkToFarBeside(() => answer());

  // Lime is collected again: both stand faded where they were last seen, and the answer before lists neither.
  answer = () => ({ ...data([]), lastSeen: { vehicles: [FAR, BESIDE], clusters: [],
    providers: { lime: { seenAt: new Date(Date.now() - 120_000).toISOString(), updating: true } } } });
  await refreshData();
  // Lime's new positions: the scooter walked to is gone, the one beside it still stands there.
  answer = () => data([BESIDE]);
  await refreshData();
  expect(screen.getByTestId('selected')).toHaveTextContent('lime:far');
  expect(within(scooterCard()).getByText('Battery 80%')).toBeInTheDocument();
  await refreshData();
  expect(within(scooterCard()).getByText(TAKEN)).toBeVisible();
});

it('does not hand the walk to a scooter that stood beside it, after groups or another place in between', async () => {
  let vehicles = [FAR, BESIDE];
  await walkToFarBeside(() => data(vehicles));

  // Zoomed out to groups, and back to the street once it was taken.
  fireEvent.click(screen.getByRole('button', { name: 'Zoom to 15' }));
  await settle();
  expect(screen.getByTestId('selected')).toHaveTextContent('lime:far');
  vehicles = [BESIDE];
  fireEvent.click(screen.getByRole('button', { name: 'Zoom to 16' }));
  await settle();
  expect(screen.getByTestId('selected')).toHaveTextContent('lime:far');
  expect(within(scooterCard()).getByText('Battery 80%')).toBeInTheDocument();

  // Panned away, and back: the one beside it is still not it.
  viewport.bounds = { south: 47.40, west: 8.52, north: 47.43, east: 8.57 };
  fireEvent.click(screen.getByRole('button', { name: 'Zoom to 16' }));
  await settle();
  viewport.bounds = { south: 47.36, west: 8.52, north: 47.39, east: 8.57 };
  fireEvent.click(screen.getByRole('button', { name: 'Zoom to 16' }));
  await settle();
  expect(screen.getByTestId('selected')).toHaveTextContent('lime:far');
  expect(within(scooterCard()).getByText(TAKEN)).toBeVisible();
});

it('does not hand the walk to the scooter beside it under a new id, after a phone locked or a deploy', async () => {
  let vehicles = [FAR, BESIDE];
  await walkToFarBeside(() => data(vehicles));

  // Locked for 6 minutes on the way: the one beside it is back under an id of its own, the one walked to is gone.
  vehicles = [{ ...BESIDE, vehicle_id: 'neighbour-renewed' }];
  await hideFor(6);
  expect(screen.getByTestId('selected')).toHaveTextContent('lime:far');
  expect(within(scooterCard()).getByText('Battery 80%')).toBeInTheDocument();

  // A deploy renames every scooter: still not it, and a second read without it says it was taken.
  vehicles = [{ ...BESIDE, vehicle_id: 'neighbour-deployed' }];
  await refreshData();
  expect(screen.getByTestId('selected')).toHaveTextContent('lime:far');
  expect(within(scooterCard()).getByText(TAKEN)).toBeVisible();
});

it('follows the scooter walked to under a new id beside the one renamed with it, as after a deploy or every read of Bird', async () => {
  const bird: Vehicle = { ...FAR, provider: 'bird', vehicle_id: 'bird-1' };
  const birdBeside: Vehicle = { ...BESIDE, provider: 'bird', vehicle_id: 'beside-1' };
  let vehicles = [FAR, BESIDE, bird, birdBeside];
  stubServer(() => data(vehicles));
  await mountLocated();
  fireEvent.click(screen.getByRole('button', { name: 'Marker bird-1' }));
  const birdCard = () => screen.getByRole('group', { name: 'Bird scooter' });
  await pressDirections(birdCard());

  // Every scooter under a new id on each read, each where it stood or a metre or two on.
  for (let read = 2; read <= 4; read++) {
    vehicles = [{ ...FAR, vehicle_id: `far-${read}` }, { ...BESIDE, vehicle_id: `neighbour-${read}` },
      { ...bird, vehicle_id: `bird-${read}`, lat: bird.lat - read * 0.00001 }, { ...birdBeside, vehicle_id: `beside-${read}` }];
    await refreshData();
    expect(screen.getByTestId('selected')).toHaveTextContent(`bird:bird-${read}`);
    expect(within(birdCard()).getByText('Battery 80%')).toBeInTheDocument();
    expect(routeOnMap()).toHaveTextContent('shown 3 1');
  }

  // Taken: only the one beside it, under a new id on each read, and two reads say so.
  vehicles = [{ ...birdBeside, vehicle_id: 'beside-5' }];
  await refreshData();
  expect(screen.getByTestId('selected')).toHaveTextContent('bird:bird-4');
  vehicles = [{ ...birdBeside, vehicle_id: 'beside-6' }];
  await refreshData();
  expect(screen.getByTestId('selected')).toHaveTextContent('bird:bird-4');
  expect(within(birdCard()).getByText(TAKEN)).toBeVisible();
});

// A metre north, in degrees of latitude.
const METRE = 1 / 111_195;

it('keeps no copy of the scooter walked to that was refused as one beside it, and follows its next one', async () => {
  // A Bird 4 m from another with the same battery, both under a new id on each read.
  const bird: Vehicle = { ...FAR, provider: 'bird', vehicle_id: 'bird-1' };
  const birdBeside: Vehicle = { ...bird, vehicle_id: 'beside-1', lat: bird.lat + 4 * METRE };
  let vehicles = [bird, birdBeside];
  stubServer(() => data(vehicles));
  await mountLocated();
  fireEvent.click(screen.getByRole('button', { name: 'Marker bird-1' }));
  const birdCard = () => screen.getByRole('group', { name: 'Bird scooter' });
  await pressDirections(birdCard());

  // Placed 2.5 m on, toward the other: nearer where that one stood than where it stood, it is not followed.
  vehicles = [{ ...bird, vehicle_id: 'bird-2', lat: bird.lat + 2.5 * METRE }, { ...birdBeside, vehicle_id: 'beside-2' }];
  await refreshData();
  expect(screen.getByTestId('selected')).toHaveTextContent('bird:bird-1');
  // Then 1.4 m from where it stood, 2.6 m from where the other stood and 1.1 m from the copy refused: it is.
  vehicles = [{ ...bird, vehicle_id: 'bird-3', lat: bird.lat + 1.4 * METRE }, { ...birdBeside, vehicle_id: 'beside-3' }];
  await refreshData();
  expect(screen.getByTestId('selected')).toHaveTextContent('bird:bird-3');
  expect(within(birdCard()).queryByText(TAKEN)).toBeNull();
  expect(routeOnMap()).toHaveTextContent('shown 3 1');
});

it('tells the scooter walked to from another of its app at the same spot by its battery', async () => {
  // Two Birds at the same spot, as two Ponys in Liège, both under a new id on each read.
  const bird: Vehicle = { ...FAR, provider: 'bird', vehicle_id: 'bird-1', battery: 54 };
  const birdBeside: Vehicle = { ...bird, vehicle_id: 'beside-1', battery: 80 };
  let vehicles = [bird, birdBeside];
  stubServer(() => data(vehicles));
  await mountLocated();
  fireEvent.click(screen.getByRole('button', { name: 'Marker bird-1' }));
  const birdCard = () => screen.getByRole('group', { name: 'Bird scooter' });
  await pressDirections(birdCard());

  // The one with its battery is it, listed after the other or before it.
  vehicles = [{ ...birdBeside, vehicle_id: 'beside-2' }, { ...bird, vehicle_id: 'bird-2' }];
  await refreshData();
  expect(screen.getByTestId('selected')).toHaveTextContent('bird:bird-2');
  expect(within(birdCard()).getByText('Battery 54%')).toBeInTheDocument();
  vehicles = [{ ...bird, vehicle_id: 'bird-3', lat: bird.lat + METRE }, { ...birdBeside, vehicle_id: 'beside-3' }];
  await refreshData();
  expect(screen.getByTestId('selected')).toHaveTextContent('bird:bird-3');
  expect(routeOnMap()).toHaveTextContent('shown 3 1');

  // Taken: the other one alone, under a new id on each read, is not it, and two reads say so.
  vehicles = [{ ...birdBeside, vehicle_id: 'beside-4' }];
  await refreshData();
  expect(screen.getByTestId('selected')).toHaveTextContent('bird:bird-3');
  vehicles = [{ ...birdBeside, vehicle_id: 'beside-5' }];
  await refreshData();
  expect(screen.getByTestId('selected')).toHaveTextContent('bird:bird-3');
  expect(within(birdCard()).getByText(TAKEN)).toBeVisible();
});

it('follows the Bird walked to from where it stood faded under the id of a read the page never had', async () => {
  const bird: Vehicle = { ...FAR, provider: 'bird', vehicle_id: 'bird-1' };
  const renamed: Vehicle = { ...bird, vehicle_id: 'bird-2' };
  let answer = () => data([bird]);
  stubServer(() => answer());
  await mountLocated();
  fireEvent.click(screen.getByRole('button', { name: 'Marker bird-1' }));
  const birdCard = () => screen.getByRole('group', { name: 'Bird scooter' });
  await pressDirections(birdCard());

  // Bird is collected again: the scooter stands faded where it was last seen, under the id of a read between two answers.
  answer = () => ({ ...data([]), lastSeen: { vehicles: [renamed], clusters: [],
    providers: { bird: { seenAt: new Date(Date.now() - 120_000).toISOString(), updating: true } } } });
  await refreshData();
  expect(screen.getByTestId('selected')).toHaveTextContent('bird:bird-1');
  // Bird's new positions list it under that id, where it stood.
  answer = () => data([renamed]);
  await refreshData();
  expect(screen.getByTestId('selected')).toHaveTextContent('bird:bird-2');
  await refreshData();
  expect(within(birdCard()).queryByText(TAKEN)).toBeNull();
  expect(routeOnMap()).toHaveTextContent('shown 3 1');
});

for (const backAs of ['far', 'far-renewed']) {
  it(`gives a scooter said to be taken its card and Directions back when it is listed again where it stood as "${backAs}"`, async () => {
    let vehicles = [FAR];
    stubServer(() => data(vehicles));
    await mountLocated();
    fireEvent.click(screen.getByRole('button', { name: 'Marker far' }));
    await pressDirections(scooterCard());
    vehicles = [];
    await refreshData();
    await refreshData();
    expect(within(scooterCard()).getByText(TAKEN)).toBeVisible();

    // Hidden by its app for 6 minutes, as a reserved scooter is, and back under the cache's new id for it.
    await act(async () => vi.advanceTimersByTimeAsync(5 * 60_000));
    vehicles = [{ ...FAR, vehicle_id: backAs }];
    await refreshData();
    expect(screen.queryByText(TAKEN)).toBeNull();
    expect(within(scooterCard()).getByRole('button', { name: 'Directions' })).toBeVisible();
    expect(screen.getByTestId('selected')).toHaveTextContent(`lime:${backAs}`);
  });
}

it('closes the card of a scooter taken while the phone was locked, rather than move it to the one beside it under a new id', async () => {
  let vehicles = [FAR, BESIDE];
  stubServer(() => data(vehicles));
  await mountLocated();
  fireEvent.click(screen.getByRole('button', { name: 'Marker far' }));
  expect(within(scooterCard()).getByText('Battery 80%')).toBeInTheDocument();

  vehicles = [{ ...BESIDE, vehicle_id: 'neighbour-renewed' }];
  await hideFor(6);
  expect(screen.getByTestId('selected')).toHaveTextContent('none');
  expect(screen.queryByRole('group', { name: 'Lime scooter' })).toBeNull();
});

it('rejects a renamed neighbour whose battery shifted to the target level', async () => {
  const neighbour = { ...BESIDE, battery: 81, lat: FAR.lat + 0.000108 };
  let vehicles = [FAR, neighbour];
  stubServer(() => data(vehicles));
  await mountLocated();
  fireEvent.click(screen.getByRole('button', { name: 'Marker far' }));
  await pressDirections(scooterCard());
  vehicles = [{ ...neighbour, vehicle_id: 'renamed', battery: FAR.battery }];
  await refreshData();
  await refreshData();
  expect(within(scooterCard()).getByText(TAKEN)).toBeVisible();
});

it('forgets the scooters beside the one of a card once another is chosen', async () => {
  let vehicles = [FAR, BESIDE];
  stubServer(() => data(vehicles));
  await mountLocated();
  fireEvent.click(screen.getByRole('button', { name: 'Marker far' }));
  fireEvent.click(screen.getByRole('button', { name: 'Marker neighbour' }));
  expect(within(scooterCard()).getByText('Battery 10%')).toBeInTheDocument();

  // The scooter now chosen under a new id where it stood is still it.
  vehicles = [FAR, { ...BESIDE, vehicle_id: 'neighbour-renewed' }];
  await refreshData();
  expect(screen.getByTestId('selected')).toHaveTextContent('lime:neighbour-renewed');
  expect(within(scooterCard()).getByText('Battery 10%')).toBeInTheDocument();
});

it('keeps a card on its scooter when its app gives it a new id, and closes it when someone takes it', async () => {
  const neighbour: Vehicle = { ...FAR, vehicle_id: 'neighbour', lat: FAR.lat + 0.00009 };
  let vehicles = [FAR, neighbour];
  stubServer(() => data(vehicles));
  await mountLocated();
  fireEvent.click(screen.getByRole('button', { name: 'Marker far' }));
  const card = scooterCard();

  // Under a new id, as Bird's are on each read: the Lime newly listed some 9 m on, away from the one beside it, is
  // it, not the one listed before that now stands where it stood.
  const renamed: Vehicle = { ...FAR, vehicle_id: 'renamed', lat: FAR.lat - 0.00008 };
  vehicles = [renamed, { ...neighbour, lat: FAR.lat }];
  await refreshData();
  expect(screen.getByTestId('selected')).toHaveTextContent('lime:renamed');
  expect(scooterCard()).toBe(card);

  // Gone, with only the scooter listed before beside it: it was taken.
  vehicles = [{ ...neighbour, lat: FAR.lat }];
  await refreshData();
  expect(screen.getByTestId('selected')).toHaveTextContent('none');
  expect(screen.queryByRole('group', { name: 'Lime scooter' })).toBeNull();
});

it('leaves a walk of more than 10 km to Google Maps', async () => {
  const walks = stubServer(() => data([FAR]));
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  fireEvent.click(screen.getByRole('button', { name: 'Search Lungern' }));
  fireEvent.click(screen.getByRole('button', { name: 'Marker far' }));
  track.mockClear();

  const directions = within(scooterCard()).getByRole('link', { name: 'Directions' });
  expect(directions).toHaveAttribute('href', 'https://www.google.com/maps/dir/?api=1&destination=47.379%2C8.545&travelmode=walking');
  fireEvent.click(directions);
  await act(async () => vi.advanceTimersByTimeAsync(0));
  expect(track.mock.calls).toEqual([['directions_open', { provider: 'lime', target: 'vehicle', result: 'maps' }]]);
  expect(walks).toEqual([]);
  expect(routeOnMap()).toHaveTextContent('none');
});

it('offers Google Maps when no walking route is found, and says when none can be loaded', async () => {
  let failure = { status: 422, reason: 'no_route' };
  const walks = stubServer(() => data([FAR]), () => Response.json({ reason: failure.reason }, { status: failure.status }));
  await mountLocated();
  fireEvent.click(screen.getByRole('button', { name: 'Marker far' }));
  track.mockClear();

  await pressDirections(scooterCard());
  expect(within(scooterCard()).getByText('Couldn’t find a walking route.')).toBeVisible();
  const maps = within(scooterCard()).getByRole('link', { name: 'Open in Google Maps' });
  expect(maps).toHaveAttribute('href', expect.stringContaining('travelmode=walking'));
  expect(routeOnMap()).toHaveTextContent('failed 0 null');
  expect(track).toHaveBeenCalledWith('route_result', { result: 'no_route' });
  fireEvent.click(maps);
  expect(track).toHaveBeenLastCalledWith('directions_open', { provider: 'lime', target: 'vehicle', result: 'maps' });
  // Nothing is drawn: a tap on the map closes the card again.
  fireEvent.click(screen.getByRole('button', { name: 'Tap the map' }));
  expect(screen.queryByRole('group', { name: 'Lime scooter' })).toBeNull();

  failure = { status: 503, reason: 'busy' };
  fireEvent.click(screen.getByRole('button', { name: 'Marker far' }));
  await pressDirections(scooterCard());
  expect(within(scooterCard()).getByText('Walking routes can’t be loaded right now.')).toBeVisible();
  expect(within(scooterCard()).getByRole('link', { name: 'Open in Google Maps' })).toBeVisible();
  expect(track).toHaveBeenCalledWith('route_result', { result: 'busy' });
  expect(walks).toHaveLength(2);
});

it('explains an area without scooter data and makes the closest city the place', async () => {
  // Lungern: no operator serves it.
  viewport.bounds = { south: 46.76, west: 8.13, north: 46.79, east: 8.18 };
  const body = response();
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ ...body, vehicles: [], parking: [], providers: {},
    meta: { ...body.meta, totalVehicles: 0 } })));
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(screen.getByRole('heading', { name: 'No scooter data here yet' })).toBeVisible();
  expect(dockCount()).toBeNull();
  // The second line of the search bar describes the place, not where the map is now:
  // a place with scooter data keeps its line when the map is moved to an area without.
  fireEvent.click(screen.getByRole('button', { name: 'Search Zürich HB' }));
  expect(screen.getByRole('heading', { name: 'No scooter data here yet' })).toBeVisible();
  expect(screen.getByTestId('place-has-data')).toHaveTextContent('true');
  // A place without scooter data does not promise scooters near it.
  fireEvent.click(screen.getByRole('button', { name: 'Search Lungern' }));
  expect(screen.getByTestId('place-has-data')).toHaveTextContent('false');
  const cities = within(screen.getByRole('group', { name: 'Closest cities' })).getAllByRole('button');
  expect(cities.map(city => city.textContent)).toEqual([
    expect.stringMatching(/^Bern · \d+ km$/), expect.stringMatching(/ km$/), expect.stringMatching(/ km$/),
  ]);
  cities[0].focus();
  fireEvent.click(cities[0]);
  expect(screen.getByTestId('focus')).toHaveTextContent(/^46\.\d+,7\.\d+ zoom 13$/);
  // The city replaces the place without scooter data, so walking times start in the city.
  expect(screen.getByTestId('bar')).toHaveTextContent('Bern');
  expect(screen.getByTestId('place-has-data')).toHaveTextContent('true');
  expect(screen.getByTestId('recent')).toHaveTextContent(/^Bern/);
  // The chip leaves with its card once the map has arrived: the focus is handed on before it does.
  expect(screen.getByRole('button', { name: 'Open the search' })).toHaveFocus();
});

it('says how many scooters the filters hide and brings them back', async () => {
  keepOnly('hopp');
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(screen.getByTestId('vehicles')).toHaveTextContent('0');
  expect(screen.getByRole('heading', { name: '1 scooter hidden by your filters' })).toBeVisible();
  expect(screen.getByText('Hopp only')).toBeVisible();
  screen.getByRole('button', { name: 'Show all' }).focus();
  fireEvent.click(screen.getByRole('button', { name: 'Show all' }));
  expect(screen.getByTestId('vehicles')).toHaveTextContent('1');
  expect(dockCount()).toHaveTextContent(/^1\s*scooter on this map$/);
  // The button went with its card; the focus is not left on nothing.
  expect(screen.getByRole('button', { name: 'Open the search' })).toHaveFocus();
});

it('tells the filters what the map will show, what each provider has in view and who is not sharing data', async () => {
  const body = response();
  body.vehicles.push({ ...body.vehicles[0], provider: 'voi', vehicle_id: 'two', battery: 40 });
  // Dott shows nothing here. A feed of Voi failed too, but another one has a scooter on screen.
  body.meta.failedSources = ['national:dott_zurich', 'national:voi_winterthur'];
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(body)));
  mount();
  const filters = () => JSON.parse(screen.getByTestId('filters').textContent!);
  // Nothing has answered yet: there is no count to promise.
  expect(filters()).toEqual({ show: null, counts: {}, down: [], active: false });
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(filters()).toEqual({ show: 2, counts: { lime: 1, voi: 1 }, down: ['dott'], active: false });
  expect(screen.getByText('No data from Dott right now.')).toBeVisible();

  // Counts follow the range minimum and ignore the provider choice, so each row says what it would add.
  // Voi's only scooter, at 40% of the 10 km of an app the answer gives no figure for, is now hidden by the
  // rider's own choice: that does not make Voi down.
  fireEvent.click(screen.getByRole('button', { name: 'At least 5 km in the filters' }));
  expect(filters()).toEqual({ show: 1, counts: { lime: 1 }, down: ['dott'], active: true });
  fireEvent.click(screen.getByRole('button', { name: 'Lime in the filters' }));
  expect(filters()).toEqual({ show: 0, counts: { lime: 1 }, down: ['dott'], active: true });
  expect(screen.queryByRole('button', { name: 'Voi: no data right now' })).not.toBeInTheDocument();
});

it('lists the providers of each type apart with Both chosen, and hides one app\'s bikes and keeps its scooters (Desk [552])', async () => {
  localStorage.setItem('scooters-params', JSON.stringify({ vehicles: 'scooter,bike' }));
  const body = response();
  const bike = (provider: string, id: string): Vehicle => ({ ...body.vehicles[0], provider, vehicle_id: id, vehicle_type: 'ebike' });
  body.vehicles.push(bike('lime', 'lime-bike'), bike('publibike', 'pb-1'), bike('publibike', 'pb-2'));
  body.providers = { lime: 2, publibike: 2 };
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(body)));
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  const groups = () => JSON.parse(screen.getByTestId('provider-groups').textContent!);
  const [scooters, bikes] = groups();
  expect(scooters).toMatchObject({ kind: 'scooter', counts: { lime: 1 }, off: [] });
  expect(scooters.providers).toContain('lime');
  expect(bikes).toMatchObject({ kind: 'bike', counts: { lime: 1, publibike: 2 }, off: [] });
  expect(bikes.providers).toEqual(expect.arrayContaining(['lime', 'publibike']));
  expect(screen.getByTestId('vehicles')).toHaveTextContent('4');
  const all = () => screen.getByRole('button', { name: /^All providers/ });
  expect(all()).toHaveAttribute('aria-pressed', 'true');

  // Lime's bikes off: its scooter stays, PubliBike's bikes too, and the choice is kept apart from the scooters'.
  fireEvent.click(screen.getByRole('button', { name: 'Lime bikes in the filters' }));
  expect(screen.getByTestId('vehicles')).toHaveTextContent('3');
  // Lime's chip stays on, its scooter shown, but the dock's All no longer says everything is.
  expect(screen.getByRole('button', { name: /^Lime, / })).toHaveAttribute('aria-pressed', 'true');
  expect(all()).toHaveAttribute('aria-pressed', 'false');
  expect(groups()[1].off).toEqual(['lime']);
  expect(groups()[0].off).toEqual([]);
  expect(JSON.parse(localStorage.getItem('scooters-bike-providers-off')!)).toEqual(['lime']);
  expect(JSON.parse(localStorage.getItem('scooters-providers-off')!)).toEqual([]);
  expect(JSON.parse(screen.getByTestId('filters').textContent!).active).toBe(true);
});

it('counts and leads with only what a turned map shows, not the corners of its bounds', async () => {
  const body = response();
  // Inside the bounds but off the screen of the map turned 45°, and nearer Zürich HB than Voi's.
  body.vehicles[0] = { ...body.vehicles[0], lat: 47.386, lng: 8.528 };
  body.vehicles.push({ ...body.vehicles[0], provider: 'voi', vehicle_id: 'two', lat: 47.362, lng: 8.548 });
  body.parking = [{ id: 'bay', provider: 'lime', lat: 47.386, lng: 8.528, name: 'Bay', mandatory: true }];
  viewport.bounds = { south: 47.36, west: 8.52, north: 47.39, east: 8.57,
    corners: [[47.39, 8.545], [47.375, 8.57], [47.36, 8.545], [47.375, 8.52]] } as typeof viewport.bounds;
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(body)));
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(screen.getByTestId('vehicles')).toHaveTextContent('1');
  expect(screen.getByTestId('parking')).toHaveTextContent('0');
  expect(JSON.parse(screen.getByTestId('filters').textContent!)).toMatchObject({ show: 1, counts: { voi: 1 } });
  fireEvent.click(screen.getByRole('button', { name: 'Search Zürich HB' }));
  fireEvent.click(screen.getByRole('button', { name: /^Nearest scooter to Zürich HB: Voi,/ }));
  expect(screen.getByTestId('selected')).toHaveTextContent('voi:two');
});

it('names no provider as not sharing data while city totals are shown', async () => {
  const body = response();
  body.vehicles = [];
  body.clusters = [{ id: 'city:ch:zurich', lat: 47.377, lng: 8.542, count: 100, providers: { lime: 100 }, city: 'Zürich' }];
  body.meta = { ...body.meta, mode: 'clusters', zoom: 8, overview: true, refreshAfterSeconds: 3600, partial: true,
    failedSources: ['national:bird_zurich', 'france:dott_fr_lyon', 'city-overview'] };
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(body)));
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(screen.getByText('City totals · refreshed hourly')).toBeVisible();
  expect(JSON.parse(screen.getByTestId('filters').textContent!)).toMatchObject({ counts: { lime: 100 }, down: [] });
  expect(screen.queryByText(/No data from/)).not.toBeInTheDocument();
  expect(document.querySelector('.chip-down')).toBeNull();
});

it('names no provider as not sharing data from what was loaded for another view', async () => {
  const body = response();
  body.meta.failedSources = ['national:dott_zurich'];
  const fetcher = vi.fn<() => Promise<Response>>(async () => Response.json(body));
  vi.stubGlobal('fetch', fetcher);
  mount();
  const down = () => JSON.parse(screen.getByTestId('filters').textContent!).down;
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(down()).toEqual(['dott']);
  // A refresh of the same view that fails leaves what is on screen as it was.
  fetcher.mockRejectedValue(new Error('offline'));
  await act(async () => vi.advanceTimersByTimeAsync(60_000));
  expect(document.querySelector('.dock-retry, .sheet')).toHaveTextContent('Try again');
  expect(down()).toEqual(['dott']);

  // Another view is asked for and its answer does not come: nothing on screen speaks for it.
  fireEvent.click(screen.getByRole('button', { name: 'Zoom to 15' }));
  expect(down()).toEqual([]);
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(down()).toEqual([]);
  expect(screen.queryByText('No data from Dott right now.')).not.toBeInTheDocument();
  expect(document.querySelector('.chip-down')).toBeNull();
});

it('keeps naming a provider that is not sharing data while a move within the same area loads', async () => {
  const body = response();
  body.meta.failedSources = ['national:dott_zurich'];
  let answer: (response: Response) => void = () => {};
  const fetcher = vi.fn<() => Promise<Response>>(async () => Response.json(body));
  vi.stubGlobal('fetch', fetcher);
  mount();
  const down = () => JSON.parse(screen.getByTestId('filters').textContent!).down;
  const moveTo = (bounds: MapBounds) => {
    viewport.bounds = bounds;
    fireEvent.click(screen.getByRole('button', { name: 'Zoom to 16' }));
  };
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(down()).toEqual(['dott']);
  const notice = screen.getByText('No data from Dott right now.');
  const chip = document.querySelector('.chip-down');
  expect(chip).toHaveAccessibleName('Dott: no data right now');

  // Dragged north by half a screen: past what was loaded, so a load starts, and its answer takes a while.
  fetcher.mockImplementation(() => new Promise<Response>(resolve => { answer = resolve; }));
  moveTo({ south: 47.375, west: 8.52, north: 47.405, east: 8.57 });
  expect(fetcher).toHaveBeenCalledTimes(1);
  // Nothing in the dock moved: the same line and the same dashed chip, not new ones.
  expect(down()).toEqual(['dott']);
  expect(screen.getByText('No data from Dott right now.')).toBe(notice);
  expect(document.querySelector('.chip-down')).toBe(chip);
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(down()).toEqual(['dott']);
  expect(screen.getByText('No data from Dott right now.')).toBe(notice);
  // The answer decides: here Dott is sharing again.
  await act(async () => { answer(Response.json(response())); await vi.advanceTimersByTimeAsync(0); });
  expect(down()).toEqual([]);
  expect(screen.queryByText('No data from Dott right now.')).toBeNull();
  expect(document.querySelector('.chip-down')).toBeNull();
});

it('names no provider as not sharing data during the load that follows a jump to another area', async () => {
  const body = response();
  body.meta.failedSources = ['national:voiscooters.com'];
  const fetcher = vi.fn<() => Promise<Response>>(async () => Response.json(body));
  vi.stubGlobal('fetch', fetcher);
  mount();
  const down = () => JSON.parse(screen.getByTestId('filters').textContent!).down;
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(down()).toEqual(['voi']);

  // Winterthur, where Voi operates too: what Zürich showed says nothing about it.
  fetcher.mockImplementation(() => new Promise<Response>(() => {}));
  viewport.bounds = { south: 47.48, west: 8.70, north: 47.51, east: 8.75 };
  fireEvent.click(screen.getByRole('button', { name: 'Zoom to 16' }));
  expect(down()).toEqual([]);
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(down()).toEqual([]);
  expect(screen.queryByText('No data from Voi right now.')).toBeNull();
  expect(document.querySelector('.chip-down')).toBeNull();
});

/** Lime's scooter says its battery and not its range; Voi's its range alone, 12 km; Bird's both, 3 km. */
function rangesAndBatteries(batteryRanges?: Record<string, number>): ScooterResponse {
  const body = response();
  body.vehicles.push(
    { ...body.vehicles[0], provider: 'voi', vehicle_id: 'two', battery: null, range_m: 12_000 },
    { ...body.vehicles[0], provider: 'bird', vehicle_id: 'three', battery: 90, range_m: 3000 },
  );
  return batteryRanges ? { ...body, batteryRanges } : body;
}

it('filters by range, a scooter that reports only its battery by its app’s full battery, and keeps the minimum in the link and on the device', async () => {
  // The Lime reports 80% and no range: 80% of the 6 km its app's full battery is said to go falls short of 5 km.
  let batteryRanges: Record<string, number> | undefined = { lime: 6000 };
  const fetcher = vi.fn<(input: string) => Promise<Response>>(async () => Response.json(rangesAndBatteries(batteryRanges)));
  vi.stubGlobal('fetch', fetcher);
  mount();
  const filters = () => JSON.parse(screen.getByTestId('filters').textContent!);
  const minimums = () => screen.getByTestId('minimums').textContent;
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(filters()).toEqual({ show: 3, counts: { bird: 1, lime: 1, voi: 1 }, down: [], active: false });
  // The filters say what the answer's figures ask of each app's scooters.
  expect(screen.getByTestId('battery-ranges')).toHaveTextContent('{"lime":6000}');

  // A shorter range is left out, and the Lime whose battery would not take it so far.
  fireEvent.click(screen.getByRole('button', { name: 'At least 5 km in the filters' }));
  expect(filters()).toEqual({ show: 1, counts: { voi: 1 }, down: [], active: true });
  expect(screen.getByTestId('vehicles')).toHaveTextContent('1');
  expect(window.location.search).toBe('?minRange=5000');
  expect(JSON.parse(localStorage.getItem('scooters-params')!)).toEqual({ minRange: '5000' });

  // An answer without the figures: 80% of the 10 km of an app it does not name goes far enough.
  batteryRanges = undefined;
  await refreshData();
  expect(screen.getByTestId('battery-ranges')).toHaveTextContent('{}');
  expect(filters()).toEqual({ show: 2, counts: { lime: 1, voi: 1 }, down: [], active: true });

  // At street level the map filters single scooters itself; further out the server leaves them out.
  expect(fetcher.mock.calls.at(-1)![0]).not.toContain('minRange');
  fireEvent.click(screen.getByRole('button', { name: 'Zoom to 15' }));
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(fetcher.mock.calls.at(-1)![0]).toContain('minRange=5000');
  expect(fetcher.mock.calls.every(([input]) => !String(input).includes('minBattery'))).toBe(true);

  fireEvent.click(screen.getByRole('button', { name: 'Reset the filters' }));
  expect(minimums()).toBe('range 0');
  expect(window.location.search).toBe('');
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(fetcher.mock.calls.at(-1)![0]).not.toContain('minRange');
});

it('says what a range minimum hides, and that the scooters it leaves out are unknown once the server left them out', async () => {
  // The Lime at 80% of the 6 km a full battery of its app is said to go.
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ ...response(), batteryRanges: { lime: 6000 } })));
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  fireEvent.click(screen.getByRole('button', { name: 'At least 5 km in the filters' }));
  expect(screen.getByRole('heading', { name: '1 scooter hidden by your filters' })).toBeVisible();
  expect(screen.getByText('Range 5 km or more')).toBeVisible();

  fireEvent.click(screen.getByRole('button', { name: 'Zoom to 15' }));
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(screen.getByRole('heading', { name: 'No scooters match your filters here' })).toBeVisible();
});

it('reads a range minimum from a link, on a whole step of the units in use, and ignores a battery one', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  const opened = async (address: string) => {
    window.history.replaceState(null, '', address);
    const view = mount();
    await act(async () => vi.advanceTimersByTimeAsync(180));
    const said = [screen.getByTestId('minimums').textContent, window.location.search];
    view.unmount();
    return said;
  };
  expect(await opened('/map?minRange=5000')).toEqual(['range 5000', '?minRange=5000']);
  // Kilometres from 4,828 m, the 3 miles of a link from the US.
  expect(await opened('/map?minRange=4828')).toEqual(['range 5000', '?minRange=5000']);
  expect(await opened('/map?minRange=45000')).toEqual(['range 30000', '?minRange=30000']);
  // The battery minimum of a link from before the range minimum, beside one or alone, sets nothing.
  expect(await opened('/map?minBattery=30&minRange=5000')).toEqual(['range 5000', '?minRange=5000']);
  for (const wrong of ['-5000', '5000.5', '5km', '']) {
    localStorage.clear();
    expect(await opened(`/map?minRange=${wrong}`), wrong).toEqual(['range 0', '']);
  }
  localStorage.setItem('scooters-params', JSON.stringify({ minRange: '8000' }));
  expect(await opened('/map?minBattery=60')).toEqual(['range 8000', '?minRange=8000']);
  localStorage.setItem('scooters-params', JSON.stringify({ minBattery: '60' }));
  expect(await opened('/map')).toEqual(['range 0', '']);
  // The link's for its visit alone.
  expect(await opened('/map?minRange=8000')).toEqual(['range 8000', '?minRange=8000']);
  expect(await opened('/map')).toEqual(['range 0', '']);

  // In miles, the nearest whole mile: 5 km is 3 miles, 4,828 m.
  localStorage.clear();
  localStorage.setItem('scooters-units', 'imperial');
  expect(await opened('/map?minRange=5000')).toEqual(['range 4828', '?minRange=4828']);
});

it('promises no count in the filters while the answer for a new minimum is on its way', async () => {
  const fetcher = vi.fn<(input: string) => Promise<Response>>(async () => Response.json(response()));
  vi.stubGlobal('fetch', fetcher);
  mount();
  const show = () => JSON.parse(screen.getByTestId('filters').textContent!).show;
  await act(async () => vi.advanceTimersByTimeAsync(180));
  // Zoomed out, the server applies the minimum.
  fireEvent.click(screen.getByRole('button', { name: 'Zoom to 15' }));
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(show()).toBe(1);
  fireEvent.click(screen.getByRole('button', { name: 'At least 5 km in the filters' }));
  expect(show()).toBeNull();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(fetcher.mock.calls.at(-1)![0]).toContain('minRange=5000');
  expect(show()).toBe(1);
});

it('times out a stalled request, says so, and recovers with the next automatic refresh', async () => {
  const fetcher = vi.fn().mockImplementationOnce((_input: unknown, init: RequestInit) => new Promise((_resolve, reject) => {
    init.signal!.addEventListener('abort', () => reject(init.signal!.reason));
  })).mockImplementation(async () => Response.json(response()));
  vi.stubGlobal('fetch', fetcher);
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(20_180));
  expect(screen.getByRole('alert')).toHaveTextContent('ScootRadar took too long to respond.');
  await act(async () => vi.advanceTimersByTimeAsync(40_000));
  // The scooters twice; the zones are asked for beside them.
  expect(fetcher.mock.calls.filter(([input]) => String(input).startsWith('/api/scooters'))).toHaveLength(2);
  expect(screen.queryByRole('alert')).toBeNull();
  expect(screen.getByTestId('vehicles')).toHaveTextContent('1');
});

it('has no manual refresh on the map and no first-run card', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(screen.queryByRole('button', { name: /refresh/i })).toBeNull();
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.queryByText('Find a scooter nearby')).toBeNull();
});

it('labels the locate button until locating has worked once, and remembers only that it did', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  const getCurrentPosition = stubGeolocation(position);
  const first = mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(getCurrentPosition).not.toHaveBeenCalled();
  expect(screen.getByTestId('focus')).toHaveTextContent('none');
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Near me' })); });
  expect(getCurrentPosition).toHaveBeenCalledOnce();
  // About 350 m across, as on iOS.
  expect(screen.getByTestId('focus')).toHaveTextContent('47.3769,8.5417 zoom 17');
  // The icon alone from now on, under the same name.
  expect(document.querySelector('.near-me')).toBeNull();
  expect(screen.getByRole('button', { name: 'Near me' })).toHaveClass('fab');
  expect(screen.getByRole('button', { name: 'Near me' })).toBeEnabled();
  expect(localStorage.getItem('scooters-located-once')).toBe('1');
  const stored = Array.from({ length: localStorage.length }, (_, index) => localStorage.getItem(localStorage.key(index)!));
  expect(stored.join(' ')).not.toContain('47.37');
  first.unmount();

  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(screen.getByRole('button', { name: 'Near me' })).toHaveClass('fab');
  expect(document.querySelector('.near-me')).toBeNull();
});

it('opens on Switzerland for a time zone with no covered city near, and on the city nearest the zone otherwise', async () => {
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(0));
  expect(screen.getByTestId('start')).toHaveTextContent('46.8182,8.2275 zoom 8');
  expect(screen.getByTestId('focus')).toHaveTextContent('none');
  cleanup();

  const berlin = COVERED_CITIES.find(city => city.id === 'de:Berlin')!;
  device.timeZone = 'Europe/Berlin';
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(0));
  expect(screen.getByTestId('start')).toHaveTextContent(`${berlin.center.join(',')} zoom 13`);
  expect(screen.getByTestId('focus')).toHaveTextContent(`${berlin.center.join(',')} zoom 13`);
  cleanup();

  // A shared link's place wins over the time zone.
  // It opens at street level there, not on all of Switzerland, whose tiles and scooters it would fetch first.
  window.history.replaceState(null, '', '/map?origin=47.3769,8.5417');
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(0));
  expect(screen.getByTestId('start')).toHaveTextContent('47.3769,8.5417 zoom 16');
  expect(screen.getByTestId('focus')).toHaveTextContent('47.3769,8.5417 zoom 16');
});

it('locates by itself where location is granted or has worked before, and never otherwise', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  const getCurrentPosition = stubGeolocation(position);
  const query = vi.fn(async () => ({ state: 'prompt' }));
  stubNavigator('permissions', { query });
  const first = mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(query).toHaveBeenCalledWith({ name: 'geolocation' });
  expect(getCurrentPosition).not.toHaveBeenCalled();
  first.unmount();

  query.mockResolvedValue({ state: 'granted' });
  const second = mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(getCurrentPosition).toHaveBeenCalledOnce();
  expect(screen.getByTestId('focus')).toHaveTextContent('47.3769,8.5417 zoom 17');
  second.unmount();

  // Safari says "prompt" until the page has asked, even where it then answers
  // without one: having located here before is enough, as is a browser that will not say.
  for (const permissions of [{ query: vi.fn(async () => ({ state: 'prompt' })) }, undefined]) {
    getCurrentPosition.mockClear();
    stubNavigator('permissions', permissions);
    const view = mount();
    await act(async () => vi.advanceTimersByTimeAsync(180));
    expect(getCurrentPosition).toHaveBeenCalledOnce();
    expect(screen.getByTestId('focus')).toHaveTextContent('47.3769,8.5417 zoom 17');
    view.unmount();
  }

  // Location turned off since is left alone.
  getCurrentPosition.mockClear();
  stubNavigator('permissions', { query: vi.fn(async () => ({ state: 'denied' })) });
  const refusedView = mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(getCurrentPosition).not.toHaveBeenCalled();
  expect(screen.getByTestId('focus')).toHaveTextContent('none');
  refusedView.unmount();

  // A shared link keeps its own place.
  getCurrentPosition.mockClear();
  window.history.replaceState(null, '', '/map?origin=45.75,4.85');
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(getCurrentPosition).not.toHaveBeenCalled();
  expect(screen.getByTestId('focus')).toHaveTextContent('45.75,4.85 zoom 16');
});

it('says that location is off, and keeps the card dismissed until the next attempt', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  stubGeolocation(null);
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(screen.queryByText('Location is off')).toBeNull();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Near me' })); });
  const card = screen.getByText('Location is off').closest('[role="status"]') as HTMLElement;
  expect(card).toHaveTextContent('Turn it on for this site, or search a place instead.');
  // The button keeps its label: locating has not worked yet.
  expect(screen.getByRole('button', { name: 'Near me' })).toBeEnabled();
  expect(localStorage.getItem('scooters-located-once')).toBeNull();
  within(card).getByRole('button', { name: 'Dismiss' }).focus();
  fireEvent.click(within(card).getByRole('button', { name: 'Dismiss' }));
  expect(screen.queryByText('Location is off')).toBeNull();
  // The button went with the card; the focus moves to the search bar, which the card pointed to.
  expect(screen.getByRole('button', { name: 'Open the search' })).toHaveFocus();
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Near me' })); });
  expect(screen.getByText('Location is off')).toBeVisible();

  // "Search a place" is the answer to the card: it opens the search, and the card
  // is not there any more once a place is chosen or the search is closed.
  fireEvent.click(screen.getByRole('button', { name: 'Search a place' }));
  expect(screen.getByTestId('search')).toHaveTextContent('open');
  fireEvent.click(screen.getByRole('button', { name: 'Search Zürich HB' }));
  fireEvent.click(screen.getByRole('button', { name: 'Close the search' }));
  expect(screen.getByTestId('bar')).toHaveTextContent('Zürich HB');
  expect(screen.queryByText('Location is off')).toBeNull();
  // The next attempt to locate says it again.
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Near me' })); });
  expect(screen.getByText('Location is off')).toBeVisible();
});

it('shows how to turn location back on from the card, and keeps the card for when you come back', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  // jsdom has neither modal dialogs nor animations.
  HTMLDialogElement.prototype.showModal = function showModal() { this.open = true; };
  HTMLDialogElement.prototype.close = function close() { this.open = false; };
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query.includes('prefers-reduced-motion') }));
  stubGeolocation(null);
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  // The only sheet that is not replaced by a stand-in in this file.
  const help = () => document.querySelector('dialog')!;
  expect(help()).not.toHaveAttribute('open');
  expect(help().querySelectorAll('li')).toHaveLength(0);

  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Near me' })); });
  fireEvent.click(screen.getByRole('button', { name: 'See how' }));
  expect(screen.getByRole('dialog', { name: 'Turn location back on' })).toBe(help());
  expect(help()).toHaveAttribute('open');
  // One step for the browser, and one for the device where it is known.
  expect(within(help()).getAllByRole('listitem').length).toBeGreaterThanOrEqual(1);
  expect(help()).toHaveTextContent('Then come back and tap Near me.');

  fireEvent.click(within(help()).getByRole('button', { name: 'Done' }));
  expect(help()).not.toHaveAttribute('open');
  expect(screen.getByText('Location is off')).toBeVisible();
});

it('offers another attempt when the browser cannot find the location', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  // jsdom has no geolocation, like a browser that cannot locate at all.
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  await act(async () => { fireEvent.click(screen.getByRole('button', { name: 'Near me' })); });
  const card = screen.getByText('Couldn’t find your location.').closest('[role="status"]') as HTMLElement;
  const getCurrentPosition = stubGeolocation(position);
  await act(async () => { fireEvent.click(within(card).getByRole('button', { name: 'Try again' })); });
  expect(getCurrentPosition).toHaveBeenCalledOnce();
  expect(screen.queryByText('Couldn’t find your location.')).toBeNull();
  expect(screen.queryByText(/Motion access/)).toBeNull();
});

it('renders on the server in the loading state without requesting scooters', () => {
  const fetcher = vi.fn();
  vi.stubGlobal('fetch', fetcher);
  const html = renderToString(<I18nProvider><Home /></I18nProvider>);
  expect(html).toContain('data-testid="vehicles"');
  expect(html).not.toContain('role="alert"');
  expect(fetcher).not.toHaveBeenCalled();
  // Before any script runs the appearance is the system's.
  expect(html).toContain('data-theme="auto"');
  expect(html).toContain('<meta name="theme-color" media="(prefers-color-scheme: dark)" content="#0b0e14"/>');
  expect(html).toContain('<meta name="theme-color" media="(prefers-color-scheme: light)" content="#eef0f4"/>');
});

const shell = () => document.querySelector('.app-shell')!;
/** The colour the browser gives its bars while the system is light or dark. */
const themeColors = () => ['light', 'dark'].map(scheme => document.head
  .querySelector(`meta[name="theme-color"][media="(prefers-color-scheme: ${scheme})"]`)?.getAttribute('content'));

it('carries settings from the old tile parameter over to theme and map', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  // With a battery minimum from before the range minimum, which the map no longer has.
  window.history.replaceState(null, '', '/map?tile=dark&minBattery=45');
  const first = mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(shell()).toHaveAttribute('data-theme', 'dark');
  expect(shell()).toHaveAttribute('data-map', 'calm');
  expect(screen.getByTestId('settings')).toHaveTextContent('dark calm');
  expect(window.location.search).toBe('?theme=dark');
  first.unmount();

  // A home-screen launch has no URL; the settings come from storage, here in the old format.
  localStorage.setItem('scooters-params', JSON.stringify({ tile: 'osm' }));
  window.history.replaceState(null, '', '/map');
  const second = mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  // "OSM" was a map style of the light appearance; the appearance is now the system's.
  expect(shell()).toHaveAttribute('data-theme', 'auto');
  expect(shell()).toHaveAttribute('data-map', 'detailed');
  expect(window.location.search).toBe('?map=detailed');
  expect(JSON.parse(localStorage.getItem('scooters-params')!)).toEqual({ map: 'detailed' });
  second.unmount();

  // The old light style is what nothing chosen means today.
  localStorage.removeItem('scooters-params');
  window.history.replaceState(null, '', '/map?tile=light');
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(screen.getByTestId('settings')).toHaveTextContent('auto calm');
  expect(window.location.search).toBe('');
});

it('leaves Automatic to the system, and keeps a chosen appearance and map style in the link and on the device', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  const view = mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  // Automatic and calm are what nothing chosen means: the stylesheet follows the system.
  expect(shell()).toHaveAttribute('data-theme', 'auto');
  expect(shell()).toHaveAttribute('data-map', 'calm');
  expect(themeColors()).toEqual(['#eef0f4', '#0b0e14']);
  expect(window.location.search).toBe('');

  fireEvent.click(screen.getByRole('button', { name: 'Appearance dark' }));
  expect(shell()).toHaveAttribute('data-theme', 'dark');
  // A chosen appearance holds whatever the system says.
  expect(themeColors()).toEqual(['#0b0e14', '#0b0e14']);
  expect(window.location.search).toBe('?theme=dark');
  expect(JSON.parse(localStorage.getItem('scooters-params')!)).toEqual({ theme: 'dark' });

  fireEvent.click(screen.getByRole('button', { name: 'Map detailed' }));
  expect(shell()).toHaveAttribute('data-theme', 'dark');
  expect(shell()).toHaveAttribute('data-map', 'detailed');
  expect(window.location.search).toBe('?theme=dark&map=detailed');

  fireEvent.click(screen.getByRole('button', { name: 'Appearance light' }));
  expect(shell()).toHaveAttribute('data-theme', 'light');
  expect(themeColors()).toEqual(['#eef0f4', '#eef0f4']);
  expect(window.location.search).toBe('?theme=light&map=detailed');
  expect(JSON.parse(localStorage.getItem('scooters-params')!)).toEqual({ theme: 'light', map: 'detailed' });

  fireEvent.click(screen.getByRole('button', { name: 'Appearance auto' }));
  fireEvent.click(screen.getByRole('button', { name: 'Map calm' }));
  expect(themeColors()).toEqual(['#eef0f4', '#0b0e14']);
  expect(window.location.search).toBe('');
  expect(JSON.parse(localStorage.getItem('scooters-params')!)).toEqual({});
  // Nothing is forced on the page from a script, and nothing is left behind.
  expect(document.documentElement.style.colorScheme).toBe('');
  expect(document.head.querySelectorAll('meta[name="theme-color"]')).toHaveLength(2);
  view.unmount();
  expect(document.head.querySelectorAll('meta[name="theme-color"]')).toHaveLength(0);
});

it('keeps the settings saved on this device where a link sets none of them, and changes only those it sets', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  localStorage.setItem('scooters-params', JSON.stringify({ minRange: '6000', theme: 'dark' }));
  // A shared place, then a campaign's tag: neither sets anything.
  for (const search of ['?origin=47.3769,8.5417', '?utm_source=newsletter']) {
    window.history.replaceState(null, '', `/map${search}`);
    const view = mount();
    await act(async () => vi.advanceTimersByTimeAsync(180));
    expect(shell()).toHaveAttribute('data-theme', 'dark');
    expect(screen.getByTestId('settings')).toHaveTextContent('dark calm');
    expect(window.location.search).toBe('?minRange=6000&theme=dark');
    expect(JSON.parse(localStorage.getItem('scooters-params')!)).toEqual({ minRange: '6000', theme: 'dark' });
    view.unmount();
  }

  // A link with one setting changes that one alone, for its visit: the device keeps its own.
  window.history.replaceState(null, '', '/map?map=detailed');
  let view = mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(screen.getByTestId('settings')).toHaveTextContent('dark detailed');
  expect(window.location.search).toBe('?minRange=6000&theme=dark&map=detailed');
  expect(JSON.parse(localStorage.getItem('scooters-params')!)).toEqual({ minRange: '6000', theme: 'dark' });
  view.unmount();
  window.history.replaceState(null, '', '/map');
  view = mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(screen.getByTestId('settings')).toHaveTextContent('dark calm');
  view.unmount();
});

it('applies a link\'s settings to its visit alone, and saves those the rider changes during it', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  localStorage.setItem('scooters-params', JSON.stringify({ minRange: '6000', theme: 'dark' }));
  window.history.replaceState(null, '', '/map?minRange=10000&theme=light&map=detailed&zones=0');
  let view = mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(shell()).toHaveAttribute('data-theme', 'light');
  expect(screen.getByTestId('settings')).toHaveTextContent('light detailed');
  expect(screen.getByTestId('minimums')).toHaveTextContent('range 10000');
  expect(window.location.search).toBe('?minRange=10000&theme=light&map=detailed&zones=0');
  expect(JSON.parse(localStorage.getItem('scooters-params')!)).toEqual({ minRange: '6000', theme: 'dark' });

  // Chosen by the rider, the appearance and the minimum are saved, the link's appearance chosen again too; the map
  // style and the zones stay the link's.
  fireEvent.click(screen.getByRole('button', { name: 'Appearance light' }));
  expect(JSON.parse(localStorage.getItem('scooters-params')!)).toEqual({ minRange: '6000', theme: 'light' });
  fireEvent.click(screen.getByRole('button', { name: 'At least 5 km in the filters' }));
  expect(window.location.search).toBe('?minRange=5000&theme=light&map=detailed&zones=0');
  expect(JSON.parse(localStorage.getItem('scooters-params')!)).toEqual({ minRange: '5000', theme: 'light' });
  view.unmount();

  // The next visit without them.
  window.history.replaceState(null, '', '/map');
  view = mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(screen.getByTestId('settings')).toHaveTextContent('light calm');
  expect(screen.getByTestId('minimums')).toHaveTextContent('range 5000');
  expect(window.location.search).toBe('?minRange=5000&theme=light');
  view.unmount();

  // Reset in the filters is the rider's too.
  window.history.replaceState(null, '', '/map?minRange=10000');
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(JSON.parse(localStorage.getItem('scooters-params')!)).toEqual({ minRange: '5000', theme: 'light' });
  fireEvent.click(screen.getByRole('button', { name: 'Reset the filters' }));
  expect(JSON.parse(localStorage.getItem('scooters-params')!)).toEqual({ theme: 'light' });
});

it('restores a chosen appearance and map style from the link', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  window.history.replaceState(null, '', '/map?theme=light&map=detailed');
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(shell()).toHaveAttribute('data-theme', 'light');
  expect(shell()).toHaveAttribute('data-map', 'detailed');
  expect(themeColors()).toEqual(['#eef0f4', '#eef0f4']);
  expect(window.location.search).toBe('?theme=light&map=detailed');
});

it('restores and saves provider preferences without overwriting them during hydration', async () => {
  keepOnly('lime');
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  const first = mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(screen.getByRole('button', { name: 'Lime, 1. Shown.' })).toHaveClass('chip-selected');
  expect(screen.getByRole('button', { name: 'Bolt, 0. Hidden.' })).toBeInTheDocument();
  // Kept since the list was read against the 40 providers of November 2026: it is not read so again.
  expect(localStorage.getItem('scooters-providers-off-v2')).toBe('1');
  fireEvent.click(screen.getByRole('button', { name: 'Lime, 1. Shown.' }));
  // The providers turned off are kept: none now.
  const saved = localStorage.getItem('scooters-providers-off');
  expect(JSON.parse(saved!)).toEqual([]);
  first.unmount();
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(localStorage.getItem('scooters-providers-off')).toBe(saved);
});

it('keeps a visitor with one provider on to that one when the map adds providers, and turns a new one on for the others', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(data([FAR, OTHER]))));
  // Kept before Voi was on the map: Voi is in neither list.
  const offBeforeVoi = (...on: string[]) =>
    JSON.stringify(Object.keys(PROVIDERS).filter(provider => provider !== 'voi' && !on.includes(provider)).sort());
  const settle = () => act(async () => vi.advanceTimersByTimeAsync(180));
  localStorage.setItem('scooters-providers-off', offBeforeVoi('lime'));
  localStorage.setItem('scooters-provider-only', 'lime');
  let view = mount();
  await settle();
  expect(screen.getByTestId('vehicles')).toHaveTextContent('1');
  expect(screen.getByRole('button', { name: 'Marker far' })).toBeInTheDocument();
  expect(localStorage.getItem('scooters-provider-only')).toBe('lime');
  expect(JSON.parse(localStorage.getItem('scooters-providers-off')!)).toEqual(Object.keys(PROVIDERS).filter(provider => provider !== 'lime').sort());
  // Every provider again, then Lime alone: the one on is forgotten, then kept.
  fireEvent.click(screen.getByRole('button', { name: 'Lime, 1. Shown.' }));
  expect(screen.getByTestId('vehicles')).toHaveTextContent('2');
  expect(localStorage.getItem('scooters-provider-only')).toBeNull();
  fireEvent.click(screen.getByRole('button', { name: 'Lime, 1. Shown.' }));
  expect(localStorage.getItem('scooters-provider-only')).toBe('lime');
  view.unmount();

  // Two on: a provider added since comes on, as before.
  localStorage.clear();
  localStorage.setItem('scooters-providers-off', offBeforeVoi('lime', 'bolt'));
  view = mount();
  await settle();
  expect(screen.getByTestId('vehicles')).toHaveTextContent('2');
  expect(localStorage.getItem('scooters-provider-only')).toBeNull();
  view.unmount();

  // The one kept on is not on the map: the list of those off, as before.
  localStorage.clear();
  localStorage.setItem('scooters-providers-off', offBeforeVoi('lime'));
  localStorage.setItem('scooters-provider-only', 'gone');
  mount();
  await settle();
  expect(screen.getByTestId('vehicles')).toHaveTextContent('2');
  expect(localStorage.getItem('scooters-provider-only')).toBeNull();
});

it('shows the providers added since the first visit, which the list of those on kept off until 4 November 2026', async () => {
  // As every visit before 11 October 2026 wrote it, filters touched or not.
  localStorage.setItem('scooters-providers', JSON.stringify(['bird', 'bolt', 'dott', 'hopp', 'lime', 'pony', 'publibike', 'voi']));
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(screen.getByTestId('vehicles')).toHaveTextContent('1');
  expect(JSON.parse(localStorage.getItem('scooters-providers-off')!)).toEqual([]);
  expect(localStorage.getItem('scooters-providers')).toBeNull();
});

/** A wide window with a mouse: the layout of src/lib/useDesktopLayout.ts. */
function stubDesktop() {
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(min-width: 900px) and (pointer: fine)' }));
}
const press = (key: string, init: KeyboardEventInit = {}) =>
  act(async () => { fireEvent.keyDown(document.body, { key, ...init }); });

it('on a desktop opens the card beside the marker, keeps the count and the providers, and closes it with Escape', async () => {
  stubDesktop();
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(screen.getByTestId('tips')).toHaveTextContent('true');
  // The providers are a legend: one row each, and no "All".
  const legend = screen.getByRole('group', { name: 'Filter scooters by provider' });
  expect(legend).toHaveClass('legend');
  expect(within(legend).getByRole('button', { name: 'Lime, 1. Shown.' })).toHaveAttribute('aria-pressed', 'true');
  expect(within(legend).queryByRole('button', { name: /^All providers/ })).toBeNull();
  expect(screen.queryByRole('dialog')).toBeNull();

  fireEvent.click(screen.getByRole('button', { name: 'Marker one' }));
  const card = screen.getByRole('dialog', { name: 'Lime scooter' });
  expect(within(card).getByRole('heading', { name: 'Lime' })).toBeVisible();
  expect(within(card).getByRole('button', { name: 'Directions' })).toBeVisible();
  // The dock keeps what it showed.
  expect(dockCount()).toHaveTextContent(/^1\s*scooter on this map$/);
  expect(screen.getByRole('group', { name: 'Filter scooters by provider' })).toBe(legend);
  expect(document.querySelector('.sheet .dock-card')).toBeNull();

  // A bay takes the scooter's place, one card at a time.
  fireEvent.click(screen.getByRole('button', { name: 'Parking bay' }));
  expect(screen.queryByRole('dialog', { name: 'Lime scooter' })).toBeNull();
  expect(within(screen.getByRole('dialog', { name: 'Lime parking bay' })).getByText('You must park in a bay in this zone.')).toBeVisible();

  await press('Escape');
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(screen.getByRole('button', { name: 'Parking bay' })).toHaveAttribute('aria-pressed', 'false');

  fireEvent.click(screen.getByRole('button', { name: 'Marker one' }));
  fireEvent.click(within(screen.getByRole('dialog', { name: 'Lime scooter' })).getByRole('button', { name: 'Close scooter details' }));
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('on a desktop a legend row behaves like its chip: alone on the first click, everything again on the second', async () => {
  stubDesktop();
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  const row = (name: RegExp) => screen.getByRole('button', { name });

  fireEvent.click(row(/^Lime, 1\./));
  expect(row(/^Lime, 1\./)).toHaveAttribute('aria-pressed', 'true');
  expect(row(/^Bolt, 0\./)).toHaveAttribute('aria-pressed', 'false');
  expect(row(/^Bolt, 0\./)).toHaveAccessibleName('Bolt, 0. Hidden.');
  expect(JSON.parse(localStorage.getItem('scooters-providers-off')!)).toEqual(Object.keys(PROVIDERS).filter(provider => provider !== 'lime').sort());

  fireEvent.click(row(/^Lime, 1\./));
  expect(row(/^Bolt, 0\./)).toHaveAttribute('aria-pressed', 'true');
});

it('on a desktop lists the keys in the corner and follows them', async () => {
  stubDesktop();
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  const getCurrentPosition = stubGeolocation(position);
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  const hints = [...document.querySelectorAll('.key-hints li')].map(hint => hint.textContent);
  expect(hints).toEqual(['/Search', 'LNear me', '+ −Zoom', 'EscClose']);

  // "+" and "-" zoom one step each.
  await press('+');
  expect(screen.getByTestId('zoom-steps')).toHaveTextContent('1:1');
  await press('-');
  expect(screen.getByTestId('zoom-steps')).toHaveTextContent('2:-1');
  // The browser's own zoom is left alone.
  await press('+', { metaKey: true });
  await press('-', { ctrlKey: true });
  expect(screen.getByTestId('zoom-steps')).toHaveTextContent('2:-1');

  await press('l');
  expect(getCurrentPosition).toHaveBeenCalledOnce();
  expect(screen.getByTestId('focus')).toHaveTextContent('47.3769,8.5417 zoom 17');

  // "/" opens the search, and the character does not reach its field.
  const slash = new KeyboardEvent('keydown', { key: '/', bubbles: true, cancelable: true });
  await act(async () => { document.body.dispatchEvent(slash); });
  expect(slash.defaultPrevented).toBe(true);
  expect(screen.getByTestId('search')).toHaveTextContent('open');
  // While the search is open the letters belong to it, and Escape closes it first.
  fireEvent.click(screen.getByRole('button', { name: 'Marker one' }));
  await press('l');
  expect(getCurrentPosition).toHaveBeenCalledOnce();
  await press('Escape');
  expect(screen.getByTestId('search')).toHaveTextContent('closed');
  expect(screen.getByRole('dialog', { name: 'Lime scooter' })).toBeVisible();
  await press('Escape');
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('on a desktop leaves the keys alone while typing and while a sheet is open', async () => {
  stubDesktop();
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  const getCurrentPosition = stubGeolocation(position);
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  fireEvent.click(screen.getByRole('button', { name: 'Marker one' }));

  const field = document.body.appendChild(document.createElement('input'));
  await act(async () => { fireEvent.keyDown(field, { key: 'l' }); });
  await act(async () => { fireEvent.keyDown(field, { key: '+' }); });
  await act(async () => { fireEvent.keyDown(field, { key: 'Escape' }); });
  field.remove();
  expect(getCurrentPosition).not.toHaveBeenCalled();
  expect(screen.getByTestId('zoom-steps')).toHaveTextContent('0:1');
  expect(screen.getByRole('dialog', { name: 'Lime scooter' })).toBeVisible();

  // A sheet closes itself with Escape; the card under it stays.
  fireEvent.click(screen.getByRole('button', { name: 'Open the filters' }));
  await press('Escape');
  await press('l');
  await press('/');
  expect(screen.getByRole('dialog', { name: 'Lime scooter' })).toBeVisible();
  expect(getCurrentPosition).not.toHaveBeenCalled();
  expect(screen.getByTestId('search')).toHaveTextContent('closed');
  fireEvent.click(screen.getByRole('button', { name: 'Close the sheet' }));
  await press('Escape');
  expect(screen.queryByRole('dialog')).toBeNull();
});

it('on a desktop leaves the keys alone behind the sheet that says why an operator is greyed', async () => {
  // jsdom has neither modal dialogs nor animations.
  HTMLDialogElement.prototype.showModal = function showModal() { this.open = true; };
  HTMLDialogElement.prototype.close = function close() { this.open = false; };
  vi.stubGlobal('matchMedia', (query: string) => ({ matches: query === '(min-width: 900px) and (pointer: fine)' || query.includes('prefers-reduced-motion') }));
  const [area] = UNSUPPORTED_AREAS;
  viewport.bounds = area.bounds;
  const { lat, lng } = { lat: (area.bounds.south + area.bounds.north) / 2, lng: (area.bounds.west + area.bounds.east) / 2 };
  const there = response();
  vi.stubGlobal('fetch', vi.fn(async () => Response.json({ ...there, vehicles: [{ ...there.vehicles[0], lat, lng }],
    meta: { ...there.meta, unsupported: [area.provider] } })));
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  fireEvent.click(document.querySelector('.legend-unsupported')!);
  const sheet = screen.getByRole('dialog');
  await press('/');
  await press('+');
  expect(sheet).toBeVisible();
  expect(screen.getByTestId('search')).toHaveTextContent('closed');
  expect(screen.getByTestId('zoom-steps')).toHaveTextContent('0:1');
});

it('on a phone moves the focus into the card that opens in the dock, and back to its marker when it closes', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  const marker = screen.getByRole('button', { name: 'Marker one' });
  marker.focus();
  fireEvent.click(marker);
  // Named, so that a screen reader says what opened at the far end of the page.
  const card = screen.getByRole('group', { name: 'Lime scooter' });
  expect(card).toHaveFocus();
  expect(within(card).getByRole('heading', { name: 'Lime' })).toBeVisible();
  const close = within(card).getByRole('button', { name: 'Close scooter details' });
  close.focus();
  fireEvent.click(close);
  expect(screen.queryByRole('group', { name: 'Lime scooter' })).toBeNull();
  expect(marker).toHaveFocus();

  const bay = screen.getByRole('button', { name: 'Parking bay' });
  bay.focus();
  fireEvent.click(bay);
  expect(screen.getByRole('group', { name: 'Lime parking bay' })).toHaveFocus();
  screen.getByRole('button', { name: 'Close parking details' }).focus();
  fireEvent.click(screen.getByRole('button', { name: 'Close parking details' }));
  expect(bay).toHaveFocus();
});

it('on a phone keeps the card in the dock, the chips, and of the keys Escape alone', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  const getCurrentPosition = stubGeolocation(position);
  mount();
  await act(async () => vi.advanceTimersByTimeAsync(180));
  expect(screen.getByTestId('tips')).toHaveTextContent('false');
  expect(document.querySelector('.key-hints')).toBeNull();
  expect(screen.getByRole('group', { name: 'Filter scooters by provider' })).toHaveClass('chips');
  expect(screen.getByRole('button', { name: 'All providers, 1. Show all.' })).toBeVisible();

  fireEvent.click(screen.getByRole('button', { name: 'Marker one' }));
  expect(screen.queryByRole('dialog')).toBeNull();
  expect(document.querySelector('.sheet .dock-card')).not.toBeNull();
  expect(dockCount()).toBeNull();

  await press('l');
  await press('+');
  await press('/');
  expect(document.querySelector('.sheet .dock-card')).not.toBeNull();
  expect(getCurrentPosition).not.toHaveBeenCalled();
  expect(screen.getByTestId('zoom-steps')).toHaveTextContent('0:1');
  expect(screen.getByTestId('search')).toHaveTextContent('closed');
  // A desktop zoomed in to 200 % has this layout too, and its keyboard.
  await press('Escape');
  expect(document.querySelector('.sheet .dock-card')).toBeNull();
  expect(dockCount()).toHaveTextContent(/^1\s*scooter on this map$/);
});

it('ends the walk when only a known neighbour stands faded', async () => {
  let answer = () => data([FAR, BESIDE]);
  await walkToFarBeside(() => answer());
  answer = () => ({ ...data([], [], { shownSince: { lime: new Date().toISOString() } }), lastSeen: { vehicles: [BESIDE], clusters: [] } });
  await refreshData();
  await refreshData();
  expect(within(scooterCard()).getByText(TAKEN)).toBeVisible();
});

it('keeps the walk active while only another provider has been read', async () => {
  let answer = () => data([FAR, BESIDE]);
  await walkToFarBeside(() => answer());
  answer = () => data([], [], { shownSince: { voi: new Date().toISOString() }, refreshing: true });
  await refreshData();
  await refreshData();
  expect(routeOnMap()).toHaveTextContent('shown');
});

it('retains explicit link defaults across a reload', async () => {
  vi.stubGlobal('fetch', vi.fn(async () => Response.json(response())));
  localStorage.setItem('scooters-params', JSON.stringify({ minRange: '6000', theme: 'dark' }));
  window.history.replaceState(null, '', '/map?minRange=0&theme=auto');
  for (let visit = 0; visit < 2; visit++) {
    const view = mount();
    await act(async () => vi.advanceTimersByTimeAsync(180));
    expect(window.location.search).toBe('?minRange=0&theme=auto');
    expect(JSON.parse(localStorage.getItem('scooters-params')!)).toEqual({ minRange: '6000', theme: 'dark' });
    view.unmount();
  }
});
