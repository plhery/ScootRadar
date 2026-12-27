import { createPublicKey, generateKeyPairSync, verify } from 'node:crypto';
import { EventEmitter } from 'node:events';
import { mkdtemp, readFile, readdir, rm, stat, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { addBatteryRanges, batteryFullRange } from '../src/lib/batteryFullRanges';
import { passesMinimums } from '../src/lib/range';
import { REGIONAL_BIKE_SYSTEMS, REGIONAL_SCOOTER_SYSTEMS, regionalSource, type RegionalScooterSystem } from '../src/lib/regionalScooterSystems';
import { independentCollectableFeeds } from '../src/lib/scooterFeeds';
import type { MapBounds } from '../src/lib/types';
import { idPhase } from './feedScheduler';
import { LimeClient, LimeAccountError, LimeAccountPool, LimePlans, LIME_PLAN_MAX_AGE_MS, limeAccount, LIME_ADDRESS_CALLS, LIME_ADDRESS_OPENING_CALLS, LIME_ADDRESS_WINDOW_MS, LIME_AGAIN, LIME_HOUR, LIME_MAX_ACCOUNTS, LIME_OPENING_CALLS, readLimeAccounts, withLimeAppCollectors, limeDaytime, LIME_IDLE_INTERVAL_MS, limeClientAssertion, LimeMapCollector, LIME_SWEEP_MAX_MS, LimeBikeViews, limeParentReads, limePlanKey, parseLimePins, limeCellCovered } from './limeApp';
import type { CollectableScooterFeed } from '../src/lib/scooterFeeds';
import { LIME_QUERY_INTERVAL_MS, LIME_ROUTINE_EVERY, LIME_WATCH_MS } from './limeAreas';
import { PACE_WINDOW_MS, withinCollection } from './sweeps';

const http = vi.hoisted(() => ({ request: vi.fn() }));
vi.mock('node:https', () => ({ request: http.request }));

const { privateKey } = generateKeyPairSync('ec', { namedCurve: 'prime256v1', privateKeyEncoding: { type: 'pkcs8', format: 'pem' },
  publicKeyEncoding: { type: 'spki', format: 'pem' } });
const initialTime = 1_800_000_000_000;
const directories: string[] = [];
afterEach(async () => { await Promise.all(directories.splice(0).map(p => rm(p, { recursive: true, force: true }))); });
const response = (body: unknown, status = 200) => ({ status, body });
const pin = (id = 'scooter', lat = 0.0025, lng = 0.0025, extra = {}) => ({ id, type: 'scooter',
  location: { latitude: lat, longitude: lng }, battery_percentage: 65, ...extra });
const map = (...pins: unknown[]) => ({ data: { attributes: { bike_pins: pins, current_level: 'block' } } });
const LOS_ANGELES = 'ZYJJ72EMTLKEL', SALT_LAKE_CITY = '6XZLNX7U6SX6C';
const system: RegionalScooterSystem = { id: 'lime_cz_test', country: 'CZ' as RegionalScooterSystem['country'], provider: 'lime',
  city: 'Test', center: [.005, .005], bounds: { south: 0, north: .01, west: 0, east: .01 },
  discoveryUrl: 'https://web-production.lime.bike/api/rider/v2/map/bike_pins', limeAppMap: true, limeServiceAreas: ['???o}@o}@??n}@n}@?'] };
async function fixture(suffix = '') {
  const directory = await mkdtemp(join(tmpdir(), 'lime-client-')); directories.push(directory);
  const sessionPath = join(directory, 'lime-session.json');
  const seed = { version: 1, accessToken: 'access-private' + suffix, refreshToken: 'refresh-private' + suffix, deviceToken: 'device-private' + suffix, privateKey,
    expiresAt: initialTime + 10 * 3600_000, refreshExpiresAt: initialTime + 180 * 86400_000, renewalWindow: 900 };
  await writeFile(sessionPath, JSON.stringify(seed), { mode: 0o600 });
  let now = initialTime;
  const transport = vi.fn<(path: string, headers: Record<string, string>, body?: string) => Promise<ReturnType<typeof response> & { retryAfter?: string }>>(async () => response(map()));
  const client = new LimeClient({ sessionPath, transport, now: () => now, intervalMs: 0, peerSaveMs: 0 });
  const renewed = () => response({ access_token: 'new-access', refresh_token: 'new-refresh', expires_in: 36000,
    refresh_token_expires_in: 180 * 86400, renewal_window: 900 });
  return { client, transport, seed, sessionPath, directory, renewed, advance: (ms: number) => { now += ms; } };
}

describe('Lime portable rider session', () => {
  it('signs a fresh ES256 proof with the public client key and JOSE signature encoding', () => {
    const proof = limeClientAssertion(privateKey, initialTime);
    const [header, payload, signature] = proof.split('.');
    const h = JSON.parse(Buffer.from(header, 'base64url').toString());
    const p = JSON.parse(Buffer.from(payload, 'base64url').toString());
    expect(h).toMatchObject({ alg: 'ES256', typ: 'JWT', jwk: { kty: 'EC', crv: 'P-256' } });
    expect(h.jwk.d).toBeUndefined();
    expect(p).toMatchObject({ iss: '134c5eda-3e85-460a-b808-3deae1357602', iat: initialTime / 1000 });
    expect(Buffer.from(signature, 'base64url')).toHaveLength(64);
    expect(verify('sha256', Buffer.from(header + '.' + payload), { key: createPublicKey(privateKey), dsaEncoding: 'ieee-p1363' },
      Buffer.from(signature, 'base64url'))).toBe(true);
    expect(limeClientAssertion(privateKey, initialTime)).not.toBe(proof);
  });
  it('keeps the seeded access token until renewal is allowed and asks a bounded view for its scooters, or with bikes its e-bikes too', async () => {
    const f = await fixture(); await f.client.pins(system.bounds);
    await f.client.pins(system.bounds, false, true);
    expect(f.transport).toHaveBeenCalledTimes(2);
    const [path, headers, body] = f.transport.mock.calls[0];
    const url = new URL(path, 'https://example.com');
    // Scooters alone while nobody views the group with bikes, as before bikes (LimeBikeViews).
    expect(JSON.parse(url.searchParams.get('vehicle_filter')!)).toEqual(['scooter']);
    // With bikes, one call for both kinds, as Lime accepted on 30 November 2026: a second call per view for bikes would pass the accounts' minute.
    expect(JSON.parse(new URL(f.transport.mock.calls[1][0], 'https://example.com').searchParams.get('vehicle_filter')!)).toEqual(['scooter', 'electric']);
    expect(url.searchParams.get('bounding_box_restriction')).toBe('limit_to_box');
    expect(headers.Authorization).toBe('Bearer access-private');
    expect(headers['X-Device-Token']).toBe('device-private');
    expect(body).toBeUndefined();
  });
  it('renews once for concurrent maps inside the window, persists rotation privately, and survives restart', async () => {
    const f = await fixture(); f.advance(10 * 3600_000 - 899_000 + 5000);
    f.transport.mockImplementation(async path => path.endsWith('/token') ? f.renewed() : response(map()));
    await Promise.all([f.client.pins(system.bounds), f.client.pins(system.bounds)]);
    const renewals = f.transport.mock.calls.filter(([p]) => p.endsWith('/token'));
    expect(renewals).toHaveLength(1);
    expect(renewals[0][1].Authorization).toBeUndefined();
    expect(JSON.parse(renewals[0][2]!)).toMatchObject({ grant_type: 'refresh_token', refresh_token: 'refresh-private',
      client_assertion_type: 'urn:ietf:params:oauth:client-assertion-type:jwt-bearer' });
    const saved = JSON.parse(await readFile(f.sessionPath, 'utf8'));
    expect(saved).toMatchObject({ accessToken: 'new-access', refreshToken: 'new-refresh', privateKey });
    expect((await stat(f.sessionPath)).mode & 0o777).toBe(0o600);
    expect(await readdir(join(f.directory, 'tmp'))).toEqual([]);
    const restarted = new LimeClient({ sessionPath: f.sessionPath, transport: f.transport, intervalMs: 0, now: () => initialTime + 10 * 3600_000 });
    await restarted.pins(system.bounds);
    expect(f.transport.mock.lastCall?.[1].Authorization).toBe('Bearer new-access');
    expect(f.transport.mock.calls.filter(([p]) => p.endsWith('/token'))).toHaveLength(1);
  });
  it('keeps a renewed session it could not save, and saves it before the next read', async () => {
    const f = await fixture(); f.advance(10 * 3600_000 - 899_000 + 5000);
    f.transport.mockImplementation(async path => path.endsWith('/token') ? f.renewed() : response(map()));
    const blocker = join(f.directory, 'tmp');
    await writeFile(blocker, '');
    await expect(f.client.pins(system.bounds)).rejects.toThrow('could not be saved');
    expect(JSON.parse(await readFile(f.sessionPath, 'utf8'))).toMatchObject({ refreshToken: 'refresh-private' });
    await rm(blocker); f.advance(60_000);
    await f.client.pins(system.bounds);
    expect(f.transport.mock.calls.filter(([p]) => p.endsWith('/token'))).toHaveLength(1);
    expect(f.transport.mock.lastCall?.[1].Authorization).toBe('Bearer new-access');
    expect(JSON.parse(await readFile(f.sessionPath, 'utf8'))).toMatchObject({ accessToken: 'new-access', refreshToken: 'new-refresh' });
  });
  it('tries one renewal after a rejected access token and backs off if the renewed map is rejected', async () => {
    const f = await fixture();
    f.transport.mockImplementation(async path => path.endsWith('/token') ? f.renewed() : response({}, 401));
    await expect(f.client.pins(system.bounds)).rejects.toThrow('Lime map HTTP 401');
    await expect(f.client.pins(system.bounds)).rejects.toThrow('authorization was rejected');
    expect(f.transport).toHaveBeenCalledTimes(3);
  });
  it('goes on with the session the other container saved when it loses the renewal', async () => {
    const f = await fixture(); f.advance(10 * 3600_000 - 60_000);
    f.transport.mockImplementation(async (path, headers) => {
      if (!path.endsWith('/token')) {
        expect(headers.Authorization).toBe('Bearer peer-access');
        return response(map());
      }
      await writeFile(f.sessionPath, JSON.stringify({ ...f.seed, accessToken: 'peer-access', refreshToken: 'peer-refresh',
        expiresAt: initialTime + 20 * 3600_000 }));
      return response({}, 401);
    });
    await expect(f.client.pins(system.bounds)).resolves.toEqual(map());
    expect(f.transport).toHaveBeenCalledTimes(2);
  });
  it('holds off when its refresh token is refused and nobody saved another', async () => {
    const f = await fixture(); f.advance(10 * 3600_000 - 60_000);
    f.transport.mockResolvedValue(response({}, 401));
    await expect(f.client.pins(system.bounds)).rejects.toThrow('Lime session HTTP 401');
    await expect(f.client.pins(system.bounds)).rejects.toThrow('Lime session HTTP 401');
    expect(f.transport).toHaveBeenCalledTimes(1);
  });
  it('accepts a replacement login file after rejection without prematurely renewing its fresh token', async () => {
    const f = await fixture(); let calls = 0;
    f.transport.mockImplementation(async (path, headers) => {
      expect(path).not.toContain('/oauth/token');
      calls++;
      if (calls === 1) {
        await writeFile(f.sessionPath, JSON.stringify({ ...f.seed, accessToken: 'replacement-access' }));
        return response({}, 401);
      }
      expect(headers.Authorization).toBe('Bearer replacement-access');
      return response(map());
    });
    await expect(f.client.pins(system.bounds)).resolves.toEqual(map());
    expect(f.transport).toHaveBeenCalledTimes(2);
  });
  it('redacts rejected login responses and respects provider-wide rate limits', async () => {
    const f = await fixture();
    f.transport.mockResolvedValue({ status: 429, retryAfter: '120', body: { error: f.seed.refreshToken } });
    await expect(f.client.pins(system.bounds)).rejects.toThrow('HTTP 429');
    await expect(f.client.pins(system.bounds)).rejects.toThrow('temporarily rate limited');
    expect(f.transport).toHaveBeenCalledTimes(1);
    f.advance(120_000); f.transport.mockResolvedValue(response(map()));
    await expect(f.client.pins(system.bounds)).resolves.toEqual(map());
    f.advance(10 * 3600_000); f.transport.mockResolvedValue(response({ error: privateKey }, 400));
    await expect(f.client.pins(system.bounds)).rejects.toThrow('Lime session HTTP 400');
    await expect(f.client.pins(system.bounds)).rejects.not.toThrow(privateKey);
    expect(f.transport).toHaveBeenCalledTimes(3);
  });
  it('honors an HTML 429 response and a Retry-After longer than an hour', async () => {
    const f = await fixture();
    http.request.mockImplementation((_url: string, _options: unknown, callback: (response: unknown) => void) => {
      const req = new EventEmitter() as EventEmitter & { end(): void; destroy(): void };
      req.end = () => queueMicrotask(() => callback({ statusCode: 429, headers: { 'retry-after': '7200' }, destroy: vi.fn() }));
      req.destroy = () => {};
      return req;
    });
    let now = initialTime;
    const client = new LimeClient({ sessionPath: f.sessionPath, intervalMs: 0, now: () => now });
    await expect(client.pins(system.bounds)).rejects.toThrow('HTTP 429');
    now += 3_600_001;
    await expect(client.pins(system.bounds)).rejects.toThrow('temporarily rate limited');
    expect(http.request).toHaveBeenCalledTimes(1);
    now += 3_600_000;
    await expect(client.pins(system.bounds)).rejects.toThrow('HTTP 429');
    expect(http.request).toHaveBeenCalledTimes(2);
  });
  it('rejects missing credentials, expired logins, and malformed renewal replies', async () => {
    const f = await fixture(); f.advance(181 * 86400_000);
    await expect(f.client.pins(system.bounds)).rejects.toThrow('login has expired');
    expect(f.transport).not.toHaveBeenCalled();
    const other = new LimeClient({ sessionPath: join(f.directory, 'missing') });
    await expect(other.pins(system.bounds)).rejects.toThrow('missing or unreadable');
    const g = await fixture(); g.advance(10 * 3600_000); g.transport.mockResolvedValue(response({ access_token: 'incomplete' }));
    await expect(g.client.pins(system.bounds)).rejects.toThrow('session response is invalid');
  });
});

const sixteenViews: MapBounds[] = Array.from({ length: 16 }, (_, i) => ({ south: 0, north: .01, west: i * .000625, east: (i + 1) * .000625 }));
const looking = { urgent: () => true, focus: () => undefined, progress: () => {} };

describe('independent Lime production accounts', () => {
  it('keeps the legacy session by default, resolves private manifest paths, and rejects duplicate accounts or files', async () => {
    const f = await fixture();
    expect(readLimeAccounts({ sessionPath: f.sessionPath })).toEqual([{ id: 'primary', sessionPath: f.sessionPath }]);
    const path = join(f.directory, 'lime-accounts.json');
    const put = (accounts: unknown[]) => writeFile(path, JSON.stringify({ version: 1, accounts }));
    await put([{ id: 'primary', sessionPath: 'lime-session.json' }, { id: 'second', sessionPath: 'second.json' }]);
    expect(readLimeAccounts({ accountsPath: path })).toEqual([
      { id: 'primary', sessionPath: f.sessionPath }, { id: 'second', sessionPath: join(f.directory, 'second.json') },
    ]);
    await put([{ id: 'primary', sessionPath: 'one.json' }, { id: 'primary', sessionPath: 'two.json' }]);
    expect(() => readLimeAccounts({ accountsPath: path })).toThrow('unique');
    await put([{ id: 'one', sessionPath: 'same.json' }, { id: 'two', sessionPath: './same.json' }]);
    expect(() => readLimeAccounts({ accountsPath: path })).toThrow('unique');
    await put([{ id: 'email@example.com', sessionPath: 'one.json' }]);
    expect(() => readLimeAccounts({ accountsPath: path })).toThrow('unique');
    await put([]);
    expect(() => readLimeAccounts({ accountsPath: path })).toThrow('invalid');
    expect(() => readLimeAccounts({ accountsPath: join(f.directory, 'missing.json') })).toThrow('missing or unreadable');
    await writeFile(path, 'not json');
    expect(() => readLimeAccounts({ accountsPath: path })).toThrow('missing or unreadable');
  });

  it('takes more than eight accounts, up to a bound that only catches a malformed manifest', async () => {
    const f = await fixture();
    const path = join(f.directory, 'lime-accounts.json');
    const accounts = (count: number) => Array.from({ length: count }, (_, i) => ({ id: `lime${i + 1}`, sessionPath: `lime${i + 1}.json` }));
    await writeFile(path, JSON.stringify({ version: 1, accounts: accounts(12) }));
    expect(new LimeAccountPool(readLimeAccounts({ accountsPath: path })).requests).toHaveLength(12);
    await writeFile(path, JSON.stringify({ version: 1, accounts: accounts(LIME_MAX_ACCOUNTS + 1) }));
    expect(() => readLimeAccounts({ accountsPath: path })).toThrow('invalid');
    expect(() => new LimeAccountPool(accounts(LIME_MAX_ACCOUNTS + 1))).toThrow('unique');
  });

  it('keeps feed assignments through manifest reordering and adds scheduler slots only to rider feeds', () => {
    const accounts = ['primary', 'second', 'third'].map(id => ({ id, sessionPath: `/private/${id}.json` }));
    const pool = new LimeAccountPool(accounts);
    const reordered = new LimeAccountPool([...accounts].reverse());
    const reduced = new LimeAccountPool(accounts.slice(0, 2));
    const systems = Array.from({ length: 100 }, (_, i) => ({ ...system, id: `lime_test_${i}` }));
    expect(new Set(systems.map(s => pool.accountFor(s.id).id)).size).toBe(3);
    for (const s of systems) {
      expect(reordered.accountFor(s.id).id).toBe(pool.accountFor(s.id).id);
      if (pool.accountFor(s.id).id !== 'third') expect(reduced.accountFor(s.id).id).toBe(pool.accountFor(s.id).id);
    }
    const publicFeed = { id: 'test:public', host: 'public.example' } as CollectableScooterFeed;
    const bare = [...systems.map(s => ({ id: `test:${s.id}`, host: 'web-production.lime.bike' } as CollectableScooterFeed)), publicFeed];
    const feeds = withLimeAppCollectors(bare, systems, pool);
    expect(feeds.at(-1)).toBe(publicFeed);
    for (const [index, feed] of feeds.slice(0, -1).entries()) {
      expect(feed).toMatchObject({ host: 'web-production.lime.bike', paced: true, keepsIdleTurns: true, watchMs: LIME_WATCH_MS,
        concurrencyKey: `lime-account:${pool.accountFor(systems[index].id).id}` });
    }
  });

  it('sweeps an idle town in its daytime: a turn at night there moves twelve hours on', () => {
    const now = Date.UTC(2026, 9, 27, 12);
    const local = (phase: number, offset: number) =>
      ((Math.floor(phase * LIME_IDLE_INTERVAL_MS / 60_000 + 1e-6) + offset) % 1440 + 1440) % 1440;
    const day = (minutes: number) => minutes >= 8 * 60 && minutes < 21 * 60;
    for (const [timeZone, offset] of [['America/New_York', -240], ['Australia/Brisbane', 600]] as const) {
      for (let i = 0; i < 200; i++) {
        const id = `us:lime_test_${i}`;
        const { idlePhase } = limeDaytime(id, timeZone, now);
        expect(day(local(idlePhase, offset))).toBe(true);
        if (day(local(idPhase(id), offset))) expect(idlePhase).toBe(idPhase(id));
        else expect((idlePhase - idPhase(id) + 1) % 1).toBeCloseTo(1 / 6, 9);
      }
    }
    // Raleigh's first sweep, at 00:46 there on 26 October 2026, was by night, which ends at 08:00 there;
    // the town total at 12:29 was not.
    const { nightEnds } = limeDaytime('us:lime_us_app_raleigh_003', 'America/New_York', now);
    expect(nightEnds(Date.UTC(2026, 9, 26, 4, 46))).toBe(Date.UTC(2026, 9, 26, 12));
    expect(nightEnds(Date.UTC(2026, 9, 26, 16, 29))).toBeUndefined();
    expect(nightEnds(Date.UTC(2026, 9, 27, 1, 30))).toBe(Date.UTC(2026, 9, 27, 12));
    // Bergen's central groups, read at 01:24 there on 29 October 2026, a night without its ban, showed none of
    // their scooters; the night the clocks went back, one read at 01:24 still waits for 08:00 on the new clock.
    const bergen = limeDaytime('norway:lime_no_app_bergen_014', 'Europe/Oslo', now);
    expect(bergen.nightEnds(Date.UTC(2026, 9, 29, 0, 24))).toBe(Date.UTC(2026, 9, 29, 7));
    expect(bergen.nightEnds(Date.UTC(2026, 9, 24, 23, 24))).toBe(Date.UTC(2026, 9, 25, 7));
    const feeds = withLimeAppCollectors([{ id: `test:${system.id}`, host: 'web-production.lime.bike' } as CollectableScooterFeed],
      [{ ...system, timeZone: 'Europe/Prague' }], new LimeAccountPool([{ id: 'a', sessionPath: '/private/a.json' }]));
    expect(feeds[0].idlePhase).toBeGreaterThanOrEqual(0);
    expect(feeds[0].nightEnds?.(Date.UTC(2026, 9, 27, 1))).toBe(Date.UTC(2026, 9, 27, 7));
  });

  it('reads Lime\'s regions of e-bikes alone, Barcelona\'s groups, through its accounts as its scooter towns, given the bike systems', () => {
    const pool = new LimeAccountPool([{ id: 'a', sessionPath: '/private/a.json' }]);
    const barcelona = REGIONAL_BIKE_SYSTEMS.filter(s => s.id.startsWith('lime_es_app_barcelona_'));
    expect(barcelona.length).toBeGreaterThan(1);
    const ids = new Set(barcelona.map(s => `${regionalSource(s)}:${s.id}`));
    const definitions = independentCollectableFeeds().filter(feed => ids.has(feed.id));
    expect(definitions).toHaveLength(barcelona.length);
    // As the cache wraps them (scooter-cache.ts): with the scooter systems alone, they would be read as a public feed.
    expect(withLimeAppCollectors(definitions, REGIONAL_SCOOTER_SYSTEMS, pool).every(feed => feed.paced === undefined)).toBe(true);
    const feeds = withLimeAppCollectors(definitions, [...REGIONAL_SCOOTER_SYSTEMS, ...REGIONAL_BIKE_SYSTEMS], pool);
    for (const feed of feeds) {
      expect(feed).toMatchObject({ host: 'web-production.lime.bike', paced: true, keepsIdleTurns: true, idleIntervalMs: LIME_IDLE_INTERVAL_MS,
        concurrencyKey: 'lime-account:a' });
      expect(feed.nightEnds?.(Date.UTC(2026, 10, 30, 23))).toBe(Date.UTC(2026, 11, 1, 7));
    }
  });

  it('counts on its account each view that asked for e-bikes, for a group someone views with bikes', async () => {
    const a = await fixture('-a');
    const transport = vi.fn<(path: string) => Promise<ReturnType<typeof response>>>(async () => response(map(pin())));
    const pool = new LimeAccountPool([{ id: 'a', sessionPath: a.sessionPath }], { transport, now: () => initialTime, intervalMs: 0 });
    await pool.collect(system);
    await pool.collect(system, true);
    expect(pool.requests).toEqual([{ account: 'a', status: 2, metadata: 0, lent: 0, throttled: 0, bikes: 1 }]);
    expect(transport.mock.calls.map(([path]) => JSON.parse(new URL(path, 'https://example.com').searchParams.get('vehicle_filter')!)))
      .toEqual([['scooter'], ['scooter', 'electric']]);
  });

  it('isolates a 429 and its Retry-After without moving the feed onto another account', async () => {
    const a = await fixture('-a'), b = await fixture('-b');
    let now = initialTime;
    const transport = vi.fn(async (_path: string, headers: Record<string, string>) => headers['X-Device-Token'] === a.seed.deviceToken
      ? { ...response({}, 429), retryAfter: '120' } : response(map(pin())));
    const pool = new LimeAccountPool([{ id: 'a', sessionPath: a.sessionPath }, { id: 'b', sessionPath: b.sessionPath }],
      { transport, now: () => now, intervalMs: 0 });
    const candidates = Array.from({ length: 100 }, (_, i) => ({ ...system, id: `lime_test_${i}` }));
    const one = candidates.find(s => pool.accountFor(s.id).id === 'a')!;
    const two = candidates.find(s => pool.accountFor(s.id).id === 'b')!;
    await expect(pool.collect(one)).rejects.toThrow('HTTP 429');
    await expect(pool.collect(two)).resolves.toMatchObject({ vehicles: [expect.anything()] });
    await expect(pool.collect(one)).rejects.toThrow('temporarily rate limited');
    expect(transport).toHaveBeenCalledTimes(2);
    // Lime's 429 counts on its account (scootradar_lime_account_throttled_total); the cool-down's refusal, no call, does not.
    expect(pool.requests).toEqual([{ account: 'a', status: 1, metadata: 0, lent: 0, throttled: 1, bikes: 0 }, { account: 'b', status: 1, metadata: 0, lent: 0, throttled: 0, bikes: 0 }]);
    now += 120_000;
    transport.mockImplementation(async () => response(map()));
    await expect(pool.collect(one)).resolves.toMatchObject({ stale: false });
    expect(transport.mock.lastCall?.[1]['X-Device-Token']).toBe(a.seed.deviceToken);
  });

  it('spaces requests within each account while another account can start immediately', async () => {
    const a = await fixture('-a'), b = await fixture('-b');
    vi.useFakeTimers(); vi.setSystemTime(initialTime);
    try {
      const times: { device: string; at: number }[] = [];
      const pool = new LimeAccountPool([{ id: 'a', sessionPath: a.sessionPath }, { id: 'b', sessionPath: b.sessionPath }],
        { intervalMs: 5000, transport: async (_path, headers) => {
          times.push({ device: headers['X-Device-Token'], at: Date.now() - initialTime });
          return response(map(pin()));
        } });
      const candidates = Array.from({ length: 100 }, (_, i) => ({ ...system, id: `lime_test_${i}` }));
      const one = candidates.filter(s => pool.accountFor(s.id).id === 'a');
      const two = candidates.find(s => pool.accountFor(s.id).id === 'b')!;
      await pool.collect(one[0]);
      const waiting = pool.collect(one[1]);
      await pool.collect(two);
      expect(times).toEqual([{ device: a.seed.deviceToken, at: 0 }, { device: b.seed.deviceToken, at: 0 }]);
      await vi.advanceTimersByTimeAsync(4999);
      expect(times).toHaveLength(2);
      await vi.advanceTimersByTimeAsync(1); await waiting;
      expect(times.at(-1)).toEqual({ device: a.seed.deviceToken, at: 5000 });
    } finally { vi.useRealTimers(); }
  });

  it('reads a group someone is looking at through another account once its own has spent its minute, and an idle sweep only through its own', async () => {
    const a = await fixture('-a'), b = await fixture('-b'), c = await fixture('-c');
    vi.useFakeTimers(); vi.setSystemTime(initialTime);
    try {
      const calls: { device: string; at: number }[] = [];
      const pool = new LimeAccountPool([a, b, c].map((f, i) => ({ id: 'abc'[i], sessionPath: f.sessionPath })),
        { intervalMs: LIME_QUERY_INTERVAL_MS, transport: async (_path, headers) => {
          calls.push({ device: headers['X-Device-Token'], at: Date.now() - initialTime });
          return response(map());
        } });
      // Each account's first minute keeps the five seconds, as a deploy runs the old cache beside it.
      await vi.advanceTimersByTimeAsync(60_000);
      const candidates = Array.from({ length: 100 }, (_, i) => ({ ...system, id: `lime_test_${i}`, limeMapTiles: sixteenViews }));
      const [opened, swept] = candidates.filter(s => pool.accountFor(s.id).id === 'a');
      await withinCollection(looking, () => pool.collect(opened));
      // Its own account's eleven, the twelfth kept for a town opened with nothing shown, then five through the two others by turns, all at once.
      expect(calls.filter(call => call.device === a.seed.deviceToken)).toHaveLength(12 - LIME_OPENING_CALLS);
      expect(calls.filter(call => call.device !== a.seed.deviceToken)).toHaveLength(4 + LIME_OPENING_CALLS);
      expect(calls.every(call => call.at === 60_000)).toBe(true);
      expect(pool.requests.map(row => row.lent).sort()).toEqual([0, 2, 3]);
      expect(pool.requests.find(row => row.account === 'a')!.lent).toBe(0);
      calls.length = 0;
      const idle = pool.collect(swept);
      await vi.advanceTimersByTimeAsync(140_000);
      await idle;
      expect(calls.map(call => call.device)).toEqual(Array(16).fill(a.seed.deviceToken));
    } finally { vi.useRealTimers(); }
  });

  it('starts the first view of a group opened with nothing shown at once, on a turn kept for it, though the groups still shown have spent every account\'s minute', async () => {
    const fixtures = await Promise.all(['-a', '-b', '-c'].map(suffix => fixture(suffix)));
    vi.useFakeTimers(); vi.setSystemTime(initialTime);
    try {
      const calls: { south: string; at: number }[] = [];
      const pool = new LimeAccountPool(fixtures.map((f, i) => ({ id: 'abc'[i], sessionPath: f.sessionPath })),
        { intervalMs: LIME_QUERY_INTERVAL_MS, transport: async path => {
          calls.push({ south: new URLSearchParams(path.split('?')[1]).get('sw_lat')!, at: Date.now() - initialTime });
          return response(map());
        } });
      const candidates = Array.from({ length: 100 }, (_, i) => ({ ...system, id: `lime_test_${i}` }));
      const onB = candidates.filter(s => pool.accountFor(s.id).id === 'b');
      const at = (south: number) => calls.filter(call => call.south === String(south)).map(call => call.at);
      const views = (south: number, count: number) => Array.from({ length: count }, (_, i) => ({ south, north: south + .01, west: i * .0003, east: (i + 1) * .0003 }));
      // A view through each account first, which reads its session from the disk.
      for (const account of pool.accounts) {
        await pool.collect({ ...candidates.findLast(s => pool.accountFor(s.id).id === account.id)!, limeMapTiles: views(9, 1) });
      }
      await vi.advanceTimersByTimeAsync(60_000);
      const opened = { ...looking, cold: () => true }, other = { ...looking, cold: () => true };
      // A group still shown, read again: the three accounts' eleven each, and the rest of its views a minute later.
      const shown = withinCollection(looking, () => pool.collect({ ...onB[0], limeMapTiles: views(0, 40) }));
      await vi.advanceTimersByTimeAsync(0);
      expect(at(0)).toEqual(Array(33).fill(60_000));
      // A group opened with nothing shown takes its own account's kept turn at once, and the next one another's.
      await withinCollection(other, () => pool.collect({ ...onB[1], limeMapTiles: views(1, 1) }));
      const town = withinCollection(opened, () => pool.collect({ ...onB[2], limeMapTiles: views(2, 2) }));
      await vi.advanceTimersByTimeAsync(0);
      expect(at(1)).toEqual([60_000]);
      expect(at(2)).toEqual([60_000]);
      // Its second view is not its first through the third account, whose kept turn is left: it waits for the minute.
      await vi.advanceTimersByTimeAsync(60_000);
      await Promise.all([shown, town]);
      expect(at(2)).toEqual([60_000, 120_000]);
      expect(pool.requests.map(row => row.lent).reduce((a, b) => a + b)).toBe(23);
    } finally { vi.useRealTimers(); }
  });

  describe('an account\'s hour', () => {
    const minutes = (n: number) => n * 60_000;
    /** A pool of accounts, the first `asked` times in the last fifty minutes by itself and `borrowed` times by the others for its groups. */
    async function spent(asked: number, borrowed = 0, others = 0) {
      const [a, b] = await Promise.all(['-a', '-b'].map(fixture));
      const calls: { by: string; at: number }[] = [];
      const pool = new LimeAccountPool([{ id: 'a', sessionPath: a.sessionPath }, { id: 'b', sessionPath: b.sessionPath }],
        { intervalMs: LIME_QUERY_INTERVAL_MS, transport: async (_path, headers) => {
          calls.push({ by: headers['X-Device-Token'] === a.seed.deviceToken ? 'a' : 'b', at: Date.now() });
          return response(map());
        } });
      const over = (n: number) => Array.from({ length: n }, (_, i) => Math.round((Date.now() - minutes(55) + i * minutes(50) / n) / 1000));
      // The minute a new cache keeps for the one it replaces counts too, eleven calls.
      const kept = 12 - LIME_OPENING_CALLS;
      pool.restore({ hours: { a: { asked: over(asked - kept), borrowed: over(borrowed) }, b: { asked: over(others), borrowed: [] } } });
      const of = (id: string, views: number) => ({ ...Array.from({ length: 100 }, (_, i) => ({ ...system, id: `lime_test_${i}` }))
        .find(s => pool.accountFor(s.id).id === id)!, limeMapTiles: sixteenViews.slice(0, views) });
      return { pool, calls, of };
    }
    const { setTimeout: realTimeout } = globalThis;
    /**
     * Lets a read go on to its end: its accounts' sessions come from the disk, however slow, while the clock stands, and
     * its turns with the clock.
     */
    const through = async (read: Promise<unknown>) => {
      let reading = true;
      void read.finally(() => { reading = false; });
      while (reading) {
        if (vi.getTimerCount()) await vi.advanceTimersToNextTimerAsync();
        else await new Promise<void>(resolve => { realTimeout(resolve, 1); });
      }
      await read;
    };
    const now = initialTime, wait = (startsAt: number) => Math.max(0, startsAt - now);
    beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(initialTime); });
    afterEach(() => { vi.useRealTimers(); });

    it('is all for a group opened with nothing to show, and less and less of it for one whose positions show, one with e-bikes, an idle sweep and a Swiss standby group', async () => {
      const long = { startedAt: now - minutes(20), looked: true };
      for (const [most, bikes, view] of [[240, false, { ...long, shown: false }], [220, true, { ...long, shown: false }],
        [220, false, { ...long, shown: true }], [200, true, { ...long, shown: true }],
        [180, false, { looked: false, shown: false }], [140, false, { looked: false, shown: false, standby: true }]] as const) {
        const { pool, of } = await spent(most - 4), full = await spent(most - 3);
        expect(wait(pool.startsAt(of('a', 4), bikes, now, view))).toBe(0);
        // One more, and it starts as the oldest call of the hour is an hour old.
        expect(wait(full.pool.startsAt(full.of('a', 4), bikes, now, view))).toBe(minutes(5));
      }
    });

    it('counts what the other accounts asked for its groups, and what a sweep under way has still to ask', async () => {
      const view = { looked: false, shown: false };
      const { pool, of } = await spent(100, 77);
      expect(wait(pool.startsAt(of('a', 4), false, now, view))).toBe(minutes(5));
      const other = await spent(100, 60);
      expect(wait(other.pool.startsAt(other.of('a', 4), false, now, view))).toBe(0);
      const sweep = other.pool.collect(other.of('a', 16));
      const at = other.pool.startsAt(other.of('a', 6), false, now, view);
      expect(wait(at)).toBeGreaterThan(0);
      await through(sweep);
    });

    it('reads a group someone looks at again after a minute, two by night there, and later the more a read takes of what is left', async () => {
      const again = async (asked: number, views: number, extra: object = {}, bikes = false) => {
        const { pool, of } = await spent(asked);
        return (pool.startsAt({ ...of('a', views), ...extra }, bikes, now, { startedAt: now, looked: true, shown: true }) - now) / 60_000;
      };
      expect(await again(100, 4)).toBe(1);
      // 08:00 UTC is midnight in Los Angeles.
      expect(await again(100, 4, { timeZone: 'America/Los_Angeles' })).toBe(2);
      expect(await again(100, 4, { timeZone: 'Europe/Zurich' })).toBe(1);
      expect(await again(140, 12)).toBe(3);
      expect(await again(140, 12, {}, true)).toBe(9);
      expect(await again(180, 12)).toBe(9);
      expect(await again(200, 4)).toBe(12);
    });

    it('moves a sweep an hour past its turn up a place, so that the largest are not left behind for good', async () => {
      const day = 24 * 60 * 60_000, idle = { looked: false, shown: false };
      const { pool, of } = await spent(200);
      expect(wait(pool.startsAt(of('a', 16), false, now, { ...idle, startedAt: now - 3 * day }))).toBeGreaterThan(0);
      expect(wait(pool.startsAt(of('a', 16), false, now, { ...idle, startedAt: now - 3 * day - minutes(61) }))).toBe(0);
      const swiss = await spent(160);
      const standby = { ...idle, standby: true, idleMs: minutes(60) };
      expect(wait(swiss.pool.startsAt(swiss.of('a', 16), false, now, { ...standby, startedAt: now - minutes(119) }))).toBeGreaterThan(0);
      expect(wait(swiss.pool.startsAt(swiss.of('a', 16), false, now, { ...standby, startedAt: now - minutes(121) }))).toBe(0);
    });

    it('is not lent past: once it is spent, its groups\' calls wait for it, though another account is free', async () => {
      for (const [asked, borrowed, lent] of [[200, 0, 5], [200, 40, 0]] as const) {
        const { pool, calls, of } = await spent(asked, borrowed);
        await vi.advanceTimersByTimeAsync(60_000);
        await through(withinCollection(looking, () => pool.collect(of('a', 16))));
        expect(calls.filter(call => call.by === 'b')).toHaveLength(lent);
        expect(calls).toHaveLength(16);
        expect(pool.requests.map(row => row.lent)).toEqual([0, lent]);
        vi.setSystemTime(initialTime);
      }
      // Its own 240 are asked: the read goes on as they pass out of the hour, on its own account alone.
      const { pool, calls, of } = await spent(240);
      await vi.advanceTimersByTimeAsync(60_000);
      await through(withinCollection(looking, () => pool.collect(of('a', 4))));
      expect(calls.map(call => call.by)).toEqual(['a', 'a', 'a', 'a']);
      expect(calls[0].at).toBeGreaterThanOrEqual(initialTime + minutes(5));
    });

    it('borrows from no account that has fewer than sixty of its own hour left', async () => {
      const { pool, calls, of } = await spent(100, 0, 170);
      await vi.advanceTimersByTimeAsync(60_000);
      await through(withinCollection(looking, () => pool.collect(of('a', 16))));
      expect(calls.map(call => call.by)).toEqual(Array(16).fill('a'));
    });

    it('is saved and taken back by the cache that takes over, in place of what it would assume', async () => {
      const { pool, of } = await spent(150, 30);
      const saved = JSON.parse(JSON.stringify(pool.saved()));
      expect(saved.hours.a.asked).toHaveLength(150);
      expect(saved.hours.a.borrowed).toHaveLength(30);
      const [a, b] = await Promise.all(['-a', '-b'].map(fixture));
      const next = () => new LimeAccountPool([{ id: 'a', sessionPath: a.sessionPath }, { id: 'b', sessionPath: b.sessionPath }], { intervalMs: LIME_QUERY_INTERVAL_MS });
      // Unless told, a hundred and the minute it keeps.
      expect(next().saved().hours.a.asked).toHaveLength(LIME_HOUR.spent! + 10);
      const after = next();
      after.restore(saved);
      expect(after.saved().hours.a.borrowed).toHaveLength(30);
      expect(after.saved().hours.a.asked).toHaveLength(150 + 11);
      expect(after.startsAt(of('a', 4), false, now, { looked: false, shown: false })).toBeGreaterThan(now);
      for (const damaged of [undefined, null, [], { hours: null }, { hours: { a: { asked: 'x', borrowed: [null, -1, 'y'] } } }]) {
        expect(() => next().restore(damaged)).not.toThrow();
      }
    });

    it('lasts a group watched for hours: its sixteen views are read again every six minutes or so, whoever makes the calls', async () => {
      const { pool, calls, of } = await spent(20);
      const watched = of('a', 16), end = initialTime + minutes(180), reads: number[] = [];
      let startedAt = initialTime - minutes(20);
      while (Date.now() < end) {
        const from = pool.startsAt(watched, false, Date.now(), { startedAt, looked: true, shown: true });
        if (from > Date.now()) { await vi.advanceTimersByTimeAsync(from - Date.now()); continue; }
        startedAt = Date.now(); reads.push(startedAt);
        await through(withinCollection(looking, () => pool.collect(watched)));
      }
      const inAnHour = calls.map(({ at }) => calls.filter(call => call.at > at - LIME_HOUR.ms && call.at <= at).length);
      expect(Math.max(...inAnHour)).toBeLessThanOrEqual(LIME_HOUR.requests);
      expect(Math.max(...reads.slice(1).map((at, i) => at - reads[i]))).toBeLessThanOrEqual(LIME_AGAIN.maxMs);
      // The last hour, once settled: sixteen calls every six minutes or so, 160 an hour.
      const last = calls.filter(call => call.at > end - LIME_HOUR.ms).length;
      expect(last).toBeGreaterThan(130);
      expect(last).toBeLessThan(200);
    });
  });

  it('borrows from the account that has asked least in the hour, of those that can start a call at once', async () => {
    const [a, b, c] = await Promise.all(['-a', '-b', '-c'].map(fixture));
    vi.useFakeTimers(); vi.setSystemTime(initialTime);
    try {
      const pool = new LimeAccountPool([{ id: 'a', sessionPath: a.sessionPath }, { id: 'b', sessionPath: b.sessionPath }, { id: 'c', sessionPath: c.sessionPath }],
        { intervalMs: LIME_QUERY_INTERVAL_MS, transport: async () => response(map()) });
      const candidates = Array.from({ length: 100 }, (_, i) => ({ ...system, id: `lime_test_${i}`, limeMapTiles: sixteenViews }));
      const of = (id: string) => candidates.find(s => pool.accountFor(s.id).id === id)!;
      await vi.advanceTimersByTimeAsync(60_000);
      // b reads a group of its own, five calls ahead of c, and its minute is over when a's group borrows.
      await withinCollection(looking, () => pool.collect({ ...of('b'), limeMapTiles: sixteenViews.slice(0, 5) }));
      await vi.advanceTimersByTimeAsync(60_000);
      await withinCollection(looking, () => pool.collect({ ...of('a'), limeMapTiles: sixteenViews.slice(0, 14) }));
      expect(pool.requests.map(row => [row.account, row.status, row.lent])).toEqual([['a', 11, 0], ['b', 5, 0], ['c', 3, 3]]);
    } finally { vi.useRealTimers(); }
  });

  it('counts the lent calls that go out: a lent view retried after a refused token is two', async () => {
    const a = await fixture('-a'), b = await fixture('-b');
    vi.useFakeTimers(); vi.setSystemTime(initialTime);
    try {
      let refused = false;
      const pool = new LimeAccountPool([{ id: 'a', sessionPath: a.sessionPath }, { id: 'b', sessionPath: b.sessionPath }],
        { intervalMs: LIME_QUERY_INTERVAL_MS, peerSaveMs: 0, transport: async (_path, headers) => {
          // b's first lent view: the other container has just replaced b's token, so Lime refuses the one b sent.
          if (headers['X-Device-Token'] === b.seed.deviceToken && !refused) {
            refused = true;
            await writeFile(b.sessionPath, JSON.stringify({ ...b.seed, accessToken: 'replacement-access-b' }));
            return response({}, 401);
          }
          return response(map());
        } });
      await vi.advanceTimersByTimeAsync(60_000);
      const candidates = Array.from({ length: 100 }, (_, i) => ({ ...system, id: `lime_test_${i}`, limeMapTiles: sixteenViews }));
      const opened = candidates.find(s => pool.accountFor(s.id).id === 'a')!;
      await withinCollection(looking, () => pool.collect(opened));
      // a's eleven of the minute, the twelfth kept for an opening view, then five views through b, one of them sent twice.
      expect(pool.requests).toEqual([
        { account: 'a', status: 11, metadata: 0, lent: 0, throttled: 0, bikes: 0 },
        { account: 'b', status: 6, metadata: 0, lent: 6, throttled: 0, bikes: 0 },
      ]);
    } finally { vi.useRealTimers(); }
  });

  it('never borrows from an account cooling down after a 429, and a group whose own account cools down fails there', async () => {
    const a = await fixture('-a'), b = await fixture('-b');
    vi.useFakeTimers(); vi.setSystemTime(initialTime);
    try {
      const calls: string[] = [];
      const pool = new LimeAccountPool([{ id: 'a', sessionPath: a.sessionPath }, { id: 'b', sessionPath: b.sessionPath }],
        { intervalMs: LIME_QUERY_INTERVAL_MS, transport: async (_path, headers) => {
          calls.push(headers['X-Device-Token']);
          return headers['X-Device-Token'] === b.seed.deviceToken ? { ...response({}, 429), retryAfter: '600' } : response(map());
        } });
      const candidates = Array.from({ length: 100 }, (_, i) => ({ ...system, id: `lime_test_${i}`, limeMapTiles: sixteenViews }));
      const [onA, idleOnA] = candidates.filter(s => pool.accountFor(s.id).id === 'a');
      const onB = candidates.find(s => pool.accountFor(s.id).id === 'b')!;
      // Each account's one turn of its first second: b is told to wait ten minutes, and a reads its session.
      await expect(pool.collect(onB)).rejects.toThrow('HTTP 429');
      await pool.collect({ ...idleOnA, limeMapTiles: sixteenViews.slice(0, 1) });
      await vi.advanceTimersByTimeAsync(60_000);
      calls.length = 0;
      const opened = withinCollection(looking, () => pool.collect(onA));
      await vi.advanceTimersByTimeAsync(0);
      expect(calls).toHaveLength(12 - LIME_OPENING_CALLS);
      await vi.advanceTimersByTimeAsync(60_000);
      await opened;
      expect(calls).toEqual(Array(16).fill(a.seed.deviceToken));
      await expect(withinCollection(looking, () => pool.collect(onB))).rejects.toThrow('temporarily rate limited');
      expect(calls).toHaveLength(16);
      expect(pool.requests.map(row => row.lent)).toEqual([0, 0]);
    } finally { vi.useRealTimers(); }
  });

  it('starts no more than fifty calls in any ten seconds from all accounts together, as Lime counts them by address', async () => {
    // On 11 and 12 November 2026 a town opened after a quiet spell sent 66 to 78 calls within seconds through
    // eight accounts: Lime answered the first 60 of a ten-second window of the clock and refused the rest,
    // whichever account made them, 195 times in 43 hours.
    const fixtures = await Promise.all(Array.from({ length: 6 }, (_, i) => fixture(`-${i}`)));
    vi.useFakeTimers(); vi.setSystemTime(initialTime);
    try {
      const calls: number[] = [];
      const pool = new LimeAccountPool(fixtures.map((f, i) => ({ id: `lime${i}`, sessionPath: f.sessionPath })),
        { intervalMs: LIME_QUERY_INTERVAL_MS, transport: async () => { calls.push(Date.now() - initialTime); return response(map()); } });
      const candidates = Array.from({ length: 200 }, (_, i) => ({ ...system, id: `lime_test_${i}` }));
      // A view through each account first, which reads its session from the disk.
      for (const account of pool.accounts) {
        await pool.collect({ ...candidates.find(s => pool.accountFor(s.id).id === account.id)!, limeMapTiles: sixteenViews.slice(0, 1) });
      }
      await vi.advanceTimersByTimeAsync(120_000);
      calls.length = 0;
      const views: MapBounds[] = Array.from({ length: 32 }, (_, i) => ({ south: 0, north: .01, west: i * .0003125, east: (i + 1) * .0003125 }));
      // Two groups someone opens with their scooters still shown, 64 views, on six accounts with eleven calls each to
      // give them: of the address's fifty, the five kept for a town opened with nothing shown are left. Two groups
      // lent the same account's last turn in the same instant are not: the second goes to another (LimeClient.pins).
      const opened = Promise.all(['one', 'two'].map(name => withinCollection(looking, () => pool.collect({ ...system, id: `lime_opened_${name}`, limeMapTiles: views }))));
      await vi.advanceTimersByTimeAsync(LIME_ADDRESS_WINDOW_MS - 1);
      const window = LIME_ADDRESS_CALLS - LIME_ADDRESS_OPENING_CALLS;
      expect(calls).toEqual(Array(window).fill(120_000));
      await vi.advanceTimersByTimeAsync(1);
      await opened;
      expect(calls.slice(window)).toEqual(Array(64 - window).fill(120_000 + LIME_ADDRESS_WINDOW_MS));
      expect(pool.requests.every(row => row.status <= 13)).toBe(true);
    } finally { vi.useRealTimers(); }
  });

  it('names the account whose call failed, and whether it lent it, for the failure log line', async () => {
    // On 11 November 2026 four Berlin groups of three accounts failed on a 429 in the same second, and the
    // log could not say whether their own accounts or a lender had made the calls.
    const a = await fixture('-a'), b = await fixture('-b');
    vi.useFakeTimers(); vi.setSystemTime(initialTime);
    try {
      const pool = new LimeAccountPool([{ id: 'a', sessionPath: a.sessionPath }, { id: 'b', sessionPath: b.sessionPath }],
        { intervalMs: LIME_QUERY_INTERVAL_MS, transport: async (_path, headers) =>
          headers['X-Device-Token'] === b.seed.deviceToken ? { ...response({}, 429), retryAfter: '600' } : response(map()) });
      await vi.advanceTimersByTimeAsync(60_000);
      const candidates = Array.from({ length: 100 }, (_, i) => ({ ...system, id: `lime_test_${i}`, limeMapTiles: sixteenViews }));
      const onA = candidates.find(s => pool.accountFor(s.id).id === 'a')!;
      const onB = candidates.find(s => pool.accountFor(s.id).id === 'b')!;
      // a's twelve of the minute, then b's lent call, which Lime refuses.
      const lent = await withinCollection(looking, () => pool.collect(onA)).catch((error: unknown) => error);
      expect(lent).toBeInstanceOf(LimeAccountError);
      expect(lent).toMatchObject({ message: 'Lime map HTTP 429', account: 'b', lent: true });
      // With the Retry-After Lime sent: the 429s of 11 and 12 November 2026 were logged without it.
      expect(limeAccount(lent)).toEqual({ account: 'b', lent: true, retryAfter: '600' });
      const own = await pool.collect(onB).catch((error: unknown) => error);
      expect(own).toMatchObject({ message: 'Lime is temporarily rate limited', account: 'b', lent: false });
      expect(limeAccount(own)).toEqual({ account: 'b', lent: false });
      // The 429 counts on b, which made the call for a's group; b's cooling down sent nothing to count.
      expect(pool.requests.map(({ account, throttled }) => ({ account, throttled }))).toEqual([{ account: 'a', throttled: 0 }, { account: 'b', throttled: 1 }]);
      expect(limeAccount(new Error('Lime map completeness budget exceeded'))).toEqual({});
    } finally { vi.useRealTimers(); }
  });

  it('keeps an account\'s every third turn for a sweep nobody looks at while a watched town asks for them all', async () => {
    // On the night of 1 November 2026 a watched Zürich took every turn of two accounts, and nine
    // groups of the Swiss standby went nearly two hours without a first sweep.
    const f = await fixture();
    vi.useFakeTimers(); vi.setSystemTime(initialTime);
    try {
      const client = new LimeClient({ sessionPath: f.sessionPath, intervalMs: LIME_QUERY_INTERVAL_MS, transport: async () => response(map()) });
      await client.pins(system.bounds);
      const scope = (urgent: boolean) => ({ urgent: () => urgent, focus: () => undefined, progress: () => {} });
      let watched = true;
      const looking = (async () => {
        while (watched) await withinCollection(scope(true), () => client.pins(system.bounds));
      })();
      await vi.advanceTimersByTimeAsync(10_000);
      const views = 8, started = Date.now();
      let took: number | undefined;
      const sweep = withinCollection(scope(false), async () => {
        for (let view = 0; view < views; view++) await client.pins(system.bounds);
      }).then(() => { took = Date.now() - started; });
      // Every third of the eleven turns a minute the watched town may take, the twelfth kept for a town opened with nothing shown.
      const turns = PACE_WINDOW_MS / LIME_QUERY_INTERVAL_MS - LIME_OPENING_CALLS;
      await vi.advanceTimersByTimeAsync(Math.ceil(views * LIME_ROUTINE_EVERY * PACE_WINDOW_MS / turns));
      expect(took).toBeDefined();
      watched = false;
      await vi.advanceTimersByTimeAsync(10 * LIME_QUERY_INTERVAL_MS);
      await Promise.all([looking, sweep]);
    } finally { vi.useRealTimers(); }
  });

  it('counts a renewal Lime refuses with a 429 on its account, as Lime counts every call of the address', async () => {
    const a = await fixture('-a'), b = await fixture('-b');
    await writeFile(a.sessionPath, JSON.stringify({ ...a.seed, expiresAt: initialTime + 1 }));
    const transport = vi.fn(async (path: string) => path.endsWith('/token') ? response({}, 429) : response(map(pin())));
    const pool = new LimeAccountPool([{ id: 'a', sessionPath: a.sessionPath }, { id: 'b', sessionPath: b.sessionPath }],
      { transport, now: () => initialTime, intervalMs: 0 });
    const candidates = Array.from({ length: 100 }, (_, i) => ({ ...system, id: `lime_test_${i}` }));
    await expect(pool.collect(candidates.find(s => pool.accountFor(s.id).id === 'a')!)).rejects.toThrow('Lime session HTTP 429');
    expect(pool.requests).toEqual([{ account: 'a', status: 0, metadata: 1, lent: 0, throttled: 1, bikes: 0 }, { account: 'b', status: 0, metadata: 0, lent: 0, throttled: 0, bikes: 0 }]);
  });

  it('renews only the due account once, persists its rotation, and leaves another session untouched', async () => {
    const a = await fixture('-a'), b = await fixture('-b');
    await writeFile(a.sessionPath, JSON.stringify({ ...a.seed, expiresAt: initialTime + 1 }));
    const beforeB = await readFile(b.sessionPath, 'utf8');
    const transport = vi.fn(async (path: string, headers: Record<string, string>, body?: string) => {
      if (path.endsWith('/token')) {
        expect(headers['X-Device-Token']).toBe(a.seed.deviceToken);
        expect(JSON.parse(body!).refresh_token).toBe(a.seed.refreshToken);
        return a.renewed();
      }
      return response(map(pin()));
    });
    const pool = new LimeAccountPool([{ id: 'a', sessionPath: a.sessionPath }, { id: 'b', sessionPath: b.sessionPath }],
      { transport, now: () => initialTime, intervalMs: 0 });
    const candidates = Array.from({ length: 100 }, (_, i) => ({ ...system, id: `lime_test_${i}` }));
    const one = candidates.filter(s => pool.accountFor(s.id).id === 'a');
    const two = candidates.find(s => pool.accountFor(s.id).id === 'b')!;
    await Promise.all([pool.collect(one[0]), pool.collect(one[1]), pool.collect(two)]);
    expect(transport.mock.calls.filter(([path]) => path.endsWith('/token'))).toHaveLength(1);
    expect(JSON.parse(await readFile(a.sessionPath, 'utf8')).refreshToken).toBe('new-refresh');
    expect(await readFile(b.sessionPath, 'utf8')).toBe(beforeB);
    expect(pool.requests).toEqual([{ account: 'a', status: 2, metadata: 1, lent: 0, throttled: 0, bikes: 0 }, { account: 'b', status: 1, metadata: 0, lent: 0, throttled: 0, bikes: 0 }]);
  });
});

