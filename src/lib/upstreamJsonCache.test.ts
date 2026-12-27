import { describe, expect, it, vi } from 'vitest';
import { byOurClock, retryAfterAt, UpstreamEmptyDocumentError, UpstreamHttpError, UpstreamJsonCache, upstreamCacheEntriesFor,
  type UpstreamJsonOptions } from '@/lib/upstreamJsonCache';
import { documentPacker } from '../../server/documentPacker';
import { fetchedStatusObservedAt, statusObservedAt } from '@/lib/feedValidation';

const options: UpstreamJsonOptions = {
  headers: { Accept: 'application/json' },
  freshSeconds: 30,
  staleIfErrorSeconds: 300,
  timeoutMs: 1_000,
};
const sensitiveUrl = 'https://example.com/feed?Geometry=8.5417%2C47.3769&q=Zurich+HB';

function jsonResponse(value: unknown, status = 200): Response {
  return new Response(JSON.stringify(value), {
    status,
    headers: { 'Content-Type': 'application/json' },
  });
}

describe('UpstreamJsonCache', () => {
  it('coalesces concurrent fetches and serves the fresh value from memory', async () => {
    let resolveResponse: ((response: Response) => void) | undefined;
    const fetcher = vi.fn(() => new Promise<Response>(resolve => {
      resolveResponse = resolve;
    }));
    const cache = new UpstreamJsonCache({ fetcher });

    const first = cache.fetch<{ version: number }>('https://example.com/feed', options);
    const second = cache.fetch<{ version: number }>('https://example.com/feed', options);
    expect(fetcher).toHaveBeenCalledTimes(1);

    resolveResponse?.(jsonResponse({ version: 1 }));
    await expect(Promise.all([first, second])).resolves.toEqual([
      { data: { version: 1 }, stale: false, fetchedAt: expect.any(Number) },
      { data: { version: 1 }, stale: false, fetchedAt: expect.any(Number) },
    ]);

    await expect(cache.fetch('https://example.com/feed', options)).resolves.toEqual({
      data: { version: 1 },
      stale: false, fetchedAt: expect.any(Number),
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('holds a large document packed, unpacked once for a reader that asks for its data, and a small one as before', async () => {
    let zone = 'a'.repeat(30_000), up = true, now = 0;
    const cache = new UpstreamJsonCache({ now: () => now, fetcher: async url => up ? jsonResponse({ url: String(url), zone }) : jsonResponse({}, 500) });
    const unpack = vi.fn(documentPacker.unpack);
    cache.packWith({ ...documentPacker, unpack });
    const hourly = { ...options, freshSeconds: 3_600 };
    const held = (url: string) => (cache as unknown as { entries: Map<string, { packed?: Uint8Array; value?: unknown; text?: string }> }).entries.get(url)!;
    const zones = 'https://example.com/zones', status = 'https://example.com/status', types = 'https://example.com/types', few = 'https://example.com/few';
    const large = await cache.fetch<{ zone: string }>(zones, hourly);
    await cache.fetch(status, options);
    zone = 'small';
    await cache.fetch(types, hourly);
    await cache.fetch(few, options);
    await vi.waitFor(() => { for (const url of [zones, status]) expect(held(url).packed!.byteLength).toBeLessThan(1_000); });
    for (const url of [zones, status]) {
      expect(held(url)).toMatchObject({ value: undefined, text: undefined });
      // Of its own size, not a slice that keeps the 64 KB of Node's pool it was cut from.
      expect(held(url).packed!.buffer.byteLength).toBe(held(url).packed!.byteLength);
    }
    expect(held(few)).toMatchObject({ text: expect.any(String), packed: undefined });
    expect(held(types)).toMatchObject({ value: { zone: 'small' }, packed: undefined });

    now = 60_000;
    const again = await cache.fetch<{ zone: string }>(zones, hourly);
    expect(again).toMatchObject({ stale: false, fetchedAt: large.fetchedAt });
    expect(unpack).not.toHaveBeenCalled();
    expect(again.data).toEqual(large.data);
    expect(again.data).toBe(again.data);
    expect(unpack).toHaveBeenCalledTimes(1);

    // Served stale while its host fails, and let go for the next one.
    up = false; now = 3_600_001;
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => {});
    const stale = await cache.fetch<{ zone: string }>(zones, hourly);
    expect(stale).toMatchObject({ stale: true, fetchedAt: large.fetchedAt, failure: expect.any(UpstreamHttpError) });
    expect(stale.data.zone).toHaveLength(30_000);
    warning.mockRestore();
    up = true; now += 20_000; zone = 'next';
    expect((await cache.fetch<{ zone: string }>(zones, hourly)).data.zone).toBe('next');
    expect(held(zones)).toMatchObject({ value: { zone: 'next' }, packed: undefined });
  });

  /** A cache whose packing ends when `packed[n]` is called, and what it holds of a URL. */
  function packedByHand(cache: UpstreamJsonCache) {
    const packed: (() => void)[] = [];
    const unpack = vi.fn((bytes: Uint8Array) => new TextDecoder().decode(bytes));
    cache.packWith({ minChars: 0, unpack, pack: text => new Promise(resolve => { packed.push(() => resolve(new TextEncoder().encode(text))); }) });
    const held = (url: string) => (cache as unknown as { entries: Map<string, { packed?: Uint8Array; value?: unknown; text?: string }> }).entries.get(url)!;
    return { packed, unpack, held };
  }

  it('keeps a document parsed until the next one comes once it is asked for again within minutes, not every 20', async () => {
    let now = 0, version = 1;
    const cache = new UpstreamJsonCache({ now: () => now, fetcher: async () => jsonResponse({ version }) });
    const { packed, unpack, held } = packedByHand(cache);
    const docks = 'https://example.com/docks', status = 'https://example.com/status', hourly = { ...options, freshSeconds: 3_600 };
    const read = async (url: string, how: UpstreamJsonOptions) => (await cache.fetch<{ version: number }>(url, how)).data.version;
    await read(docks, hourly);
    packed.shift()!();
    await vi.waitFor(() => expect(held(docks).packed).toBeDefined());
    for (now of [20 * 60_000, 40 * 60_000]) {
      expect(await read(docks, hourly)).toBe(1);
      expect(held(docks)).toMatchObject({ value: undefined, packed: expect.any(Uint8Array) });
    }
    expect(unpack).toHaveBeenCalledTimes(2);
    for (now of [41 * 60_000, 42 * 60_000, 59 * 60_000]) expect(await read(docks, hourly)).toBe(1);
    expect(unpack).toHaveBeenCalledTimes(3);
    expect(held(docks)).toMatchObject({ value: { version: 1 }, packed: undefined });

    now = 3_600_001; version = 2;
    expect(await read(docks, hourly)).toBe(2);
    packed.shift()!();
    await vi.waitFor(() => expect(held(docks).packed).toBeDefined());
    expect(await read(docks, hourly)).toBe(2);
    expect(held(docks)).toMatchObject({ value: undefined, packed: expect.any(Uint8Array) });

    // A status document is never kept parsed: it holds every vehicle of its feed.
    await read(status, options);
    packed.shift()!();
    await vi.waitFor(() => expect(held(status).packed).toBeDefined());
    for (let pass = 0; pass < 3; pass++) expect(await read(status, options)).toBe(2);
    expect(held(status)).toMatchObject({ value: undefined, packed: expect.any(Uint8Array) });
  });

  it('does not put a document packed late in the place of the next one', async () => {
    let now = 0, version = 1;
    const cache = new UpstreamJsonCache({ now: () => now, fetcher: async () => jsonResponse({ version }) });
    const { packed, held } = packedByHand(cache);
    const url = 'https://example.com/zones', hourly = { ...options, freshSeconds: 3_600 };
    await cache.fetch(url, hourly);
    now = 3_600_001; version = 2;
    await cache.fetch(url, hourly);
    packed[0]();
    await new Promise(resolve => setImmediate(resolve));
    expect(held(url)).toMatchObject({ value: { version: 2 }, packed: undefined });
    packed[1]();
    await vi.waitFor(() => expect(held(url).packed).toBeDefined());
    expect((await cache.fetch<{ version: number }>(url, hourly)).data.version).toBe(2);
  });

  it('does not put a document read late in the place of the next one', async () => {
    let now = 0, version = 1;
    const cache = new UpstreamJsonCache({ now: () => now, fetcher: async () => jsonResponse({ version }) });
    const { packed, held } = packedByHand(cache);
    const url = 'https://example.com/docks', hourly = { ...options, freshSeconds: 3_600 };
    await cache.fetch(url, hourly);
    packed[0]();
    await vi.waitFor(() => expect(held(url).packed).toBeDefined());
    const early = [await cache.fetch<{ version: number }>(url, hourly), await cache.fetch<{ version: number }>(url, hourly)];
    now = 3_600_001; version = 2;
    await cache.fetch(url, hourly);
    expect(early.map(answer => answer.data.version)).toEqual([1, 1]);
    expect(held(url)).toMatchObject({ value: { version: 2 }, packed: undefined });
  });

  it('lets a packed document go with its licence while the next one is asked for', async () => {
    let now = 0, answer: ((response: Response) => void) | undefined;
    const fetcher = vi.fn(async () => jsonResponse({ version: 1 }));
    const cache = new UpstreamJsonCache({ now: () => now, fetcher });
    const { packed, held } = packedByHand(cache);
    const url = 'https://example.com/status';
    cache.capHost('example.com', 60_000);
    await cache.fetch(url, options);
    packed[0]();
    await vi.waitFor(() => expect(held(url).packed).toBeDefined());
    now = 40_000;
    fetcher.mockImplementationOnce(() => new Promise(resolve => { answer = resolve; }));
    const next = cache.fetch(url, options);
    await vi.waitFor(() => expect(answer).toBeDefined());
    now = 60_001;
    cache.evictExpired();
    expect(held(url)).toMatchObject({ hasValue: false, packed: undefined, value: undefined, text: undefined });
    answer!(jsonResponse({}, 500));
    await expect(next).rejects.toBeInstanceOf(UpstreamHttpError);

    // Nor does one come back that was still being packed when its licence ended.
    now = 100_000;
    await cache.fetch(url, options);
    now = 140_000;
    fetcher.mockImplementationOnce(() => new Promise(resolve => { answer = resolve; }));
    answer = undefined;
    const after = cache.fetch(url, options);
    await vi.waitFor(() => expect(answer).toBeDefined());
    now = 160_001;
    cache.evictExpired();
    packed[1]();
    await new Promise(resolve => setImmediate(resolve));
    expect(held(url)).toMatchObject({ hasValue: false, packed: undefined });
    answer!(jsonResponse({}, 500));
    await expect(after).rejects.toBeInstanceOf(UpstreamHttpError);
  });

  it('drops the least recently used document when full, keeping metadata read every pass', async () => {
    const fetcher = vi.fn(async (url: RequestInfo | URL) => jsonResponse({ url: String(url) }));
    const hourly = { ...options, freshSeconds: 3_600 };
    const cache = new UpstreamJsonCache({ fetcher, maxEntries: 3 });
    await cache.fetch('https://example.com/a/discovery', hourly);
    await cache.fetch('https://example.com/a/status', options);
    await cache.fetch('https://example.com/b/status', options);
    // The next pass reads a's discovery again before a fourth document arrives.
    await cache.fetch('https://example.com/a/discovery', hourly);
    await cache.fetch('https://example.com/c/status', options);
    expect(cache.size).toBe(3);
    expect(cache.evictions).toBe(1);

    fetcher.mockClear();
    await cache.fetch('https://example.com/a/discovery', hourly);
    expect(fetcher).not.toHaveBeenCalled();
    await cache.fetch('https://example.com/a/status', options);
    expect(fetcher).toHaveBeenCalledTimes(1);
  });

  it('grows to the catalog it is given and never shrinks', () => {
    const cache = new UpstreamJsonCache({ maxEntries: 2048 });
    // 215 feeds today (186 regional and the Swiss national ones): 2,322 documents.
    expect(upstreamCacheEntriesFor(215)).toBe(2_322);
    cache.reserve(upstreamCacheEntriesFor(215));
    expect(cache.capacity).toBe(2_322);
    cache.reserve(100);
    expect(cache.capacity).toBe(2_322);
    cache.reserve(upstreamCacheEntriesFor(415));
    expect(cache.capacity).toBe(4_482);
  });

  it('paces cold requests per host without delaying other providers or cache hits', async () => {
    vi.useFakeTimers();
    try {
      const started: Array<{ host: string; time: number }> = [];
      const cache = new UpstreamJsonCache({ fetcher: async url => {
        started.push({ host: new URL(String(url)).hostname, time: Date.now() });
        return jsonResponse({ ok: true });
      } });
      cache.paceHost('dott.example', 150);
      const first = cache.fetch('https://dott.example/a', options);
      const second = cache.fetch('https://dott.example/b', options);
      const other = cache.fetch('https://other.example/a', options);
      await vi.advanceTimersByTimeAsync(0);
      expect(started.map(entry => entry.host)).toEqual(['dott.example', 'other.example']);
      await first;
      await cache.fetch('https://dott.example/a', options);
      expect(started).toHaveLength(2);
      await vi.advanceTimersByTimeAsync(150);
      await Promise.all([first, second, other]);
      expect(started[2].time - started[0].time).toBe(150);
    } finally { vi.useRealTimers(); }
  });

  it('serves stale data during an outage and backs off before retrying', async () => {
    let now = 0;
    let failing = false;
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const fetcher = vi.fn(async () => {
      if (failing) throw new Error('upstream unavailable');
      return jsonResponse({ version: 1 });
    });
    const cache = new UpstreamJsonCache({ fetcher, now: () => now });

    await expect(cache.fetch(sensitiveUrl, options)).resolves.toEqual({
      data: { version: 1 },
      stale: false, fetchedAt: expect.any(Number),
    });

    now = 31_000;
    failing = true;
    await expect(cache.fetch(sensitiveUrl, options)).resolves.toEqual({
      data: { version: 1 },
      stale: true, fetchedAt: 0, failure: new Error('upstream unavailable'),
    });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(warning).toHaveBeenCalledOnce();
    const logged = String(warning.mock.calls[0][0]);
    expect(JSON.parse(logged)).toEqual({
      event: 'upstream_stale_fallback',
      host: 'example.com',
      path: '/feed',
      errorType: 'Error',
      stage: 'request',
    });
    expect(logged).not.toContain('Geometry');
    expect(logged).not.toContain('Zurich');

    now = 32_000;
    await expect(cache.fetch(sensitiveUrl, options)).resolves.toEqual({
      data: { version: 1 },
      stale: true, fetchedAt: 0, failure: new Error('upstream unavailable'),
    });
    expect(fetcher).toHaveBeenCalledTimes(2);

    now = 331_000;
    await expect(cache.fetch(sensitiveUrl, options)).rejects.toThrow(
      'upstream unavailable'
    );
  });

  it('logs the network error code of a body cut off, without its message', async () => {
    let now = 0;
    let cut = false;
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const fetcher = vi.fn(async () => {
      if (!cut) return jsonResponse({ version: 1 });
      // Node's error when the operator closes the connection halfway through the body.
      const body = new ReadableStream({ pull: () => { throw new TypeError('terminated', { cause: { code: 'UND_ERR_SOCKET' } }); } });
      return new Response(body, { status: 200 });
    });
    const cache = new UpstreamJsonCache({ fetcher, now: () => now });
    await cache.fetch('https://sharedmobility.ch/v2/gbfs/voiscooters.com/free_bike_status', options);

    now = 31_000;
    cut = true;
    await expect(cache.fetch('https://sharedmobility.ch/v2/gbfs/voiscooters.com/free_bike_status', options))
      .resolves.toMatchObject({ stale: true });
    // The body is asked for once more at once, and the second cut falls back to the stale document.
    expect(fetcher).toHaveBeenCalledTimes(3);
    expect(cache.requests.status).toBe(3);
    expect(warning.mock.calls.map(call => JSON.parse(String(call[0])))).toEqual([{
      event: 'upstream_body_retry',
      host: 'sharedmobility.ch',
      path: '/v2/gbfs/voiscooters.com/free_bike_status',
      errorCode: 'UND_ERR_SOCKET',
    }, {
      event: 'upstream_stale_fallback',
      host: 'sharedmobility.ch',
      path: '/v2/gbfs/voiscooters.com/free_bike_status',
      errorType: 'TypeError',
      errorCode: 'UND_ERR_SOCKET',
      stage: 'body',
    }]);
    warning.mockRestore();
  });

  it('asks once more at once for a body cut off, and serves it fresh when it comes whole', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let calls = 0;
    const fetcher = vi.fn(async () => {
      if (++calls > 1) return jsonResponse({ version: 2 });
      const body = new ReadableStream({ pull: () => { throw new TypeError('terminated', { cause: { code: 'UND_ERR_SOCKET' } }); } });
      return new Response(body, { status: 200 });
    });
    const cache = new UpstreamJsonCache({ fetcher, now: () => 0 });
    await expect(cache.fetch('https://sharedmobility.ch/v2/gbfs/voiscooters.com/free_bike_status', options))
      .resolves.toEqual({ data: { version: 2 }, stale: false, fetchedAt: 0 });
    expect(fetcher).toHaveBeenCalledTimes(2);
    expect(warning).toHaveBeenCalledOnce();
    expect(JSON.parse(String(warning.mock.calls[0][0]))).toMatchObject({ event: 'upstream_body_retry' });
    warning.mockRestore();
  });

  it('does not ask again after a refused request, a timeout or a body that is not JSON', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    for (const failure of [
      async () => { throw new TypeError('fetch failed', { cause: { code: 'ECONNREFUSED' } }); },
      async () => { throw new DOMException('The operation was aborted due to timeout', 'TimeoutError'); },
      async () => new Response('<html>busy</html>', { status: 200 }),
      async () => jsonResponse({ error: 'busy' }, 503),
    ]) {
      const fetcher = vi.fn(failure);
      const cache = new UpstreamJsonCache({ fetcher, now: () => 0 });
      await expect(cache.fetch('https://example.com/feed', options)).rejects.toThrow();
      expect(fetcher).toHaveBeenCalledOnce();
    }
    expect(warning).not.toHaveBeenCalled();
    warning.mockRestore();
  });

  it('fetches a fresh document again once older than the caller allows, keeping its usual freshness', async () => {
    let now = 0;
    let version = 1;
    const fetcher = vi.fn(async () => jsonResponse({ version }));
    const cache = new UpstreamJsonCache({ fetcher, now: () => now });
    const hourly = { ...options, freshSeconds: 3_600 };
    await cache.fetch('https://example.com/plans', hourly);

    now = 119_000;
    version = 2;
    await expect(cache.fetch('https://example.com/plans', { ...hourly, maxAgeSeconds: 120 }))
      .resolves.toMatchObject({ data: { version: 1 }, stale: false });
    expect(fetcher).toHaveBeenCalledTimes(1);

    now = 120_000;
    await expect(cache.fetch('https://example.com/plans', { ...hourly, maxAgeSeconds: 120 }))
      .resolves.toEqual({ data: { version: 2 }, stale: false, fetchedAt: 120_000 });
    expect(fetcher).toHaveBeenCalledTimes(2);
    // The new copy is kept an hour from now for everyone else.
    now = 3_700_000;
    await expect(cache.fetch('https://example.com/plans', hourly)).resolves.toMatchObject({ data: { version: 2 } });
    expect(fetcher).toHaveBeenCalledTimes(2);
  });

  it('paces a document fetched again for its age like any other request to its host', async () => {
    vi.useFakeTimers();
    try {
      const started: number[] = [];
      const cache = new UpstreamJsonCache({ fetcher: async () => {
        started.push(Date.now());
        return jsonResponse({ ok: true });
      } });
      cache.paceHost('rideatom.example', 500);
      const hourly = { ...options, freshSeconds: 3_600 };
      await cache.fetch('https://rideatom.example/plans', hourly);
      await vi.advanceTimersByTimeAsync(120_000);
      const status = cache.fetch('https://rideatom.example/status', options);
      const plans = cache.fetch('https://rideatom.example/plans', { ...hourly, maxAgeSeconds: 120 });
      await vi.advanceTimersByTimeAsync(0);
      expect(started).toHaveLength(2);
      await vi.advanceTimersByTimeAsync(500);
      await Promise.all([status, plans]);
      expect(started[2] - started[1]).toBe(500);
    } finally { vi.useRealTimers(); }
  });

  it('names a document answered empty, as openOV\'s OV-fiets files, and serves the copy it keeps', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let now = 0;
    let body: string | undefined = JSON.stringify({ stations: [] });
    const fetcher = vi.fn(async () => body === undefined
      ? new Response(null, { status: 200, headers: { 'Content-Length': '0' } })
      : new Response(body, { status: 200 }));
    const cache = new UpstreamJsonCache({ fetcher, now: () => now });
    await cache.fetch('https://gbfs.openov.nl/ovfiets/station_status.json', options);
    body = undefined;
    now = 60_000;
    const kept = await cache.fetch('https://gbfs.openov.nl/ovfiets/station_status.json', options);
    expect(kept).toMatchObject({ data: { stations: [] }, stale: true });
    expect(kept.failure).toBeInstanceOf(UpstreamEmptyDocumentError);
    expect(JSON.parse(warning.mock.calls[0][0] as string)).toMatchObject({ event: 'upstream_stale_fallback',
      host: 'gbfs.openov.nl', errorType: 'UpstreamEmptyDocumentError', stage: 'body' });
    // Whitespace alone is as empty; without a copy, the error itself.
    body = ' \n';
    const fresh = new UpstreamJsonCache({ fetcher, now: () => 0 });
    await expect(fresh.fetch('https://gbfs.openov.nl/ovfiets/station_information.json', options)).rejects.toMatchObject({
      name: 'UpstreamEmptyDocumentError', status: 200, host: 'gbfs.openov.nl',
      message: 'GBFS request answered HTTP 200 with an empty document' });
    warning.mockRestore();
  });

  it('does not cache unsuccessful HTTP responses without a stale value', async () => {
    const fetcher = vi.fn(async () => jsonResponse({ error: true }, 503));
    const cache = new UpstreamJsonCache({ fetcher });

    await expect(cache.fetch('https://example.com/feed', options)).rejects.toThrow('HTTP 503');
    await expect(cache.fetch('https://example.com/feed', options)).rejects.toThrow('HTTP 503');
    expect(fetcher).toHaveBeenCalledTimes(2);
  });
});

