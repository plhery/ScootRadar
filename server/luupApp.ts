import { createHash, randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { feedFields } from '../src/lib/feedFields';
import { boundsContainPoint, haversineM } from '../src/lib/geo';
import { withListedPricing } from '../src/lib/listedPrices';
import { spotShownTo, stationName, type KeptSpot } from '../src/lib/parking';
import type { RegionalScooterSystem } from '../src/lib/regionalScooterSystems';
import type { CollectableScooterFeed, SourceVehicles } from '../src/lib/scooterFeeds';
import type { MapBounds, Vehicle } from '../src/lib/types';
import { SCOOTERS_ONLY, VEHICLE_KINDS, type VehicleKind } from '../src/lib/vehicleKinds';
import { idPhase } from './feedScheduler';
import { Pacer } from './sweeps';

const ORIGIN = 'https://asia-northeast1-luup-prod.cloudfunctions.net';
const RETRY_MS = 60_000;
// Tokyo's port read, the whole city in one circle, takes 25 to 30 s from Netcup: in the three hours to 04:30
// Japan time on 30 October 2026, 21 of its 28 ran past a 30 s limit and Shibuya expired (SCOOTRADAR-CACHE-5Y).
const READ_TIMEOUT_MS = 90_000;
export const luupMapRequests = { status: 0, metadata: 0 };
const object = (value: unknown): Record<string, unknown> | undefined =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
const credential = (value: unknown): value is string => typeof value === 'string' &&
  value.length > 0 && value.length < 8192 && !/\s/.test(value);
interface Options { apiKey?: string; refreshToken?: string; sessionPath?: string; fetch?: typeof fetch;
  now?: () => number; intervalMs?: number; timeoutMs?: number; readTimeoutMs?: number }
interface Lease { token: string; expiresAt: number }

async function jsonBody(response: Response, maxBytes: number): Promise<unknown> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('LUUP returned an empty response');
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) throw new Error('LUUP response exceeds the size limit');
      chunks.push(value);
    }
  } catch {
    await reader.cancel().catch(() => undefined);
    throw new Error(size > maxBytes ? 'LUUP response exceeds the size limit' : 'LUUP response could not be read');
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new Error('LUUP returned invalid JSON'); }
}

/** Secrets enter through the cache's runtime environment; renewed tokens stay in its private volume. */
export class LuupClient {
  private readonly apiKey: string | undefined;
  private readonly seed: string | undefined;
  private readonly sessionPath: string;
  private readonly fetch: typeof fetch;
  private readonly now: () => number;
  private readonly pace: Pacer;
  private readonly timeoutMs: number;
  private readonly readTimeoutMs: number;
  private refreshToken?: string;
  private lease?: Lease;
  private renewing?: Promise<Lease>;
  private blockedUntil = 0;
  private retryAt = 0;

  constructor(options: Options = {}) {
    this.apiKey = options.apiKey ?? process.env.LUUP_FIREBASE_API_KEY;
    this.seed = options.refreshToken ?? process.env.LUUP_REFRESH_TOKEN;
    this.sessionPath = options.sessionPath ?? process.env.LUUP_SESSION_PATH ??
      join(dirname(process.env.SCOOTER_SNAPSHOT_PATH ?? '/data/scooters.json'), 'luup-session.json');
    this.fetch = options.fetch ?? fetch;
    this.now = options.now ?? Date.now;
    this.pace = new Pacer(options.intervalMs ?? 1000, this.now);
    this.timeoutMs = options.timeoutMs ?? 30_000;
    this.readTimeoutMs = options.readTimeoutMs ?? READ_TIMEOUT_MS;
  }

  private async savedToken(): Promise<string> {
    if (!credential(this.seed) || !credential(this.apiKey)) throw new Error('LUUP runtime credentials are missing or invalid');
    if (this.refreshToken) return this.refreshToken;
    let saved: Record<string, unknown> | undefined;
    try {
      const text = await readFile(this.sessionPath, 'utf8');
      if (text.length > 16_384) throw new Error();
      saved = object(JSON.parse(text));
    } catch (error) {
      if ((error as NodeJS.ErrnoException).code !== 'ENOENT') throw new Error('LUUP saved session is unreadable');
    }
    const seedHash = createHash('sha256').update(this.seed).digest('hex');
    if (saved?.seedHash === seedHash) {
      if (saved.version !== 1 || !credential(saved.refreshToken)) throw new Error('LUUP saved session is invalid');
      return this.refreshToken = saved.refreshToken;
    }
    // A replacement runtime secret supersedes a previous login's saved rotation.
    return this.refreshToken = this.seed;
  }

