import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { FeedScheduler, idPhase, restoredFrom, type CollectionAttention, type CollectionReason, type CollectionView, type SavedCollection, type SchedulerOptions } from './feedScheduler';

interface Feed { id: string; host: string; fast?: boolean; paced?: boolean; concurrencyKey?: string; keepsIdleTurns?: boolean; watchMs?: number; activeIntervalMs?: number; wideIntervalMs?: number; idleIntervalMs?: number; idleGraceMs?: number; idlePhase?: number; nightEnds?: (time: number) => number | undefined; idleSooner?: () => { intervalMs: number; phase: number } | undefined; dueBy?: (time: number) => number | undefined; startsAt?: (now: number, view: CollectionView) => number }
const MINUTE = 60_000;
// A whole number of idle intervals, so a phase of 0 falls on it.
const T0 = 1_800_000_000_000;

beforeEach(() => { vi.useFakeTimers(); vi.setSystemTime(T0); });
afterEach(() => vi.useRealTimers());

function schedule(feeds: Feed[], options: Partial<SchedulerOptions<Feed>> = {},
  outcome: (feed: Feed) => Promise<{ failed: boolean } | void> = async () => {}) {
  const calls: Array<{ id: string; at: number; reason?: CollectionReason }> = [];
  const reasons = new Map<string, CollectionReason>();
  const attention = new Map<string, CollectionAttention>();
  const scheduler = new FeedScheduler<Feed>((feed, heard) => {
    calls.push({ id: feed.id, at: Date.now() - T0, reason: reasons.get(feed.id) });
    attention.set(feed.id, heard);
    return outcome(feed);
  }, { alwaysFast: feed => feed.fast === true, phase: () => 0, ...options,
    onStart: (feed, reason) => reasons.set(feed.id, reason) });
  scheduler.setFeeds(feeds);
  scheduler.start();
  const times = (id: string) => calls.filter(call => call.id === id).map(call => call.at / MINUTE);
  return { scheduler, calls, times, attention };
}

it('refreshes a healthy host on schedule while many jobs on another host are stuck', async () => {
  const { scheduler, times, calls } = schedule([
    ...Array.from({ length: 88 }, (_, i) => ({ id: `slow-${i}`, host: 'slow', fast: true })),
    { id: 'healthy', host: 'fast', fast: true },
  ], {}, feed => feed.host === 'slow' ? new Promise(() => {}) : Promise.resolve());
  try {
    await vi.advanceTimersByTimeAsync(0);
    expect(calls.filter(call => call.id.startsWith('slow'))).toHaveLength(2);
    await vi.advanceTimersByTimeAsync(2 * MINUTE);
    expect(times('healthy')).toEqual([0, 1, 2]);
    expect(calls.filter(call => call.id.startsWith('slow'))).toHaveLength(2);
  } finally { scheduler.stop(); }
});

it('collects the always-fast feeds every minute while a deploy\'s new feeds keep every host busy', async () => {
  // A deploy added 202 feeds on 24 October 2026; their slow first collections on three hosts held Zürich's back.
  const added = Array.from({ length: 60 }, (_, i) => ({ id: `new-${i}`, host: `new-${i % 4}` }));
  const { scheduler, times } = schedule([{ id: 'zurich', host: 'ch', fast: true }, ...added],
    { lastCollectedAt: feed => feed.id === 'zurich' ? T0 - 30_000 : undefined },
    feed => feed.host === 'ch' ? Promise.resolve() : new Promise(resolve => setTimeout(resolve, 20_000)));
  try {
    await vi.advanceTimersByTimeAsync(3 * MINUTE);
    // Due 30 seconds in, it takes the first slot a collection frees, then keeps its minute.
    expect(times('zurich').map(minutes => Math.round(minutes * 60))).toEqual([40, 100, 160]);
  } finally { scheduler.stop(); }
});

it('runs at most six collections at once', async () => {
  const feeds = Array.from({ length: 10 }, (_, i) => ({ id: `feed-${i}`, host: `host-${i}`, fast: true }));
  const { scheduler, calls } = schedule(feeds, {}, () => new Promise(() => {}));
  try {
    await vi.advanceTimersByTimeAsync(5 * MINUTE);
    expect(calls).toHaveLength(6);
  } finally { scheduler.stop(); }
});

it('runs paced sweeps on their hosts\' two slots, beside six other collections', async () => {
  // GCOO's, Kickgoing's, Swing's and Beam's sweeps held every slot after a deploy on 24 October 2026.
  const sweeps = Array.from({ length: 12 }, (_, i) => ({ id: `sweep-${i}`, host: `app-${i % 4}`, paced: true }));
  const feeds = Array.from({ length: 10 }, (_, i) => ({ id: `feed-${i}`, host: `host-${i}` }));
  const { scheduler, calls } = schedule([...sweeps, ...feeds], {}, () => new Promise(() => {}));
  try {
    await vi.advanceTimersByTimeAsync(0);
    expect(calls.filter(call => call.id.startsWith('sweep'))).toHaveLength(8);
    expect(calls.filter(call => call.id.startsWith('feed'))).toHaveLength(6);
  } finally { scheduler.stop(); }
});

it('gives separately paced accounts on one host their own slots, keeping requested towns first within each account', async () => {
  const accounts = ['primary', 'second', 'third'];
  const feeds = accounts.flatMap(account => Array.from({ length: 4 }, (_, index) => ({
    id: `${account}-${index}`, host: 'web-production.lime.bike', paced: true, concurrencyKey: `lime:${account}`,
  })));
  const { scheduler, calls } = schedule(feeds, {}, () => new Promise(() => {}));
  try {
    await vi.advanceTimersByTimeAsync(0);
    for (const account of accounts) expect(calls.filter(call => call.id.startsWith(account))).toHaveLength(2);
    scheduler.demand(['primary-2', 'primary-3', 'second-2'], Date.now());
    expect(calls.filter(call => call.id.startsWith('primary'))).toHaveLength(4);
    expect(calls.filter(call => call.id.startsWith('second'))).toHaveLength(3);
    expect(calls.filter(call => call.id.startsWith('third'))).toHaveLength(2);
  } finally { scheduler.stop(); }
});

it('keeps the host limit for unpaced clients even if a concurrency key is supplied', async () => {
  const { scheduler, calls } = schedule(Array.from({ length: 4 }, (_, i) => ({
    id: String(i), host: 'unpaced', concurrencyKey: String(i),
  })), {}, () => new Promise(() => {}));
  try { await vi.advanceTimersByTimeAsync(0); expect(calls).toHaveLength(2); }
  finally { scheduler.stop(); }
});

it('starts a paced town someone opens while idle sweeps hold its host, and tells it where they look', async () => {
  // Lime's idle sweeps held both its slots, so a town opened on 25 October 2026 waited minutes for one.
  const sweeps = ['lime-a', 'lime-b', 'lime-c'].map(id => ({ id, host: 'lime', paced: true }));
  const others = ['fr-a', 'fr-b', 'fr-c'].map(id => ({ id, host: 'fr' }));
  const { scheduler, times, attention } = schedule([...sweeps, ...others], {}, () => new Promise(() => {}));
  const lyon = { south: 45.7, west: 4.7, north: 45.9, east: 5.0 };
  try {
    await vi.advanceTimersByTimeAsync(0);
    expect(times('lime-c')).toEqual([]);
    expect(attention.get('lime-a')?.urgent()).toBe(false);
    scheduler.demand(['lime-c', 'lime-a', 'fr-c'], Date.now(), lyon);
    expect(times('lime-c')).toEqual([0]);
    expect(attention.get('lime-c')?.urgent()).toBe(true);
    expect(attention.get('lime-c')?.focus()).toEqual(lyon);
    // The idle sweep under way is looked at now, and gives its turns first too.
    expect(attention.get('lime-a')?.urgent()).toBe(true);
    // A feed whose client paces nothing still waits for a slot on its host.
    expect(times('fr-c')).toEqual([]);
    await vi.advanceTimersByTimeAsync(11 * MINUTE);
    expect(attention.get('lime-a')?.focus()).toBeUndefined();
  } finally { scheduler.stop(); }
});

