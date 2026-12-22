import { isIP } from 'node:net';
import * as Sentry from '@sentry/node';
import type { FeedSnapshot } from '../src/lib/scooterSnapshots';
import type { FeedStateChange } from './feedStateLog';
import { PHOTON_ORIGIN } from './photonRelay';

const REPORT_INTERVAL_MS = 3600_000;
const DISCOVERY_REPORT_AFTER_MS = 15 * 60_000;
const lastReportedAt = new Map<string, number>();
const reportedSilence = new Map<string, number>();

/**
 * Sentry, enabled only with SENTRY_DSN. A failing request keeps its method and
 * URL, query included: the map bounds, zoom and filters that reproduce it. Its
 * headers are dropped: they hold the Worker's token and the visitor's address.
 * Stack frames go without their local variables, and any IP address in the event
 * is replaced before it leaves (see withoutIps).
 * Routine feed failures are not reported, only a feed that stops being served for
 * a while (see reportFeedExpired); Prometheus and the logs cover the rest.
 */
export function initErrorReporting(env: Record<string, string | undefined> = process.env): boolean {
  const dsn = env.SENTRY_DSN?.trim();
  if (!dsn) return false;
  Sentry.init({
    dsn,
    environment: env.SENTRY_ENVIRONMENT?.trim() || env.NODE_ENV || 'development',
    release: env.SOURCE_COMMIT?.trim() || undefined,
    dataCollection: { userInfo: false, httpBodies: [] },
    // Reading them opens Node's inspector on a 127.0.0.1 port ("Debugger listening" at start)
    // and pauses the cache at every exception, caught ones included, while a worker reads them.
    includeLocalVariables: false,
    // Google's token endpoint carries its client API key in the URL. Keep authentication
    // requests out of HTTP breadcrumbs; their status is reported by the collector itself. A call to
    // Photon carries what a rider typed in the address search.
    beforeBreadcrumb(breadcrumb) {
      const url = breadcrumb.data?.url;
      if (typeof url === 'string' && ['https://securetoken.googleapis.com/', `${PHOTON_ORIGIN}/`].some(start => url.startsWith(start))) return null;
      return breadcrumb;
    },
    beforeSend(event) {
      if (event.request) {
        const { method, url, query_string } = event.request;
        event.request = { method, url, query_string };
      }
      delete event.user;
      return withoutIps(event);
    },
    // Sentry 11 attaches stack traces to messages, which then arrive as untyped exceptions.
    attachStacktrace: false,
    // Otherwise every request to an operator's feed carries Sentry's trace headers.
    tracePropagationTargets: [],
    // Sentry only warns by default; Node exits on an unhandled rejection, and so does the cache.
    // Its Dedupe drops an event that repeats the one before it: of a host's feeds expiring one after
    // another only the first arrived, one event for NRW.Mobidrom's thirteen on 26 October 2026.
    // Both reporters below limit themselves instead.
    integrations: defaults => [...defaults.filter(integration => integration.name !== 'Dedupe'),
      Sentry.onUnhandledRejectionIntegration({ mode: 'strict' })],
  });
  return true;
}

const IPV6_CANDIDATE = /(?:[0-9a-f]{0,4}:){2,}[0-9a-f.]*/gi;
const IPV4_CANDIDATE = /\d{1,3}(?:\.\d{1,3}){3}/g;

function scrubText(text: string) {
  const replace = (match: string) => (isIP(match) ? '[ip]' : match);
  return text.replace(IPV6_CANDIDATE, replace).replace(IPV4_CANDIDATE, replace);
}

function scrub(value: unknown, seen: WeakSet<object>): unknown {
  if (typeof value === 'string') return scrubText(value);
  if (!value || typeof value !== 'object' || seen.has(value)) return value;
  seen.add(value);
  const record = value as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    // A key that is an address (a map keyed by client, say) goes with its value.
    if (scrubText(key) !== key) delete record[key];
    else record[key] = scrub(record[key], seen);
  }
  return value;
}

/**
 * The event with every IPv4 and IPv6 address replaced by "[ip]", in messages,
 * stack frame variables, breadcrumbs and contexts alike. A visitor's address
 * reaches the cache as a header and becomes the rate limiter's key, so it can
 * sit in the variables of any frame that handled the request.
 */
