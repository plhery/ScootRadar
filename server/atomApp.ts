import { randomUUID } from 'node:crypto';
import { mkdir, readFile, rename, rm, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { feedFields } from '../src/lib/feedFields';
import { boundsContainPoint } from '../src/lib/geo';
import type { RegionalScooterSystem } from '../src/lib/regionalScooterSystems';
import type { CollectableScooterFeed, SourceVehicles } from '../src/lib/scooterFeeds';
import type { MapBounds, RidePricing, Vehicle } from '../src/lib/types';
import type { BikeType } from '../src/lib/vehicleKinds';
import { Pacer, SweepProgress, nearestFirst } from './sweeps';
import { noteLeftOut } from './valueCounts';

const ORIGIN = 'https://app.rideatom.com/api/v1/';
const RETRY_MS = 60_000;
/**
 * A deploy starts the new cache while the old one still runs, for about a minute (53 to 64 seconds
 * on 24 October 2026). Both swept Qick on the same schedule, ATOM answered 429 after each of three
 * deploys, and the regions failed for up to eight minutes. The new cache sends its first request
 * after this, when the old one has stopped and its requests have left ATOM's minute.
 */
export const ATOM_START_HOLD_MS = 90_000;
/**
 * The rider API rejected a 21st view even with starts 1.1 s apart. All accounts together stay
 * below 20 requests a minute, cold starts and refreshes included.
 */
export const ATOM_INTERVAL_MS = 4000;
/** Every third turn, while a region's idle sweep waits, is kept for it (Pacer in sweeps.ts). */
export const ATOM_ROUTINE_EVERY = 3;
/**
 * Of the minute's 15, the turns kept for the first view of a town opened with nothing shown, which goes before
 * the towns swept again while someone looks (PaceOptions.opening). A town looked at is swept whole each minute
 * for ten, Kassel's 20 views and Münster's 24 spending the minute's turns within seconds: from 11 to 12 November
 * 2026, three Qick towns opened beside such sweeps waited 5, 10 and 30 seconds for their first scooters, where
 * one opened alone had them in about 2.4 seconds. The towns swept again keep 13 a minute.
 */
export const ATOM_OPENING_TURNS = 2;
export const atomMapRequests = { status: 0, metadata: 0 };
const object = (value: unknown): Record<string, unknown> | undefined =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
const jwt = (value: unknown): value is string => typeof value === 'string' && value.length < 8192 &&
  /^[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+\.[A-Za-z0-9_-]+$/.test(value);

interface Credentials { token: string; appPublicKey: string; staticPublicKey: string; deviceId: string; appVersion: string }
interface Sessions { version: 1; accounts: Record<string, Credentials> }
interface ClientOptions {
  sessionPath?: string; fetch?: typeof fetch; now?: () => number; intervalMs?: number; timeoutMs?: number;
  /** How long after its creation the client sends its first request. */
  startHoldMs?: number;
}

async function jsonBody(response: Response, maxBytes: number): Promise<unknown> {
  const reader = response.body?.getReader();
  if (!reader) throw new Error('ATOM returned an empty response');
  const chunks: Uint8Array[] = [];
  let size = 0;
  try {
    for (;;) {
      const { done, value } = await reader.read();
      if (done) break;
      size += value.byteLength;
      if (size > maxBytes) throw new Error('ATOM response exceeds the size limit');
      chunks.push(value);
    }
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    throw error;
  }
  try { return JSON.parse(Buffer.concat(chunks).toString('utf8')); }
  catch { throw new Error('ATOM returned invalid JSON'); }
}

/** Public app identifiers and rider tokens stay in the cache's private volume, never the catalog. */
export class AtomClient {
  private readonly sessionPath: string;
  private readonly fetch: typeof fetch;
  private readonly now: () => number;
  private readonly pace: Pacer;
  private readonly timeoutMs: number;
  private blockedUntil = 0;
  private readonly renewing = new Map<string, Promise<Credentials>>();
  private readonly rejected = new Map<string, { token: string; until: number }>();
  private saving: Promise<void> = Promise.resolve();
  /**
   * Each account's renewed credentials whose file could not be written, and the token they replaced: kept in memory,
   * and saved before the account's next read, unless a login saved meanwhile replaced that token.
   */
  private readonly unsaved = new Map<string, { credentials: Credentials; replaces: string }>();

  constructor(options: ClientOptions = {}) {
    this.sessionPath = options.sessionPath ?? process.env.ATOM_SESSION_PATH ??
      join(dirname(process.env.SCOOTER_SNAPSHOT_PATH ?? '/data/scooters.json'), 'atom-sessions.json');
    this.fetch = options.fetch ?? fetch;
    this.now = options.now ?? Date.now;
    this.pace = new Pacer(options.intervalMs ?? ATOM_INTERVAL_MS, this.now, this.now() + (options.startHoldMs ?? 0), ATOM_ROUTINE_EVERY,
      { opening: ATOM_OPENING_TURNS });
    this.timeoutMs = options.timeoutMs ?? 10_000;
  }

  private async sessions(): Promise<Sessions> {
    let data: Record<string, unknown> | undefined;
    try {
      const text = await readFile(this.sessionPath, 'utf8');
      if (text.length > 65_536) throw new Error();
      data = object(JSON.parse(text));
    } catch { throw new Error('ATOM session credentials are missing or unreadable'); }
    if (data?.version !== 1 || !object(data.accounts)) throw new Error('ATOM session credentials are invalid');
    return data as unknown as Sessions;
  }

  private async credentials(account: string): Promise<Credentials> {
    if (!/^[a-z0-9][a-z0-9_-]{0,63}$/.test(account)) throw new Error('Invalid ATOM app account');
    const data = object((await this.sessions()).accounts[account]);
    if (!data || !jwt(data.token) || !['appPublicKey', 'staticPublicKey'].every(key =>
      typeof data[key] === 'string' && /^[a-f0-9]{32,128}$/.test(data[key] as string)) ||
      typeof data.deviceId !== 'string' || !/^[A-Za-z0-9_-]{8,128}$/.test(data.deviceId) ||
      typeof data.appVersion !== 'string' || !/^\d+(?:\.\d+){1,3}$/.test(data.appVersion)) {
      throw new Error('ATOM app account credentials are invalid');
    }
    return data as unknown as Credentials;
  }

  private headers(credentials: Credentials): Record<string, string> {
    return { 'App-Public-Key': credentials.appPublicKey, 'Static-App-Public-Key': credentials.staticPublicKey,
      Authorization: `Basic ${Buffer.from(`${credentials.token}:`).toString('base64')}`,
      'app-version': credentials.appVersion, 'device-os': 'ANDROID', 'device-os-version': '15',
      'device-id': credentials.deviceId, Language: 'en', Accept: 'application/json' };
  }

  private async request(path: string, credentials: Credentials, kind: 'status' | 'metadata') {
    if (this.now() < this.blockedUntil) throw new Error('ATOM is temporarily rate limited');
    await this.pace.turn();
    if (this.now() < this.blockedUntil) throw new Error('ATOM is temporarily rate limited');
    atomMapRequests[kind]++;
    let response: Response;
    try {
      response = await this.fetch(ORIGIN + path, { headers: this.headers(credentials),
        redirect: 'error', signal: AbortSignal.timeout(this.timeoutMs) });
    } catch { throw new Error('ATOM request failed or timed out'); }
    if (response.status === 429) {
      const retry = response.headers.get('retry-after');
      const milliseconds = retry && /^\d+$/.test(retry) ? Number(retry) * 1000 :
        retry ? Date.parse(retry) - this.now() : RETRY_MS;
      this.blockedUntil = this.now() + Math.max(RETRY_MS, Math.min(3_600_000, milliseconds || RETRY_MS));
    }
    return response;
  }

  private refresh(account: string, previous: Credentials): Promise<Credentials> {
    const existing = this.renewing.get(account);
    if (existing) return existing;
    const renewing = (async () => {
      const current = await this.credentials(account);
      if (current.token !== previous.token) return current;
      const response = await this.request('user/token/refresh', current, 'metadata');
      if (!response.ok) {
        await response.body?.cancel();
        throw new Error(`ATOM session HTTP ${response.status}`);
      }
      const data = object(await jsonBody(response, 32_768));
      if (!jwt(data?.token)) throw new Error('ATOM session response is invalid');
      const renewed = { credentials: { ...current, token: data.token }, replaces: previous.token };
      this.unsaved.set(account, renewed);
      const saved = await this.save(account, renewed.credentials, renewed.replaces);
      if (this.unsaved.get(account) === renewed) this.unsaved.delete(account);
      return saved;
    })().finally(() => this.renewing.delete(account));
    this.renewing.set(account, renewing);
    return renewing;
  }

  /**
   * Writes an account's renewed credentials, one write after another, and gives what the file then holds for it: those,
   * or a replacement login written by an operator or another account's refresh, which is preserved.
   */
  private async save(account: string, credentials: Credentials, replaces: string): Promise<Credentials> {
    let saved = credentials;
    this.saving = this.saving.catch(() => undefined).then(async () => {
      const sessions = await this.sessions();
      if (sessions.accounts[account]?.token !== replaces) {
        saved = await this.credentials(account);
        return;
      }
      sessions.accounts[account] = credentials;
      const directory = join(dirname(this.sessionPath), 'tmp');
      const temporary = join(directory, `atom-session-${randomUUID()}.json`);
      try {
        await mkdir(directory, { recursive: true, mode: 0o700 });
        await writeFile(temporary, JSON.stringify(sessions), { mode: 0o600, flag: 'wx' });
        await rename(temporary, this.sessionPath);
      } catch { throw new Error('ATOM renewed credentials could not be saved'); }
      finally { await rm(temporary, { force: true }).catch(() => undefined); }
    });
    await this.saving;
    return saved;
  }

  async vehicles(account: string, center: readonly [number, number]): Promise<unknown> {
    const [lat, lng] = center;
    if (!Number.isFinite(lat) || !Number.isFinite(lng) || Math.abs(lat) > 85 || Math.abs(lng) > 180) {
      throw new Error('Invalid ATOM map center');
    }
    const unsaved = this.unsaved.get(account);
    if (unsaved) {
      await this.save(account, unsaved.credentials, unsaved.replaces);
      if (this.unsaved.get(account) === unsaved) this.unsaved.delete(account);
    }
    let credentials = await this.credentials(account);
    const rejected = this.rejected.get(account);
    if (rejected?.token === credentials.token && this.now() < rejected.until) throw new Error('ATOM map authorization was rejected');
    const query = new URLSearchParams({ user_latitude: String(lat), user_longitude: String(lng),
      user_location_timestamp: String(Math.floor(this.now() / 1000)), fleet_id: '0' });
    const path = `user/vehicles?${query}`;
    let response = await this.request(path, credentials, 'status');
    if (response.status === 401) {
      await response.body?.cancel();
      try { credentials = await this.refresh(account, credentials); }
      catch (error) {
        this.rejected.set(account, { token: credentials.token, until: this.now() + RETRY_MS });
        throw error;
      }
      response = await this.request(path, credentials, 'status');
      if (response.status === 401) this.rejected.set(account, { token: credentials.token, until: this.now() + RETRY_MS });
    }
    if (!response.ok) {
      await response.body?.cancel();
      throw new Error(`ATOM map HTTP ${response.status}`);
    }
    return jsonBody(response, 8 * 1024 * 1024);
  }
}

/** Qick's native map returns a 2 km circle. A 2.5 km grid keeps even cell corners inside it. */
export function atomMapCenters(bounds: MapBounds): [number, number][] {
  return atomMapViews(bounds).map(view => view.center);
}

/** The views of atomMapCenters, each with the cell of the grid around its centre. */
export function atomMapViews(bounds: MapBounds): { center: [number, number]; cell: MapBounds }[] {
  const { south, west, north, east } = bounds;
  if (![south, west, north, east].every(Number.isFinite) || south >= north || west >= east ||
    south < -85 || north > 85 || west < -180 || east > 180) throw new Error('Invalid ATOM map bounds');
  const nearestEquator = south <= 0 && north >= 0 ? 0 : Math.min(Math.abs(south), Math.abs(north));
  const rows = Math.ceil((north - south) * 111_320 / 2500);
  const columns = Math.ceil((east - west) * 111_320 * Math.cos(nearestEquator * Math.PI / 180) / 2500);
  if (rows * columns > 64) throw new Error('ATOM map bounds exceed the collection budget');
  return Array.from({ length: rows * columns }, (_, index) => {
    const row = Math.floor(index / columns), column = index % columns;
    return {
      center: [south + (row + 0.5) * (north - south) / rows, west + (column + 0.5) * (east - west) / columns],
      cell: { south: south + row * (north - south) / rows, north: south + (row + 1) * (north - south) / rows,
        west: west + column * (east - west) / columns, east: west + (column + 1) * (east - west) / columns },
    };
  });
}

interface AtomScooter {
  id: number; lat: number; lng: number; battery: number | null; range_m: number | null; pricing?: RidePricing; vehicle_type?: BikeType;
}
interface AtomView { vehicles: AtomScooter[]; unavailable: number[]; closed: boolean; unreadPrices: string[] }

/** The currency of each country with a region on ATOM's map, and the sign its prices carry there. */
const CURRENCIES: Readonly<Partial<Record<string, readonly [currency: string, sign: string]>>> = {
  CA: ['CAD', '$'], DE: ['EUR', '€'], SE: ['SEK', 'kr'], ZA: ['ZAR', 'R'],
};
/** A text without the marks that keep its direction, which ATOM puts before each amount, and with plain spaces. */
const plainText = (value: unknown) => typeof value === 'string' && value.length <= 200
  ? value.replace(/[\u200e\u200f\u2066-\u2069]/g, '').replace(/\s+/g, ' ').trim() : '';

/**
 * The price on a vehicle's card, `price_info`: an unlock fee and a price by the minute, as "0,50 € + 0,25 €/min" in
 * Kassel, "5 kr + 2,50 kr/min" in Örebro and "$1.99 + $0.45/min" in New Brunswick on 25 December 2026. Both must be
 * there, with the sign of the country's own currency: any other text gives no price.
 */
export function atomPrice(text: unknown, country: string): RidePricing | undefined {
  const [currency, sign] = CURRENCIES[country] ?? [];
  const parts = plainText(text).split(' + ');
  if (!currency || !sign || parts.length !== 2 || !parts[1].endsWith('/min')) return undefined;
  const minorUnits = (part: string) => {
    const amount = part.startsWith(sign) ? part.slice(sign.length) : part.endsWith(sign) ? part.slice(0, -sign.length) : '';
    const digits = /^(\d{1,4})(?:[.,](\d{1,2}))?$/.exec(amount.trim());
    return digits ? Number(digits[1]) * 100 + Number((digits[2] ?? '').padEnd(2, '0')) : undefined;
  };
  const unlock = minorUnits(parts[0]), minute = minorUnits(parts[1].slice(0, -'/min'.length));
  return unlock === undefined || !minute ? undefined
    : { currency, unlock_fee_minor_units: unlock, minute_fee_minor_units: minute };
}

/** The range on a vehicle's card, `battery_info`, in metres: whole kilometres, as "34 km"; 0 and any other text give none. */
export function atomRange(text: unknown): number | null {
  const km = Number(/^(\d{1,3}) ?km$/.exec(plainText(text))?.[1] ?? 0);
  return km ? km * 1000 : null;
}

/**
 * What a vehicle of the map is kept as: an electric SCOOTER, as before, and since bikes came in beta a BIKE
 * (docs/bikes-beta.md), an e-bike when ELECTRIC or, with no fuel type, when it reports a charge, pedalled otherwise.
 * Mopeds (E_MOPED), other types and other fuels stay out.
 */
function atomKind(vehicle: Record<string, unknown>): 'scooter' | BikeType | undefined {
  if (vehicle.type === 'SCOOTER') return vehicle.fuel_type === 'ELECTRIC' ? 'scooter' : undefined;
  if (vehicle.type !== 'BIKE') return undefined;
  if (vehicle.fuel_type === 'ELECTRIC') return 'ebike';
  if (vehicle.fuel_type != null) return undefined;
  return typeof vehicle.battery_level === 'number' && Number.isFinite(vehicle.battery_level) ? 'ebike' : 'bike';
}

/** Until 27 December 2026: the card of one vehicle with an offer, said once, to see that `price_info` is the lower of its prices. */
let offerNoted = false;
const OFFER_FIELDS = ['price_info', 'old_price', 'special_price', 'ride_info', 'pause_info', 'old_pause_info'] as const;

/**
 * The standing vehicles of a view, and the ids of those that are not, ridden, active or hidden, which every type
 * shares: one id space. A scooter that fails the checks fails the view; such a bike is left out.
 */
export function parseAtomVehicles(payload: unknown, country: string): AtomView {
  feedFields.noteReply('atom/vehicles', payload);
  const data = object(payload);
  if (!data || !Array.isArray(data.vehicles) || typeof data.currently_not_operating !== 'boolean' ||
    !Array.isArray(data.active_vehicle_ids) || !Array.isArray(data.hidden_vehicles)) throw new Error('Invalid ATOM map response');
  const unavailable = [...data.active_vehicle_ids, ...data.hidden_vehicles.map(value => object(value)?.id)];
  if (!unavailable.every(id => Number.isSafeInteger(id) && (id as number) > 0)) throw new Error('Invalid ATOM unavailable vehicle');
  const vehicles: AtomScooter[] = [], unreadPrices = new Set<string>();
  for (const entry of data.vehicles) {
    const vehicle = object(entry);
    const kind = vehicle && atomKind(vehicle);
    const location = object(vehicle?.coordinates);
    if (!vehicle || !kind) {
      noteLeftOut(`atom ${vehicle?.type} ${vehicle?.fuel_type}`, vehicle?.id, location?.latitude, location?.longitude);
      continue;
    }
    if (!Number.isSafeInteger(vehicle.id) || (vehicle.id as number) <= 0 ||
      typeof location?.latitude !== 'number' || typeof location.longitude !== 'number' ||
      !Number.isFinite(location.latitude) || !Number.isFinite(location.longitude) ||
      Math.abs(location.latitude) > 90 || Math.abs(location.longitude) > 180 || typeof vehicle.is_active_ride !== 'boolean') {
      if (kind !== 'scooter') continue;
      throw new Error('Invalid ATOM scooter');
    }
    if (vehicle.is_active_ride) { unavailable.push(vehicle.id as number); continue; }
    // A pedal bike has no battery.
    const battery = kind !== 'bike' && typeof vehicle.battery_level === 'number' && Number.isFinite(vehicle.battery_level) &&
      vehicle.battery_level >= 0 && vehicle.battery_level <= 100 ? Math.round(vehicle.battery_level) : null;
    const pricing = atomPrice(vehicle.price_info, country);
    if (!pricing && plainText(vehicle.price_info)) unreadPrices.add(plainText(vehicle.price_info));
    if (!offerNoted && vehicle.old_price) {
      offerNoted = true;
      console.log(JSON.stringify({ event: 'atom_offer', country, ...Object.fromEntries(OFFER_FIELDS.map(field => [field, vehicle[field]])) }).slice(0, 1_000));
    }
    vehicles.push({ id: vehicle.id as number, lat: location.latitude, lng: location.longitude, battery,
      range_m: kind === 'bike' ? null : atomRange(vehicle.battery_info), ...pricing && { pricing },
      ...kind !== 'scooter' && { vehicle_type: kind } });
  }
  return { vehicles, unavailable: unavailable as number[], closed: data.currently_not_operating, unreadPrices: [...unreadPrices] };
}

/** When each region's unread prices were last written to the log. */
const pricesNoted = new Map<string, number>();
/** Texts on the cards of a region that atomPrice() cannot read, in the log at most once a day. */
export function noteUnreadPrices(texts: readonly string[], system: RegionalScooterSystem, now: number, noted = pricesNoted) {
  if (!texts.length || now - (noted.get(system.id) ?? -Infinity) < 20 * 3_600_000) return;
  noted.set(system.id, now);
  console.warn(JSON.stringify({ event: 'atom_prices_unread', system: system.id, texts: texts.slice(0, 8) }));
}

const client = new AtomClient({ startHoldMs: ATOM_START_HOLD_MS });
export async function collectAtomRegion(system: RegionalScooterSystem, api: Pick<AtomClient, 'vehicles'> = client): Promise<SourceVehicles> {
  if (!system.atomAppAccount) throw new Error('Not an ATOM app map region');
  const vehicles = new Map<number, AtomScooter>();
  const unavailable = new Set<number>();
  let closed = true;
  const observedAt = Date.now();
  // The views nearest where people look go first (sweeps.ts).
  const views = system.atomAppFullMap ? [{ center: system.center, cell: system.bounds }]
    : nearestFirst(atomMapViews(system.bounds), view => view.cell);
  const bounds = system.atomAppFullMap && system.areas?.length
    ? system.areas.map(area => area.bounds) : [system.bounds];
  const published = (): Vehicle[] => [...vehicles.values()].filter(vehicle => !unavailable.has(vehicle.id) &&
    bounds.some(area => boundsContainPoint(area, vehicle.lat, vehicle.lng))).map(vehicle => ({
    provider: system.provider, vehicle_id: `${system.id}:${vehicle.id}`, lat: vehicle.lat, lng: vehicle.lng,
    battery: vehicle.battery, range_m: vehicle.range_m, deep_link: null, distance_m: null,
    ...vehicle.pricing && { pricing: vehicle.pricing },
    ...vehicle.vehicle_type && { vehicle_type: vehicle.vehicle_type },
  }));
  const progress = new SweepProgress(published);
  for (const { center, cell } of views) {
    const payload = await api.vehicles(system.atomAppAccount, center);
    const view = parseAtomVehicles(payload, system.country);
    noteUnreadPrices(view.unreadPrices, system, Date.now());
    closed &&= view.closed;
    for (const id of view.unavailable) unavailable.add(id);
    if (!view.closed) for (const vehicle of view.vehicles) vehicles.set(vehicle.id, vehicle);
    progress.done(cell);
  }
  // Publish only a complete sweep. A failed view leaves the caller's previous snapshot intact.
  return { observedAt, stale: false, ...(closed ? { skipped: true } : {}), vehicles: published() };
}

export function withAtomAppCollectors(feeds: CollectableScooterFeed[], systems: readonly RegionalScooterSystem[]) {
  const regions = new Map(systems.filter(system => system.atomAppAccount).map(system => [system.id, system]));
  return feeds.map(feed => {
    const region = regions.get(feed.id.slice(feed.id.indexOf(':') + 1));
    return region ? { ...feed, paced: true, collect: () => collectAtomRegion(region) } : feed;
  });
}