it('wakes the paced town longest past its interval while polled towns hold its host, one at a time', async () => {
  // A client polling five GCOO towns near Seoul held both of the host's slots from 11:57 to 13:05 on 26 October
  // 2026, and the other 74 towns expired (SCOOTRADAR-CACHE-5W).
  const polled = ['near-a', 'near-b', 'near-c', 'near-d', 'near-e'];
  const feeds = [...polled, 'far-a', 'far-b', 'far-c'].map(id => ({ id, host: 'gcoo', paced: true }));
  const started = new Map([['far-a', 19], ['far-b', 18], ['far-c', 1]].map(([id, ago]) => [id as string, T0 - (ago as number) * MINUTE]));
  // The far towns' turns come a minute in, once the polled ones hold the host.
  const { scheduler, calls } = schedule(feeds, { lastCollectedAt: feed => started.get(feed.id) ?? T0 - 30_000,
    phase: feed => feed.id.startsWith('far') ? 1 / 20 : 0 }, () => new Promise(resolve => setTimeout(resolve, 50_000)));
  const poll = setInterval(() => scheduler.demand(polled), 20_000);
  try {
    scheduler.demand(polled);
    await vi.advanceTimersByTimeAsync(10 * MINUTE);
    // Five minutes past its interval, five before it would expire, it queues with the polled towns.
    expect(calls.filter(call => call.id.startsWith('far') && call.reason !== 'late')).toEqual([]);
    const late = calls.filter(call => call.reason === 'late');
    expect(late.map(call => call.id)).toEqual(['far-a', 'far-b']);
    expect(late[0].at / MINUTE).toBeGreaterThanOrEqual(6);
    expect(late[0].at / MINUTE).toBeLessThan(8);
    // The next waits for it to finish: the polled towns keep a slot.
    expect(late[1].at - late[0].at).toBeGreaterThanOrEqual(50_000);
    const meanwhile = calls.filter(call => polled.includes(call.id) && call.at >= late[0].at && call.at < late[1].at + 50_000);
    expect(meanwhile.length).toBeGreaterThanOrEqual(2);
  } finally { clearInterval(poll); scheduler.stop(); }
});

it('starts one idle sweep at a time while watched towns hold the slots of an account that keeps it turns', async () => {
  // Through the night of 1 November 2026 Zürich's watched groups held both slots of two Lime accounts, and
  // five Swiss groups, never collected so never late, waited 4.5 hours for their first sweep.
  const account = { host: 'web-production.lime.bike', paced: true, concurrencyKey: 'lime-account:primary', keepsIdleTurns: true };
  const watched = ['zurich-a', 'zurich-b', 'zurich-c'].map(id => ({ id, ...account }));
  const quiet = ['basel-a', 'basel-b'].map(id => ({ id, ...account }));
  const { scheduler, calls } = schedule(watched, { lastCollectedAt: () => T0 - 2 * MINUTE },
    () => new Promise(resolve => setTimeout(resolve, 50_000)));
  const ids = watched.map(feed => feed.id);
  const poll = setInterval(() => scheduler.demand(ids), 20_000);
  try {
    scheduler.demand(ids);
    await vi.advanceTimersByTimeAsync(MINUTE);
    scheduler.setFeeds([...watched, ...quiet]);
    await vi.advanceTimersByTimeAsync(10 * MINUTE);
    const sweeps = calls.filter(call => call.id.startsWith('basel'));
    expect(sweeps.slice(0, 2).map(call => [call.id, call.reason])).toEqual([['basel-a', 'idle'], ['basel-b', 'idle']]);
    expect(sweeps[0].at).toBe(MINUTE);
    // The second waits for the first to end, and the watched towns are collected all the while.
    expect(sweeps[1].at - sweeps[0].at).toBeGreaterThanOrEqual(50_000);
    expect(calls.filter(call => ids.includes(call.id) && call.at >= sweeps[0].at && call.at < sweeps[1].at).length).toBeGreaterThanOrEqual(2);
  } finally { clearInterval(poll); scheduler.stop(); }
});

it('gives the idle sweep of an account that keeps it turns to the feed nearest its expiry, not the one due first', async () => {
  // On the morning of 1 November 2026 groups a night's views had left due at its end took the idle sweeps of
  // two Lime accounts whose slots Zürich held, and a Hamburg and a Zürich group at their interval expired.
  const account = { host: 'web-production.lime.bike', paced: true, concurrencyKey: 'lime-account:primary', keepsIdleTurns: true };
  const watched = ['zurich-a', 'zurich-b', 'zurich-c'].map(id => ({ id, ...account }));
  // Collected ten minutes ago, at night, so due when the night ended two minutes later; it expires 20 minutes on.
  const morning = { id: 'berlin', ...account, nightEnds: (time: number) => time === T0 - 10 * MINUTE ? T0 - 8 * MINUTE : undefined };
  // Collected an idle interval ago, less a minute: due on the interval, it expires a minute later.
  const stale = { id: 'hamburg', ...account };
  const last: Record<string, number> = { berlin: T0 - 10 * MINUTE, hamburg: T0 - 19 * MINUTE };
  const { scheduler, calls } = schedule(watched, { lastCollectedAt: feed => last[feed.id] ?? T0 - 2 * MINUTE },
    () => new Promise(resolve => setTimeout(resolve, 50_000)));
  const ids = watched.map(feed => feed.id);
  const poll = setInterval(() => scheduler.demand(ids), 20_000);
  try {
    scheduler.demand(ids);
    await vi.advanceTimersByTimeAsync(MINUTE);
    scheduler.setFeeds([...watched, morning, stale]);
    await vi.advanceTimersByTimeAsync(3 * MINUTE);
    expect(calls.filter(call => !ids.includes(call.id)).map(call => [call.id, call.at / 1000, call.reason]))
      .toEqual([['hamburg', 60, 'idle'], ['berlin', 110, 'idle']]);
  } finally { clearInterval(poll); scheduler.stop(); }
});

it('collects always-fast feeds every minute and idle ones every idle interval', async () => {
  const { scheduler, times, calls } = schedule([
    { id: 'zurich', host: 'ch', fast: true }, { id: 'lyon', host: 'fr' },
  ]);
  try {
    await vi.advanceTimersByTimeAsync(41 * MINUTE);
    expect(times('zurich')).toEqual(Array.from({ length: 42 }, (_, minute) => minute));
    expect(times('lyon')).toEqual([0, 20, 40]);
    expect(calls.find(call => call.id === 'lyon' && call.at === 20 * MINUTE)?.reason).toBe('idle');
    expect(calls.find(call => call.id === 'zurich' && call.at === 20 * MINUTE)?.reason).toBe('always');
    expect(scheduler.modes()).toEqual({ always: 1, watched: 0, idle: 1 });
  } finally { scheduler.stop(); }
});

it('spreads idle feeds over the interval by their phase', async () => {
  const feeds = ['a', 'b', 'c', 'd'].map(id => ({ id, host: id }));
  const { scheduler, times } = schedule(feeds, { phase: feed => ({ a: 0, b: 0.25, c: 0.5, d: 0.75 })[feed.id]! });
  try {
    await vi.advanceTimersByTimeAsync(29 * MINUTE);
    expect([times('a'), times('b'), times('c'), times('d')]).toEqual([[0, 20], [0, 5, 25], [0, 10], [0, 15]]);
    expect(idPhase('france:dott_fr_lyon')).toBeGreaterThanOrEqual(0);
    expect(idPhase('france:dott_fr_lyon')).toBeLessThan(1);
    expect(idPhase('france:dott_fr_lyon')).toBe(idPhase('france:dott_fr_lyon'));
  } finally { scheduler.stop(); }
});

it('collects an idle feed at the phase it gives, by default', async () => {
  const { scheduler, times } = schedule([{ id: 'a', host: 'a', idlePhase: 0.5 }], { phase: undefined });
  try {
    await vi.advanceTimersByTimeAsync(31 * MINUTE);
    expect(times('a')).toEqual([0, 10, 30]);
  } finally { scheduler.stop(); }
});

it('collects an idle feed when the night it was collected in ends, then at its phase, not a whole interval on', async () => {
  const HOUR = 60 * MINUTE;
  // T0 is 08:00 UTC, 32 hours into a three-day interval; a phase of 8 hours falls at 08:00 two days on.
  const feed = { id: 'raleigh', host: 'lime', idleIntervalMs: 72 * HOUR, idlePhase: 8 / 72 };
  const night = schedule([{ ...feed, nightEnds: time => time === T0 ? T0 + 4 * HOUR : undefined }], { phase: undefined });
  const day = schedule([{ ...feed, id: 'durham' }], { phase: undefined });
  try {
    await vi.advanceTimersByTimeAsync(50 * HOUR);
    // At the night's end, after its phase's share of a quarter of an hour: 100 seconds.
    expect(night.calls.map(call => call.at)).toEqual([0, 4 * HOUR + 100_000, 48 * HOUR]);
    expect(day.times('durham')).toEqual([0, 48 * 60]);
  } finally { night.scheduler.stop(); day.scheduler.stop(); }
});

