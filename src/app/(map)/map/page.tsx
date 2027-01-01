'use client';

import { track } from '@/lib/analytics';

import { useState, useEffect, useEffectEvent, useCallback, useMemo, useRef } from 'react';
import { flushSync } from 'react-dom';
import MapWrapper from '@/components/MapWrapper';
import type { MapPopover, MarkerLookup } from '@/components/MapComponent';
import BottomSheet from '@/components/BottomSheet';
import KeyHints from '@/components/KeyHints';
import ParkingCard, { type SelectedParking } from '@/components/ParkingCard';
import StationCard, { stationLabelKey, type SelectedStation } from '@/components/StationCard';
import ScooterCard, { type SelectedVehicle } from '@/components/ScooterCard';
import type { CardWalk } from '@/components/WalkAction';
import MapControls from '@/components/MapControls';
import MapCredits from '@/components/MapCredits';
import MapNotices from '@/components/MapNotices';
import SearchIsland from '@/components/SearchIsland';
import ControlSheet from '@/components/ControlSheet';
import LocationHelpSheet from '@/components/LocationHelpSheet';
import UnsupportedProviderSheet from '@/components/UnsupportedProviderSheet';
import PlayTestChip from '@/components/PlayTestChip';
import ZoneLegend from '@/components/ZoneLegend';
import { selectionFeedback } from '@/lib/feedback';
import { DEFAULT_BATTERY_RANGE_M } from '@/lib/range';
import { snapMinimumRange } from '@/lib/rangeSlider';
import type { BikeStation, MapBounds, ParkingLocation, ScooterCluster, Vehicle } from '@/lib/types';
import { PROVIDERS } from '@/lib/types';
import {
  BIKE_PROVIDER_ONLY_STORAGE_KEY, BIKE_PROVIDERS_OFF_CHECKED_STORAGE_KEY, BIKE_PROVIDERS_OFF_STORAGE_KEY, LEGACY_PROVIDERS_STORAGE_KEY,
  PROVIDER_ONLY_STORAGE_KEY, PROVIDERS_OFF_CHECKED_STORAGE_KEY, PROVIDERS_OFF_STORAGE_KEY, providerOnlyToSave, providersOffByKind, providersOffToSave,
} from '@/lib/providerFilterStorage';
import { countClusterKinds, providersOn, tickedCluster, vehicleTicked, type ProviderGroup, type ProviderKind, type ProviderTicks } from '@/lib/providerKinds';
import {
  addressQuery,
  parseClientParams,
  parseStoredClientParams,
  serializeClientParams,
  settingsSetBy,
  settingsToSave,
  startingClientParams,
  type ClientParams,
  type LinkSetting,
  type MapStyleName,
  type ThemeName,
} from '@/lib/clientParams';
import type { NearbyCoveredCity } from '@/lib/coveredCities';
import { providerForFailedSource, providerHealth, providersInView } from '@/lib/dataHealth';
import { dockIssue, dockModel, greyedChipViews, originInViewport, providersAway, type DockInput, type UnshownProvider } from '@/lib/dockModel';
import { activeCurfew } from '@/lib/rentalCurfews';
import { ruleInForce, ruleShape, ruleZonesInView, visibleRules } from '@/lib/ruleZones';
import { useI18n } from '@/lib/i18n';
import { failureSurface, maintenanceNotice } from '@/lib/loadFailure';
import { nearestCities } from '@/lib/nearestCities';
import { unfilteredCountInView } from '@/lib/nothingToShow';
import { countryNamer } from '@/lib/formatLocale';
import { placeForCity, recentPlace, searchNear, withCoverage, type Place } from '@/lib/places';
import { shortcutFor } from '@/lib/shortcuts';
import { SITE_NAME } from '@/lib/site';
import { useDesktopLayout } from '@/lib/useDesktopLayout';
import { focusSearchBar } from '@/lib/useFocusHandover';
import { useRecentPlace } from '@/lib/useRecentPlace';
import { zoneCitiesInView } from '@/lib/cityZones';
import { useCityZones } from '@/lib/useCityZones';
import { useRuleCatalogs } from '@/lib/useRuleCatalogs';
import { loadCatalogCoverage, useCatalogCoverage, useCatalogCoverageFailed, useCities } from '@/lib/useCatalogCoverage';
import { viewportFetchBounds } from '@/lib/scooterDataState';
import { useScooterData, type ScooterDataQuery } from '@/lib/useScooterData';
import { askFirstScooters, CITY_ZOOM, LINK_ZOOM, startQuery } from '@/lib/useFirstScooters';
import { useZoneData, zoneArea, zoneAreaKey } from '@/lib/useZoneData';
import { groupCityTotals } from '@/lib/clustering';
import { CITY_OVERVIEW_MAX_ZOOM, mapRepresentationsMatch } from '@/lib/mapCoverage';
import {
  boundsCenter,
  boundsContainBounds,
  boundsContainPoint,
  boundsIntersect,
  haversineM,
  viewportContainsPoint,
  type MapViewport,
} from '@/lib/geo';
import { DOCKED_SHARE_ZOOM, drawsStationSign, lightsOrigin } from '@/lib/mapLights';
import { useLiveLocation } from '@/lib/useLiveLocation';
import { useWalkRoute } from '@/lib/useWalkRoute';
import { appUpdateHold } from '@/lib/serviceWorkerUpdates';
import { measurementSystem, walkEstimate, type WalkEstimate, type WalkOrigin } from '@/lib/walking';
import { WALK_ROUTE_MAX_M } from '@/lib/walkRoute';
import type { WalkFrom } from '@/lib/walkState';
import { requestHeadingPermission, type HeadingPermission } from '@/lib/deviceHeading';
import { deviceTimeZone, startCentre } from '@/lib/startPlace';
import { PLAY_TEST_ON } from '@/lib/playTest';
import { MAP_PATH } from '@/lib/mapAddress';
import SmartAppBanner from '@/components/SmartAppBanner';
import { isBike, wantsKind } from '@/lib/vehicleKinds';
import { appliedMinimumRange, isCargoBike, modeKinds, reachesMinimumRange, showsVehicle, type VehicleMode } from '@/lib/vehicleMode';
import { vehicleNameKey } from '@/lib/vehicleWords';

// Where the map opens for a time zone that has no covered city near: all of Switzerland.
const SWITZERLAND_CENTER: [number, number] = [46.8182, 8.2275];
const INITIAL_ZOOM = 8;
// About 350 m across on a phone, as the iOS app shows after locating.
const LOCATE_ZOOM = 17;
// Parking bays show from street level, where the server starts to send them.
const PARKING_MIN_ZOOM = 16;
// "Cities with scooters" in the open search: the covered cities nearest to the map centre.
const SEARCH_CITY_COUNT = 6;
// How often the age of the data in the dock is worked out again.
const CLOCK_TICK_MS = 30_000;
// A scooter of the same app this close to the one walked to, under another id, is taken to be it.
const SAME_SCOOTER_M = 15;
// While a card is open, the scooters of its app seen this close to its scooter are remembered, the nearest so many.
const BESIDE_M = 30;
const BESIDE_KEPT = 50;
// One list for every render, so that the map redraws nothing for it.
const NO_CLUSTERS: ScooterCluster[] = [];

// The colour the browser gives its own bars in each appearance.
const THEME_COLOR = { light: '#eef0f4', dark: '#0b0e14' };

const STORAGE_KEY = 'scooters-params';
// Only the fact that locating has worked once on this device; never a position.
const LOCATED_ONCE_STORAGE_KEY = 'scooters-located-once';

interface ScooterMapQuery {
  bounds: MapBounds;
  zoom: number;
}

/** The scooter, bay or bike station walked to, as it was when Directions was pressed. */
type WalkPin = { vehicle: Vehicle } | { parking: ParkingLocation } | { station: BikeStation };

function vehicleKey(vehicle: Vehicle): string {
  return vehicle.vehicle_id ? `${vehicle.provider}:${vehicle.vehicle_id}` : `${vehicle.provider}:${vehicle.lat}:${vehicle.lng}`;
}

/** Where the scooters of its app other than the one of a card were seen beside it, by key, each where it was last, with its battery there. */
type Beside = ReadonlyMap<string, readonly [lat: number, lng: number, battery: number | null]>;
const NOTHING_BESIDE: Beside = new Map();

/** `beside` with the scooters of `scooter`'s app but it among `seen` within BESIDE_M of it, the nearest BESIDE_KEPT. */
function rememberBeside(beside: Beside, scooter: Vehicle, seen: readonly Vehicle[]): Beside {
  const key = vehicleKey(scooter);
  const fromIt = ([lat, lng]: readonly [number, number, ...unknown[]]) => haversineM(scooter.lat, scooter.lng, lat, lng);
  const next = new Map(beside);
  for (const other of seen) {
    if (other.provider !== scooter.provider || vehicleKey(other) === key || fromIt([other.lat, other.lng]) > BESIDE_M) continue;
    next.set(vehicleKey(other), [other.lat, other.lng, other.battery]);
  }
  if (next.size <= BESIDE_KEPT) return next;
  return new Map([...next].sort(([, a], [, b]) => fromIt(a) - fromIt(b)).slice(0, BESIDE_KEPT));
}

/**
 * Whether a scooter under a key the answer before didn't have may be `scooter`, which stood at its `lat`, `lng` with its
 * `battery`, under a new id: not one seen beside it, nor standing as near where one of those stood as where it stood,
 * unless the batteries tell them apart: the candidate's is the scooter's, and that one's another (Desk [373] S-2). A
 * scooter beside it renamed, by a feed that renames on every read or now and then, is not it; of two at the same spot,
 * the one followed is told from the other where their batteries differ.
 */
function mayBeRenamed(candidate: Vehicle, scooter: Pick<Vehicle, 'lat' | 'lng' | 'battery'>, beside: Beside): boolean {
  if (beside.has(vehicleKey(candidate))) return false;
  const fromIt = haversineM(scooter.lat, scooter.lng, candidate.lat, candidate.lng);
  const hasItsBattery = candidate.battery !== null && candidate.battery === scooter.battery;
  for (const [besideLat, besideLng, besideBattery] of beside.values()) {
    const fromNeighbour = haversineM(besideLat, besideLng, candidate.lat, candidate.lng);
    if (fromNeighbour > fromIt) continue;
    // Only distances within three metres can be resolved by matching battery levels.
    if (fromIt - fromNeighbour > 3) return false;
    if (!hasItsBattery || besideBattery === null || besideBattery === candidate.battery) return false;
  }
  return true;
}

/** The nearest of `candidates` of the scooter's app and type within SAME_SCOOTER_M of where it stood that may be it, if any. */
function nearestOfItsApp(scooter: Pick<Vehicle, 'provider' | 'lat' | 'lng' | 'battery' | 'vehicle_type'>, candidates: readonly Vehicle[], beside: Beside): Vehicle | null {
  let nearest: Vehicle | null = null;
  let nearestM = SAME_SCOOTER_M;
  for (const candidate of candidates) {
    // A bike beside a scooter is not that scooter under a new id: with Bikes chosen, a walk to a scooter went on to it.
    if (candidate.provider !== scooter.provider || isBike(candidate) !== isBike(scooter)) continue;
    const distanceM = haversineM(scooter.lat, scooter.lng, candidate.lat, candidate.lng);
    if (distanceM <= nearestM && mayBeRenamed(candidate, scooter, beside)) {
      nearest = candidate;
      nearestM = distanceM;
    }
  }
  return nearest;
}

