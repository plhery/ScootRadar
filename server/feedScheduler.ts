import { reportError } from './errorReporting';
import { VEHICLE_MAX_AGE_MS } from '../src/lib/dataFreshness';
import type { MapBounds } from '../src/lib/types';

export interface ScheduledFeed {
  id: string;
  host: string;
  /** An upstream with a lower request quota can scan idle areas less often. */
  idleIntervalMs?: number;
  /** How long a request keeps it watched, when not the scheduler's watchMs: less long under a tight quota. */
  watchMs?: number;
  /**
   * How long after a collection started a request or its watch starts the next, when not the scheduler's
   * activeIntervalMs: longer where one costs much of a small quota, as a Bird area's sweep.
   */
  activeIntervalMs?: number;
  /**
   * How long after a collection started a view too wide to show single scooters (demand's `wide`) starts
   * the next, in the background: often enough that its positions, shown 15 minutes, never go. Such a view
   * otherwise had it collected every active interval, as a street's does, for groups of scooters that read
   * the same a few minutes on: on 10 November 2026 the six Lime groups nearest the middle of Berlin, which
   * the map opens on at zoom 13 in its time zone, took 65% of Lime's collection time. Without it, a wide
   * view watches the feed as any other.
   */
  wideIntervalMs?: number;
  /**
   * Its client paces every request on the host, whatever the collection: it waits on that pace,
   * not on the cache, so it takes one of its host's slots but none of the shared ones.
   */
  paced?: boolean;
  /** An independently paced account within the host has its own collection slots. */
  concurrencyKey?: string;
  /**
   * Its client keeps one turn in so many for an idle sweep while one waits (Pacer's routineEvery), so
   * one idle sweep may start while the towns someone looks at hold its slots: the turns kept for it
   * would otherwise go unused. Its idle feeds due go nearest their expiry first.
   */
  keepsIdleTurns?: boolean;
  /** Where in its idle interval it is collected, in [0, 1), when not where its id puts it (idPhase). */
  idlePhase?: number;
  /**
   * If a collection started then is of its town's night, when the operator may hide its scooters, when
   * the night ends: the next is then, not a whole idle interval on. A failed collection is retried by
   * night only while that may keep the feed from expiring (idleGraceMs), then when the night ends.
   */
  nightEnds?: (time: number) => number | undefined;
  /** How long past its idle interval it may go without a successful collection before it expires (ownIdleExpiries). */
  idleGraceMs?: number;
  /**
   * A shorter idle interval while it holds, and where in it the feed is collected, in [0, 1): a Ryde group
   * is swept every day, not every three, while someone has opened its city within the week (rydeApp.ts).
   * Only when its next idle sweep falls changes (hasten): its scooters expire by idleIntervalMs still, and
   * it is late by it.
   */
  idleSooner?: () => { intervalMs: number; phase: number } | undefined;
  /**
   * The latest its next idle collection may start, asked as a collection ends, when that is before its turn:
   * a Lime standby group's, when the national positions it stood by for pass the age the map shows them to
   * (withLimeStandby). Never sooner than an active interval after the collection started.
   */
  dueBy?: (time: number) => number | undefined;
  /**
   * When its collection may start, asked once its turn has come and again until it does: now or before for at once,
   * later while its client keeps the requests it would take for others, as a Lime account near the most Lime lets it
   * ask in an hour (LimeAccountPool.startsAt). Until then it waits without a slot (`held`), and the feeds behind it go.
   */
  startsAt?: (now: number, view: CollectionView) => number;
}

/** What a feed's client is told to say when its collection may start (startsAt). */
export interface CollectionView {
  /** When its last collection started, if it had one. */
  startedAt?: number;
  /** Someone looks at it, closely or in a view too wide to show single scooters. */
  looked: boolean;
  /** The map shows its last positions, of every kind a request asks for. */
  shown: boolean;
}

/** What a collection reports back: a failed one is retried sooner than an idle feed is due. */
export interface CollectionOutcome {
  failed: boolean;
  /** When the source lets itself be asked again, if it said (a Retry-After): a failed feed is not retried before. */
  retryAt?: number;
}

/**
 * Why a collection started. always: a source collected every active interval.
 * wake: a request asked for a feed collected over an active interval ago.
 * late: an idle feed on a paced host, about to expire, woken as if asked for.
 * watched: a feed someone has looked at recently. wide: a feed a view too wide
 * to show single scooters keeps shown (wideIntervalMs). idle: nobody looks.
 * retry: an idle feed whose last collection failed.
 */
export type CollectionReason = 'always' | 'wake' | 'late' | 'watched' | 'wide' | 'idle' | 'retry';
export type FeedCadenceMode = 'always' | 'watched' | 'idle';

