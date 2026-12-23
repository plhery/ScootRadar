import { AsyncLocalStorage } from 'node:async_hooks';
import { boundsCenter } from '../src/lib/geo';
import type { MapBounds, Vehicle } from '../src/lib/types';

/**
 * What the cache tells a collection under way, and hears back from it, without every collector
 * passing it down to its client: the app maps' clients read it to give their turns to a town
 * someone is looking at, and their sweeps to start where people look and to report each part
 * as it is done, which the map shows before the sweep ends.
 */
export interface CollectionScope {
  /** Someone is looking at the feed now. */
  urgent(): boolean;
  /** Where the last request for the feed looked, while it is watched. */
  focus(): MapBounds | undefined;
  /** The scooters the sweep has found so far, and the parts of the area it has finished. */
  progress(found: Vehicle[], swept: MapBounds[]): void;
  /**
   * The map showed none of the feed's positions when the collection started, so whoever looks at it waits
   * for its first scooters (PaceOptions.opening).
   */
  cold?(): boolean;
  /**
   * The sweep resumed one a restart stopped (SweepCheckpoints), which began at `startedAt`: what it has
   * found is as old as that sweep, not as the collection (sweepScope in birdApp.ts).
   */
  sweepStarted?(startedAt: number): void;
}

const scope = new AsyncLocalStorage<CollectionScope>();
export const withinCollection = <T>(collection: CollectionScope, run: () => Promise<T>): Promise<T> => scope.run(collection, run);
export const currentCollection = (): CollectionScope | undefined => scope.getStore();

/** The span a client's budget of requests covers. */
export const PACE_WINDOW_MS = 60_000;

/** How a client's requests may start besides its budget of a minute (Pacer). */
export interface PaceOptions {
  /**
   * Every request starts intervalMs after the one before, a collection someone is looking at too, as
   * all did until 8 November 2026: for a host that answers a burst badly, as Beam's with empty maps.
   */
  spaced?: boolean;
  /**
   * How many may start in any 60 seconds, when not 60 000 / intervalMs: more than an idle sweep's
   * spacing lets through, for a host whose limits count requests over longer spans (`spans`), as Bird's.
   */
  perMinute?: number;
  /**
   * Budgets over spans longer than the minute, which the client's own earlier requests count against
   * (`remember`): no first minute at the old spacing, then, as the client that remembers them waits
   * for the one it replaces to stop; one that does not says what to count for them (PaceSpan.spent).
   */
  spans?: readonly PaceSpan[];
  /**
   * A budget its requests share with other pacers' (PaceGate): a request starts once the pacer's own budgets
   * and the gate both let it.
   */
  gate?: PaceGate;
  /**
   * Given, the requests of a collection someone waits on with nothing shown (CollectionScope.cold) go before
   * those of the collections whose scooters still show, and this many of the minute's turns, and of each span's,
   * are kept for such a collection's first request, which every other request leaves: a town opened while
   * those someone looked at are swept again gets its first scooters at once, not when their minute frees a turn.
   */
  opening?: number;
  /**
   * When each collection first asked for a turn, shared by pacers a collection's requests take turns of in turn,
   * as Lime's accounts lend each other calls (LimeAccountPool): its first request is the opening one whichever
   * pacer it asks, and its others are not, where each pacer would give the first it saw of it a kept turn.
   */
  firstAsked?: WeakMap<CollectionScope, number>;
}

/** No more than `requests` start in any `ms`, and an idle sweep's only while fewer than `idle` have. */
export interface PaceSpan {
  ms: number; requests: number; idle: number;
  /** Of its `requests`, those kept for an opening request (PaceOptions.opening), when not as many as the minute's. */
  opening?: number;
  /**
   * How many count as started before the client did, evenly over the span up to its last minute, for a client that does
   * not know what the one it replaces sent, until it is told (`remember`): it keeps the old spacing through its first
   * minute too.
   */
  spent?: number;
}

/**
 * No more than `requests` start in any `ms`, counted across the pacers that share it (PaceOptions.gate): a
 * limit a host keeps on the address its calls come from, whichever account makes them, as Lime's (limeApp.ts).
 * A pacer held by it starts its next request when the oldest of those `requests` is `ms` old, in the order
 * the pacers' timers fall.
 *
 * Given `opening`, that many of its `requests` are kept for the first request of a collection someone waits on with
 * nothing shown (PaceOptions.opening), as each pacer keeps turns of its own for it: the others start while fewer than
 * `requests - opening` have.
 */