  private async save(token: string) {
    const directory = join(dirname(this.sessionPath), 'tmp');
    const temporary = join(directory, `luup-session-${randomUUID()}.json`);
    try {
      await mkdir(directory, { recursive: true, mode: 0o700 });
      await writeFile(temporary, JSON.stringify({ version: 1,
        seedHash: createHash('sha256').update(this.seed!).digest('hex'), refreshToken: token }), { mode: 0o600, flag: 'wx' });
      await rename(temporary, this.sessionPath);
    } catch { throw new Error('LUUP renewed credentials could not be saved'); }
    finally { await rm(temporary, { force: true }).catch(() => undefined); }
  }

  private async request(url: string, init: RequestInit, kind: 'status' | 'metadata', timeoutMs = this.timeoutMs) {
    if (this.now() < this.blockedUntil) throw new Error('LUUP is temporarily rate limited');
    await this.pace.turn();
    if (this.now() < this.blockedUntil) throw new Error('LUUP is temporarily rate limited');
    luupMapRequests[kind]++;
    let response: Response;
    try { response = await this.fetch(url, { ...init, redirect: 'error', signal: AbortSignal.timeout(timeoutMs) }); }
    catch { throw new Error('LUUP request failed or timed out'); }
    if (response.status === 429) {
      const retry = response.headers.get('retry-after');
      const delay = retry && /^\d+$/.test(retry) ? Number(retry) * 1000 : retry ? Date.parse(retry) - this.now() : RETRY_MS;
      this.blockedUntil = this.now() + Math.max(RETRY_MS, Math.min(3_600_000, delay || RETRY_MS));
    }
    return response;
  }

  private current(): Promise<Lease> {
    if (this.now() < this.retryAt) return Promise.reject(new Error('LUUP authentication is temporarily unavailable'));
    if (this.lease && this.now() < this.lease.expiresAt - 60_000) return Promise.resolve(this.lease);
    if (this.renewing) return this.renewing;
    this.renewing = (async () => {
      try {
        const token = await this.savedToken();
        const response = await this.request(`https://securetoken.googleapis.com/v1/token?key=${encodeURIComponent(this.apiKey!)}`,
          { method: 'POST', headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
            body: new URLSearchParams({ grant_type: 'refresh_token', refresh_token: token }) }, 'metadata');
        if (!response.ok) {
          await response.body?.cancel();
          throw new Error(`LUUP session HTTP ${response.status}`);
        }
        const data = object(await jsonBody(response, 32_768));
        let expiresAt: number;
        try {
          if (!credential(data?.id_token) || !credential(data.refresh_token) || data.token_type !== 'Bearer') throw new Error();
          const claims = JSON.parse(Buffer.from(data.id_token.split('.')[1], 'base64url').toString('utf8'));
          const lifetime = Number(data.expires_in);
          if (claims.aud !== 'luup-prod' || typeof claims.exp !== 'number' || !Number.isFinite(claims.exp) ||
            !Number.isFinite(lifetime) || lifetime <= 60) throw new Error();
          expiresAt = Math.min(claims.exp * 1000, this.now() + Math.min(lifetime, 3600) * 1000);
          if (expiresAt <= this.now() + 60_000) throw new Error();
        } catch { throw new Error('LUUP session response is invalid'); }
        if (data!.refresh_token !== token) await this.save(data!.refresh_token as string);
        this.refreshToken = data!.refresh_token as string;
        return this.lease = { token: data!.id_token as string, expiresAt };
      } catch (error) { this.retryAt = this.now() + RETRY_MS; throw error; }
      finally { this.renewing = undefined; }
    })();
    return this.renewing;
  }