/** What a collection under way can ask of the scheduler (sweeps.ts). */
export interface CollectionAttention {
  /** Someone is looking at the feed: a request is waiting for it, or one has asked within the watch, a wide view's too. */
  urgent(): boolean;
  /** Where the last request for the feed looked, while it is watched, or kept shown for a wide view. */
  focus(): MapBounds | undefined;
}

export interface SchedulerOptions<T extends ScheduledFeed> {
  /** How often always-fast and watched feeds are collected. */
  activeIntervalMs: number;
  /** How often the other feeds are collected. */
  idleIntervalMs: number;
  /** How long a request keeps a feed watched. */
  watchMs: number;
  /**
   * The first retry of a failed idle feed; it doubles, up to half the idle interval, but for one last try a minute
   * before the feed would expire (expiresAfter) where the next would come after.
   */
  retryMs: number;
  /**
   * How long after its last successful collection a feed's scooters expire, which the cache decides (cadence.ts):
   * its idle interval and ten minutes, for most. Without it, no last try is made before.
   */
  expiresAfter?: (feed: T) => number;
  /** Feeds collected every active interval whether or not anyone looks. */
  alwaysFast: (feed: T) => boolean;
  /** When a restored feed last started a successful collection, so a restart does not collect everything at once. */
  lastCollectedAt?: (feed: T) => number | undefined;
  /** When a restored feed's last collection was, if it failed: it is retried from then, as after any failure (restoredFrom). */
  lastFailedAt?: (feed: T) => number | undefined;
  /** Where in the idle interval the feed's collections fall, in [0, 1): its idlePhase, or idPhase by default. */
  phase?: (feed: T) => number;
  /** If a night ban holds then where the feed's scooters are, when it ends (feedCurfewEnds). */
  curfewEnds?: (feed: T, time: number) => number | undefined;
  /**
   * Whether the map still shows the feed's last positions, which a wide view then has collected in the
   * background (wideIntervalMs): by default those of a collection started under 15 minutes ago.
   */
  showsPositions?: (feed: T, now: number) => boolean;
  onStart?: (feed: T, reason: CollectionReason) => void;
  /** A collection a request asked for, whose watch lapsed before it started, is no longer asked for (lapse). */
  onLapse?: (feed: T) => void;
}

export const DEFAULT_SCHEDULE = { activeIntervalMs: 60_000, idleIntervalMs: 20 * 60_000, watchMs: 10 * 60_000, retryMs: 60_000 };
const MAX_RUNNING = 6;
const MAX_RUNNING_PER_HOST = 2;
// New feeds joining a catalog the cache holds come due this many at a time, a stage this far apart.
const WARM_UP_STAGE_SIZE = MAX_RUNNING;
const WARM_UP_STAGE_MS = 15_000;
// A failed feed's last try before it would expire, where its retries' doubling would wait past that: on 28 November
// 2026 Yoio refused Göttingen from 03:37:44 UTC, retried at 03:38:44, 03:40:45 and 03:44:45, and the next, at 03:52:45,
// came after it expired at 03:47:44 (SCOOTRADAR-CACHE-6N).
const LAST_TRY_MS = 60_000;
// An idle feed on a paced host this long past its interval is woken: five minutes later, its interval
// plus ten, it would expire (cadence.ts).
const LATE_MS = 5 * 60_000;
// A feed that waits for its client's requests (startsAt) is asked again after this long at most.
const HELD_RECHECK_MS = 15_000;
// The collections due when a night ends fall over this long after it, each at its phase's share, as a
// night's views of a town leave many of its groups due then.
const NIGHT_END_SPREAD_MS = 15 * 60_000;

/** What the cache saved of a feed's last collection (FeedSnapshot): when it ended, whether it failed, when the last success did. */
export interface SavedCollection {
  failed: boolean;
  attemptedAt: number;
  collectedAt?: number;
}

/**
 * The scheduler's lastCollectedAt and lastFailedAt of the feeds a restart restores from their saved records
 * (scooter-cache.ts): a feed's last success, failed since or not, and its failure, if its last collection failed.
 * Until the week review of 24 November 2026 (C4), a failed record gave neither: the feed was taken for one never
 * collected, read at once on a restart at any hour, its back-off and its night rule lost (nextDue). A record saved
 * before collectedAt existed gives its last collection's time, if it succeeded.
 */
export function restoredFrom<T extends ScheduledFeed>(saved: (feed: T) => SavedCollection | undefined):
  Pick<SchedulerOptions<T>, 'lastCollectedAt' | 'lastFailedAt'> {
  return {
    lastCollectedAt: feed => {
      const record = saved(feed);
      return record?.collectedAt ?? (record && !record.failed ? record.attemptedAt || undefined : undefined);
    },
    lastFailedAt: feed => {
      const record = saved(feed);
      return record?.failed ? record.attemptedAt || undefined : undefined;
    },
  };
}