it('rejects invalid HTTP 200 data before it can replace a good cached document', async () => {
  let now = 0;
  const fetcher = vi.fn().mockResolvedValueOnce(jsonResponse({ version: 1 })).mockResolvedValue(jsonResponse({ invalid: true }));
  const cache = new UpstreamJsonCache({ fetcher, now: () => now });
  const validate = (value: unknown) => { if (!value || typeof value !== 'object' || !('version' in value)) throw Error('invalid feed'); };
  await cache.fetch('https://test.example/feed', { ...options, validate });
  now = 31_000;
  await expect(cache.fetch('https://test.example/feed', { ...options, validate })).resolves.toEqual({ data: { version: 1 }, stale: true, fetchedAt: 0,
    failure: new Error('invalid feed') });
});

it('logs the age of a status document refused for its time, and says why the copy it keeps is served until one passes', async () => {
  let now = Date.parse('2026-11-08T21:40:00Z');
  let lag = 130_000;
  const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const fetcher = vi.fn(async () => jsonResponse({ last_updated: (now - lag) / 1000, data: { bikes: [] } }));
  const cache = new UpstreamJsonCache({ fetcher, now: () => now });
  const status = { ...options, freshSeconds: 60, staleIfErrorSeconds: 900, validate: (value: unknown) => { statusObservedAt(value, now); } };
  const url = 'https://www.mobilitaetsdaten.nrw/feed/free_bike_status.json';
  await cache.fetch(url, status);
  now += 61_000;
  lag = 1_000_000;
  const held = await cache.fetch(url, status);
  expect(held).toMatchObject({ stale: true, failure: { message: 'Status timestamp is missing or out of date', statusAgeSeconds: 1000 } });
  expect(JSON.parse(String(warning.mock.calls[0][0]))).toEqual({ event: 'upstream_stale_fallback', host: 'www.mobilitaetsdaten.nrw',
    path: '/feed/free_bike_status.json', errorType: 'Error', stage: 'body', statusAgeSeconds: 1000 });
  // Once the copy has aged out as well, the operator's refusal is the one a collection fails with.
  now += 720_000;
  expect(() => fetchedStatusObservedAt(held, now)).toThrow(expect.objectContaining({ statusAgeSeconds: 1000 }));
  now += 60_000;
  lag = 130_000;
  await expect(cache.fetch(url, status)).resolves.toEqual({ data: expect.anything(), stale: false, fetchedAt: now });
  warning.mockRestore();
});

