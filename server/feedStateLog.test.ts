import { describe, expect, it } from 'vitest';
import { ALWAYS_FAST, createFeedStateLog, expiredBeside, expiredReportDelay, feedState, parkingUp, restoredFailures, stalledAt, waitOutCurfew,
  type FeedCadence, type FeedFailure, type FeedStateEntry, type StillExpired } from './feedStateLog';
import { feedCurfewed } from '../src/lib/feedCurfews';
import { VEHICLE_MAX_AGE_MS, type FeedSnapshot } from '../src/lib/scooterSnapshots';

const feed = (changes: Partial<FeedSnapshot>): FeedSnapshot => ({ id: 'national:voiscooters.com', source: 'national',
  provider: 'voi', coverage: [], vehicles: [], observedAt: 0, attemptedAt: 0, stale: false, failed: false, skipped: false,
  ...changes });

it('logs a feed that expires between two collections without an error, and its return', () => {
  const lines: string[] = [];
  const logStates = createFeedStateLog(line => lines.push(line));
  const collectedAt = 1_000_000_000;
  // Collected with a source timestamp half a minute short of the age limit.
  const lagging = feed({ observedAt: collectedAt - VEHICLE_MAX_AGE_MS + 30_000, attemptedAt: collectedAt });
  logStates([lagging], collectedAt);
  logStates([lagging], collectedAt + 25_000);
  expect(lines).toEqual([]);
  logStates([lagging], collectedAt + 35_000);
  logStates([lagging], collectedAt + 40_000);
  logStates([feed({ observedAt: collectedAt + 50_000, attemptedAt: collectedAt + 60_000 })], collectedAt + 60_000);
  expect(lines.map(line => JSON.parse(line))).toEqual([
    { event: 'snapshot_feed_state', feed: 'national:voiscooters.com', state: 'expired', previous: 'ok',
      secondsInPrevious: 35, observationAgeSeconds: VEHICLE_MAX_AGE_MS / 1000 + 5, attemptAgeSeconds: 35 },
    { event: 'snapshot_feed_state', feed: 'national:voiscooters.com', state: 'ok', previous: 'expired',
      secondsInPrevious: 25, observationAgeSeconds: 10, attemptAgeSeconds: 0 },
  ]);
});

it('stays quiet about feeds that keep their state, were never attempted or are skipped', () => {
  const lines: string[] = [];
  const logStates = createFeedStateLog(line => lines.push(line));
  const now = 1_000_000_000;
  const feeds = [
    feed({ id: 'germany:dott_de_leipzig', failed: true, attemptedAt: now - 30_000 }),
    feed({ id: 'national:lime_zurich', observedAt: now - 60_000, attemptedAt: now - 30_000 }),
    feed({ id: 'national:placeholder', observedAt: now - VEHICLE_MAX_AGE_MS }),
    feed({ id: 'italy:skipped', skipped: true, attemptedAt: now }),
  ];
  for (let minute = 0; minute < 5; minute++) logStates(feeds, now + minute * 60_000);
  expect(lines).toEqual([]);
});

it('tells of a feed a deploy adds whose first collections fail, with no age for the positions it never had', () => {
  const lines: string[] = [];
  const reported: string[] = [];
  const minutes = (count: number) => count * 60_000;
  const logStates = createFeedStateLog(line => lines.push(line), undefined, ALWAYS_FAST,
    { afterMs: minutes(5), report: change => reported.push(change.previous) });
  const now = 1_000_000_000;
  const added = feed({ id: 'sweden:qick_se_orebro', provider: 'qick', failed: true, stale: true });
  logStates([added], now);
  logStates([{ ...added, attemptedAt: now + minutes(1) }], now + minutes(1));
  expect(lines.map(line => JSON.parse(line))).toEqual([{ event: 'snapshot_feed_state', feed: 'sweden:qick_se_orebro',
    state: 'expired', previous: 'warming', secondsInPrevious: 60, observationAgeSeconds: null, attemptAgeSeconds: 0 }]);
  logStates([{ ...added, attemptedAt: now + minutes(6) }], now + minutes(6));
  expect(reported).toEqual(['warming']);
  // One whose first collection succeeds is told as it comes, and not reported.
  const other = createFeedStateLog(line => lines.push(line), undefined, ALWAYS_FAST,
    { afterMs: minutes(5), report: change => reported.push(change.feed) });
  other([added], now);
  other([{ ...added, observedAt: now + 50_000, attemptedAt: now + 60_000, failed: false, stale: false }], now + 60_000);
  expect(JSON.parse(lines[1])).toMatchObject({ state: 'ok', previous: 'warming', observationAgeSeconds: 10 });
  expect(reported).toEqual(['warming']);
});

it('logs a failed collection while the previous positions are still served', () => {
  const lines: string[] = [];
  const logStates = createFeedStateLog(line => lines.push(line));
  const now = 1_000_000_000;
  logStates([feed({ observedAt: now - 20_000, attemptedAt: now - 10_000 })], now);
  logStates([feed({ observedAt: now - 20_000, attemptedAt: now + 50_000, failed: true })], now + 50_000);
  expect(JSON.parse(lines[0])).toMatchObject({ state: 'failing', previous: 'ok', observationAgeSeconds: 70 });
});