/** A stable fraction in [0, 1) from the feed id (FNV-1a). */
export function idPhase(id: string): number {
  let hash = 0x811c9dc5;
  for (let i = 0; i < id.length; i++) hash = Math.imul(hash ^ id.charCodeAt(i), 0x01000193);
  return (hash >>> 0) / 2 ** 32;
}

/**
 * Independent due times and host slots keep an operator outage from blocking
 * other operators. Feeds nobody looks at are collected every idle interval, at
 * a phase of their own so they don't all come due together; a request marks the
 * feeds it covers as watched, which collects them every active interval, and
 * at once when their last collection is older than that.
 */
export class FeedScheduler<T extends ScheduledFeed> {
  private definitions: T[] = [];
  private readonly byId = new Map<string, T>();
  private readonly due = new Map<string, number>();
  private readonly running = new Map<string, T>();
  private readonly startedAt = new Map<string, number>();
  // When each feed's last successful collection started: its scooters expire an idle interval and a grace after.
  private readonly collectedAt = new Map<string, number>();
  private readonly failures = new Map<string, number>();
  private readonly watchedSince = new Map<string, number>();
  private readonly watchedUntil = new Map<string, number>();
  // Since and until when a view too wide to show single scooters keeps a feed with a wideIntervalMs shown.
  private readonly glancedSince = new Map<string, number>();
  private readonly glancedUntil = new Map<string, number>();
  // The collections such views started in the background, until they start.
  private readonly glancing = new Set<string>();
  private readonly focusOf = new Map<string, MapBounds>();
  // Collections a request asked for, until they finish or their watch lapses before they start.
  private readonly woken = new Set<string>();
  // Of those, the feeds whose last collection left out a kind the request asks for (demand's `lacking`).
  private readonly lacked = new Set<string>();
  // Of those woken, the idle feeds woken because they were late, one per paced host at a time.
  private readonly late = new Set<string>();
  private readonly waiters = new Map<string, Set<() => void>>();
  private readonly options: SchedulerOptions<T>;
  private timer?: ReturnType<typeof setTimeout>;
  private stopped = true;
  // Before then no feed can be late (wakeLate): the earliest a paced feed neither asked for nor being collected becomes so.
  private lateCheckAt = -Infinity;

  constructor(private readonly collect: (feed: T, attention: CollectionAttention) => Promise<CollectionOutcome | void>,
    options: Partial<SchedulerOptions<T>> = {}) {
    this.options = { ...DEFAULT_SCHEDULE, alwaysFast: () => false, ...options };
  }

  setFeeds(definitions: T[]): void {
    this.definitions = definitions;
    this.lateCheckAt = -Infinity;
    const now = Date.now();
    const ids = new Set(definitions.map(feed => feed.id));
    for (const map of [this.due, this.startedAt, this.collectedAt, this.failures, this.watchedSince, this.watchedUntil,
      this.glancedSince, this.glancedUntil, this.focusOf, this.byId]) {
      for (const id of map.keys()) if (!ids.has(id)) map.delete(id);
    }
    for (const set of [this.glancing, this.lacked]) for (const id of set) if (!ids.has(id)) set.delete(id);
    for (const id of this.woken) if (!ids.has(id) && !this.running.has(id)) this.settle(id);
    const added: T[] = [];
    for (const feed of definitions) {
      this.byId.set(feed.id, feed);
      if (this.due.has(feed.id) || this.running.has(feed.id)) continue;
      const last = this.options.lastCollectedAt?.(feed), failedAt = this.options.lastFailedAt?.(feed);
      // A feed without a record waits behind the restored ones already overdue: it has no positions to lose.
      if (!last && !failedAt) { added.push(feed); continue; }
      if (last) this.collectedAt.set(feed.id, last);
      // One whose last collection failed is retried from then, as after any failure, by day at once as before, and
      // expires from its last success (restoredFrom).
      if (failedAt) this.failures.set(feed.id, 1);
      const started = failedAt || last!;
      this.startedAt.set(feed.id, started);
      // A restored feed keeps its turn, even one gone by, so a restart goes on with the longest overdue
      // rather than in the catalog's order. After the stall of 24 October 2026, feeds 29 minutes old
      // waited behind ones of 21, and expired (30) on the restart at 19:59. One gone by at night in its
      // town waits for the night's end, unless that would let the feed expire (byNight): a daily app map
      // that failed at its turn at 20:30 was read at 02:00 when the cache restarted (week review of
      // 24 November 2026, C4).
      this.due.set(feed.id, this.byNight(feed, this.nextDue(feed, started, started, Boolean(failedAt)), now, this.expiresAt(feed)));
    }
    this.warmUp(added, now, added.length < definitions.length);
    this.pump();
  }