it('collects an idle feed by the time it asks for, when before its turn, but never within an active interval', async () => {
  // A Lime standby group skipped while the national positions it stands by for still show looks again as they
  // pass the age limit, not at its next half hour (withLimeStandby): Basel's, on 27 November 2026, 20 minutes on.
  const lapse = T0 + 10 * MINUTE;
  const { scheduler, times } = schedule([
    { id: 'basel', host: 'lime', idleIntervalMs: 30 * MINUTE, dueBy: time => time < lapse ? lapse : undefined },
    { id: 'uster', host: 'lime', idleIntervalMs: 30 * MINUTE, dueBy: time => time + 45 * MINUTE },
    { id: 'zurich', host: 'lime', idleIntervalMs: 30 * MINUTE, dueBy: time => time - MINUTE }]);
  try {
    await vi.advanceTimersByTimeAsync(61 * MINUTE);
    // Then at its own turns again, once it no longer asks.
    expect(times('basel')).toEqual([0, 10, 30, 60]);
    // A time past its turn does not hold it back.
    expect(times('uster')).toEqual([0, 30, 60]);
    // A time gone by is an active interval after the last collection started.
    expect(times('zurich')).toEqual(Array.from({ length: 62 }, (_, minute) => minute));
  } finally { scheduler.stop(); }
});

it('collects an idle feed at its shorter interval while that holds, and at its own once it no longer does', async () => {
  const HOUR = 60 * MINUTE;
  // T0 is 08:00 UTC, 32 hours into a three-day interval: 08:00 comes every day, and every third from two days on.
  let looked = true;
  const { scheduler, calls } = schedule([{ id: 'oslo', host: 'ryde', idleIntervalMs: 72 * HOUR, idlePhase: 8 / 72,
    idleSooner: () => looked ? { intervalMs: 24 * HOUR, phase: 8 / 24 } : undefined }], { phase: undefined });
  try {
    await vi.advanceTimersByTimeAsync(49 * HOUR);
    looked = false;
    await vi.advanceTimersByTimeAsync(96 * HOUR);
    // The sweep set while it held is made, a day on; the next falls at the feed's own turn.
    expect(calls.map(call => call.at / HOUR)).toEqual([0, 24, 48, 72, 120]);
  } finally { scheduler.stop(); }
});

it('brings an idle feed forward once its shorter interval holds: now if its turn has gone by, or when the night there ends', async () => {
  const HOUR = 60 * MINUTE;
  let looked = false;
  const feed = { host: 'ryde', idleIntervalMs: 72 * HOUR, idlePhase: 8 / 72, keepsIdleTurns: true,
    idleSooner: () => looked ? { intervalMs: 24 * HOUR, phase: 8 / 24 } : undefined };
  const { scheduler, calls } = schedule([{ ...feed, id: 'oslo' },
    { ...feed, id: 'bergen', nightEnds: time => time === T0 + 30 * HOUR ? T0 + 32 * HOUR : undefined },
    { ...feed, id: 'lund' }], { phase: undefined });
  try {
    await vi.advanceTimersByTimeAsync(30 * HOUR);
    looked = true;
    // Lund's city is not the one opened: it keeps its turn of the three days, which the shorter interval then replaces.
    scheduler.hasten(['oslo', 'bergen', 'unknown']);
    await vi.advanceTimersByTimeAsync(19 * HOUR);
    const at = (id: string) => calls.filter(call => call.id === id).map(call => call.at / MINUTE);
    expect(at('oslo')).toEqual([0, 30 * 60, 48 * 60]);
    // Five minutes after the night, its phase's share of a quarter of an hour.
    expect(at('bergen')).toEqual([0, 32 * 60 + 5, 48 * 60]);
    expect(at('lund')).toEqual([0, 48 * 60]);
    // A feed already due sooner is left as it is.
    scheduler.hasten(['oslo']);
    await vi.advanceTimersByTimeAsync(24 * HOUR);
    expect(at('oslo')).toEqual([0, 30 * 60, 48 * 60, 72 * 60]);
  } finally { scheduler.stop(); }
});

it('collects an idle feed again when the night ban it was collected in ends, sooner than its phase', async () => {
  const HOUR = 60 * MINUTE;
  // Oslo's ban ends half an hour after T0, a whole number of two-hour intervals; Bergen has none that night.
  const end = T0 + 30 * MINUTE;
  const { scheduler, times } = schedule([
    { id: 'oslo', host: 'voi', idleIntervalMs: 2 * HOUR, idlePhase: 0.4 },
    { id: 'bergen', host: 'voi', idleIntervalMs: 2 * HOUR, idlePhase: 0.4 },
  ], { phase: undefined, curfewEnds: (feed, time) => feed.id === 'oslo' && time < end ? end : undefined });
  try {
    await vi.advanceTimersByTimeAsync(3 * HOUR);
    // Six minutes after the ban, its phase's share of a quarter of an hour, then at its phase.
    expect(times('oslo')).toEqual([0, 36, 48, 168]);
    expect(times('bergen')).toEqual([0, 48, 168]);
  } finally { scheduler.stop(); }
});

it('collects a watched feed at once when its data is over a minute old, then every minute while watched', async () => {
  const { scheduler, times, calls } = schedule([{ id: 'lyon', host: 'fr' }]);
  try {
    await vi.advanceTimersByTimeAsync(5 * MINUTE);
    expect(times('lyon')).toEqual([0]);
    expect(scheduler.demand(['lyon'])).toEqual(['lyon']);
    // Started without waiting for its idle turn, and the request can tell.
    expect(times('lyon')).toEqual([0, 5]);
    expect(calls.at(-1)?.reason).toBe('wake');
    expect(scheduler.refreshing('lyon')).toBe(true);
    expect(scheduler.collectingSince('lyon')).toBe(T0 + 5 * MINUTE);
    // Under way already: another request sets off nothing more.
    expect(scheduler.demand(['lyon'])).toEqual([]);
    expect(scheduler.fastSince('lyon')).toBe(T0 + 5 * MINUTE);
    await vi.advanceTimersByTimeAsync(0);
    expect(scheduler.refreshing('lyon')).toBe(false);
    expect(scheduler.collectingSince('lyon')).toBeUndefined();
    // Watched for ten minutes, then idle again at its phase.
    await vi.advanceTimersByTimeAsync(30 * MINUTE);
    expect(times('lyon')).toEqual([0, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14, 15, 20]);
    expect(calls.find(call => call.at === 6 * MINUTE)?.reason).toBe('watched');
    expect(scheduler.fastSince('lyon')).toBeUndefined();
  } finally { scheduler.stop(); }
});

it('keeps the minute between collections when a watched feed was collected moments ago', async () => {
  const { scheduler, times } = schedule([{ id: 'lyon', host: 'fr' }]);
  try {
    await vi.advanceTimersByTimeAsync(30_000);
    scheduler.demand(['lyon']);
    expect(scheduler.refreshing('lyon')).toBe(false);
    await vi.advanceTimersByTimeAsync(30_000 - 1);
    expect(times('lyon')).toEqual([0]);
    await vi.advanceTimersByTimeAsync(1);
    expect(times('lyon')).toEqual([0, 1]);
  } finally { scheduler.stop(); }
});

it('lets a request wait for the collection it started, up to its timeout', async () => {
  let finish!: () => void;
  const { scheduler } = schedule([{ id: 'lyon', host: 'fr' }, { id: 'stuck', host: 'it' }], {},
    feed => feed.id === 'stuck' && Date.now() > T0 ? new Promise(() => {})
      : Date.now() > T0 ? new Promise(resolve => { finish = () => resolve(); }) : Promise.resolve());
  try {
    await vi.advanceTimersByTimeAsync(5 * MINUTE);
    scheduler.demand(['lyon', 'stuck']);
    const collected = scheduler.wait(['lyon'], 3_000);
    const timedOut = scheduler.wait(['stuck'], 3_000);
    await vi.advanceTimersByTimeAsync(1_000);
    finish();
    expect(await collected).toBe(true);
    await vi.advanceTimersByTimeAsync(2_000);
    expect(await timedOut).toBe(false);
    expect(scheduler.refreshing('stuck')).toBe(true);
    expect(await scheduler.wait(['lyon'], 3_000)).toBe(true);
  } finally { scheduler.stop(); }
});

