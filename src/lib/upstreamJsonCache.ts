import type { UpstreamAuth } from './clientCredentialsToken';
import { statusAge } from './feedValidation';

// The floor for a process that never says how many feeds it collects, such as a web worker.
const DEFAULT_MAX_ENTRIES = 2048;
/**
 * A feed reads up to nine documents: discovery, vehicle types, vehicle status, pricing plans,
 * system regions, and for parking station information, station status, geofencing zones and
 * their vehicle types.
 */
export const UPSTREAM_DOCUMENTS_PER_FEED = 9;

/** Room for every document of `feeds` feeds, with a fifth spare for URLs that change. */
export function upstreamCacheEntriesFor(feeds: number): number {
  return Math.ceil(feeds * UPSTREAM_DOCUMENTS_PER_FEED * 1.2);
}
const DEFAULT_ERROR_RETRY_SECONDS = 15;
// The longest a host's Retry-After keeps the cache from asking it again: a feed it holds back longer expires as usual.
const MAX_RETRY_AFTER_MS = 60 * 60_000;

type Fetcher = (input: RequestInfo | URL, init?: RequestInit) => Promise<Response>;

export class UpstreamHttpError extends Error {
  /**
   * `code`: the error an operator names in the body, as Dott's {"error":"Forbidden: ERR_REGION_OFFLINE"}.
   * `retryAt`: when a 429 or 503's Retry-After lets the host be asked again (retryAfterAt).
   */
  constructor(readonly status: number, readonly host: string, readonly code?: string, readonly retryAt?: number) {
    super(`GBFS request failed with HTTP ${status}${code ? ` (${code})` : ''}`);
    this.name = 'UpstreamHttpError';
  }
}

/**
 * A host that answered with a document holding nothing at all: it is up, and its data has stopped. openOV served
 * OV-fiets's station documents so, HTTP 200 with Content-Length 0, from about 03:55 UTC on 3 December 2026, with one
 * whole copy at 04:59 in three hours, where the reader only saw "Unexpected end of JSON input".
 */
export class UpstreamEmptyDocumentError extends Error {
  constructor(readonly status: number, readonly host: string) {
    super(`GBFS request answered HTTP ${status} with an empty document`);
    this.name = 'UpstreamEmptyDocumentError';
  }
}

/**
 * When a Retry-After header lets the host be asked again: in seconds or an HTTP date, at most an hour on
 * (MAX_RETRY_AFTER_MS); nothing when it is missing, unreadable or not ahead of `now`.
 */
export function retryAfterAt(value: string | null | undefined, now: number): number | undefined {
  const text = value?.trim();
  if (!text) return undefined;
  const at = /^\d{1,9}$/.test(text) ? now + Number(text) * 1000 : /[A-Za-z]/.test(text) ? Date.parse(text) : NaN;
  return Number.isFinite(at) && at > now ? Math.min(at, now + MAX_RETRY_AFTER_MS) : undefined;
}

function safeUpstreamTarget(value: string): { host: string; path: string } {
  try {
    const url = new URL(value);
    return { host: url.host, path: url.pathname };
  } catch {
    return { host: 'invalid-url', path: '/' };
  }
}

/**
 * What a failed request comes down to, without its message, which may hold the URL:
 * Node's code for a network error ("fetch failed" or "terminated", whose cause
 * says ECONNRESET, UND_ERR_SOCKET, UND_ERR_CONNECT_TIMEOUT…), when it has one.
 */
function errorCode(error: unknown): { errorCode?: string } {
  const cause = error instanceof Error ? (error.cause as { code?: unknown } | undefined) : undefined;
  const code = cause?.code ?? (error as { code?: unknown } | null)?.code;
  return typeof code === 'string' && /^[A-Z][A-Z0-9_]{1,40}$/.test(code) ? { errorCode: code } : {};
}

/**
 * Whether the operator closed the connection halfway through the body. sharedmobility.ch does so
 * with Voi's Swiss vehicles on some weekday mornings: about three in four from 06:40 to 10:00
 * on 22 October 2026, with the others going through in between, so a second request at once
 * often gets the document the first lost.
 */
function cutOff(error: unknown): boolean {
  const { errorCode: code } = errorCode(error);
  return code === 'UND_ERR_SOCKET' || code === 'ECONNRESET';
}

