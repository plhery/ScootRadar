import { showsPositions, standsStill, VEHICLE_MAX_AGE_MS, type FeedSnapshot } from '../src/lib/scooterSnapshots';
import { PARKING_MAX_AGE_MS } from '../src/lib/dataFreshness';
import { hasStandby } from '../src/lib/feedCoverage';

/**
 * ok: its last collection succeeded. failing: the last collection failed, the
 * previous positions are still held. expired: it has not been collected as
 * often as its cadence promises, so the map says the provider is not sharing
 * data, or would as soon as someone looked.
 */
export type FeedState = 'ok' | 'failing' | 'expired';

/** How often a feed is meant to be collected, for judging its state. */
export interface FeedCadence {
  /**
   * When the feed went onto the active interval: 0 for an always-fast feed,
   * the start of its watch for a watched one, undefined while it is idle.
   */
  fastSince(id: string, now: number): number | undefined;
  /** An idle feed expires once it has had no successful collection for this long. */
  idleExpiryMs: number;
  /** A collector whose documented idle scan is slower, by feed id. */
  idleExpiryMsForFeed?(id: string): number | undefined;
}

/** Every feed collected every minute: the rule before idle feeds existed. */
export const ALWAYS_FAST: FeedCadence = { fastSince: () => 0, idleExpiryMs: VEHICLE_MAX_AGE_MS };

const lastSuccess = (feed: FeedSnapshot) => feed.collectedAt ?? feed.observedAt;
/** On the active interval for at least `ms`, so its collections should have kept the data that fresh. */
const fastFor = (feed: FeedSnapshot, now: number, cadence: FeedCadence, ms: number) => {
  const since = cadence.fastSince(feed.id, now);
  return since !== undefined && now - since >= ms;
};

/**
 * An idle feed's positions may be older than the map shows (15 minutes): it is
 * collected again as soon as someone looks. So it expires only when no
 * collection has succeeded for its interval and a grace. A feed collected every
 * minute, for at least 15 minutes, expires as its positions do on the map: of one
 * read over many minutes, as a Bird area's sweep, its last parts' (showsPositions).
 * One known to stand still for hours at a time has not expired while it does (standsStill), for 8 at most: its last
 * positions stand faded on the map, and it comes back by itself.
 */
export function feedState(feed: FeedSnapshot, now: number, cadence: FeedCadence = ALWAYS_FAST): FeedState {
  if (now - lastSuccess(feed) > (cadence.idleExpiryMsForFeed?.(feed.id) ?? cadence.idleExpiryMs) ||
    (fastFor(feed, now, cadence, VEHICLE_MAX_AGE_MS) && !showsPositions(feed, now) && !standsStill(feed, now))) return 'expired';
  return feed.failed ? 'failing' : 'ok';
}

/**
 * Whether an expiry report lists the feed among its host's other expired feeds. One not attempted
 * yet, as a feed a deploy adds, has no success to its name, so feedState calls it expired; it is
 * warming up, as the log and /feeds say. At 22:15 UTC on 4 November 2026, half an hour into Ryde's
 * 2,356 new groups, the report of two expired feeds listed some 300 Finnish groups the cache had not
 * reached yet (SCOOTRADAR-CACHE-66).
 */
export function expiredBeside(feed: FeedSnapshot, now: number, cadence: FeedCadence = ALWAYS_FAST): boolean {
  return !feed.skipped && feed.attemptedAt !== 0 && feedState(feed, now, cadence) === 'expired';
}

/** Whether the feed's parking availability is as fresh as its cadence promises. */
export function parkingUp(feed: FeedSnapshot, now: number, cadence: FeedCadence = ALWAYS_FAST): boolean {
  if (!feed.parking || feed.parking.stale) return false;
  const limit = fastFor(feed, now, cadence, PARKING_MAX_AGE_MS) ? PARKING_MAX_AGE_MS
    : Math.max(PARKING_MAX_AGE_MS, cadence.idleExpiryMsForFeed?.(feed.id) ?? cadence.idleExpiryMs);
  return now - feed.parking.observedAt <= limit;
}

