import { mkdtemp, readFile, readdir, rm, stat } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, describe, expect, it, vi } from 'vitest';
import { independentCollectableFeeds } from '../src/lib/scooterFeeds';
import { spotShownTo, type KeptSpot } from '../src/lib/parking';
import { REGIONAL_SCOOTER_SYSTEMS } from '../src/lib/regionalScooterSystems';
import type { VehicleKind } from '../src/lib/vehicleKinds';
import { haversineM } from '../src/lib/geo';
import { idPhase } from './feedScheduler';
import { collectLuupRegion, countLuupPorts, LuupClient, luupMapQuery, parseLuupPorts, sharedPortRead, withLuupAppCollectors } from './luupApp';

const directories: string[] = [];
afterEach(async () => { await Promise.all(directories.splice(0).map(path => rm(path, { recursive: true, force: true }))); });
const region = REGIONAL_SCOOTER_SYSTEMS.find(s => s.id === 'luup_jp_shibuya')!;
const now = Date.parse('2026-10-24T03:00:00Z'); // Noon in Japan, Saturday.
const token = (expiry: number, audience = 'luup-prod', suffix = 'test') =>
  `e30.${Buffer.from(JSON.stringify({ exp: expiry / 1000, aud: audience })).toString('base64url')}.${suffix}`;
const port = (id = '1', changes: Record<string, unknown> = {}) => ({ portId: id, cityId: 'shibuya',
  location: { latitude: 35.6595, longitude: 139.7005 }, isAvailable: true, availableKickboardCount: 2,
  availableCycleCount: 0, availableSeatboardCount: 3, openAt: null, closeAt: null, ...changes });

async function fixture() {
  const directory = await mkdtemp(join(tmpdir(), 'luup-client-'));
  directories.push(directory);
  const sessionPath = join(directory, 'luup-session.json');
  const fetch = vi.fn<typeof globalThis.fetch>();
  let clock = now;
  const options = { apiKey: 'private-test-key', refreshToken: 'private-test-refresh', sessionPath, fetch,
    now: () => clock, intervalMs: 0, timeoutMs: 25 };
  const session = (refresh = options.refreshToken, audience = 'luup-prod') => Response.json({
    id_token: token(clock + 3_600_000, audience), refresh_token: refresh, expires_in: '3600', token_type: 'Bearer',
  });
  return { directory, sessionPath, fetch, options, session, client: new LuupClient(options), advance: (ms: number) => { clock += ms; } };
}