it('waits for the first of several collections a request asked for', async () => {
  let finish!: () => void;
  const { scheduler } = schedule([{ id: 'lyon', host: 'fr' }, { id: 'stuck', host: 'it' }], {},
    feed => feed.id === 'stuck' && Date.now() > T0 ? new Promise(() => {})
      : Date.now() > T0 ? new Promise(resolve => { finish = () => resolve(); }) : Promise.resolve());
  try {
    await vi.advanceTimersByTimeAsync(5 * MINUTE);
    scheduler.demand(['lyon', 'stuck']);
    const first = scheduler.wait(['lyon', 'stuck'], 3_000, true);
    const all = scheduler.wait(['lyon', 'stuck'], 3_000);
    await vi.advanceTimersByTimeAsync(500);
    finish();
    expect(await first).toBe(true);
    await vi.advanceTimersByTimeAsync(2_500);
    expect(await all).toBe(false);
  } finally { scheduler.stop(); }
});

it('retries a failed idle feed after a minute, backing off to half the idle interval', async () => {
  let failing = true;
  const { scheduler, times, calls } = schedule([{ id: 'lyon', host: 'fr' }], {},
    async () => ({ failed: failing }));
  try {
    await vi.advanceTimersByTimeAsync(25 * MINUTE);
    expect(times('lyon')).toEqual([0, 1, 3, 7, 15, 25]);
    expect(calls.at(-1)?.reason).toBe('retry');
    failing = false;
    await vi.advanceTimersByTimeAsync(10 * MINUTE);
    expect(times('lyon')).toEqual([0, 1, 3, 7, 15, 25, 35]);
    // Back on its idle phase.
    await vi.advanceTimersByTimeAsync(25 * MINUTE);
    expect(times('lyon')).toEqual([0, 1, 3, 7, 15, 25, 35, 40, 60]);
  } finally { scheduler.stop(); }
});

// SCOOTRADAR-CACHE-6N: on 28 November 2026 Yoio refused Göttingen from its turn at 03:37:44 UTC, and the retries at
// 03:38:44, 03:40:45 and 03:44:45; the next, at 03:52:45, came after the feed expired at 03:47:44, 30 minutes after
// its last collection.
it('makes a failed feed\'s last try a minute before it would expire, where the doubling would wait past it', async () => {
  const { scheduler, times } = schedule([{ id: 'goettingen', host: 'yoio' }], { expiresAfter: () => 30 * MINUTE },
    async () => ({ failed: Date.now() - T0 >= 20 * MINUTE }));
  try {
    await vi.advanceTimersByTimeAsync(40 * MINUTE);
    // Expires at 30: tried at 29, not 35; then the doubling goes on from there.
    expect(times('goettingen')).toEqual([0, 20, 21, 23, 27, 29, 39]);
  } finally { scheduler.stop(); }
});

it('retries a failed feed when its source\'s Retry-After says, but never sooner than a minute', async () => {
  const retryAfter = [5 * MINUTE, 10_000];
  const { scheduler, times } = schedule([{ id: 'goettingen', host: 'yoio' }], { expiresAfter: () => 30 * MINUTE },
    async () => {
      const wait = retryAfter.shift();
      return wait === undefined ? { failed: false } : { failed: true, retryAt: Date.now() + wait };
    });
  try {
    await vi.advanceTimersByTimeAsync(21 * MINUTE);
    // Not at 1, as the first retry is, but at 5; then a minute on, not 10 seconds; then its idle phase.
    expect(times('goettingen')).toEqual([0, 5, 6, 20]);
  } finally { scheduler.stop(); }
});

it("retries a failed idle feed by night in its town only within its grace, then at the night's end, and still at once when asked for", async () => {
  const HOUR = 60 * MINUTE;
  // T0 is 20:59:30 in the towns: their night runs from 30 seconds on to 08:00, 11 hours later.
  const dusk = T0 + 30_000, dawn = dusk + 11 * HOUR;
  const nightEnds = (time: number) => time >= dusk && time < dawn ? dawn : undefined;
  // Collected at their turn a day ago, due again at T0, and expired two hours on without a success.
  const feed = { host: 'dott', idleIntervalMs: 24 * HOUR, idleGraceMs: 2 * HOUR, idlePhase: 8 / 24, nightEnds };
  const { scheduler, calls } = schedule([{ ...feed, id: 'berlin' }, { ...feed, id: 'bonn' }],
    { phase: undefined, lastCollectedAt: () => T0 - 24 * HOUR }, async () => ({ failed: true }));
  try {
    await vi.advanceTimersByTimeAsync(3 * HOUR);
    scheduler.demand(['bonn']);
    await vi.advanceTimersByTimeAsync(10 * HOUR);
    const at = (id: string) => calls.filter(call => call.id === id).map(call => call.at / MINUTE);
    // A retry by night may still keep it from expiring until 23:00; after that, the next is at 08:00, after
    // its phase's share of a quarter of an hour, not at 23:06, 01:14 and 05:30.
    expect(at('berlin')).toEqual([0, 1, 3, 7, 15, 31, 63, 11 * 60 + 0.5 + 5]);
    // A request by night has it collected at once, and every minute while watched.
    const asked = calls.filter(call => call.id === 'bonn' && call.at >= 3 * HOUR);
    expect(asked[0]).toEqual({ id: 'bonn', at: 3 * HOUR, reason: 'wake' });
    expect(asked.slice(1, 3).map(call => call.at - 3 * HOUR)).toEqual([MINUTE, 2 * MINUTE]);
  } finally { scheduler.stop(); }
});

it('counts a collection that threw as failed', async () => {
  const error = vi.spyOn(console, 'error').mockImplementation(() => {});
  const { scheduler, times } = schedule([{ id: 'lyon', host: 'fr' }], {}, async () => { throw new Error('down'); });
  try {
    await vi.advanceTimersByTimeAsync(2 * MINUTE);
    expect(times('lyon')).toEqual([0, 1]);
  } finally { scheduler.stop(); error.mockRestore(); }
});

it('lets a restored feed wait for its turn instead of collecting everything after a restart', async () => {
  const { scheduler, times } = schedule([{ id: 'lyon', host: 'fr' }, { id: 'nantes', host: 'fr' }, { id: 'zurich', host: 'ch', fast: true }],
    { lastCollectedAt: feed => feed.id === 'nantes' ? undefined : T0 - 30_000 });
  try {
    await vi.advanceTimersByTimeAsync(0);
    expect([times('lyon'), times('nantes'), times('zurich')]).toEqual([[], [0], []]);
    await vi.advanceTimersByTimeAsync(20 * MINUTE);
    expect(times('lyon')).toEqual([20]);
    expect(times('zurich')[0]).toBe(0.5);
  } finally { scheduler.stop(); }
});

it('goes on after a restart with the feeds longest overdue, then new ones, whatever the catalog\'s order', async () => {
  // Collected 22 and 50 minutes ago: due 20 and 40 minutes ago. One host's two slots, 10 seconds a collection.
  const last: Record<string, number> = { fresh: T0 - 22 * MINUTE, 'fresh-2': T0 - 22 * MINUTE, stale: T0 - 50 * MINUTE };
  const { scheduler, calls } = schedule(['new', 'fresh', 'fresh-2', 'stale'].map(id => ({ id, host: 'lime' })),
    { lastCollectedAt: feed => last[feed.id] }, () => new Promise(resolve => setTimeout(resolve, 10_000)));
  try {
    await vi.advanceTimersByTimeAsync(30_000);
    expect(calls.map(call => [call.id, call.at / 1000])).toEqual([['stale', 0], ['fresh', 0], ['fresh-2', 10], ['new', 10]]);
  } finally { scheduler.stop(); }
});