  async ports(bounds: MapBounds): Promise<unknown> {
    const query = luupMapQuery(bounds);
    const url = `${ORIGIN}/mobileApiDBReader-ports/by-location?${query}`;
    let lease = await this.current();
    const read = () => this.request(url, { headers: { Authorization: `Bearer ${lease.token}` } }, 'status', this.readTimeoutMs);
    let response = await read();
    if (response.status === 401 || response.status === 403) {
      await response.body?.cancel();
      if (this.lease?.token === lease.token) this.lease = undefined;
      lease = await this.current();
      response = await read();
      if (response.status === 401 || response.status === 403) { this.lease = undefined; this.retryAt = this.now() + RETRY_MS; }
    }
    if (!response.ok) { await response.body?.cancel(); throw new Error(`LUUP port reader HTTP ${response.status}`); }
    // The Tokyo area's shared read is the largest, with room to spare.
    return jsonBody(response, 64 * 1024 * 1024);
  }
}

export function luupMapQuery(bounds: MapBounds) {
  const { south, north, west, east } = bounds;
  if (![south, north, west, east].every(Number.isFinite) || south >= north || west >= east ||
    south < 24 || north > 46 || west < 122 || east > 146) throw new Error('Invalid LUUP map bounds');
  const lat = (south + north) / 2, lng = (west + east) / 2;
  const radius = Math.ceil(Math.max(...[south, north].flatMap(a => [west, east].map(b => haversineM(lat, lng, a, b))))) + 100;
  if (radius > 100_000) throw new Error('LUUP map exceeds the collection budget');
  return new URLSearchParams({ lat: String(lat), lng: String(lng), radiusInMeter: String(radius) });
}

function portOpen(port: Record<string, unknown>, now: number): boolean {
  if (port.openAt == null && port.closeAt == null) return true;
  const opens = object(port.openAt), closes = object(port.closeAt);
  if (!opens || !closes) throw new Error('Invalid LUUP port hours');
  const local = new Date(now + 9 * 3_600_000);
  const day = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'][local.getUTCDay()];
  const minutes = local.getUTCHours() * 60 + local.getUTCMinutes();
  const allowed = (key: string) => {
    const start = opens[key], end = closes[key];
    if (start == null || end == null) return false;
    if (typeof start !== 'string' || typeof end !== 'string' ||
      !/^(?:[01]\d|2[0-3]):[0-5]\d$/.test(start) || !/^(?:(?:[01]\d|2[0-3]):[0-5]\d|24:00)$/.test(end)) {
      throw new Error('Invalid LUUP port hours');
    }
    const a = Number(start.slice(0, 2)) * 60 + Number(start.slice(3));
    let b = Number(end.slice(0, 2)) * 60 + Number(end.slice(3));
    if (b === 0) b = 1440;
    // Hide ambiguous overnight schedules until yesterday's/holiday rules are known.
    return a <= minutes && minutes < b;
  };
  // Without a holiday calendar, retain only the intersection of weekday and holiday hours.
  return allowed(day) && (opens.Hol == null && closes.Hol == null || allowed('Hol'));
}

interface Port { id: string; cityId: string; lat: number; lng: number; name: unknown; scooters: number; ebikes: number; takes: readonly VehicleKind[] }

const list = (value: unknown): unknown[] => Array.isArray(value) ? value : [];
const labelsOf = (port: Record<string, unknown>) => list(port.labels).map(label => String(object(label)?.label ?? ''));
const noteOf = (port: Record<string, unknown>) => typeof port.detail === 'string' ? port.detail : '';
/** "Only residents of this building may use this port" and its like: neither its scooters nor its places are for other riders. */
const PRIVATE_LABEL = /(?:居住者|入居者|関係者|会員|社員|従業員|職員|学生|宿泊者).{0,6}(?:のみ|限定|専用)/;
/** The same in the note on where a port is ("…居住者専用ポート駐輪場スペース"), which more often names what is beside it ("住民専用ゴミ置き場横"). */
const PRIVATE_NOTE = /(?:居住者|入居者|関係者|住民|契約者|会員|社員).{0,3}(?:のみ|限定|専用).{0,3}ポート/;
/** A port that closes on days its hours don't give, by its note ("毎年年始1/1-2はポート営業停止となります"), and one for the other kind of vehicle alone. */
const CLOSING_NOTE = /営業停止|休業|閉鎖/;
const OTHER_KIND_NOTE: Record<VehicleKind, RegExp> = { scooter: /自転車専用の?ポート/, bike: /キックボード専用の?ポート/ };
/** What the reply calls the vehicles a port takes. */
const DEVICE_CATEGORY: Record<VehicleKind, string> = { scooter: 'kickboard', bike: 'cycle' };
/** A label on a price says nothing of who may use a port, though its words may ("学生限定！50%OFF"). */
const PRICE_LABEL = /OFF|無料|割引|キャンペーン/i;
/**
 * Words that keep some riders, or some rides, away from a port: "only", "reserved for", "not possible", "stopped", "closed",
 * "on a break", as all of Sapporo's say in winter ("札幌エリアは冬季休業中です").
 */
