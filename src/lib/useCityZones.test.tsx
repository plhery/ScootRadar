// @vitest-environment jsdom
import { renderHook, waitFor } from '@testing-library/react';
import { afterEach, expect, it, vi } from 'vitest';
import type { MapBounds } from '@/lib/types';

const BERGEN = { bounds: { south: 60.388, west: 5.305, north: 60.405, east: 5.345 }, zoom: 14 };
const PORTO = { bounds: { south: 41.14, west: -8.62, north: 41.155, east: -8.6 }, zoom: 16 };
const ZURICH = { bounds: { south: 47.36, west: 8.53, north: 47.38, east: 8.55 }, zoom: 16 };

// The Ferry Building, on San Francisco's Port.
const FERRY_BUILDING = { bounds: { south: 37.785, west: -122.405, north: 37.8, east: -122.385 }, zoom: 15 };

type View = { bounds: MapBounds; zoom: number } | null;

afterEach(() => { vi.restoreAllMocks(); });

/** The hook as the page first has it, no city loaded. */
async function fresh() {
  vi.resetModules();
  const [{ useCityZones: hook }, { CITY_ZONE_FILES }, { ZONE_CITIES }] = await Promise.all([
    import('@/lib/useCityZones'), import('@/lib/cityZoneFiles'), import('@/lib/zoneCityCatalog'),
  ]);
  const useCityZones = (view: View, cities: Parameters<typeof hook>[1] = ZONE_CITIES, now = Date.now()) => hook(view, cities, now);
  return { useCityZones, ZONE_CITIES, bergen: vi.spyOn(CITY_ZONE_FILES, 'bergen'), porto: vi.spyOn(CITY_ZONE_FILES, 'porto') };
}

it('loads nothing further out than zoom 14 or away from the cities, and gives the same empty list', async () => {
  const { useCityZones, bergen, porto } = await fresh();
  const { result, rerender } = renderHook(({ view }: { view: View }) => useCityZones(view), { initialProps: { view: null as View } });
  const empty = result.current;
  expect(empty).toEqual([]);
  rerender({ view: { ...BERGEN, zoom: 13 } });
  rerender({ view: ZURICH });
  expect(result.current).toBe(empty);
  expect(bergen).not.toHaveBeenCalled();
  expect(porto).not.toHaveBeenCalled();
});

it('loads a city\'s zones once a view from zoom 14 reaches it, once, and keeps them', async () => {
  const { useCityZones, bergen, porto } = await fresh();
  const { result, rerender } = renderHook(({ view }: { view: View }) => useCityZones(view), { initialProps: { view: BERGEN } });
  await waitFor(() => expect(result.current).toHaveLength(789));
  expect(result.current.every(zone => zone.authority === 'Bergen kommune' && (zone.ring?.length ?? 0) >= 3)).toBe(true);
  const zones = result.current;
  rerender({ view: { ...BERGEN, zoom: 16 } });
  rerender({ view: ZURICH });
  expect(result.current).toBe(zones);
  expect(bergen).toHaveBeenCalledTimes(1);
  expect(porto).not.toHaveBeenCalled();
});

it('asks again for a city whose zones failed to load once the view changes', async () => {
  const { useCityZones, porto } = await fresh();
  porto.mockRejectedValueOnce(new Error('offline'));
  const { result, rerender } = renderHook(({ view }: { view: View }) => useCityZones(view), { initialProps: { view: PORTO } });
  expect(porto).toHaveBeenCalledTimes(1);
  await expect(porto.mock.results[0].value).rejects.toThrow('offline');
  expect(result.current).toEqual([]);
  rerender({ view: { ...PORTO, zoom: 17 } });
  await waitFor(() => expect(result.current).toHaveLength(230));
  expect(porto).toHaveBeenCalledTimes(2);
});

it('loads the zones of a city in view once the index of the cities has arrived, the page loading it after the map is up', async () => {
  const { useCityZones, ZONE_CITIES, bergen } = await fresh();
  const { result, rerender } = renderHook(({ cities }: { cities: typeof ZONE_CITIES }) => useCityZones(BERGEN, cities),
    { initialProps: { cities: [] as typeof ZONE_CITIES } });
  expect(result.current).toEqual([]);
  expect(bergen).not.toHaveBeenCalled();
  rerender({ cities: ZONE_CITIES });
  await waitFor(() => expect(result.current).toHaveLength(789));
  expect(bergen).toHaveBeenCalledTimes(1);
});

it('has the zones a city sets for certain days on those days alone: a map left open past the last one loses them', async () => {
  const { useCityZones } = await fresh();
  const clock = vi.spyOn(Date, 'now');
  const at = (when: string) => { clock.mockReturnValue(Date.parse(when)); return Date.parse(when); };
  const { result, rerender } = renderHook(({ view, now }: { view: View; now: number }) => useCityZones(view, undefined, now),
    { initialProps: { view: FERRY_BUILDING as View, now: at('2027-01-17T20:00:00Z') } });
  const count = (authority: string) => result.current.filter(zone => zone.authority === authority).length;
  await waitFor(() => expect(count('SFMTA')).toBe(5));
  expect(result.current).toHaveLength(5);
  // The day they start, at the first view after its midnight there.
  rerender({ view: { ...FERRY_BUILDING, zoom: 16 }, now: at('2027-01-18T08:01:00Z') });
  await waitFor(() => expect(count('SFMTA, Jan 18–24')).toBe(2));
  expect(result.current).toHaveLength(7);
  // The same list a minute later, so that nothing is drawn again; and none once the days are over.
  const zones = result.current;
  rerender({ view: { ...FERRY_BUILDING, zoom: 16 }, now: at('2027-01-18T08:02:00Z') });
  expect(result.current).toBe(zones);
  rerender({ view: { ...FERRY_BUILDING, zoom: 16 }, now: at('2027-01-25T08:01:00Z') });
  expect(result.current).toHaveLength(5);
  rerender({ view: { ...FERRY_BUILDING, zoom: 16 }, now: at('2027-02-17T08:01:00Z') });
  expect(count('SFMTA, Feb 17–21')).toBe(2);
});
