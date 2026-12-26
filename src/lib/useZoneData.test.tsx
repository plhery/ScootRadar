// @vitest-environment jsdom
import { act, renderHook } from '@testing-library/react';
import { afterEach, beforeAll, beforeEach, expect, it, vi } from 'vitest';
import { track } from '@/lib/analytics';
import { loadPolygonUnion } from '@/lib/polygonUnion';
import { heldUntil, VIEW_PACE } from '@/lib/requestPace';
import { proxyScooterSnapshot, type LastGoodStore } from '@/lib/scooterProxy';
import { useZoneData } from '@/lib/useZoneData';
import type { MapZone } from '@/lib/zones';

vi.mock('@/lib/analytics', () => ({ track: vi.fn() }));

const view = { bounds: { south: 47.3612, west: 8.5321, north: 47.3788, east: 8.5507 }, zoom: 16 };
const zone: MapZone = { id: 'f:0', provider: 'dott', kind: 'noRide', polygons: [] };
const answer = (pending: boolean, meta: { unavailable?: boolean; truncated?: boolean } = {}) =>
  Response.json({ zones: [zone], meta: { generatedAt: '', pending, unavailable: false, truncated: false, ...meta } });

// The library the first zones wait for: read from the disk, which the tests' clock doesn't wait for.
beforeAll(loadPolygonUnion);
beforeEach(() => { vi.useFakeTimers(); localStorage.clear(); });
afterEach(() => { vi.useRealTimers(); vi.restoreAllMocks(); vi.mocked(track).mockClear(); });

it('asks for nothing while off or zoomed out, and says why', () => {
  const fetcher = vi.spyOn(globalThis, 'fetch');
  const { result, rerender } = renderHook(({ query, enabled }) => useZoneData(query, enabled),
    { initialProps: { query: view, enabled: false } });
  expect(result.current.state).toBe('off');
  rerender({ query: { ...view, zoom: 13 }, enabled: true });
  expect(result.current.state).toBe('zoomIn');
  vi.advanceTimersByTime(1000);
  expect(fetcher).not.toHaveBeenCalled();
});

it('asks for the area rounded out to its grid, and again while the answer is pending', async () => {
  const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(answer(true)).mockResolvedValue(answer(false));
  const { result } = renderHook(() => useZoneData(view, true));
  expect(result.current.state).toBe('loading');
  await act(() => vi.advanceTimersByTimeAsync(250));
  expect(String(fetcher.mock.calls[0][0])).toBe('/api/zones?south=47.36&west=8.52&north=47.38&east=8.56&zoom=14');
  // What came is drawn meanwhile; that there are no others is not known yet.
  expect(result.current).toEqual({ zones: [zone], state: 'loading' });
  await act(() => vi.advanceTimersByTimeAsync(3000));
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(result.current).toEqual({ zones: [zone], state: 'shown' });
  await act(() => vi.advanceTimersByTimeAsync(10_000));
  expect(fetcher).toHaveBeenCalledTimes(2);
});

it('names the one operator shown, whose own edge is left out of the answer for all of them', async () => {
  const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => answer(false));
  const { rerender } = renderHook(({ only }: { only?: string }) => useZoneData(view, true, only), { initialProps: { only: 'lime' as string | undefined } });
  await act(() => vi.advanceTimersByTimeAsync(250));
  rerender({ only: undefined });
  await act(() => vi.advanceTimersByTimeAsync(250));
  expect(fetcher.mock.calls.map(([url]) => String(url))).toEqual([
    '/api/zones?south=47.36&west=8.52&north=47.38&east=8.56&zoom=14&provider=lime',
    '/api/zones?south=47.36&west=8.52&north=47.38&east=8.56&zoom=14',
  ]);
});

it('says the zones are unavailable where some are still on their way after the last try', async () => {
  const fetcher = vi.spyOn(globalThis, 'fetch').mockImplementation(async () => answer(true));
  const { result } = renderHook(() => useZoneData(view, true));
  await act(() => vi.advanceTimersByTimeAsync(250 + 3 * 3000));
  expect(fetcher).toHaveBeenCalledTimes(4);
  expect(result.current).toEqual({ zones: [zone], state: 'failed' });
});

