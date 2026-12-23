import { describe, expect, it } from 'vitest';
import { MIN_FOLLOW_UP_MS, nextRefreshAt } from '@/lib/autoRefresh';
import { isExpired } from '@/lib/dataExpiry';
import { expandBounds, viewBounds } from '@/lib/geo';
import { MAX_VIEW_PIXELS, parseScooterQuery, scooterAnswerZoom } from '@/lib/scooterQuery';
import {
  INITIAL_SCOOTER_DATA_STATE,
  lastSeenStatuses,
  notUpdating,
  queryKeyBounds,
  scooterDataReducer,
  scooterLoading,
  scooterQueryKey,
  scooterQueryParams,
  scooterQueryString,
  VIEWPORT_FETCH_PADDING,
  viewportFetchBounds,
  type ScooterDataEvent,
  type ScooterDataState,
} from '@/lib/scooterDataState';
import type { ScooterResponse, ScooterResponseMeta } from '@/lib/types';

const T0 = Date.parse('2026-10-03T12:00:00.000Z');
const iso = (time: number) => new Date(time).toISOString();

function response(meta: Partial<ScooterResponseMeta> = {}, parking = true): ScooterResponse {
  return {
    vehicles: [{ provider: 'lime', vehicle_id: 'one', lat: 47.377, lng: 8.542,
      battery: 80, range_m: null, distance_m: null, deep_link: null }],
    clusters: [{ id: 'c', lat: 47.38, lng: 8.54, count: 3, providers: { voi: 3 } }],
    providers: { lime: 1, voi: 3 },
    ...(parking ? { parking: [{ id: 'bay', provider: 'dott', lat: 47.377, lng: 8.542, name: 'Bay', mandatory: true }] } : {}),
    meta: {
      generatedAt: iso(T0 - 30_000),
      expiresAt: iso(T0 + 270_000),
      parkingExpiresAt: iso(T0 + 200_000),
      refreshAfterSeconds: 60,
      partial: false,
      stale: false,
      failedSources: [],
      sources: {},
      truncated: false,
      totalVehicles: 4,
      mode: 'clusters',
      zoom: 15,
      ...meta,
    },
  };
}

function run(events: ScooterDataEvent[], from: ScooterDataState = INITIAL_SCOOTER_DATA_STATE): ScooterDataState {
  return events.reduce(scooterDataReducer, from);
}

const loaded = run([
  { type: 'started', key: 'a' },
  { type: 'succeeded', key: 'a', response: response(), now: T0 },
]);

describe('scooter query', () => {
  const query = { bounds: { south: 47.361234567, west: 8.52, north: 47.39, east: 8.57 }, zoom: 16 };

  it('sends the bounds with five decimals and the zoom, and never a battery minimum', () => {
    expect(scooterQueryParams(query).toString())
      .toBe('south=47.36123&west=8.52000&north=47.39000&east=8.57000&zoom=16');
  });

  it('gives queries that would receive the same response the same key', () => {
    expect(scooterQueryKey({ ...query, bounds: { ...query.bounds, south: 47.3612349 } })).toBe(scooterQueryKey(query));
    expect(scooterQueryKey({ ...query, zoom: 15 })).not.toBe(scooterQueryKey(query));
    expect(scooterQueryKey({ ...query, minRange: 5000 })).not.toBe(scooterQueryKey(query));
    expect(scooterQueryKey({ ...query, minRange: 0 })).toBe(scooterQueryKey(query));
  });

  it('sends a range minimum only when there is one, as the apps do', () => {
    expect(scooterQueryParams({ ...query, zoom: 14, minRange: 4828 }).toString())
      .toBe('south=47.36123&west=8.52000&north=47.39000&east=8.57000&zoom=14&minRange=4828');
    expect(scooterQueryParams({ ...query, minRange: 0 }).has('minRange')).toBe(false);
  });

  // docs/bikes-beta.md: a request that names no vehicles is given scooters alone, as every app built before them asks.
  it('asks for scooters as before bikes, byte for byte, and names bikes only when they are shown', () => {
    const before = 'south=47.36123&west=8.52000&north=47.39000&east=8.57000&zoom=16';
    expect(scooterQueryString(query)).toBe(before);
    expect(scooterQueryString({ ...query, vehicles: 'scooter' })).toBe(before);
    expect(scooterQueryString({ ...query, vehicles: 'bike' })).toBe(`${before}&vehicles=bike`);
    // A plain comma, as the apps write it: the edge caches the answer under the address as it is written.
    expect(scooterQueryString({ ...query, vehicles: 'both' })).toBe(`${before}&vehicles=scooter,bike`);
    expect(scooterQueryString({ ...query, zoom: 14, minRange: 4828, vehicles: 'both' }))
      .toBe('south=47.36123&west=8.52000&north=47.39000&east=8.57000&zoom=14&minRange=4828&vehicles=scooter,bike');
  });

  it('gives each mode its own key, and Scooters the key it had', () => {
    expect(scooterQueryKey({ ...query, vehicles: 'scooter' })).toBe(scooterQueryKey(query));
    const keys = new Set((['scooter', 'bike', 'both'] as const).map(vehicles => scooterQueryKey({ ...query, vehicles })));
    expect(keys.size).toBe(3);
  });

  it('is a request the cache takes for every mode', () => {
    for (const vehicles of ['scooter', 'bike', 'both'] as const) {
      const parsed = parseScooterQuery(new URLSearchParams(scooterQueryString({ ...query, vehicles })));
      expect(parsed.ok).toBe(true);
    }
  });
});