it('passes each change and its feed on', () => {
  const changes: unknown[] = [];
  const logStates = createFeedStateLog(() => {}, (change, changed) => changes.push([change.state, change.previous, changed.provider]));
  const now = 1_000_000_000;
  logStates([feed({ observedAt: now - 20_000, attemptedAt: now - 10_000 })], now);
  logStates([feed({ observedAt: now - 20_000, attemptedAt: now - 10_000 })], now + VEHICLE_MAX_AGE_MS);
  expect(changes).toEqual([['expired', 'ok', 'voi']]);
});

it('tells of a feed still expired after a while, once for each time it expires, and not of a blip', () => {
  const reported: [string, number][] = [];
  const minutes = (count: number) => count * 60_000;
  const logStates = createFeedStateLog(() => {}, undefined, ALWAYS_FAST,
    { afterMs: minutes(5), report: (change, current) => reported.push([change.previous, current.attemptedAt]) });
  const now = 1_000_000_000;
  const late = (at: number, attemptedAt = at) => [feed({ observedAt: at - VEHICLE_MAX_AGE_MS - 1_000, attemptedAt })];
  logStates([feed({ observedAt: now, attemptedAt: now })], now);
  // Expired for 105 seconds, as Voi on 16 October 2026, then back.
  logStates(late(now + minutes(15)), now + minutes(15));
  logStates(late(now + minutes(16)), now + minutes(16) + 45_000);
  logStates([feed({ observedAt: now + minutes(17), attemptedAt: now + minutes(17) })], now + minutes(17));
  expect(reported).toEqual([]);
  // Expired again, and still after five minutes: told once, with the feed as it is then.
  const expiredAt = now + minutes(32);
  logStates(late(expiredAt), expiredAt);
  logStates(late(expiredAt, expiredAt + minutes(4)), expiredAt + minutes(4));
  logStates(late(expiredAt, expiredAt + minutes(5)), expiredAt + minutes(5));
  logStates(late(expiredAt, expiredAt + minutes(9)), expiredAt + minutes(9));
  expect(reported).toEqual([['ok', expiredAt + minutes(5)]]);
});

it('waits 15 minutes for Voi\'s Swiss feed, which Voi stalls for up to 21 minutes, and 5 for the others', () => {
  const reported: [string, number][] = [];
  const minutes = (count: number) => count * 60_000;
  const logStates = createFeedStateLog(() => {}, undefined, ALWAYS_FAST,
    { afterMs: expiredReportDelay, report: (change, current) => reported.push([change.feed, current.attemptedAt]) });
  const now = 1_000_000_000;
  const voi = (observedAt: number, attemptedAt: number) => feed({ observedAt, attemptedAt });
  const dott = (observedAt: number, attemptedAt: number) => feed({ id: 'national:dott_zurich', provider: 'dott', observedAt, attemptedAt });
  logStates([voi(now, now), dott(now, now)], now);
  // As on 17 October 2026: Voi's positions are over 15 minutes old from minute 16, and new ones
  // come at minute 26, 10 minutes later. Dott stops too, and isn't back.
  for (let minute = 1; minute < 26; minute++) logStates([voi(now, now + minutes(minute)), dott(now, now + minutes(minute))], now + minutes(minute));
  logStates([voi(now + minutes(25), now + minutes(26)), dott(now, now + minutes(26))], now + minutes(26));
  expect(reported).toEqual([['national:dott_zurich', now + minutes(21)]]);

  // Voi stops again and isn't back: told 15 minutes after it expires.
  for (let minute = 27; minute <= 80; minute++) logStates([voi(now + minutes(25), now + minutes(minute))], now + minutes(minute));
  expect(reported).toEqual([['national:dott_zurich', now + minutes(21)], ['national:voiscooters.com', now + minutes(56)]]);
});

it('waits 30 minutes for a feed collected seldom on purpose, as the app maps were every two hours', () => {
  const reported: [string, number][] = [];
  const minutes = (count: number) => count * 60_000;
  const ownIdleExpiry = (id: string) => id === 'brazil:whoosh_br_rec' ? minutes(130) : undefined;
  const cadence: FeedCadence = { fastSince: () => undefined, idleExpiryMs: minutes(30), idleExpiryMsForFeed: ownIdleExpiry };
  const logStates = createFeedStateLog(() => {}, undefined, cadence,
    { afterMs: current => expiredReportDelay(current, ownIdleExpiry(current.id)),
      report: (change, current) => reported.push([change.feed, current.attemptedAt]) });
  const now = 1_000_000_000;
  const recife = (observedAt: number, attemptedAt: number) => feed({ id: 'brazil:whoosh_br_rec', provider: 'whoosh', observedAt, attemptedAt });
  logStates([recife(now, now)], now);
  // As on 25 October 2026: the sweep due at two hours runs about 20 minutes late, while watched
  // views hold Whoosh's queue, and the feed is back 9 minutes after expiring.
  for (let minute = 1; minute < 140; minute++) logStates([recife(now, now)], now + minutes(minute));
  logStates([recife(now + minutes(140), now + minutes(140))], now + minutes(140));
  expect(reported).toEqual([]);

  // Gone for good: told 30 minutes after it expires, and a feed with the usual cadence after 5.
  const dott = (observedAt: number, attemptedAt: number) => feed({ id: 'national:dott_zurich', provider: 'dott', observedAt, attemptedAt });
  const start = now + minutes(140);
  for (let minute = 0; minute <= 200; minute++) {
    logStates([recife(start, start + minutes(minute)), dott(start, start + minutes(minute))], start + minutes(minute));
  }
  expect(reported).toEqual([['national:dott_zurich', start + minutes(36)], ['brazil:whoosh_br_rec', start + minutes(161)]]);
});