it('says the zones are unavailable where some feeds\' could not be read, and asks again once the cache tries them again', async () => {
  const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(answer(false, { unavailable: true }))
    .mockResolvedValue(answer(false));
  const { result } = renderHook(() => useZoneData(view, true));
  await act(() => vi.advanceTimersByTimeAsync(250));
  // Those read are drawn, and the area is not said to have no others.
  expect(result.current).toEqual({ zones: [zone], state: 'failed' });
  await act(() => vi.advanceTimersByTimeAsync(59_000));
  expect(fetcher).toHaveBeenCalledTimes(1);
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(result.current).toEqual({ zones: [zone], state: 'shown' });
});

it('asks again for the zones the Worker kept while the server was down, and draws those it gives once back', async () => {
  // The Worker before the cache (scooterProxy.ts): an area kept without zones, given again while the server is down.
  const kept = new Map<string, Response>();
  const store: LastGoodStore = { waitUntil: () => {},
    cache: { match: async key => kept.get(key)?.clone(), put: async (key, response) => { kept.set(key, response); } } };
  const env = { SCOOTER_SNAPSHOT_API_URL: 'https://cache.example', SCOOTER_SNAPSHOT_API_TOKEN: 'token',
    SCOOTER_API_RATE_LIMITER: { limit: async () => ({ success: true }) } };
  let origin = (): Response => Response.json({ zones: [], meta: { generatedAt: '', pending: false, unavailable: false,
    truncated: false } }, { headers: { 'X-Scooter-Public-Cache-Control': 'public, max-age=300' } });
  const asked: string[] = [];
  vi.spyOn(globalThis, 'fetch').mockImplementation(async input => {
    const url = String(input);
    if (url.startsWith('https://cache.example/')) return origin();
    asked.push(url);
    return proxyScooterSnapshot(new Request(`https://map.example${url}`), env, store);
  });
  vi.spyOn(console, 'error').mockImplementation(() => {});
  const first = renderHook(() => useZoneData(view, true));
  await act(() => vi.advanceTimersByTimeAsync(250));
  expect(first.result.current).toEqual({ zones: [], state: 'shown' });
  first.unmount();

  origin = () => new Response('error code: 1033', { status: 530 });
  const { result } = renderHook(() => useZoneData(view, true));
  await act(() => vi.advanceTimersByTimeAsync(250));
  // Not "Zones not known here": what is kept may no longer be the operators'.
  expect(result.current).toEqual({ zones: [], state: 'failed' });
  await act(() => vi.advanceTimersByTimeAsync(30_000));
  origin = () => answer(false);
  await act(() => vi.advanceTimersByTimeAsync(30_000));
  expect(asked).toHaveLength(3);
  expect(result.current).toEqual({ zones: [zone], state: 'shown' });
  await act(() => vi.advanceTimersByTimeAsync(10 * 60_000));
  expect(asked).toHaveLength(3);
});

it('says some zones were left out of a truncated answer', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(answer(false, { truncated: true }));
  const { result } = renderHook(() => useZoneData(view, true));
  await act(() => vi.advanceTimersByTimeAsync(250));
  expect(result.current).toEqual({ zones: [zone], state: 'partial' });
});

it('says the zones are unavailable when the answer fails', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValue(Response.json({ error: 'busy' }, { status: 503 }));
  const { result } = renderHook(() => useZoneData(view, true));
  await act(() => vi.advanceTimersByTimeAsync(250));
  expect(result.current).toEqual({ zones: [], state: 'failed' });
  // Counted by its status alone, without the area.
  expect(vi.mocked(track).mock.calls).toEqual([['zones_error', { result: 'status_503' }]]);
});

it('asks again a minute later for zones whose request got no answer, three times at most, and counts the failure once', async () => {
  const fetcher = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
  const { result } = renderHook(() => useZoneData(view, true));
  await act(() => vi.advanceTimersByTimeAsync(250 + 59_000));
  expect(fetcher).toHaveBeenCalledTimes(1);
  await act(() => vi.advanceTimersByTimeAsync(1000));
  expect(fetcher).toHaveBeenCalledTimes(2);
  await act(() => vi.advanceTimersByTimeAsync(10 * 60_000));
  expect(fetcher).toHaveBeenCalledTimes(4);
  expect(result.current).toEqual({ zones: [], state: 'failed' });
  expect(vi.mocked(track).mock.calls).toEqual([['zones_error', { result: 'request_failed' }]]);
});

