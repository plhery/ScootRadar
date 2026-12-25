// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MAP_PASS_PATH } from '@/lib/mapPass';
import { askForMapPass, MAP_PASS_DELAY_MS, MAP_PASS_RETRY_MS, MAP_PASS_URGENT_RETRY_MS, mapPassFailure, mapPassHeaders,
  mapPassNow, mapPassWaitMs, noteMapPassCounted, noteMapPassUnheld, resetMapPassForTests } from '@/lib/mapPassClient';

const fetcher = vi.fn<(input: string, init: RequestInit) => Promise<Response>>();
type Options = Record<string, unknown> & { callback(token: string): void; 'error-callback'(code: string): unknown; 'unsupported-callback'(): void };
const passes = (_container: HTMLElement, options: Record<string, unknown>) => {
  queueMicrotask(() => (options as Options).callback('turnstile-token'));
  return 'widget';
};
const render = vi.fn(passes);
/** The Worker's answer to a token: the pass it also sets as a cookie, for a day. */
const given = (pass = 'a-pass') => Response.json({ pass, expiresAt: Math.floor(Date.now() / 1000) + 86_400 });

beforeEach(() => {
  vi.useFakeTimers();
  resetMapPassForTests();
  fetcher.mockReset().mockImplementation(async () => given());
  render.mockReset().mockImplementation(passes);
  vi.stubGlobal('fetch', fetcher);
  window.turnstile = { render, remove: vi.fn() };
});

afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  delete window.turnstile;
});