// Along the way on the map, once there is one: what is left of it, not the straight line.
function alongRoute(estimate: WalkEstimate | null, remainingM: number | null): WalkEstimate | null {
  return estimate && remainingM !== null ? { ...estimate, distanceM: remainingM } : estimate;
}

function saveParamsToStorage(params: Record<string, string>) {
  try { localStorage.setItem(STORAGE_KEY, JSON.stringify(params)); } catch {}
}

function loadParamsFromStorage(): ClientParams | null {
  try { return parseStoredClientParams(localStorage.getItem(STORAGE_KEY)); } catch { return null; }
}

/** What the link sets, and the settings saved on this device. */
function readUrlParams(): { link: ClientParams; saved: ClientParams | null } {
  if (typeof window === 'undefined') {
    return { link: { origin: null, minRange: undefined, theme: undefined, map: undefined, zones: undefined, vehicles: undefined, parking: undefined }, saved: null };
  }
  // A launch from the home screen has no link: the settings are those saved. The address then shows them once
  // they are set.
  return { link: parseClientParams(new URLSearchParams(window.location.search)), saved: loadParamsFromStorage() };
}

// What the browser says of location before it is asked; null when it will not say.
async function locationPermission(): Promise<PermissionState | null> {
  try {
    const status = await navigator.permissions?.query({ name: 'geolocation' });
    return status?.state ?? null;
  } catch {
    return null;
  }
}

// The list of sources over the map closes itself with Escape.
function creditsOpen(): boolean {
  try {
    return document.querySelector('.map-credits:popover-open') !== null;
  } catch {
    return false;
  }
}

const sameCoordinate = (a: number, b: number) => Math.abs(a - b) < 1e-7;

function sameCorners(a: MapViewport['corners'], b: MapViewport['corners']): boolean {
  if (!a || !b) return a === b;
  return a.length === b.length &&
    a.every(([lat, lng], i) => sameCoordinate(lat, b[i][0]) && sameCoordinate(lng, b[i][1]));
}

// A turn of the map can keep its bounds and still show something else: the corners say.
function viewportsEqual(a: MapViewport | null, b: MapViewport): boolean {
  if (!a) return false;
  return (
    sameCoordinate(a.south, b.south) &&
    sameCoordinate(a.west, b.west) &&
    sameCoordinate(a.north, b.north) &&
    sameCoordinate(a.east, b.east) &&
    sameCorners(a.corners, b.corners)
  );
}

