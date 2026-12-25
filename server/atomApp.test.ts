import { mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { ATOM_INTERVAL_MS, ATOM_OPENING_TURNS, ATOM_ROUTINE_EVERY, AtomClient, atomMapCenters, atomPrice, atomRange, collectAtomRegion,
  noteUnreadPrices, parseAtomVehicles, withAtomAppCollectors } from './atomApp';
import { Pacer, withinCollection } from './sweeps';
import { independentCollectableFeeds } from '../src/lib/scooterFeeds';
import { REGIONAL_SCOOTER_SYSTEMS } from '../src/lib/regionalScooterSystems';

const token = 'e30.eyJpZCI6MTAxfQ.synthetic';
const replacement = 'e30.eyJpZCI6MTAyfQ.synthetic';
const credentials = { token, appPublicKey: 'a'.repeat(48), staticPublicKey: 'b'.repeat(48), deviceId: 'test-device-1234', appVersion: '10.80' };
const directories: string[] = [];
afterEach(async () => { await Promise.all(directories.splice(0).map(path => rm(path, { recursive: true, force: true }))); });
const scooter = (id: number, extra: Record<string, unknown> = {}) => ({ id, type: 'SCOOTER', fuel_type: 'ELECTRIC',
  coordinates: { latitude: 59.27, longitude: 15.21 }, battery_level: 73, is_active_ride: false, reservation_minutes: 5, ...extra });
const map = (vehicles: unknown[] = [], extra: Record<string, unknown> = {}) => ({ vehicles, active_vehicle_ids: [],
  hidden_vehicles: [], currently_not_operating: false, ...extra });
const region = REGIONAL_SCOOTER_SYSTEMS.find(system => system.id === 'qick_se_orebro')!;

async function fixture() {
  const directory = await mkdtemp(join(tmpdir(), 'atom-client-'));
  directories.push(directory);
  const sessionPath = join(directory, 'atom-sessions.json');
  const sessions = { version: 1, accounts: { 'qick-se': credentials, 'qick-de': { ...credentials, appPublicKey: 'c'.repeat(48) } } };
  await writeFile(sessionPath, JSON.stringify(sessions), { mode: 0o600 });
  const fetch = vi.fn<typeof globalThis.fetch>();
  let now = 1_800_000_000_000;
  const client = new AtomClient({ sessionPath, fetch, now: () => now, intervalMs: 0, timeoutMs: 25 });
  return { directory, sessionPath, sessions, fetch, client, advance: (ms: number) => { now += ms; } };
}

describe('ATOM map coverage and availability', () => {
  it('covers the whole rectangle with 2 km circles, including grid corners and southern latitudes', () => {
    for (const bounds of [region.bounds, { south: 51.88, north: 52.01, west: 7.55, east: 7.7 },
      { south: -34.05, north: -33.98, west: 18.4, east: 18.5 }]) {
      const centers = atomMapCenters(bounds);
      for (let row = 0; row <= 24; row++) for (let column = 0; column <= 24; column++) {
        const lat = bounds.south + row / 24 * (bounds.north - bounds.south);
        const lng = bounds.west + column / 24 * (bounds.east - bounds.west);
        const distance = Math.min(...centers.map(([a, b]) => Math.hypot((lat - a) * 111_320,
          (lng - b) * 111_320 * Math.cos(lat * Math.PI / 180))));
        expect(distance).toBeLessThan(2000);
      }
    }
    expect(() => atomMapCenters({ south: 50, north: 55, west: 7, east: 10 })).toThrow('budget');
    expect(() => atomMapCenters({ south: 60, north: 59, west: 15, east: 16 })).toThrow('bounds');
  });

  it('keeps electric standing scooters, including the offered reservation time, and preserves unknown charge', () => {
    const result = parseAtomVehicles(map([scooter(1), scooter(2, { battery_level: null }), scooter(3, { type: 'CAR' }),
      scooter(4, { type: 'E_MOPED' }), scooter(5, { fuel_type: 'PETROL' }), scooter(6, { is_active_ride: true })]), 'SE');
    expect(result.vehicles.map(v => [v.id, v.battery])).toEqual([[1, 73], [2, null]]);
    expect(result.unavailable).toEqual([6]);
    expect(parseAtomVehicles(map(), 'SE').vehicles).toEqual([]);
  });

  it('keeps the bikes beside the scooters, an e-bike when electric or charged, a pedal bike otherwise, and no moped', () => {
    const result = parseAtomVehicles(map([scooter(1), scooter(2, { type: 'BIKE' }), scooter(3, { type: 'BIKE', fuel_type: undefined }),
      scooter(4, { type: 'BIKE', fuel_type: null, battery_level: null }), scooter(5, { type: 'BIKE', fuel_type: 'PETROL' }),
      scooter(6, { type: 'BIKE', is_active_ride: true }), scooter(7, { type: 'BIKE', coordinates: null }),
      scooter(8, { type: 'E_MOPED', fuel_type: 'ELECTRIC' })]), 'SE');
    expect(result.vehicles).toEqual([
      { id: 1, lat: 59.27, lng: 15.21, battery: 73, range_m: null },
      { id: 2, lat: 59.27, lng: 15.21, battery: 73, range_m: null, vehicle_type: 'ebike' },
      { id: 3, lat: 59.27, lng: 15.21, battery: 73, range_m: null, vehicle_type: 'ebike' },
      { id: 4, lat: 59.27, lng: 15.21, battery: null, range_m: null, vehicle_type: 'bike' },
    ]);
    expect(result.vehicles[0]).not.toHaveProperty('vehicle_type');
    // A ridden bike is no more shown than a ridden scooter, from another view either.
    expect(result.unavailable).toEqual([6]);
  });

  it('rounds a fractional charge to a whole percent, which the iPhone app needs to read the answer', () => {
    expect(parseAtomVehicles(map([scooter(1, { battery_level: 57.5 })]), 'SE').vehicles[0].battery).toBe(58);
  });

  it('reads the price on a card, an unlock fee and a price by the minute in the money of the country', () => {
    // Each amount follows a left-to-right mark, as ATOM sent them on 25 December 2026.
    expect(atomPrice('\u200e0,50 € + \u200e0,25 €/min', 'DE')).toEqual({ currency: 'EUR', unlock_fee_minor_units: 50, minute_fee_minor_units: 25 });
    expect(atomPrice('\u200e5\u00a0kr + \u200e2,50\u00a0kr/min', 'SE')).toEqual({ currency: 'SEK', unlock_fee_minor_units: 500, minute_fee_minor_units: 250 });
    expect(atomPrice('\u200e$1.99 + \u200e$0.45/min', 'CA')).toEqual({ currency: 'CAD', unlock_fee_minor_units: 199, minute_fee_minor_units: 45 });
    expect(atomPrice('0 € + 0,2 €/min', 'DE')).toEqual({ currency: 'EUR', unlock_fee_minor_units: 0, minute_fee_minor_units: 20 });
  });

  it.each([['the sign of another money', '0,50 € + 0,25 €/min', 'SE'], ['a country without a region', '0,50 € + 0,25 €/min', 'FR'],
    ['no unlock fee', '0,25 €/min', 'DE'], ['a price by the hour', '0,50 € + 3 €/h', 'DE'], ['a third part', '0,50 € + 0,25 €/min + 1 €', 'DE'],
    ['no sign', '0,50 + 0,25/min', 'DE'], ['a sign on both sides', '€0,50 € + 0,25 €/min', 'DE'], ['thousands or three decimals', '1.500 € + 0,25 €/min', 'DE'],
    ['nothing by the minute', '0,50 € + 0 €/min', 'DE'], ['words', 'Free + 0,25 €/min', 'DE'], ['no text', null, 'DE'],
  ])('gives no price for a card with %s', (_name, text, country) => { expect(atomPrice(text, country)).toBeUndefined(); });

  it('reads the range on a card in whole kilometres, and none from 0 or other words', () => {
    expect(['34 km', '\u200e7\u00a0km', '100km', '0 km', '12 mi', '3,5 km', '', null].map(atomRange)).toEqual([34_000, 7000, 100_000, null, null, null, null, null]);
  });

  it('publishes each scooter with the price and range of its own card, and a pedal bike without a range', async () => {
    const api = { vehicles: vi.fn(async () => map([scooter(1, { price_info: '5 kr + 2,50 kr/min', battery_info: '36 km' }),
      scooter(2, { price_info: '5 kr + 3 kr/min', battery_info: 'low' }), scooter(3),
      scooter(4, { type: 'BIKE', fuel_type: undefined, battery_level: undefined, price_info: '5 kr + 1 kr/min', battery_info: '9 km' })])) };
    const { vehicles } = await collectAtomRegion(region, api);
    expect(vehicles.map(vehicle => [vehicle.range_m, vehicle.pricing?.unlock_fee_minor_units, vehicle.pricing?.minute_fee_minor_units]))
      .toEqual([[36_000, 500, 250], [null, 500, 300], [null, undefined, undefined], [null, 500, 100]]);
    expect('pricing' in vehicles[2]).toBe(false);
  });

  it('writes the prices it cannot read to the log once a day', () => {
    const warn = vi.spyOn(console, 'warn').mockImplementation(() => undefined);
    const noted = new Map<string, number>();
    const { unreadPrices } = parseAtomVehicles(map([scooter(1, { price_info: 'Free' }), scooter(2, { price_info: 'Free' }), scooter(3),
      scooter(4, { price_info: '5 kr + 2,50 kr/min' })]), 'SE');
    expect(unreadPrices).toEqual(['Free']);
    noteUnreadPrices([], region, 0, noted); expect(warn).not.toHaveBeenCalled();
    noteUnreadPrices(unreadPrices, region, 0, noted); noteUnreadPrices(unreadPrices, region, 3_600_000, noted);
    expect(warn.mock.calls.map(([line]) => JSON.parse(line))).toEqual([{ event: 'atom_prices_unread', system: region.id, texts: ['Free'] }]);
    noteUnreadPrices(unreadPrices, region, 21 * 3_600_000, noted);
    expect(warn).toHaveBeenCalledTimes(2);
    warn.mockRestore();
  });

  it('rejects errors disguised as success and malformed availability or scooter coordinates', () => {
    for (const payload of [{ message: 'Unauthorized' }, map([], { hidden_vehicles: null }),
      map([], { active_vehicle_ids: ['bad-id'] }), map([scooter(1, { coordinates: { latitude: NaN, longitude: 15 } })]),
      map([scooter(1, { is_active_ride: undefined })])]) expect(() => parseAtomVehicles(payload, 'SE')).toThrow('Invalid ATOM');
  });

  it('deduplicates overlapping views and excludes active, hidden and out-of-area scooters across the whole sweep', async () => {
    let count = 0;
    const api = { vehicles: vi.fn(async () => count++ === 0
      ? map([scooter(1), scooter(2), scooter(3), scooter(4, { coordinates: { latitude: 50, longitude: 8 } })])
      : map([scooter(1), scooter(5, { is_active_ride: true })], { active_vehicle_ids: [3], hidden_vehicles: [{ id: 2 }] })) };
    const result = await collectAtomRegion(region, api);
    expect(api.vehicles).toHaveBeenCalledTimes(atomMapCenters(region.bounds).length);
    expect(result.vehicles.map(v => v.vehicle_id)).toEqual([`${region.id}:1`]);
    expect(result.vehicles[0]).toMatchObject({ provider: 'qick', battery: 73, range_m: null });
  });

  it('publishes a bike under the same kind of id, tagged, with no price, and leaves one out that another view lists ridden', async () => {
    let count = 0;
    const api = { vehicles: vi.fn(async () => count++ === 0 ? map([scooter(1), scooter(2, { type: 'BIKE' }), scooter(3, { type: 'BIKE' })])
      : map([], { active_vehicle_ids: [3] })) };
    const result = await collectAtomRegion(region, api);
    expect(result.vehicles).toEqual([
      { provider: 'qick', vehicle_id: `${region.id}:1`, lat: 59.27, lng: 15.21, battery: 73, range_m: null, deep_link: null, distance_m: null },
      { provider: 'qick', vehicle_id: `${region.id}:2`, lat: 59.27, lng: 15.21, battery: 73, range_m: null, deep_link: null, distance_m: null,
        vehicle_type: 'ebike' },
    ]);
  });

  it('fails the collection if any view fails and skips a region only if all its views report closed', async () => {
    const api = { vehicles: vi.fn().mockResolvedValueOnce(map([scooter(1)])).mockRejectedValue(new Error('view failed')) };
    await expect(collectAtomRegion(region, api)).rejects.toThrow('view failed');
    const closed = { vehicles: vi.fn(async () => map([scooter(1)], { currently_not_operating: true })) };
    expect(await collectAtomRegion(region, closed)).toMatchObject({ vehicles: [], skipped: true });
  });

  it('collects a verified full-account map once across distant towns while excluding unavailable and out-of-area scooters', async () => {
    const full = REGIONAL_SCOOTER_SYSTEMS.find(system => system.id === 'move_ca_new_brunswick')!;
    const at = (id: number, latitude: number, longitude: number) => scooter(id, { coordinates: { latitude, longitude } });
    const api = { vehicles: vi.fn(async () => map([at(1, 45.9636, -66.6431), at(2, 46.0878, -64.7782),
      at(3, 45.2733, -66.0633), at(4, 45.96, -66.64), at(5, 46.08, -64.77), scooter(6), at(7, 45.7, -65.7)],
    { hidden_vehicles: [{ id: 4 }], active_vehicle_ids: [5] })) };
    const result = await collectAtomRegion(full, api);
    expect(api.vehicles).toHaveBeenCalledExactlyOnceWith(full.atomAppAccount, full.center);
    expect(result.vehicles.map(v => v.vehicle_id)).toEqual([1, 2, 3].map(id => `${full.id}:${id}`));
  });

  it('lets Linköping\'s idle sweep end within its feed\'s grace while a watched Münster sweeps without a pause', async () => {
    // On 28 October 2026 a watched Münster swept again every 1.6 minutes, and Linköping's idle sweep
    // of 18 views took 932 seconds: past the 10 minutes its feed has after its interval (cadence.ts).
    const system = (id: string) => REGIONAL_SCOOTER_SYSTEMS.find(entry => entry.id === id)!;
    const [munster, linkoping] = [system('qick_de_munster'), system('qick_se_linkoping')];
    expect(atomMapCenters(linkoping.bounds)).toHaveLength(18);
    const scope = (urgent: boolean) => ({ urgent: () => urgent, focus: () => undefined, progress: () => {} });
    /** How long Linköping's sweep takes, started 10 s into Münster's, as the client paces them with `routineEvery`. */
    async function sweep(routineEvery: number): Promise<number | undefined> {
      const pacer = new Pacer(ATOM_INTERVAL_MS, Date.now, Date.now(), routineEvery);
      const api = { vehicles: async () => { await pacer.turn(); return map(); } };
      let watched = true;
      const looking = (async () => {
        while (watched) await withinCollection(scope(true), () => collectAtomRegion(munster, api));
      })();
      await vi.advanceTimersByTimeAsync(10_000);
      const started = Date.now();
      let took: number | undefined;
      const idle = withinCollection(scope(false), () => collectAtomRegion(linkoping, api)).then(() => { took = Date.now() - started; });
      await vi.advanceTimersByTimeAsync(10 * 60_000);
      watched = false;
      await vi.advanceTimersByTimeAsync(10 * 60_000);
      await Promise.all([looking, idle]);
      return took;
    }
    vi.useFakeTimers();
    try {
      // One turn in three, every 4 seconds: 18 views in about 216 seconds, Münster keeping the other two.
      expect(await sweep(ATOM_ROUTINE_EVERY)).toBeLessThanOrEqual(18 * 3 * ATOM_INTERVAL_MS);
      // Without them, Münster's sweeps take every turn and Linköping's waits until nobody looks.
      expect(await sweep(Infinity)).toBeGreaterThan(10 * 60_000);
    } finally {
      vi.useRealTimers();
    }
  });

  it('gives a town opened with nothing shown its first view at once while watched Münster and Kassel are swept again', async () => {
    // On 12 November 2026 five Qick towns someone had looked at were swept again each minute, and a town opened
    // beside them waited up to 30 s for its first scooters, behind the minute's turns their sweeps had spent.
    const system = (id: string) => REGIONAL_SCOOTER_SYSTEMS.find(entry => entry.id === id)!;
    const [munster, kassel, orebro] = [system('qick_de_munster'), system('qick_de_kassel'), system('qick_se_orebro')];
    const scope = (cold: boolean) => ({ urgent: () => true, cold: () => cold, focus: () => undefined, progress: () => {} });
    /** How long Örebro, opened cold 30 s into the others' sweeps, waits for its first view to start. */
    async function opened(options: { opening?: number }): Promise<number> {
      const pacer = new Pacer(ATOM_INTERVAL_MS, Date.now, Date.now(), ATOM_ROUTINE_EVERY, options);
      await vi.advanceTimersByTimeAsync(60_000);
      let watched = true, first: number | undefined;
      const api = (town?: string) => ({ vehicles: async () => { await pacer.turn(); if (town) first ??= Date.now(); return map(); } });
      const again = [munster, kassel].map(async town => {
        while (watched) await withinCollection(scope(false), () => collectAtomRegion(town, api()));
      });
      await vi.advanceTimersByTimeAsync(30_000);
      const asked = Date.now();
      const town = withinCollection(scope(true), () => collectAtomRegion(orebro, api('orebro')));
      await vi.advanceTimersByTimeAsync(5 * 60_000);
      watched = false;
      await vi.advanceTimersByTimeAsync(10 * 60_000);
      await Promise.all([...again, town]);
      return first! - asked;
    }
    vi.useFakeTimers();
    try {
      expect(await opened({ opening: ATOM_OPENING_TURNS })).toBe(0);
      // Without kept turns, its first view waits for the minute the others spent.
      expect(await opened({})).toBeGreaterThan(20_000);
    } finally {
      vi.useRealTimers();
    }
  });

  it('registers ATOM through the Node collector without treating its endpoint as GBFS', () => {
    const feeds = independentCollectableFeeds();
    const feed = feeds.find(feed => feed.id.endsWith(`:${region.id}`))!;
    expect(feed.zoneSource).toBeUndefined();
    const configured = withAtomAppCollectors(feeds, REGIONAL_SCOOTER_SYSTEMS);
    expect(configured.find(f => f.id === feed.id)?.collect).not.toBe(feed.collect);
    expect(configured.find(f => f.id === 'publibike')).toBe(feeds.find(f => f.id === 'publibike'));
    expect(REGIONAL_SCOOTER_SYSTEMS.filter(system => system.provider === 'qick' && system.atomAppAccount)).toHaveLength(10);
    for (const system of REGIONAL_SCOOTER_SYSTEMS.filter(system => system.atomAppAccount && !system.atomAppFullMap)) {
      expect(atomMapCenters(system.bounds).length).toBeLessThanOrEqual(64);
    }
  });
});

describe('ATOM rider session transport', () => {
  it('uses the selected account and native read query without putting credentials in URLs', async () => {
    const f = await fixture();
    f.fetch.mockResolvedValue(Response.json(map()));
    await f.client.vehicles('qick-de', [51.95, 7.63]);
    const [input, init] = f.fetch.mock.calls[0];
    const url = new URL(String(input));
    expect(url.origin).toBe('https://app.rideatom.com');
    expect(url.pathname).toBe('/api/v1/user/vehicles');
    expect(url.searchParams.get('fleet_id')).toBe('0');
    expect(url.searchParams.get('user_latitude')).toBe('51.95');
    expect(url.searchParams.get('user_location_timestamp')).toBe('1800000000');
    expect(String(input)).not.toContain(token);
    const headers = new Headers(init?.headers);
    expect(headers.get('Authorization')).toBe(`Basic ${Buffer.from(`${token}:`).toString('base64')}`);
    expect(headers.get('App-Public-Key')).toBe('c'.repeat(48));
    expect(headers.get('Static-App-Public-Key')).toBe(credentials.staticPublicKey);
    expect(init?.redirect).toBe('error');
    expect(init?.body).toBeUndefined();
  });

  it('renews rejected credentials once for concurrent requests, saves them privately and preserves other accounts', async () => {
    const f = await fixture();
    f.fetch.mockImplementation(async (url, init) => {
      if (String(url).endsWith('/user/token/refresh')) return Response.json({ token: replacement });
      return new Headers(init?.headers).get('Authorization') === `Basic ${Buffer.from(`${token}:`).toString('base64')}`
        ? new Response('', { status: 401 }) : Response.json(map());
    });
    await Promise.all([f.client.vehicles('qick-se', [59.27, 15.21]), f.client.vehicles('qick-se', [59.28, 15.22])]);
    expect(f.fetch.mock.calls.filter(([url]) => String(url).endsWith('/user/token/refresh'))).toHaveLength(1);
    const saved = JSON.parse(await readFile(f.sessionPath, 'utf8'));
    expect(saved.accounts['qick-se'].token).toBe(replacement);
    expect(saved.accounts['qick-de'].token).toBe(token);
    expect((await stat(f.sessionPath)).mode & 0o777).toBe(0o600);
    expect(await readdir(join(f.directory, 'tmp'))).toEqual([]);
  });

  it('keeps renewed credentials it could not save, and saves them before the account\'s next read', async () => {
    const f = await fixture();
    f.fetch.mockImplementation(async (url, init) => {
      if (String(url).endsWith('/user/token/refresh')) return Response.json({ token: replacement });
      return new Headers(init?.headers).get('Authorization') === `Basic ${Buffer.from(`${token}:`).toString('base64')}`
        ? new Response('', { status: 401 }) : Response.json(map());
    });
    const blocker = join(f.directory, 'tmp');
    await writeFile(blocker, '');
    await expect(f.client.vehicles('qick-se', [59.27, 15.21])).rejects.toThrow('could not be saved');
    expect(f.fetch).toHaveBeenCalledTimes(2);
    // Still unwritable: the read waits for the save, and asks nothing of ATOM.
    await expect(f.client.vehicles('qick-se', [59.27, 15.21])).rejects.toThrow('could not be saved');
    expect(f.fetch).toHaveBeenCalledTimes(2);
    expect(JSON.parse(await readFile(f.sessionPath, 'utf8')).accounts['qick-se'].token).toBe(token);
    await rm(blocker);
    await expect(f.client.vehicles('qick-se', [59.27, 15.21])).resolves.toMatchObject({ vehicles: [] });
    expect(f.fetch.mock.calls.filter(([url]) => String(url).endsWith('/user/token/refresh'))).toHaveLength(1);
    const saved = JSON.parse(await readFile(f.sessionPath, 'utf8'));
    expect(saved.accounts['qick-se'].token).toBe(replacement);
    expect(saved.accounts['qick-de'].token).toBe(token);
  });

  it('backs off rejected logins and accepts an operator-provided replacement without a restart', async () => {
    const f = await fixture();
    f.fetch.mockResolvedValue(new Response('', { status: 401 }));
    await expect(f.client.vehicles('qick-se', [59.27, 15.21])).rejects.toThrow('ATOM session HTTP 401');
    expect(f.fetch).toHaveBeenCalledTimes(2);
    await expect(f.client.vehicles('qick-se', [59.27, 15.21])).rejects.toThrow('authorization');
    expect(f.fetch).toHaveBeenCalledTimes(2);
    await writeFile(f.sessionPath, JSON.stringify({ ...f.sessions, accounts: { ...f.sessions.accounts,
      'qick-se': { ...credentials, token: replacement } } }));
    f.fetch.mockResolvedValue(Response.json(map()));
    await expect(f.client.vehicles('qick-se', [59.27, 15.21])).resolves.toMatchObject({ vehicles: [] });
  });

  it('respects Retry-After across accounts instead of retrying every map view', async () => {
    const f = await fixture();
    f.fetch.mockResolvedValueOnce(new Response('', { status: 429, headers: { 'Retry-After': '120' } }));
    await expect(f.client.vehicles('qick-se', [59.27, 15.21])).rejects.toThrow('429');
    await expect(f.client.vehicles('qick-de', [51.95, 7.63])).rejects.toThrow('rate limited');
    expect(f.fetch).toHaveBeenCalledTimes(1);
    f.advance(120_000);
    f.fetch.mockResolvedValue(Response.json(map()));
    await expect(f.client.vehicles('qick-se', [59.27, 15.21])).resolves.toMatchObject({ vehicles: [] });
  });

  it('holds its first view after a start, while the cache it replaces may still be sweeping', async () => {
    const f = await fixture();
    const client = new AtomClient({ sessionPath: f.sessionPath, fetch: f.fetch, intervalMs: 0, startHoldMs: 200 });
    const started = Date.now();
    let sentAt = 0;
    f.fetch.mockImplementation(async () => { sentAt = Date.now(); return Response.json(map()); });
    await expect(client.vehicles('qick-se', [59.27, 15.21])).resolves.toMatchObject({ vehicles: [] });
    expect(sentAt - started).toBeGreaterThanOrEqual(190);
  });

  it('rejects missing credentials, oversized and malformed JSON and sanitizes transport failures', async () => {
    const f = await fixture();
    await expect(new AtomClient({ sessionPath: join(f.directory, 'missing') }).vehicles('qick-se', [59, 15])).rejects.toThrow('missing or unreadable');
    expect(f.fetch).not.toHaveBeenCalled();
    f.fetch.mockResolvedValueOnce(new Response('not JSON'));
    await expect(f.client.vehicles('qick-se', [59, 15])).rejects.toThrow('invalid JSON');
    f.fetch.mockResolvedValueOnce(new Response(new Uint8Array(8 * 1024 * 1024 + 1)));
    await expect(f.client.vehicles('qick-se', [59, 15])).rejects.toThrow('size limit');
    f.fetch.mockRejectedValueOnce(new Error(`private transport ${token}`));
    await expect(f.client.vehicles('qick-se', [59, 15])).rejects.toThrow(/^ATOM request failed or timed out$/);
    f.fetch.mockImplementationOnce(async (_url, init) => new Promise((_resolve, reject) => {
      init?.signal?.addEventListener('abort', () => reject(new Error(`private timeout ${token}`)), { once: true });
    }));
    await expect(f.client.vehicles('qick-se', [59, 15])).rejects.toThrow(/^ATOM request failed or timed out$/);
  });
});
