import { beforeEach, expect, it, vi } from 'vitest';
import type { ErrorEvent } from '@sentry/node';

const scope = { setLevel: vi.fn(), setFingerprint: vi.fn(), setTag: vi.fn(), setTags: vi.fn(), setContext: vi.fn() };
vi.mock('@sentry/node', () => ({
  init: vi.fn(),
  onUnhandledRejectionIntegration: vi.fn((options: unknown) => ({ name: 'OnUnhandledRejection', options })),
  captureException: vi.fn(),
  captureMessage: vi.fn(),
  withScope: (callback: (value: typeof scope) => void) => callback(scope),
}));
const Sentry = await import('@sentry/node');
const { initErrorReporting, reportDiscoveryFailing, reportedWorkerSilence, reportError, reportFeedExpired, reportLoginNeeded,
  reportWorkerSilent, restoreWorkerSilence } = await import('./errorReporting');

beforeEach(() => vi.clearAllMocks());

it('omits Google authentication URLs containing a runtime API key, and searched addresses, from breadcrumbs', () => {
  initErrorReporting({ SENTRY_DSN: 'https://key@o1.ingest.sentry.io/1' });
  const options = vi.mocked(Sentry.init).mock.calls[0][0]!;
  expect(options.beforeBreadcrumb!({ category: 'fetch', data: {
    url: 'https://securetoken.googleapis.com/v1/token?key=private-test-key', status_code: 200,
  } }, {})).toBeNull();
  // What a rider typed in the address search (photonRelay.ts).
  expect(options.beforeBreadcrumb!({ category: 'fetch', data: {
    url: 'https://photon.komoot.io/api/?q=Rue+de+Rivoli+10', status_code: 200,
  } }, {})).toBeNull();
  const portRead = { category: 'fetch', data: { url: 'https://asia-northeast1-luup-prod.cloudfunctions.net/mobileApiDBReader-ports/by-location' } };
  expect(options.beforeBreadcrumb!(portRead, {})).toEqual(portRead);
});

it('stays off without a DSN, and sends a request\'s URL but never its headers', () => {
  expect(initErrorReporting({})).toBe(false);
  expect(Sentry.init).not.toHaveBeenCalled();
  expect(initErrorReporting({ SENTRY_DSN: 'https://key@o1.ingest.sentry.io/1', NODE_ENV: 'production', SOURCE_COMMIT: 'abc123' })).toBe(true);
  const options = vi.mocked(Sentry.init).mock.calls[0][0]!;
  expect(options).toMatchObject({ environment: 'production', release: 'abc123', tracePropagationTargets: [] });
  // Without Dedupe, which would drop all but the first of a host's feeds expiring one after another.
  const integrations = options.integrations as (defaults: { name: string }[]) => { name: string }[];
  expect(integrations([{ name: 'Dedupe' }, { name: 'Http' }])).toEqual([{ name: 'Http' },
    { name: 'OnUnhandledRejection', options: { mode: 'strict' } }]);
  expect(options).toMatchObject({ includeLocalVariables: false, dataCollection: { userInfo: false } });
  const event = { request: { method: 'GET', url: 'http://localhost/api/scooters', query_string: 'south=47.3&zoom=16',
    headers: { 'x-scooter-client-ip': '192.0.2.1', authorization: 'Bearer secret' }, cookies: { a: 'b' } },
  user: { ip_address: '192.0.2.1' }, message: 'failed', type: undefined } satisfies ErrorEvent;
  expect(options.beforeSend!(event, {})).toEqual({ message: 'failed', type: undefined,
    request: { method: 'GET', url: 'http://localhost/api/scooters', query_string: 'south=47.3&zoom=16' } });
  const withoutRequest = { message: 'failed', type: undefined } satisfies ErrorEvent;
  expect(options.beforeSend!(withoutRequest, {})).toEqual({ message: 'failed', type: undefined });
});