export function withoutIps<T extends object>(event: T): T {
  const seen = new WeakSet<object>();
  const record = event as Record<string, unknown>;
  for (const key of Object.keys(record)) {
    // SDK bookkeeping, never sent, and it may hold the live request.
    if (key !== 'sdkProcessingMetadata') record[key] = scrub(record[key], seen);
  }
  return event;
}

/** Whether `key` was not reported in the last hour, and now counts as reported. */
function due(key: string, now: number) {
  if (now - (lastReportedAt.get(key) ?? -Infinity) < REPORT_INTERVAL_MS) return false;
  lastReportedAt.set(key, now);
  return true;
}

/**
 * An unexpected error. Each `key` is reported at most once an hour, so a
 * failure that repeats every few seconds (a full disk, say) stays one event
 * an hour while the logs keep every occurrence.
 */
export function reportError(key: string, error: unknown, now = Date.now()) {
  if (!due(key, now)) return;
  Sentry.withScope(scope => {
    scope.setTag('operation', key.split(':')[0]);
    scope.setFingerprint(['{{ default }}', key]);
    Sentry.captureException(error);
  });
}

/**
 * A discovery that has failed every time for 15 minutes (scooter-cache.ts): until then the cache
 * collects the catalog it had and asks again every minute, so a registry that answers a minute
 * later, or a restart's first try that times out, is no event. One issue whatever the error, at
 * most one event an hour: sharedmobility.ch's outage from 02:13 UTC on 31 October 2026 was three
 * issues, a connect timeout, a timeout and a 504, and the first was raised by each night's restart.
 */
export function reportDiscoveryFailing(error: unknown, failingSince: number, now = Date.now()) {
  if (now - failingSince < DISCOVERY_REPORT_AFTER_MS || !due('discovery', now)) return;
  Sentry.withScope(scope => {
    scope.setTag('operation', 'discovery');
    scope.setFingerprint(['feed-discovery-failing']);
    scope.setContext('discovery', { failingSince: new Date(failingSince).toISOString(),
      minutesFailing: Math.floor((now - failingSince) / 60_000) });
    Sentry.captureException(error);
  });
}

/**
 * A feed that expired (see feedState) and stayed so for a while (scooter-cache.ts):
 * the map tells people the provider is not sharing data, or would as soon as
 * someone looked. Being idle is not enough: an idle feed expires only after its
 * interval and ten minutes (half an hour by default) without a successful collection.
 * One issue per host the feed is collected from, as an outage there stops its feeds
 * together: Voi's twelve feeds from NRW.Mobidrom stopped between 22:21 and 22:37
 * UTC on 25 October 2026, each its own issue then. Each feed is an event of its host's,
 * tagged with the feed, at most one an hour, so a feed that keeps expiring between
 * updates stays quiet; `alsoExpired` lists the host's other feeds expired by then.
 * A feed without a host is one the catalog no longer has, which nothing collects: the
 * national feeds after the restarts of 31 October 2026, while sharedmobility.ch was down.
 */
export function reportFeedExpired(change: FeedStateChange, feed: FeedSnapshot, lastError: string | undefined,
  host: string | undefined, alsoExpired: string[], now = Date.now()) {
  if (!due(`expired:${feed.id}`, now)) return;
  const from = host ?? 'unknown';
  Sentry.withScope(scope => {
    scope.setLevel('warning');
    scope.setFingerprint(['snapshot-feed-expired', from]);
    scope.setTags({ feed: feed.id, source: feed.source, provider: feed.provider, host: from });
    scope.setContext('feed', { ...change,
      lastError: !host ? 'none: the feed is not in the catalog, so nothing collects it'
        : feed.failed ? lastError ?? 'unknown' : 'none: the last collection succeeded, and its data has since passed the age limit' });
    scope.setContext('host', { host: from, alsoExpired: alsoExpired.length ? alsoExpired : 'none' });
    Sentry.captureMessage(`Feeds stopped being served from ${from}`);
  });
}