describe('the box a response was asked for', () => {
  it('is read back from the key of its query', () => {
    const bounds = { south: 47.36123, west: 8.52, north: 47.39, east: 8.56 };
    expect(queryKeyBounds(scooterQueryKey({ bounds, zoom: 16, vehicles: 'both' }))).toEqual(bounds);
    const pacific = { south: -37.1, west: 174.5, north: -36.6, east: -179.5 };
    expect(queryKeyBounds(scooterQueryKey({ bounds: pacific, zoom: 9 }))).toEqual(pacific);
  });
});

describe('the box the map asks scooters for', () => {
  /** Leaflet's bounds of a map `width` by `height` CSS pixels at `zoom`, north up, centred on Zürich's Bellevue. */
  function leafletBounds(width: number, height: number, zoom: number) {
    const world = 256 * 2 ** zoom;
    const [lat, lng] = [47.3667, 8.5450];
    const x = (lng + 180) / 360 * world;
    const y = (0.5 - Math.log(Math.tan(Math.PI / 4 + lat * Math.PI / 360)) / (2 * Math.PI)) * world;
    const latOf = (py: number) => (2 * Math.atan(Math.exp((0.5 - py / world) * 2 * Math.PI)) - Math.PI / 2) * 180 / Math.PI;
    const lngOf = (px: number) => px / world * 360 - 180;
    return viewBounds(latOf(y + height / 2), lngOf(x - width / 2), latOf(y - height / 2), lngOf(x + width / 2));
  }

  /** The zoom the cache and the Worker answer the request for that box at. */
  function answeredZoom(width: number, height: number, zoom: number) {
    const parsed = parseScooterQuery(scooterQueryParams({ bounds: viewportFetchBounds(leafletBounds(width, height, zoom), zoom), zoom }));
    if (!parsed.ok) throw new Error(parsed.error);
    return scooterAnswerZoom(parsed.zoom, parsed.query.bounds);
  }

  it('is the view with a quarter of it on each side, on a phone as on a 4K screen with the browser at 50%', () => {
    for (const [width, height] of [[390, 844], [3840 * 2, 2160 * 2]]) {
      const view = leafletBounds(width, height, 16);
      expect(viewportFetchBounds(view, 16)).toEqual(expandBounds(view, VIEWPORT_FETCH_PADDING));
      expect(answeredZoom(width, height, 16)).toBe(16);
    }
  });

  it('has less around a view on screen too large for that, so that the street is answered as the street (week review, 2.9)', () => {
    // A 4K screen with the browser at 25%, and at Chrome's 33%: within MAX_VIEW_PIXELS, but not with a quarter more on each side.
    expect(3840 * 4).toBeLessThan(MAX_VIEW_PIXELS);
    for (const scale of [4, 3]) {
      const view = leafletBounds(3840 * scale, 2160 * scale, 16);
      const box = viewportFetchBounds(view, 16);
      expect(answeredZoom(3840 * scale, 2160 * scale, 16), `${scale}×`).toBe(16);
      expect(box.west).toBeLessThan(view.west);
      expect(box.north).toBeGreaterThan(view.north);
    }
    // Further out too: the clusters of the zoom shown, not of the one below.
    expect(answeredZoom(3840 * 4, 2160 * 4, 12)).toBe(12);
  });

  it('is the view alone where the view itself is wider than any screen shows', () => {
    const view = leafletBounds(3840 * 5, 2160 * 5, 16);
    expect(viewportFetchBounds(view, 16)).toEqual(expandBounds(view, 0));
  });
});