interface CacheEntry {
  fetchedAt: number;
  freshUntil: number;
  staleUntil: number;
  /** A capped host's status document goes then, if still held (capHost). */
  keepUntil: number;
  retryAfter: number;
  hasValue: boolean;
  value?: unknown;
  /**
   * A status document is held as the text it came in, and parsed again for each reader (`answer`): a status document
   * is fresh for half a minute and served stale for 15 more on an error, and so, parsed, it held the vehicles of every
   * feed collected in the last quarter of an hour twice, as the operator sent them and as the map shows them. A
   * sampling heap profile of the cache on 13 December 2026 found 218 MB of the 445 MB that the 22 minutes from 15:16
   * UTC left alive to be these documents: some millions of small objects the garbage collector traced at each full
   * collection, on a heap of 1.3 GB whose collections held the loop 1.3 to 3.3 seconds. A text is one object, not
   * traced, and few documents are asked for twice in their half minute.
   */
  text?: string;
  /** A large document once packed (packWith), its value or its text then let go. */
  packed?: Uint8Array;
  /** When this packed document was last unpacked, -Infinity before; undefined for a status document, never kept parsed. */
  unpackedAt?: number;
  /** Why the held value is being served: the error of the last request, until one succeeds. */
  failure?: unknown;
  pending?: Promise<CachedJson<unknown>>;
}

export interface CachedJson<T> {
  data: T;
  stale: boolean;
  /**
   * A reader that keeps what it made of a document tells the next one by this, never by `data`, which a packed document
   * (packWith) has anew in each answer.
   */
  fetchedAt: number;
  /** For a stale answer, the error of the request that failed (fetchedStatusObservedAt). */
  failure?: unknown;
}

export interface UpstreamJsonOptions {
  validate?: (value: unknown) => void;
  headers: Record<string, string>;
  /** The token of a host that wants one, sent as each request's Authorization header. */
  auth?: UpstreamAuth;
  freshSeconds: number;
  staleIfErrorSeconds: number;
  timeoutMs: number;
  /**
   * A document fetched longer ago than this is fetched again, though still fresh: a feed's
   * pricing plans when a scooter names a plan they don't list. It keeps its usual freshness after.
   */
  maxAgeSeconds?: number;
  /** The host's clock is wrong: its document's last_updated is moved by as much as its Date header is off (byOurClock). */
  clockFromDate?: boolean;
}

/** A status document, kept a minute or less, holds the vehicles or the parking; metadata is kept longer. */
const documentKind = (options: UpstreamJsonOptions) => options.freshSeconds <= 60 ? 'status' : 'metadata';

/** A packed document unpacked again so soon is one that is read all the time (packWith): 16,000 stations take 50 to 80 ms. */
const REREAD_MS = 5 * 60_000;

/** How large documents are held between their reads (packWith). */
export interface DocumentPacker {
  pack: (text: string) => Promise<Uint8Array>;
  unpack: (packed: Uint8Array) => string;
  /** A document of at least so many characters is packed; a smaller one stays parsed, or its text if a status document. */
  minChars: number;
}

/** When a GBFS document says its data dates from: seconds in version 2, a date in version 3. */
function lastUpdated(data: unknown) {
  const value = (data as { last_updated?: unknown } | null)?.last_updated;
  const at = typeof value === 'number' ? value * 1000 : typeof value === 'string' ? Date.parse(value) : NaN;
  return Number.isFinite(at) ? at : undefined;
}

/**
 * A document of a host whose clock is wrong, its last_updated told by ours: moved by as much as the host's own time of
 * the answer, its Date header and the seconds a CDN has kept it since (Age), is off. As it is without either time.
 */
export function byOurClock<T>(data: T, headers: Headers, now: number): T {
  const updatedAt = lastUpdated(data);
  const hostNow = Date.parse(headers.get('date') ?? '') + (Number(headers.get('age')) || 0) * 1000;
  if (updatedAt === undefined || !Number.isFinite(hostNow)) return data;
  return { ...data, last_updated: Math.round((updatedAt + now - hostNow) / 1000) };
}

interface UpstreamJsonCacheOptions {
  fetcher?: Fetcher;
  maxEntries?: number;
  errorRetrySeconds?: number;
  now?: () => number;
}

