'use client';

import { useEffect, useMemo, useState, useSyncExternalStore } from 'react';
import { track } from '@/lib/analytics';
import { refreshDecision } from '@/lib/autoRefresh';
import { clockOffset } from '@/lib/dataExpiry';
import { classifyLoadFailure, retryAfterMs, type LoadFailure, type MapMaintenance } from '@/lib/loadFailure';
import { MAP_PASS_HEADER } from '@/lib/mapPass';
import { askForMapPass, mapPassFailure, mapPassHeaders, mapPassNow, mapPassWaitMs, noteMapPassCounted, noteMapPassUnheld } from '@/lib/mapPassClient';
import { firstScootersSent, takeFirstScooters } from '@/lib/useFirstScooters';
import { requestDeadline } from '@/lib/requestDeadline';
import { REFRESH_PACE, VIEW_PACE, heldUntil, noteRefusal, noteRequest } from '@/lib/requestPace';
import {
  INITIAL_SCOOTER_DATA_STATE,
  notUpdating,
  queryKeyBounds,
  scooterDataReducer,
  scooterLoading,
  scooterQueryKey,
  scooterQueryString,
  type ScooterDataEvent,
  type ScooterDataQuery,
  type ScooterDataState,
  type ScooterLoading,
  type LastSeenStatus,
} from '@/lib/scooterDataState';
import type {
  BikeStation,
  MapBounds,
  ParkingLocation,
  ScooterCluster,
  ScooterResponse,
  ScooterResponseMeta,
  Vehicle,
} from '@/lib/types';
import { parseVehicleMode, type VehicleMode } from '@/lib/vehicleMode';

export type { ScooterDataQuery, ScooterLoading } from '@/lib/scooterDataState';

// Long enough to coalesce the viewport changes of one map gesture.
const QUERY_DEBOUNCE_MS = 180;
const REQUEST_TIMEOUT_MS = 20_000;
/**
 * A failure is counted (data_error) once it has lasted this long. A page that is left, or loaded again for a new
 * release (ServiceWorkerRegistration.tsx), has its request cancelled, which Safari and Firefox report to it as a
 * failure: from 5 to 24 December 2026 nearly a third of the visits counted were such, where nothing had failed. Nor is a
 * request lost with the connection of a phone put away counted, where the next one, at once, brings the scooters.
 */
const FAILURE_COUNTED_AFTER_MS = 2_000;

export interface ScooterData {
  vehicles: Vehicle[];
  clusters: ScooterCluster[];
  /** Where scooters still being collected again were last seen: drawn faded, counted nowhere. */
  lastSeenVehicles: Vehicle[];
  lastSeenClusters: ScooterCluster[];
  /**
   * Of each app among the faded scooters: when its were seen, and whether new positions are on their
   * way, which they are not while the map is paused.
   */
  lastSeenProviders: Record<string, LastSeenStatus>;
  /** How far a full battery takes each app's scooters in view that say only their battery, in metres. */
  batteryRanges: Record<string, number>;
  parking: ParkingLocation[];
  /** The bike stations in view, in vehicle mode when bikes are asked for. */
  stations: BikeStation[];
  /** Of the last successful response; kept in the out-of-date state. */
  meta: ScooterResponseMeta | null;
  /** When the last successful response was observed, in epoch milliseconds. */
  lastUpdated: number | null;
  /** How far this device's clock was ahead of the server's when it came: its other times are moved by as much. */
  clockOffsetMs: number;
  /** A response is on screen, even one without scooters. */
  hasData: boolean;
  loading: ScooterLoading | null;
  /** The response on screen answers the current query, not an earlier area, zoom level or filter. */
  answersQuery: boolean;
  /** The choice of vehicles the response on screen was asked for; null without one. */
  answeredMode: VehicleMode | null;
  /** The box the response `meta` is of was asked for; kept with it. */
  answeredBounds: MapBounds | null;
  /** Why the last request failed. Stays until a request succeeds, also while retrying. */
  failure: LoadFailure | null;
  /** The scooters were removed because they expired and could not be refreshed. */
  outOfDate: boolean;
  /** Nobody has touched the page for IDLE_PAUSE_MS, so it no longer refreshes on its own; the next touch refreshes it. */
  paused: boolean;
  /** The server behind the scooter data is down for maintenance: the scooters on screen, if any, are kept from before. */
  maintenance: MapMaintenance | null;
  /** Fetches at once, for "Try again" and "Refresh". Resolves to whether it succeeded. */
  refresh: () => Promise<boolean>;
}