export interface FeedStateChange {
  event: 'snapshot_feed_state';
  feed: string;
  state: FeedState;
  /** warming: not attempted yet, as a feed a deploy adds. */
  previous: FeedState | 'warming';
  secondsInPrevious: number;
  /** Our last accepted observation's age; null for a feed with none, rather than an age from 1970. */
  observationAgeSeconds: number | null;
  attemptAgeSeconds: number;
  /**
   * When the last collection failed on the status document's time, that document's own age then (StatusTimestampError):
   * negative when ahead of our clock, null when it gave no time.
   */
  statusAgeSeconds?: number | null;
}

/** A collection's error, as kept for a feed until one succeeds. */
export interface FeedFailure {
  message: string;
  /** Set when the status document's time was why (StatusTimestampError). */
  statusAgeSeconds?: number | null;
  /** The status an operator answered with (UpstreamHttpError). */
  httpStatus?: number;
  /** Set when the host answered with an empty document (UpstreamEmptyDocumentError). */
  emptyDocument?: boolean;
}

/** The failure's rejected status document's age, when it has one. */
export const statusAgeOf = (failure: FeedFailure | undefined): Pick<FeedFailure, 'statusAgeSeconds'> =>
  failure && failure.statusAgeSeconds !== undefined ? { statusAgeSeconds: failure.statusAgeSeconds } : {};

/** A feed that has stayed expired for `afterMs`, told once for each time it expires. */
export interface StillExpired {
  /** How long, the same for every feed or by feed. */
  afterMs: number | ((feed: FeedSnapshot) => number);
  /** Whether to hold the report for now: asked again on each call while the feed stays expired. */
  wait?: (feed: FeedSnapshot, now: number) => boolean;
  /** The change that expired it, and the feed as it is now. */
  report: (change: FeedStateChange, feed: FeedSnapshot) => void;
}

const reportAfter = ({ afterMs }: StillExpired, feed: FeedSnapshot) => typeof afterMs === 'function' ? afterMs(feed) : afterMs;

/**
 * How long a feed stays expired before Sentry hears of it: not a blip, as Voi Switzerland's of
 * 105 seconds on 16 October 2026. Grafana's "feed stopped" waits 10 minutes, and 15 for Voi Switzerland.
 */
export const EXPIRED_REPORT_DELAY_MS = 5 * 60_000;

/**
 * Longer for a feed that stalls upstream and comes back on its own. Voi's Swiss feed moves every
 * 8 minutes and reaches us 3 to 5 minutes later, so it runs 2 or 3 minutes short of expiring; on
 * 16 and 17 October 2026 Voi stopped it for up to 21 minutes three times, and it was back within
 * 10 minutes of expiring each time. Since 28 October its scooters come from Voi's rider map, and it
 * stalls so only while that fails (swissAppMaps.ts).
 */
const EXPIRED_REPORT_DELAYS_MS: Readonly<Record<string, number>> = { 'national:voiscooters.com': 15 * 60_000 };

/** A feed whose own idle expiry is this long or longer is collected seldom on purpose, as the app maps once a day. */
const SLOW_SWEEP_EXPIRY_MS = 60 * 60_000;

/**
 * Longer for a feed swept slowly on purpose. Its sweep waits while views someone watches take its
 * client's turns, and runs late after a deploy; a new feed's first collection may fail and be
 * retried. On 25 October 2026 Whoosh's Recife sweep ran 9 minutes past its grace while São Paulo
 * and Santiago were watched, BinBin's Sakarya 6 after a restart, and a Lime group in Rome added
 * that day failed its first collection: each was back within 10 minutes. Lime's Berlin groups,
 * starved by a watched view for up to 53 minutes the same day, are still told.
 */