  /**
   * Feeds without a record joining feeds the cache already holds come due a stage at a time, taking
   * their hosts in turn. A deploy on 24 October 2026 added 202 feeds, all due at once, and the
   * feeds already on the map waited behind their slow first collections for over half an hour, some
   * until they expired. An always-fast feed, any feed of a cold start (`staged` false) and a feed a
   * request asks for (demand) are collected at once.
   */
  private warmUp(added: T[], now: number, staged: boolean): void {
    const byHost = new Map<string, T[]>();
    for (const feed of added) {
      if (!staged || this.options.alwaysFast(feed)) { this.due.set(feed.id, now); continue; }
      const queue = byHost.get(feed.host);
      if (queue) queue.push(feed); else byHost.set(feed.host, [feed]);
    }
    const queues = [...byHost.values()];
    for (let turn = 0, index = 0; queues.some(queue => queue.length > turn); turn++) {
      for (const queue of queues) {
        if (turn < queue.length) this.due.set(queue[turn].id, now + Math.floor(index++ / WARM_UP_STAGE_SIZE) * WARM_UP_STAGE_MS);
      }
    }
  }

  start(): void { this.stopped = false; this.pump(); }
  stop(): void { this.stopped = true; clearTimeout(this.timer); }

  /**
   * Marks the feeds as watched. Those last collected over an active interval
   * ago are collected at once, or their collection under way now counts as
   * asked for; the others are collected an active interval after their last.
   * `focus` is where the request looked, which their sweeps collect first.
   * Returns the feeds it collects at once: not those whose collection was under way.
   *
   * `wide` is a view too wide to show single scooters. A feed with a wideIntervalMs is then not watched
   * but kept shown: while the map shows its last positions, it is collected again only once its last
   * collection started that long ago. That collection takes its turn after the towns people look at
   * closely and before the idle sweeps, with an idle sweep's slots, and is not said to be refreshing.
   * Once its positions are too old to show, it is collected as for any request, so the view is no
   * longer empty of it than a street's. A feed someone also watches closely is left to that watch.
   *
   * `lacking` are the feeds whose last collection left out a kind the request asks for, as a Lime group swept for
   * scooters alone asked for bikes (lacksKinds in scooterSnapshots.ts): their positions show, but not those of that
   * kind, so they are collected at once, whenever their last collection started, as for any request even in a wide
   * view; but not one whose last collection failed, which keeps to its retries.
   */
  demand(ids: Iterable<string>, now = Date.now(), focus?: MapBounds, wide = false, lacking: ReadonlySet<string> = new Set()): string[] {
    const started: string[] = [];
    let changed = false;
    for (const id of ids) {
      const feed = this.byId.get(id);
      if (!feed) continue;
      const glance = wide && feed.wideIntervalMs !== undefined;
      const lacks = lacking.has(id) && !this.failures.has(id);
      if (glance) {
        if (!this.glanced(id, now)) this.glancedSince.set(id, now);
        this.glancedUntil.set(id, now + (feed.watchMs ?? this.options.watchMs));
        if (this.watched(id, now) && !lacks) continue;
      } else {
        if (!this.watched(id, now)) this.watchedSince.set(id, now);
        this.watchedUntil.set(id, now + (feed.watchMs ?? this.options.watchMs));
      }
      if (focus) this.focusOf.set(id, focus);
      if (this.options.alwaysFast(feed) || this.woken.has(id)) continue;
      const background = glance && this.shows(feed, now) && !lacks;
      // A collection already under way answers the request.
      if (this.running.has(id)) { if (!background) this.woken.add(id); continue; }
      const interval = background ? Math.max(feed.wideIntervalMs!, this.activeInterval(feed)) : this.activeInterval(feed);
      const target = lacks ? now : (this.startedAt.get(id) ?? -Infinity) + interval;
      if (target <= now) {
        if (lacks) this.lacked.add(id);
        if (background) this.glancing.add(id);
        else { this.woken.add(id); started.push(id); }
        this.due.set(id, now);
        changed = true;
      } else if (!glance && target < (this.due.get(id) ?? Infinity)) {
        // A wide view sets nothing ahead: its next request starts the collection, if it still looks.
        this.due.set(id, target);
        changed = true;
      }
    }
    if (changed) this.pump();
    return started;
  }

  /** A collection a request asked for is queued or under way. */
  refreshing(id: string): boolean { return this.woken.has(id); }

  /** When the feed's collection under way began; none while it waits for its turn, nor between two. */
  collectingSince(id: string): number | undefined { return this.running.has(id) ? this.startedAt.get(id) : undefined; }

  /**
   * Of those queued, one that waits for its client's requests (ScheduledFeed.startsAt), for minutes maybe, not for a
   * slot: the map shows what it has of the feed meanwhile, rather than that more is coming.
   */
  held(id: string, now = Date.now()): boolean {
    const feed = this.byId.get(id);
    return feed?.startsAt !== undefined && this.woken.has(id) && !this.running.has(id) && this.startsAt(feed, now) > now;
  }