it('holds the report while told to wait, and tells once if the feed is still expired after', () => {
  const reported: number[] = [];
  const minutes = (count: number) => count * 60_000;
  const now = 1_000_000_000;
  // As Dott in Trondheim under the night ban: down at 23:00, back at 05:00.
  let banned = true;
  const logStates = createFeedStateLog(() => {}, undefined, ALWAYS_FAST, { afterMs: minutes(5),
    wait: () => banned, report: (_change, current) => { reported.push(current.attemptedAt); } });
  const late = (at: number) => [feed({ observedAt: now, attemptedAt: at })];
  logStates(late(now), now);
  for (let minute = 16; minute < 6 * 60; minute += 10) logStates(late(now + minutes(minute)), now + minutes(minute));
  logStates([feed({ observedAt: now + minutes(361), attemptedAt: now + minutes(361) })], now + minutes(361));
  banned = false;
  logStates([feed({ observedAt: now + minutes(362), attemptedAt: now + minutes(362) })], now + minutes(370));
  expect(reported).toEqual([]);

  // Not back after the ban: told once, when it may.
  const expiredAt = now + minutes(400);
  banned = true;
  logStates(late(expiredAt), expiredAt);
  logStates(late(expiredAt + minutes(30)), expiredAt + minutes(30));
  banned = false;
  logStates(late(expiredAt + minutes(31)), expiredAt + minutes(31));
  logStates(late(expiredAt + minutes(32)), expiredAt + minutes(32));
  expect(reported).toEqual([expiredAt + minutes(31)]);
});

it('waits 30 minutes after Trondheim\'s night ban for Dott\'s feed, which came back 7.5 and 16 minutes after it', () => {
  const reported: number[] = [];
  const minutes = (count: number) => count * 60_000;
  const logStates = createFeedStateLog(() => {}, undefined, ALWAYS_FAST, { afterMs: minutes(5),
    wait: waitOutCurfew(feedCurfewed), report: (_change, current) => { reported.push(current.attemptedAt); } });
  const dott = (observedAt: number, attemptedAt: number) =>
    [feed({ id: 'norway:dott_no_trondheim', provider: 'dott', observedAt, attemptedAt })];
  // Down from about 23:00 until `after` minutes past the ban's end.
  const night = (banEnd: number, after: number) => {
    const down = banEnd - minutes(6 * 60);
    logStates(dott(down, down), down);
    for (let at = down + minutes(20); at < banEnd + minutes(after); at += minutes(1)) logStates(dott(down, at), at);
    logStates(dott(banEnd + minutes(after), banEnd + minutes(after)), banEnd + minutes(after));
  };
  // The ban ends at 05:00 in Trondheim, 03:00 UTC: on Saturday 17 October 2026 Dott was back
  // 7.5 minutes after it, and on Sunday 16, a minute after a 15-minute wait would have told.
  night(Date.parse('2026-10-17T03:00:00Z'), 7.5);
  night(Date.parse('2026-10-18T03:00:00Z'), 16);
  expect(reported).toEqual([]);

  // Saturday 24 October, not back: told 30 minutes after the ban, not before.
  const banEnd = Date.parse('2026-10-24T03:00:00Z');
  const down = banEnd - minutes(6 * 60);
  logStates(dott(down, down), down);
  for (let at = down + minutes(20); at <= banEnd + minutes(40); at += minutes(1)) logStates(dott(down, at), at);
  expect(reported).toEqual([banEnd + minutes(30)]);
});