it('holds a status document as its text, parsing it anew for each answer, fresh or stale, and metadata as parsed', async () => {
  let now = 0;
  let failing = false;
  const fetcher = vi.fn(async () => {
    if (failing) throw new Error('upstream unavailable');
    return jsonResponse({ last_updated: 1, data: { bikes: [{ bike_id: 'a', lat: 47.37, lon: 8.54 }] } });
  });
  const cache = new UpstreamJsonCache({ fetcher, now: () => now });
  const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
  const status = { ...options, staleIfErrorSeconds: 900 };
  const metadata = { ...options, freshSeconds: 3_600, staleIfErrorSeconds: 86_400 };
  const url = 'https://example.com/free_bike_status.json';
  const first = await cache.fetch<{ last_updated: number; data: { bikes: unknown[] } }>(url, status);
  const fresh = await cache.fetch<{ last_updated: number; data: { bikes: unknown[] } }>(url, status);
  expect(fresh).toEqual(first);
  // Each answer its own copy: what a reader does to one does not reach the next.
  expect(fresh.data).not.toBe(first.data);
  first.data.data.bikes.length = 0;
  now = 60_000;
  failing = true;
  await expect(cache.fetch(url, status)).resolves.toMatchObject({ stale: true, fetchedAt: 0,
    data: { data: { bikes: [{ bike_id: 'a', lat: 47.37, lon: 8.54 }] } } });
  expect(fetcher).toHaveBeenCalledTimes(2);
  failing = false;
  const types = await cache.fetch('https://example.com/vehicle_types.json', metadata);
  await expect(cache.fetch('https://example.com/vehicle_types.json', metadata)).resolves.toMatchObject({ data: types.data });
  expect((await cache.fetch('https://example.com/vehicle_types.json', metadata)).data).toBe(types.data);
  warning.mockRestore();
});