/** Why a rider map's private session needs an operator, as reportLoginNeeded tells it. */
export interface LoginCause {
  /** A code, as TokenRefused or SessionUnreadable: each is an issue of its own. */
  reason: string;
  /** The same in a few plain words, for the title. */
  phrase: string;
}

/**
 * A rider map read with a private session that only an operator can renew (RideMovi's, signed in on a
 * phone: docs/ridemovi-app-map.md): its token refused, or its session file missing, malformed or
 * readable by others. One issue for each map and cause, sent at once and at most one event an hour for
 * each; the client tells each refused token, and each time the file turns unreadable, once. Its towns'
 * feeds expire only a day and two hours after their last sweep, and until 23 November 2026 that expiry
 * was all Sentry heard of it: a day late, as "Feeds stopped being served from api.ridemoviapp.com",
 * the login named only in the event's context. Nothing of the token is sent.
 */
export function reportLoginNeeded(map: string, cause: LoginCause, now = Date.now()) {
  if (!due(`login:${map}:${cause.reason}`, now)) return;
  Sentry.withScope(scope => {
    scope.setLevel('error');
    scope.setFingerprint(['login-needed', map, cause.reason]);
    scope.setTags({ map, reason: cause.reason });
    Sentry.captureMessage(`${map}'s rider session needs an operator: ${cause.phrase}`);
  });
}

/** The worker's silence Sentry last heard of, saved with the feed states. */
export function reportedWorkerSilence(worker: string): number | undefined { return reportedSilence.get(worker); }

/** A silence Sentry heard of before a restart, which the restart does not end: not reported again. */
export function restoreWorkerSilence(worker: string, silentSince: number) { reportedSilence.set(worker, silentSince); }

/** Why a worker stopped asking for jobs, as far as the cache heard (RydeBroker.silenceCause). */
export interface WorkerSilenceCause {
  /** The hold the worker said it was in, as AppFailing, or a code for having no word of one, as NoWord. */
  reason: string;
  /** The same in a few plain words, for the title. */
  phrase: string;
  /** When the worker said the hold would end, in ms, or null. */
  until: number | null;
  detail: string | null;
  /** When the cache heard it, in ms, or null with no word. */
  receivedAt: number | null;
}

const isoOrNull = (ms: number | null) => (ms === null ? null : new Date(ms).toISOString());

/**
 * A worker feeds are collected through that has stopped asking for jobs (`silentSince`, see
 * RydeBroker.silentSince): paused, holding off after a refusal, or gone. Its feeds expire one after
 * another meanwhile, and this one event stands for them (scooter-cache.ts), once for each silence.
 * On 5 November 2026, with the Ryde bridge's worker paused after Ryde refused the Mac, they were
 * some ten events an hour (SCOOTRADAR-CACHE-66). With a `cause`, the title says it and each cause is
 * an issue of its own: until 17 November 2026 every silence was the one issue SCOOTRADAR-CACHE-68,
 * 14 events in 6 days, and nothing in them told the worker holding itself off as AppFailing that day
 * from 02:33 to 20:48 CET, as macOS refused to launch Ryde, from a Mac switched off.
 */
export function reportWorkerSilent(worker: string, silentSince: number, feeds: { total: number; expired: number },
  now = Date.now(), cause?: WorkerSilenceCause) {
  if (reportedSilence.get(worker) === silentSince) return;
  reportedSilence.set(worker, silentSince);
  Sentry.withScope(scope => {
    scope.setLevel('warning');
    scope.setFingerprint(cause ? ['worker-silent', worker, cause.reason] : ['worker-silent', worker]);
    scope.setTags({ worker });
    scope.setContext('worker', { silentSince: new Date(silentSince).toISOString(),
      minutesSilent: Math.floor((now - silentSince) / 60_000), feeds: feeds.total, expiredFeeds: feeds.expired,
      ...(cause && { reason: cause.reason, until: isoOrNull(cause.until), detail: cause.detail,
        statusReceivedAt: isoOrNull(cause.receivedAt) }) });
    Sentry.captureMessage(`The ${worker} worker stopped asking for jobs${cause ? `: ${cause.phrase}` : ''}`);
  });
}