const LIMITING_LABEL = /のみ|専用|不可|できません|停止|閉鎖|休止|中止|休業|終了|準備中/;
/** The hours of a port in words. Some of them end after midnight ("7:00 - 27:00"). */
const HOURS_LABEL = /利用可能時間/;
const hoursInWordsAlone = (port: Record<string, unknown>) => port.openAt == null && port.closeAt == null && labelsOf(port).some(label => HOURS_LABEL.test(label));

/**
 * The kinds of vehicle a ride may end with at an open port: those it takes by its own word, where it isn't full and nothing
 * it says speaks against them.
 */
const ridesEndingAt = (port: Record<string, unknown>): VehicleKind[] => {
  const note = noteOf(port);
  if (port.returnableDeviceCount === 0 || hoursInWordsAlone(port) || CLOSING_NOTE.test(note) ||
    labelsOf(port).some(label => LIMITING_LABEL.test(label) && !PRICE_LABEL.test(label))) return [];
  const categories = list(port.locatableDeviceCategories);
  return VEHICLE_KINDS.filter(kind => categories.includes(DEVICE_CATEGORY[kind]) && !OTHER_KIND_NOTE[kind].test(note));
};

/** The e-bikes a port holds. The scooters are on the map whatever it says of them. */
const ebikesAt = (port: Record<string, unknown>) => {
  const count = port.availableCycleCount;
  return typeof count === 'number' && Number.isSafeInteger(count) && count > 0 && count <= 500 ? count : 0;
};

/** The ports of a city that are open now. Throws at a reply that is not a list of ports, so that it isn't taken for a city without any. */
function openPorts(payload: unknown, system: RegionalScooterSystem, now: number): Port[] {
  feedFields.noteReply('luup/ports', payload);
  if (!Array.isArray(payload) || payload.length > 50_000) throw new Error('Invalid LUUP port response');
  const ports = new Map<string, Port | undefined>();
  for (const entry of payload) {
    const port = object(entry);
    if (!port || typeof port.cityId !== 'string') throw new Error('Invalid LUUP port');
    if (!system.luupAppCities?.includes(port.cityId)) continue;
    const location = object(port.location);
    const count = port.availableKickboardCount;
    if (typeof port.portId !== 'string' || !/^[A-Za-z0-9_-]{1,128}$/.test(port.portId) ||
      typeof port.isAvailable !== 'boolean' || typeof location?.latitude !== 'number' || typeof location.longitude !== 'number' ||
      !Number.isFinite(location.latitude) || !Number.isFinite(location.longitude) ||
      location.latitude < 24 || location.latitude > 46 || location.longitude < 122 || location.longitude > 146 ||
      !Number.isSafeInteger(count) || (count as number) < 0 || (count as number) > 500) throw new Error('Invalid LUUP port');
    const open = port.isAvailable && portOpen(port, now) && boundsContainPoint(system.bounds, location.latitude, location.longitude) &&
      !PRIVATE_NOTE.test(noteOf(port)) && !labelsOf(port).some(label => PRIVATE_LABEL.test(label) && !PRICE_LABEL.test(label));
    ports.set(port.portId, open ? { id: port.portId, cityId: port.cityId, lat: location.latitude, lng: location.longitude, name: port.name,
      scooters: count as number, ebikes: ebikesAt(port), takes: ridesEndingAt(port) } : undefined);
  }
  return [...ports.values()].filter(port => port !== undefined);
}