  private startsAt(feed: T, now: number): number {
    return feed.startsAt?.(now, { startedAt: this.startedAt.get(feed.id), looked: this.watched(feed.id, now) || this.glanced(feed.id, now),
      shown: this.shows(feed, now) && !this.lacked.has(feed.id) }) ?? now;
  }

  /**
   * Resolves with true once the feeds' current collections have finished, or the first of them with
   * `first`, or with false after timeoutMs.
   */
  wait(ids: Iterable<string>, timeoutMs: number, first = false): Promise<boolean> {
    const pending = [...ids].filter(id => this.woken.has(id) || this.running.has(id));
    if (!pending.length) return Promise.resolve(true);
    return new Promise(resolve => {
      let left = first ? 1 : pending.length;
      const callbacks = new Map<string, () => void>();
      const finish = (collected: boolean) => {
        clearTimeout(timer);
        for (const [id, callback] of callbacks) this.waiters.get(id)?.delete(callback);
        resolve(collected);
      };
      const timer = setTimeout(() => finish(false), timeoutMs);
      for (const id of pending) {
        const callback = () => { callbacks.delete(id); if (--left === 0) finish(true); };
        callbacks.set(id, callback);
        const set = this.waiters.get(id) ?? new Set();
        set.add(callback);
        this.waiters.set(id, set);
      }
    });
  }

  /**
   * When the feed went onto the active interval: 0 for an always-fast feed, the
   * start of its watch for a watched one, undefined while it is idle.
   */
  fastSince(id: string, now = Date.now()): number | undefined {
    const feed = this.byId.get(id);
    if (!feed) return undefined;
    if (this.options.alwaysFast(feed)) return 0;
    return this.watched(id, now) ? this.watchedSince.get(id) : undefined;
  }

  mode(feed: T, now = Date.now()): FeedCadenceMode {
    return this.options.alwaysFast(feed) ? 'always' : this.watched(feed.id, now) ? 'watched' : 'idle';
  }

  modes(now = Date.now()): Record<FeedCadenceMode, number> {
    const counts = { always: 0, watched: 0, idle: 0 };
    for (const feed of this.definitions) counts[this.mode(feed, now)]++;
    return counts;
  }

  private watched(id: string, now: number) { return (this.watchedUntil.get(id) ?? 0) > now; }
  private glanced(id: string, now: number) { return (this.glancedUntil.get(id) ?? 0) > now; }
  private shows(feed: T, now: number): boolean {
    return this.options.showsPositions?.(feed, now) ?? (this.collectedAt.get(feed.id) ?? -Infinity) + VEHICLE_MAX_AGE_MS > now;
  }

  private activeInterval(feed: T): number { return feed.activeIntervalMs ?? this.options.activeIntervalMs; }

  /**
   * Sets the idle feeds' next sweeps again, once their idleSooner starts to hold: each is due at its turn of
   * the shorter interval, now if that has gone by, or at the end of its town's night if it is night there.
   * Never later than it was due, and not a feed being collected, asked for or retried.
   */
  hasten(ids: Iterable<string>, now = Date.now()): void {
    let changed = false;
    for (const id of ids) {
      const feed = this.byId.get(id), started = this.startedAt.get(id);
      if (!feed || started === undefined || this.running.has(id) || this.woken.has(id) || this.failures.has(id) ||
        this.mode(feed, now) !== 'idle') continue;
      const due = this.byNight(feed, this.nextDue(feed, started, now, false), now);
      if (due < (this.due.get(id) ?? Infinity)) { this.due.set(id, due); changed = true; }
    }
    if (changed) this.pump();
  }

  /**
   * When a turn of the feed's is taken at `now`: a turn gone by at night in its town when the night ends, after its
   * phase's share of a quarter of an hour, as a sweep by night's next is; but at once if the feed would expire before
   * then and has not yet (`expires`), as a failed collection is retried by night while that may keep the feed from
   * expiring (nextDue).
   */
  private byNight(feed: T, due: number, now: number, expires = -Infinity): number {
    const night = due <= now ? feed.nightEnds?.(now) : undefined;
    if (night === undefined) return due;
    const end = night + this.share(feed) * NIGHT_END_SPREAD_MS;
    return now <= expires && expires < end ? due : end;
  }

  /** When the feed's scooters expire without a successful collection: an idle interval and its grace after its last. */
  private expiresAt(feed: T): number {
    return (this.collectedAt.get(feed.id) ?? -Infinity) + (feed.idleIntervalMs ?? this.options.idleIntervalMs) + (feed.idleGraceMs ?? 0);
  }

  /** Where in its idle interval the feed is collected, in [0, 1). */
  private share(feed: T): number {
    return feed.idleSooner?.()?.phase ?? (this.options.phase ?? (candidate => candidate.idlePhase ?? idPhase(candidate.id)))(feed);
  }

