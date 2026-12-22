import { afterEach, describe, expect, it, vi } from 'vitest';
import { once } from 'node:events';
import type { Server } from 'node:http';
import type { AddressInfo } from 'node:net';
import { createSnapshotMetrics } from './metrics';
import { createSnapshotServer } from './snapshotServer';

const token = 'a-test-origin-token-with-at-least-32-characters';
const PLACES = '{"type":"FeatureCollection","features":[]}';
const SEARCH = { q: 'Rue de Rivoli 10', limit: '15', lang: 'fr', lat: '48.86', lon: '2.35' };
const servers: Server[] = [];

async function start(askPhoton: typeof fetch, metrics = createSnapshotMetrics()) {
  const server = createSnapshotServer({ token, production: true, snapshot: () => undefined, metrics, askPhoton });
  servers.push(server);
  server.listen(0, '127.0.0.1');
  await once(server, 'listening');
  const url = `http://127.0.0.1:${(server.address() as AddressInfo).port}/api/photon`;
  const search = (body: Record<string, string> | string = SEARCH, authorization = `Bearer ${token}`, signal?: AbortSignal) =>
    fetch(url, { method: 'POST', headers: { Authorization: authorization }, body: new URLSearchParams(body), signal });
  return { url, search, metrics };
}

afterEach(async () => {
  vi.restoreAllMocks();
  for (const server of servers.splice(0)) { server.closeAllConnections(); await new Promise<void>(resolve => server.close(() => resolve())); }
});

describe('the address searches the cache asks Photon', () => {
  it('asks komoot\'s Photon what the Worker searches for, and answers with its places', async () => {
    const ask = vi.fn<typeof fetch>(async () => new Response(PLACES));
    const { search } = await start(ask);

    const response = await search(`${new URLSearchParams(SEARCH)}&layer=house&layer=street`);

    expect(response.status).toBe(200);
    expect(await response.text()).toBe(PLACES);
    expect(response.headers.get('cache-control')).toBe('private, no-store');
    const [asked, init] = ask.mock.calls[0];
    const url = new URL(String(asked));
    expect(url.origin + url.pathname).toBe('https://photon.komoot.io/api/');
    expect(url.searchParams.get('q')).toBe('Rue de Rivoli 10');
    expect(url.searchParams.getAll('layer')).toEqual(['house', 'street']);
    // Neither the cache's token nor anything of the visitor's.
    expect(Object.keys(init!.headers!)).toEqual(['Accept', 'User-Agent']);
  });

  it('searches for the Worker alone, and for nothing but Photon\'s own parameters', async () => {
    const ask = vi.fn<typeof fetch>(async () => new Response(PLACES));
    const { url, search } = await start(ask);

    expect((await search(SEARCH, 'Bearer wrong')).status).toBe(401);
    expect((await fetch(url, { method: 'POST', body: new URLSearchParams(SEARCH) })).status).toBe(401);
    expect((await fetch(`${url}?${new URLSearchParams(SEARCH)}`, { headers: { Authorization: `Bearer ${token}` } })).status).toBe(405);
    expect((await search({ ...SEARCH, debug: '1' })).status).toBe(400);
    expect((await search({ ...SEARCH, q: '' })).status).toBe(400);
    expect((await search({ ...SEARCH, q: 'a'.repeat(5_000) })).status).toBe(400);
    expect(ask).not.toHaveBeenCalled();
    // The longest search the site takes, in the script that grows most once encoded.
    expect((await search({ ...SEARCH, q: '𐌰'.repeat(160) })).status).toBe(200);
  });

  it('says when Photon had too many searches or gave no answer, and logs nothing of what was typed', async () => {
    const said = (['error', 'warn', 'log', 'info'] as const).map(level => vi.spyOn(console, level).mockImplementation(() => {}));
    const answers: (Response | Error)[] = [new Response('', { status: 429 }), new Response('', { status: 503 }),
      new TypeError('fetch failed: https://photon.komoot.io/api/?q=Rue+de+Rivoli+10')];
    const { search, metrics } = await start(async () => {
      const answer = answers.shift()!;
      if (answer instanceof Error) throw answer;
      return answer;
    });

    expect([(await search()).status, (await search()).status, (await search()).status]).toEqual([429, 502, 502]);

    for (const spy of said) expect(spy).not.toHaveBeenCalled();
    const counted = metrics.render(undefined);
    expect(counted).toContain('scootradar_http_requests_total{route="/api/photon",status="429"} 1');
    expect(counted).toContain('scootradar_http_requests_total{route="/api/photon",status="502"} 2');
    expect(counted).not.toContain('Rivoli');
  });

  it('drops the call to Photon when the Worker stops waiting', async () => {
    const calls: AbortSignal[] = [];
    const { search } = await start((_, init) => new Promise((_resolve, reject) => {
      calls.push(init!.signal!);
      init!.signal!.addEventListener('abort', () => reject(init!.signal!.reason));
    }));
    const worker = new AbortController();
    const waiting = search(SEARCH, undefined, worker.signal).catch(() => 'gone');
    await vi.waitFor(() => expect(calls).toHaveLength(1));

    worker.abort();

    expect(await waiting).toBe('gone');
    await vi.waitFor(() => expect(calls[0].aborted).toBe(true));
  });
});