describe('scooterDataReducer', () => {
  it('puts a successful response on screen with its freshness', () => {
    expect(loaded).toMatchObject({
      hasData: true,
      dataKey: 'a',
      requestKey: 'a',
      requestInFlight: false,
      failure: null,
      outOfDate: false,
      lastUpdated: T0 - 30_000,
      expiresAt: T0 + 270_000,
      parkingExpiresAt: T0 + 200_000,
      lastSuccessAt: T0,
      lastAttemptAt: T0,
      refreshAfterMs: 60_000,
    });
    expect(loaded.vehicles).toHaveLength(1);
    expect(loaded.clusters).toHaveLength(1);
    expect(loaded.parking).toHaveLength(1);
    expect(loaded.meta?.mode).toBe('clusters');
  });

  it('accepts a response that arrives already expired', () => {
    const state = run([
      { type: 'started', key: 'a' },
      { type: 'succeeded', key: 'a', response: response({ generatedAt: iso(T0 - 320_000), expiresAt: iso(T0 - 20_000) }), now: T0 },
    ]);
    expect(state).toMatchObject({ hasData: true, failure: null, outOfDate: false, expiresAt: T0 - 20_000 });
    expect(state.vehicles).toHaveLength(1);
  });

  it('uses the hourly interval of the city overview and the default when none is sent', () => {
    const overview = response({ overview: true, refreshAfterSeconds: 3600, expiresAt: iso(T0 + 3 * 3_600_000) });
    expect(scooterDataReducer(loaded, { type: 'succeeded', key: 'o', response: overview, now: T0 }).refreshAfterMs).toBe(3_600_000);
    for (const refreshAfterSeconds of [undefined, 0, -5]) {
      expect(scooterDataReducer(loaded, { type: 'succeeded', key: 'a', response: response({ refreshAfterSeconds }), now: T0 }).refreshAfterMs)
        .toBe(60_000);
    }
  });

  it('asks once more a few seconds later when the server is refreshing the data, and only once in a row', () => {
    const refreshing = response({ refreshing: true, refreshAfterSeconds: 3 });
    const first = scooterDataReducer(loaded, { type: 'succeeded', key: 'a', response: refreshing, now: T0 });
    const schedule = (state: ScooterDataState) => nextRefreshAt({ lastSuccessAt: state.lastSuccessAt, lastAttemptAt: state.lastAttemptAt,
      refreshAfterMs: state.refreshAfterMs, expiresAt: state.expiresAt, attemptGapMs: state.attemptGapMs });
    expect(schedule(first)).toBe(T0 + 3_000);
    // Still refreshing three seconds later: the usual ten-second gap.
    const second = scooterDataReducer(first, { type: 'succeeded', key: 'a', response: refreshing, now: T0 + 3_000 });
    expect(schedule(second)).toBe(T0 + 13_000);
    // Done: back to the server's minute.
    const done = scooterDataReducer(second, { type: 'succeeded', key: 'a', response: response(), now: T0 + 13_000 });
    expect(schedule(done)).toBe(T0 + 73_000);
    expect(schedule(scooterDataReducer(done, { type: 'succeeded', key: 'a', response: refreshing, now: T0 + 73_000 }))).toBe(T0 + 76_000);
    // Another area gets its own follow-up; a failed request goes back to the usual gap.
    expect(schedule(scooterDataReducer(second, { type: 'succeeded', key: 'b', response: refreshing, now: T0 + 3_000 }))).toBe(T0 + 6_000);
    expect(schedule(scooterDataReducer(first, { type: 'failed', failure: 'failed', now: T0 + 3_000 }))).toBe(T0 + 13_000);
  });

  it('asks again when the server says, at once while a quick feed is on its way', () => {
    const schedule = (state: ScooterDataState) => nextRefreshAt({ lastSuccessAt: state.lastSuccessAt, lastAttemptAt: state.lastAttemptAt,
      refreshAfterMs: state.refreshAfterMs, expiresAt: state.expiresAt, attemptGapMs: state.attemptGapMs });
    const coming = response({ refreshing: true, refreshAfterSeconds: 3, followUpMs: 0 });
    const first = scooterDataReducer(loaded, { type: 'succeeded', key: 'a', response: coming, now: T0 });
    expect(schedule(first)).toBe(T0 + MIN_FOLLOW_UP_MS);
    // Not only once in a row: as often as it asks.
    const second = scooterDataReducer(first, { type: 'succeeded', key: 'a', response: coming, now: T0 + 1_000 });
    expect(schedule(second)).toBe(T0 + 1_000 + MIN_FOLLOW_UP_MS);
    const sweeping = response({ refreshing: true, refreshAfterSeconds: 3, followUpMs: 3_000 });
    const third = scooterDataReducer(second, { type: 'succeeded', key: 'a', response: sweeping, now: T0 + 2_000 });
    expect(schedule(third)).toBe(T0 + 5_000);
    expect(schedule(scooterDataReducer(third, { type: 'succeeded', key: 'a', response: sweeping, now: T0 + 5_000 }))).toBe(T0 + 8_000);
    // Done: back to the server's minute, whatever followUpMs a response not refreshing carries.
    const done = scooterDataReducer(third, { type: 'succeeded', key: 'a', response: response({ followUpMs: 0 }), now: T0 + 8_000 });
    expect(schedule(done)).toBe(T0 + 68_000);
  });

  it('keeps asking every few seconds while scooters stand where they were last seen, and draws them apart', () => {
    const seen = { provider: 'lime', vehicle_id: 'seen', lat: 47.378, lng: 8.543, battery: 70, range_m: null, distance_m: null, deep_link: null };
    const filling = { ...response({ refreshing: true, refreshAfterSeconds: 3 }), lastSeen: { vehicles: [seen], clusters: [] } };
    const schedule = (state: ScooterDataState) => nextRefreshAt({ lastSuccessAt: state.lastSuccessAt, lastAttemptAt: state.lastAttemptAt,
      refreshAfterMs: state.refreshAfterMs, expiresAt: state.expiresAt, attemptGapMs: state.attemptGapMs });
    const first = scooterDataReducer(loaded, { type: 'succeeded', key: 'a', response: filling, now: T0 });
    const second = scooterDataReducer(first, { type: 'succeeded', key: 'a', response: filling, now: T0 + 3_000 });
    expect(schedule(second)).toBe(T0 + 6_000);
    expect(second.lastSeenVehicles).toEqual([seen]);
    expect(second.vehicles.map(vehicle => vehicle.vehicle_id)).toEqual(['one']);
    // The sweep has reached them all: the usual gap while it ends.
    const reached = scooterDataReducer(second, { type: 'succeeded', key: 'a', response: response({ refreshing: true, refreshAfterSeconds: 3 }), now: T0 + 6_000 });
    expect(reached.lastSeenVehicles).toEqual([]);
    expect(schedule(reached)).toBe(T0 + 16_000);
    // Gone with the others when they expire.
    const expired = run([
      { type: 'failed', failure: 'failed', now: T0 + 269_000 },
      { type: 'started', key: 'a' },
      { type: 'failed', failure: 'offline', now: T0 + 279_000 },
    ], second);
    expect(expired.lastSeenVehicles).toEqual([]);
  });

  it('never dates the data later than it was received', () => {
    const ahead = scooterDataReducer(loaded, { type: 'succeeded', key: 'a', response: response({ generatedAt: iso(T0 + 90_000) }), now: T0 });
    const invalid = scooterDataReducer(loaded, { type: 'succeeded', key: 'a', response: response({ generatedAt: 'now' }), now: T0 });
    expect(ahead.lastUpdated).toBe(T0);
    expect(invalid.lastUpdated).toBe(T0);
  });

  it('reads the server\'s times on a device clock that is six minutes fast', () => {
    const SKEW = 360_000;
    // The device reads T0 + 6 min while the server, at T0, sends data seen 30 s ago that lasts 270 s more.
    const state = run([
      { type: 'started', key: 'a' },
      { type: 'succeeded', key: 'a', response: response(), now: T0 + SKEW, clockOffsetMs: SKEW },
    ]);
    expect(state).toMatchObject({
      lastUpdated: T0 + SKEW - 30_000,
      expiresAt: T0 + SKEW + 270_000,
      parkingExpiresAt: T0 + SKEW + 200_000,
      lastSuccessAt: T0 + SKEW,
      // For the times the dock reads from the answer itself, as each app's delayed (dockModel.ts).
      clockOffsetMs: SKEW,
    });
    // Not expired on arrival, fresh enough to read "Live", and due again at the server's interval.
    expect(isExpired(state.expiresAt, T0 + SKEW)).toBe(false);
    expect(T0 + SKEW - state.lastUpdated!).toBeLessThan(90_000);
    expect(nextRefreshAt(state)).toBe(T0 + SKEW + 60_000);
    expect(state.parking).toHaveLength(1);
    // One failed request does not empty the map either.
    expect(scooterDataReducer(state, { type: 'failed', failure: 'busy', now: T0 + SKEW + 60_000 }))
      .toMatchObject({ hasData: true, outOfDate: false });
  });

  it('reads the server\'s times on a device clock that is behind', () => {
    const SKEW = -120_000;
    const state = scooterDataReducer(INITIAL_SCOOTER_DATA_STATE, {
      type: 'succeeded', key: 'a', response: response(), now: T0 + SKEW, clockOffsetMs: SKEW,
    });
    expect(state).toMatchObject({ lastUpdated: T0 + SKEW - 30_000, expiresAt: T0 + SKEW + 270_000 });
  });

  it('keeps the full battery range of each app in view whose scooters say only their battery, or none from an answer without', () => {
    const answered = scooterDataReducer(INITIAL_SCOOTER_DATA_STATE, { type: 'succeeded', key: 'a', now: 1_000,
      response: { ...response(), batteryRanges: { lime: 11_500, bolt: 29_400 } } });
    expect(answered.batteryRanges).toEqual({ lime: 11_500, bolt: 29_400 });
    expect(scooterDataReducer(answered, { type: 'succeeded', key: 'a', now: 2_000, response: response() }).batteryRanges).toEqual({});
  });

  it('tolerates a response without clusters or parking', () => {
    const bare = { ...response({}, false), clusters: undefined } as unknown as ScooterResponse;
    const state = scooterDataReducer(INITIAL_SCOOTER_DATA_STATE, { type: 'succeeded', key: 'a', response: bare, now: T0 });
    expect(state.clusters).toEqual([]);
    expect(state.parking).toEqual([]);
  });

  it('keeps everything when a refresh fails before the expiry', () => {
    const state = run([
      { type: 'started', key: 'a' },
      { type: 'failed', failure: 'offline', now: T0 + 60_000 },
    ], loaded);
    expect(state).toMatchObject({
      hasData: true, outOfDate: false, failure: 'offline', requestInFlight: false,
      lastAttemptAt: T0 + 60_000, lastSuccessAt: T0, lastUpdated: T0 - 30_000,
    });
    expect(state.vehicles).toBe(loaded.vehicles);
    expect(state.clusters).toBe(loaded.clusters);
  });

  it('does not remove anything just because the expiry passes', () => {
    // Failed before the expiry; no event at the expiry itself changes the state.
    const failedBefore = scooterDataReducer(loaded, { type: 'failed', failure: 'timeout', now: T0 + 269_000 });
    expect(failedBefore.hasData).toBe(true);
    expect(scooterDataReducer(failedBefore, { type: 'parkingChecked', now: T0 + 280_000 }).vehicles).toHaveLength(1);
    expect(scooterDataReducer(failedBefore, { type: 'started', key: 'a' }).vehicles).toHaveLength(1);
  });

  it('removes scooters, clusters and their battery figures when the request after the expiry fails', () => {
    const withBatteries = scooterDataReducer(loaded, { type: 'succeeded', key: 'a', now: T0,
      response: { ...response(), batteryRanges: { lime: 11_500, bolt: 29_400 } } });
    const state = run([
      { type: 'failed', failure: 'failed', now: T0 + 269_000 },
      { type: 'started', key: 'a' },
      { type: 'failed', failure: 'offline', now: T0 + 279_000 },
    ], withBatteries);
    expect(state).toMatchObject({
      hasData: false, dataKey: null, outOfDate: true, failure: 'offline',
      lastUpdated: T0 - 30_000, lastAttemptAt: T0 + 279_000,
    });
    expect(state.vehicles).toEqual([]);
    expect(state.clusters).toEqual([]);
    // The range filter's help names no battery minimum of scooters no longer shown.
    expect(state.batteryRanges).toEqual({});
    // Parking follows its own expiry, and the last metadata stays for the card.
    expect(state.parking).toHaveLength(1);
    expect(state.meta).toBe(withBatteries.meta);
  });

  it('goes out of date when a request that was running across the expiry fails', () => {
    const state = run([
      { type: 'started', key: 'a' },
      { type: 'failed', failure: 'timeout', now: T0 + 270_000 },
    ], loaded);
    expect(state.outOfDate).toBe(true);
  });

  it('goes out of date when the refresh of an already expired snapshot fails', () => {
    const expired = scooterDataReducer(INITIAL_SCOOTER_DATA_STATE, {
      type: 'succeeded', key: 'a', response: response({ generatedAt: iso(T0 - 320_000), expiresAt: iso(T0 - 20_000) }), now: T0,
    });
    expect(scooterDataReducer(expired, { type: 'failed', failure: 'unavailable', now: T0 + 10_000 }))
      .toMatchObject({ outOfDate: true, hasData: false, failure: 'unavailable' });
  });

  it('stays out of date while retries fail and returns to normal on success', () => {
    const outOfDate = scooterDataReducer(loaded, { type: 'failed', failure: 'offline', now: T0 + 300_000 });
    const retried = run([
      { type: 'started', key: 'a' },
      { type: 'failed', failure: 'timeout', now: T0 + 330_000 },
    ], outOfDate);
    expect(retried).toMatchObject({ outOfDate: true, hasData: false, failure: 'timeout' });

    const recovered = run([
      { type: 'started', key: 'a' },
      { type: 'succeeded', key: 'a', response: response({ generatedAt: iso(T0 + 340_000), expiresAt: iso(T0 + 640_000) }), now: T0 + 341_000 },
    ], retried);
    expect(recovered).toMatchObject({ outOfDate: false, hasData: true, failure: null, lastUpdated: T0 + 340_000 });
    expect(recovered.vehicles).toHaveLength(1);
  });

  it('records a failed first load without calling it out of date', () => {
    const state = run([
      { type: 'started', key: 'a' },
      { type: 'failed', failure: 'busy', now: T0 },
    ]);
    expect(state).toMatchObject({ hasData: false, outOfDate: false, failure: 'busy', lastAttemptAt: T0, lastSuccessAt: null });
  });

  it('keeps the failure while a retry runs and clears it only on success', () => {
    const failed = scooterDataReducer(loaded, { type: 'failed', failure: 'offline', now: T0 + 60_000 });
    const retrying = scooterDataReducer(failed, { type: 'started', key: 'a' });
    expect(retrying).toMatchObject({ failure: 'offline', requestInFlight: true });
    expect(scooterDataReducer(retrying, { type: 'succeeded', key: 'a', response: response(), now: T0 + 70_000 }).failure).toBeNull();
  });

  it('expires parking on its own schedule, and on arrival when it is already too old', () => {
    expect(scooterDataReducer(loaded, { type: 'parkingChecked', now: T0 + 199_999 })).toBe(loaded);
    const expired = scooterDataReducer(loaded, { type: 'parkingChecked', now: T0 + 200_000 });
    expect(expired.parking).toEqual([]);
    expect(expired.vehicles).toBe(loaded.vehicles);
    expect(scooterDataReducer(expired, { type: 'parkingChecked', now: T0 + 250_000 })).toBe(expired);

    const stale = scooterDataReducer(INITIAL_SCOOTER_DATA_STATE, {
      type: 'succeeded', key: 'a', response: response({ parkingExpiresAt: iso(T0 - 1) }), now: T0,
    });
    expect(stale.parking).toEqual([]);
    expect(stale.vehicles).toHaveLength(1);
  });

  it('forgets a cancelled request so that it is asked for again', () => {
    const running = scooterDataReducer(loaded, { type: 'started', key: 'b' });
    expect(scooterDataReducer(running, { type: 'aborted' })).toMatchObject({ requestInFlight: false, requestKey: null, hasData: true });
    expect(scooterDataReducer(loaded, { type: 'aborted' })).toBe(loaded);
  });
});