describe('a restart with the states saved before it', () => {
  const minutes = (count: number) => count * 60_000;
  const now = 1_000_000_000;
  // Through JSON, as the file they are saved in.
  const reread = (saved: Record<string, FeedStateEntry>): Record<string, FeedStateEntry> => JSON.parse(JSON.stringify(saved));
  const zurich = (observedAt: number, attemptedAt: number) =>
    [feed({ id: 'national:dott_zurich', provider: 'dott', observedAt, attemptedAt })];
  const reporting = (reported: [string, number][], wait?: StillExpired['wait']): StillExpired => ({ afterMs: minutes(5), wait,
    report: (change, current) => { reported.push([change.previous, current.attemptedAt]); } });

  it('tells of Dott\'s feed in Trondheim, expired as the cache restarted in the night ban, 30 minutes after the ban', () => {
    const reported: [string, number][] = [];
    const stillExpired = reporting(reported, waitOutCurfew(feedCurfewed));
    const dott = (observedAt: number, attemptedAt: number) =>
      [feed({ id: 'norway:dott_no_trondheim', provider: 'dott', observedAt, attemptedAt })];
    // Saturday 24 October 2026: down from 23:00, with a deploy at 01:00 taking two minutes.
    const banEnd = Date.parse('2026-10-24T03:00:00Z');
    const down = banEnd - minutes(6 * 60);
    const restart = banEnd - minutes(4 * 60);
    const before = createFeedStateLog(() => {}, undefined, ALWAYS_FAST, stillExpired);
    for (let at = down; at < restart; at += minutes(1)) before(dott(down, at), at);
    const saved = reread(before.saved());
    expect(saved['norway:dott_no_trondheim']).toMatchObject({ state: 'expired', since: down + minutes(16),
      change: { state: 'expired', previous: 'ok' } });
    const after = createFeedStateLog(() => {}, undefined, ALWAYS_FAST, stillExpired, saved);
    // Without them, as before, its state after the restart is its baseline: nobody hears of it.
    const unsaved: [string, number][] = [];
    const baseline = createFeedStateLog(() => {}, undefined, ALWAYS_FAST, reporting(unsaved, waitOutCurfew(feedCurfewed)));
    for (let at = restart + minutes(2); at <= banEnd + minutes(40); at += minutes(1)) {
      after(dott(down, at), at);
      baseline(dott(down, at), at);
    }
    expect(reported).toEqual([['ok', banEnd + minutes(30)]]);
    expect(unsaved).toEqual([]);
  });

  it('does not tell again of an expiry told before it', () => {
    const reported: [string, number][] = [];
    const before = createFeedStateLog(() => {}, undefined, ALWAYS_FAST, reporting(reported));
    for (let minute = 0; minute <= 30; minute++) before(zurich(now, now + minutes(minute)), now + minutes(minute));
    expect(reported).toEqual([['ok', now + minutes(21)]]);
    const saved = reread(before.saved());
    expect(saved).toEqual({ 'national:dott_zurich': { state: 'expired', since: now + minutes(16) } });
    const after = createFeedStateLog(() => {}, undefined, ALWAYS_FAST, reporting(reported), saved);
    for (let minute = 32; minute <= 120; minute++) after(zurich(now, now + minutes(minute)), now + minutes(minute));
    expect(reported).toEqual([['ok', now + minutes(21)]]);
  });

  it('tells of a feed ok before it and expired after it, and forgets a feed gone since', () => {
    const lines: string[] = [];
    const reported: [string, number][] = [];
    // Its positions 14 minutes old when the cache last saves, and none newer after.
    const before = createFeedStateLog(() => {}, undefined, ALWAYS_FAST, reporting(reported));
    before(zurich(now - minutes(14), now), now);
    const saved: Record<string, FeedStateEntry> = { ...reread(before.saved()), 'italy:gone': { state: 'expired', since: now - minutes(60) } };
    expect(saved['national:dott_zurich']).toEqual({ state: 'ok', since: now });
    const after = createFeedStateLog(line => lines.push(line), undefined, ALWAYS_FAST, reporting(reported), saved);
    const unsaved: [string, number][] = [];
    const baseline = createFeedStateLog(() => {}, undefined, ALWAYS_FAST, reporting(unsaved));
    for (let minute = 2; minute <= 10; minute++) {
      after(zurich(now - minutes(14), now + minutes(minute)), now + minutes(minute));
      baseline(zurich(now - minutes(14), now + minutes(minute)), now + minutes(minute));
    }
    expect(lines.map(line => JSON.parse(line))).toEqual([{ event: 'snapshot_feed_state', feed: 'national:dott_zurich',
      state: 'expired', previous: 'ok', secondsInPrevious: 120, observationAgeSeconds: 16 * 60, attemptAgeSeconds: 0 }]);
    expect(reported).toEqual([['ok', now + minutes(7)]]);
    expect(unsaved).toEqual([]);
    expect(Object.keys(after.saved())).toEqual(['national:dott_zurich']);
  });

  it('holds an NRW.Mobidrom stall expired before it for its 3 hours, by the error its feed failed on, not for 5 minutes', () => {
    const NRW = 'www.mobilitaetsdaten.nrw';
    const stall: FeedFailure = { message: 'Status timestamp is missing or out of date', statusAgeSeconds: 2400 };
    const koeln = (at: number) => [feed({ id: 'germany:voi_de_koeln', provider: 'voi', observedAt: now - minutes(40),
      attemptedAt: at - 20_000, stale: true, failed: true })];
    // As scooter-cache.ts wires it: the hold reads the last error of each feed, until a collection succeeds.
    const run = (lastErrors: Map<string, FeedFailure>, reported: string[], restored?: Record<string, FeedStateEntry>) =>
      createFeedStateLog(() => {}, undefined, ALWAYS_FAST, {
        afterMs: current => expiredReportDelay(current, 0, stalledAt(current, NRW, lastErrors.get(current.id))),
        report: change => { reported.push(change.feed); } }, restored, id => lastErrors.get(id));
    const told: string[] = [];
    const before = run(new Map([['germany:voi_de_koeln', stall]]), told);
    before([{ ...koeln(now)[0], observedAt: now - 1000, failed: false, stale: false }], now);
    // Expired at 16 minutes and held an hour while NRW answers with old documents, then a deploy.
    for (let at = now + minutes(16); at <= now + minutes(76); at += 5000) before(koeln(at), at);
    const saved = reread(before.saved());
    expect(saved['germany:voi_de_koeln']).toMatchObject({ state: 'expired', change: { state: 'expired' }, failure: stall });
    // 5 seconds after the restart, the feed's first collection still under way.
    const after = run(restoredFailures(saved), told, saved);
    after(koeln(now + minutes(77)), now + minutes(77) + 5000);
    expect(told).toEqual([]);
    // Told once the stall outlasts its 3 hours, as without the restart.
    for (let at = now + minutes(78); at <= now + minutes(16 + 180); at += minutes(1)) after(koeln(at), at);
    expect(told).toEqual(['germany:voi_de_koeln']);
    // States saved before the errors were, or with none, hold no failure: the feed is judged as before, after 5 minutes.
    const older = reread(before.saved());
    delete older['germany:voi_de_koeln'].failure;
    expect(restoredFailures(older).size).toBe(0);
    const unheld: string[] = [];
    run(restoredFailures(older), unheld, older)(koeln(now + minutes(77)), now + minutes(77) + 5000);
    expect(unheld).toEqual(['germany:voi_de_koeln']);
  });

  it('saves no error for a feed whose collections succeed, and forgets it once one does', () => {
    const lastErrors = new Map<string, FeedFailure>([['national:dott_zurich', { message: 'HTTP 503', httpStatus: 503 }]]);
    const log = createFeedStateLog(() => {}, undefined, ALWAYS_FAST, undefined, {}, id => lastErrors.get(id));
    log([feed({ id: 'national:dott_zurich', provider: 'dott', observedAt: now, attemptedAt: now, failed: true })], now);
    expect(reread(log.saved())).toEqual({ 'national:dott_zurich': { state: 'failing', since: now, failure: { message: 'HTTP 503', httpStatus: 503 } } });
    lastErrors.delete('national:dott_zurich');
    log(zurich(now + minutes(1), now + minutes(1)), now + minutes(1));
    expect(reread(log.saved())).toEqual({ 'national:dott_zurich': { state: 'ok', since: now + minutes(1) } });
  });

  it('keeps the wait of an expiry not told yet', () => {
    const reported: [string, number][] = [];
    // Expired at minute 16 and saved at 18: told at 21, as it would have been without the restart.
    const before = createFeedStateLog(() => {}, undefined, ALWAYS_FAST, reporting(reported));
    for (let minute = 0; minute <= 18; minute++) before(zurich(now, now + minutes(minute)), now + minutes(minute));
    const after = createFeedStateLog(() => {}, undefined, ALWAYS_FAST, reporting(reported), reread(before.saved()));
    for (let minute = 20; minute <= 30; minute++) after(zurich(now, now + minutes(minute)), now + minutes(minute));
    expect(reported).toEqual([['ok', now + minutes(21)]]);
  });
});