export const SLOW_SWEEP_REPORT_DELAY_MS = 30 * 60_000;

/**
 * Longer for a feed whose host still answers while its data has stopped (stalledAt), where the stall is the
 * platform's and nothing on our side or the operator's can be done. NRW.Mobidrom, which publishes Voi's twelve feeds
 * in North Rhine-Westphalia, stalled so that all twelve stayed expired together for 130, 128 and 136 minutes on 25
 * and 26 October 2026 and 54 on 8 November (SCOOTRADAR-CACHE-5V), each time back on its own, while Voi's other German
 * feeds ran on. Voi publishes
 * no feed of its own for these towns to fall back on: its public GBFS covers Belgium and France, and its other German
 * towns come from MobiData BW and its rider map. Prometheus and Grafana's "feed stopped" show such a stall; Sentry
 * hears of it only once it outlasts any seen.
 */
const STALL_REPORT_DELAYS_MS: Readonly<Record<string, number>> = {
  'www.mobilitaetsdaten.nrw': 3 * 3600_000,
  /**
   * openOV, whose copy of NS's OV-fiets feed is the only one, served its station documents empty from about 03:55 UTC on
   * 3 December 2026, the day the feed went on, with one whole copy at 04:59: the feed expired at 04:24 and again at
   * 05:14, and Sentry heard of each (SCOOTRADAR-CACHE-6P). The map says OV-fiets is not sharing data either way.
   */
  'gbfs.openov.nl': 3 * 3600_000,
  /**
   * Hamburg's open data, the only source of StadtRAD's counts without a key, whose copy of them stops while its API goes
   * on answering: from 24 November 2026 02:42 UTC for 9 hours, from 30 November 22:10 for 38, from 3 December 17:38 for 115,
   * from 15 December 14:02 for 18, and from 24 December 02:31, the feed's first night on the map (SCOOTRADAR-CACHE-77).
   * The city restarts it on a working day. The map says StadtRAD gives no data meanwhile.
   */
  'iot.hamburg.de': 5 * 24 * 3600_000,
};

/**
 * Longer for a national feed Lime's groups stand by for (hasStandby) when it stalls while sharedmobility.ch still answers.
 * Lime's Zürich, Basel and Uster stop there all the time: from 8 to 23 December 2026 each expired some 190 times, most
 * for 4 minutes, 23 to 33 times for over an hour and once for 24 hours, and came back by itself (SCOOTRADAR-CACHE-6D,
 * 77 events in 14 days with a wait of an hour). The groups read the towns from Lime meanwhile, at once where somebody
 * looks: of the 134 hours Basel's copy was down in nine days, its groups had no scooter for 2. So Sentry hears of a
 * stall only once it is likely for good, after two days. A group that fails is a feed of its own, told as Lime's; a
 * failure of the national feed that may be ours is told as usual.
 */
const STANDBY_STALL_REPORT_DELAY_MS = 48 * 60 * 60_000;

/**
 * Longer for a feed whose file is known to stand still (standsStill), while its host still answers with the old one.
 * Pick-e-Bike's in Basel is MobiData BW's copy of sharedmobility.ch's, whose own list has the same bikes meanwhile:
 * nobody has newer ones, and nothing on our side can be done. On 23 December 2026 Sentry heard of its stops five times
 * (SCOOTRADAR-CACHE-5S): of three that morning, 46 to 121 minutes long, which the map has since bridged with faded
 * bikes, and twice, at 19:32 and after a restart at 20:01, of the one that began at 16:27 UTC and lasted 7 hours. Past
 * 8 hours (3 until the 24th) the map says that Pick-e-Bike gives no data, and Grafana's "feed stopped" shows it. Sentry
 * hears of it a day later, when it is likely for good: sooner than of Lime's, as nothing stands by for these bikes.
 * MobiData BW's other feeds are told as usual, and so is a refusal or no answer, which may be ours.
 */
const STANDS_STILL_REPORT_DELAY_MS = 24 * 60 * 60_000;