describe('complete Lime scooter maps', () => {
  it('keeps scooters and bikes, drops other kinds and unknown charge, and distinguishes empty maps from malformed data', () => {
    expect(parseLimePins(map(pin(), pin('bike', 0, 0, { type: 'electric' }), pin('no-charge', 0, 0, { battery_percentage: 101 })))).toEqual({ count: 3,
      vehicles: [{ id: 'scooter', lat: .0025, lng: .0025, battery: 65 }, { id: 'bike', lat: 0, lng: 0, battery: 65, vehicle_type: 'ebike' },
        { id: 'no-charge', lat: 0, lng: 0, battery: null }] });
    expect(parseLimePins(map())).toEqual({ count: 0, vehicles: [] });
    expect(() => parseLimePins({ data: {} })).toThrow('Lime returned a clustered map');
    expect(() => parseLimePins(map(pin('bad', NaN)))).toThrow('Invalid Lime scooter');
  });
  it('rounds a fractional charge to a whole percent, which the iPhone app needs to read the answer', () => {
    expect(parseLimePins(map(pin('scooter', 0, 0, { battery_percentage: 57.5 }))).vehicles[0].battery).toBe(58);
  });
  it('reads an e-bike as the app does, a pedal bike without a charge, and leaves out mopeds, gliders, pods and kinds it does not know', () => {
    // Shaped as the pins of a central London view on 30 November 2026 (ids and positions made up): e-bikes and scooters alike.
    const icon = (selected: number) => ({ selected_icon_id: selected, unselected_icon_id: selected + 2, selected_overlay_icon_id: null, unselected_overlay_icon_id: null });
    const londonPin = (id: string, type: string, battery: number, lat: number, lng: number) => ({ id: `ET-${id}`, type, sub_type_name: type,
      pin: icon(type === 'scooter' ? 345 : 503), location: { latitude: lat, longitude: lng }, secondary_id: `${id}x`, provider: 'Lime', battery_percentage: battery });
    const { count, vehicles } = parseLimePins(map(londonPin('E1', 'electric', 81, .001, .002), londonPin('S1', 'scooter', 46, .003, .004),
      londonPin('E2', 'bike', 12, .005, .006), londonPin('M1', 'manual', 90, .007, .008),
      ...['moped', 'glider', 'pod', 'hovercraft'].map((type, i) => londonPin(`X${i}`, type, 50, .009, .009))));
    expect(count).toBe(8);
    expect(vehicles).toEqual([
      { id: 'E1x', lat: .001, lng: .002, battery: 81, vehicle_type: 'ebike' },
      { id: 'S1x', lat: .003, lng: .004, battery: 46 },
      { id: 'E2x', lat: .005, lng: .006, battery: 12, vehicle_type: 'ebike' },
      { id: 'M1x', lat: .007, lng: .008, battery: null, vehicle_type: 'bike' },
    ]);
    expect(() => parseLimePins(map(londonPin('E3', 'electric', 50, NaN, 0)))).toThrow('Invalid Lime scooter');
  });
  it('publishes an e-bike with its charge, as a bike, with no range, price or link estimated from the scooters', async () => {
    const api = { pins: vi.fn(async () => map(pin('scooter'), pin('ebike', .005, .005, { type: 'electric', battery_percentage: 9 }),
      pin('pedal', .006, .006, { type: 'manual' }), pin('moped', .007, .007, { type: 'moped' }))) };
    const { vehicles } = await new LimeMapCollector(api).collect(system);
    expect(vehicles).toEqual([
      { provider: 'lime', vehicle_id: 'lime_cz_test:scooter', lat: .0025, lng: .0025, battery: 65, range_m: null, deep_link: null, distance_m: null },
      { provider: 'lime', vehicle_id: 'lime_cz_test:ebike', lat: .005, lng: .005, battery: 9, range_m: null, deep_link: null, distance_m: null, vehicle_type: 'ebike' },
      { provider: 'lime', vehicle_id: 'lime_cz_test:pedal', lat: .006, lng: .006, battery: null, range_m: null, deep_link: null, distance_m: null, vehicle_type: 'bike' },
    ]);
    // The scooters' battery figure (data/battery-full-ranges.json) is the answer's for Lime's scooters alone.
    expect(addBatteryRanges({}, vehicles.filter(v => v.vehicle_type))).toEqual({});
    expect(addBatteryRanges({}, vehicles)).toEqual({ lime: batteryFullRange('lime') });
    expect(vehicles.filter(v => !passesMinimums(v, { minBattery: 50, minRange: 20_000 }, batteryFullRange)).map(v => v.vehicle_id)).toEqual(['lime_cz_test:scooter']);
  });
  it('asks for e-bikes only in a sweep for bikes, and says a sweep of scooters alone left them out', async () => {
    const api = { pins: vi.fn(async (_b: typeof system.bounds, bikes: boolean) =>
      map(pin('scooter'), ...bikes ? [pin('ebike', .005, .005, { type: 'electric' })] : [])) };
    const collector = new LimeMapCollector(api);
    const scooters = await collector.collect(system);
    expect(api.pins.mock.calls.map(([, bikes]) => bikes)).toEqual([false]);
    expect(scooters.kinds).toEqual(['scooter']);
    expect(scooters.vehicles.map(v => v.vehicle_id)).toEqual(['lime_cz_test:scooter']);
    const both = await collector.collect(system, true);
    expect(api.pins.mock.lastCall?.[1]).toBe(true);
    expect(both.kinds).toBeUndefined();
    expect(both.vehicles.map(v => v.vehicle_id)).toEqual(['lime_cz_test:scooter', 'lime_cz_test:ebike']);
  });
  it('keeps a plan for each kind of sweep, so e-bikes that split a view do not split it for scooters alone', async () => {
    // The town's view holds 200 pins with its e-bikes, the cap, and a few scooters alone.
    const api = { pins: vi.fn(async (b: typeof system.bounds, bikes: boolean) => b.north - b.south === .01 && bikes
      ? map(...Array.from({ length: 200 }, (_, i) => pin(String(i))))
      : map(pin(`${b.south}:${b.west}`, (b.south + b.north) / 2, (b.west + b.east) / 2))) };
    const plans = new LimePlans();
    const collector = new LimeMapCollector(api, undefined, plans);
    await collector.collect(system, true);
    expect(api.pins).toHaveBeenCalledTimes(5);
    api.pins.mockClear();
    // Without its own plan, the sweep of scooters alone would read the four quarters and the town again.
    await collector.collect(system);
    expect(api.pins).toHaveBeenCalledTimes(1);
    expect(Object.keys(plans.saved().plans).sort()).toEqual([limePlanKey(system.id, true), limePlanKey(system.id, false)].sort());
    expect(limePlanKey(system.id, true)).toBe(system.id);
    api.pins.mockClear();
    await collector.collect(system, true);
    expect(api.pins).toHaveBeenCalledTimes(5);
  });
  it('sweeps a group for its e-bikes while a view of bikes asked for it within a minute and a half', async () => {
    const views = new LimeBikeViews();
    const now = Date.now();
    views.want(['test:lime_cz_test'], now);
    expect(views.wanted('test:lime_cz_test', now + 89_000)).toBe(true);
    expect(views.wanted('test:lime_cz_test', now + 90_000)).toBe(false);
    expect(views.wanted('test:other', now)).toBe(false);
    const pool = { accountFor: () => ({ id: 'a', sessionPath: '/private/a.json' }), collect: vi.fn(async () => ({ stale: false, vehicles: [] })) };
    const [feed] = withLimeAppCollectors([{ id: 'test:lime_cz_test', host: 'web-production.lime.bike' } as CollectableScooterFeed],
      [system], pool as unknown as LimeAccountPool, views);
    await feed.collect();
    expect(pool.collect).toHaveBeenLastCalledWith(system, true);
    const [other] = withLimeAppCollectors([{ id: 'test:lime_cz_test', host: 'web-production.lime.bike' } as CollectableScooterFeed],
      [system], pool as unknown as LimeAccountPool, new LimeBikeViews());
    await other.collect();
    expect(pool.collect).toHaveBeenLastCalledWith(system, false);
    // A group of bikes alone is swept for them whoever asks, as only a view of bikes reads it.
    const bikesOnly = { ...system, bikesOnly: true as const };
    const [alone] = withLimeAppCollectors([{ id: 'test:lime_cz_test', host: 'web-production.lime.bike' } as CollectableScooterFeed],
      [bikesOnly], pool as unknown as LimeAccountPool, new LimeBikeViews());
    await alone.collect();
    expect(pool.collect).toHaveBeenLastCalledWith(bikesOnly, true);
  });
  it('retains parent pins omitted by narrower views, deduplicates boundaries, and refreshes parents and empty leaves', async () => {
    const api = { pins: vi.fn(async (b: typeof system.bounds) => {
      if (b.north - b.south === .01) return map(...Array.from({ length: 200 }, (_, i) => pin(String(i))));
      return b.south === 0 ? map(pin('boundary', .0025, .005)) : map();
    }) };
    const collector = new LimeMapCollector(api);
    const first = await collector.collect(system);
    expect(api.pins).toHaveBeenCalledTimes(5);
    expect(first.vehicles).toHaveLength(201);
    expect(first.vehicles).toContainEqual({ provider: 'lime', vehicle_id: 'lime_cz_test:boundary', lat: .0025, lng: .005, battery: 65,
      range_m: null, deep_link: null, distance_m: null });
    expect(first.vehicles.some(v => v.vehicle_id === 'lime_cz_test:0')).toBe(true);
    const before = { ...limeParentReads };
    const second = await collector.collect(system);
    expect(second.vehicles).toHaveLength(201);
    expect(api.pins).toHaveBeenCalledTimes(10);
    // What the parent's second read alone found is counted.
    expect({ views: limeParentReads.views - before.views, vehicles: limeParentReads.vehicles - before.vehicles }).toEqual({ views: 1, vehicles: 200 });
  });
  it('queries local views throughout a large outline even when a wide response would be uncapped', async () => {
    const large = { ...system, bounds: { south: 0, north: .03, west: 0, east: .03 },
      limeServiceAreas: ['???ozD' + 'ozD??nzDnzD?'] };
    const api = { pins: vi.fn(async (bounds: typeof system.bounds) => map(pin(
      String(bounds.south) + ':' + String(bounds.west), (bounds.south + bounds.north) / 2, (bounds.west + bounds.east) / 2))) };
    const result = await new LimeMapCollector(api).collect(large);
    expect(api.pins.mock.calls.length).toBeGreaterThan(1);
    expect(result.vehicles.length).toBe(api.pins.mock.calls.length);
    expect(result.vehicles.some(v => v.lat > .02 && v.lng > .02)).toBe(true);
  });
  it('starts where people look and reports each view it finishes, before the sweep ends', async () => {
    const large = { ...system, bounds: { south: 0, north: .03, west: 0, east: .03 },
      limeServiceAreas: ['???ozD' + 'ozD??nzDnzD?'] };
    const api = { pins: vi.fn(async (bounds: typeof system.bounds) => map(pin(
      String(bounds.south) + ':' + String(bounds.west), (bounds.south + bounds.north) / 2, (bounds.west + bounds.east) / 2))) };
    const focus = { south: .028, west: .028, north: .029, east: .029 };
    const reports: { found: string[]; swept: typeof focus[] }[] = [];
    const result = await withinCollection({ urgent: () => true, focus: () => focus,
      progress: (found, swept) => { reports.push({ found: found.map(v => v.vehicle_id!), swept }); } },
    () => new LimeMapCollector(api).collect(large));
    const first = api.pins.mock.calls[0][0];
    expect(first.north).toBeGreaterThanOrEqual(focus.north);
    expect(first.east).toBeGreaterThanOrEqual(focus.east);
    // The first view is reported at once, the others at most every two seconds, and the sweep's end replaces them.
    expect(reports[0]).toEqual({ found: [`lime_cz_test:${first.south}:${first.west}`], swept: [first] });
    expect(result.vehicles).toHaveLength(api.pins.mock.calls.length);
  });
  it('reads the finished view where people look first on a sweep it has planned, and the capped view over it after', async () => {
    const api = { pins: vi.fn(async (b: typeof system.bounds) => b.north - b.south === .01
      ? map(...Array.from({ length: 200 }, (_, i) => pin(String(i))))
      : map(pin(`${b.south}:${b.west}`, (b.south + b.north) / 2, (b.west + b.east) / 2))) };
    const collector = new LimeMapCollector(api);
    // The first sweep finds the town capped and reads its four quarters.
    await collector.collect(system);
    expect(api.pins).toHaveBeenCalledTimes(5);
    api.pins.mockClear();
    const focus = { south: .006, west: .006, north: .007, east: .007 };
    const reports: { calls: number; swept: typeof focus[] }[] = [];
    const result = await withinCollection({ urgent: () => true, focus: () => focus,
      progress: (_found, swept) => { reports.push({ calls: api.pins.mock.calls.length, swept }); } },
    () => collector.collect(system));
    const quarter = { south: .005, north: .01, west: .005, east: .01 };
    expect(api.pins.mock.calls[0][0]).toEqual(quarter);
    expect(reports[0]).toEqual({ calls: 1, swept: [quarter] });
    // The capped view is still read, for the pins a narrower view leaves out.
    expect(api.pins.mock.calls.map(([b]) => b.north - b.south)).toContain(.01);
    expect(api.pins).toHaveBeenCalledTimes(5);
    expect(result.vehicles).toHaveLength(204);
  });
  describe('plans kept across a restart', () => {
    const capped = () => ({ pins: vi.fn(async (b: typeof system.bounds) => b.north - b.south === .01
      ? map(...Array.from({ length: 200 }, (_, i) => pin(String(i))))
      : map(pin(`${b.south}:${b.west}`, (b.south + b.north) / 2, (b.west + b.east) / 2))) });
    const focus = { south: .006, west: .006, north: .007, east: .007 };
    const quarter = { south: .005, north: .01, west: .005, east: .01 };
    /** The plans one cache saved, as its file holds them, after a sweep of the capped town. */
    async function savedFile() {
      const plans = new LimePlans();
      await new LimeMapCollector(capped(), undefined, plans).collect(system);
      return JSON.parse(JSON.stringify({ version: 1, savedAt: Date.now(), ...plans.saved() }));
    }
    async function sweepAfterRestart(plans: LimePlans, target = system) {
      const api = capped(), reports: number[] = [];
      await withinCollection({ urgent: () => true, focus: () => focus, progress: () => { reports.push(api.pins.mock.calls.length); } },
        () => new LimeMapCollector(api, undefined, plans).collect(target));
      return { first: api.pins.mock.calls[0][0], calls: api.pins.mock.calls.length, firstReport: reports[0] };
    }

    it('starts the first sweep after a restart at the finished view where people look, as the plan taken back says', async () => {
      const plans = new LimePlans();
      plans.restore(await savedFile(), Date.now());
      expect(await sweepAfterRestart(plans)).toEqual({ first: quarter, calls: 5, firstReport: 1 });
      // Without it, the sweep reads the capped town first, then the quarter: its first scooters come two calls in.
      expect(await sweepAfterRestart(new LimePlans())).toEqual({ first: system.bounds, calls: 5, firstReport: 2 });
    });

    it('drops a plan whose views at the top are no longer its group\'s, one too old and one it cannot read', async () => {
      const file = await savedFile();
      // The catalogue changed the town's views meanwhile.
      const moved = new LimePlans();
      moved.restore(file, Date.now());
      const halved = { ...system, limeMapTiles: [{ south: 0, north: .01, west: 0, east: .005 }, { south: 0, north: .01, west: .005, east: .01 }] };
      expect((await sweepAfterRestart(moved, halved)).first).toEqual(halved.limeMapTiles[1]);
      const old = new LimePlans();
      const key = limePlanKey(system.id, false);
      old.restore(file, file.plans[key].at + LIME_PLAN_MAX_AGE_MS + 1);
      expect(old.saved()).toEqual({ plans: {} });
      const broken = new LimePlans();
      broken.restore({ plans: { [key]: { ...file.plans[key], cells: [[0, 0, 0, .01, 0, 0]] } } }, Date.now());
      expect(broken.saved()).toEqual({ plans: {} });
      // A plan taken back and not used yet is saved again, with when it was last used.
      const kept = new LimePlans();
      kept.restore(file, Date.now());
      expect(kept.saved()).toEqual({ plans: file.plans });
    });
  });
  it('reads a registered market\'s own polygons by its region and town', async () => {
    const api = { pins: vi.fn(async () => map()) };
    const registered = { ...system, limeAppRegion: 'E7CO5RS5CDCVW', city: 'Deva', limeServiceAreas: undefined,
      limeMapTiles: [{ south: 45.87, north: 45.88, west: 22.89, east: 22.9 }] };
    await expect(new LimeMapCollector(api).collect(registered)).resolves.toMatchObject({ vehicles: [] });
    // Another town of the same region has polygons of its own, not Deva's.
    await expect(new LimeMapCollector(api).collect({ ...registered, city: 'Hunedoara' })).rejects.toThrow('verified service outlines');
  });
  it('drops pins in a town Lime does not serve, and keeps those in a town its market takes in', async () => {
    const market = (id: string, city: string, limeAppRegion: string, tile: MapBounds) => ({ ...system, id, country: 'US' as const,
      city, limeAppRegion, limeServiceAreas: undefined, bounds: tile, limeMapTiles: [tile] });
    const collected = (target: RegionalScooterSystem, ...pins: unknown[]) => new LimeMapCollector({ pins: vi.fn(async () => map(...pins)) })
      .collect(target).then(({ vehicles }) => vehicles.map(v => v.vehicle_id!.split(':')[1]));
    // Lime's Los Angeles zone covers Culver City, where the City's only operator is Bird.
    await expect(collected(market('lime_test_la', 'Los Angeles', LOS_ANGELES, { south: 34, north: 34.05, west: -118.43, east: -118.36 }),
      pin('culver-city', 34.0211, -118.3965), pin('palms', 34.0284, -118.4077))).resolves.toEqual(['palms']);
    await expect(collected(market('lime_test_slc', 'Salt Lake City', SALT_LAKE_CITY, { south: 40.7, north: 40.74, west: -111.92, east: -111.86 }),
      pin('south-salt-lake', 40.7188, -111.8883))).resolves.toEqual(['south-salt-lake']);
  });
  it('uses a capped nearest set only when its radius covers every cell corner with a margin', () => {
    const near = parseLimePins(map(...Array.from({ length: 200 }, (_, i) => pin(String(i)))));
    expect(limeCellCovered(near, system.bounds)).toBe(false);
    const distant = parseLimePins(map(...Array.from({ length: 200 }, (_, i) => pin(String(i), .02, .02))));
    expect(limeCellCovered(distant, system.bounds)).toBe(true);
    expect(limeCellCovered({ count: 200, vehicles: distant.vehicles.slice(1) }, system.bounds)).toBe(false);
    expect(limeCellCovered(parseLimePins(map()), system.bounds)).toBe(true);
  });
  it('counts e-bikes toward the cap as Lime does, and takes no capped view with a kind it leaves out as covered', () => {
    // As central London's view of 30 November 2026: 189 e-bikes and 11 scooters, the nearest 200.
    const mixed = (lat: number, lng: number, last = 'scooter') => map(...Array.from({ length: 200 }, (_, i) =>
      pin(String(i), lat, lng, { type: i < 189 ? 'electric' : i < 199 ? 'scooter' : last })));
    expect(limeCellCovered(parseLimePins(mixed(.02, .02)), system.bounds)).toBe(true);
    expect(limeCellCovered(parseLimePins(mixed(.005, .005)), system.bounds)).toBe(false);
    // A moped among them is not kept, so the 200 pins' radius says nothing of what was left out.
    expect(limeCellCovered(parseLimePins(mixed(.02, .02, 'moped')), system.bounds)).toBe(false);
    // Under the cap, every pin of the view is in it, whatever its kind.
    expect(limeCellCovered(parseLimePins(map(pin('m', .005, .005, { type: 'moped' }), pin('e', .005, .005, { type: 'electric' }))), system.bounds)).toBe(true);
  });
  it('splits a view that e-bikes take past the cap, publishes both kinds of its quarters, and reads the same plan again', async () => {
    const api = { pins: vi.fn(async (b: typeof system.bounds) => {
      const lat = (b.south + b.north) / 2, lng = (b.west + b.east) / 2;
      // The town's view answers 200 near its middle, 189 of them e-bikes; each quarter fewer, one e-bike and one scooter.
      if (b.north - b.south === .01) return map(...Array.from({ length: 200 }, (_, i) => pin(`t${i}`, lat, lng, i < 189 ? { type: 'electric' } : {})));
      return map(pin(`e:${b.south}:${b.west}`, lat, lng, { type: 'electric', battery_percentage: 40 }), pin(`s:${b.south}:${b.west}`, lat, lng));
    }) };
    const collector = new LimeMapCollector(api);
    const first = await collector.collect(system);
    expect(api.pins).toHaveBeenCalledTimes(5);
    expect(first.vehicles).toHaveLength(208);
    expect(first.vehicles.filter(v => v.vehicle_type === 'ebike')).toHaveLength(193);
    expect(first.vehicles.filter(v => !v.vehicle_type)).toHaveLength(15);
    expect(first.vehicles).toContainEqual({ provider: 'lime', vehicle_id: 'lime_cz_test:e:0:0', lat: .0025, lng: .0025, battery: 40,
      range_m: null, deep_link: null, distance_m: null, vehicle_type: 'ebike' });
    const second = await collector.collect(system);
    expect(api.pins).toHaveBeenCalledTimes(10);
    expect(second.vehicles).toHaveLength(208);
  });
  it('keeps the e-bikes alone of a region of e-bikes alone, as Barcelona\'s, and splits its views by the pins of both kinds', async () => {
    const bikesOnly = { ...system, id: 'lime_es_app_barcelona_000', bikesOnly: true as const };
    const api = { pins: vi.fn(async (b: typeof system.bounds) => {
      const lat = (b.south + b.north) / 2, lng = (b.west + b.east) / 2;
      // The view is capped by its 199 e-bikes and one scooter, which Lime would not show there: the quarters are read.
      if (b.north - b.south === .01) return map(...Array.from({ length: 200 }, (_, i) => pin(`t${i}`, lat, lng, i < 199 ? { type: 'electric' } : {})));
      return map(pin(`e:${b.south}:${b.west}`, lat, lng, { type: 'electric' }), pin(`p:${b.south}:${b.west}`, lat, lng, { type: 'manual' }),
        pin(`s:${b.south}:${b.west}`, lat, lng));
    }) };
    const { vehicles } = await new LimeMapCollector(api).collect(bikesOnly);
    expect(api.pins).toHaveBeenCalledTimes(5);
    expect(vehicles).toHaveLength(199 + 4 + 4);
    expect(vehicles.every(v => v.vehicle_type === 'ebike' || v.vehicle_type === 'bike')).toBe(true);
    expect(vehicles.filter(v => v.vehicle_type === 'bike')).toHaveLength(4);
  });
  it('gives a sweep time for all its calls at one account\'s pace, as an idle sweep goes, with half as much again', () => {
    // Twelve calls a minute: a call every five seconds.
    expect(LIME_SWEEP_MAX_MS).toBeGreaterThanOrEqual(256 * 5_000 * 1.5);
  });
  it('fails a capped result at the request/depth limit and does not replace the previous plan after failure', async () => {
    const api = { pins: vi.fn(async () => map(...Array.from({ length: 200 }, (_, i) => pin(String(i))))) };
    const limited = new LimeMapCollector(api, { requests: 1, depth: 9, milliseconds: 1000 });
    await expect(limited.collect(system)).rejects.toThrow('completeness budget');
    const shallow = new LimeMapCollector(api, { requests: 10, depth: 0, milliseconds: 1000 });
    await expect(shallow.collect(system)).rejects.toThrow('subdivision limit');
    api.pins.mockResolvedValue(map());
    await expect(limited.collect(system)).resolves.toMatchObject({ vehicles: [], stale: false });
  });
  it('clips nearby out-of-bounds pins, counts them toward the cap, and rejects a failed child', async () => {
    const api = { pins: vi.fn(async () => map(pin('wrong', 2, 2))) };
    const collector = new LimeMapCollector(api);
    await expect(collector.collect(system)).resolves.toMatchObject({ vehicles: [] });
    const cappedOutside = new LimeMapCollector({ pins: async () => map(...Array.from({ length: 200 }, (_, i) => pin(String(i), 2, 2))) },
      { requests: 1, depth: 9, milliseconds: 1000 });
    await expect(cappedOutside.collect(system)).resolves.toMatchObject({ vehicles: [] });
    let calls = 0;
    api.pins.mockImplementation(async () => {
      calls++;
      if (calls === 1) return map(...Array.from({ length: 200 }, (_, i) => pin(String(i))));
      if (calls === 3) throw new Error('Provider failed');
      return map(pin());
    });
    await expect(collector.collect(system)).rejects.toThrow('Provider failed');
  });
});
