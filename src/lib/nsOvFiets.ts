// OV-fiets, NS's bike hire at the Dutch railway stations, is read from openOV's GBFS copy of NS's data (its discoveryUrl,
// gbfs.openov.nl/ovfiets), and first, where the cache has NS's key, from NS's own list of its locations: the Places API's
// /ovfiets (https://gateway.apiportal.ns.nl/places-api/v2/ovfiets; nsOvFiets in the catalogs), on NS's API portal, product
// Ns-App, whose key the cache alone has (NS_API_KEY) and sends as Ocp-Apim-Subscription-Key. The portal's terms ask for
// NS's servers to be spared, no NS logo, and its data not to be made false: the list is read at most once a minute, the
// map shows no NS logo, and the counts are NS's. The product allows 300 requests in 5 minutes.
//
// The list groups NS's locations under their facility ("OV-fiets"): each with its name ("UT - OV-fiets - Utrecht Centraal
// Jaarbeursplein"), its description ("Utrecht Centraal Jaarbeursplein"), its station's code, its place (lat, lng), whether
// its desk is open, its opening hours, and in `extra` its code (ut016) and its bikes to rent (rentalBikes, as text). It
// gives no time and no empty docks. openOV's copy is NS's same data, sent by NS as each location changes, written out
// by openOV's converter (StichtingOpenGeo/ovfiets-gbfs): it is read here as openOV writes it, so that a station is the
// same whichever source gave it, by its code with '/' and '.' as '_', named by its description, else its name, renting
// and returning, its bikes its rentalBikes; a location with no count is left out, as openOV leaves it out. Unlike openOV's, its empty
// docks are not given, as NS gives none, and a location that says it is closed (`open`, "No") rents nothing: 101 of the
// 167 on the map, with 70% of the bikes, are closed from 03:00 to 05:00, by their opening hours of 24 December 2026.
//
// The bikes of a location called "OV-ebike" are e-bikes, in both sources: Groningen, Arnhem, Maastricht and
// Driebergen-Zeist have one, 92 bikes on 24 December 2026. Nothing else in the list says so, its type is OV_FIETS too.
//
// On 15 and 16 December 2026, when openOV's copy had stood still since 11:21 UTC on the 14th, NS's list was empty too:
// HTTP 200 with {"links":{},"payload":[],"meta":{}}, for the whole country and for one station. An answer with no
// location is NS having no data, and fails, so that the map says OV-fiets isn't sharing data, never that every station
// is empty.

import type { DockedStationStatus } from './dockedBikes';
import { feedFields } from './feedFields';
import { sourceShapeError, watchSourceShape } from './sourceShape';
import { SERVICE_USER_AGENT } from './serviceIdentity';

export const NS_OVFIETS_URL = 'https://gateway.apiportal.ns.nl/places-api/v2/ovfiets';
const READER = 'ns-ovfiets';
watchSourceShape(READER);

// At most one request a minute, whatever asks: the feed's collections, every minute while it is watched, and their
// retries.
const INTERVAL_MS = 60_000;
const TIMEOUT_MS = 15_000;
// A whole list of about 300 locations, with their opening hours, is under a megabyte.
const MAX_BYTES = 8_000_000;

/** NS's list answered, and holds no OV-fiets location: NS has no data, and the feed is read from openOV's copy. */
export class NsOvFietsEmptyError extends Error {
  constructor() {
    super('NS lists no OV-fiets location');
    this.name = 'NsOvFietsEmptyError';
  }
}

interface NsLocation {
  name?: unknown;
  description?: unknown;
  lat?: unknown;
  lng?: unknown;
  open?: unknown;
  extra?: { locationCode?: unknown; rentalBikes?: unknown };
}

const object = (value: unknown): Record<string, unknown> | undefined =>
  value !== null && typeof value === 'object' && !Array.isArray(value) ? value as Record<string, unknown> : undefined;
const locations = (value: unknown): NsLocation[] => {
  const payload = object(value)?.payload;
  return Array.isArray(payload) ? payload.flatMap(group => {
    const list = object(group)?.locations;
    return Array.isArray(list) ? list.filter((location): location is NsLocation => Boolean(object(location))) : [];
  }) : [];
};
const whole = (value: unknown) => typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value
  : typeof value === 'string' && /^\d{1,6}$/.test(value) ? Number(value) : undefined;
const code = (location: NsLocation) => {
  const value = object(location.extra)?.locationCode;
  return typeof value === 'string' && value ? value.replace(/[/.]/g, '_') : undefined;
};
const place = ({ lat, lng }: NsLocation): [number, number] | undefined =>
  typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng) ? [lat, lng] : undefined;
const readable = (location: NsLocation) => code(location) !== undefined && place(location) !== undefined &&
  whole(object(location.extra)?.rentalBikes) !== undefined;

/**
 * Its answer, `{ payload: [...] }`, each facility with its `locations`, and at least one location read whole: its code,
 * its place and its bikes. One with no location at all is NS having no data (NsOvFietsEmptyError); any other is a change
 * of shape, counted (src/lib/sourceShape.ts).
 */
export function validateNsOvFiets(value: unknown): void {
  const payload = object(value)?.payload;
  if (!Array.isArray(payload)) throw sourceShapeError(READER, 'location list is missing');
  if (payload.some(group => !Array.isArray(object(group)?.locations))) throw sourceShapeError(READER, 'facility without locations');
  const listed = locations(value);
  if (!listed.length) throw new NsOvFietsEmptyError();
  if (!listed.some(readable)) throw sourceShapeError(READER, 'no location has a code, a place and its bikes');
}

