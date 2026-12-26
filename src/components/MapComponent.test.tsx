// @vitest-environment jsdom

import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MapComponent from '@/components/MapComponent';
import { I18nProvider } from '@/lib/i18n';
import type { LastSeenStatus } from '@/lib/scooterDataState';
import type { BikeStation, Vehicle } from '@/lib/types';

// The ground's tiles are never asked for: the map stays the plain colour of the land.
const groundTileUrl = vi.hoisted(() => vi.fn(() => new Promise<string>(() => {})));
vi.mock('@/lib/quietGround', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/quietGround')>(),
  groundTileUrl,
}));

beforeEach(() => {
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false, media: query, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  }));
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
});

// A Lime scooter last seen in Zürich, standing faded while Lime's positions are collected again.
const faded: Vehicle = { provider: 'lime', vehicle_id: 'lime-1', lat: 47.3775, lng: 8.5427, battery: 80, range_m: null,
  distance_m: null, deep_link: null };

function map(status: LastSeenStatus) {
  return (
    <I18nProvider>
      <MapComponent vehicles={[]} clusters={[]} clustered={false} lastSeenVehicles={[faded]} lastSeenProviders={{ lime: status }}
        origin={[47.3769, 8.5417]} initialZoom={16} distanceOrigin={null} userLocation={null} headingEnabled={false}
        focusLocation={null} focusZoom={null} focusVersion={0} destination={null} onViewportChange={() => {}}
        selectedVehicleKey={null} onVehicleSelect={() => {}} selectedParkingId={null} onParkingSelect={() => {}} />
    </I18nProvider>
  );
}

it('names a faded scooter by the day it was last seen, as its tip does', async () => {
  // Two days ago: a slow feed's scooters are kept for up to three.
  render(map({ seenAt: Date.now() - 2 * 86_400_000, updating: false }));
  const light = await waitFor(() => {
    const found = document.querySelector<HTMLButtonElement>('button.last-seen-light');
    expect(found).not.toBeNull();
    return found!;
  });
  fireEvent.click(light);
  const tip = [...document.querySelectorAll('strong')].map(title => title.textContent).find(title => title?.startsWith('Lime'));
  expect(tip).toMatch(/^Lime · last seen \w{3} at /);
  expect(light).toHaveAccessibleName(tip!);
});

it('writes the time faded scooters were last seen once for each app, not for each of them', async () => {
  const none = () => {};
  const written = vi.spyOn(Date.prototype, 'toLocaleTimeString');
  const town = Array.from({ length: 400 }, (_, index): Vehicle => ({ ...faded, vehicle_id: `lime-${index}`, lat: 47.3755 + index / 200_000 }));
  render(<I18nProvider><MapComponent vehicles={[]} clusters={[]} clustered={false} lastSeenVehicles={town}
    lastSeenProviders={{ lime: { seenAt: Date.now() - 40 * 60_000, updating: true } }} origin={[47.3769, 8.5417]} initialZoom={16}
    distanceOrigin={null} userLocation={null} headingEnabled={false} focusLocation={null} focusZoom={null} focusVersion={0} destination={null}
    onViewportChange={none} selectedVehicleKey={null} onVehicleSelect={none} selectedParkingId={null} onParkingSelect={none} /></I18nProvider>);
  await waitFor(() => expect(document.querySelectorAll('button.last-seen-light')).toHaveLength(400));
  // A few redraws while the map opens, each of one time; 400 a redraw before.
  expect(written.mock.calls.length).toBeLessThan(40);
  written.mockRestore();
});

it('keeps the keyboard on a faded scooter whose app starts or stops collecting, or was seen at another time', async () => {
  const seenAt = Date.now() - 40 * 60_000;
  const view = render(map({ seenAt, updating: true }));
  const light = await waitFor(() => {
    const found = document.querySelector<HTMLButtonElement>('button.last-seen-light');
    expect(found).not.toBeNull();
    return found!;
  });
  expect(light).toHaveClass('last-seen-updating');
  light.focus();
  expect(document.activeElement).toBe(light);
  // Nothing is collecting its app's positions any more: it stops breathing, and keeps the focus.
  view.rerender(map({ seenAt, updating: false }));
  expect(document.activeElement).toBe(light);
  expect(document.querySelector('button.last-seen-light')).toBe(light);
  expect(light).not.toHaveClass('last-seen-updating');
  // Its app's positions are collected again, and it was seen later: it breathes, under its new name.
  const label = light.getAttribute('aria-label');
  view.rerender(map({ seenAt: seenAt + 5 * 60_000, updating: true }));
  expect(document.activeElement).toBe(light);
  expect(document.querySelector('button.last-seen-light')).toBe(light);
  expect(light).toHaveClass('last-seen-updating');
  expect(light.getAttribute('aria-label')).not.toBe(label);
});