/**
 * Longer for a feed whose host refuses it for asking too often (HTTP 429), as its last collection failed on: Sentry is
 * for what an agent can act on, and an operator's throttle that lifts by itself is not. Yoio's GBFS host, Atom's, refused
 * Erfurt from 17:03 UTC on 28 November 2026 without a Retry-After, collected 3 times an hour, and the feed was back after
 * 19 minutes expired, Göttingen's after 5 that morning: two events of SCOOTRADAR-CACHE-6N. A shorter gap is in the log's
 * `snapshot_feed_state` lines and in Prometheus; one past half an hour is told, as it may be a block of ours.
 */
export const RATE_LIMITED_REPORT_DELAY_MS = 30 * 60_000;

/**
 * Whether a feed's last collection says its host answered while its data had stopped: it succeeded, and its data
 * then aged past the limit; it refused the status document for its time; the host answered with an empty document,
 * as openOV did on 3 December 2026; or the platform answered 404 or a server error, as NRW.Mobidrom's documents and
 * manifests did on 26 October 2026. A refused token (401, 403) or no answer at all may be ours, and is reported as
 * usual; a refusal for asking too often (429) after half an hour (RATE_LIMITED_REPORT_DELAY_MS).
 */
export function stalledAt(feed: FeedSnapshot, host: string | undefined, failure: FeedFailure | undefined): string | undefined {
  const status = failure?.httpStatus;
  const answered = !feed.failed || failure?.statusAgeSeconds !== undefined || failure?.emptyDocument === true || status === 404 ||
    (status !== undefined && status >= 500);
  return answered ? host : undefined;
}

/**
 * How long this feed stays expired before Sentry hears of it, given its own idle expiry if it has one, its
 * host when that still answers (stalledAt), and its last collection's error, if it failed on one.
 */
export function expiredReportDelay(feed: FeedSnapshot, ownIdleExpiryMs = 0, stalledHost?: string, failure?: FeedFailure): number {
  const delay = (stalledHost === undefined ? undefined
    : STALL_REPORT_DELAYS_MS[stalledHost] ?? (hasStandby(feed.id) ? STANDBY_STALL_REPORT_DELAY_MS
      : feed.standsStill ? STANDS_STILL_REPORT_DELAY_MS : undefined)) ??
    EXPIRED_REPORT_DELAYS_MS[feed.id] ??
    (ownIdleExpiryMs >= SLOW_SWEEP_EXPIRY_MS ? SLOW_SWEEP_REPORT_DELAY_MS : EXPIRED_REPORT_DELAY_MS);
  return feed.failed && failure?.httpStatus === 429 ? Math.max(delay, RATE_LIMITED_REPORT_DELAY_MS) : delay;
}

/**
 * How long after a night ban Sentry waits for a feed to come back. An operator may take its feed
 * down for the ban, as Dott does in Trondheim, and bring it back minutes after: 7.5 on 17 October
 * 2026, 16 on the 18th. Grafana's "feed stopped" waits as long.
 */
export const CURFEW_RETURN_MS = 30 * 60_000;

/**
 * A StillExpired wait that holds the report while a night ban holds at the feed (`curfewed`), and
 * for CURFEW_RETURN_MS after it ends.
 */
export function waitOutCurfew(curfewed: (feedId: string, now: number) => boolean) {
  return (feed: FeedSnapshot, now: number) => curfewed(feed.id, now) || curfewed(feed.id, now - CURFEW_RETURN_MS);
}

/** What the log holds of a feed: its state since `since`, and the change into it until an expiry is told. */
export interface FeedStateEntry {
  state: FeedState | 'warming';
  since: number;
  change?: FeedStateChange;
  /** Saved only: the last collection's error while the feed's collections fail (restoredFailures). */
  failure?: FeedFailure;
}