/**
 * The scooters and e-bikes of a port, each at its very point. A scooter's id is what it was before the e-bikes were read.
 * They get their price here, where LUUP's own region of the port is known: a minute costs less in `tokyo-east` than in the
 * rest of Tokyo (data/listed-prices.json).
 */
const vehiclesAt = (ports: readonly Port[], system: RegionalScooterSystem, now: number): Vehicle[] => ports.flatMap(port => {
  const each = (count: number, id: string, kind?: Pick<Vehicle, 'vehicle_type'>) => Array.from({ length: count }, (_, index): Vehicle => ({
    provider: 'luup', vehicle_id: `${id}:${index + 1}`, ...kind,
    lat: port.lat, lng: port.lng, battery: null, range_m: null, deep_link: null, distance_m: null,
  }));
  const id = `${system.id}:station:${port.id}`;
  return withListedPricing(system, [...each(port.scooters, id), ...each(port.ebikes, `${id}:ebike`, { vehicle_type: 'ebike' })], now, port.cityId);
});

/**
 * The ports as parking spots. A port's vehicles stand at its very point, where its sign would hide them, so each says which
 * it holds, and a map that draws those leaves the sign out (spotShownTo); one that holds both kinds has no sign on any.
 */
const spotsAt = (ports: readonly Port[], system: RegionalScooterSystem): KeptSpot[] => ports.flatMap((port): KeptSpot[] => {
  const holds = VEHICLE_KINDS.filter(kind => (kind === 'bike' ? port.ebikes : port.scooters) > 0);
  if (port.takes.every(kind => holds.includes(kind))) return [];
  return [{ id: `${system.id}:${port.id}`, provider: 'luup', name: stationName(port.name, system.city, 'ja'), lat: port.lat, lng: port.lng, mandatory: true,
    ...port.takes.length < VEHICLE_KINDS.length && { takes: port.takes }, ...holds.length && { holds } }];
});

export const parseLuupPorts = (payload: unknown, system: RegionalScooterSystem, now = Date.now()): Vehicle[] =>
  vehiclesAt(openPorts(payload, system, now), system, now);

// Tokyo's, Kawasaki's and Yokohama's circles overlap, and each of their reads took over 20 seconds, of largely
// the same ports (29 October 2026). They are read as one circle around the three, come due together, and share
// it out by city id.
const SHARED_READS = [['luup_jp_shibuya', 'luup_jp_kawasaki', 'luup_jp_yokohama']];
// A region of the group collected this soon after the read ends, waiting for one of the host's two slots, takes it.
const SHARED_READ_REUSE_MS = 10_000;

export interface LuupPortRead { observedAt: number; payload: unknown }

const client = new LuupClient();

/** One read of the bounds for the regions collected while it runs, or just after it ends. */
export function sharedPortRead(bounds: MapBounds, api: Pick<LuupClient, 'ports'> = client, now = Date.now) {
  let last: { read: Promise<LuupPortRead>; endedAt?: number } | undefined;
  return (): Promise<LuupPortRead> => {
    if (!last || last.endedAt !== undefined && now() - last.endedAt >= SHARED_READ_REUSE_MS) {
      const entry: { read: Promise<LuupPortRead>; endedAt?: number } = {
        read: api.ports(bounds).then(payload => ({ observedAt: entry.endedAt = now(), payload })),
      };
      // A failed read isn't kept: the next collection asks again.
      entry.read.catch(() => { if (last === entry) last = undefined; });
      last = entry;
    }
    return last.read;
  };
}

const PORT_COUNT_EVERY_MS = 24 * 3_600_000;
/** When each city's ports were last counted in the log. */
const portsCounted = new Map<string, number>();

/** The most frequent of some values, with how often each came. */
const mostFrequent = (values: readonly string[], most: number) => {
  const counts = new Map<string, number>();
  for (const value of values) counts.set(value, (counts.get(value) ?? 0) + 1);
  return Object.fromEntries([...counts].sort((a, b) => b[1] - a[1]).slice(0, most));
};