describe('bikes (in beta)', () => {
  const scooter: Vehicle = { provider: 'voi', vehicle_id: 'voi-1', lat: 47.3770, lng: 8.5418, battery: 70, range_m: null,
    distance_m: null, deep_link: null };
  const ebike: Vehicle = { provider: 'lime', vehicle_id: 'lime-e', lat: 47.3772, lng: 8.5422, battery: 60, range_m: null,
    distance_m: null, deep_link: null, vehicle_type: 'ebike' };
  const bike: Vehicle = { provider: 'dott', vehicle_id: 'dott-b', lat: 47.3766, lng: 8.5412, battery: null, range_m: null,
    distance_m: null, deep_link: null, vehicle_type: 'bike' };

  function bikesMap(props: Partial<React.ComponentProps<typeof MapComponent>> = {}) {
    return (
      <I18nProvider>
        <MapComponent vehicles={[scooter, ebike, bike]} clusters={[]} clustered={false}
          origin={[47.3769, 8.5417]} initialZoom={16} distanceOrigin={null} userLocation={null} headingEnabled={false}
          focusLocation={null} focusZoom={null} focusVersion={0} destination={null} onViewportChange={() => {}}
          selectedVehicleKey={null} onVehicleSelect={() => {}} selectedParkingId={null} onParkingSelect={() => {}} {...props} />
      </I18nProvider>
    );
  }

  const markerOf = (label: string) => document.querySelector<HTMLElement>(`.scooter-marker-wrap[aria-label="${label}"]`);

  it('draws a bike as a square light in its app\'s colour, with its initial, and a scooter as before', async () => {
    render(bikesMap({ vehicleMode: 'both' }));
    const lime = await waitFor(() => {
      const found = markerOf('Lime e-bike');
      expect(found).not.toBeNull();
      return found!;
    });
    const light = lime.querySelector<HTMLElement>('.scooter-marker')!;
    expect(light).toHaveClass('scooter-marker-bike');
    expect(light.style.getPropertyValue('--marker-color')).toContain('lime');
    expect(light.firstElementChild).toHaveTextContent('L');
    expect(markerOf('Dott bike')!.querySelector('.scooter-marker')).toHaveClass('scooter-marker-bike');
    const voi = markerOf('Voi scooter')!.querySelector('.scooter-marker')!;
    expect(voi).not.toHaveClass('scooter-marker-bike');
    expect(voi.className).toBe('scooter-marker');
  });

  it('squares a bike\'s faded light where it was last seen', async () => {
    render(bikesMap({ vehicles: [], lastSeenVehicles: [ebike, { ...scooter, provider: 'lime', vehicle_id: 'lime-s' }],
      lastSeenProviders: { lime: { seenAt: Date.now() - 10 * 60_000, updating: false } } }));
    const lights = await waitFor(() => {
      const found = [...document.querySelectorAll<HTMLElement>('.last-seen-light')];
      expect(found).toHaveLength(2);
      return found;
    });
    expect(lights.filter(light => light.classList.contains('last-seen-bike'))).toHaveLength(1);
  });

  it('names a group in the words of what the map shows', async () => {
    const group = { id: 'zurich', lat: 47.3769, lng: 8.5417, count: 12, providers: { lime: 8, voi: 4 }, bikes: 8 };
    const view = render(bikesMap({ vehicles: [], clusters: [group], clustered: true, vehicleMode: 'both' }));
    await waitFor(() => expect(document.querySelector('.cluster-marker-wrap')).toHaveAttribute('aria-label', '12 vehicles: Lime 8, Voi 4. Zoom in to separate.'));
    view.rerender(bikesMap({ vehicles: [], clusters: [{ ...group, providers: { lime: 12 }, bikes: 12 }], clustered: true, vehicleMode: 'bike' }));
    await waitFor(() => expect(document.querySelector('.cluster-marker-wrap')).toHaveAttribute('aria-label', '12 bikes: Lime 12. Zoom in to separate.'));
    view.rerender(bikesMap({ vehicles: [], clusters: [{ ...group, providers: { lime: 12 } }], clustered: true }));
    await waitFor(() => expect(document.querySelector('.cluster-marker-wrap')).toHaveAttribute('aria-label', '12 scooters: Lime 12. Zoom in to separate.'));
  });

  describe('stations', () => {
    const station = (id: string, more: Partial<BikeStation>): BikeStation => ({ id, provider: 'lime', name: '', lat: 47.3772,
      lng: 8.5422, virtual: true, renting: true, bikes: 3, ebikes: 3, ...more });
    const stations = [
      station('lime_x:a', { bikes: 3, ebikes: 3, distance_m: 160 }),
      station('lime_x:b', { bikes: 0, ebikes: 0, lng: 8.5426 }),
      station('beryl_x:c', { provider: 'beryl', name: 'Town Hall', virtual: false, renting: false, bikes: 0, ebikes: 0, docks: 0, lng: 8.543 }),
      station('beryl_x:d', { provider: 'beryl', name: 'Park Square', virtual: false, bikes: 140, ebikes: 20, docks: 4, lng: 8.5434 }),
    ];
    const signOf = (label: string) => document.querySelector<HTMLElement>(`.station-marker-wrap[aria-label="${label}"]`);

    it('draws each as a sign with its bikes to rent: hollow when none, grey when closed, dashed when virtual', async () => {
      const onStationSelect = vi.fn();
      const view = render(bikesMap({ vehicles: [], vehicleMode: 'bike', stations, selectedStationId: null, onStationSelect }));
      const spot = await waitFor(() => {
        const found = signOf('Lime parking spot: 3 bikes to rent');
        expect(found).not.toBeNull();
        return found!;
      });
      expect(spot.querySelector('.station-marker')).toHaveClass('station-marker-virtual');
      expect(spot.querySelector('.station-marker')).not.toHaveClass('station-marker-empty');
      expect(spot.querySelector('.station-plate')).toHaveTextContent(/^3$/);
      expect(signOf('Lime parking spot: 0 bikes to rent')?.querySelector('.station-marker')).toHaveClass('station-marker-empty');
      const closed = signOf('Beryl station · Town Hall: closed')!;
      expect(closed.querySelector('.station-marker')).toHaveClass('station-marker-closed');
      expect(closed.querySelector('.station-marker')).not.toHaveClass('station-marker-virtual');
      expect(closed.querySelector('.station-plate')).toHaveTextContent(/^–$/);
      expect(signOf('Beryl station · Park Square: 140 bikes to rent')?.querySelector('.station-plate')).toHaveTextContent(/^99\+$/);

      fireEvent.click(spot);
      expect(onStationSelect).toHaveBeenCalledWith(stations[0]);

      // Its card open: ringed, and named with the walk beside it, the same element kept.
      view.rerender(bikesMap({ vehicles: [], vehicleMode: 'bike', stations, selectedStationId: 'lime_x:a', onStationSelect }));
      await waitFor(() => expect(spot.querySelector('.station-marker')).toHaveClass('station-marker-selected'));
      expect(signOf('Lime parking spot: 3 bikes to rent')).toBe(spot);
      expect(spot.querySelector('.station-name')).toHaveTextContent('Lime2 min');
      // Measured as a bike's walk is, from where the map measures, which the answer's distance is not.
      view.rerender(bikesMap({ vehicles: [], vehicleMode: 'bike', stations, selectedStationId: 'lime_x:a', onStationSelect,
        distanceOrigin: [47.3772, 8.5422] }));
      await waitFor(() => expect(spot.querySelector('.station-name')).toHaveTextContent('Lime1 min'));

      view.rerender(bikesMap({ vehicles: [], vehicleMode: 'bike', stations: [], selectedStationId: null, onStationSelect }));
      await waitFor(() => expect(document.querySelector('.station-marker-wrap')).toBeNull());
    });
  });
});