export default function Home() {
  const { t, locale, region, unitsRegion, units } = useI18n();
  // A wide window with a mouse: the dock is a legend, cards open beside their marker, keys work.
  const desktop = useDesktopLayout();
  const [initialCenter, setInitialCenter] = useState<[number, number]>(SWITZERLAND_CENTER);
  const [initialZoom, setInitialZoom] = useState(INITIAL_ZOOM);
  const {
    location: userLocation,
    accuracyM: locationAccuracyM,
    locating,
    error: locationError,
    locate,
  } = useLiveLocation();
  const [headingPermission, setHeadingPermission] = useState<HeadingPermission | null>(null);
  // In metres, as chosen or given by a link; read on a whole step of the units in use, so that after 5 km
  // the filters say "3 mi+" in miles, and mean the 4,828 m of 3 miles (rangeSlider.ts). The filters' only
  // minimum: a scooter that says only its battery is judged by it (range.ts).
  const [minRange, setMinRange] = useState(0);
  const rangeMinimum = snapMinimumRange(minRange, measurementSystem(unitsRegion, units));
  const [theme, setTheme] = useState<ThemeName>('auto');
  const [mapStyle, setMapStyle] = useState<MapStyleName>('calm');
  // The operators' zones: on unless turned off in the settings or by a link.
  const [zonesOn, setZonesOn] = useState(true);
  // The operators' parking bays: on unless turned off in the filters or by a link (GitHub issue #16).
  const [parkingOn, setParkingOn] = useState(true);
  // What the map shows, chosen at the top of the filters: scooters alone, the default, bikes, or both, in beta
  // (docs/bikes-beta.md). With bikes alone the range minimum, a scooter's, is kept but neither applied nor sent.
  const [vehicleMode, setVehicleMode] = useState<VehicleMode>('scooter');
  const appliedRange = appliedMinimumRange(rangeMinimum, vehicleMode);
  // The settings a link set, shown for its visit alone until the rider changes them, and those saved on this device,
  // which stay saved for the next visit without the link.
  const [linkSettings, setLinkSettings] = useState<{ only: ReadonlySet<LinkSetting>; saved: ClientParams | null }>(
    () => ({ only: new Set(), saved: null })
  );
  const chooseSetting = useCallback((setting: LinkSetting) => setLinkSettings(current => {
    if (!current.only.has(setting)) return current;
    const only = new Set(current.only);
    only.delete(setting);
    return { ...current, only };
  }), []);
  // The providers whose scooters are shown, and apart those whose bikes are (Desk [552]): the Filters sheet ticks
  // the first with Scooters chosen, the second with Bikes, each in its group with Both (providerKinds.ts).
  const [enabledProviders, setEnabledProviders] = useState<Set<string>>(
    new Set(Object.keys(PROVIDERS))
  );
  const [enabledBikeProviders, setEnabledBikeProviders] = useState<Set<string>>(
    new Set(Object.keys(PROVIDERS))
  );
  const ticks = useMemo<ProviderTicks>(() => ({ scooters: enabledProviders, bikes: enabledBikeProviders }),
    [enabledBikeProviders, enabledProviders]);
  const [viewportBounds, setViewportBounds] = useState<MapViewport | null>(null);
  const [viewportZoom, setViewportZoom] = useState(INITIAL_ZOOM);
  const [mapQuery, setMapQuery] = useState<ScooterMapQuery | null>(null);
  const [focusRequest, setFocusRequest] = useState<{
    location: [number, number] | null;
    /** The zoom to arrive at; null keeps the current zoom, or street level when further out. */
    zoom: number | null;
    version: number;
  }>({ location: null, zoom: null, version: 0 });
  const [zoomStep, setZoomStep] = useState<{ direction: 1 | -1; version: number }>({ direction: 1, version: 0 });
  // The origin for walking times until it is cleared; it wins over your location.
  const [searchedPlace, setSearchedPlace] = useState<Place | null>(null);
  const placeChoicesRef = useRef(0);
  const storedRecent = useRecentPlace();
  const [searchExpanded, setSearchExpanded] = useState(false);
  const [panelOpen, setPanelOpen] = useState(false);
  const [locationHelpOpen, setLocationHelpOpen] = useState(false);
  const [activePanel, setActivePanel] = useState<'filters' | 'settings'>('filters');
  const [locatedOnce, setLocatedOnce] = useState<boolean | null>(null);
  const [locationNoticeDismissed, setLocationNoticeDismissed] = useState(false);
  // A scooter or a parking bay, never both: selecting one clears the other.
  const [selectedVehicleKey, setSelectedVehicleKey] = useState<string | null>(null);
  // The scooter as it was chosen: its card stays the same card while it follows the scooter under the new ids its
  // app gives it.
  const [chosenVehicleKey, setChosenVehicleKey] = useState<string | null>(null);
  const [selectedParkingId, setSelectedParkingId] = useState<string | null>(null);
  const [selectedStationId, setSelectedStationId] = useState<string | null>(null);
  const [now, setNow] = useState(() => Date.now());
  const initializedRef = useRef(false);
  const [preferencesReady, setPreferencesReady] = useState(false);
  const mapQueryRef = useRef<ScooterMapQuery | null>(null);
  const markerLookupRef = useRef<MarkerLookup | null>(null);

  const startLocating = useCallback((moveMap = true) => {
    setLocationNoticeDismissed(false);
    // Asked within the tap, before waiting for GPS. Without a tap the browser
    // cannot prompt, and the direction is then simply not drawn.
    void requestHeadingPermission().then(setHeadingPermission);
    // Locating clears the place: walking times are from your location again.
    setSearchedPlace(null);
    const placeChoices = placeChoicesRef.current;
    locate((coords) => {
      try { localStorage.setItem(LOCATED_ONCE_STORAGE_KEY, '1'); } catch {}
      setLocatedOnce(true);
      // A place chosen while the fix was on its way is the later wish: the map stays there.
      if (moveMap && placeChoicesRef.current === placeChoices) {
        setFocusRequest(current => ({ location: coords, zoom: LOCATE_ZOOM, version: current.version + 1 }));
      }
    });
  }, [locate]);

  /* eslint-disable react-hooks/set-state-in-effect -- These effects intentionally
     restore browser-only state after hydration. */

  // Restore saved settings before live location tracking starts.
  useEffect(() => {
    if (initializedRef.current) return;
    initializedRef.current = true;

    try {
      const { scooters, bikes } = providersOffByKind(key => localStorage.getItem(key), Object.keys(PROVIDERS));
      if (scooters) setEnabledProviders(new Set(Object.keys(PROVIDERS).filter(provider => !scooters.has(provider))));
      if (bikes) setEnabledBikeProviders(new Set(Object.keys(PROVIDERS).filter(provider => !bikes.has(provider))));
    } catch {}
    let located = false;
    try { located = localStorage.getItem(LOCATED_ONCE_STORAGE_KEY) === '1'; } catch {}
    setLocatedOnce(located);
    setPreferencesReady(true);
    const { link, saved } = readUrlParams();
    const params = startingClientParams(link, saved);
    setLinkSettings({ only: settingsSetBy(link), saved });
    if (params.minRange !== undefined) setMinRange(params.minRange);
    if (params.theme) setTheme(params.theme);
    if (params.map) setMapStyle(params.map);
    if (params.zones !== undefined) setZonesOn(params.zones);
    if (params.vehicles) setVehicleMode(params.vehicles);
    // What the map opened with, saved or a link's: the share of maps that open on bikes, which vehicles_filter, sent
    // only when the control is changed, cannot tell (docs/analytics.md).
    track('vehicles_start', { result: params.vehicles ?? 'scooter' });
    if (params.parking !== undefined) setParkingOn(params.parking);

    // Preserve old shared links without persisting their coordinates again.
    // It opens there at once, as the covered city below does: not at the zoom of all of Switzerland, which
    // drew and fetched a region's tiles and scooters on the way in.
    // The map's first scooters are asked for now, while its code is on its way (useFirstScooters.ts): with no
    // range minimum, or from zoom 16, where the server is asked for none, or with bikes alone, which send none, the
    // query is the map's first.
    const shell = document.querySelector<HTMLElement>('.app-shell');
    const askFirst = (center: [number, number], zoom: number) => {
      if (shell && (zoom > 15 || !params.minRange || params.vehicles === 'bike')) {
        askFirstScooters(startQuery(center, zoom, { width: shell.clientWidth, height: shell.clientHeight }, params.vehicles));
      }
    };
    if (params.origin) {
      askFirst(params.origin, LINK_ZOOM);
      setInitialCenter(params.origin);
      setInitialZoom(LINK_ZOOM);
      setFocusRequest(current => ({ location: params.origin, zoom: LINK_ZOOM, version: current.version + 1 }));
    } else {
      // Until then the map shows the covered city nearest the device's time
      // zone (startPlace.ts), as the iOS app does: Paris for Europe/Paris.
      const start = startCentre(deviceTimeZone());
      if (start) {
        askFirst(start, CITY_ZOOM);
        setInitialCenter(start);
        setInitialZoom(CITY_ZOOM);
        setFocusRequest(current => ({ location: start, zoom: CITY_ZOOM, version: current.version + 1 }));
      }
      // As the iOS app does on launch: locate at once where location is granted,
      // or has worked here before. Safari says "prompt" until the page has asked,
      // even where it then answers without one, so that alone is not a refusal.
      void locationPermission().then(state => {
        if (state === 'granted' || (located && state !== 'denied')) startLocating();
      });
    }
  }, [startLocating]);

  useEffect(() => {
    if (!preferencesReady) return;
    try {
      const save = (enabled: ReadonlySet<string>, offKey: string, onlyKey: string, checkedKey: string) => {
        localStorage.setItem(offKey, providersOffToSave(Object.keys(PROVIDERS), enabled));
        const only = providerOnlyToSave(Object.keys(PROVIDERS), enabled);
        if (only) localStorage.setItem(onlyKey, only);
        else localStorage.removeItem(onlyKey);
        localStorage.setItem(checkedKey, '1');
      };
      save(enabledProviders, PROVIDERS_OFF_STORAGE_KEY, PROVIDER_ONLY_STORAGE_KEY, PROVIDERS_OFF_CHECKED_STORAGE_KEY);
      localStorage.removeItem(LEGACY_PROVIDERS_STORAGE_KEY);
      save(enabledBikeProviders, BIKE_PROVIDERS_OFF_STORAGE_KEY, BIKE_PROVIDER_ONLY_STORAGE_KEY, BIKE_PROVIDERS_OFF_CHECKED_STORAGE_KEY);
    } catch {}
  }, [enabledBikeProviders, enabledProviders, preferencesReady]);

  // Sync state to URL + localStorage
  useEffect(() => {
    if (!preferencesReady) return;
    const p = serializeClientParams({ minRange: rangeMinimum, theme, map: mapStyle, zones: zonesOn, vehicles: vehicleMode, parking: parkingOn }, linkSettings.only);
    const qs = addressQuery(p);
    const newUrl = qs ? `?${qs}` : window.location.pathname;
    window.history.replaceState(null, '', newUrl);

    // Persist to localStorage for PWA home screen launches
    const stored: Record<string, string> = {};
    settingsToSave({ minRange: rangeMinimum, theme, map: mapStyle, zones: zonesOn, vehicles: vehicleMode, parking: parkingOn }, linkSettings.saved, linkSettings.only)
      .forEach((v, k) => { stored[k] = v; });
    saveParamsToStorage(stored);
  }, [rangeMinimum, theme, mapStyle, zonesOn, vehicleMode, parkingOn, linkSettings, preferencesReady]);

  /* eslint-enable react-hooks/set-state-in-effect */

  // The dock says how old the data is; the clock also catches up after a pause in the background.
  useEffect(() => {
    const tick = () => setNow(Date.now());
    const interval = window.setInterval(tick, CLOCK_TICK_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      window.clearInterval(interval);
      document.removeEventListener('visibilitychange', tick);
    };
  }, []);

  // Clustered responses are filtered by the server; single scooters by the client. Bikes are asked for only when
  // shown, and with bikes alone no range minimum is sent.
  const scooterQuery = useMemo<ScooterDataQuery | null>(
    () => mapQuery && { ...mapQuery, minRange: mapQuery.zoom <= 15 ? appliedRange : 0, vehicles: vehicleMode },
    [appliedRange, mapQuery, vehicleMode]
  );
  // A searched place wins over your location until it is cleared.
  const walkOrigin = useMemo<WalkOrigin | null>(() => {
    if (searchedPlace) return { point: [searchedPlace.lat, searchedPlace.lng], place: searchedPlace.title };
    return userLocation ? { point: userLocation, place: null } : null;
  }, [searchedPlace, userLocation]);
  // Where a walk starts: the same, with how far off your location may be.
  const walkFrom = useMemo<WalkFrom | null>(() => walkOrigin && {
    ...walkOrigin,
    accuracyM: walkOrigin.place === null ? locationAccuracyM : null,
  }, [locationAccuracyM, walkOrigin]);
  // The walk to the selected scooter or bay, which Directions starts and its card ends.
  const walk = useWalkRoute(walkFrom);
  const { end: endWalk } = walk;
  // A new release waits while a walk, a card or the search is open: reloading for it would lose them.
  const updateHeld = Boolean(walk.state || selectedVehicleKey || selectedParkingId || selectedStationId || searchExpanded);
  useEffect(() => (updateHeld ? appUpdateHold.hold() : undefined), [updateHeld]);
  // The scooter or bay walked to, as it was when Directions was pressed: it stays
  // on the map and in the dock while it is out of view or counted in a group.
  const [walkPin, setWalkPin] = useState<WalkPin | null>(null);
  const clearSelection = useCallback(() => {
    endWalk();
    setSelectedVehicleKey(null);
    setSelectedParkingId(null);
    setSelectedStationId(null);
  }, [endWalk]);
  const {
    vehicles,
    clusters: answeredClusters,
    lastSeenVehicles,
    lastSeenClusters: answeredLastSeenClusters,
    lastSeenProviders,
    batteryRanges,
    parking,
    stations,
    meta: responseMeta,
    lastUpdated,
    clockOffsetMs,
    hasData,
    loading,
    answersQuery,
    answeredMode,
    answeredBounds,
    failure,
    outOfDate,
    paused,
    maintenance,
    refresh,
  } = useScooterData(scooterQuery, { onOutOfDate: clearSelection });
  // The answer for another choice of vehicles stays until the new one is in, but without its groups, which count
  // scooters and bikes alike: 850 scooters were said to be bikes until then, and without a connection for good. Its
  // single vehicles are told apart (showsVehicle).
  const clusters = answeredMode === vehicleMode ? answeredClusters : NO_CLUSTERS;
  const lastSeenClusters = answeredMode === vehicleMode ? answeredLastSeenClusters : NO_CLUSTERS;
  // Where the operators run, loaded once the map is up and its first answer is in, or a load has failed: the apps
  // in view, the towns' seasons, and whether the map has data at the place remembered (useCatalogCoverage.ts).
  const coverage = useCatalogCoverage(mapQuery && (lastUpdated ?? failure));
  const coverageFailed = useCatalogCoverageFailed();
  const recent = useMemo(
    // Covered for bikes too: a town of bikes alone, as Paris, has data, whatever is chosen.
    () => storedRecent && coverage ? withCoverage(storedRecent, (lat, lng) => coverage.isPointCovered(lat, lng, modeKinds('both'))) : storedRecent,
    [coverage, storedRecent]
  );
  // The cities' rules, loaded once the map has a view: their night bans, and the streets a city
  // forbids riding on and the zones a city sets, the law, so drawn whether or not the zones are on.
  const rules = useRuleCatalogs(mapQuery);
  const cityZones = useCityZones(mapQuery, rules.zoneCities, now);
  const ruleZones = useMemo(
    () => ruleZonesInView(mapQuery, now, [...rules.ruleZones, ...cityZones]),
    [cityZones, mapQuery, now, rules.ruleZones]
  );
  // The map draws them over the area the operators' zones are asked for, the view rounded out to
  // a grid of about 2 km, as it merges each kind of theirs with the operators' (zoneShapes.ts): a
  // move within that area merges nothing anew, which in Münster's no-parking zones would take
  // tens of milliseconds at every move. The legend names those in view.
  const zoneAreaAddress = zoneAreaKey(mapQuery);
  const areaRules = useMemo(
    () => visibleRules(zoneAreaAddress ? zoneArea(zoneAreaAddress) : null, [...rules.ruleZones, ...cityZones]),
    [cityZones, rules.ruleZones, zoneAreaAddress]
  );
  // Whether a city's own are known here, once they are loaded, though none may be in view.
  const cityZonesHeld = useMemo(() => areaRules.length > 0 || zoneCitiesInView(mapQuery, rules.zoneCities)
    .some(city => cityZones.some(zone => zone.source === city.source)),
  [areaRules, cityZones, mapQuery, rules.zoneCities]);
  const activeRules = areaRules.map(zone => ruleInForce(zone, now) ? '1' : '0').join('');
  const drawnRuleZones = useMemo(() => areaRules.map((zone, index) => ruleShape(zone, activeRules[index] === '1')),
    [areaRules, activeRules]);

  // A provider's tick in the Filters sheet, of the type of its list: its scooters' or its bikes'.
  const handleProviderToggle = (provider: string, kind: ProviderKind) => {
    const enabled = kind === 'bike' ? enabledBikeProviders : enabledProviders;
    track('provider_filter', { provider, enabled: !enabled.has(provider), source: 'filters', kind });
    (kind === 'bike' ? setEnabledBikeProviders : setEnabledProviders)(current => {
      const next = new Set(current);
      if (next.has(provider)) next.delete(provider);
      else next.add(provider);
      return next;
    });
  };

  const handleShowAllProviders = () => {
    track('providers_all');
    setEnabledProviders(new Set(Object.keys(PROVIDERS)));
    setEnabledBikeProviders(new Set(Object.keys(PROVIDERS)));
  };

  // A search result, the place chosen last time or a city with scooters: it becomes the
  // origin for walking times, is remembered for the next search, and the map moves there.
  const choosePlace = (place: Place) => {
    const location: [number, number] = [place.lat, place.lng];
    clearSelection();
    placeChoicesRef.current += 1;
    setSearchedPlace(place);
    recentPlace.set(place);
    setFocusRequest(current => ({ location, zoom: place.city ? CITY_ZOOM : null, version: current.version + 1 }));
  };

  const handlePlaceSelect = (place: Place) => {
    track('search_select');
    choosePlace(place);
  };

  const handleViewportChange = useCallback((bounds: MapViewport, zoom: number) => {
    setViewportBounds(current => viewportsEqual(current, bounds) ? current : bounds);
    setViewportZoom(zoom);

    const current = mapQueryRef.current;
    const shouldFetch = !current || !mapRepresentationsMatch(current.zoom, zoom) ||
      !boundsContainBounds(current.bounds, bounds);
    if (!shouldFetch) return;

    // Padding also applies to clusters. Stable grid cells make nearby pans reuse
    // the response without refetching or rebuilding the entire marker layer.
    const next = { bounds: viewportFetchBounds(bounds, zoom), zoom };
    mapQueryRef.current = next;
    setMapQuery(next);
  }, []);

  const handleLocateMe = useCallback(() => {
    track('locate');
    startLocating();
  }, [startLocating]);

  // Asked from a card for its walking time: the map stays where it is, so the card stays open.
  const handleLocateFromCard = useCallback(() => {
    track('locate');
    startLocating(false);
  }, [startLocating]);

  // The only manual refresh: "Try again" where a failure is shown. A request
  // that is already running is waited for: starting over would cancel it, and
  // tapping faster than the network answers would never load anything.
  const retryLoad = useCallback(() => {
    if (loading !== null) return;
    track('refresh');
    void refresh().then(succeeded => track('refresh_result', { result: succeeded ? 'success' : 'error' }));
  }, [loading, refresh]);

  // The sheet's Reset, back to scooters and to the parking spots too; the dock's "Show all", which shows what the
  // filters hide of the vehicles chosen (`keepsVehicles`), and leaves the spots as they are, which hide no vehicle.
  const resetFilters = useCallback((keepsVehicles = false) => {
    track('filters_reset');
    chooseSetting('minRange');
    setMinRange(0);
    if (!keepsVehicles) {
      chooseSetting('vehicles');
      setVehicleMode('scooter');
      chooseSetting('parking');
      setParkingOn(true);
    }
    setEnabledProviders(new Set(Object.keys(PROVIDERS)));
    setEnabledBikeProviders(new Set(Object.keys(PROVIDERS)));
  }, [chooseSetting, setParkingOn, setVehicleMode]);

  // The range minimum, judged as the cache judges it: a scooter that says only its battery by its battery
  // times how far a full one takes its app's, the latest answer's batteryRanges (range.ts). Every bike passes.
  const reachesMinimum = useCallback((vehicle: Vehicle) =>
    reachesMinimumRange(vehicle, appliedRange, batteryRanges[vehicle.provider] ?? DEFAULT_BATTERY_RANGE_M), [appliedRange, batteryRanges]);

  // The response covers a padded area; only markers inside the exact viewport,
  // what the screen shows even of a turned map, are rendered and counted. Provider counts intentionally ignore the active
  // provider selection so every pill shows how many are available on screen.
  // Each type is counted apart too, for the Filters sheet's groups with Both chosen (Desk [552]).
  const viewportData = useMemo(() => {
    const clustered = responseMeta?.mode === 'clusters';
    const providerCounts: Record<string, number> = {};
    const scooterCounts: Record<string, number> = {};
    const bikeCounts: Record<string, number> = {};
    const visibleVehicles: Vehicle[] = [];
    const visibleClusters: ScooterCluster[] = [];
    // The providers with a vehicle in view whatever the range minimum hides: listed, even at 0, where the catalogs
    // don't name them (Bird's last scooters in a Swiss town it isn't listed in).
    const presentProviders = new Set<string>();
    if (!viewportBounds) return { providerCounts, scooterCounts, bikeCounts, visibleVehicles, visibleClusters, totalCount: 0, presentProviders };

    for (const vehicle of vehicles) {
      if (!showsVehicle(vehicleMode, vehicle)) continue;
      if (!viewportContainsPoint(viewportBounds, vehicle.lat, vehicle.lng)) continue;
      presentProviders.add(vehicle.provider);
      if (!reachesMinimum(vehicle)) continue;

      providerCounts[vehicle.provider] = (providerCounts[vehicle.provider] ?? 0) + 1;
      const kindCounts = vehicle.vehicle_type === undefined ? scooterCounts : bikeCounts;
      kindCounts[vehicle.provider] = (kindCounts[vehicle.provider] ?? 0) + 1;
      if (vehicleTicked(vehicle, ticks)) visibleVehicles.push(vehicle);
    }

    if (clustered) {
      for (const cluster of clusters) {
        if (!viewportContainsPoint(viewportBounds, cluster.lat, cluster.lng)) continue;
        for (const [provider, count] of Object.entries(cluster.providers)) {
          providerCounts[provider] = (providerCounts[provider] ?? 0) + count;
          presentProviders.add(provider);
        }
        countClusterKinds(cluster, vehicleMode, scooterCounts, bikeCounts);
        const ticked = tickedCluster(cluster, vehicleMode, ticks);
        if (ticked) visibleClusters.push(ticked);
      }
    }

    const totalCount = visibleVehicles.length + visibleClusters.reduce(
      (total, cluster) => total + cluster.count,
      0
    );
    return { providerCounts, scooterCounts, bikeCounts, visibleVehicles, visibleClusters, totalCount, presentProviders };
  }, [
    clusters,
    reachesMinimum,
    responseMeta?.mode,
    ticks,
    vehicleMode,
    vehicles,
    viewportBounds,
  ]);
  // With nothing in view the catalogs say why, the season or the towns nearby: they then don't wait for the streets.
  const nothingInView = lastUpdated !== null && viewportBounds !== null && viewportData.presentProviders.size === 0;
  useEffect(() => {
    if (nothingInView) void loadCatalogCoverage();
  }, [nothingInView]);
  // The closest cities, in the search and where there is nothing: with the catalogs, or before them where these don't
  // hold up what the map says, with both types chosen, or can't be had.
  const cities = useCities(searchExpanded || (nothingInView && (vehicleMode === 'both' || coverageFailed)));

  // Where scooters still being collected again were last seen, filtered as those above but counted nowhere.
  // Per provider before the provider filter, as the chips count the others: whose they are, in the dock.
  const lastSeenData = useMemo(() => {
    const visibleVehicles: Vehicle[] = [];
    const visibleClusters: ScooterCluster[] = [];
    const byProvider: Record<string, number> = {};
    if (!viewportBounds) return { visibleVehicles, visibleClusters, count: 0, byProvider };
    for (const vehicle of lastSeenVehicles) {
      if (!showsVehicle(vehicleMode, vehicle)) continue;
      if (!viewportContainsPoint(viewportBounds, vehicle.lat, vehicle.lng)) continue;
      if (!reachesMinimum(vehicle)) continue;
      byProvider[vehicle.provider] = (byProvider[vehicle.provider] ?? 0) + 1;
      if (vehicleTicked(vehicle, ticks)) visibleVehicles.push(vehicle);
    }
    if (responseMeta?.mode === 'clusters') {
      for (const cluster of lastSeenClusters) {
        if (!viewportContainsPoint(viewportBounds, cluster.lat, cluster.lng)) continue;
        for (const [provider, value] of Object.entries(cluster.providers)) byProvider[provider] = (byProvider[provider] ?? 0) + value;
        const ticked = tickedCluster(cluster, vehicleMode, ticks);
        if (ticked) visibleClusters.push(ticked);
      }
    }
    const count = visibleVehicles.length + visibleClusters.reduce((total, cluster) => total + cluster.count, 0);
    return { visibleVehicles, visibleClusters, count, byProvider };
  }, [lastSeenClusters, lastSeenVehicles, reachesMinimum, responseMeta?.mode, ticks, vehicleMode, viewportBounds]);

  // Zoomed out, a country, a state or province, or neighbouring cities are drawn as one total.
  const mapClusters = useMemo(() => {
    if (!responseMeta?.overview) return viewportData.visibleClusters;
    const nameOf = countryNamer(locale);
    return groupCityTotals(viewportData.visibleClusters, viewportZoom, code => nameOf(code.toUpperCase()), locale);
  }, [locale, responseMeta?.overview, viewportData.visibleClusters, viewportZoom]);

  const representedVehicleCount = vehicles.length + clusters.reduce(
    (total, cluster) => total + cluster.count,
    0
  );

  // Its pin on the map is named as the search bar names the place.
  const destination = useMemo(() => searchedPlace && {
    lat: searchedPlace.lat,
    lng: searchedPlace.lng,
    display_name: [searchedPlace.title, searchedPlace.subtitle].filter(Boolean).join(', '),
  }, [searchedPlace]);

  // With Both chosen, the apps that rent each type in the view, by the catalogs, and any with one in it.
  const providersOfTypeHere = useMemo(() => vehicleMode === 'both' && coverage && viewportBounds
    ? {
      scooters: new Set([...coverage.providersForViewport(viewportBounds, modeKinds('scooter')), ...Object.keys(viewportData.scooterCounts)]),
      bikes: new Set([...coverage.providersForViewport(viewportBounds, modeKinds('bike')), ...Object.keys(viewportData.bikeCounts)]),
    }
    : null,
  [coverage, vehicleMode, viewportBounds, viewportData.bikeCounts, viewportData.scooterCounts]);
  // The providers on in the chosen mode, for what is of no one type, the zones and the bays, and for the dock's chips.
  // The same set from one move of the map to the next while it names the same ones: the zones are merged for each new one.
  const shownNames = [...providersOn(vehicleMode, ticks, providersOfTypeHere)].join(' ');
  const shownProviders = useMemo<ReadonlySet<string>>(() => new Set(shownNames.split(' ')), [shownNames]);
  const zoneData = useZoneData(mapQuery, zonesOn, shownProviders.size === 1 ? shownNames : undefined);
  // Like the scooters: only the zones of the providers switched on.
  const mapZones = useMemo(
    () => zoneData.zones.filter(zone => shownProviders.has(zone.provider)),
    [shownProviders, zoneData.zones]
  );

  // With Bikes alone chosen, the apps of the view that rent bikes there (Desk [796]): by the catalogs once they are in,
  // whatever the feeds list at the moment (appRentsBikes), and until then by the answer for the view; and any with a
  // bike in view, faded ones too. Null with Scooters or Both, where every app of the view is listed.
  const bikeApps = useMemo<ReadonlySet<string> | null>(() => vehicleMode === 'bike' && viewportBounds
    ? new Set([...coverage ? coverage.providersForViewport(viewportBounds, modeKinds('bike')) : responseMeta?.availableProviders ?? [],
      ...viewportData.presentProviders, ...Object.keys(lastSeenData.byProvider)])
    : null,
  [coverage, lastSeenData.byProvider, responseMeta?.availableProviders, vehicleMode, viewportBounds, viewportData.presentProviders]);

  // Like the scooters: only the bays of the providers switched on, inside the exact viewport, and none with Parking
  // spots turned off in the filters. With Bikes alone chosen, none of an app that rents no bikes here either.
  const visibleParking = useMemo<ParkingLocation[]>(() => {
    if (!parkingOn || !viewportBounds || viewportZoom < PARKING_MIN_ZOOM) return [];
    return parking.filter(location => shownProviders.has(location.provider) && (!bikeApps || bikeApps.has(location.provider)) &&
      viewportContainsPoint(viewportBounds, location.lat, location.lng));
  }, [bikeApps, parking, parkingOn, shownProviders, viewportBounds, viewportZoom]);

  // A bike station's sign from the zoom where bikes get their initials, as bays, and a docked share's from zoom 16: only
  // of the providers switched on, in view, never with scooters alone (docs/bikes-beta.md, "Stations"), and no app's
  // parking spot with Parking spots turned off, its bikes then drawn as free ones. Further out its bikes are dots, and
  // groups.
  const visibleStations = useMemo<BikeStation[]>(() => {
    if (!viewportBounds || viewportZoom < DOCKED_SHARE_ZOOM || vehicleMode === 'scooter') return [];
    return stations.filter(station => drawsStationSign(station, viewportZoom, parkingOn) &&
      enabledBikeProviders.has(station.provider) && viewportContainsPoint(viewportBounds, station.lat, station.lng));
  }, [enabledBikeProviders, parkingOn, stations, vehicleMode, viewportBounds, viewportZoom]);

  // The scooter walked to, as the latest data has it. Some feeds give a scooter a
  // new id on each read, others now and then (below): one of the same app
  // a few metres from where it was, listed under a key the answer before didn't have, is it.
  // One seen beside it while its card is open, in any answer, or standing where one of those
  // stood is another scooter, which the walk is not handed to.
  // Held while the walk is under way, or to say it is gone; a walk that failed or
  // got there leaves the card to the view, as any other.
  const walkHolds = walk.state !== null && walk.state.phase !== 'failed' && walk.state.phase !== 'arrived';
  // Under way: locating, finding the way or showing it.
  const walkOnMap = walk.state?.phase === 'locating' || walk.state?.phase === 'finding' || walk.state?.phase === 'shown';
  const pinnedVehicle = walkHolds && walkPin && 'vehicle' in walkPin ? walkPin.vehicle : null;
  const pinnedParking = walkHolds && walkPin && 'parking' in walkPin ? walkPin.parking : null;
  const pinnedStation = walkHolds && walkPin && 'station' in walkPin ? walkPin.station : null;
  const pinnedProvider = pinnedVehicle?.provider ?? null;
  const pinnedBattery = pinnedVehicle?.battery ?? null;
  const pinnedType = pinnedVehicle?.vehicle_type;
  const [walkLat, walkLng] = walk.state?.target.point ?? [null, null];
  // The answer before this one, until this one has been looked at.
  const [listedVehicles, setListedVehicles] = useState(vehicles);
  // The scooters of its app seen beside the scooter of the card, live or faded, in every answer since it was chosen,
  // through groups and other places in between; forgotten with the card, or when another scooter is chosen. An
  // answer is judged by those of the answers before it, then added.
  const [besideCard, setBesideCard] = useState<{ choice: string | null; answer: Vehicle[] | null; beside: Beside }>(
    { choice: null, answer: null, beside: NOTHING_BESIDE }
  );
  const beside = besideCard.choice !== null && besideCard.choice === chosenVehicleKey ? besideCard.beside : NOTHING_BESIDE;
  const liveWalkedVehicle = useMemo(() => {
    if (pinnedProvider === null || walkLat === null || walkLng === null) return null;
    const listed = vehicles.find(vehicle => vehicleKey(vehicle) === selectedVehicleKey);
    if (listed) return listed;
    // Only a new answer can rename it.
    if (listedVehicles === vehicles) return null;
    const listedKeys = new Set(listedVehicles.map(vehicleKey));
    return nearestOfItsApp({ provider: pinnedProvider, lat: walkLat, lng: walkLng, battery: pinnedBattery, vehicle_type: pinnedType },
      vehicles.filter(vehicle => !listedKeys.has(vehicleKey(vehicle))), beside);
  }, [beside, listedVehicles, pinnedBattery, pinnedProvider, pinnedType, selectedVehicleKey, vehicles, walkLat, walkLng]);
  // Faded where it was last seen while its app is collected again: neither seen nor taken until the
  // app's new positions say which.
  const walkedFaded = useMemo(() => pinnedProvider !== null && walkLat !== null && walkLng !== null &&
    (lastSeenVehicles.some(vehicle => vehicleKey(vehicle) === selectedVehicleKey) ||
      nearestOfItsApp({ provider: pinnedProvider, lat: walkLat, lng: walkLng, battery: pinnedBattery, vehicle_type: pinnedType },
        lastSeenVehicles, beside) !== null),
  [beside, lastSeenVehicles, pinnedBattery, pinnedProvider, pinnedType, selectedVehicleKey, walkLat, walkLng]);
  const liveWalkedParking = useMemo(
    () => pinnedParking && (parking.find(location => location.id === pinnedParking.id) ?? null),
    [parking, pinnedParking]
  );
  const liveWalkedStation = useMemo(
    () => pinnedStation && (stations.find(station => station.id === pinnedStation.id) ?? null),
    [pinnedStation, stations]
  );
  // The pin is kept as fresh as the data, for when the data has nothing to say of it.
  if (liveWalkedVehicle && pinnedVehicle && pinnedVehicle !== liveWalkedVehicle) setWalkPin({ vehicle: liveWalkedVehicle });
  if (liveWalkedVehicle && vehicleKey(liveWalkedVehicle) !== selectedVehicleKey) setSelectedVehicleKey(vehicleKey(liveWalkedVehicle));
  // Pony's GBFS feed, and Bird's and Spin's, give every scooter a new id on each read, and Bird's app map some of its
  // scooters now and then. The cache keeps its own id for a scooter while it stands where it got it, through a deploy
  // and up to a day out of the answers, but 5 minutes only for Bird's, Spin's and Bolt's GBFS feeds
  // (publicVehicleIds.ts). A card not walked to follows its scooter too, but only to one listed under a key that
  // wasn't there before, as the walk does: one seen beside it is another scooter, the first taken, and the card closes.
  let followedCard: Vehicle | null = null;
  if (listedVehicles !== vehicles) {
    setListedVehicles(vehicles);
    const card = !walkHolds && selectedVehicleKey !== null && !vehicles.some(vehicle => vehicleKey(vehicle) === selectedVehicleKey)
      ? listedVehicles.find(vehicle => vehicleKey(vehicle) === selectedVehicleKey)
      : undefined;
    if (card) {
      const listedKeys = new Set(listedVehicles.map(vehicleKey));
      followedCard = nearestOfItsApp(card, vehicles.filter(vehicle => !listedKeys.has(vehicleKey(vehicle))), beside);
      if (followedCard) setSelectedVehicleKey(vehicleKey(followedCard));
    }
  }
  // Those beside the card's scooter in this answer, around where it now stands, live or faded. An answer that does
  // not list it adds none: around where it stood they would take in its own copies under new ids, one refused for
  // standing nearer where a neighbour stood, or one faded under the id of a read this page never had, and refuse
  // its next ones.
  if (selectedVehicleKey === null) {
    if (besideCard.choice !== null) setBesideCard({ choice: null, answer: null, beside: NOTHING_BESIDE });
  } else if (besideCard.choice !== chosenVehicleKey || besideCard.answer !== vehicles) {
    const shown = liveWalkedVehicle ?? followedCard ?? [...vehicles, ...lastSeenVehicles]
      .find(vehicle => vehicleKey(vehicle) === selectedVehicleKey);
    setBesideCard({
      choice: chosenVehicleKey,
      answer: vehicles,
      beside: shown ? rememberBeside(beside, shown, [...vehicles, ...lastSeenVehicles]) : beside,
    });
  }
  const walkedVehicle = liveWalkedVehicle ?? pinnedVehicle;
  const walkedParking = liveWalkedParking ?? pinnedParking;
  const walkedStation = liveWalkedStation ?? pinnedStation;
  const routeRemainingM = walk.view?.phase === 'shown' ? walk.view.remainingM : null;

  // While it is walked to, a scooter, a bay or a station keeps its card out of view, among
  // groups and below the zoom of bays and stations. While the walk is under way its provider
  // switched off leaves it too, as in the iOS and Android apps: the walk is what the
  // rider is doing, the filters are for browsing. Without a walk under way, a provider
  // switched off closes it.
  const selectedParking = useMemo<SelectedParking | null>(() => {
    if (selectedParkingId === null) return null;
    const bay = walkedParking ?? visibleParking.find(location => location.id === selectedParkingId);
    if (!bay || (!shownProviders.has(bay.provider) && !(walkOnMap && bay === walkedParking))) return null;
    return { parking: bay, walk: alongRoute(walkEstimate(walkOrigin, bay.lat, bay.lng), routeRemainingM) };
  }, [shownProviders, routeRemainingM, selectedParkingId, visibleParking, walkOnMap, walkOrigin, walkedParking]);

  const selectedStation = useMemo<SelectedStation | null>(() => {
    if (selectedStationId === null) return null;
    const station = walkedStation ?? visibleStations.find(candidate => candidate.id === selectedStationId);
    if (!station || (!enabledBikeProviders.has(station.provider) && !(walkOnMap && station === walkedStation))) return null;
    return { station, walk: alongRoute(walkEstimate(walkOrigin, station.lat, station.lng), routeRemainingM) };
  }, [enabledBikeProviders, routeRemainingM, selectedStationId, visibleStations, walkOnMap, walkOrigin, walkedStation]);

  const selectedVehicle = useMemo<SelectedVehicle | null>(() => {
    if (!selectedVehicleKey) return null;
    const vehicle = walkedVehicle ??
      viewportData.visibleVehicles.find(candidate => vehicleKey(candidate) === selectedVehicleKey);
    if (!vehicle || (!vehicleTicked(vehicle, ticks) && !(walkOnMap && vehicle === walkedVehicle))) return null;
    return {
      vehicle,
      walk: alongRoute(walkEstimate(walkOrigin, vehicle.lat, vehicle.lng), routeRemainingM),
      // A night ban is the scooters': a bike's card says none.
      curfew: isBike(vehicle) ? null : activeCurfew([vehicle.lat, vehicle.lng], now, rules.curfews),
      choice: chosenVehicleKey ?? selectedVehicleKey,
    };
  }, [chosenVehicleKey, now, routeRemainingM, rules.curfews, selectedVehicleKey, ticks, viewportData.visibleVehicles, walkOnMap, walkOrigin,
    walkedVehicle]);

  // The scooter that leads the dock: the nearest one shown, while single scooters are.
  const nearestVehicle = useMemo(() => {
    if (!walkOrigin || responseMeta?.mode === 'clusters') return null;
    let nearest: { vehicle: Vehicle; distanceM: number } | null = null;
    for (const vehicle of viewportData.visibleVehicles) {
      const distanceM = walkEstimate(walkOrigin, vehicle.lat, vehicle.lng)?.distanceM ?? Infinity;
      if (!nearest || distanceM < nearest.distanceM) nearest = { vehicle, distanceM };
    }
    return nearest;
  }, [responseMeta?.mode, viewportData.visibleVehicles, walkOrigin]);

  // Another scooter or bay is another walk; the same one again keeps its way.
  const selectVehicle = (vehicle: Vehicle) => {
    track('vehicle_select', { provider: vehicle.provider, ...(isCargoBike(vehicle) && { cargo: true }) });
    selectionFeedback();
    const key = vehicleKey(vehicle);
    if (key !== selectedVehicleKey) {
      endWalk();
      setChosenVehicleKey(key);
    }
    setSelectedParkingId(null);
    setSelectedStationId(null);
    setSelectedVehicleKey(key);
  };

  const selectParking = (location: ParkingLocation) => {
    track('parking_select', { provider: location.provider });
    selectionFeedback();
    if (location.id !== selectedParkingId) endWalk();
    setSelectedVehicleKey(null);
    setSelectedStationId(null);
    setSelectedParkingId(location.id);
  };

  const selectStation = (station: BikeStation) => {
    track('station_select', { provider: station.provider, ...(station.cargo && { cargo: true }) });
    selectionFeedback();
    if (station.id !== selectedStationId) endWalk();
    setSelectedVehicleKey(null);
    setSelectedParkingId(null);
    setSelectedStationId(station.id);
  };

  // What closes a card clears the selection, as in the iOS app: a scooter or a
  // bay that left the view, lost its provider or went with new data does not
  // open again by itself once it is back.
  if (selectedVehicleKey !== null && !selectedVehicle && !followedCard) setSelectedVehicleKey(null);
  if (selectedParkingId !== null && !selectedParking) setSelectedParkingId(null);
  if (selectedStationId !== null && !selectedStation) setSelectedStationId(null);

  // A walk belongs to its card: it ends with it, whatever closed it.
  const walking = walk.state !== null;
  const selectionShown = selectedVehicle !== null || selectedParking !== null || selectedStation !== null;
  const { setTarget: setWalkTarget, locationFailed: walkLocationFailed, gone: walkGone } = walk;
  useEffect(() => {
    if (walking && !selectionShown) endWalk();
  }, [endWalk, selectionShown, walking]);

  // Moved by someone, or found under a new id: the walk leads to where it is now.
  const liveLat = liveWalkedVehicle?.lat ?? null;
  const liveLng = liveWalkedVehicle?.lng ?? null;
  useEffect(() => {
    if (liveLat !== null && liveLng !== null) setWalkTarget([liveLat, liveLng]);
  }, [liveLat, liveLng, setWalkTarget]);

  // Directions located you first, and your location could not be had.
  const walkPhase = walk.view?.phase ?? null;
  useEffect(() => {
    if (walkPhase === 'locating' && !locating && locationError) walkLocationFailed();
  }, [locating, locationError, walkLocationFailed, walkPhase]);

  // Taken while you walked to it: no longer in data that would have it, asked for its type, where
  // single scooters are sent whatever their range and battery and its app's feed answered,
  // nor standing faded where it was last seen.
  // Twice, from two reads of its app: a scooter missing from one comes back. A read is told by the time of its
  // app's scooters shown (meta.shownSince), the oldest of its feeds' reads in view; the answer's own time is the
  // oldest of every app's, and stays put while another app in view is late or being swept. Where the app has
  // several feeds in view, as Lime's groups, its time moves too when another of them is read, or the view moves:
  // taken only once it is later than the newest of the app's reads (meta.readThrough) in the answer that first
  // missed the scooter, every one of them read since (Desk [373] S-1). Until 14 November 2026 a read of Lime's
  // group beside the scooter's said it was taken after one read of its own. A server that does not name the app's
  // newest read is judged by the app's own time. Without that time the answer cannot confirm a miss.
  const walkedCovered = pinnedVehicle !== null && walkLat !== null && walkLng !== null && lastUpdated !== null &&
    answersQuery && mapQuery !== null && responseMeta?.mode === 'vehicles' && !responseMeta.truncated &&
    (scooterQuery?.minRange ?? 0) === 0 && wantsKind(modeKinds(vehicleMode), pinnedVehicle) &&
    boundsContainPoint(mapQuery.bounds, walkLat, walkLng) &&
    !responseMeta.failedSources.some(source => providerForFailedSource(source) === pinnedVehicle.provider);
  const walkedSeen = liveWalkedVehicle ? true : walkedCovered && !walkedFaded ? false : null;
  const walkedRead = pinnedProvider !== null && responseMeta
    ? responseMeta.shownSince?.[pinnedProvider] ?? null
    : null;
  const walkedReadThrough = pinnedProvider !== null && responseMeta
    ? responseMeta.readThrough?.[pinnedProvider] ?? walkedRead
    : null;
  const [walkMissedThrough, setWalkMissedThrough] = useState<string | null>(null);
  if (walkedSeen === false && walkedRead !== null && walkedReadThrough !== null && walkMissedThrough === null) setWalkMissedThrough(walkedReadThrough);
  if (walkedSeen === true && walkMissedThrough !== null) setWalkMissedThrough(null);
  // Not before it: the same read served again, nor an older one, as when the view takes in a group read before.
  const walkedTaken = walkedSeen === false && walkMissedThrough !== null && walkedRead !== null &&
    Date.parse(walkedRead) > Date.parse(walkMissedThrough);
  useEffect(() => {
    if (walkedTaken) walkGone();
  }, [walkGone, walkedTaken]);
  // Back after all: the card is the scooter's again, and Directions with it.
  const walkedBack = walkPhase === 'gone' && liveWalkedVehicle !== null;
  useEffect(() => {
    if (walkedBack) endWalk();
  }, [endWalk, walkedBack]);

  // The providers that left the view's town within about a month (👋, as Bird Zürich on 7 December 2026) or put their
  // scooters away for the season there (☃️), by the answer (meta.departed, meta.onBreak): listed greyed with the emoji
  // rather than with none, unless they have scooters in view after all. Scooters' alone, so none with bikes alone chosen.
  const awayProviders = useMemo(() => vehicleMode === 'bike' || !viewportBounds || !answeredBounds
    ? []
    : providersAway({ answered: answeredBounds, view: viewportBounds, departed: responseMeta?.departed, onBreak: responseMeta?.onBreak,
      present: new Set([...viewportData.presentProviders, ...Object.keys(lastSeenData.byProvider)]) }),
  [answeredBounds, lastSeenData.byProvider, responseMeta?.departed, responseMeta?.onBreak, vehicleMode, viewportBounds, viewportData.presentProviders]);
  // The apps that run in the view, by the catalogs once they are in, and until then by the answer for the view; less
  // those away; with Bikes alone chosen, those that rent bikes there (bikeApps). Worked out again only when the view or
  // the answer changes: the page renders far more often, and the catalogs hold hundreds of systems.
  const availableProviders = useMemo(() => {
    if (!viewportBounds) return Object.keys(PROVIDERS);
    if (bikeApps) return [...bikeApps];
    const away = new Set(awayProviders.map(entry => entry.provider));
    return [...new Set([...coverage ? coverage.providersForViewport(viewportBounds, modeKinds(vehicleMode)) : responseMeta?.availableProviders ?? [],
      ...viewportData.presentProviders])].filter(provider => !away.has(provider));
  }, [awayProviders, bikeApps, coverage, responseMeta?.availableProviders, vehicleMode, viewportBounds, viewportData.presentProviders]);
  // The providers that run in the view but ScootRadar no longer shows there, as Ryde in Drammen: by the catalogs once
  // they are in, and until then by the answer. Scooters' alone, so none with bikes alone chosen.
  const unsupportedProviders = useMemo(() => vehicleMode === 'bike' || !viewportBounds
    ? []
    : (coverage ? coverage.unsupportedProvidersForViewport(viewportBounds, modeKinds(vehicleMode)) : responseMeta?.unsupported ?? [])
      .filter(provider => !availableProviders.includes(provider)),
  [availableProviders, coverage, responseMeta?.unsupported, vehicleMode, viewportBounds]);
  // The brands known to run in the view that ScootRadar doesn't show yet, as the dock and the Filters list them greyed
  // after those: by the catalogs once they are in, and until then by the answer. Scooters' alone too.
  const notYetBrands = useMemo(() => vehicleMode === 'bike' || !viewportBounds
    ? []
    : (coverage ? coverage.notYetBrandsForViewport(viewportBounds, modeKinds(vehicleMode)) : responseMeta?.notYet ?? [])
      .filter(brand => !availableProviders.includes(brand.id) && !unsupportedProviders.includes(brand.id)),
  [availableProviders, coverage, responseMeta?.notYet, unsupportedProviders, vehicleMode, viewportBounds]);
  const [unsupportedInfo, setUnsupportedInfo] = useState<UnshownProvider | null>(null);
  const openUnsupportedInfo = (info: UnshownProvider) => {
    track(info.away ? (info.away.kind === 'departed' ? 'departed_open' : 'on_break_open')
      : info.notYet ? 'not_yet_open' : 'unsupported_open', { provider: info.provider });
    setUnsupportedInfo(info);
  };
  // Scooters chosen in a town of bikes alone, as Paris: the dock offers its bikes rather than saying there is no data.
  const bikesHere = useMemo(() => vehicleMode === 'scooter' && coverage !== null && viewportBounds !== null &&
    coverage.providersForViewport(viewportBounds, modeKinds('bike')).length > 0,
  [coverage, vehicleMode, viewportBounds]);
  // How many apps of the view Bikes alone leaves out, once the catalogs are in; null with Scooters or Both, and where no
  // app runs. Where it leaves out all of them, the town has no bikes rather than no data.
  const appsWithoutBikes = useMemo(() => {
    if (!bikeApps || !coverage || !viewportBounds) return null;
    const here = coverage.providersForViewport(viewportBounds, modeKinds('both'));
    return here.length ? here.filter(provider => !bikeApps.has(provider)).length : null;
  }, [bikeApps, coverage, viewportBounds]);
  const showBikes = () => { track('vehicles_filter', { result: 'bike' }); chooseSetting('vehicles'); setVehicleMode('bike'); };
  // The Filters sheet's lists of providers: with Scooters or Bikes chosen one, that type's ticks; with Both a group of
  // each (Desk [552], design A), the scooters' as with Scooters chosen, the bikes' of the apps with bikes in view, their
  // count whatever is ticked, and of the feeds of bikes alone.
  const providerGroups = useMemo<ProviderGroup[]>(() => {
    if (vehicleMode !== 'both') {
      const bikes = vehicleMode === 'bike';
      return [{ kind: bikes ? 'bike' : 'scooter', providers: availableProviders,
        counts: bikes ? viewportData.bikeCounts : viewportData.scooterCounts, enabled: bikes ? enabledBikeProviders : enabledProviders }];
    }
    const away = new Set(awayProviders.map(entry => entry.provider));
    const scooterProviders = viewportBounds
      ? [...new Set([...coverage ? coverage.providersForViewport(viewportBounds, modeKinds('scooter')) : responseMeta?.availableProviders ?? [],
        ...Object.keys(viewportData.scooterCounts)])].filter(provider => !away.has(provider))
      : Object.keys(PROVIDERS);
    const bikeProviders = viewportBounds
      ? [...new Set([...Object.keys(viewportData.bikeCounts), ...coverage ? coverage.bikeOnlyProvidersForViewport(viewportBounds) : []])]
      : [];
    return [
      { kind: 'scooter', providers: scooterProviders, counts: viewportData.scooterCounts, enabled: enabledProviders },
      { kind: 'bike', providers: bikeProviders, counts: viewportData.bikeCounts, enabled: enabledBikeProviders },
    ];
  }, [availableProviders, awayProviders, coverage, enabledBikeProviders, enabledProviders, responseMeta?.availableProviders,
    vehicleMode, viewportBounds, viewportData.bikeCounts, viewportData.scooterCounts]);
  // A provider here turned off, of either type with Both chosen: the dock's "All" is then not selected.
  const providersHidden = providerGroups.some(group => group.providers.some(provider => !group.enabled.has(provider)));
  // Bikes, or both, count as a filter: Reset puts the map back to scooters.
  const hasActiveFilters = vehicleMode !== 'scooter' || appliedRange > 0 || !parkingOn || providersHidden;

  // On the right side of the 180° line when the view crosses it.
  const viewportCenter = useMemo<[number, number] | null>(() => viewportBounds && boundsCenter(viewportBounds), [viewportBounds]);
  const nearbyCities = useMemo(
    () => searchExpanded && viewportCenter && cities ? nearestCities(cities, viewportCenter, SEARCH_CITY_COUNT) : [],
    [cities, searchExpanded, viewportCenter]
  );
  const searchCentre = useMemo(() => searchNear(viewportCenter, viewportZoom), [viewportCenter, viewportZoom]);

  // Who has scooters here whatever the filters hide. Data loaded for another
  // view says nothing about this one, so it names nobody as not sharing data.
  const providersHere = useMemo(() => answersQuery
    ? providersInView({ vehicles, clusters, viewport: viewportBounds, serverMinRange: scooterQuery?.minRange ?? 0 })
    : null,
  [answersQuery, clusters, scooterQuery?.minRange, vehicles, viewportBounds]);
  // The exception is the load that follows a move within the same area: what
  // was known just before holds until the answer, so that the notice and the
  // dashed chip do not leave and come back with every move of the map.
  const [answered, setAnswered] = useState<{ providers: ReadonlySet<string> | null; viewport: MapViewport | null }>(
    { providers: null, viewport: null }
  );
  if (answersQuery && (answered.providers !== providersHere || answered.viewport !== viewportBounds)) {
    setAnswered({ providers: providersHere, viewport: viewportBounds });
  }
  const loadingNearby = !answersQuery && loading === 'load' && !failure &&
    (scooterQuery?.minRange ?? 0) === 0 &&
    viewportBounds !== null && answered.viewport !== null && boundsIntersect(answered.viewport, viewportBounds);
  const loadedProviders = answersQuery ? providersHere : loadingNearby ? answered.providers : null;

  const unfilteredCount = useMemo(() => unfilteredCountInView({
    meta: responseMeta,
    vehicles,
    clusters,
    viewport: viewportBounds,
    serverMinRange: scooterQuery?.minRange ?? 0,
  }), [clusters, responseMeta, scooterQuery?.minRange, vehicles, viewportBounds]);
  const dockInput: DockInput = {
    count: viewportData.totalCount,
    lastSeenCount: lastSeenData.count,
    fadedCounts: lastSeenData.byProvider,
    lastSeenProviders,
    originInViewport: originInViewport(walkOrigin?.point ?? null, viewportBounds),
    nearest: nearestVehicle && {
      provider: nearestVehicle.vehicle.provider,
      distanceM: nearestVehicle.distanceM,
      place: walkOrigin?.place ?? null,
    },
    loading,
    failure,
    outOfDate,
    hasData,
    maintenance,
    meta: responseMeta,
    lastUpdated,
    now,
    clockOffsetMs,
    representedCount: representedVehicleCount,
    viewportProviders: availableProviders,
    unsupportedProviders,
    notYetBrands,
    awayProviders,
    viewportCenter,
    cities,
    bikesHere,
    scootersHere: (appsWithoutBikes ?? 0) > 0,
    // Until the catalogs are in, a town of bikes alone, as Paris, can't be told from one without data, nor with Bikes
    // chosen one whose apps rent scooters alone. With both chosen the closest cities are all that is waited for.
    catalogsComing: coverage === null && !coverageFailed && (vehicleMode !== 'both' || cities === null),
    parking: parkingOn,
    // Night bans are the scooters': with bikes alone the dock says none. An off season is that of what is chosen.
    curfews: vehicleMode === 'bike' ? [] : rules.curfews,
    seasonalPause: coverage ? (point, at, seasonOver) => coverage.seasonalPause(point, at, seasonOver, modeKinds(vehicleMode)) : undefined,
    providerCounts: viewportData.providerCounts,
    bikesInView: Object.values(viewportData.bikeCounts).reduce((total, count) => total + count, 0),
    providersInView: loadedProviders,
    enabledProviders: shownProviders,
    allProvidersOn: !providersHidden,
    minRange: appliedRange,
    vehicles: vehicleMode,
    unfilteredCount,
  };
  const dock = dockModel(dockInput);
  // Each greyed chip counted once a visit, when the dock first shows it past the city totals.
  const unsupportedShown = dock.kind === 'summary' && !searchExpanded ? greyedChipViews(dock.chips, viewportZoom).join(',') : '';
  const unsupportedCounted = useRef(new Set<string>());
  useEffect(() => {
    for (const shown of unsupportedShown ? unsupportedShown.split(',') : []) {
      if (unsupportedCounted.current.has(shown)) continue;
      unsupportedCounted.current.add(shown);
      const [event, provider] = shown.split(':') as ['not_yet_view' | 'unsupported_view' | 'departed_view' | 'on_break_view', string];
      track(event, { provider });
    }
  }, [unsupportedShown]);

  // Each time the map shows bikes alone over a town, chosen or as it opens, with how many of the town's apps that hides:
  // once the answer is in, past the city totals.
  const bikesAloneHides = answersQuery && viewportZoom > CITY_OVERVIEW_MAX_ZOOM ? appsWithoutBikes : null;
  const bikesAloneCounted = useRef(false);
  useEffect(() => {
    if (vehicleMode !== 'bike') bikesAloneCounted.current = false;
    else if (bikesAloneHides !== null && !bikesAloneCounted.current) {
      bikesAloneCounted.current = true;
      track('bikes_only_view', { count: bikesAloneHides });
    }
  }, [bikesAloneHides, vehicleMode]);

  const openPanel = (panel: 'filters' | 'settings') => {
    track(panel === 'filters' ? 'filters_open' : 'settings_open');
    selectionFeedback();
    setSearchExpanded(false);
    setActivePanel(panel);
    setPanelOpen(true);
  };

  const openSearch = () => {
    track('search_open');
    // Commit within the tap so mobile Safari can focus the newly mounted input.
    flushSync(() => setSearchExpanded(true));
  };

  // A "Closest cities" chip chooses the city as the place, like its chip in the
  // search: walking times then start there, not at the place without scooter data.
  const handleCitySelect = (city: NearbyCoveredCity) => choosePlace(placeForCity(city, locale, region));

  const closeCard = () => {
    if (selectedVehicle) track('vehicle_dismiss');
    clearSelection();
  };

  // Directions on the open card: the way is drawn from where walking times start,
  // or from your location once it has come.
  const walkTarget = selectedVehicle?.vehicle ?? selectedParking?.parking ?? selectedStation?.station ?? null;
  const cardWalk: CardWalk = {
    view: walk.view,
    tooFar: walkOrigin !== null && walkTarget !== null &&
      haversineM(walkOrigin.point[0], walkOrigin.point[1], walkTarget.lat, walkTarget.lng) > WALK_ROUTE_MAX_M,
    onStart: () => {
      const pin: WalkPin | null = selectedVehicle
        ? { vehicle: selectedVehicle.vehicle }
        : selectedParking ? { parking: selectedParking.parking }
          : selectedStation ? { station: selectedStation.station } : null;
      if (!pin) return;
      const target = 'vehicle' in pin ? pin.vehicle : 'parking' in pin ? pin.parking : pin.station;
      setWalkPin(pin);
      setWalkMissedThrough(null);
      walk.start({
        key: 'vehicle' in pin ? `vehicle:${vehicleKey(pin.vehicle)}`
          : 'parking' in pin ? `parking:${pin.parking.id}` : `station:${pin.station.id}`,
        point: [target.lat, target.lng],
      });
      if (!walkOrigin && !locating) {
        track('locate');
        startLocating(false);
      }
    },
    onHide: endWalk,
  };

  // What is walked to stays on the map while the walk holds it, as its card does;
  // a scooter gone is drawn as where it was.
  const mapStations = useMemo(() => {
    const walked = walkHolds ? selectedStation?.station : undefined;
    if (!walked || visibleStations.some(station => station.id === walked.id)) return visibleStations;
    return [...visibleStations, walked];
  }, [selectedStation, visibleStations, walkHolds]);
  // A bike docked at a station whose sign is drawn is counted on the sign, not drawn itself, but for the one whose
  // card is open.
  const mapVehicles = useMemo(() => {
    const walked = walkHolds ? selectedVehicle?.vehicle : undefined;
    const drawnStations = new Set(mapStations.map(station => station.id));
    const visible = drawnStations.size === 0 ? viewportData.visibleVehicles : viewportData.visibleVehicles.filter(vehicle =>
      !vehicle.station_id || !drawnStations.has(vehicle.station_id) || vehicleKey(vehicle) === selectedVehicleKey);
    if (!walked) return visible;
    const key = vehicleKey(walked);
    return visible.some(vehicle => vehicleKey(vehicle) === key) ? visible : [...visible, walked];
  }, [mapStations, selectedVehicle, selectedVehicleKey, viewportData.visibleVehicles, walkHolds]);
  const mapParking = useMemo(() => {
    const walked = walkHolds ? selectedParking?.parking : undefined;
    if (!walked || visibleParking.some(location => location.id === walked.id)) return visibleParking;
    return [...visibleParking, walked];
  }, [selectedParking, visibleParking, walkHolds]);

  // The marker of the selection: the card in the dock hands the focus back to it when it closes.
  const selectionAnchor = useCallback(
    () => markerLookupRef.current?.(selectedVehicleKey, selectedParkingId, selectedStationId) ?? null,
    [selectedParkingId, selectedStationId, selectedVehicleKey]
  );

  // On a desktop the card of the selection opens beside its marker; the dock keeps the count.
  const popover: MapPopover | null = !desktop
    ? null
    : selectedVehicle
      ? {
          label: t(vehicleNameKey(selectedVehicle.vehicle), {
            name: PROVIDERS[selectedVehicle.vehicle.provider]?.name ?? selectedVehicle.vehicle.provider,
          }),
          content: (
            <ScooterCard
              key={selectedVehicle.choice}
              selection={selectedVehicle}
              onClose={closeCard}
              onLocate={handleLocateFromCard}
              locating={locating}
              walk={cardWalk}
            />
          ),
        }
      : selectedParking
        ? {
            label: t('bay.title', {
              name: PROVIDERS[selectedParking.parking.provider]?.name ?? selectedParking.parking.provider,
            }),
            content: <ParkingCard key={selectedParking.parking.id} selection={selectedParking} onClose={closeCard} walk={cardWalk} />,
          }
        : selectedStation
          ? {
              label: t(stationLabelKey(selectedStation.station), {
                name: PROVIDERS[selectedStation.station.provider]?.name ?? selectedStation.station.provider,
              }),
              content: <StationCard key={selectedStation.station.id} selection={selectedStation} onClose={closeCard} walk={cardWalk} />,
            }
          : null;

  // The keys listed in the corner of the desktop layout. Of them the phone's has Escape: a desktop zoomed in to 200 %
  // is laid out as a phone, with its keyboard.
  const handleShortcut = useEffectEvent((event: KeyboardEvent) => {
    // A sheet is a modal dialog: it closes itself with Escape and keeps the other keys from the map.
    if (panelOpen || locationHelpOpen || unsupportedInfo) return;
    const shortcut = shortcutFor(event);
    if (!shortcut || (!desktop && shortcut !== 'close')) return;
    if (searchExpanded) {
      // The open search has the keyboard; Escape closes it wherever the focus is.
      if (shortcut === 'close') {
        event.preventDefault();
        track('search_close');
        setSearchExpanded(false);
      }
      return;
    }
    switch (shortcut) {
      case 'search':
        // Keeps the "/" out of the field that opens.
        event.preventDefault();
        openSearch();
        break;
      case 'locate':
        if (!locating && !event.repeat) handleLocateMe();
        break;
      case 'zoomIn':
      case 'zoomOut': {
        const direction = shortcut === 'zoomIn' ? 1 : -1;
        track('map_zoom', { direction: direction > 0 ? 'in' : 'out' });
        setZoomStep(current => ({ direction, version: current.version + 1 }));
        break;
      }
      case 'close':
        if ((selectedVehicle || selectedParking || selectedStation) && !creditsOpen()) closeCard();
        break;
    }
  });
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => handleShortcut(event);
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, []);

  // A chip of the dock or a row of the desktop legend: the chosen mode's ticks, or with Both both types' together,
  // judged by the providers on in either (Desk [552]): alone or with all the others, or itself off in both, or on in
  // both, the others left as each type has them.
  const handleQuickProviderToggle = (provider: string) => {
    track('provider_filter', { provider, source: 'quick' });
    const current = shownProviders;
    const turnsOff = current.has(provider);
    const next = (ticked: ReadonlySet<string>) => {
      if (current.size === 1 && turnsOff) return new Set(Object.keys(PROVIDERS));
      if (!providersHidden && availableProviders.every(key => current.has(key))) return new Set([provider]);
      const toggled = new Set(ticked);
      if (turnsOff) toggled.delete(provider);
      else toggled.add(provider);
      return toggled;
    };
    if (vehicleMode !== 'bike') setEnabledProviders(next(enabledProviders));
    if (vehicleMode !== 'scooter') setEnabledBikeProviders(next(enabledBikeProviders));
  };

  return (
    // The stylesheet reads the appearance and the map style from here. Automatic
    // is left to it, so the system's appearance applies before any script runs.
    // A chosen Light or Dark is put here by a script of the layout before the
    // first paint, ahead of what this page knows when it starts: not a mismatch.
    <main
      className="app-shell"
      data-theme={theme}
      data-map={mapStyle}
      data-searching={searchExpanded}
      suppressHydrationWarning
    >
      {/* Safari offers the iPhone app above the map, to open on the place of the link. */}
      <SmartAppBanner page={MAP_PATH} />
      {/* One colour per system appearance; a chosen appearance holds in both. */}
      <meta
        name="theme-color"
        media="(prefers-color-scheme: light)"
        content={theme === 'dark' ? THEME_COLOR.dark : THEME_COLOR.light}
      />
      <meta
        name="theme-color"
        media="(prefers-color-scheme: dark)"
        content={theme === 'light' ? THEME_COLOR.light : THEME_COLOR.dark}
      />
      <h1 className="sr-only">{SITE_NAME}</h1>
      {/* In the order of the layout, which is the order of the Tab key: the search
          bar, what went wrong, the dock, the buttons of the corner, and only then
          the map with its markers, which can be many: 412 stops in Zürich lay
          before "Near me". All but the map are placed by the stylesheet. */}
      <SearchIsland
        place={searchedPlace}
        // Decided by the place, as in the iOS app: the map may since have been moved elsewhere.
        // With Scooters chosen, a town of bikes alone, as Paris, is told no scooters near it.
        placeHasData={searchedPlace?.covered !== false && (vehicleMode !== 'scooter' || !searchedPlace || !coverage ||
          coverage.isPointCovered(searchedPlace.lat, searchedPlace.lng, modeKinds(vehicleMode)))}
        locating={locating}
        expanded={searchExpanded}
        hasActiveFilters={hasActiveFilters}
        vehicles={vehicleMode}
        recentPlace={recent}
        nearbyCities={nearbyCities}
        near={searchCentre}
        onExpandedChange={expanded => { track(expanded ? 'search_open' : 'search_close'); setSearchExpanded(expanded); }}
        onSelect={handlePlaceSelect}
        onSelectRecent={place => { track('search_select', { result: 'recent' }); choosePlace(place); }}
        onForgetRecent={() => { track('search_forget'); recentPlace.forget(); }}
        onClear={() => { track('search_clear'); setSearchedPlace(null); }}
        onLocate={handleLocateMe}
        onShowFilters={() => openPanel('filters')}
        onShowSettings={() => openPanel('settings')}
      />

      <MapNotices
        loadFailure={failureSurface({ failure, hasData, outOfDate }) === 'banner' ? failure : null}
        loading={loading !== null}
        locationError={locating || locationNoticeDismissed ? null : locationError}
        paused={paused}
        maintenance={maintenanceNotice({ maintenance, hasData, lastUpdated, now })}
        hidden={searchExpanded}
        vehicles={vehicleMode}
        onRetryLoad={retryLoad}
        onRetryLocate={handleLocateMe}
        onSeeHow={() => setLocationHelpOpen(true)}
        // Searching is the answer to the card, as in the iOS app: it does not come back with the place.
        onSearchPlace={() => { setLocationNoticeDismissed(true); openSearch(); }}
        onDismissLocation={() => { setLocationNoticeDismissed(true); focusSearchBar(); }}
      >
        {PLAY_TEST_ON && <PlayTestChip />}
      </MapNotices>

      <BottomSheet
        dock={dock}
        issue={dockIssue(dockInput)}
        selectedVehicle={selectedVehicle}
        selectedParking={selectedParking}
        selectedStation={selectedStation}
        desktop={desktop}
        selectionAnchor={selectionAnchor}
        hidden={searchExpanded}
        onShowAllProviders={handleShowAllProviders}
        onProviderToggle={handleQuickProviderToggle}
        onUnsupportedInfo={openUnsupportedInfo}
        onClearSelection={closeCard}
        // "Show all", a closest city and "Show bikes" leave with their card.
        onResetFilters={() => { resetFilters(true); focusSearchBar(); }}
        onEditFilters={() => openPanel('filters')}
        onRetry={retryLoad}
        onCitySelect={city => { handleCitySelect(city); focusSearchBar(); }}
        onShowBikes={() => { showBikes(); focusSearchBar(); }}
        onSelectNearest={() => { if (nearestVehicle) selectVehicle(nearestVehicle.vehicle); }}
        onLocate={handleLocateFromCard}
        locating={locating}
        walk={cardWalk}
        vehicles={vehicleMode}
      />

      {/* One row in the corner of a desktop; on a phone each of the two places itself. */}
      <div className="map-corner">
        <MapControls
          locating={locating}
          locatedOnce={locatedOnce}
          hidden={searchExpanded}
          onLocateMe={handleLocateMe}
        />

        <MapCredits />

        {!searchExpanded && <ZoneLegend state={zoneData.state} zones={mapZones} rules={ruleZones}
          held={cityZonesHeld || zoneData.near?.some(provider => shownProviders.has(provider))} view={viewportBounds ?? undefined} />}
      </div>

      <MapWrapper
        parking={mapParking}
        zones={mapZones}
        ruleZones={drawnRuleZones}
        vehicles={mapVehicles}
        clusters={mapClusters}
        clustered={responseMeta?.mode === 'clusters'}
        lastSeenVehicles={lastSeenData.visibleVehicles}
        lastSeenClusters={lastSeenData.visibleClusters}
        lastSeenProviders={lastSeenProviders}
        origin={initialCenter}
        initialZoom={initialZoom}
        distanceOrigin={lightsOrigin(walkOrigin?.point ?? null, viewportBounds)}
        userLocation={userLocation}
        headingEnabled={headingPermission === 'granted' && locationError !== 'denied'}
        focusLocation={focusRequest.location}
        focusZoom={focusRequest.zoom}
        focusVersion={focusRequest.version}
        destination={destination}
        onViewportChange={handleViewportChange}
        selectedVehicleKey={selectedVehicleKey}
        onVehicleSelect={selectVehicle}
        selectedParkingId={selectedParkingId}
        onParkingSelect={selectParking}
        stations={mapStations}
        selectedStationId={selectedStationId}
        onStationSelect={selectStation}
        // A stray tap on the map does not take the way away: the card closes it.
        onMapClick={walkOnMap ? undefined : closeCard}
        walk={walk.view}
        revealAboveDock={!desktop}
        hoverTips={desktop}
        popover={popover}
        zoomStep={zoomStep}
        markerLookupRef={markerLookupRef}
        theme={theme}
        mapStyle={mapStyle}
        vehicleMode={vehicleMode}
      />

      {desktop && <KeyHints />}

      <ControlSheet
        open={panelOpen}
        panel={activePanel}
        onClose={() => { track('panel_close'); setPanelOpen(false); }}
        minRange={rangeMinimum}
        vehicles={vehicleMode}
        batteryRanges={batteryRanges}
        enabledProviders={enabledProviders}
        providerGroups={providerGroups}
        downProviders={providerHealth({
          meta: responseMeta,
          viewportProviders: availableProviders,
          inView: loadedProviders,
        }).down}
        unsupportedProviders={unsupportedProviders}
        notYetBrands={notYetBrands}
        awayProviders={awayProviders}
        onUnsupportedInfo={openUnsupportedInfo}
        hasActiveFilters={hasActiveFilters}
        // While the answer for a new view or minimum is on its way there is no count to promise.
        showCount={loading === 'load' ? null : viewportData.totalCount}
        theme={theme}
        mapStyle={mapStyle}
        zones={zonesOn}
        parking={parkingOn}
        onMinRangeChange={next => { chooseSetting('minRange'); setMinRange(next); }}
        onVehiclesChange={next => { track('vehicles_filter', { result: next }); chooseSetting('vehicles'); setVehicleMode(next); }}
        onProviderToggle={handleProviderToggle}
        onResetFilters={() => resetFilters()}
        onThemeChange={next => { track('map_style', { style: next }); chooseSetting('theme'); setTheme(next); }}
        onMapStyleChange={next => { track('map_style', { style: next }); chooseSetting('map'); setMapStyle(next); }}
        onZonesChange={next => { track('zones_toggle', { enabled: next }); chooseSetting('zones'); setZonesOn(next); }}
        onParkingChange={next => { track('parking_filter', { result: next ? 'enabled' : 'disabled' }); chooseSetting('parking'); setParkingOn(next); }}
      />

      <LocationHelpSheet open={locationHelpOpen} onClose={() => setLocationHelpOpen(false)} />
      <UnsupportedProviderSheet provider={unsupportedInfo} onClose={() => setUnsupportedInfo(null)} />
    </main>
  );
}