  private nextDue(feed: T, startedAt: number, finishedAt: number, failed: boolean, retryAt?: number): number {
    const { retryMs } = this.options;
    const activeIntervalMs = this.activeInterval(feed);
    const idleIntervalMs = feed.idleSooner?.()?.intervalMs ?? feed.idleIntervalMs ?? this.options.idleIntervalMs;
    if (this.mode(feed, finishedAt) !== 'idle') return startedAt + activeIntervalMs;
    if (failed) {
      const failures = this.failures.get(feed.id) ?? 1;
      const doubled = finishedAt + Math.min(retryMs * 2 ** (failures - 1), Math.max(retryMs, idleIntervalMs / 2));
      const expires = this.collectedAt.get(feed.id);
      const last = expires === undefined || !this.options.expiresAfter ? Infinity : expires + this.options.expiresAfter(feed) - LAST_TRY_MS;
      // Never before the source's Retry-After, nor sooner than a first retry.
      const retry = retryAt !== undefined ? Math.max(retryAt, finishedAt + retryMs)
        : doubled > last && finishedAt + retryMs <= last ? last : doubled;
      // By night in its town, a retry is made only while it may keep the feed from expiring, then at the night's end, as
      // a sweep is: a map that failed at its turn at 20:59 there was retried at 23:06, 01:14 and 05:30.
      const night = feed.nightEnds?.(retry);
      return night !== undefined && retry > this.expiresAt(feed) ? night + this.share(feed) * NIGHT_END_SPREAD_MS : retry;
    }
    // The next time of the feed's phase at least an active interval away, or sooner the end of the night
    // or the night ban it was collected in, when its scooters show again.
    const share = this.share(feed);
    const phase = share * idleIntervalMs;
    const earliest = startedAt + activeIntervalMs;
    const next = earliest + ((((phase - earliest) % idleIntervalMs) + idleIntervalMs) % idleIntervalMs);
    const ends = [feed.nightEnds?.(startedAt), this.options.curfewEnds?.(feed, startedAt)].filter(end => end !== undefined);
    const turn = ends.length ? Math.max(earliest, Math.min(next, Math.min(...ends) + share * NIGHT_END_SPREAD_MS)) : next;
    const by = feed.dueBy?.(finishedAt);
    return by === undefined ? turn : Math.max(earliest, Math.min(turn, by));
  }

  private pump(): void {
    if (this.stopped) return;
    clearTimeout(this.timer);
    const now = Date.now();
    this.lapse(now);
    this.wakeLate(now);
    const rank = (feed: T) => this.woken.has(feed.id) ? -Infinity : this.due.get(feed.id) ?? 0;
    // A feed on the active interval goes before an idle one. A deploy on 24 October 2026 added 202
    // feeds, due at once; slow sweeps on three hosts held every slot, and Zürich's feeds, due a
    // minute later, waited behind them for over ten minutes.
    // Of the idle ones, a feed a wide view keeps shown goes before those nobody looks at.
    const idle = (feed: T) => this.mode(feed, now) !== 'idle' || this.woken.has(feed.id) ? 0 : this.glancing.has(feed.id) ? 1 : 2;
    // Feeds asked for go nearest the expiry of what they show first, then in the order they were asked
    // for. While watched, or kept shown for a wide view, a feed's scooters expire 15 minutes after the later of
    // its watch's start and its last collection's; a late one's, which no one watches, an idle interval after its last collection. A
    // feed polled again thus goes behind the areas still waiting since before its last collection, and areas
    // a visitor has moved on from wait as idle feeds once their watch lapses, at their own turn (lapse). On 6 November 2026 a
    // visitor panning across Munich asked for some forty Lime groups within minutes; the six Berlin groups a
    // viewer had open, asked for again behind them, waited up to twelve minutes, and five expired.
    const wakeOrder = new Map([...this.woken].map((id, index) => [id, index]));
    const expires = (feed: T) => {
      const looked = this.watched(feed.id, now) ? this.watchedSince.get(feed.id)
        : this.glanced(feed.id, now) ? this.glancedSince.get(feed.id) : undefined;
      const since = looked ?? now, started = this.startedAt.get(feed.id) ?? since;
      return looked !== undefined ? Math.max(started, since) + VEHICLE_MAX_AGE_MS
        : started + (feed.idleIntervalMs ?? this.options.idleIntervalMs);
    };
    // Only the feeds due are put in order, each judged once: the others wait for their turn whatever their place. A
    // pump runs as each collection ends, and sorting all 8,074 feeds, judging both of each pair at each of some 100,000
    // comparisons, was 15 of the 37 seconds the main thread worked in 4 minutes on 5 December 2026; by night, with twice
    // the collections, the pumps of those that ended behind a scrape held the event loop a second or more together.
    // The first turn of the others, which nothing started now changes, sets the timer: in the same pass, as two
    // arrays of every feed at each pump were 7% of what the cache allocated that day.
    const due: T[] = [];
    let next = Infinity;
    for (const feed of this.definitions) {
      if (this.running.has(feed.id)) continue;
      const at = rank(feed);
      if (at <= now) due.push(feed);
      else if (at < next) next = at;
    }
    // Where the client keeps turns for an idle sweep, its idle feeds due go nearest their expiry first,
    // since those turns are all they may have. On the morning of 1 November 2026 the groups a night's
    // views had left due at its end, collected hours before, took the idle sweeps of two Lime accounts
    // whose slots Zürich held, and a Hamburg and a Zürich group at their interval expired behind them.
    const order = (feed: T, idleness: number) => feed.keepsIdleTurns && idleness
      ? (this.collectedAt.get(feed.id) ?? -Infinity) + (feed.idleIntervalMs ?? this.options.idleIntervalMs) : rank(feed);
    const pending = due.map(feed => {
      const wake = wakeOrder.get(feed.id), idleness = idle(feed);
      return { feed, wake, idleness, order: order(feed, idleness), expires: wake === undefined ? 0 : expires(feed) };
    }).sort((a, b) => a.wake === undefined || b.wake === undefined
      ? a.idleness - b.idleness || a.order - b.order : a.expires - b.expires || a.wake - b.wake);
    // After the deploy of 24 October 2026, paced app-map sweeps held every shared slot, and
    // idle feeds on other hosts went uncollected for over half an hour.
    let shared = [...this.running.values()].filter(feed => !feed.paced).length;
    for (const { feed } of pending) {
      if ((!feed.paced && shared >= MAX_RUNNING) || this.hostFull(feed, now)) continue;
      const from = this.startsAt(feed, now);
      // Looked at again meanwhile: its client's count moves with every sweep, and its watch may lapse.
      if (from > now) { next = Math.min(next, from, now + HELD_RECHECK_MS); continue; }
      this.run(feed, now);
      if (!feed.paced) shared++;
    }
    // Blocked hosts are woken by completion; future due times need only one timer. A feed asked for, though its turn
    // is to come, waits for it if its host is full.
    for (const feed of due) {
      const at = this.due.get(feed.id) ?? 0;
      if (at > now && at < next && !this.running.has(feed.id)) next = at;
    }
    if (next < Infinity) this.timer = setTimeout(() => this.pump(), Math.max(1, next - now));
  }