export class UpstreamJsonCache {
  private readonly entries = new Map<string, CacheEntry>();
  private readonly hostIntervals = new Map<string, number>();
  private readonly hostCaps = new Map<string, number>();
  private readonly nextRequests = new Map<string, number>();
  /**
   * A host that answered 429 or 503 with a Retry-After, until then, and that answer: its documents are not asked
   * for meanwhile, and fail with it, or are served stale. Yoio's GBFS host refused Göttingen with 429 from 03:37
   * UTC on 28 November 2026 for 7 to 15 minutes, until the feed expired (SCOOTRADAR-CACHE-6N).
   */
  private readonly hostHolds = new Map<string, UpstreamHttpError>();
  private readonly fetcher: Fetcher;
  private maxEntries: number;
  private readonly errorRetryMs: number;
  private readonly now: () => number;
  /**
   * Requests sent to operators since the start, by kind: `status` documents are
   * kept for a minute or less, `metadata` for longer.
   */
  readonly requests = { status: 0, metadata: 0 };
  private packer?: DocumentPacker;
  /** Told of each document as it was fetched and found valid: the cache lists the fields it holds (feedFields.ts). */
  onDocument?: (url: string, document: unknown) => void;
  /** Documents dropped to make room while they could still be served. */
  evictions = 0;

  constructor(options: UpstreamJsonCacheOptions = {}) {
    this.fetcher = options.fetcher ?? ((input, init) => globalThis.fetch(input, init));
    this.maxEntries = options.maxEntries ?? DEFAULT_MAX_ENTRIES;
    this.errorRetryMs = (options.errorRetrySeconds ?? DEFAULT_ERROR_RETRY_SECONDS) * 1000;
    this.now = options.now ?? (() => Date.now());
  }

  async fetch<T>(url: string, options: UpstreamJsonOptions): Promise<CachedJson<T>> {
    const now = this.now();
    let entry = this.entries.get(url);
    // Least recently used first out: the Map's order is the order of last use, so the
    // hourly metadata every collection reads stays while documents nobody asks for go.
    if (entry) this.touch(url, entry);

    const young = options.maxAgeSeconds === undefined || now - (entry?.fetchedAt ?? 0) < options.maxAgeSeconds * 1000;
    if (entry?.hasValue && entry.freshUntil > now && young) {
      return this.answer<T>(entry, false);
    }
    if (entry?.hasValue && entry.staleUntil > now && entry.retryAfter > now) {
      return this.answer<T>(entry, true, entry.failure);
    }
    if (entry?.pending) {
      return entry.pending as Promise<CachedJson<T>>;
    }

    this.removeExpiredEntries(now);
    entry = this.entries.get(url) ?? this.createEntry(url);

    const request = this.fetchFresh<T>(url, entry, options);
    entry.pending = request as Promise<CachedJson<unknown>>;

    try {
      return await request;
    } finally {
      if (entry.pending === request) entry.pending = undefined;
    }
  }

  /**
   * Holds documents of `minChars` or more packed, outside the garbage collector's reach, and unpacks one for a reader
   * that asks for its `data`: of an operator's zones, 3 MB of text for some, the map keeps what it draws, and the
   * document is read again only when the next one comes, an hour later, or when one of its rules starts or ends. A list
   * of docks is read at each of its feed's collections: every 20 minutes for nearly all, each minute where a rider
   * looks, so one unpacked again within REREAD_MS stays parsed until the next one comes. A status document is held a
   * quarter of an hour for an error that seldom comes.
   */
  packWith(packer: DocumentPacker): void {
    this.packer = packer;
  }

  /** An answer from what is held: a packed document is unpacked once for it, when its `data` is first read. */
  private answer<T>(entry: CacheEntry, stale: boolean, failure?: unknown): CachedJson<T> {
    const { packed, text, fetchedAt } = entry;
    const said = { stale, fetchedAt, ...(failure !== undefined ? { failure } : {}) };
    if (!packed) return { data: (text !== undefined ? JSON.parse(text) : entry.value) as T, ...said };
    const unpack = this.packer!.unpack;
    const read = () => {
      const data = JSON.parse(unpack(packed)) as T;
      if (entry.packed === packed && entry.unpackedAt !== undefined) {
        const now = this.now(), again = now - entry.unpackedAt < REREAD_MS;
        entry.unpackedAt = now;
        if (again) { entry.value = data; entry.packed = undefined; }
      }
      return data;
    };
    let data: T | undefined;
    return { get data() { return data ??= read(); }, ...said };
  }