export class PaceGate {
  private readonly started: number[] = [];
  /**
   * The requests it held though their own pacer's budgets let them start, and how long in all, from then until they
   * started: how often its count is reached, which until 14 November 2026 only the calls' times could tell.
   */
  readonly held = { requests: 0, ms: 0 };
  private readonly opening: number;
  constructor(private readonly requests: number, private readonly ms: number, opening = 0) {
    this.opening = Math.max(0, Math.min(opening, requests - 1));
  }
  /**
   * When a request may next start: `now` while fewer than `requests` have started within `ms`, `requests - opening`
   * but for an opening request.
   */
  free(now: number, opening = false): number {
    while (this.started.length && this.started[0] <= now - this.ms) this.started.shift();
    const limit = this.requests - (opening ? 0 : this.opening);
    return this.started.length < limit ? now : this.started[this.started.length - limit] + this.ms;
  }
  start(now: number): void { this.started.push(now); }
  /** A request it held starts, `ms` after its own pacer would have let it. */
  heldFor(ms: number): void {
    this.held.requests++;
    this.held.ms += Math.max(0, ms);
  }
}

/**
 * Holds a client's requests to its host to a minute's worth at one every intervalMs, whichever
 * collections make them: no more than 60 000 / intervalMs start in any 60 seconds, and those of a
 * collection someone is looking at may start at once. Until 8 November 2026 they started intervalMs
 * apart, so a town of eight Lime views took 35 seconds, though Lime answers a view in half a second,
 * and answered 24 asked at once. The first minute after the client starts keeps the old spacing: a
 * deploy runs the new cache beside the old one for about a minute, and two budgets spent at once
 * would double the host's rate.
 *
 * An idle sweep's requests keep the old spacing, each intervalMs after the idle one before, so that
 * idle sweeps alone spend the minute's turns over the minute. From 8 November 2026 they could start
 * at once too, so after a quiet spell an idle Lime sweep could spend an account's twelve turns in six
 * seconds, and a town opened just after wait 50 seconds for its first view.
 *
 * A collection someone is looking at goes first, and an idle sweep of another town waits for the
 * turns it leaves. Until 25 October 2026 the turns went in the order asked, so a town opened while
 * idle sweeps ran shared Lime's one request every five seconds with them.
 *
 * Given `routineEvery`, one turn in that many, while an idle sweep waits, goes to the idle sweep that
 * began first, so that a town watched for long cannot hold back the others' sweeps past their feeds'
 * expiry: on 28 October 2026 a watched Münster took nearly every turn of ATOM's client for a
 * quarter of an hour, and Linköping's sweep of 18 views, a minute's work, took 932 seconds. A turn
 * kept so waits for the idle sweep's spacing.
 *
 * Given `spaced` (PaceOptions), every request keeps the spacing. Given `spans`, the requests of the
 * longest span count too, and an idle sweep leaves part of each span's to the towns someone opens.
 * Given `gate`, its requests also wait for a budget other pacers share. Given `opening`, a town opened with
 * nothing shown goes before those whose scooters still show, its first request on turns the others leave:
 * on 12 November 2026, while five Qick towns someone had looked at were swept again each minute, a town
 * opened beside them waited up to 30 seconds for its first scooters, behind their minute's turns.
 */