it('replaces every IP address before an event leaves, frame variables included', () => {
  initErrorReporting({ SENTRY_DSN: 'https://key@o1.ingest.sentry.io/1' });
  const options = vi.mocked(Sentry.init).mock.calls[0][0]!;
  const frame = { function: 'handle', vars: { forwarded: '203.0.113.7', key: '[Filtered]', remote: '::ffff:198.51.100.4',
    v6: '2001:db8::1', parsed: { zoom: 16, client: '192.0.2.1' }, list: ['192.0.2.1:443', 'ok'],
    started: '2026-10-16T08:00:00.000Z', version: '11.6.0', url: '<URL>' } };
  const event = { type: undefined, message: 'rate limit for 203.0.113.7',
    exception: { values: [{ type: 'Error', value: 'failed for [2001:db8::1]:443', stacktrace: { frames: [frame] } }] },
    breadcrumbs: [{ message: 'from 203.0.113.7', data: { '192.0.2.1': { count: 3 }, south: 47.3 } }],
    request: { method: 'GET', url: 'http://localhost/api/scooters', query_string: 'south=47.3&zoom=16' },
    sdkProcessingMetadata: { normalizedRequest: { headers: { 'x-scooter-client-ip': '203.0.113.7' } } } } satisfies ErrorEvent;
  const sent = options.beforeSend!(event, {}) as typeof event;
  expect(sent.message).toBe('rate limit for [ip]');
  expect(sent.exception.values[0].value).toBe('failed for [[ip]]:443');
  expect(sent.exception.values[0].stacktrace.frames[0].vars).toEqual({ forwarded: '[ip]', key: '[Filtered]', remote: '[ip]',
    v6: '[ip]', parsed: { zoom: 16, client: '[ip]' }, list: ['[ip]:443', 'ok'],
    started: '2026-10-16T08:00:00.000Z', version: '11.6.0', url: '<URL>' });
  expect(sent.breadcrumbs).toEqual([{ message: 'from [ip]', data: { south: 47.3 } }]);
  expect(sent.request).toEqual({ method: 'GET', url: 'http://localhost/api/scooters', query_string: 'south=47.3&zoom=16' });
  expect(JSON.stringify({ ...sent, sdkProcessingMetadata: undefined })).not.toMatch(/203\.0\.113|198\.51|192\.0\.2|2001:db8/);
});

it('reports a repeating error once an hour per key', () => {
  const error = new Error('disk full');
  reportError('persist-test', error, 0);
  reportError('persist-test', error, 5_000);
  reportError('discovery-test', error, 5_000);
  reportError('persist-test', error, 3600_000);
  expect(Sentry.captureException).toHaveBeenCalledTimes(3);
});

it('reports a failing discovery once it has failed for 15 minutes, as one issue whatever the error', () => {
  const since = Date.UTC(2026, 9, 31, 2, 20);
  // A restart's first tries, and the minute's retries after them, are no event.
  reportDiscoveryFailing(new TypeError('fetch failed'), since, since);
  reportDiscoveryFailing(new TypeError('fetch failed'), since, since + 14 * 60_000);
  expect(Sentry.captureException).not.toHaveBeenCalled();
  reportDiscoveryFailing(new DOMException('The operation was aborted due to timeout', 'TimeoutError'), since, since + 15 * 60_000);
  reportDiscoveryFailing(new Error('GBFS request failed with HTTP 504'), since, since + 30 * 60_000);
  reportDiscoveryFailing(new Error('GBFS request failed with HTTP 504'), since, since + 75 * 60_000);
  expect(Sentry.captureException).toHaveBeenCalledTimes(2);
  expect(scope.setFingerprint.mock.calls).toEqual(Array(2).fill([['feed-discovery-failing']]));
  expect(scope.setContext).toHaveBeenCalledWith('discovery', { failingSince: '2026-10-31T02:20:00.000Z', minutesFailing: 75 });
});