describe('cadence', () => {
  const now = 1_000_000_000;
  const minutes = (count: number) => count * 60_000;
  const idle: FeedCadence = { fastSince: () => undefined, idleExpiryMs: minutes(30) };
  const watchedSince = (since: number): FeedCadence => ({ fastSince: () => since, idleExpiryMs: minutes(30) });

  it('keeps an idle feed ok while its collections are on time, however old its positions', () => {
    // Collected 19 minutes ago, with positions already 9 minutes old then.
    const quiet = feed({ observedAt: now - minutes(28), attemptedAt: now - minutes(19), collectedAt: now - minutes(19) });
    expect(feedState(quiet, now, idle)).toBe('ok');
    expect(feedState(quiet, now)).toBe('expired');
    // No successful collection for over half an hour.
    expect(feedState({ ...quiet, failed: true, attemptedAt: now - minutes(1) }, now + minutes(12), idle)).toBe('expired');
    expect(feedState({ ...quiet, failed: true, attemptedAt: now - minutes(1) }, now, idle)).toBe('failing');
    // Saved before collectedAt existed: its positions' time stands in.
    expect(feedState(feed({ observedAt: now - minutes(31), attemptedAt: now - minutes(1) }), now, idle)).toBe('expired');
  });

  it('judges a feed by its positions once it has been watched for 15 minutes', () => {
    const old = feed({ observedAt: now - minutes(16), attemptedAt: now - minutes(1), collectedAt: now - minutes(1) });
    // Just watched: its collection is under way.
    expect(feedState(old, now, watchedSince(now - minutes(1)))).toBe('ok');
    expect(feedState(old, now, watchedSince(now - minutes(15)))).toBe('expired');
  });

  it('judges a feed read over many minutes, as a Bird area\'s sweep, by its last parts, which the map shows', () => {
    // Austin's sweep of 22 and a half minutes, just ended, watched for 25: its first part is too old to show, its last not.
    const swept = feed({ id: 'usa:bird_us_app_austin', provider: 'bird', observedAt: now - minutes(22.5), attemptedAt: now,
      collectedAt: now, reads: { lastAt: now - 30_000, at: { 'bird:1': now - minutes(10) } } });
    const watched = watchedSince(now - minutes(25));
    expect(feedState(swept, now, watched)).toBe('ok');
    expect(feedState(swept, now + minutes(15), watched)).toBe('expired');
    // Until 10 November 2026 such a sweep came in as old as its start, and its feed read expired while watched.
    expect(feedState({ ...swept, reads: undefined }, now, watched)).toBe('expired');
  });

  it('judges parking as its cadence allows', () => {
    const parked = feed({ id: 'france:dott_fr_lyon', source: 'france', parking: { locations: [], observedAt: now - minutes(12), stale: false } });
    expect(parkingUp(parked, now, idle)).toBe(true);
    expect(parkingUp(parked, now)).toBe(false);
    expect(parkingUp(parked, now, watchedSince(now - minutes(2)))).toBe(true);
    expect(parkingUp({ ...parked, parking: { ...parked.parking!, observedAt: now - minutes(31) } }, now, idle)).toBe(false);
    expect(parkingUp({ ...parked, parking: { ...parked.parking!, stale: true } }, now, idle)).toBe(false);
  });

  it('logs no expiry for an idle feed whose positions age between collections', () => {
    const lines: string[] = [];
    const logStates = createFeedStateLog(line => lines.push(line), undefined, idle);
    for (let minute = 0; minute <= 60; minute++) {
      const collected = now + Math.floor(minute / 20) * minutes(20);
      logStates([feed({ observedAt: collected - minutes(9), attemptedAt: collected, collectedAt: collected })], now + minutes(minute));
    }
    expect(lines).toEqual([]);
  });
});