describe('a host whose data may be kept 15 minutes', () => {
  const MINUTE = 60_000;
  // As scooterFeeds.ts reads status documents: fresh for 30 seconds, then stale for 15 minutes on an error.
  const status = { ...options, staleIfErrorSeconds: 900 };
  const metadata = { ...options, freshSeconds: 3_600, staleIfErrorSeconds: 86_400 };
  const bird = 'https://mds.bird.co/gbfs/v2/public/agen/free_bike_status.json';
  const lyft = 'https://gbfs.lyft.com/gbfs/2.3/pdx/en/free_bike_status.json';
  const birdMetadata = 'https://mds.bird.co/gbfs/v2/public/agen/system_information.json';

  function cappedCache(failing: () => boolean, now: () => number) {
    // Each document says it was updated a minute before it was fetched.
    const fetcher = vi.fn(async () => {
      if (failing()) throw new Error('upstream unavailable');
      return jsonResponse({ last_updated: Math.floor((now() - MINUTE) / 1000), data: { bikes: [] } });
    });
    const cache = new UpstreamJsonCache({ fetcher, now, errorRetrySeconds: 1 });
    cache.capHost('mds.bird.co', 15 * MINUTE);
    return { cache, fetcher };
  }

  it('never serves its status documents, stale-if-error included, past 15 minutes after their last_updated', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let now = 10 * MINUTE;
    let failing = false;
    const { cache } = cappedCache(() => failing, () => now);
    for (const url of [bird, lyft]) await cache.fetch(url, status);
    await cache.fetch(birdMetadata, metadata);
    failing = true;
    now = 23 * MINUTE + 59_000;
    await expect(cache.fetch(bird, status)).resolves.toMatchObject({ stale: true });
    now = 24 * MINUTE;
    await expect(cache.fetch(bird, status)).rejects.toThrow('upstream unavailable');
    // The others' are served stale as long as before, as is its metadata.
    await expect(cache.fetch(lyft, status)).resolves.toMatchObject({ stale: true });
    now = 10 * MINUTE + 3 * 3_600_000;
    await expect(cache.fetch(birdMetadata, metadata)).resolves.toMatchObject({ stale: true });
  });

  it('keeps a document from the fetch when its last_updated is later or missing', async () => {
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let now = 0;
    let failing = false;
    const fetcher = vi.fn(async () => {
      if (failing) throw new Error('upstream unavailable');
      return jsonResponse({ last_updated: 'soon', data: { bikes: [] } });
    });
    const cache = new UpstreamJsonCache({ fetcher, now: () => now, errorRetrySeconds: 1 });
    cache.capHost('mds.bird.co', 15 * MINUTE);
    await cache.fetch(bird, status);
    failing = true;
    now = 15 * MINUTE - 1;
    await expect(cache.fetch(bird, status)).resolves.toMatchObject({ stale: true });
    now = 15 * MINUTE;
    await expect(cache.fetch(bird, status)).rejects.toThrow('upstream unavailable');
  });

  it('drops its status documents, even under a request, before they pass their cap', async () => {
    let now = 10 * MINUTE;
    const { cache, fetcher } = cappedCache(() => false, () => now);
    for (const url of [bird, lyft]) await cache.fetch(url, status);
    await cache.fetch(birdMetadata, metadata);
    now = 24 * MINUTE - 5_001;
    cache.evictExpired(5_000);
    expect(cache.size).toBe(3);
    now += 1;
    cache.evictExpired(5_000);
    expect(cache.size).toBe(2);

    // A request under way when its document must go keeps its entry, but cannot fall back on it,
    // though it could still have served it stale for a few seconds.
    now = 24 * MINUTE;
    await cache.fetch(bird, status);
    let fail: ((error: Error) => void) | undefined;
    fetcher.mockImplementationOnce(() => new Promise<Response>((_resolve, reject) => { fail = reject; }));
    vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    now = 24 * MINUTE + 31_000;
    const pending = cache.fetch(bird, status);
    now = 38 * MINUTE - 2_000;
    cache.evictExpired(5_000);
    // Its metadata and the entry under way: the other host's status is past its stale window.
    expect(cache.size).toBe(2);
    await vi.waitFor(() => expect(fail).toBeDefined());
    fail!(new Error('upstream unavailable'));
    await expect(pending).rejects.toThrow('upstream unavailable');
  });
});