interface StationInformation { station_id: string; name: string; lat: number; lon: number }
interface StationStatus {
  station_id: string;
  is_installed: boolean;
  is_renting: boolean;
  is_returning: boolean;
  num_bikes_available: number;
  num_bikes_available_types?: [{ mechanical: 0 }, { ebike: number }];
}

type StationInformationFeed = { data?: { stations?: { station_id?: unknown; name?: unknown }[] } };

/** Those stations with the bikes at each called "OV-ebike" counted as e-bikes, as Vélib's two kinds are (stationCounts). */
export function withOvEbikes<T extends DockedStationStatus>(information: StationInformationFeed, status: T): T {
  const electric = new Set((information.data?.stations ?? []).flatMap(station =>
    typeof station?.name === 'string' && /\bOV-ebike\b/i.test(station.name) ? [station.station_id] : []));
  if (!electric.size) return status;
  return { ...status, data: { ...status.data, stations: status.data?.stations?.map(state => electric.has(state?.station_id)
    ? { ...state, num_bikes_available_types: [{ mechanical: 0 }, { ebike: state.num_bikes_available }] } : state) } } as T;
}

/** NS's locations as a docked share's station_information and station_status, as openOV writes them, each once. */
export function nsOvFietsStations(value: unknown): {
  information: { data: { stations: StationInformation[] } };
  status: { data: { stations: StationStatus[] } };
} {
  const information: StationInformation[] = [];
  const status: StationStatus[] = [];
  const seen = new Set<string>();
  for (const location of locations(value)) {
    const id = code(location);
    const at = place(location);
    const bikes = whole(object(location.extra)?.rentalBikes);
    if (id === undefined || !at || bikes === undefined || seen.has(id)) continue;
    seen.add(id);
    const name = typeof location.description === 'string' && location.description.trim() ? location.description
      : typeof location.name === 'string' ? location.name : '';
    information.push({ station_id: id, name, lat: at[0], lon: at[1] });
    status.push({ station_id: id, is_installed: true, is_renting: location.open !== 'No', is_returning: true, num_bikes_available: bikes });
  }
  const listed = { data: { stations: information } };
  return { information: listed, status: withOvEbikes(listed, { data: { stations: status } }) };
}

export interface NsOvFietsReading extends ReturnType<typeof nsOvFietsStations> {
  /** When NS answered: its list gives no time of its own. */
  readAt: number;
}

interface ClientOptions {
  /** NS's key, read when asked for, never logged. */
  key: () => string | undefined;
  fetch?: typeof fetch;
  now?: () => number;
  intervalMs?: number;
  timeoutMs?: number;
}

/** What NS's list last gave: its locations, none, or no answer. */
export type NsOvFietsState = 'listing' | 'empty' | 'failed';

export class NsOvFietsClient {
  private readonly fetch: typeof fetch;
  private readonly now: () => number;
  private readonly intervalMs: number;
  private readonly timeoutMs: number;
  private requestedAt = -Infinity;
  private last?: Promise<NsOvFietsReading>;
  private state?: NsOvFietsState;
  /** Requests sent to NS since the start. */
  requests = 0;

  constructor(private readonly options: ClientOptions) {
    this.fetch = options.fetch ?? ((input, init) => globalThis.fetch(input, init));
    this.now = options.now ?? (() => Date.now());
    this.intervalMs = options.intervalMs ?? INTERVAL_MS;
    this.timeoutMs = options.timeoutMs ?? TIMEOUT_MS;
  }

  /** Whether there is a key to ask NS with: the cache has one, the website none, and without it NS is not asked. */
  get keyed(): boolean {
    return Boolean(this.options.key());
  }

  /**
   * NS's list, asked for at most once a minute: within a minute of a request, its answer, the locations or the failure,
   * is the answer.
   */
  read(): Promise<NsOvFietsReading> {
    const now = this.now();
    if (this.last && now - this.requestedAt < this.intervalMs) return this.last;
    this.requestedAt = now;
    const request = this.request();
    // Kept for the next minute's reads, a failure is theirs to handle, and no unhandled rejection if none comes.
    request.catch(() => undefined);
    this.last = request;
    return request;
  }

  /** Logs what NS's list gives when it changes, as from listing to empty: once, and never the key. */
  note(state: NsOvFietsState, detail: Record<string, unknown> = {}): void {
    if (state === this.state) return;
    this.state = state;
    console.warn(JSON.stringify({ event: 'ns_ovfiets_state', state, ...detail }));
  }

  /** Forgets the last request and its answer: for tests. */
  clear(): void {
    this.requestedAt = -Infinity;
    this.last = undefined;
    this.state = undefined;
  }

  private async request(): Promise<NsOvFietsReading> {
    const key = this.options.key();
    if (!key) throw new Error('NS_API_KEY is not set');
    this.requests++;
    const response = await this.fetch(NS_OVFIETS_URL, {
      headers: { Accept: 'application/json', 'User-Agent': SERVICE_USER_AGENT, 'Ocp-Apim-Subscription-Key': key },
      cache: 'no-store',
      signal: AbortSignal.timeout(this.timeoutMs),
    });
    if (!response.ok) {
      await response.body?.cancel().catch(() => undefined);
      throw new Error(`NS answered HTTP ${response.status}`);
    }
    const length = Number(response.headers.get('content-length'));
    if (length > MAX_BYTES) {
      await response.body?.cancel().catch(() => undefined);
      throw new Error('NS response exceeds the size limit');
    }
    const text = await response.text();
    if (text.length > MAX_BYTES) throw new Error('NS response exceeds the size limit');
    let data: unknown;
    try { data = JSON.parse(text); } catch { throw new Error('NS returned invalid JSON'); }
    validateNsOvFiets(data);
    feedFields.noteReply('ns/locations', data);
    return { ...nsOvFietsStations(data), readAt: this.now() };
  }
}
