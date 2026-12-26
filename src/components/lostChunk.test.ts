// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { bringChunk } from './lostChunk';

const lostFile = () => Promise.reject(Object.assign(new Error('Failed to load chunk /_next/static/chunks/map.js'), { name: 'ChunkLoadError' }));

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); vi.unstubAllGlobals(); sessionStorage.clear(); });

/** The page's reload and the network, as stand-ins. */
function page() {
  const reload = vi.fn();
  const fetcher = vi.fn<(file: string, init: RequestInit) => Promise<Response>>();
  vi.stubGlobal('fetch', fetcher);
  vi.stubGlobal('location', { ...window.location, reload });
  return { reload, fetcher };
}

describe('a part of the app', () => {
  it('is asked for again after waits that grow while its files are lost on the way', async () => {
    const load = vi.fn<() => Promise<string>>(lostFile);
    const here = vi.fn();
    const failed = vi.fn();
    bringChunk(load, here, failed);
    for (const [round, wait] of [1_000, 2_000, 5_000, 10_000, 30_000, 30_000].entries()) {
      await vi.advanceTimersByTimeAsync(wait - 1);
      expect(load).toHaveBeenCalledTimes(round + 1);
      if (round === 5) load.mockResolvedValue('map');
      await vi.advanceTimersByTimeAsync(1);
      expect(load).toHaveBeenCalledTimes(round + 2);
    }
    expect(here.mock.calls).toEqual([['map', true]]);
    await vi.advanceTimersByTimeAsync(120_000);
    expect(load).toHaveBeenCalledTimes(7);
    expect(failed).not.toHaveBeenCalled();
  });

  it('is asked for at once when the browser is back online, and no more once it is here or no longer wanted', async () => {
    const load = vi.fn<() => Promise<string>>().mockImplementationOnce(lostFile).mockResolvedValue('map');
    const here = vi.fn();
    bringChunk(load, here, vi.fn());
    await vi.advanceTimersByTimeAsync(0);
    window.dispatchEvent(new Event('online'));
    await vi.advanceTimersByTimeAsync(0);
    expect(here.mock.calls).toEqual([['map', true]]);
    window.dispatchEvent(new Event('online'));
    expect(load).toHaveBeenCalledTimes(2);

    const gone = vi.fn<() => Promise<string>>(lostFile);
    bringChunk(gone, here, vi.fn())();
    await vi.advanceTimersByTimeAsync(60_000);
    expect(gone).toHaveBeenCalledTimes(1);
  });

  it('that a new release has replaced is looked at after the third failure, and the page reloaded once', async () => {
    const { reload, fetcher } = page();
    fetcher.mockResolvedValue(new Response(null, { status: 404 }));
    bringChunk(lostFile, vi.fn(), vi.fn());
    await vi.advanceTimersByTimeAsync(2_999);
    expect(fetcher).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(fetcher.mock.calls).toEqual([['/_next/static/chunks/map.js', { cache: 'no-store' }]]);
    expect(reload).toHaveBeenCalledTimes(1);
    // The page reloaded finds it gone too: it waits as for a lost line, and does not reload without end.
    bringChunk(lostFile, vi.fn(), vi.fn());
    await vi.advanceTimersByTimeAsync(120_000);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('that is there, or that the line still loses, does not reload the page', async () => {
    const { reload, fetcher } = page();
    fetcher.mockResolvedValueOnce(new Response('', { status: 200 })).mockRejectedValue(new TypeError('Failed to fetch'));
    bringChunk(lostFile, vi.fn(), vi.fn());
    bringChunk(lostFile, vi.fn(), vi.fn());
    await vi.advanceTimersByTimeAsync(60_000);
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(reload).not.toHaveBeenCalled();
  });

  it('that came and does not run fails, and is not asked for again', async () => {
    const load = vi.fn<() => Promise<string>>().mockRejectedValue(new TypeError('x is not a function'));
    const failed = vi.fn();
    bringChunk(load, vi.fn(), failed);
    await vi.advanceTimersByTimeAsync(60_000);
    expect(load).toHaveBeenCalledTimes(1);
    expect(failed.mock.calls[0][0]).toBeInstanceOf(TypeError);
  });
});