describe('LUUP station counts', () => {
  it('covers every city corner within the API radius limit', () => {
    const regions = REGIONAL_SCOOTER_SYSTEMS.filter(s => s.luupAppCities);
    expect(regions).toHaveLength(19);
    for (const system of regions) {
      const query = luupMapQuery(system.bounds);
      const radius = Number(query.get('radiusInMeter'));
      expect(radius).toBeLessThanOrEqual(100_000);
      for (const lat of [system.bounds.south, system.bounds.north]) for (const lng of [system.bounds.west, system.bounds.east]) {
        expect(haversineM(Number(query.get('lat')), Number(query.get('lng')), lat, lng)).toBeLessThan(radius);
      }
    }
    expect(() => luupMapQuery({ south: 24, north: 46, west: 122, east: 146 })).toThrow('budget');
    expect(() => luupMapQuery({ ...region.bounds, west: NaN })).toThrow('bounds');
  });

  it('keeps only standing scooters at open ports in the requested regions and bounds', () => {
    const vehicles = parseLuupPorts([port(), port('2', { cityId: 'tokyo-east', availableKickboardCount: 1 }),
      port('3', { cityId: 'osaka' }), port('4', { isAvailable: false }),
      port('5', { location: { latitude: 34.68, longitude: 135.5 } })], region, now);
    expect(vehicles).toHaveLength(3);
    expect(vehicles.map(v => v.vehicle_id)).toEqual([
      'luup_jp_shibuya:station:1:1', 'luup_jp_shibuya:station:1:2', 'luup_jp_shibuya:station:2:1',
    ]);
    expect(vehicles.every(v => v.provider === 'luup' && v.battery === null && v.range_m === null && v.deep_link === null)).toBe(true);
  });

  it('gives a port\'s e-bikes as bikes, at its point and with ids of their own', () => {
    const vehicles = parseLuupPorts([port('1', { availableCycleCount: 2 }), port('2', { availableKickboardCount: 0, availableCycleCount: 1 }),
      port('3', { availableCycleCount: 4, isAvailable: false })], region, now);
    expect(vehicles.map(({ vehicle_id, vehicle_type }) => [vehicle_id, vehicle_type])).toEqual([
      ['luup_jp_shibuya:station:1:1', undefined], ['luup_jp_shibuya:station:1:2', undefined],
      ['luup_jp_shibuya:station:1:ebike:1', 'ebike'], ['luup_jp_shibuya:station:1:ebike:2', 'ebike'],
      ['luup_jp_shibuya:station:2:ebike:1', 'ebike'],
    ]);
    // What the reply says of its e-bikes never takes the scooters off the map.
    for (const count of [undefined, null, -1, 1.5, 501, '3']) {
      expect(parseLuupPorts([port('1', { availableCycleCount: count })], region, now)).toHaveLength(2);
    }
  });

  it.each([
    // Three ports of LUUP's eastern region that a line drawn along the Arakawa left out, and one at Nishiarai Station.
    ['tokyo-east', '906800205', 35.761785, 139.8098016, 1500], ['tokyo-east', '906800163', 35.7618944, 139.76907, 1500],
    ['tokyo-east', '906800235', 35.7778579, 139.7629446, 1500], ['tokyo-east', 'nishiarai', 35.7774, 139.7903, 1500],
    // One of its main region at Kita-Senju Station, and at Nishiarai's place.
    ['shibuya', 'kita-senju', 35.7497, 139.8049, 2500], ['shibuya', 'far-bank', 35.7774, 139.7903, 2500],
  ])("prices the vehicles of a port of %s (%s) as LUUP's region does, wherever it stands", (cityId, id, latitude, longitude, minute) => {
    const vehicles = parseLuupPorts([port(id, { cityId, location: { latitude, longitude }, availableKickboardCount: 1, availableCycleCount: 1 })],
      region, Date.parse('2026-12-27T03:00:00Z'));
    expect(vehicles.map(({ vehicle_type, pricing }) => [vehicle_type, pricing?.unlock_fee_minor_units, pricing?.minute_fee_minor_units]))
      .toEqual([[undefined, 5000, minute], ['ebike', 5000, minute]]);
  });

  it('deduplicates ports, keeps stable ordinal ids when counts fall, and supports large real ports', () => {
    expect(parseLuupPorts([port(), port()], region, now)).toHaveLength(2);
    const smaller = parseLuupPorts([port('1', { availableKickboardCount: 1 })], region, now);
    expect(smaller[0].vehicle_id).toBe(parseLuupPorts([port()], region, now)[0].vehicle_id);
    expect(parseLuupPorts([port('1', { availableKickboardCount: 84 })], region, now)).toHaveLength(84);
    expect(parseLuupPorts([port(), port('1', { isAvailable: false })], region, now)).toEqual([]);
  });

  it('honors local port hours, midnight closings and conservative holiday schedules', () => {
    const hours = { openAt: { Sat: '09:00', Hol: '10:00' }, closeAt: { Sat: '18:00', Hol: '17:00' } };
    expect(parseLuupPorts([port('1', hours)], region, now)).toHaveLength(2);
    expect(parseLuupPorts([port('1', hours)], region, Date.parse('2026-10-24T08:30:00Z'))).toEqual([]);
    expect(parseLuupPorts([port('1', { openAt: { Sat: '09:00' }, closeAt: { Sat: '00:00' } })], region, now)).toHaveLength(2);
    expect(parseLuupPorts([port('1', { openAt: { Sat: '22:00' }, closeAt: { Sat: '04:00' } })], region, now)).toEqual([]);
  });

  it('rejects malformed status instead of treating it as an empty successful map', () => {
    for (const payload of [{ error: 'Unauthorized' }, [port('1', { availableKickboardCount: -1 })],
      [port('1', { availableKickboardCount: 1.5 })], [port('1', { availableKickboardCount: 501 })],
      [port('1', { isAvailable: undefined })], [port('1', { location: { latitude: NaN, longitude: 139 } })],
      [port('1', { openAt: {}, closeAt: { Sat: '18:00' } }) , port('2', { openAt: 'bad', closeAt: {} })]]) {
      expect(() => parseLuupPorts(payload, region, now)).toThrow('Invalid LUUP');
    }
    expect(parseLuupPorts([], region, now)).toEqual([]);
  });

  const spotsFor = (kinds: VehicleKind[], locations: KeptSpot[]) =>
    locations.filter(spot => spotShownTo(new Set(kinds), spot)).map(location => location.id.split(':')[1]);

  it('gives a sign to the ports a ride may end at, on each map that draws no vehicle there', async () => {
    const free = { availableKickboardCount: 0, locatableDeviceCategories: ['cycle', 'kickboard', 'seatboard'], returnableDeviceCount: 3 };
    const scooter = { availableKickboardCount: 1 }, ebike = { availableCycleCount: 1 };
    const payload = [port('empty', free), port('scooter', { ...free, ...scooter }), port('ebike', { ...free, ...ebike }), port('both', { ...free, ...scooter, ...ebike }),
      port('takes-bikes', { ...free, locatableDeviceCategories: ['cycle'] }), port('takes-bikes-has-one', { ...free, ...ebike, locatableDeviceCategories: ['cycle'] }),
      port('takes-scooters', { ...free, locatableDeviceCategories: ['kickboard'] }), port('takes-scooters-by-note', { ...free, detail: '建物右側 キックボード専用ポート' }),
      port('full', { ...free, returnableDeviceCount: 0 })];
    const { parking } = await collectLuupRegion(region, async () => ({ observedAt: now, payload }));
    expect(spotsFor(['scooter'], parking!.locations)).toEqual(['empty', 'ebike', 'takes-scooters', 'takes-scooters-by-note']);
    expect(spotsFor(['bike'], parking!.locations)).toEqual(['empty', 'scooter', 'takes-bikes']);
    expect(spotsFor(['scooter', 'bike'], parking!.locations)).toEqual(['empty', 'takes-bikes', 'takes-scooters', 'takes-scooters-by-note']);
  });

  it('shows as parking spots the open ports that take scooters, have a free place and no scooter', async () => {
    const free = { availableKickboardCount: 0, locatableDeviceCategories: ['cycle', 'kickboard', 'seatboard'], returnableDeviceCount: 3 };
    const label = (text: string) => ({ labels: [{ label: text }] }), hours = '利用可能時間：7:00 - 27:00';
    const payload = [port('1', { ...free, name: '渋谷駅前' }), port('full', { ...free, returnableDeviceCount: 0 }), port('off', { ...free, isAvailable: false }),
      port('closed', { ...free, openAt: { Sat: '13:00' }, closeAt: { Sat: '20:00' } }), port('elsewhere', { ...free, cityId: 'osaka' }),
      port('unsaid', { ...free, returnableDeviceCount: undefined }), port('scooters', { ...free, availableKickboardCount: 2 }),
      port('bikes', { ...free, locatableDeviceCategories: ['cycle'] }), port('kinds-unsaid', { ...free, locatableDeviceCategories: undefined }),
      port('hours-in-words', { ...free, ...label(hours) }), port('open', { ...free, ...label(hours), openAt: { Sat: '07:00' }, closeAt: { Sat: '24:00' } }),
      port('residents', { ...free, ...label('このポートは本マンション居住者のみご利用可能です') }), port('no-returns', { ...free, ...label('返却不可') }),
      port('winter', { ...free, ...label('札幌エリアは冬季休業中です（2027年4月初旬以降に再開予定）') }),
      port('discount', { ...free, ...label('ここから出発して他のポートへ返すと10%OFF') }), port('students', { ...free, ...label('学生限定！50%OFF') }),
      port('bikes-by-note', { ...free, detail: '【自転車専用ポート】Ａ3出入口南側' }),
      port('new-year', { ...free, detail: '【毎年年始1/1-2はポート営業停止となります】' }), port('beside', { ...free, detail: '建物入口右側　住民専用ゴミ置き場横' })];
    const { vehicles, parking } = await collectLuupRegion(region, async () => ({ observedAt: now, payload }));
    expect(parking).toMatchObject({ observedAt: now, stale: false });
    expect(parking!.locations[0]).toEqual({ id: 'luup_jp_shibuya:1', provider: 'luup', name: '渋谷駅前', lat: 35.6595, lng: 139.7005, mandatory: true });
    expect(spotsFor(['scooter'], parking!.locations)).toEqual(['1', 'unsaid', 'open', 'discount', 'students', 'beside']);
    expect(spotsFor(['bike'], parking!.locations)).toEqual(['1', 'unsaid', 'scooters', 'bikes', 'open', 'discount', 'students', 'bikes-by-note', 'beside']);
    expect(vehicles.map(vehicle => vehicle.vehicle_id?.split(':')[2])).toEqual(['scooters', 'scooters']);
  });

  it('leaves out the scooters of a port for the residents of a building', () => {
    const labelled = (label: string) => parseLuupPorts([port('1', { labels: [{ label }] })], region, now).length;
    expect(labelled('このポートは本マンション居住者のみご利用可能です')).toBe(0);
    expect(labelled('敷地内走行禁止')).toBe(2);
    expect(labelled('返却不可')).toBe(2);
    expect(labelled('会員限定キャンペーン 25%OFF')).toBe(2);
    const noted = (detail: string) => parseLuupPorts([port('1', { detail })], region, now).length;
    expect(noted('パークホームズ浜松町居住者専用ポート駐輪場スペース')).toBe(0);
    expect(noted('マンション敷地内　住居者専用駐輪場の横')).toBe(2);
  });

  it('counts a city\'s ports in the log once a day', () => {
    const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
    const counted = new Map<string, number>();
    const shut = { openAt: { Sat: '13:00' }, closeAt: { Sat: '20:00' } }, both = { locatableDeviceCategories: ['kickboard', 'cycle'] };
    const ports = [port('1', { ...both, returnableDeviceCount: 3, availableCycleCount: 3, detail: '専用駐車場の裏です' }),
      port('2', { ...both, returnableDeviceCount: 0, availableKickboardCount: 0, detail: '会員専用ポート' }),
      port('3', { ...shut, returnableDeviceCount: 0, labels: [{ label: '工事中' }, { label: '利用可能時間：13:00 - 20:00' }] }),
      port('4', { isAvailable: false, locatableDeviceCategories: ['cycle'], labels: [{ label: '利用可能時間：9:00 - 25:00' }] }), port('5', { cityId: 'osaka' })];
    for (const at of [now, now + 3_600_000, now + 24 * 3_600_000]) countLuupPorts(ports, region, at, 7, counted);
    const said = log.mock.calls.map(([line]) => JSON.parse(line as string)).filter(({ event }) => event === 'luup_ports');
    expect(said).toHaveLength(2);
    expect(said[0]).toEqual({ event: 'luup_ports', system: region.id,
      ports: 4, spots: 7, off: 1, closed: 1, hoursInWords: 1, full: 2, unsaid: 1, scooters: 2, bikes: 3,
      takes: { 'cycle+kickboard': { ports: 2, scooter: 1 }, unsaid: { ports: 1, scooter: 1 }, cycle: { ports: 1, scooter: 1 } },
      labels: { 工事中: 1 }, notes: { 会員専用ポート: 1 } });
    log.mockRestore();
  });

  it('wires private collectors without exposing credentials or attempting GBFS discovery', async () => {
    const feeds = independentCollectableFeeds();
    const configured = withLuupAppCollectors(feeds, REGIONAL_SCOOTER_SYSTEMS);
    expect(configured.find(f => f.id === 'publibike')).toBe(feeds.find(f => f.id === 'publibike'));
    const luup = configured.find(f => f.id === `japan:${region.id}`)!;
    expect(luup.zoneSource).toBeUndefined();
    expect(luup.collect).not.toBe(feeds.find(f => f.id === luup.id)!.collect);
    const snapshot = await collectLuupRegion(region, async () => ({ observedAt: now, payload: [port()] }));
    expect(snapshot).toMatchObject({ stale: false, vehicles: expect.any(Array), observedAt: now });
    expect(snapshot.vehicles).toHaveLength(2);
  });

  it('reads Tokyo, Kawasaki and Yokohama as one circle, due together, and shares it out by city', async () => {
    const ids = ['luup_jp_shibuya', 'luup_jp_kawasaki', 'luup_jp_yokohama'];
    const configured = withLuupAppCollectors(independentCollectableFeeds(), REGIONAL_SCOOTER_SYSTEMS);
    expect(ids.map(id => configured.find(f => f.id === `japan:${id}`)!.idlePhase)).toEqual(ids.map(() => idPhase('japan:luup_jp_shibuya')));
    expect(configured.find(f => f.id === 'japan:luup_jp_osaka')!.idlePhase).toBeUndefined();
    const systems = ids.map(id => REGIONAL_SCOOTER_SYSTEMS.find(s => s.id === id)!);
    const union = { south: Math.min(...systems.map(s => s.bounds.south)), north: Math.max(...systems.map(s => s.bounds.north)),
      west: Math.min(...systems.map(s => s.bounds.west)), east: Math.max(...systems.map(s => s.bounds.east)) };
    expect(Number(luupMapQuery(union).get('radiusInMeter'))).toBeLessThan(50_000);
    const ports = vi.fn(async () => [port('1'), port('2', { cityId: 'kawasaki', location: { latitude: 35.531, longitude: 139.697 } }),
      port('3', { cityId: 'yokohama', location: { latitude: 35.466, longitude: 139.622 }, availableKickboardCount: 3 })]);
    const read = sharedPortRead(union, { ports });
    const counts = await Promise.all(systems.map(async system => (await collectLuupRegion(system, read)).vehicles.length));
    expect(counts).toEqual([2, 2, 3]);
    expect(ports).toHaveBeenCalledTimes(1);
    expect(ports).toHaveBeenCalledWith(union);
  });

  it('shares a read with collections while it runs or just after, and reads again later or after a failure', async () => {
    let clock = now;
    const replies: ((value: unknown) => void)[] = [];
    const ports = vi.fn(() => new Promise<unknown>((resolve, reject) => {
      replies.push(value => value instanceof Error ? reject(value) : resolve(value));
    }));
    const read = sharedPortRead(region.bounds, { ports }, () => clock);
    const first = read(), joined = read();
    clock += 30_000;
    replies[0]([port()]);
    expect(await joined).toEqual({ observedAt: now + 30_000, payload: [port()] });
    clock += 9_999;
    expect(await read()).toBe(await first);
    clock += 1;
    const later = read();
    expect(ports).toHaveBeenCalledTimes(2);
    replies[1](new Error('LUUP request failed or timed out'));
    await expect(later).rejects.toThrow('timed out');
    const retried = read();
    expect(ports).toHaveBeenCalledTimes(3);
    replies[2]([]);
    expect(await retried).toEqual({ observedAt: clock, payload: [] });
  });
});