it("retries a restored feed whose last collection failed as after any failure: by day at once, by night only while it may keep it from expiring", async () => {
  const HOUR = 60 * MINUTE, DAY = 24 * HOUR;
  /**
   * A daily app map restored by a restart at T0, `hour` o'clock in its town: its night runs from 21:00 to 08:00 there, and
   * its turn is at 20:30, half an hour before the night. What it saved, as scooter-cache.ts restores it (restoredFrom).
   */
  const restart = (hour: number, saved: (turn: number) => SavedCollection) => {
    vi.setSystemTime(T0);
    const dusk = T0 - ((hour - 21 + 24) % 24) * HOUR, dawn = dusk + 11 * HOUR, turn = dusk - 0.5 * HOUR;
    const map = { id: 'town', host: 'dott', idleIntervalMs: DAY, idleGraceMs: 2 * HOUR, idlePhase: (((turn % DAY) + DAY) % DAY) / DAY,
      nightEnds: (time: number) => time >= dusk && time < dawn ? dawn : undefined };
    const record = saved(turn);
    const { scheduler, times } = schedule([map], { phase: undefined, ...restoredFrom<Feed>(() => record) }, async () => ({ failed: true }));
    return { scheduler, times, dawn: (dawn - T0) / MINUTE + 15 * map.idlePhase };
  };
  // Failed at its turn and on until 21:33, last read the day before: expired since 22:30. A restart at 02:00 had it read
  // then (week review of 24 November 2026, C4): it waits for the night's end, as its retries would have.
  const failed = (turn: number) => ({ failed: true, collectedAt: turn - DAY, attemptedAt: turn + 63 * MINUTE });
  const night = restart(2, failed);
  try {
    await vi.advanceTimersByTimeAsync(7 * HOUR);
    expect(night.times('town')[0]).toBeCloseTo(night.dawn, 6);
  } finally { night.scheduler.stop(); }
  // Its turn succeeded: it waits for its next.
  const succeeded = restart(2, turn => ({ failed: false, collectedAt: turn, attemptedAt: turn }));
  try {
    await vi.advanceTimersByTimeAsync(7 * HOUR);
    expect(succeeded.times('town')).toEqual([]);
  } finally { succeeded.scheduler.stop(); }
  // At 22:00, still within its grace, it is retried at once, as a retry by night that may keep it from expiring is; by day too.
  for (const hour of [22, 18]) {
    const { scheduler, times } = restart(hour, failed);
    try {
      await vi.advanceTimersByTimeAsync(0);
      expect(times('town')).toEqual([0]);
    } finally { scheduler.stop(); }
  }
});

it('counts a collection already under way as the one a request asked for', async () => {
  const finishers = new Map<string, () => void>();
  const finish = () => finishers.get('lyon')!();
  const { scheduler, times } = schedule([{ id: 'lyon', host: 'fr' }, { id: 'zurich', host: 'ch', fast: true }], {},
    feed => new Promise(resolve => { finishers.set(feed.id, () => resolve()); }));
  try {
    await vi.advanceTimersByTimeAsync(0);
    scheduler.demand(['lyon', 'zurich']);
    expect(times('lyon')).toEqual([0]);
    expect(scheduler.refreshing('lyon')).toBe(true);
    // An always-fast feed is never refreshed for a request: its next collection is under a minute away.
    expect(scheduler.refreshing('zurich')).toBe(false);
    finish();
    await vi.advanceTimersByTimeAsync(0);
    expect(scheduler.refreshing('lyon')).toBe(false);
  } finally { scheduler.stop(); }
});

it('uses an upstream-specific idle interval while watched areas still refresh every minute', async () => {
  const limited = { id: 'lime-area', host: 'lime', idleIntervalMs: 60 * MINUTE };
  const { scheduler, times } = schedule([limited, { id: 'public', host: 'gbfs' }]);
  try {
    await vi.advanceTimersByTimeAsync(41 * MINUTE);
    expect(times('lime-area')).toEqual([0]);
    expect(times('public')).toEqual([0, 20, 40]);
    scheduler.demand(['lime-area']);
    await vi.advanceTimersByTimeAsync(2 * MINUTE);
    expect(times('lime-area')).toEqual([0, 41, 42, 43]);
  } finally { scheduler.stop(); }
});

