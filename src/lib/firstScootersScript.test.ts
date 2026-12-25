// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseClientParams, parseStoredClientParams, startingClientParams } from '@/lib/clientParams';
import { FIRST_SCOOTERS_SCRIPT } from '@/lib/firstScootersScript';
import { noteRefusal, recentRequests, VIEW_PACE } from '@/lib/requestPace';
import { scooterQueryKey } from '@/lib/scooterDataState';
import { askFirstScooters, LINK_ZOOM, resetFirstScooters, startQuery, takeFirstScooters } from '@/lib/useFirstScooters';

const sent = vi.fn<(url: string, init: RequestInit) => Promise<Response>>();
const PHONE = { width: 412, height: 839 };

/** Opens the map at the address on a page of that size, and gives the scooters its script asked for. */
function open(search: string, size = PHONE): string | null {
  window.history.replaceState(null, '', `/map${search}`);
  document.body.innerHTML = '<div class="app-shell"></div>';
  const shell = document.querySelector('.app-shell')!;
  Object.defineProperty(shell, 'clientWidth', { value: size.width });
  Object.defineProperty(shell, 'clientHeight', { value: size.height });
  sent.mockClear();
  delete window.scooterFirst;
  new Function(FIRST_SCOOTERS_SCRIPT)();
  return sent.mock.calls[0]?.[0] ?? null;
}

/** What the app asks for first at the same address, as the page works it out once it has started. */
function appQuery(search: string, size = PHONE) {
  const params = startingClientParams(parseClientParams(new URLSearchParams(search)), parseStoredClientParams(localStorage.getItem('scooters-params')));
  return startQuery(params.origin!, LINK_ZOOM, size, params.vehicles);
}

beforeEach(() => {
  localStorage.clear();
  sent.mockImplementation(() => Promise.resolve(new Response('{}')));
  vi.stubGlobal('fetch', sent);
});
afterEach(() => {
  resetFirstScooters();
  delete window.scooterFirst;
  document.body.innerHTML = '';
  window.history.replaceState(null, '', '/');
  vi.unstubAllGlobals();
});

describe('the scooters asked for before the app starts', () => {
  it('are the ones the app asks for, wherever the link opens and whatever the size of the map', () => {
    // The same places at every run, from all over the map, with as many decimals as links have.
    let seed = 7;
    const random = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
    for (let round = 0; round < 3000; round += 1) {
      const place = [random() * 160 - 80, random() * 350 - 175].map(value => value.toFixed(round % 7));
      const size = { width: 320 + Math.floor(random() * 2300), height: 480 + Math.floor(random() * 1300) };
      const search = `?origin=${place.join(',')}`;
      expect(open(search, size)).toBe(`/api/scooters?${scooterQueryKey(appQuery(search, size))}`);
      localStorage.clear();
    }
  });

  it('are taken up by the app, which then sends none', async () => {
    open('?origin=52.52,13.405');
    const query = appQuery('?origin=52.52,13.405');
    const { viewId } = window.scooterFirst!;
    expect(sent.mock.calls[0][1]).toMatchObject({ headers: { 'X-Scooter-View': `${viewId}.1` }, cache: 'no-store' });
    askFirstScooters(query);
    expect(sent).toHaveBeenCalledTimes(1);
    const first = takeFirstScooters(scooterQueryKey(query))!;
    expect(first.viewId).toBe(viewId);
    expect((await first.response).ok).toBe(true);
    expect(first.answeredAt).toBeTypeOf('number');
    // Counted once, with the requests of the last minute.
    expect(recentRequests(Date.now())).toHaveLength(1);
  });

  it('are cancelled when the app asks for others, as after a turn of the phone', () => {
    open('?origin=52.52,13.405');
    const { controller } = window.scooterFirst!;
    askFirstScooters(appQuery('?origin=52.52,13.405', { width: 839, height: 412 }));
    expect(controller.signal.aborted).toBe(true);
    expect(sent).toHaveBeenCalledTimes(2);
    expect(window.scooterFirst).toBeUndefined();
  });

  it('are with bikes where the link says so, or else the choice kept on the device', () => {
    for (const [link, saved] of [
      ['&vehicles=bike', null], ['&vehicles=scooter,bike', null], ['&vehicles=bike%2Cscooter', null], ['&vehicles=scooter', 'bike'],
      ['', 'bike'], ['', 'scooter,bike'], ['&minRange=5000', null], ['', null],
    ]) {
      if (saved) localStorage.setItem('scooters-params', JSON.stringify({ vehicles: saved, theme: 'dark' }));
      const search = `?origin=52.52,13.405${link}`;
      expect(open(search)).toBe(`/api/scooters?${scooterQueryKey(appQuery(search))}`);
      localStorage.clear();
    }
  });

  it('are left to the app without a place, or with one or a choice the script does not read', () => {
    for (const search of ['', '?origin=', '?origin=here', '?origin=52.52', '?origin=1e1,2', '?origin=89,13', '?origin=52.5,179.9',
      '?origin=95,13', '?origin=52.52,13.405&vehicles=car', '?origin=52.52,13.405&vehicles=constructor']) {
      expect(open(search)).toBeNull();
      expect(window.scooterFirst).toBeUndefined();
    }
    localStorage.setItem('scooters-params', '{not json');
    expect(open('?origin=52.52,13.405')).toBeNull();
  });

  it('wait with the app while a refusal lasts, and after a minute of many requests', () => {
    noteRefusal(new Response(null, { status: 429, headers: { 'Retry-After': '30' } }), Date.now());
    expect(open('?origin=52.52,13.405')).toBeNull();
    localStorage.clear();
    const now = Date.now();
    localStorage.setItem('scooters-requests', JSON.stringify(Array.from({ length: VIEW_PACE }, () => now - 1000)));
    expect(open('?origin=52.52,13.405')).toBeNull();
    // Those of an hour ago hold nothing up.
    localStorage.setItem('scooters-requests', JSON.stringify(Array.from({ length: VIEW_PACE }, () => now - 3_600_000)));
    expect(open('?origin=52.52,13.405')).not.toBeNull();
  });
});