  /**
   * Forgets the collections requests asked for whose watch lapsed before they started: nobody waits for them
   * any more. Each goes on as an idle feed, with the turns and slots idle sweeps have, not those of the towns
   * people look at, and its wait is no visitor's (onLapse). Until 10 November 2026 a Lime group a visitor
   * panned past stayed asked for: it waited behind every group still on screen, took the account's turns as
   * if someone looked at it, and its whole wait, 23 minutes in a test with six groups open, counted as a
   * visitor's.
   *
   * One on a paced host whose last collection succeeded is due at its idle turn after that one, as it would be had
   * nobody looked: at once if that has come, unless by night in its town (byNight). Until 25 November 2026 each was
   * due at once, swept for nobody: from about 17:38 CET on 24 November one visitor asked for 17 RideMovi areas
   * within a quarter of an hour, two towns were swept at once, and the 16 still waiting for the host's slots when
   * their watch lapsed, all swept that day, were then swept one after another until 19:34: 1,045 requests, and
   * 712 of the 720 the host's pace allowed from 18:00 to 19:00, which the towns people asked for shared.
   */
  private lapse(now: number): void {
    for (const id of this.glancing) {
      if (!this.glanced(id, now)) this.glancing.delete(id);
    }
    for (const id of [...this.woken]) {
      if (this.running.has(id) || this.late.has(id) || this.watched(id, now) || this.glanced(id, now)) continue;
      this.settle(id);
      const feed = this.byId.get(id), started = this.startedAt.get(id);
      if (feed?.paced && started !== undefined && !this.failures.has(id)) {
        this.due.set(id, this.byNight(feed, this.nextDue(feed, started, now, false), now, this.expiresAt(feed)));
      }
      if (feed) this.options.onLapse?.(feed);
    }
  }