it('groups the expiries of a host\'s feeds, one event an hour for each, and says why each expired', () => {
  const feed = { id: 'national:voiscooters.com', source: 'national' as const, provider: 'voi', coverage: [], vehicles: [],
    observedAt: 0, attemptedAt: 0, stale: false, failed: false, skipped: false };
  const change = { event: 'snapshot_feed_state' as const, feed: feed.id, state: 'expired' as const, previous: 'ok' as const,
    secondsInPrevious: 35, observationAgeSeconds: 905, attemptAgeSeconds: 35 };
  const host = 'api.sharedmobility.ch';
  reportFeedExpired(change, feed, undefined, host, [], 0);
  // A feed that keeps expiring between updates is one event an hour.
  reportFeedExpired(change, feed, undefined, host, [], 600_000);
  // Another feed of the host is another event of the same issue.
  reportFeedExpired({ ...change, feed: 'national:bolt_zurich' }, { ...feed, id: 'national:bolt_zurich', provider: 'bolt' }, undefined,
    host, ['national:voiscooters.com'], 600_000);
  reportFeedExpired(change, { ...feed, failed: true }, 'GBFS request failed with HTTP 503', host, ['national:bolt_zurich'], 3600_000);
  expect(scope.setLevel).toHaveBeenCalledWith('warning');
  expect(scope.setFingerprint.mock.calls).toEqual(Array(3).fill([['snapshot-feed-expired', host]]));
  expect(scope.setTags.mock.calls.map(([tags]) => tags.feed)).toEqual(['national:voiscooters.com', 'national:bolt_zurich', 'national:voiscooters.com']);
  const contexts = (name: string) => scope.setContext.mock.calls.filter(([key]) => key === name).map(([, context]) => context);
  expect(contexts('feed').map(context => context.lastError)).toEqual([
    'none: the last collection succeeded, and its data has since passed the age limit',
    'none: the last collection succeeded, and its data has since passed the age limit',
    'GBFS request failed with HTTP 503',
  ]);
  expect(contexts('host').map(context => context.alsoExpired)).toEqual(['none', ['national:voiscooters.com'], ['national:bolt_zurich']]);
  expect(Sentry.captureMessage).toHaveBeenCalledWith('Feeds stopped being served from api.sharedmobility.ch');
  expect(Sentry.captureMessage).toHaveBeenCalledTimes(3);
});

it('says when an expired feed is out of the catalog, which nothing collects', () => {
  const feed = { id: 'national:dott_rorschach', source: 'national' as const, provider: 'dott', coverage: [], vehicles: [],
    observedAt: 0, attemptedAt: 0, stale: false, failed: false, skipped: false };
  const change = { event: 'snapshot_feed_state' as const, feed: feed.id, state: 'expired' as const, previous: 'ok' as const,
    secondsInPrevious: 240610, observationAgeSeconds: 1804, attemptAgeSeconds: 1802 };
  reportFeedExpired(change, feed, undefined, undefined, ['national:dott_basel'], 0);
  expect(scope.setFingerprint).toHaveBeenCalledWith(['snapshot-feed-expired', 'unknown']);
  expect(scope.setContext).toHaveBeenCalledWith('feed', { ...change, lastError: 'none: the feed is not in the catalog, so nothing collects it' });
  expect(scope.setContext).toHaveBeenCalledWith('host', { host: 'unknown', alsoExpired: ['national:dott_basel'] });
  expect(Sentry.captureMessage).toHaveBeenCalledWith('Feeds stopped being served from unknown');
});

it('reports a worker that stopped asking for jobs once for each silence, whatever its feeds do meanwhile', () => {
  const since = Date.UTC(2026, 10, 5, 2, 41);
  reportWorkerSilent('Ryde bridge', since, { total: 2356, expired: 14 }, since + 10 * 60_000);
  reportWorkerSilent('Ryde bridge', since, { total: 2356, expired: 30 }, since + 3 * 3600_000);
  expect(Sentry.captureMessage).toHaveBeenCalledTimes(1);
  expect(Sentry.captureMessage).toHaveBeenCalledWith('The Ryde bridge worker stopped asking for jobs');
  expect(scope.setFingerprint).toHaveBeenCalledWith(['worker-silent', 'Ryde bridge']);
  expect(scope.setContext).toHaveBeenCalledWith('worker', { silentSince: '2026-11-05T02:41:00.000Z', minutesSilent: 10, feeds: 2356, expiredFeeds: 14 });
  // It asked again, then went quiet again: another silence.
  reportWorkerSilent('Ryde bridge', since + 4 * 3600_000, { total: 2356, expired: 0 }, since + 5 * 3600_000);
  expect(Sentry.captureMessage).toHaveBeenCalledTimes(2);
});

