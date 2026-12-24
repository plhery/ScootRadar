// @vitest-environment jsdom

import { fireEvent, render, waitFor } from '@testing-library/react';
import { beforeEach, expect, it, vi } from 'vitest';
import MapComponent from '@/components/MapComponent';
import { I18nProvider } from '@/lib/i18n';
import type { ScooterCluster } from '@/lib/types';

// Leaflet flies only where it finds 3D transforms, which jsdom has under no name it knows: said before it is loaded.
vi.hoisted(() => {
  Object.assign(window, { WebKitCSSMatrix: class { m11 = 1; } });
});

// The ground's tiles are never asked for: the map stays the plain colour of the land.
vi.mock('@/lib/quietGround', async importOriginal => ({
  ...await importOriginal<typeof import('@/lib/quietGround')>(),
  groundTileUrl: () => new Promise<string>(() => {}),
}));

let height = 800;

beforeEach(() => {
  height = 800;
  vi.stubGlobal('matchMedia', (query: string) => ({
    matches: false, media: query, onchange: null,
    addEventListener: () => {}, removeEventListener: () => {}, addListener: () => {}, removeListener: () => {}, dispatchEvent: () => false,
  }));
  vi.stubGlobal('ResizeObserver', class { observe() {} unobserve() {} disconnect() {} });
  vi.spyOn(HTMLElement.prototype, 'clientWidth', 'get').mockReturnValue(390);
  vi.spyOn(HTMLElement.prototype, 'clientHeight', 'get').mockImplementation(() => height);
});

const group: ScooterCluster = { id: 'c1', lat: 47.3785, lng: 8.5445, count: 12, providers: { lime: 12 } };

function map(props: Partial<React.ComponentProps<typeof MapComponent>>) {
  return (
    <I18nProvider>
      <MapComponent vehicles={[]} clusters={[group]} clustered origin={[47.3769, 8.5417]} initialZoom={12} distanceOrigin={null}
        userLocation={null} headingEnabled={false} focusLocation={null} focusZoom={null} focusVersion={0} destination={null}
        onViewportChange={() => {}} selectedVehicleKey={null} onVehicleSelect={() => {}} selectedParkingId={null}
        onParkingSelect={() => {}} {...props} />
    </I18nProvider>
  );
}

const pause = (ms: number) => new Promise(resolve => setTimeout(resolve, ms));

// Between two whole zooms, as during a flight, the server took the request for a broken one (400, scooterQuery.ts).
it('says a whole zoom where the window is resized during a flight, as by the keyboard of a search closing', async () => {
  const zooms: number[] = [];
  const onViewportChange = (_: unknown, zoom: number) => { zooms.push(zoom); };
  const view = render(map({ onViewportChange }));
  await waitFor(() => expect(zooms.length).toBeGreaterThan(0));
  zooms.length = 0;
  view.rerender(map({ onViewportChange, focusLocation: [47.40, 8.60], focusZoom: 16, focusVersion: 1 }));
  height = 500;
  fireEvent(window, new Event('resize'));
  await waitFor(() => expect(zooms.at(-1)).toBe(16), { timeout: 3000 });
  // The resize's report, 200 ms after it and in the flight, came first.
  expect(zooms.length).toBeGreaterThan(1);
  expect(zooms.filter(zoom => !Number.isInteger(zoom))).toEqual([]);
});

it('ends on a whole zoom where a group is pressed during a flight', async () => {
  const zooms: number[] = [];
  const onViewportChange = (_: unknown, zoom: number) => { zooms.push(zoom); };
  const view = render(map({ onViewportChange }));
  const marker = await waitFor(() => {
    const found = document.querySelector<HTMLElement>('.scooter-cluster-wrap, .leaflet-marker-icon');
    expect(found).not.toBeNull();
    return found!;
  });
  view.rerender(map({ onViewportChange, focusLocation: [47.40, 8.60], focusZoom: 16, focusVersion: 1 }));
  await pause(200);
  zooms.length = 0;
  fireEvent.click(marker);
  await waitFor(() => expect(zooms.length).toBeGreaterThan(0), { timeout: 3000 });
  await pause(100);
  expect(zooms.filter(zoom => !Number.isInteger(zoom))).toEqual([]);
  const container = document.querySelector<HTMLElement>('[data-zoom]')!;
  expect(Number.isInteger(Number(container.dataset.zoom))).toBe(true);
});