  /**
   * Wakes, on each paced host, the idle feed longest past its interval once it is LATE_MS past it,
   * one at a time: it then shares the turns and slots of the towns requests asked for, which keep
   * the other slot. From 11:57 to 13:05 on 26 October 2026, a client polling five GCOO towns near
   * Seoul held both of the host's slots and all its turns, and the other 74 towns expired
   * (SCOOTRADAR-CACHE-5W).
   */
  private wakeLate(now: number): void {
    // Until the first feed can be late there is none to look for. Each pump looked through all 8,074 feeds for one,
    // 0.58 of the 21 seconds the main thread worked in 4 minutes on 5 December 2026, nearly always finding none.
    if (now < this.lateCheckAt) return;
    const busy = new Set([...this.late].flatMap(id => {
      const feed = this.byId.get(id);
      return feed ? [this.slotKey(feed)] : [];
    }));
    let next = Infinity;
    const late: T[] = [];
    for (const feed of this.definitions) {
      if (!feed.paced || this.woken.has(feed.id) || this.running.has(feed.id)) continue;
      const lateAt = this.lateAt(feed);
      if (lateAt > now) next = Math.min(next, lateAt);
      // One late but looked at is late again once nobody does: look again at the next pump.
      else if (this.mode(feed, now) === 'idle') late.push(feed);
      else next = -Infinity;
    }
    late.sort((a, b) => this.startedAt.get(a.id)! - this.startedAt.get(b.id)!);
    for (const feed of late) {
      // One left waiting behind another of its host's is woken at a later pump.
      if (busy.has(this.slotKey(feed))) { next = -Infinity; continue; }
      busy.add(this.slotKey(feed));
      this.late.add(feed.id);
      this.woken.add(feed.id);
    }
    this.lateCheckAt = next;
  }

  /** When the feed is late, LATE_MS past its idle interval since its last collection started; never if it has none. */
  private lateAt(feed: T): number {
    const started = this.startedAt.get(feed.id);
    return started === undefined ? Infinity : started + (feed.idleIntervalMs ?? this.options.idleIntervalMs) + LATE_MS;
  }

  private slotKey(feed: T): string { return feed.paced ? feed.concurrencyKey ?? feed.host : feed.host; }

  /**
   * A paced client paces its host's requests whatever runs, and gives a feed someone looks at
   * its turns first (sweeps.ts): such a feed asked for by a request has slots of its own on the
   * host, so a town opened while idle sweeps hold the others starts at once. Where the client keeps
   * turns for an idle sweep, one idle sweep starts even while the towns looked at hold the slots:
   * through the night of 1 November 2026 Zürich's watched groups held both slots of two of Lime's
   * three accounts, the turns kept for idle sweeps went unused, their idle groups started only once
   * late, five minutes before they would expire, and five Swiss groups, never collected so never
   * late, waited 4.5 hours for their first sweep.
   */
  private hostFull(feed: T, now: number): boolean {
    const running = [...this.running.values()].filter(other => this.slotKey(other) === this.slotKey(feed));
    const idle = (candidate: T) => !this.woken.has(candidate.id) && this.mode(candidate, now) === 'idle';
    if (feed.keepsIdleTurns && idle(feed) && !running.some(idle)) return false;
    const own = feed.paced && this.woken.has(feed.id)
      ? (other: T) => this.woken.has(other.id) : () => true;
    return running.filter(own).length >= MAX_RUNNING_PER_HOST;
  }

  private run(feed: T, now: number): void {
    const reason: CollectionReason = this.options.alwaysFast(feed) ? 'always' : this.late.has(feed.id) ? 'late' : this.woken.has(feed.id) ? 'wake'
      : this.watched(feed.id, now) ? 'watched' : this.glancing.has(feed.id) ? 'wide' : this.failures.has(feed.id) ? 'retry' : 'idle';
    this.glancing.delete(feed.id);
    this.lacked.delete(feed.id);
    this.running.set(feed.id, feed);
    this.startedAt.set(feed.id, now);
    this.options.onStart?.(feed, reason);
    let failed = true;
    let retryAt: number | undefined;
    void this.collect(feed, {
      urgent: () => this.woken.has(feed.id) || this.watched(feed.id, Date.now()) || this.glanced(feed.id, Date.now()),
      focus: () => this.watched(feed.id, Date.now()) || this.glanced(feed.id, Date.now()) ? this.focusOf.get(feed.id) : undefined,
    }).then(outcome => { failed = outcome?.failed ?? false; retryAt = outcome?.retryAt; }, error => {
      console.error('Feed collection failed', feed.id, error instanceof Error ? error.name : 'UnknownError');
      reportError(`collect:${feed.id}`, error);
    }).finally(() => {
      this.running.delete(feed.id);
      // A feed retired meanwhile is forgotten; one rediscovered has a new definition.
      const current = this.byId.get(feed.id);
      if (current) {
        if (failed) this.failures.set(feed.id, (this.failures.get(feed.id) ?? 0) + 1);
        else { this.failures.delete(feed.id); this.collectedAt.set(feed.id, now); }
        this.due.set(feed.id, this.nextDue(current, now, Date.now(), failed, failed ? retryAt : undefined));
      }
      this.settle(feed.id);
      this.pump();
    });
  }

  private settle(id: string): void {
    this.woken.delete(id);
    this.lacked.delete(id);
    this.late.delete(id);
    // A feed no longer asked for, or whose collection ended, may be late by then (wakeLate).
    const feed = this.byId.get(id);
    if (feed?.paced) this.lateCheckAt = Math.min(this.lateCheckAt, this.lateAt(feed));
    const waiting = this.waiters.get(id);
    this.waiters.delete(id);
    for (const callback of waiting ?? []) callback();
  }
}