describe('the keyboard on the map', () => {
  const none = () => {};
  const at = (provider: string, id: string, north: number): Vehicle => ({ provider, vehicle_id: id, lat: 47.3769 + north / 111_195, lng: 8.5417,
    battery: 70, range_m: null, distance_m: null, deep_link: null });
  const drawn = (props: Partial<React.ComponentProps<typeof MapComponent>>) => (
    <I18nProvider>
      <MapComponent vehicles={[]} clusters={[]} clustered={false} origin={[47.3769, 8.5417]} initialZoom={16} distanceOrigin={null}
        userLocation={null} headingEnabled={false} focusLocation={null} focusZoom={null} focusVersion={0} destination={null}
        onViewportChange={none} selectedVehicleKey={null} onVehicleSelect={none} selectedParkingId={null} onParkingSelect={none} {...props} />
    </I18nProvider>
  );
  const markers = () => [...document.querySelectorAll<HTMLElement>('.scooter-marker-wrap')];
  const shown = async (count: number) => {
    await waitFor(() => expect(markers()).toHaveLength(count));
    return markers();
  };
  const theMap = () => document.querySelector<HTMLElement>('.map-container')!;

  it('stays on a scooter that is listed again under another id, as Bird\'s are at each read', async () => {
    const view = render(drawn({ vehicles: [at('bird', 'a', 0), at('bird', 'b', 60), at('lime', 'c', 1)] }));
    (await shown(3))[0].focus();
    view.rerender(drawn({ vehicles: [at('bird', 'x', 60), at('bird', 'y', 2), at('lime', 'c', 1)] }));
    const [, , again] = await shown(3);
    // The Lime is nearer, and the other Bird is another scooter.
    expect(document.activeElement).toBe(again);
    expect(again).toHaveAccessibleName('Bird scooter');
    expect(markers()[0]).toHaveAccessibleName('Lime scooter');
  });

  it('goes from the nearest scooter outwards where the walk starts, on a map with a name, after its buttons', async () => {
    // Without a choice the names turn from metres to feet a moment after they are drawn where the browser is American, as on CI.
    localStorage.setItem('scooters-units', 'metric');
    render(drawn({ distanceOrigin: [47.3769, 8.5417], zones: [],
      vehicles: [at('lime', 'far', 90), at('voi', 'near', 20), at('bolt', 'middle', -50)] }));
    expect((await shown(3)).map(marker => marker.getAttribute('aria-label')))
      .toEqual(['Voi scooter, 20 m away', 'Bolt scooter, 50 m away', 'Lime scooter, 90 m away']);
    expect(screen.getByRole('region', { name: 'Map' })).toBe(theMap());
    const zoomIn = screen.getByRole('button', { name: 'Zoom in' });
    expect(zoomIn.compareDocumentPosition(theMap()) & Node.DOCUMENT_POSITION_FOLLOWING).toBeTruthy();
    // What is drawn on it, the operators' zones and the way to walk, is no image without a name.
    expect(document.querySelector('.leaflet-overlay-pane')).toHaveAttribute('aria-hidden', 'true');
    localStorage.removeItem('scooters-units');
  });

  it('stays with the map when the scooter or the group it was on has left', async () => {
    const view = render(drawn({ vehicles: [at('bird', 'a', 0), at('bird', 'b', 60)] }));
    (await shown(2))[0].focus();
    view.rerender(drawn({ vehicles: [at('bird', 'b', 60)] }));
    await shown(1);
    expect(theMap()).toHaveFocus();

    const cluster = { id: 'c1', lat: 47.3769, lng: 8.5417, count: 12, providers: { lime: 12 } };
    view.rerender(drawn({ clustered: true, clusters: [cluster] }));
    const group = await waitFor(() => {
      const found = document.querySelector<HTMLElement>('.cluster-marker-wrap');
      expect(found).not.toBeNull();
      return found!;
    });
    group.focus();
    view.rerender(drawn({ vehicles: [at('bird', 'b', 60)] }));
    await waitFor(() => expect(document.querySelector('.cluster-marker-wrap')).toBeNull());
    expect(theMap()).toHaveFocus();
  });
});

it('asks for the ground again at once where the page\'s own request was lost, then after waits, and at once when back online', async () => {
  groundTileUrl.mockClear();
  groundTileUrl.mockImplementation(() => Promise.reject(new TypeError('Failed to fetch')));
  const view = render(map({ seenAt: Date.now(), updating: false }));
  await waitFor(() => expect(groundTileUrl).toHaveBeenCalledTimes(2), { timeout: 1_000 });
  await new Promise(resolve => { setTimeout(resolve, 300); });
  expect(groundTileUrl).toHaveBeenCalledTimes(2);
  groundTileUrl.mockImplementation(() => new Promise(() => {}));
  window.dispatchEvent(new Event('online'));
  expect(groundTileUrl).toHaveBeenCalledTimes(3);
  // It is on its way now: another sign of the line asks for nothing more.
  window.dispatchEvent(new Event('online'));
  expect(groundTileUrl).toHaveBeenCalledTimes(3);
  view.unmount();
});