it('monitors a quota-limited idle scan at its declared cadence and keeps the active age limit', () => {
  const minute = 60_000;
  const now = 1_800_000_000_000;
  const idle: FeedCadence = { fastSince: () => undefined, idleExpiryMs: 30 * minute,
    idleExpiryMsForFeed: id => id === 'romania:lime_ro_area' ? 70 * minute : undefined };
  const lime = feed({ id: 'romania:lime_ro_area', provider: 'lime', observedAt: now, collectedAt: now, attemptedAt: now });
  expect(feedState(lime, now + 40 * minute, idle)).toBe('ok');
  expect(feedState(lime, now + 71 * minute, idle)).toBe('expired');
  expect(feedState(lime, now + 40 * minute, { ...idle, fastSince: () => now })).toBe('expired');
  expect(feedState({ ...lime, id: 'germany:public' }, now + 31 * minute, idle)).toBe('expired');
});

it('lists beside an expiry only the feeds collected before, not those a deploy added and none reached yet', () => {
  // 22:15 UTC on 4 November 2026: Ryde's report listed some 300 groups still warming up (SCOOTRADAR-CACHE-66).
  const now = 1_000_000_000;
  expect(expiredBeside(feed({ id: 'finland:ryde_app_fi_helsinki_000' }), now)).toBe(false);
  expect(expiredBeside(feed({ id: 'italy:skipped', skipped: true, attemptedAt: now - VEHICLE_MAX_AGE_MS * 2 }), now)).toBe(false);
  expect(expiredBeside(feed({ id: 'finland:ryde_app_fi_turku_030', failed: true, attemptedAt: now - 3_000 }), now)).toBe(true);
  expect(expiredBeside(feed({ observedAt: now - 60_000, attemptedAt: now - 30_000 }), now)).toBe(false);
});

it('gives a failed feed\'s change the age of the status document its last collection refused for its time', () => {
  const lines: string[] = [];
  const failures = new Map([['germany:voi_de_koeln', { message: 'Status timestamp is missing or out of date', statusAgeSeconds: 1699 }],
    ['germany:voi_de_bonn', { message: 'GBFS request failed with HTTP 503' }]]);
  const logStates = createFeedStateLog(line => lines.push(line), undefined, ALWAYS_FAST, undefined, {}, id => failures.get(id));
  const now = 1_000_000_000;
  const feeds = (failed: boolean, at: number) => ['germany:voi_de_koeln', 'germany:voi_de_bonn', 'germany:voi_de_essen'].map(id =>
    feed({ id, observedAt: now - 600_000, attemptedAt: at, failed }));
  logStates(feeds(false, now - 60_000), now);
  logStates(feeds(true, now + 60_000), now + 60_000);
  // Its failure kept, a feed that collects again without one says nothing of it.
  logStates(feeds(false, now + 120_000), now + 120_000);
  expect(lines.map(line => JSON.parse(line)).map(({ feed, state, statusAgeSeconds }) => ({ feed, state, statusAgeSeconds }))).toEqual([
    { feed: 'germany:voi_de_koeln', state: 'failing', statusAgeSeconds: 1699 },
    { feed: 'germany:voi_de_bonn', state: 'failing' },
    { feed: 'germany:voi_de_essen', state: 'failing' },
    { feed: 'germany:voi_de_koeln', state: 'ok' },
    { feed: 'germany:voi_de_bonn', state: 'ok' },
    { feed: 'germany:voi_de_essen', state: 'ok' },
  ]);
});

it('tells Sentry of NRW.Mobidrom\'s stalls only once they outlast any seen, and of what may be ours as usual', () => {
  const nrw = 'www.mobilitaetsdaten.nrw';
  const koeln = feed({ id: 'germany:voi_de_koeln', source: 'germany', failed: true });
  const delay = (failure: FeedFailure | undefined, changes: Partial<FeedSnapshot> = {}, host: string | null = nrw) =>
    expiredReportDelay({ ...koeln, ...changes }, 0, stalledAt({ ...koeln, ...changes }, host ?? undefined, failure), failure) / 60_000;
  const timestamp = 'Status timestamp is missing or out of date';
  // NRW still answers: documents too old, ahead or without a time, data aged since a collection that succeeded, a
  // missing document or a server error.
  expect([
    delay({ message: timestamp, statusAgeSeconds: 1699 }), delay({ message: timestamp, statusAgeSeconds: -400 }),
    delay({ message: timestamp, statusAgeSeconds: null }), delay(undefined, { failed: false }),
    delay({ message: 'GBFS request failed with HTTP 404', httpStatus: 404 }), delay({ message: 'GBFS request failed with HTTP 503', httpStatus: 503 }),
  ]).toEqual(Array(6).fill(180));
  // A refused token, no answer or an error of ours: as usual.
  expect([
    delay({ message: 'GBFS request failed with HTTP 401', httpStatus: 401 }), delay({ message: 'GBFS request failed with HTTP 403', httpStatus: 403 }),
    delay({ message: 'fetch failed' }), delay({ message: 'Token request to www.mobilitaetsdaten.nrw failed with HTTP 503' }), delay(undefined),
  ]).toEqual(Array(5).fill(5));
  // Asking too often: half an hour, as anywhere.
  expect(delay({ message: 'GBFS request failed with HTTP 429', httpStatus: 429 })).toBe(30);
  // Another host's stall, and a feed out of the catalog, as before.
  expect(delay({ message: timestamp, statusAgeSeconds: 1699 }, {}, 'api.mobidata-bw.de')).toBe(5);
  expect(delay({ message: timestamp, statusAgeSeconds: 1699 }, {}, null)).toBe(5);
  expect(delay({ message: timestamp, statusAgeSeconds: 1699 }, { id: 'national:voiscooters.com' }, 'api.sharedmobility.ch')).toBe(15);
});