  /** Packs the document just held, unless it is small or another has come meanwhile. */
  private pack(entry: CacheEntry, text: string): void {
    if (!this.packer || text.length < this.packer.minChars) return;
    const { fetchedAt } = entry;
    this.packer.pack(text).then(packed => {
      if (entry.fetchedAt !== fetchedAt || !entry.hasValue) return;
      entry.packed = packed;
      entry.value = undefined;
      entry.text = undefined;
    }, (error: unknown) => console.warn(JSON.stringify({ event: 'upstream_pack_failed', error: error instanceof Error ? error.message : String(error) })));
  }

  /** Grows the cache to hold at least `entries` documents; it never shrinks. */
  reserve(entries: number): void {
    this.maxEntries = Math.max(this.maxEntries, Math.ceil(entries));
  }

  get size(): number { return this.entries.size; }
  get capacity(): number { return this.maxEntries; }

  /** Collector pacing prevents large country catalogs from bursting upstream quotas. */
  paceHost(hostname: string, intervalMs: number): void {
    this.hostIntervals.set(hostname, Math.max(0, intervalMs));
  }

  /**
   * A host whose licence lets its data be kept only so long (RETENTION_CAPS_MS in server/cadence.ts):
   * its status documents, which hold the vehicles, are served, fresh or stale, only until `maxAgeMs`
   * after their last_updated, or after they were fetched if that is earlier, and evictExpired drops
   * them then. Its metadata is kept as any other.
   */
  capHost(hostname: string, maxAgeMs: number): void {
    this.hostCaps.set(hostname, Math.max(0, maxAgeMs));
  }

  /**
   * Drops the documents past their stale window, which nothing may serve any more, and those of
   * capped hosts that pass their cap within `aheadMs`: run that often, it holds none past its cap.
   */
  evictExpired(aheadMs = 0): void {
    this.removeExpiredEntries(this.now(), aheadMs);
  }

  clear(): void {
    this.entries.clear();
    this.nextRequests.clear();
    this.hostHolds.clear();
  }

  /** The answer holding `host` back, while its Retry-After lasts. */
  private heldBy(host: string, now: number): UpstreamHttpError | undefined {
    const held = this.hostHolds.get(host);
    if (held && held.retryAt! > now) return held;
    this.hostHolds.delete(host);
    return undefined;
  }

  private async waitForHost(url: string): Promise<void> {
    const host = new URL(url).hostname;
    const interval = this.hostIntervals.get(host) ?? 0;
    if (!interval) return;
    const now = this.now();
    const start = Math.max(now, this.nextRequests.get(host) ?? 0);
    this.nextRequests.set(host, start + interval);
    if (start > now) await new Promise(resolve => setTimeout(resolve, start - now));
  }