it('does not report again a silence Sentry heard of before a restart, and says which one it heard of', () => {
  const since = Date.UTC(2026, 10, 5, 3, 12);
  restoreWorkerSilence('Mac bridge', since);
  expect(reportedWorkerSilence('Mac bridge')).toBe(since);
  reportWorkerSilent('Mac bridge', since, { total: 2356, expired: 30 }, since + 3 * 3600_000);
  expect(Sentry.captureMessage).not.toHaveBeenCalled();
  reportWorkerSilent('Mac bridge', since + 4 * 3600_000, { total: 2356, expired: 0 }, since + 5 * 3600_000);
  expect(Sentry.captureMessage).toHaveBeenCalledTimes(1);
  expect(reportedWorkerSilence('Mac bridge')).toBe(since + 4 * 3600_000);
});

it('says why the worker stopped asking for jobs, as an issue of its own for each cause', () => {
  const since = Date.UTC(2026, 10, 17, 1, 33);
  const feeds = { total: 1332, expired: 0 };
  reportWorkerSilent('Ryde bridge', since, feeds, since + 10 * 60_000, { reason: 'AppFailing', phrase: 'Ryde opened but brought no map',
    until: since + 15 * 60_000, detail: 'CalledProcessError: open exited 1', receivedAt: since + 9 * 60_000 });
  expect(Sentry.captureMessage).toHaveBeenLastCalledWith('The Ryde bridge worker stopped asking for jobs: Ryde opened but brought no map');
  expect(scope.setFingerprint).toHaveBeenLastCalledWith(['worker-silent', 'Ryde bridge', 'AppFailing']);
  expect(scope.setContext).toHaveBeenLastCalledWith('worker', { silentSince: '2026-11-17T01:33:00.000Z', minutesSilent: 10,
    feeds: 1332, expiredFeeds: 0, reason: 'AppFailing', until: '2026-11-17T01:48:00.000Z', detail: 'CalledProcessError: open exited 1',
    statusReceivedAt: '2026-11-17T01:42:00.000Z' });
  // The Mac said nothing during the next silence.
  reportWorkerSilent('Ryde bridge', since + 3600_000, feeds, since + 70 * 60_000,
    { reason: 'NoWord', phrase: 'no word from the Mac', until: null, detail: null, receivedAt: null });
  expect(Sentry.captureMessage).toHaveBeenLastCalledWith('The Ryde bridge worker stopped asking for jobs: no word from the Mac');
  expect(scope.setFingerprint).toHaveBeenLastCalledWith(['worker-silent', 'Ryde bridge', 'NoWord']);
  expect(scope.setContext).toHaveBeenLastCalledWith('worker', { silentSince: '2026-11-17T02:33:00.000Z', minutesSilent: 10,
    feeds: 1332, expiredFeeds: 0, reason: 'NoWord', until: null, detail: null, statusReceivedAt: null });
  expect(Sentry.captureMessage).toHaveBeenCalledTimes(2);
});

it('tells at once that a rider session needs an operator, as an issue for each map and cause, once an hour', () => {
  const refused = { reason: 'TokenRefused', phrase: 'its token was refused (HTTP 401); log in again' };
  reportLoginNeeded('RideMovi', refused, 1_000_000);
  expect(scope.setLevel).toHaveBeenCalledWith('error');
  expect(scope.setFingerprint).toHaveBeenCalledWith(['login-needed', 'RideMovi', 'TokenRefused']);
  expect(scope.setTags).toHaveBeenCalledWith({ map: 'RideMovi', reason: 'TokenRefused' });
  expect(Sentry.captureMessage).toHaveBeenCalledWith(
    "RideMovi's rider session needs an operator: its token was refused (HTTP 401); log in again");
  reportLoginNeeded('RideMovi', refused, 1_000_000 + 3_599_999);
  expect(Sentry.captureMessage).toHaveBeenCalledTimes(1);
  reportLoginNeeded('RideMovi', { reason: 'SessionUnreadable', phrase: 'its session file is missing' }, 1_000_000 + 60_000);
  expect(scope.setFingerprint).toHaveBeenLastCalledWith(['login-needed', 'RideMovi', 'SessionUnreadable']);
  reportLoginNeeded('RideMovi', refused, 1_000_000 + 3_600_000);
  expect(Sentry.captureMessage).toHaveBeenCalledTimes(3);
});