export class Pacer {
  /** How many requests may start in PACE_WINDOW_MS; unlimited for an interval of 0. */
  private readonly perWindow: number;
  private readonly spans: readonly PaceSpan[];
  /** How long a start counts: the minute, or the longest span. */
  private readonly keepMs: number;
  /** When the requests of the last keepMs started, oldest first. */
  private readonly started: number[] = [];
  /** No request starts before this. */
  private heldUntil: number;
  /** When the last request that keeps the spacing started: an idle sweep's, or any when every request is spaced. */
  private lastSpaced = -Infinity;
  private readonly spaced: boolean;
  private readonly gate?: PaceGate;
  /** The turns kept for an opening request (PaceOptions.opening); undefined, every request someone looks at ranks alike. */
  private readonly opening?: number;
  /**
   * The requests waiting, each with when the gate began to hold it, once its own budgets let it start but the gate
   * did not, in the order they go by rank: 0 a collection's first request while someone waits on it with nothing
   * shown (PaceOptions.opening), 1 its others, 2 any other someone is looking at, 3 an idle sweep's.
   */
  private readonly waiting: { urgent: boolean; rank: number; began: number; go: () => void; gatedFrom?: number }[] = [];
  /** When each collection first asked for a turn, here or of the pacers it shares them with (PaceOptions.firstAsked). */
  private readonly began: WeakMap<CollectionScope, number>;
  /** The starts before this are PaceSpan.spent's, counted until `remember` tells the real ones. */
  private assumedBefore = -Infinity;
  /** The turns given in a row to collections someone is looking at while an idle sweep waited. */
  private urgentTurns = 0;
  private timer?: ReturnType<typeof setTimeout>;
  constructor(private readonly intervalMs: number, private readonly now: () => number = Date.now, startAt = 0,
    private readonly routineEvery = Infinity, options: PaceOptions = {}) {
    this.heldUntil = startAt;
    this.spaced = options.spaced ?? false;
    this.gate = options.gate;
    this.began = options.firstAsked ?? new WeakMap();
    this.perWindow = intervalMs > 0 ? Math.max(1, options.perMinute ?? Math.floor(PACE_WINDOW_MS / intervalMs)) : Infinity;
    if (options.opening !== undefined) this.opening = Math.max(0, Math.min(options.opening, this.perWindow - 1));
    this.spans = intervalMs > 0 ? options.spans ?? [] : [];
    this.keepMs = Math.max(PACE_WINDOW_MS, ...this.spans.map(span => span.ms));
    const spent = this.spans.filter(span => span.spent);
    if (this.perWindow === Infinity || (this.spans.length && !spent.length)) return;
    // As if the minute before it starts had been spent at one request every intervalMs, on the turns not kept for
    // an opening request: the others keep the old spacing through the minute, and an opening one need not.
    const from = Math.max(startAt, now());
    for (const { ms, spent: count = 0 } of spent) {
      for (let i = 0; i < count; i++) this.started.push(from - ms + i * (ms - PACE_WINDOW_MS) / count);
    }
    this.started.sort((a, b) => a - b);
    if (spent.length) this.assumedBefore = from - PACE_WINDOW_MS;
    for (let i = 0; i < this.perWindow - (this.opening ?? 0); i++) this.started.push(from - PACE_WINDOW_MS + i * intervalMs);
  }

  /** When its requests of the longest span started, as `remember` takes them back after a restart. */
  history(): number[] {
    this.forget(this.now());
    return [...this.started];
  }

  /**
   * Counts requests made before it started, by the client it replaces, against its budgets: an idle
   * sweep's spacing too, as if the last of them had been one. They take the place of those it assumed (PaceSpan.spent).
   */
  remember(starts: readonly number[]): void {
    const now = this.now();
    while (this.started.length && this.started[0] < this.assumedBefore) this.started.shift();
    this.assumedBefore = -Infinity;
    const known = starts.filter(at => Number.isFinite(at) && at <= now && at > now - this.keepMs);
    if (!known.length || this.perWindow === Infinity) return;
    this.started.push(...known);
    this.started.sort((a, b) => a - b);
    this.lastSpaced = Math.max(this.lastSpaced, this.started.at(-1)!);
    clearTimeout(this.timer);
    this.timer = undefined;
    this.release();
  }

  /** Resolves when the next request may start. */
  turn(): Promise<void> {
    const collection = currentCollection();
    const urgent = collection?.urgent() ?? false;
    const rank = this.rankOf(collection);
    const began = (collection && this.began.get(collection)) ?? this.now();
    if (collection) this.began.set(collection, began);
    return new Promise(go => {
      const after = this.waiting.findIndex(other => other.rank > rank);
      if (after < 0) this.waiting.push({ urgent, rank, began, go });
      else this.waiting.splice(after, 0, { urgent, rank, began, go });
      // The turn awaited may have been an idle sweep's spacing, which this one need not keep.
      clearTimeout(this.timer);
      this.timer = undefined;
      this.release();
    });
  }

  /** Where the collection's next request goes in line (waiting's rank): it asks for a turn now. */
  private rankOf(collection: CollectionScope | undefined): number {
    if (!collection?.urgent()) return 3;
    return this.opening === undefined || !collection.cold?.() ? 2 : this.began.has(collection) ? 1 : 0;
  }