/**
 * Once a day, what the reply says of a city's ports: how many there are, are switched off, are closed at this hour, give their
 * hours in words alone, have no free place, and got a sign; by the kinds of vehicle a port says it takes, how many have a
 * scooter; and the labels, and the notes on finding a port, that may say who can't use it.
 */
export function countLuupPorts(payload: unknown, system: RegionalScooterSystem, now: number, spots: number, counted = portsCounted) {
  if (now - (counted.get(system.id) ?? -Infinity) < PORT_COUNT_EVERY_MS || !Array.isArray(payload)) return;
  counted.set(system.id, now);
  const ports = payload.map(object).filter(port => port && typeof port.cityId === 'string' && system.luupAppCities?.includes(port.cityId)) as Record<string, unknown>[];
  const count = { ports: ports.length, spots, off: 0, closed: 0, hoursInWords: 0, full: 0, unsaid: 0, scooters: 0, bikes: 0 };
  const takes: Record<string, { ports: number; scooter: number }> = {};
  for (const port of ports) {
    if (port.isAvailable !== true) count.off++;
    else if (!portOpen(port, now)) count.closed++;
    else { count.scooters += Number(port.availableKickboardCount) || 0; count.bikes += Number(port.availableCycleCount) || 0; }
    if (hoursInWordsAlone(port)) count.hoursInWords++;
    if (port.returnableDeviceCount === 0) count.full++;
    if (typeof port.returnableDeviceCount !== 'number') count.unsaid++;
    const kind = takes[list(port.locatableDeviceCategories).map(String).sort().join('+').slice(0, 80) || 'unsaid'] ??= { ports: 0, scooter: 0 };
    kind.ports++;
    if (port.availableKickboardCount) kind.scooter++;
  }
  console.log(JSON.stringify({ event: 'luup_ports', system: system.id, ...count, takes,
    labels: mostFrequent(ports.flatMap(labelsOf).filter(label => !HOURS_LABEL.test(label)).map(label => label.slice(0, 80)), 40),
    notes: mostFrequent(ports.map(noteOf).filter(note => /ポート/.test(note) && LIMITING_LABEL.test(note)).map(note => note.slice(0, 80)), 15) }));
}

export async function collectLuupRegion(system: RegionalScooterSystem, read = sharedPortRead(system.bounds)): Promise<SourceVehicles> {
  if (!system.luupAppCities?.length) throw new Error('Not a LUUP app map region');
  const { observedAt, payload } = await read();
  const ports = openPorts(payload, system, observedAt);
  // The spots come with the scooters and stand as long: a city nobody watches, read once a day, shows neither until the read
  // a rider starts.
  const locations = spotsAt(ports, system);
  countLuupPorts(payload, system, observedAt, locations.filter(spot => spotShownTo(SCOOTERS_ONLY, spot)).length);
  return { observedAt, stale: false, vehicles: vehiclesAt(ports, system, observedAt), parking: { locations, observedAt, stale: false } };
}

export function withLuupAppCollectors(feeds: CollectableScooterFeed[], systems: readonly RegionalScooterSystem[]) {
  const regions = new Map(systems.filter(system => system.luupAppCities).map(system => [system.id, system]));
  const shared = new Map<string, { read: () => Promise<LuupPortRead>; idlePhase: number }>();
  for (const ids of SHARED_READS) {
    const group = ids.flatMap(id => regions.get(id) ?? []);
    if (group.length < 2) continue;
    const bounds = { south: Math.min(...group.map(system => system.bounds.south)), north: Math.max(...group.map(system => system.bounds.north)),
      west: Math.min(...group.map(system => system.bounds.west)), east: Math.max(...group.map(system => system.bounds.east)) };
    const entry = { read: sharedPortRead(bounds), idlePhase: idPhase(feeds.find(feed => feed.id.endsWith(`:${group[0].id}`))?.id ?? group[0].id) };
    for (const system of group) shared.set(system.id, entry);
  }
  return feeds.map(feed => {
    const system = regions.get(feed.id.slice(feed.id.indexOf(':') + 1));
    if (!system) return feed;
    const group = shared.get(system.id);
    const read = group?.read ?? sharedPortRead(system.bounds);
    return { ...feed, ...group && { idlePhase: group.idlePhase }, collect: () => collectLuupRegion(system, read) };
  });
}