/**
 * The last collection errors saved with the feed states (`saved()`), by feed, for a restart to judge each failing
 * feed by its error until its first collection ends, as before the restart: an NRW.Mobidrom stall expired then is
 * still held for its 3 hours (stalledAt), not told 5 minutes into its expiry, seconds after the restart. States
 * saved before the errors were have none, and their feeds are judged as without an error.
 */
export function restoredFailures(restored: Readonly<Record<string, FeedStateEntry>>): Map<string, FeedFailure> {
  return new Map(Object.entries(restored).flatMap(([id, { failure }]) => typeof failure?.message === 'string' ? [[id, failure]] : []));
}

/**
 * Logs every feed whose state changed since the last call. A feed also expires
 * between two collections, without any error, when its time runs out: this
 * runs on a timer, not after collections. The first
 * state seen for a feed is its baseline and is not logged. A feed not attempted
 * yet, as one a deploy adds, has 'warming' as its baseline: the state its first
 * collections leave is a change, so one that never loads is told like any other.
 *
 * `restored` holds the entries an earlier run saved (`saved()`), by feed: each is its feed's
 * previous state, so an expiry still to be told keeps its wait and one already told stays quiet
 * across a restart. An entry for a feed the first call is not handed goes, as any feed's that leaves.
 *
 * `failure` gives the last collection error of a failed feed (scooter-cache.ts), whose rejected status document's
 * age the change carries (`statusAgeSeconds`), and which `saved()` keeps for the restart (restoredFailures).
 */
export function createFeedStateLog(log: (line: string) => void = console.log,
  onChange?: (change: FeedStateChange, feed: FeedSnapshot) => void, cadence: FeedCadence = ALWAYS_FAST,
  stillExpired?: StillExpired, restored: Readonly<Record<string, FeedStateEntry>> = {},
  failure?: (feedId: string) => FeedFailure | undefined) {
  const known = new Map(Object.entries(restored).map(([id, entry]) => [id, { ...entry }]));
  const logStates = (feeds: readonly FeedSnapshot[], now = Date.now()) => {
    const seen = new Set<string>();
    for (const feed of feeds) {
      if (feed.skipped) continue;
      seen.add(feed.id);
      const previous = known.get(feed.id);
      if (feed.attemptedAt === 0) {
        if (!previous) known.set(feed.id, { state: 'warming', since: now });
        continue;
      }
      const state = feedState(feed, now, cadence);
      if (previous?.state === state) {
        if (stillExpired && previous.change?.state === 'expired' && now - previous.since >= reportAfter(stillExpired, feed) &&
          !stillExpired.wait?.(feed, now)) {
          stillExpired.report(previous.change, feed);
          previous.change = undefined;
        }
        continue;
      }
      if (!previous) {
        known.set(feed.id, { state, since: now });
        continue;
      }
      const change: FeedStateChange = { event: 'snapshot_feed_state', feed: feed.id, state, previous: previous.state,
        secondsInPrevious: Math.round((now - previous.since) / 1000),
        observationAgeSeconds: feed.observedAt ? Math.round((now - feed.observedAt) / 1000) : null,
        attemptAgeSeconds: Math.round((now - feed.attemptedAt) / 1000),
        ...(feed.failed ? statusAgeOf(failure?.(feed.id)) : {}) };
      known.set(feed.id, { state, since: now, change });
      log(JSON.stringify(change));
      onChange?.(change, feed);
    }
    for (const id of known.keys()) if (!seen.has(id)) known.delete(id);
  };
  /**
   * The entries for a restart to restore, by feed: the change only with an expiry still to be told, the last
   * collection's error only while the feed has one (`failure`).
   */
  const saved = (): Record<string, FeedStateEntry> => Object.fromEntries([...known].map(([id, { state, since, change }]) => {
    const last = failure?.(id);
    return [id, { state, since, ...(change?.state === 'expired' ? { change } : {}), ...(last ? { failure: last } : {}) }];
  }));
  return Object.assign(logStates, { saved });
}