  /** How long a request asked for now would wait, were nobody ahead of it. */
  wait(): number {
    const now = this.now();
    return Math.max(0, this.nextStart(now, currentCollection()?.urgent() ?? false) - now);
  }

  /**
   * When a request someone is looking at, asked for now, would start: after those someone is looking
   * at already waiting here, each taking the next turn the minute's budget frees. An estimate, to choose
   * between clients (LimeAccountPool): a turn kept for an idle sweep (routineEvery) can make it later. The current collection's opening request (PaceOptions.opening)
   * comes after the opening ones alone and may take the turns kept for it, the gate's too; its others after
   * those someone waits on with nothing shown.
   */
  urgentStartAt(): number {
    const now = this.now();
    const rank = Math.min(2, this.rankOf(currentCollection()));
    const opening = rank === 0;
    const ahead = this.waiting.filter(waiter => waiter.urgent && waiter.rank <= rank).length;
    this.forget(now);
    let at = now;
    if (this.perWindow !== Infinity) {
      const limit = this.perWindow - (opening ? 0 : this.opening ?? 0);
      const minute = this.started.filter(start => start > now - PACE_WINDOW_MS).slice(-limit);
      const turns = [...Array<number>(limit - minute.length).fill(now), ...minute.map(start => start + PACE_WINDOW_MS)];
      at = turns[ahead % limit] + Math.floor(ahead / limit) * PACE_WINDOW_MS;
      // Those ahead take turns of the longer spans too.
      for (const span of this.spans) {
        const left = Math.max(1, span.requests - (opening ? 0 : this.keptOf(span)) - ahead);
        if (this.started.length >= left) at = Math.max(at, this.started[this.started.length - left] + span.ms);
      }
    }
    const spacing = this.spaced ? this.lastSpaced + this.intervalMs * (ahead + 1) : -Infinity;
    return Math.max(this.heldUntil, at, spacing, this.gate?.free(now, opening) ?? -Infinity);
  }

  /** No request starts before `at`, as when the host asks to wait. */
  holdUntil(at: number): void {
    if (at <= this.heldUntil) return;
    this.heldUntil = at;
    clearTimeout(this.timer);
    this.timer = undefined;
    this.release();
  }

  /** When the budgets, and the spacing a request of this kind keeps, next let it start. */
  private nextStart(now: number, urgent: boolean): number {
    return Math.max(this.ownStart(now, urgent), this.gate?.free(now) ?? -Infinity);
  }

  /**
   * When the pacer's own budgets and spacing, without the gate's, next let a request of this kind start: all its
   * budgets for an opening request (PaceOptions.opening), all but the turns kept for one for any other.
   */
  private ownStart(now: number, urgent: boolean, opening = false): number {
    this.forget(now);
    const spans = this.spans.map(span => {
      const limit = span.requests - (opening ? 0 : this.keptOf(span));
      return this.free(now, urgent ? limit : Math.min(span.idle, limit), span.ms);
    });
    const spacing = urgent && !this.spaced ? -Infinity : this.lastSpaced + this.intervalMs;
    return Math.max(this.heldUntil, this.free(now, this.perWindow - (opening ? 0 : this.opening ?? 0), PACE_WINDOW_MS), spacing, ...spans);
  }

  /** When fewer than `limit` have started within `ms`: once the limit-th latest start is that old. */
  private free(now: number, limit: number, ms: number): number {
    return limit < 1 ? Infinity : this.started.length < limit ? now : this.started[this.started.length - limit] + ms;
  }

  /** A span's turns kept for an opening request. */
  private keptOf(span: PaceSpan): number { return span.opening ?? this.opening ?? 0; }

  private forget(now: number): void {
    while (this.started.length && this.started[0] <= now - this.keepMs) this.started.shift();
  }

  private release(): void {
    while (this.timer === undefined && this.waiting.length) {
      const now = this.now();
      const { index, idleWaits } = this.next(now);
      const waiter = this.waiting[index];
      const own = this.ownStart(now, waiter.urgent, waiter.rank === 0), shared = this.gate?.free(now, waiter.rank === 0) ?? -Infinity;
      const start = Math.max(own, shared);
      if (start > now) {
        // Its own budgets let it start before the gate does: the gate holds it from then (PaceGate.held).
        if (shared > own) waiter.gatedFrom ??= Math.max(now, own);
        this.timer = setTimeout(() => { this.timer = undefined; this.release(); }, start - now);
        return;
      }
      if (this.perWindow !== Infinity) this.started.push(now);
      this.gate?.start(now);
      if (waiter.gatedFrom !== undefined) this.gate?.heldFor(now - waiter.gatedFrom);
      if (!waiter.urgent || this.spaced) this.lastSpaced = now;
      this.urgentTurns = idleWaits && waiter.urgent ? this.urgentTurns + 1 : 0;
      this.waiting.splice(index, 1);
      waiter.go();
    }
  }