it('keeps a feed with a watch of its own watched only that long', async () => {
  const { scheduler, times } = schedule([{ id: 'lime-group', host: 'lime', watchMs: 3 * MINUTE }, { id: 'lyon', host: 'fr' }]);
  try {
    await vi.advanceTimersByTimeAsync(5 * MINUTE);
    scheduler.demand(['lime-group', 'lyon']);
    await vi.advanceTimersByTimeAsync(9.5 * MINUTE);
    expect(times('lime-group')).toEqual([0, 5, 6, 7, 8]);
    expect(times('lyon')).toEqual([0, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
    expect(scheduler.mode({ id: 'lime-group', host: 'lime' })).toBe('idle');
  } finally { scheduler.stop(); }
});

it('collects a watched feed with an interval of its own only that often, whatever its requests', async () => {
  // A Bird area: one sweep can cost a quarter of the hour's requests.
  const { scheduler, times } = schedule([{ id: 'austin', host: 'bird', watchMs: 3 * MINUTE, activeIntervalMs: 5 * MINUTE }, { id: 'lyon', host: 'fr' }]);
  try {
    await vi.advanceTimersByTimeAsync(5 * MINUTE);
    const polling = setInterval(() => scheduler.demand(['austin', 'lyon']), MINUTE);
    expect(scheduler.demand(['austin', 'lyon'])).toEqual(['austin', 'lyon']);
    await vi.advanceTimersByTimeAsync(9.5 * MINUTE);
    clearInterval(polling);
    expect(times('austin')).toEqual([0, 5, 10]);
    expect(times('lyon')).toEqual([0, 5, 6, 7, 8, 9, 10, 11, 12, 13, 14]);
    // Watched still by the request at 14, it is collected again at 15.
    await vi.advanceTimersByTimeAsync(0.5 * MINUTE);
    expect(times('austin')).toEqual([0, 5, 10, 15]);
  } finally { scheduler.stop(); }
});

it('serves older requested areas before areas a polling client requests again', async () => {
  const feeds = ['a', 'b', 'c', 'd', 'e', 'f'].map(id => ({ id, host: 'limited' }));
  const { scheduler, calls } = schedule(feeds, {}, () => new Promise(resolve => {
    setTimeout(() => resolve({ failed: false }), 40_000);
  }));
  scheduler.demand(feeds.map(feed => feed.id));
  const polling = setInterval(() => scheduler.demand(feeds.map(feed => feed.id)), 3_000);
  try {
    await vi.advanceTimersByTimeAsync(120_000);
    expect(calls.find(call => call.id === 'e')?.at).toBe(80_000);
    expect(calls.find(call => call.id === 'f')?.at).toBe(80_000);
  } finally {
    clearInterval(polling);
    scheduler.stop();
  }
});

it('keeps the groups a viewer has open ahead of groups a panning visitor has moved on from', async () => {
  // On 6 November 2026 a visitor panning across Munich asked for some forty Lime groups within minutes. The
  // Berlin groups a viewer had open, asked for again behind them, waited up to twelve minutes, and five
  // expired: a group's scooters expire 15 minutes after its collection starts, and Berlin's took 2.5.
  const account = { host: 'web-production.lime.bike', paced: true, concurrencyKey: 'lime-account:primary', keepsIdleTurns: true,
    watchMs: 3 * MINUTE, idleIntervalMs: 72 * 60 * MINUTE };
  const berlin = ['berlin-a', 'berlin-b', 'berlin-c'].map(id => ({ id, ...account }));
  const munich = Array.from({ length: 30 }, (_, i) => ({ id: `munich-${i}`, ...account }));
  const lapsed = new Map<string, number>();
  const { scheduler, times } = schedule([...berlin, ...munich], { lastCollectedAt: () => T0 - 2 * MINUTE,
    onLapse: feed => lapsed.set(feed.id, (Date.now() - T0) / MINUTE) },
    feed => new Promise(resolve => setTimeout(resolve, feed.id.startsWith('berlin') ? 150_000 : 60_000)));
  // Five minutes in, the visitor pans past three new groups every 20 seconds, then stays on the last six.
  let step = -1;
  const visitor = setInterval(() => {
    if (Date.now() - T0 >= 5 * MINUTE) step = Math.min(step + 1, 8);
    if (step >= 0) scheduler.demand(munich.slice(3 * step, 3 * step + 6).map(feed => feed.id));
  }, 20_000);
  const viewer = setInterval(() => scheduler.demand(berlin.map(feed => feed.id)), 20_000);
  try {
    scheduler.demand(berlin.map(feed => feed.id));
    await vi.advanceTimersByTimeAsync(20 * MINUTE);
    clearInterval(viewer);
    clearInterval(visitor);
    await vi.advanceTimersByTimeAsync(20 * MINUTE);
    for (const feed of berlin) {
      const starts = [...times(feed.id).filter(at => at < 20), 20];
      // Each collection starts in time to end before the last one's scooters are 15 minutes old.
      expect(Math.max(...starts.slice(1).map((at, i) => at - starts[i]))).toBeLessThan(12.5);
    }
    // The groups the visitor stays on from 7:40 are collected within ten minutes. Those only panned past and not
    // started by the time their watch lapsed, collected two minutes before it all began, wait for their turn.
    for (const feed of munich.slice(24)) expect(times(feed.id)[0]).toBeLessThan(17.5);
    expect(lapsed.size).toBeGreaterThan(0);
    for (const feed of munich) {
      if (lapsed.has(feed.id)) expect(times(feed.id).filter(at => at >= lapsed.get(feed.id)!)).toEqual([]);
      else expect(times(feed.id).length).toBeGreaterThan(0);
    }
  } finally {
    clearInterval(viewer);
    clearInterval(visitor);
    scheduler.stop();
  }
});

it('no longer asks for a group whose watch lapsed before it started, which goes on as an idle sweep at its turn', async () => {
  // A Lime group a visitor panned past stayed asked for: it waited behind the groups a viewer had open,
  // then took the account's turns as one someone looks at, and its whole wait counted as a visitor's.
  const idleIntervalMs = 72 * 60 * MINUTE;
  const account = { host: 'web-production.lime.bike', paced: true, concurrencyKey: 'lime-account:primary', keepsIdleTurns: true,
    watchMs: 3 * MINUTE, idleIntervalMs };
  const open = ['open-a', 'open-b'].map(id => ({ id, ...account }));
  // Its turn comes a minute in, while it waits for the account's slots; another's in 40 hours.
  const passed = { id: 'passed', ...account, idlePhase: ((T0 + MINUTE) % idleIntervalMs) / idleIntervalMs };
  const later = { id: 'later', ...account };
  const lapsed: Array<{ id: string; at: number }> = [];
  const { scheduler, calls, attention } = schedule([...open, passed, later], {
    phase: feed => feed.idlePhase ?? 0,
    lastCollectedAt: feed => feed.id === 'passed' ? T0 - 30 * 60 * MINUTE : T0 - 2 * MINUTE,
    onLapse: feed => lapsed.push({ id: feed.id, at: (Date.now() - T0) / MINUTE }),
  }, () => new Promise(resolve => setTimeout(resolve, 4 * MINUTE)));
  const viewer = setInterval(() => scheduler.demand(open.map(feed => feed.id)), 20_000);
  try {
    scheduler.demand(open.map(feed => feed.id));
    await vi.advanceTimersByTimeAsync(10_000);
    // The visitor's map shows the groups for one request, then they pan on.
    scheduler.demand(['passed', 'later']);
    expect(scheduler.refreshing('passed')).toBe(true);
    expect(calls.filter(call => call.id === 'passed')).toEqual([]);
    await vi.advanceTimersByTimeAsync(3 * MINUTE);
    expect(lapsed).toEqual([]);
    // The open groups free a slot at 4:00, well after the watch lapsed at 3:10.
    await vi.advanceTimersByTimeAsync(MINUTE);
    expect(lapsed).toEqual([{ id: 'passed', at: 4 }, { id: 'later', at: 4 }]);
    expect(scheduler.refreshing('passed')).toBe(false);
    expect(calls.filter(call => call.id === 'passed')).toEqual([{ id: 'passed', at: 4 * MINUTE, reason: 'idle' }]);
    expect(attention.get('passed')?.urgent()).toBe(false);
    // The groups still on screen keep their place.
    expect(calls.filter(call => call.id === 'open-a').map(call => call.at / MINUTE)).toEqual([0, 4]);
    // The other's turn is 40 hours on, and it waits for it.
    await vi.advanceTimersByTimeAsync(39 * 60 * MINUTE);
    expect(calls.filter(call => call.id === 'later')).toEqual([]);
    await vi.advanceTimersByTimeAsync(2 * 60 * MINUTE);
    expect(calls.filter(call => call.id === 'later')).toEqual([{ id: 'later', at: 40 * 60 * MINUTE, reason: 'idle' }]);
  } finally {
    clearInterval(viewer);
    scheduler.stop();
  }
});

it('gives a town on a paced host its own turn back when its watch lapses before its sweep starts', async () => {
  // From about 17:38 CET on 24 November 2026 one visitor asked for 17 RideMovi areas within a quarter of an hour.
  // Two towns were swept at once; 16 others, all swept that day, waited for the host's slots, and once their watch
  // lapsed each was swept for nobody: 1,045 requests, one after another until 19:34.
  const DAY = 24 * 60 * MINUTE;
  const host = { host: 'api.ridemoviapp.com', paced: true, watchMs: 2 * MINUTE, idleIntervalMs: DAY };
  const swept = ['koeln', 'bonn', 'essen'].map(id => ({ id, ...host }));
  // Volos's turn comes a minute in, while the visitor's two sweeps hold the slots.
  const volos = { id: 'volos', ...host, idlePhase: ((T0 + MINUTE) % DAY) / DAY };
  const lapsed: string[] = [];
  const { scheduler, calls } = schedule([...swept, volos], {
    phase: feed => feed.idlePhase ?? 0,
    lastCollectedAt: feed => feed.id === 'volos' ? T0 - 20 * 60 * MINUTE : T0 - 2 * 60 * MINUTE,
    onLapse: feed => lapsed.push(feed.id),
  }, feed => new Promise(resolve => setTimeout(resolve, feed.id === 'volos' ? MINUTE : 20 * MINUTE)));
  const of = (id: string) => calls.filter(call => call.id === id).map(call => ({ at: call.at / MINUTE, reason: call.reason }));
  try {
    scheduler.demand(['koeln', 'bonn']);
    await vi.advanceTimersByTimeAsync(10_000);
    scheduler.demand(['essen', 'volos']);
    await vi.advanceTimersByTimeAsync(60 * MINUTE);
    expect(of('koeln')).toEqual([{ at: 0, reason: 'wake' }]);
    expect(lapsed).toEqual(['essen', 'volos']);
    // Volos's turn had come: it is swept as an idle town once a slot is free. Essen's is tomorrow's.
    expect(of('volos')).toEqual([{ at: 20, reason: 'idle' }]);
    expect(of('essen')).toEqual([]);
    expect(scheduler.refreshing('essen')).toBe(false);
    // Asked for again, it is swept at once, as before.
    scheduler.demand(['essen']);
    await vi.advanceTimersByTimeAsync(0);
    expect(of('essen')).toEqual([{ at: 60 + 1 / 6, reason: 'wake' }]);
  } finally { scheduler.stop(); }
});

it('still sweeps a feed off a paced host at once when its watch lapses before it starts', async () => {
  const { scheduler, calls } = schedule(['a', 'b', 'c'].map(id => ({ id, host: 'gbfs.example', watchMs: 2 * MINUTE })),
    { lastCollectedAt: () => T0 - 2 * MINUTE }, feed => new Promise(resolve => setTimeout(resolve, feed.id === 'c' ? 0 : 10 * MINUTE)));
  try {
    scheduler.demand(['a', 'b']);
    await vi.advanceTimersByTimeAsync(10_000);
    scheduler.demand(['c']);
    await vi.advanceTimersByTimeAsync(15 * MINUTE);
    expect(calls.filter(call => call.id === 'c').map(call => ({ at: call.at / MINUTE, reason: call.reason })))
      .toEqual([{ at: 10, reason: 'idle' }]);
  } finally { scheduler.stop(); }
});

it('warms a deploy\'s new feeds up a stage at a time, so the feeds the cache holds keep their turns', async () => {
  // 30 new feeds on three hosts, 20 seconds a first collection; Lyon, restored, is due 25 seconds in.
  // All due at once, the new feeds would hold every slot until 100 seconds.
  const added = Array.from({ length: 30 }, (_, i) => ({ id: `new-${'abc'[i % 3]}-${Math.floor(i / 3)}`, host: `host-${'abc'[i % 3]}` }));
  const { scheduler, calls, times } = schedule([{ id: 'lyon', host: 'fr' }, ...added],
    { lastCollectedAt: feed => feed.id === 'lyon' ? T0 - 19 * MINUTE : undefined,
      phase: feed => feed.id === 'lyon' ? 25_000 / (20 * MINUTE) : 0 },
    () => new Promise(resolve => setTimeout(resolve, 20_000)));
  try {
    await vi.advanceTimersByTimeAsync(0);
    // The first stage: six, two on each host.
    expect(calls.map(call => call.id).sort()).toEqual(['new-a-0', 'new-a-1', 'new-b-0', 'new-b-1', 'new-c-0', 'new-c-1']);
    scheduler.demand(['new-c-9'], Date.now());
    await vi.advanceTimersByTimeAsync(20_000);
    // A new feed someone looks at goes first, its stage notwithstanding.
    expect(calls.find(call => call.id === 'new-c-9')).toEqual({ id: 'new-c-9', at: 20_000, reason: 'wake' });
    await vi.advanceTimersByTimeAsync(20_000);
    expect(times('lyon')).toEqual([40_000 / MINUTE]);
    await vi.advanceTimersByTimeAsync(3 * MINUTE);
    expect(new Set(calls.map(call => call.id)).size).toBe(31);
  } finally { scheduler.stop(); }
});

it('collects every feed at once on a cold start, and an always-fast new feed at once beside restored ones', async () => {
  const cold = schedule(Array.from({ length: 12 }, (_, i) => ({ id: `feed-${i}`, host: `host-${i}` })), {},
    () => new Promise(resolve => setTimeout(resolve, 20_000)));
  try {
    await vi.advanceTimersByTimeAsync(20_000);
    expect(cold.calls.map(call => call.at / 1000)).toEqual([...Array(6).fill(0), ...Array(6).fill(20)]);
  } finally { cold.scheduler.stop(); }
  vi.setSystemTime(T0);
  const restored = schedule([{ id: 'lyon', host: 'fr' }, ...Array.from({ length: 12 }, (_, i) => ({ id: `new-${i}`, host: `host-${i}` })),
    { id: 'basel', host: 'ch', fast: true }], { lastCollectedAt: feed => feed.id === 'lyon' ? T0 - 5 * MINUTE : undefined });
  try {
    await vi.advanceTimersByTimeAsync(0);
    expect(restored.times('basel')).toEqual([0]);
    // The new idle feeds: the first stage now, the second 15 seconds later.
    expect(restored.calls.filter(call => call.id.startsWith('new-'))).toHaveLength(6);
    await vi.advanceTimersByTimeAsync(15_000);
    expect(restored.calls.filter(call => call.id.startsWith('new-')).map(call => call.at / 1000)).toEqual([...Array(6).fill(0), ...Array(6).fill(15)]);
  } finally { restored.scheduler.stop(); }
});

// A Lime group: swept every two hours here while nobody looks, and every ten minutes for a view of groups of scooters.
const group = { host: 'lime', watchMs: 3 * MINUTE, idleIntervalMs: 120 * MINUTE, wideIntervalMs: 10 * MINUTE };
const wide = (scheduler: FeedScheduler<Feed>, ids: string[]) => scheduler.demand(ids, Date.now(), undefined, true);

it('collects a feed for a wide view at once when its positions are too old to show, then only every ten minutes', async () => {
  const { scheduler, times, calls, attention } = schedule([{ id: 'mitte', ...group }]);
  let viewer: ReturnType<typeof setInterval> | undefined;
  try {
    await vi.advanceTimersByTimeAsync(20 * MINUTE);
    // Nothing of it to show: the view waits for it as a street's would.
    expect(wide(scheduler, ['mitte'])).toEqual(['mitte']);
    expect(times('mitte')).toEqual([0, 20]);
    expect(calls.at(-1)?.reason).toBe('wake');
    expect(scheduler.refreshing('mitte')).toBe(true);
    await vi.advanceTimersByTimeAsync(0);
    // The map asks again every minute.
    viewer = setInterval(() => wide(scheduler, ['mitte']), MINUTE);
    await vi.advanceTimersByTimeAsync(9.5 * MINUTE);
    expect(times('mitte')).toEqual([0, 20]);
    await vi.advanceTimersByTimeAsync(16 * MINUTE);
    expect(times('mitte')).toEqual([0, 20, 30, 40]);
    expect(calls.slice(-2).map(call => call.reason)).toEqual(['wide', 'wide']);
    // Someone looks, so its requests need not keep an idle sweep's spacing; but no request waits for it,
    // and it is judged as an idle feed, not as one meant to be a minute old.
    expect(attention.get('mitte')?.urgent()).toBe(true);
    expect(scheduler.refreshing('mitte')).toBe(false);
    expect(scheduler.fastSince('mitte')).toBeUndefined();
    expect(scheduler.mode({ id: 'mitte', ...group })).toBe('idle');
    // The view closed, nothing more is collected for it: its next sweep is the idle one, at two hours.
    clearInterval(viewer);
    await vi.advanceTimersByTimeAsync(60 * MINUTE);
    expect(times('mitte')).toEqual([0, 20, 30, 40]);
    expect(attention.get('mitte')?.urgent()).toBe(false);
    await vi.advanceTimersByTimeAsync(15 * MINUTE);
    expect(times('mitte')).toEqual([0, 20, 30, 40, 120]);
  } finally { clearInterval(viewer); scheduler.stop(); }
});

it('collects at once a feed whose last collection left out a kind the request asks for, in a wide view too, but not a failed one', async () => {
  let fail = false;
  const { scheduler, times, calls } = schedule([{ id: 'mitte', ...group }], {}, async () => ({ failed: fail }));
  const lacking = new Set(['mitte']);
  try {
    await vi.advanceTimersByTimeAsync(5 * MINUTE);
    expect(scheduler.demand(['mitte'])).toEqual(['mitte']);
    await vi.advanceTimersByTimeAsync(0.5 * MINUTE);
    // Swept for scooters alone half a minute ago: a request for scooters waits for the minute.
    expect(scheduler.demand(['mitte'])).toEqual([]);
    expect(times('mitte')).toEqual([0, 5]);
    // A request for bikes it left out has it swept again at once, as a wide view of them does.
    expect(scheduler.demand(['mitte'], Date.now(), undefined, false, lacking)).toEqual(['mitte']);
    expect(times('mitte')).toEqual([0, 5, 5.5]);
    expect(calls.at(-1)?.reason).toBe('wake');
    await vi.advanceTimersByTimeAsync(0.25 * MINUTE);
    expect(scheduler.demand(['mitte'], Date.now(), undefined, true, lacking)).toEqual(['mitte']);
    expect(scheduler.refreshing('mitte')).toBe(true);
    // One that failed keeps to its retries.
    fail = true;
    await vi.advanceTimersByTimeAsync(0.25 * MINUTE);
    scheduler.demand(['mitte'], Date.now(), undefined, false, lacking);
    await vi.advanceTimersByTimeAsync(0);
    const failedAt = times('mitte').length;
    expect(scheduler.demand(['mitte'], Date.now(), undefined, false, lacking)).toEqual([]);
    expect(times('mitte')).toHaveLength(failedAt);
  } finally { scheduler.stop(); }
});

it('watches a feed for a wide view as for any other when it has no interval for wide views', async () => {
  const { scheduler, times } = schedule([{ id: 'lyon', host: 'fr' }]);
  try {
    await vi.advanceTimersByTimeAsync(5 * MINUTE);
    expect(wide(scheduler, ['lyon'])).toEqual(['lyon']);
    await vi.advanceTimersByTimeAsync(3.5 * MINUTE);
    expect(times('lyon')).toEqual([0, 5, 6, 7, 8]);
    expect(scheduler.fastSince('lyon')).toBe(T0 + 5 * MINUTE);
  } finally { scheduler.stop(); }
});

it('collects a feed a wide view keeps shown every minute once someone looks at its streets', async () => {
  const { scheduler, times, calls } = schedule([{ id: 'mitte', ...group }]);
  const far = setInterval(() => wide(scheduler, ['mitte']), MINUTE);
  let near: ReturnType<typeof setInterval> | undefined;
  try {
    await vi.advanceTimersByTimeAsync(12.5 * MINUTE);
    expect(times('mitte')).toEqual([0, 10]);
    // Zoomed in on positions two and a half minutes old: collected at once, and every minute while they look.
    expect(scheduler.demand(['mitte'])).toEqual(['mitte']);
    expect(calls.at(-1)).toEqual({ id: 'mitte', at: 12.5 * MINUTE, reason: 'wake' });
    near = setInterval(() => scheduler.demand(['mitte']), MINUTE);
    await vi.advanceTimersByTimeAsync(3 * MINUTE);
    expect(times('mitte')).toEqual([0, 10, 12.5, 13.5, 14.5, 15.5]);
    expect(scheduler.fastSince('mitte')).toBe(T0 + 12.5 * MINUTE);
    // Zoomed out again, the watch runs out three minutes after its last request, at 18:30, and the wide
    // view's ten minutes count from the last collection: its request at 29:00 starts the next.
    clearInterval(near);
    await vi.advanceTimersByTimeAsync(14 * MINUTE);
    expect(times('mitte').slice(6)).toEqual([16.5, 17.5, 18.5, 29]);
    expect(calls.at(-1)?.reason).toBe('wide');
  } finally { clearInterval(far); clearInterval(near); scheduler.stop(); }
});

it('goes by the positions the map shows, when told, to keep a feed shown for a wide view', async () => {
  // Collected two minutes ago, but its positions were dropped: nothing of it shows.
  let shown = false;
  const { scheduler, times, calls } = schedule([{ id: 'mitte', ...group }], { showsPositions: () => shown });
  try {
    await vi.advanceTimersByTimeAsync(2 * MINUTE);
    expect(wide(scheduler, ['mitte'])).toEqual(['mitte']);
    expect(calls.at(-1)).toEqual({ id: 'mitte', at: 2 * MINUTE, reason: 'wake' });
    shown = true;
    await vi.advanceTimersByTimeAsync(5 * MINUTE);
    expect(wide(scheduler, ['mitte'])).toEqual([]);
    expect(times('mitte')).toEqual([0, 2]);
  } finally { scheduler.stop(); }
});

it('collects a feed a wide view keeps shown after the towns asked for and before the idle sweeps', async () => {
  const release = new Map<string, () => void>();
  let held = false;
  const { scheduler, times, calls } = schedule([{ id: 'sweep-a', host: 'lime' }, { id: 'sweep-b', host: 'lime' },
    { id: 'idle', host: 'lime' }, { id: 'mitte', ...group }, { id: 'street', ...group }], {},
  feed => held ? new Promise<void>(resolve => release.set(feed.id, resolve)) : Promise.resolve());
  try {
    await vi.advanceTimersByTimeAsync(12 * MINUTE);
    wide(scheduler, ['mitte']);
    expect(times('mitte')).toEqual([0, 12]);
    await vi.advanceTimersByTimeAsync(7.5 * MINUTE);
    // Two idle sweeps hold the host's slots from 20:00, and a third waits behind them.
    held = true;
    await vi.advanceTimersByTimeAsync(3 * MINUTE);
    expect([...release.keys()]).toEqual(['sweep-a', 'sweep-b']);
    // The wide view's ten minutes are over; then someone opens another group's streets.
    expect(wide(scheduler, ['mitte'])).toEqual([]);
    expect(scheduler.demand(['street'])).toEqual(['street']);
    held = false;
    release.get('sweep-a')!();
    await vi.advanceTimersByTimeAsync(0);
    release.get('sweep-b')!();
    await vi.advanceTimersByTimeAsync(0);
    expect(calls.slice(-3)).toEqual([{ id: 'street', at: 22.5 * MINUTE, reason: 'wake' },
      { id: 'mitte', at: 22.5 * MINUTE, reason: 'wide' }, { id: 'idle', at: 22.5 * MINUTE, reason: 'idle' }]);
  } finally { scheduler.stop(); }
});

it('queues an expired wide view behind the older idle sweep', async () => {
  const release = new Map<string, () => void>();
  let held = false;
  const { scheduler, calls } = schedule([{ id: 'first', host: 'lime' }, { id: 'second', host: 'lime' },
    { id: 'idle', host: 'lime' }, { id: 'mitte', ...group }], {},
  feed => held ? new Promise<void>(resolve => release.set(feed.id, resolve)) : Promise.resolve());
  try {
    await vi.advanceTimersByTimeAsync(12 * MINUTE);
    wide(scheduler, ['mitte']);
    await vi.advanceTimersByTimeAsync(7.5 * MINUTE);
    held = true;
    await vi.advanceTimersByTimeAsync(3 * MINUTE);
    expect([...release.keys()]).toEqual(['first', 'second']);
    wide(scheduler, ['mitte']);
    await vi.advanceTimersByTimeAsync(5 * MINUTE);
    held = false;
    release.get('first')!();
    await vi.advanceTimersByTimeAsync(0);
    expect(calls.slice(-2).map(({ id, reason }) => [id, reason])).toEqual([['idle', 'idle'], ['mitte', 'idle']]);
  } finally { scheduler.stop(); }
});

it('judges only the feeds due when a request starts a collection, not the thousands waiting for their turn', async () => {
  // Each pump sorted all 8,074 feeds on 5 December 2026, judging each pair's modes at each comparison: 41% of the
  // main thread's work, and holds of the event loop by night (docs/OBSERVABILITY.md, event_loop_held).
  let judged = 0;
  const feeds = Array.from({ length: 8_000 }, (_, i) => ({ id: `feed-${i}`, host: `host-${i % 300}` }));
  const { scheduler, calls } = schedule(feeds, {
    // Collected a minute ago, their turns come 10 minutes on.
    lastCollectedAt: () => T0 - MINUTE, phase: () => 0.5,
    alwaysFast: () => { judged++; return false; },
  });
  try {
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toEqual([]);
    judged = 0;
    expect(scheduler.demand(['feed-42'])).toEqual(['feed-42']);
    expect(calls.map(call => call.id)).toEqual(['feed-42']);
    expect(judged).toBeLessThan(10);
  } finally { scheduler.stop(); }
});

it('looks for late feeds only once one can be late, not through every feed at each collection', async () => {
  // wakeLate went through all 8,074 feeds at each pump on 5 December 2026 to find none late (docs/OBSERVABILITY.md).
  let looked = 0;
  const feeds = Array.from({ length: 8_000 }, (_, i) => ({ id: `feed-${i}`, host: `host-${i % 300}`,
    get paced() { looked++; return true; } }));
  const { scheduler, calls } = schedule(feeds, { lastCollectedAt: () => T0 - MINUTE, phase: () => 0.5 });
  try {
    await vi.advanceTimersByTimeAsync(0);
    expect(calls).toEqual([]);
    looked = 0;
    expect(scheduler.demand(['feed-42'])).toEqual(['feed-42']);
    await vi.advanceTimersByTimeAsync(0);
    expect(calls.map(call => call.id)).toEqual(['feed-42']);
    expect(looked).toBeLessThan(100);
  } finally { scheduler.stop(); }
});

it('holds a feed until its client can make its requests, without a slot, and lets the others of its host go meanwhile', async () => {
  // Two Lime groups of an account, whose hour lets the first start three minutes on.
  const views: CollectionView[] = [];
  const startsAt = (_now: number, view: CollectionView) => { views.push(view); return T0 + 3 * MINUTE; };
  const lime = { host: 'lime', paced: true, concurrencyKey: 'account', idleIntervalMs: 72 * 60 * MINUTE, watchMs: 1.5 * MINUTE };
  const { scheduler, times } = schedule([{ ...lime, id: 'held', startsAt }, { ...lime, id: 'second' }, { ...lime, id: 'third' }],
    { lastCollectedAt: () => T0 - 5 * MINUTE });
  try {
    await vi.advanceTimersByTimeAsync(0);
    expect(times('held')).toEqual([]);
    scheduler.demand(['held', 'second', 'third'], Date.now());
    await vi.advanceTimersByTimeAsync(0);
    expect(times('second')).toEqual([0]);
    expect(times('third')).toEqual([0]);
    expect(scheduler.refreshing('held')).toBe(true);
    expect(scheduler.held('held')).toBe(true);
    expect(scheduler.held('second')).toBe(false);
    expect(views.at(-1)).toEqual({ startedAt: T0 - 5 * MINUTE, looked: true, shown: true });
    await vi.advanceTimersByTimeAsync(MINUTE);
    scheduler.demand(['held'], Date.now());
    await vi.advanceTimersByTimeAsync(MINUTE);
    scheduler.demand(['held'], Date.now());
    await vi.advanceTimersByTimeAsync(MINUTE);
    expect(times('held')).toEqual([3]);
    expect(scheduler.held('held')).toBe(false);
  } finally { scheduler.stop(); }
});

it('tells a feed\'s client whether someone looks at it and whether all they ask for shows', async () => {
  const views: CollectionView[] = [];
  const startsAt = (now: number, view: CollectionView) => { views.push(view); return now + 10 * MINUTE; };
  const lime = { id: 'group', host: 'lime', paced: true, idleIntervalMs: 72 * 60 * MINUTE, wideIntervalMs: 10 * MINUTE, watchMs: 1.5 * MINUTE, startsAt };
  let shows = true;
  const { scheduler } = schedule([lime], { lastCollectedAt: () => T0 - 20 * MINUTE, showsPositions: () => shows });
  try {
    await vi.advanceTimersByTimeAsync(0);
    const seen = (act: () => void) => { views.length = 0; act(); return views[0]; };
    // A view too wide to show single scooters looks at it too.
    expect(seen(() => scheduler.demand(['group'], Date.now(), undefined, true))).toMatchObject({ looked: true, shown: true });
    // Its scooters show, but not the bikes a request asks for.
    expect(seen(() => scheduler.demand(['group'], Date.now(), undefined, false, new Set(['group'])))).toMatchObject({ looked: true, shown: false });
    await vi.advanceTimersByTimeAsync(2 * MINUTE);
    // Nobody looks at it any more, and it waits as an idle feed.
    expect(scheduler.refreshing('group')).toBe(false);
    expect(scheduler.held('group')).toBe(false);
    shows = false;
    expect(seen(() => scheduler.demand(['group'], Date.now()))).toMatchObject({ looked: true, shown: false });
  } finally { scheduler.stop(); }
});