it('asks at once for zones whose request got no answer when the browser is back online, and for no others', async () => {
  const fetcher = vi.spyOn(globalThis, 'fetch').mockRejectedValue(new TypeError('Failed to fetch'));
  const { result } = renderHook(() => useZoneData(view, true));
  // Long enough offline for the three tries to be over.
  await act(() => vi.advanceTimersByTimeAsync(10 * 60_000));
  expect(fetcher).toHaveBeenCalledTimes(4);
  fetcher.mockResolvedValue(answer(false));
  window.dispatchEvent(new Event('online'));
  await act(() => vi.advanceTimersByTimeAsync(0));
  expect(result.current).toEqual({ zones: [zone], state: 'shown' });
  window.dispatchEvent(new Event('online'));
  await act(() => vi.advanceTimersByTimeAsync(10 * 60_000));
  expect(fetcher).toHaveBeenCalledTimes(5);
});

it('draws the zones when a failed request asked again is answered', async () => {
  const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(Response.json({ error: 'busy' }, { status: 503 }))
    .mockResolvedValue(answer(false));
  const { result } = renderHook(() => useZoneData(view, true));
  await act(() => vi.advanceTimersByTimeAsync(250));
  expect(result.current).toEqual({ zones: [], state: 'failed' });
  await act(() => vi.advanceTimersByTimeAsync(60_000));
  expect(fetcher).toHaveBeenCalledTimes(2);
  expect(result.current).toEqual({ zones: [zone], state: 'shown' });
});

it('counts a request that fails after a pending answer, once', async () => {
  vi.spyOn(globalThis, 'fetch').mockResolvedValueOnce(answer(true)).mockRejectedValue(new TypeError('Failed to fetch'));
  renderHook(() => useZoneData(view, true));
  await act(() => vi.advanceTimersByTimeAsync(250 + 3000 + 5 * 60_000));
  expect(vi.mocked(track).mock.calls).toEqual([['zones_error', { result: 'request_failed' }]]);
});

it('counts a request that gets no answer, and not one given up for another area', async () => {
  const fetcher = vi.spyOn(globalThis, 'fetch').mockRejectedValueOnce(new TypeError('Failed to fetch'));
  const { result, rerender } = renderHook(({ query }) => useZoneData(query, true), { initialProps: { query: view } });
  await act(() => vi.advanceTimersByTimeAsync(250));
  expect(result.current.state).toBe('failed');
  expect(vi.mocked(track).mock.calls).toEqual([['zones_error', { result: 'request_failed' }]]);
  fetcher.mockImplementation((_, init) => new Promise((_resolve, reject) =>
    init?.signal?.addEventListener('abort', () => reject(new DOMException('Aborted', 'AbortError')))));
  rerender({ query: { ...view, bounds: { south: 46.94, west: 7.43, north: 46.96, east: 7.46 } } });
  await act(() => vi.advanceTimersByTimeAsync(250));
  rerender({ query: view });
  await act(() => vi.advanceTimersByTimeAsync(250));
  expect(vi.mocked(track)).toHaveBeenCalledTimes(1);
});

it('waits for shared map capacity before loading zones', async () => {
  localStorage.setItem('scooters-requests', JSON.stringify(Array(60).fill(Date.now())));
  const fetcher = vi.spyOn(globalThis, 'fetch').mockResolvedValue(answer(false));
  const hook = renderHook(() => useZoneData(view, true));
  await act(() => vi.advanceTimersByTimeAsync(59_999));
  expect(fetcher).not.toHaveBeenCalled();
  await act(() => vi.advanceTimersByTimeAsync(1));
  expect(fetcher).toHaveBeenCalledTimes(1);
  hook.unmount();
});

it('shares a zone refusal and waits out its full deadline before retrying', async () => {
  const fetcher = vi.spyOn(globalThis, 'fetch')
    .mockResolvedValueOnce(new Response(null, { status: 429, headers: { 'Retry-After': '120' } }))
    .mockResolvedValueOnce(answer(false));
  const hook = renderHook(() => useZoneData(view, true));
  await act(() => vi.advanceTimersByTimeAsync(250));
  expect(heldUntil(VIEW_PACE, Date.now())).toBe(Date.now() + 120_000);
  await act(() => vi.advanceTimersByTimeAsync(119_999));
  expect(fetcher).toHaveBeenCalledTimes(1);
  await act(() => vi.advanceTimersByTimeAsync(1));
  expect(fetcher).toHaveBeenCalledTimes(2);
  hook.unmount();
});