it('tells Sentry of a stop of Hamburg\'s open data only after 5 days, longer than any seen, and of what may be ours as usual', () => {
  const stadtrad = feed({ id: 'germany:stadtrad_de_hamburg', source: 'germany', failed: true });
  const delay = (failure: FeedFailure) => expiredReportDelay(stadtrad, 0, stalledAt(stadtrad, 'iot.hamburg.de', failure), failure) / 60_000;
  // The API answers with the last counts, two hours old, as on 24 December 2026, or fails.
  expect([delay({ message: 'Status timestamp is missing or out of date', statusAgeSeconds: 8273 }),
    delay({ message: 'GBFS request failed with HTTP 503', httpStatus: 503 })]).toEqual([7200, 7200]);
  // Refused, no answer, or a list we can't read.
  expect([delay({ message: 'GBFS request failed with HTTP 403', httpStatus: 403 }), delay({ message: 'fetch failed' }),
    delay({ message: 'no station has a place, a count and its time' })]).toEqual([5, 5, 5]);
});

it('tells Sentry of openOV\'s empty documents only after 3 hours, as on 3 December 2026, and of what may be ours as usual', () => {
  const ovFiets = feed({ id: 'netherlands:ns_ov_fiets', source: 'netherlands', failed: true });
  const delay = (failure: FeedFailure | undefined, host = 'gbfs.openov.nl') =>
    expiredReportDelay(ovFiets, 0, stalledAt(ovFiets, host, failure), failure) / 60_000;
  const empty = { message: 'GBFS request answered HTTP 200 with an empty document', emptyDocument: true };
  // Empty, or the copy it kept refused for its time: openOV still answers.
  expect([delay(empty), delay({ message: 'Status timestamp is missing or out of date', statusAgeSeconds: 946 })]).toEqual([180, 180]);
  // A refused token, no answer, or a body that is not JSON: as usual.
  expect([delay({ message: 'GBFS request failed with HTTP 403', httpStatus: 403 }), delay({ message: 'fetch failed' }),
    delay({ message: 'Unexpected token \'<\', "<html>" is not valid JSON' })]).toEqual([5, 5, 5]);
  // Another host's empty document: a stall there, told after 5 minutes as before.
  expect(delay(empty, 'gbfs.nextbike.net')).toBe(5);
});

it('tells Sentry of a feed refused for asking too often (429) only after half an hour, as Yoio\'s Erfurt on 28 November 2026', () => {
  const minutes = (count: number) => count * 60_000;
  const erfurt = 'germany:yoio_de_erfurt';
  const refused: FeedFailure = { message: 'GBFS request failed with HTTP 429', httpStatus: 429 };
  const lastErrors = new Map<string, FeedFailure>();
  const reported: [string, number][] = [];
  const lines: string[] = [];
  // As scooter-cache.ts wires it, the hold reading the feed's last error on each tick.
  const logStates = createFeedStateLog(line => lines.push(line), undefined, ALWAYS_FAST, {
    afterMs: current => expiredReportDelay(current, 0, stalledAt(current, 'yoio.rideatom.com', lastErrors.get(current.id)),
      lastErrors.get(current.id)),
    report: (change, current) => reported.push([change.feed, current.attemptedAt]) }, {}, id => lastErrors.get(id));
  const now = 1_000_000_000;
  const yoio = (attemptedAt: number, failed = true) =>
    [feed({ id: erfurt, provider: 'yoio', source: 'germany', observedAt: failed ? now : attemptedAt, attemptedAt, failed, stale: failed })];
  logStates(yoio(now, false), now);
  // Refused from minute 1; expired from minute 16 for 19 minutes, back at 35: the log tells it, Sentry does not.
  lastErrors.set(erfurt, refused);
  for (let minute = 1; minute < 35; minute++) logStates(yoio(now + minutes(minute)), now + minutes(minute));
  lastErrors.delete(erfurt);
  logStates(yoio(now + minutes(35), false), now + minutes(35));
  expect(lines.map(line => JSON.parse(line).state)).toEqual(['failing', 'expired', 'ok']);
  expect(reported).toEqual([]);
  // Refused again and not back: told half an hour after it expires.
  const again = now + minutes(35);
  lastErrors.set(erfurt, refused);
  for (let minute = 1; minute <= 60; minute++) logStates([{ ...yoio(again + minutes(minute))[0], observedAt: again }], again + minutes(minute));
  expect(reported).toEqual([[erfurt, again + minutes(46)]]);
  // A refusal that turns into no answer at all, 9 minutes into its expiry, is told then, as usual.
  const third = again + minutes(61);
  reported.length = 0;
  logStates(yoio(third, false), third);
  for (let minute = 1; minute <= 30; minute++) {
    lastErrors.set(erfurt, minute < 25 ? refused : { message: 'fetch failed' });
    logStates([{ ...yoio(third + minutes(minute))[0], observedAt: third }], third + minutes(minute));
  }
  expect(reported).toEqual([[erfurt, third + minutes(25)]]);
});