describe('the map pass, asked for at once', () => {
  it('asks Turnstile without waiting, and the Worker for the pass it gives', async () => {
    await expect(mapPassNow()).resolves.toBe(true);
    expect(render).toHaveBeenCalledOnce();
    expect(fetcher).toHaveBeenCalledWith(MAP_PASS_PATH, expect.objectContaining({ method: 'POST',
      body: JSON.stringify({ token: 'turnstile-token' }) }));
  });

  it('joins the background try under way rather than starting another', async () => {
    askForMapPass(Date.now());
    const now = mapPassNow();
    await vi.advanceTimersByTimeAsync(MAP_PASS_DELAY_MS);
    await expect(now).resolves.toBe(true);
    expect(render).toHaveBeenCalledOnce();
    expect(fetcher).toHaveBeenCalledOnce();
  });

  it('does not try again within half a minute of a try that failed, or of a pass that was not held', async () => {
    fetcher.mockResolvedValueOnce(new Response(null, { status: 403 }));
    await expect(mapPassNow()).resolves.toBe(false);
    await expect(mapPassNow()).resolves.toBe(false);
    expect(fetcher).toHaveBeenCalledOnce();
    vi.advanceTimersByTime(MAP_PASS_URGENT_RETRY_MS);
    await expect(mapPassNow()).resolves.toBe(true);
    expect(fetcher).toHaveBeenCalledTimes(2);
    noteMapPassUnheld();
    await expect(mapPassNow()).resolves.toBe(false);
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('gives up at the first check that fails, and says why there is no pass and when the next check may be made', async () => {
    render.mockImplementation((_container, options) => {
      queueMicrotask(() => expect((options as Options)['error-callback']('600010')).toBe(true));
      return 'widget';
    });
    expect(mapPassFailure()).toBeNull();
    await expect(mapPassNow()).resolves.toBe(false);
    expect(render.mock.lastCall?.[1].retry).toBe('never');
    expect(mapPassFailure()).toBe('turnstile_600010');
    expect(mapPassWaitMs(Date.now())).toBe(MAP_PASS_URGENT_RETRY_MS);
    vi.advanceTimersByTime(MAP_PASS_URGENT_RETRY_MS + 1);
    expect(mapPassWaitMs(Date.now())).toBe(0);

    // What is not one of Turnstile's codes is not repeated; a browser it does not serve and a refusal are named.
    render.mockImplementationOnce((_container, options) => {
      queueMicrotask(() => (options as Options)['error-callback']('https://example.com/?q=1'));
      return 'widget';
    });
    await mapPassNow();
    expect(mapPassFailure()).toBe('turnstile_unknown');
    vi.advanceTimersByTime(MAP_PASS_URGENT_RETRY_MS);
    render.mockImplementationOnce((_container, options) => { queueMicrotask((options as Options)['unsupported-callback']); return 'widget'; });
    await mapPassNow();
    expect(mapPassFailure()).toBe('unsupported');
    vi.advanceTimersByTime(MAP_PASS_URGENT_RETRY_MS);
    render.mockImplementation(passes);
    fetcher.mockResolvedValueOnce(new Response(null, { status: 403 }));
    await mapPassNow();
    expect(mapPassFailure()).toBe('pass_403');
    vi.advanceTimersByTime(MAP_PASS_URGENT_RETRY_MS);
    fetcher.mockRejectedValueOnce(new TypeError('Failed to fetch'));
    await mapPassNow();
    expect(mapPassFailure()).toBe('pass_unanswered');
    vi.advanceTimersByTime(MAP_PASS_URGENT_RETRY_MS);
    await expect(mapPassNow()).resolves.toBe(true);
    expect(mapPassFailure()).toBeNull();
    noteMapPassUnheld();
    expect(mapPassFailure()).toBe('unheld');
  });
});

describe('the pass this page was given', () => {
  it('is carried by its requests until it expires, for a browser that refuses the cookie', async () => {
    expect(mapPassHeaders()).toEqual({});
    await mapPassNow();
    expect(mapPassHeaders()).toEqual({ 'X-Scooter-Pass': 'a-pass' });
    expect(mapPassHeaders(Date.now() + 86_400_000)).toEqual({});
  });

  it('is left to the cookie where the answer holds none that can be read', async () => {
    fetcher.mockResolvedValue(new Response(null, { status: 204 }));
    await expect(mapPassNow()).resolves.toBe(true);
    expect(mapPassHeaders()).toEqual({});
  });
});

describe('the map pass, asked for in the background', () => {
  const ask = async () => { askForMapPass(); await vi.advanceTimersByTimeAsync(MAP_PASS_DELAY_MS); };

  it('leaves Turnstile to check again what it did not pass at first, for half a minute', async () => {
    render.mockImplementation((_container, options) => {
      (options as Options)['error-callback']('300030');
      window.setTimeout(() => (options as Options).callback('second-token'), 8_000);
      return 'widget';
    });
    await ask();
    expect(render.mock.lastCall?.[1].retry).toBe('auto');
    expect(fetcher).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(8_000);
    expect(fetcher).toHaveBeenCalledOnce();
    expect(mapPassHeaders()).toEqual({ 'X-Scooter-Pass': 'a-pass' });

    resetMapPassForTests();
    render.mockImplementation((_container, options) => { (options as Options)['error-callback']('300030'); return 'widget'; });
    await ask();
    await vi.advanceTimersByTimeAsync(29_999);
    expect(mapPassFailure()).toBeNull();
    await vi.advanceTimersByTimeAsync(1);
    expect(mapPassFailure()).toBe('turnstile_300030');
    expect(window.turnstile!.remove).toHaveBeenCalled();
  });

  it('is asked for once in ten minutes, but again after half a minute where the pass had counted, as on another network', async () => {
    await ask();
    await vi.advanceTimersByTimeAsync(MAP_PASS_URGENT_RETRY_MS);
    await ask();
    expect(render).toHaveBeenCalledOnce();
    // The next answers count the pass; then the phone leaves the network it was given on.
    noteMapPassCounted();
    fetcher.mockImplementation(async () => given('another-pass'));
    await ask();
    expect(render).toHaveBeenCalledTimes(2);
    expect(mapPassHeaders()).toEqual({ 'X-Scooter-Pass': 'another-pass' });
    // Not counted there either: ten minutes, as before.
    await vi.advanceTimersByTimeAsync(MAP_PASS_URGENT_RETRY_MS);
    await ask();
    expect(render).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(MAP_PASS_RETRY_MS);
    await ask();
    expect(render).toHaveBeenCalledTimes(3);
  });
});