  /**
   * The first in line, but the idle sweep that began first when its turn is kept for it, unless an opening
   * request waits, which the turns kept for it let start when no other may, or a longer span has no turn left for
   * an idle sweep, which those someone is looking at then need not wait for.
   */
  private next(now: number): { index: number; idleWaits: boolean } {
    let oldest = -1;
    this.waiting.forEach((waiter, index) => {
      if (!waiter.urgent && (oldest < 0 || waiter.began < this.waiting[oldest].began)) oldest = index;
    });
    const kept = oldest >= 0 && this.urgentTurns >= this.routineEvery - 1 && this.waiting[0].rank > 0 &&
      this.spans.every(span => this.free(now, Math.min(span.idle, span.requests - this.keptOf(span)), span.ms) <= now);
    return { index: kept ? oldest : 0, idleWaits: oldest >= 0 };
  }
}

/** How far a view is from where people look, in degrees of latitude: 0 for one that meets it. */
function offFocus(view: MapBounds, focus: MapBounds): number {
  const [lat] = boundsCenter(focus);
  const scale = Math.cos(lat * Math.PI / 180);
  const dLat = Math.max(focus.south - view.north, view.south - focus.north, 0);
  const dLng = Math.max(focus.west - view.east, view.west - focus.east, 0) * scale;
  return Math.hypot(dLat, dLng);
}

/** The views that meet where people look first, then the nearest; in their own order when nobody looks. */
export function nearestFirst<T>(views: readonly T[], boundsOf: (view: T) => MapBounds): T[] {
  const focus = currentCollection()?.focus();
  if (!focus) return [...views];
  return views.map((view, index) => ({ view, index, off: offFocus(boundsOf(view), focus) }))
    .sort((a, b) => a.off - b.off || a.index - b.index).map(({ view }) => view);
}

/** Takes from the queue the view nearest where people look now, which may have moved since the sweep began. */
export function takeNearest<T>(queue: T[], boundsOf: (view: T) => MapBounds): T | undefined {
  const focus = currentCollection()?.focus();
  if (!focus || queue.length < 2) return queue.shift();
  let best = 0, bestOff = Infinity;
  for (let i = 0; i < queue.length && bestOff > 0; i++) {
    const off = offFocus(boundsOf(queue[i]), focus);
    if (off < bestOff) { best = i; bestOff = off; }
  }
  return queue.splice(best, 1)[0];
}

/** How often a sweep reports what it has found: often enough for the map, which asks every few seconds. */
export const PROGRESS_EVERY_MS = 2_000;

/**
 * Reports a sweep's progress to the cache, at most every PROGRESS_EVERY_MS: the parts it has
 * finished, and the scooters it has found, which `found` lists as the feed will publish them. Parts
 * done within that of the last report are reported once it is over, not with the next part done: on
 * 10 November 2026 Charlotte's first eight Bird views were answered within two seconds, and the map
 * showed the first one's two scooters, of 41, until the ninth answered, 16 seconds later.
 */
export class SweepProgress {
  private readonly swept: MapBounds[] = [];
  private reportedAt = -Infinity;
  private timer?: ReturnType<typeof setTimeout>;
  constructor(private readonly found: () => Vehicle[], private readonly now: () => number = Date.now) {}

  done(...parts: MapBounds[]): void {
    this.swept.push(...parts);
    const collection = currentCollection();
    if (!collection || this.timer) return;
    const wait = this.reportedAt + PROGRESS_EVERY_MS - this.now();
    if (wait <= 0) this.report(collection);
    else this.timer = setTimeout(() => { this.timer = undefined; this.report(collection); }, wait);
  }

  /** The cache hears nothing more once the collection has ended (scooter-cache.ts). */
  private report(collection: CollectionScope): void {
    this.reportedAt = this.now();
    collection.progress(this.found(), [...this.swept]);
  }
}
