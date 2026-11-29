// @vitest-environment jsdom

import { render, waitFor } from '@testing-library/react';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import MapComponent from '@/components/MapComponent';
import { I18nProvider } from '@/lib/i18n';
import type { LastSeenStatus } from '@/lib/scooterDataState';
import type { Vehicle } from '@/lib/types';

// The ground's tiles are never asked for: the map stays the plain colour of the land.
vi.mock('@/lib/quietGround', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/quietGround')>(),
  groundTileUrl: () => new Promise<string>(() => {}),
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
});