describe('lastSeenStatuses', () => {
  const ryde = { provider: 'ryde', vehicle_id: 'r', lat: 48.37, lng: 10.9, battery: null, range_m: null, distance_m: null, deep_link: null };

  it('gives each app among the faded ones when its were seen, on this device\'s clock, and whether they are updating', () => {
    const answer = { ...response({ refreshing: true }), lastSeen: { vehicles: [ryde], clusters: [],
      providers: { ryde: { seenAt: iso(T0 - 600_000), updating: true }, lime: { seenAt: iso(T0 - 3_600_000), updating: false } } } };
    // This device's clock is 5 seconds ahead of the server's.
    expect(lastSeenStatuses(answer, 5_000)).toEqual({
      ryde: { seenAt: T0 - 595_000, updating: true }, lime: { seenAt: T0 - 3_595_000, updating: false },
    });
    const state = run([{ type: 'succeeded', key: 'a', response: answer, now: T0 }]);
    expect(state.lastSeenProviders.ryde.updating).toBe(true);
    // Paused, none is on its way.
    expect(notUpdating(state.lastSeenProviders).ryde).toEqual({ seenAt: T0 - 600_000, updating: false });
  });

  it('takes the oldest time for them all, and the answer refreshing for each, from a server that does not say', () => {
    const answer = { ...response({ refreshing: true, lastSeenAt: iso(T0 - 600_000) }),
      lastSeen: { vehicles: [ryde], clusters: [{ id: 'seen:c', lat: 47.38, lng: 8.54, count: 2, providers: { lime: 2 } }] } };
    expect(lastSeenStatuses(answer)).toEqual({ ryde: { seenAt: T0 - 600_000, updating: true }, lime: { seenAt: T0 - 600_000, updating: true } });
    expect(lastSeenStatuses(response())).toEqual({});
  });
});