describe('LUUP private session and transport', () => {
  it('renews once for concurrent readers, caches access tokens and reuses a persisted rotation after restart', async () => {
    const f = await fixture();
    f.fetch.mockImplementation(async url => String(url).startsWith('https://securetoken.') ? f.session('rotated-refresh') : Response.json([]));
    await Promise.all([f.client.ports(region.bounds), f.client.ports(region.bounds)]);
    expect(f.fetch).toHaveBeenCalledTimes(3);
    expect((await stat(f.sessionPath)).mode & 0o777).toBe(0o600);
    expect(JSON.parse(await readFile(f.sessionPath, 'utf8')).refreshToken).toBe('rotated-refresh');
    expect(await readdir(join(f.directory, 'tmp'))).toEqual([]);
    await new LuupClient(f.options).ports(region.bounds);
    expect(new URLSearchParams(String(f.fetch.mock.calls[3][1]?.body)).get('refresh_token')).toBe('rotated-refresh');
    f.advance(3_600_000);
    await f.client.ports(region.bounds);
    expect(f.fetch).toHaveBeenCalledTimes(7);
    const replaced = new LuupClient({ ...f.options, refreshToken: 'replacement-login' });
    await replaced.ports(region.bounds);
    expect(new URLSearchParams(String(f.fetch.mock.calls[7][1]?.body)).get('refresh_token')).toBe('replacement-login');
  });

  it('renews a rejected ID token once and backs off on repeated 403s', async () => {
    const f = await fixture();
    f.fetch.mockImplementation(async url => String(url).startsWith('https://securetoken.') ? f.session() : new Response(null, { status: 403 }));
    await expect(f.client.ports(region.bounds)).rejects.toThrow('LUUP port reader HTTP 403');
    expect(f.fetch).toHaveBeenCalledTimes(4);
    await expect(f.client.ports(region.bounds)).rejects.toThrow('temporarily unavailable');
    expect(f.fetch).toHaveBeenCalledTimes(4);
  });

  it('does not leak upstream bodies, keys, tokens or fetch errors and retries only after the cooldown', async () => {
    const f = await fixture();
    f.fetch.mockResolvedValue(Response.json({ error: f.options.refreshToken }, { status: 400 }));
    await expect(f.client.ports(region.bounds)).rejects.toThrow('LUUP session HTTP 400');
    await expect(f.client.ports(region.bounds)).rejects.toThrow('temporarily unavailable');
    expect(f.fetch).toHaveBeenCalledTimes(1);
    f.advance(60_000);
    f.fetch.mockRejectedValue(new Error(`request contained ${f.options.apiKey}`));
    await expect(f.client.ports(region.bounds)).rejects.toThrow('LUUP request failed or timed out');
  });

  it('rejects missing credentials, expired tokens, wrong-project tokens and invalid auth responses', async () => {
    const f = await fixture();
    await expect(new LuupClient({ ...f.options, refreshToken: '' }).ports(region.bounds)).rejects.toThrow('credentials');
    expect(f.fetch).not.toHaveBeenCalled();
    for (const data of [{ id_token: token(now - 1), refresh_token: 'test', expires_in: '3600', token_type: 'Bearer' },
      { id_token: token(now + 3_600_000, 'other-project'), refresh_token: 'test', expires_in: '3600', token_type: 'Bearer' },
      { error: 'Unauthorized' }]) {
      f.fetch.mockResolvedValue(Response.json(data));
      await expect(new LuupClient(f.options).ports(region.bounds)).rejects.toThrow('session response is invalid');
    }
  });

  it('shares rate-limit backoff between city readers and refuses redirects', async () => {
    const f = await fixture();
    f.fetch.mockImplementation(async url => String(url).startsWith('https://securetoken.') ? f.session() :
      new Response(null, { status: 429, headers: { 'Retry-After': '120' } }));
    await expect(f.client.ports(region.bounds)).rejects.toThrow('HTTP 429');
    await expect(f.client.ports(region.bounds)).rejects.toThrow('rate limited');
    expect(f.fetch).toHaveBeenCalledTimes(2);
    expect(f.fetch.mock.calls.every(([, init]) => init?.redirect === 'error' && init.signal instanceof AbortSignal)).toBe(true);
    f.advance(120_000);
    f.fetch.mockResolvedValue(Response.json([]));
    await expect(f.client.ports(region.bounds)).resolves.toEqual([]);
  });

  it('gives a port read longer than a renewal before it times out', async () => {
    const f = await fixture();
    const slow = (signal?: AbortSignal | null) => new Promise<Response>((resolve, reject) => {
      const timer = setTimeout(() => resolve(Response.json([port()])), 60);
      signal?.addEventListener('abort', () => { clearTimeout(timer); reject(signal.reason); });
    });
    f.fetch.mockImplementation(async (url, init) => String(url).startsWith('https://securetoken.') ? f.session() : slow(init?.signal));
    await expect(new LuupClient({ ...f.options, readTimeoutMs: 1000 }).ports(region.bounds)).resolves.toHaveLength(1);
    await expect(new LuupClient({ ...f.options, readTimeoutMs: 30 }).ports(region.bounds)).rejects.toThrow('LUUP request failed or timed out');
  });

  it('bounds response bodies and sanitizes malformed JSON', async () => {
    const f = await fixture();
    f.fetch.mockImplementation(async url => String(url).startsWith('https://securetoken.') ? f.session() : new Response('not json'));
    await expect(f.client.ports(region.bounds)).rejects.toThrow('LUUP returned invalid JSON');
    f.fetch.mockResolvedValue(new Response(new ReadableStream({ start(controller) {
      controller.enqueue(new Uint8Array(64 * 1024 * 1024 + 1)); controller.close();
    } })));
    await expect(f.client.ports(region.bounds)).rejects.toThrow('LUUP response exceeds the size limit');
  });
});