  private async fetchFresh<T>(
    url: string,
    entry: CacheEntry,
    options: UpstreamJsonOptions
  ): Promise<CachedJson<T>> {
    // Whether the operator answered, and the request failed reading or checking what it sent.
    let answered = false;
    try {
      let data: T;
      let text: string;
      // A body cut off is asked for once more at once (cutOff); a second cut falls back as any failure.
      // So is a request whose token the host refuses, with a new token; a second 401 is a failure.
      let cutRetried = false;
      let renewed = false;
      for (;;) {
        if (this.hostIntervals.size) await this.waitForHost(url);
        const held = this.heldBy(new URL(url).hostname, this.now());
        if (held) throw held;
        answered = false;
        const authorization = options.auth ? await options.auth.authorization() : undefined;
        this.requests[documentKind(options)]++;
        const response = await this.fetcher(url, {
          headers: authorization ? { ...options.headers, Authorization: authorization } : options.headers,
          cache: 'no-store',
          signal: AbortSignal.timeout(options.timeoutMs),
        });
        answered = true;
        if (response.status === 401 && authorization && !renewed) {
          await response.body?.cancel();
          options.auth?.renew(authorization);
          renewed = true;
          console.warn(JSON.stringify({ event: 'upstream_token_refused', ...safeUpstreamTarget(url) }));
          continue;
        }
        if (!response.ok) {
          const body = await response.text().catch(() => '');
          const host = new URL(url).hostname;
          const limited = response.status === 429 || response.status === 503;
          const header = limited ? response.headers.get('retry-after') : null;
          const error = new UpstreamHttpError(response.status, host, /\bERR_[A-Z_]+\b/.exec(body)?.[0],
            limited ? retryAfterAt(header, this.now()) : undefined);
          // A 429, and a 503 that says when to come back: whether the host says, which Yoio's 200s don't hint at
          // (no rate-limit headers). A 503 alone, an outage's, is not logged here.
          if (response.status === 429 || header !== null) {
            console.warn(JSON.stringify({ event: 'upstream_rate_limited', ...safeUpstreamTarget(url), httpStatus: response.status,
              retryAfter: header?.slice(0, 40) ?? null }));
          }
          if (error.retryAt !== undefined && error.retryAt > (this.heldBy(host, this.now())?.retryAt ?? 0)) this.hostHolds.set(host, error);
          throw error;
        }
        try {
          text = await response.text();
          if (text.trim() === '') throw new UpstreamEmptyDocumentError(response.status, new URL(url).hostname);
          data = JSON.parse(text) as T;
          if (options.clockFromDate) {
            data = byOurClock(data, response.headers, this.now());
            text = JSON.stringify(data);
          }
          break;
        } catch (error) {
          if (cutRetried || !cutOff(error)) throw error;
          cutRetried = true;
          console.warn(JSON.stringify({ event: 'upstream_body_retry', ...safeUpstreamTarget(url), ...errorCode(error) }));
        }
      }
      options.validate?.(data);
      this.onDocument?.(url, data);
      const completedAt = this.now();
      entry.fetchedAt = completedAt;
      const status = documentKind(options) === 'status';
      entry.value = status ? undefined : data;
      entry.text = status ? text : undefined;
      entry.packed = undefined;
      entry.unpackedAt = status ? undefined : -Infinity;
      entry.hasValue = true;
      const cap = status ? this.hostCaps.get(new URL(url).hostname) : undefined;
      entry.keepUntil = cap === undefined ? Infinity : Math.min(completedAt, lastUpdated(data) ?? completedAt) + cap;
      entry.freshUntil = Math.min(entry.keepUntil, completedAt + options.freshSeconds * 1000);
      entry.staleUntil = Math.min(entry.keepUntil, entry.freshUntil + options.staleIfErrorSeconds * 1000);
      entry.retryAfter = 0;
      entry.failure = undefined;
      this.pack(entry, text);
      return { data, stale: false, fetchedAt: completedAt };
    } catch (error) {
      const failedAt = this.now();
      if (entry.hasValue && entry.staleUntil > failedAt) {
        entry.retryAfter = Math.max(failedAt + this.errorRetryMs, error instanceof UpstreamHttpError ? error.retryAt ?? 0 : 0);
        entry.failure = error;
        console.warn(JSON.stringify({
          event: 'upstream_stale_fallback',
          ...safeUpstreamTarget(url),
          ...(error instanceof UpstreamHttpError
            ? { httpStatus: error.status }
            : { errorType: error instanceof Error ? error.name : 'UnknownError', ...errorCode(error),
                stage: answered ? 'body' : 'request', ...statusAge(error) }),
        }));
        return this.answer<T>(entry, true, error);
      }

      this.entries.delete(url);
      throw error;
    }
  }

  private touch(url: string, entry: CacheEntry): void {
    this.entries.delete(url);
    this.entries.set(url, entry);
  }

  private createEntry(url: string): CacheEntry {
    while (this.entries.size >= this.maxEntries) {
      const leastRecentKey = this.entries.keys().next().value;
      if (leastRecentKey === undefined) break;
      this.entries.delete(leastRecentKey);
      this.evictions++;
    }

    const entry: CacheEntry = {
      fetchedAt: 0,
      freshUntil: 0,
      staleUntil: 0,
      keepUntil: Infinity,
      retryAfter: 0,
      hasValue: false,
    };
    this.entries.set(url, entry);
    return entry;
  }

  private removeExpiredEntries(now: number, aheadMs = 0): void {
    for (const [key, entry] of this.entries) {
      if (entry.hasValue && entry.staleUntil > now && entry.keepUntil > now + aheadMs) continue;
      // A request under way keeps its entry, but not a document it may no longer serve.
      if (!entry.pending) this.entries.delete(key);
      else if (entry.hasValue) { entry.hasValue = false; entry.value = undefined; entry.text = undefined; entry.packed = undefined; }
    }
  }
}

export const upstreamJsonCache = new UpstreamJsonCache();