describe('scooterLoading', () => {
  it('is loading from the first paint until the first request has finished', () => {
    expect(scooterLoading(INITIAL_SCOOTER_DATA_STATE, null)).toBe('load');
    expect(scooterLoading(INITIAL_SCOOTER_DATA_STATE, 'a')).toBe('load');
    expect(scooterLoading(scooterDataReducer(INITIAL_SCOOTER_DATA_STATE, { type: 'started', key: 'a' }), 'a')).toBe('load');
  });

  it('is idle once the data on screen answers the query', () => {
    expect(scooterLoading(loaded, 'a')).toBeNull();
  });

  it('calls a repeated request for the same view a refresh', () => {
    expect(scooterLoading(scooterDataReducer(loaded, { type: 'started', key: 'a' }), 'a')).toBe('refresh');
  });

  it('calls a changed view a load from the moment it changes', () => {
    expect(scooterLoading(loaded, 'b')).toBe('load');
    expect(scooterLoading(scooterDataReducer(loaded, { type: 'started', key: 'b' }), 'b')).toBe('load');
  });

  it('is idle after a failure and loading again during each retry', () => {
    const failedFirst = run([{ type: 'started', key: 'a' }, { type: 'failed', failure: 'offline', now: T0 }]);
    expect(scooterLoading(failedFirst, 'a')).toBeNull();
    expect(scooterLoading(scooterDataReducer(failedFirst, { type: 'started', key: 'a' }), 'a')).toBe('load');

    const failedMove = run([{ type: 'started', key: 'b' }, { type: 'failed', failure: 'offline', now: T0 + 5_000 }], loaded);
    expect(scooterLoading(failedMove, 'b')).toBeNull();
    // Back on the view the data was loaded for.
    expect(scooterLoading(failedMove, 'a')).toBe('refresh');
  });

  it('loads rather than refreshes while out of date, because nothing is on screen', () => {
    const outOfDate = scooterDataReducer(loaded, { type: 'failed', failure: 'offline', now: T0 + 300_000 });
    expect(scooterLoading(outOfDate, 'a')).toBeNull();
    expect(scooterLoading(scooterDataReducer(outOfDate, { type: 'started', key: 'a' }), 'a')).toBe('load');
  });
});