// SCOOTRADAR-CACHE-6N: Yoio's GBFS host answers 429 now and then, and its 200s carry no rate-limit headers.
describe('a host that answers 429 or 503 with a Retry-After', () => {
  const limited = (status: number, retryAfter?: string) => new Response('{}', { status,
    headers: retryAfter === undefined ? {} : { 'Retry-After': retryAfter } });

  it('is not asked again until then, by any of its documents, while other hosts are', async () => {
    let now = 1_795_850_000_000;
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const asked: string[] = [];
    let refuse = true;
    const fetcher = vi.fn(async (input: RequestInfo | URL) => {
      asked.push(String(input));
      return refuse && String(input).includes('yoio') ? limited(429, '120') : jsonResponse({ version: 1 });
    });
    const cache = new UpstreamJsonCache({ fetcher, now: () => now });
    const goettingen = 'https://yoio.rideatom.com/gbfs/9/v3.0/vehicle_status';
    const erfurt = 'https://yoio.rideatom.com/gbfs/159/v3.0/vehicle_status';
    try {
      const refused = await cache.fetch(goettingen, options).catch(error => error);
      expect(refused).toBeInstanceOf(UpstreamHttpError);
      expect(refused).toMatchObject({ status: 429, host: 'yoio.rideatom.com', retryAt: now + 120_000 });
      expect(JSON.parse(String(warning.mock.calls[0][0]))).toEqual({ event: 'upstream_rate_limited', host: 'yoio.rideatom.com',
        path: '/gbfs/9/v3.0/vehicle_status', httpStatus: 429, retryAfter: '120' });

      now += 119_000;
      refuse = false;
      await expect(cache.fetch(erfurt, options)).rejects.toBe(refused);
      await expect(cache.fetch(goettingen, options)).rejects.toBe(refused);
      await expect(cache.fetch('https://hoppy.rideatom.com/gbfs/1/v3.0/vehicle_status', options)).resolves.toMatchObject({ stale: false });
      expect(asked).toEqual([goettingen, 'https://hoppy.rideatom.com/gbfs/1/v3.0/vehicle_status']);

      now += 1_000;
      await expect(cache.fetch(erfurt, options)).resolves.toMatchObject({ data: { version: 1 }, stale: false });
      expect(asked.at(-1)).toBe(erfurt);
    } finally { warning.mockRestore(); }
  });

  it('keeps serving a document it holds, without asking, until an HTTP date it names', async () => {
    let now = Date.parse('2026-11-28T03:37:44Z');
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    let answer = () => jsonResponse({ version: 1 });
    const fetcher = vi.fn(async () => answer());
    const cache = new UpstreamJsonCache({ fetcher, now: () => now });
    const url = 'https://yoio.rideatom.com/gbfs/9/v3.0/vehicle_status';
    try {
      await cache.fetch(url, options);
      now += 31_000;
      answer = () => limited(503, 'Sat, 28 Nov 2026 03:41:00 GMT');
      await expect(cache.fetch(url, options)).resolves.toMatchObject({ data: { version: 1 }, stale: true });
      // Past the 15 seconds an error otherwise waits, and up to the date.
      now = Date.parse('2026-11-28T03:40:59Z');
      await expect(cache.fetch(url, options)).resolves.toMatchObject({ stale: true });
      expect(fetcher).toHaveBeenCalledTimes(2);
      answer = () => jsonResponse({ version: 2 });
      now += 1_000;
      await expect(cache.fetch(url, options)).resolves.toMatchObject({ data: { version: 2 }, stale: false });
    } finally { warning.mockRestore(); }
  });

  it('holds nothing back without a Retry-After, or with one it cannot read', async () => {
    const warning = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const headers = [undefined, 'soon', '-5'];
    const fetcher = vi.fn(async () => limited(429, headers.shift()));
    const cache = new UpstreamJsonCache({ fetcher });
    try {
      for (let i = 0; i < 3; i++) {
        await expect(cache.fetch('https://yoio.rideatom.com/gbfs/9/v3.0/vehicle_status', options)).rejects.toMatchObject({ retryAt: undefined });
      }
      expect(fetcher).toHaveBeenCalledTimes(3);
      expect(warning.mock.calls.map(call => JSON.parse(String(call[0])).retryAfter)).toEqual([null, 'soon', '-5']);
    } finally { warning.mockRestore(); }
  });
});

