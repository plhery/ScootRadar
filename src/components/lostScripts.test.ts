// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { LOST_SCRIPTS_SCRIPT } from './lostScripts';

const APP = '/_next/static/chunks/app.js';
const STYLES = '/_next/static/chunks/app.css';
const listeners: [string, EventListenerOrEventListenerObject, boolean | AddEventListenerOptions | undefined][] = [];

/** The page's tags, each of which has run into an error or not, and the ones asked for again behind them. */
const tags = () => [...document.head.querySelectorAll('script, link')].map(tag => tag.getAttribute('src') ?? tag.getAttribute('href'));
const lose = (selector: string) => {
  const found = [...document.querySelectorAll(selector)];
  found[found.length - 1].dispatchEvent(new Event('error'));
};

beforeEach(() => {
  vi.useFakeTimers();
  document.head.innerHTML = `<link rel="stylesheet" href="${STYLES}"><script async src="${APP}"></script><link rel="preload" as="script" href="/_next/static/chunks/map.js">`;
  const add = window.addEventListener.bind(window);
  vi.spyOn(window, 'addEventListener').mockImplementation((type: string, listener: EventListenerOrEventListenerObject, options?: boolean | AddEventListenerOptions) => {
    listeners.push([type, listener, options]);
    add(type, listener, options);
  });
  new Function(LOST_SCRIPTS_SCRIPT)();
});
afterEach(() => {
  for (const [type, listener, options] of listeners.splice(0)) window.removeEventListener(type, listener, options);
  document.head.innerHTML = '';
  delete window.scooterFilesLost;
  sessionStorage.clear();
  vi.useRealTimers();
  vi.unstubAllGlobals();
  vi.restoreAllMocks();
});

describe('a script of the page that did not come', () => {
  it('is asked for again after waits that grow, until it is here', () => {
    lose('script');
    expect(window.scooterFilesLost).toBe(true);
    for (const [round, wait] of [500, 1_000, 2_000, 4_000, 8_000, 15_000, 30_000, 30_000].entries()) {
      vi.advanceTimersByTime(wait - 1);
      expect(document.querySelectorAll('script')).toHaveLength(round + 1);
      vi.advanceTimersByTime(1);
      expect(document.querySelectorAll('script')).toHaveLength(round + 2);
      lose('script');
    }
    vi.advanceTimersByTime(30_000);
    const asked = document.querySelectorAll('script').length;
    vi.advanceTimersByTime(120_000);
    expect(document.querySelectorAll('script')).toHaveLength(asked);
  });

  it('is asked for at once when the browser is back online, in one go with the styles, which keep their place', () => {
    lose('script');
    lose('link[rel="stylesheet"]');
    window.dispatchEvent(new Event('online'));
    expect(tags()).toEqual([STYLES, STYLES, APP, APP, '/_next/static/chunks/map.js']);
    window.dispatchEvent(new Event('online'));
    vi.advanceTimersByTime(60_000);
    expect(tags()).toHaveLength(5);
  });

  it('is asked for again although the app’s loader took its tag away', () => {
    const tag = document.querySelector('script')!;
    lose('script');
    tag.remove();
    vi.advanceTimersByTime(500);
    expect(tags()).toEqual([STYLES, '/_next/static/chunks/map.js', APP]);
  });

  it('that a new release has replaced is looked at with the third try, and the page reloaded once', async () => {
    const reload = vi.fn();
    const fetcher = vi.fn(async () => new Response(null, { status: 404 }));
    vi.stubGlobal('fetch', fetcher);
    vi.stubGlobal('location', { ...window.location, reload });
    const loseForAMinute = async () => { for (let i = 0; i < 60; i++) { lose('script'); await vi.advanceTimersByTimeAsync(1_000); } };
    await loseForAMinute();
    expect(fetcher.mock.calls).toEqual([[APP, { cache: 'no-store' }]]);
    expect(reload).toHaveBeenCalledTimes(1);
    // The page reloaded a moment ago finds it gone too, and goes on as for a lost line.
    sessionStorage.setItem('scooters-pwa-last-reload', String(Date.now()));
    window.dispatchEvent(new Event('online'));
    await loseForAMinute();
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(reload).toHaveBeenCalledTimes(1);
  });

  it('is not one the app asks for itself, a preload or another site’s', () => {
    const own = document.createElement('script');
    own.onerror = () => {};
    own.setAttribute('src', '/_next/static/chunks/map.js');
    const other = document.createElement('script');
    other.setAttribute('src', 'https://u.plhery.com/script.js');
    document.head.appendChild(own);
    document.head.appendChild(other);
    lose('script');
    own.dispatchEvent(new Event('error'));
    lose('link[rel="preload"]');
    vi.advanceTimersByTime(60_000);
    expect(tags()).toHaveLength(5);
    expect(window.scooterFilesLost).toBeUndefined();
  });
});