export interface ScooterDataOptions {
  /** Called when the scooters are removed, so the caller can drop its selection. */
  onOutOfDate?: () => void;
}

/**
 * What an answer says of the server behind the scooter data (src/lib/scooterProxy.ts): down for maintenance, with
 * when it should be back on this device's clock, or null; and when to ask again.
 */
export function originState(headers: Headers, clockOffsetMs: number): { maintenance: MapMaintenance | null; retryAfterMs: number } {
  const retry = retryAfterMs(headers.get('Retry-After'));
  if (headers.get('X-Scooter-Origin') !== 'down') return { maintenance: null, retryAfterMs: retry };
  const back = Date.parse(headers.get('X-Scooter-Back-Around') ?? '');
  return { maintenance: { backAround: Number.isFinite(back) ? back + clockOffsetMs : null }, retryAfterMs: retry };
}

function clearTimer(timer: number | null): null {
  if (timer !== null) window.clearTimeout(timer);
  return null;
}

/**
 * Owns the request and its timers outside React, so that a timer, a response
 * and a visibility change always see the same current state.
 */
function createScooterDataController() {
  let viewId: string | undefined;
  let viewSequence = 0;
  let state = INITIAL_SCOOTER_DATA_STATE;
  let query: ScooterDataQuery | null = null;
  // The query a load has been queued or started for.
  let wantedKey: string | null = null;
  let active = false;
  let request: { controller: AbortController } | null = null;
  // The line, or the reader, came back with a request under way: sent before, it is asked for again at once if it fails.
  let cameBackMeanwhile = false;
  let debounceTimer: number | null = null;
  let refreshTimer: number | null = null;
  let parkingTimer: number | null = null;
  let failureTimer: number | null = null;
  let onOutOfDate: (() => void) | undefined;
  // The last touch, click, key or return to the foreground: the map pauses IDLE_PAUSE_MS after it.
  let lastInteractionAt = Date.now();
  const listeners = new Set<() => void>();

  const apply = (event: ScooterDataEvent) => {
    const next = scooterDataReducer(state, event);
    if (next === state) return;
    state = next;
    for (const listener of listeners) listener();
  };

  const syncParkingTimer = () => {
    parkingTimer = clearTimer(parkingTimer);
    if (!active || state.parking.length === 0 || state.parkingExpiresAt === null) return;
    parkingTimer = window.setTimeout(() => {
      apply({ type: 'parkingChecked', now: Date.now() });
      syncParkingTimer();
    }, Math.max(0, state.parkingExpiresAt - Date.now()));
  };

  const schedule = (returning = false) => {
    refreshTimer = clearTimer(refreshTimer);
    if (!active) return;
    const now = Date.now();
    const decision = refreshDecision({
      lastSuccessAt: state.lastSuccessAt,
      lastAttemptAt: state.lastAttemptAt,
      refreshAfterMs: state.refreshAfterMs,
      expiresAt: state.expiresAt,
      attemptGapMs: state.attemptGapMs,
      viewMissing: state.failure !== null && state.dataKey !== wantedKey,
      now,
      visible: document.visibilityState === 'visible',
      returning: returning && state.maintenance === null,
      requestInFlight: request !== null || debounceTimer !== null,
      hasQuery: query !== null,
      lastInteractionAt,
    });
    if (decision.action === 'pause') apply({ type: 'paused', paused: true });
    else if (decision.action === 'refresh') {
      const held = heldUntil(REFRESH_PACE, now);
      if (held > now) refreshTimer = window.setTimeout(() => schedule(returning), held - now);
      else void load();
    } else if (decision.at !== null) refreshTimer = window.setTimeout(() => schedule(), Math.max(0, decision.at - now));
  };

  const load = async (): Promise<boolean> => {
    if (!active || !query) return false;
    const requestQuery = query;
    const key = scooterQueryKey(requestQuery);
    request?.controller.abort();
    debounceTimer = clearTimer(debounceTimer);
    refreshTimer = clearTimer(refreshTimer);
    wantedKey = key;
    const current = { controller: new AbortController() };
    request = current;
    cameBackMeanwhile = false;
    let deadline = requestDeadline(current.controller.signal, REQUEST_TIMEOUT_MS);
    apply({ type: 'started', key });

    let response: ScooterResponse | null = null;
    let clockOffsetMs = 0;
    let origin: ReturnType<typeof originState> = { maintenance: null, retryAfterMs: 0 };
    let failure: LoadFailure = 'failed';
    // How the count names it: the status of the answer, as zones_error does, or why there was none.
    let reason = 'request_failed';
    let cause: unknown;
    // When the answer came. The page's first request may have been answered before the map took it, minutes before in a
    // tab opened behind another: its age, its next refresh and a refusal's wait (Retry-After) count from then.
    let answeredAt: number | null = null;
    try {
      // The page's first request (useFirstScooters.ts), when it was sent for this view: the same request, on its way,
      // counted when it was sent.
      const first = takeFirstScooters(key);
      if (first) {
        viewId = first.viewId;
        viewSequence = 1;
        deadline.signal.addEventListener('abort', () => first.controller.abort(), { once: true });
      } else {
        noteRequest(Date.now());
      }
      // Past the browser's cache: the response may be served stale while it is
      // revalidated, which would answer every refresh with the previous one.
      const ask = (signal: AbortSignal) => fetch(`/api/scooters?${scooterQueryString(requestQuery)}`, {
        headers: { 'X-Scooter-View': `${viewId ??= crypto.randomUUID()}.${++viewSequence}`, ...mapPassHeaders() },
        cache: 'no-store',
        signal,
      });
      let res = first ? await first.response : await ask(deadline.signal);
      answeredAt = first?.answeredAt ?? Date.now();
      // Past its network's first answers of the day, the cache answers a browser once it holds a pass (428,
      // server/visitorLedger.ts): Turnstile is asked at once, and the scooters again with the pass it gives, under a
      // deadline of their own. A pass the next answer does not count, as from yet another network, is not asked
      // again at once (noteMapPassUnheld); the map says this browser could not be checked.
      if (res.status === 428 && await mapPassNow() && request === current) {
        deadline.dispose();
        deadline = requestDeadline(current.controller.signal, REQUEST_TIMEOUT_MS);
        noteRequest(Date.now());
        res = await ask(deadline.signal);
        answeredAt = Date.now();
        if (res.status === 428) noteMapPassUnheld();
      }
      // The server's times are compared with this device's clock, which may be wrong.
      clockOffsetMs = clockOffset(res.headers.get('Date'), answeredAt);
      origin = originState(res.headers, clockOffsetMs);
      // Without a pass, Turnstile is asked for one in the background, once this answer is shown (mapPassClient.ts).
      if (res.headers.get(MAP_PASS_HEADER) === 'none') askForMapPass();
      else if (res.ok) noteMapPassCounted();
      if (res.ok) {
        const data = await res.json() as ScooterResponse;
        if (!Array.isArray(data.vehicles) || !data.meta) throw new Error('Invalid scooter response');
        response = data;
      } else {
        if (res.status === 429) noteRefusal(res, answeredAt);
        failure = classifyLoadFailure({ status: res.status, originDown: origin.maintenance !== null });
        reason = failure === 'maintenance' ? failure : `status_${res.status}`;
        cause = new Error(`HTTP ${res.status}`);
      }
    } catch (error) {
      failure = classifyLoadFailure({ timedOut: deadline.signal.aborted, online: navigator.onLine });
      reason = failure === 'failed' ? 'request_failed' : failure;
      // No answer that could be read: nothing it said holds.
      origin = { maintenance: null, retryAfterMs: 0 };
      cause = error;
    } finally {
      deadline.dispose();
    }
    // Replaced by a newer request, or the page is gone.
    if (request !== current) return false;
    request = null;

    if (response) {
      failureTimer = clearTimer(failureTimer);
      apply({ type: 'succeeded', key, response, now: answeredAt ?? Date.now(), clockOffsetMs, ...origin });
    } else {
      const previous = state;
      const failedAt = answeredAt ?? Date.now();
      // A map that needs its pass asks again once Turnstile can be asked again: between, it would only be refused.
      apply({ type: 'failed', failure, now: failedAt, ...origin,
        ...(failure === 'unverified' && { retryAfterMs: mapPassWaitMs(failedAt) }) });
      // Retries repeat every few seconds; report a failure once, when it starts.
      if (!previous.failure) {
        failureTimer = clearTimer(failureTimer);
        failureTimer = window.setTimeout(() => {
          failureTimer = null;
          const check = failure === 'unverified' ? mapPassFailure() : null;
          track('data_error', { result: reason, ...(check && { check }) });
        }, FAILURE_COUNTED_AFTER_MS);
        console.error('Failed to fetch scooters:', cause);
      }
      if (state.outOfDate && !previous.outOfDate) {
        track('data_expired');
        onOutOfDate?.();
      }
    }
    syncParkingTimer();
    schedule(response === null && cameBackMeanwhile);
    return response !== null;
  };

  // Any touch, click, wheel, pinch or key counts, wherever it lands: a paused map refreshes at once.
  // A click comes alone where VoiceOver activates a control, and Safari's trackpad pinch sends
  // gesture events, no wheel.
  const onInteraction = () => {
    lastInteractionAt = Date.now();
    if (!state.paused) return;
    apply({ type: 'paused', paused: false });
    schedule(true);
  };
  const INTERACTIONS = ['pointerdown', 'click', 'keydown', 'wheel', 'touchstart', 'gesturestart', 'gesturechange'] as const;

  const onVisibilityChange = () => {
    if (document.visibilityState === 'visible') lastInteractionAt = Date.now();
    if (state.paused && document.visibilityState === 'visible') apply({ type: 'paused', paused: false });
    apply({ type: 'parkingChecked', now: Date.now() });
    syncParkingTimer();
    // Back in the foreground: refresh at once when due, and keep what is on
    // screen until that request has an outcome. A phone cuts the connections of a page that was away for a while.
    if (request && document.visibilityState === 'visible') cameBackMeanwhile = true;
    schedule(document.visibilityState === 'visible');
  };

  // The line is back: what failed without it is asked for at once, not at the end of the gap.
  const onOnline = () => {
    if (request) cameBackMeanwhile = true;
    else if (state.failure !== null) schedule(true);
  };

  return {
    getState: () => state,
    getServerState: () => INITIAL_SCOOTER_DATA_STATE,
    subscribe(listener: () => void) {
      listeners.add(listener);
      return () => { listeners.delete(listener); };
    },
    start() {
      active = true;
      document.addEventListener('visibilitychange', onVisibilityChange);
      window.addEventListener('online', onOnline);
      for (const type of INTERACTIONS) window.addEventListener(type, onInteraction, { capture: true, passive: true });
      lastInteractionAt = Date.now();
      syncParkingTimer();
      schedule();
    },
    stop() {
      active = false;
      document.removeEventListener('visibilitychange', onVisibilityChange);
      window.removeEventListener('online', onOnline);
      for (const type of INTERACTIONS) window.removeEventListener(type, onInteraction, { capture: true });
      // Whatever was cancelled here is requested again if the page starts over.
      if (request || debounceTimer !== null) wantedKey = null;
      request?.controller.abort();
      request = null;
      debounceTimer = clearTimer(debounceTimer);
      refreshTimer = clearTimer(refreshTimer);
      parkingTimer = clearTimer(parkingTimer);
      failureTimer = clearTimer(failureTimer);
      apply({ type: 'aborted' });
    },
    setOptions(options: ScooterDataOptions) {
      onOutOfDate = options.onOutOfDate;
    },
    setQuery(next: ScooterDataQuery | null) {
      query = next;
      if (!active || !next) return;
      const key = scooterQueryKey(next);
      if (key === wantedKey) return;
      wantedKey = key;
      debounceTimer = clearTimer(debounceTimer);
      // Already asked for: nothing to wait for but its answer, which is often here.
      if (firstScootersSent(key)) {
        void load();
        return;
      }
      const now = Date.now();
      const loadView = () => {
        const now = Date.now();
        const opens = heldUntil(VIEW_PACE, now);
        if (opens > now) {
          debounceTimer = window.setTimeout(loadView, opens - now);
          return;
        }
        debounceTimer = null;
        void load();
      };
      debounceTimer = window.setTimeout(loadView, Math.max(QUERY_DEBOUNCE_MS, heldUntil(VIEW_PACE, now) - now));
    },
    refresh: load,
  };
}