it('tells Sentry of a stall of a national feed Lime\'s groups stand by for only once it is likely for good', () => {
  const host = 'api.sharedmobility.ch';
  const delay = (id: string, failure: FeedFailure | undefined, changes: Partial<FeedSnapshot> = {}) => {
    const current = feed({ id, source: 'national', provider: 'lime', failed: true, ...changes });
    return expiredReportDelay(current, 0, stalledAt(current, host, failure), failure) / 60_000;
  };
  // The status of 11 November 2026: 948 seconds old at the first failure, 2,434 at the last.
  const stalled = { message: 'Status timestamp is missing or out of date', statusAgeSeconds: 948 };
  expect(['national:lime_zurich', 'national:lime_basel', 'national:lime_uster'].map(id => delay(id, stalled)))
    .toEqual([48 * 60, 48 * 60, 48 * 60]);
  expect(delay('national:lime_zurich', undefined, { failed: false })).toBe(48 * 60);
  // No answer, or another operator's stall there: as usual; asking too often: half an hour.
  expect(delay('national:lime_zurich', { message: 'fetch failed' })).toBe(5);
  expect(delay('national:lime_zurich', { message: 'GBFS request failed with HTTP 429', httpStatus: 429 })).toBe(30);
  expect(delay('national:bolt_zurich', stalled)).toBe(5);
});

it('tells Sentry of a feed known to stand still only once it has for a day, as Pick-e-Bike\'s in Basel on 23 December 2026', () => {
  const host = 'api.mobidata-bw.de';
  const delay = (failure: FeedFailure | undefined, changes: Partial<FeedSnapshot> = {}) => {
    const current = feed({ id: 'switzerland:pick_e_bike_ch_basel', source: 'switzerland', provider: 'pick_e_bike', failed: true, standsStill: true, ...changes });
    return expiredReportDelay(current, 0, stalledAt(current, host, failure), failure) / 60_000;
  };
  // MobiData BW still answered with the file of 16:27 UTC at 19:27, then 3 hours old.
  const stalled = { message: 'Status timestamp is missing or out of date', statusAgeSeconds: 10_836 };
  expect(delay(stalled)).toBe(24 * 60);
  expect(delay(undefined, { failed: false })).toBe(24 * 60);
  // No answer or a refusal, which may be ours: as usual; asking too often: half an hour.
  expect(delay({ message: 'fetch failed' })).toBe(5);
  expect(delay({ message: 'GBFS request failed with HTTP 403', httpStatus: 403 })).toBe(5);
  expect(delay({ message: 'GBFS request failed with HTTP 429', httpStatus: 429 })).toBe(30);
  // Another of MobiData BW's feeds, as Zeus's in Villingen-Schwenningen, which Sentry heard of on 26 October 2026.
  expect(delay(stalled, { id: 'germany:zeus_de_villingen_schwenningen', source: 'germany', provider: 'zeus', standsStill: undefined })).toBe(5);
});

it('hears once of a stop that outlasts a day, a map opened on it and a restart in between', () => {
  const minutes = (count: number) => count * 60_000;
  const id = 'switzerland:pick_e_bike_ch_basel', written = Date.parse('2026-12-23T16:27:00Z');
  const failure: FeedFailure = { message: 'Status timestamp is missing or out of date', statusAgeSeconds: 10_836 };
  const bike = { vehicle_id: 'PEB:Vehicle:2209', lat: 47.5561, lng: 7.58905 } as FeedSnapshot['vehicles'][number];
  let looked = true;
  const cadence: FeedCadence = { fastSince: (_id, now) => looked ? now - minutes(60) : undefined, idleExpiryMs: minutes(30) };
  const reported: number[] = [];
  const start = (restored = {}) => createFeedStateLog(() => {}, undefined, cadence, {
    afterMs: current => expiredReportDelay(current, 0, stalledAt(current, 'api.mobidata-bw.de', failure), failure),
    report: (_change, current) => reported.push(current.attemptedAt) }, restored, () => failure);
  let states = start();
  const at = (minute: number) => {
    const now = written + minutes(minute), old = minute > 180;
    states([feed({ id, source: 'switzerland', provider: 'pick_e_bike', standsStill: true, vehicles: [bike], observedAt: written,
      collectedAt: Math.min(now, written + minutes(180)), attemptedAt: now, failed: old })], now);
  };
  for (let minute = 2; minute < 60 * 48; minute++) {
    // Nobody looks from 19:34 on, and the cache restarts at 19:50, as that evening.
    if (minute === 187) looked = false;
    if (minute === 203) states = start(states.saved());
    at(minute);
  }
  // Expired for good since 19:58, half an hour after its last collection: told a day later, once.
  expect(reported).toHaveLength(1);
  expect((reported[0] - written) / 60_000).toBeGreaterThanOrEqual(180 + 24 * 60);
  expect((reported[0] - written) / 60_000).toBeLessThanOrEqual(212 + 24 * 60);
});