it('reads a Retry-After in seconds or as an HTTP date, at most an hour on', () => {
  const now = Date.parse('2026-11-28T03:37:44Z');
  expect(retryAfterAt('120', now)).toBe(now + 120_000);
  expect(retryAfterAt(' 30 ', now)).toBe(now + 30_000);
  expect(retryAfterAt('Sat, 28 Nov 2026 03:40:00 GMT', now)).toBe(Date.parse('2026-11-28T03:40:00Z'));
  expect(retryAfterAt('86400', now)).toBe(now + 3_600_000);
  for (const unread of [null, undefined, '', '0', '-5', '1.5', 'soon', 'Sat, 28 Nov 2026 03:00:00 GMT']) {
    expect(retryAfterAt(unread, now)).toBeUndefined();
  }
});

describe('a host whose clock is wrong', () => {
  const now = Date.parse('2026-12-23T16:26:43Z');
  // As Hamilton Bike Share's server answered through CloudFront: 34 minutes slow, kept for 108 seconds.
  const headers = { date: 'Wed, 23 Dec 2026 15:51:11 GMT', age: '108' };
  const written = Date.parse('2026-12-23T15:51:11Z') / 1000;

  it('has its document told by our clock, and kept so', async () => {
    const fetcher = vi.fn(async () => new Response(JSON.stringify({ last_updated: written, data: { stations: [] } }), { headers }));
    const cache = new UpstreamJsonCache({ fetcher, now: () => now });
    const moved = { ...options, clockFromDate: true, validate: (value: unknown) => { statusObservedAt(value, now); } };
    const expected = { last_updated: now / 1000 - 108, data: { stations: [] } };
    expect((await cache.fetch('https://example.com/status', moved)).data).toEqual(expected);
    expect((await cache.fetch('https://example.com/status', moved)).data).toEqual(expected);
    expect(fetcher).toHaveBeenCalledTimes(1);
    // Any other host's is as old as it says.
    await expect(cache.fetch('https://example.com/other', { ...moved, clockFromDate: false })).rejects.toThrow('out of date');
  });

  it('is read as it is when right, or without a time', () => {
    const right = new Headers({ date: 'Wed, 23 Dec 2026 16:26:43 GMT' });
    expect(byOurClock({ last_updated: now / 1000 - 600 }, right, now)).toEqual({ last_updated: now / 1000 - 600 });
    expect(byOurClock({ last_updated: written }, new Headers(), now)).toEqual({ last_updated: written });
    expect(byOurClock({ data: {} }, new Headers(headers), now)).toEqual({ data: {} });
  });
});