/**
 * Loads the scooters for the map and keeps them fresh. The data on screen is
 * refreshed before it expires and is removed only when it has expired and the
 * request made after that failed; a response is never an error because of its
 * own timestamps.
 */
export function useScooterData(query: ScooterDataQuery | null, options: ScooterDataOptions = {}): ScooterData {
  const [controller] = useState(createScooterDataController);
  const state: ScooterDataState = useSyncExternalStore(
    controller.subscribe,
    controller.getState,
    controller.getServerState
  );

  useEffect(() => {
    controller.start();
    return () => controller.stop();
  }, [controller]);

  // Every render: the controller compares queries by key and ignores an unchanged one.
  useEffect(() => {
    controller.setOptions(options);
    controller.setQuery(query);
  });

  const queryKey = query ? scooterQueryKey(query) : null;
  const loading = scooterLoading(state, queryKey);
  const answersQuery = state.hasData && state.dataKey === queryKey;
  const answeredMode = useMemo(() => state.dataKey === null
    ? null
    : parseVehicleMode(new URLSearchParams(state.dataKey).get('vehicles')) ?? 'scooter', [state.dataKey]);
  const answeredBounds = useMemo(() => state.metaKey === null ? null : queryKeyBounds(state.metaKey), [state.metaKey]);

  return useMemo(() => ({
    vehicles: state.vehicles,
    clusters: state.clusters,
    lastSeenVehicles: state.lastSeenVehicles,
    lastSeenClusters: state.lastSeenClusters,
    lastSeenProviders: state.paused ? notUpdating(state.lastSeenProviders) : state.lastSeenProviders,
    batteryRanges: state.batteryRanges,
    parking: state.parking,
    stations: state.stations,
    meta: state.meta,
    lastUpdated: state.lastUpdated,
    clockOffsetMs: state.clockOffsetMs,
    hasData: state.hasData,
    loading,
    answersQuery,
    answeredMode,
    answeredBounds,
    failure: state.failure,
    outOfDate: state.outOfDate,
    paused: state.paused,
    maintenance: state.maintenance,
    refresh: controller.refresh,
  }), [answeredBounds, answeredMode, answersQuery, controller, loading, state]);
}
