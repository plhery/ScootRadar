import {
  fetchedStatusObservedAt, isAbandonedStatus, isEmptyUndatedStatus, isLeftoverStatus, statusObservedAt, validateDiscovery, validateRegistry, validateStations, validateTypes, validateVehicleStatus,
} from './feedValidation';
import { STANDS_STILL_MAX_AGE_MS, VEHICLE_MAX_AGE_MS } from './dataFreshness';
import { PRICES_BEFORE_TAX } from '@/generated/countries';
import {
  coverageForRegionNames,
  coverageIntersects,
  HOPP_SWISS_TOWNS,
  knownSystemCoverage,
  LEFT_OUT_SWISS_SYSTEMS,
  PUBLIBIKE_FREE_FLOATING_COVERAGE,
  PUBLIBIKE_STATION_COVERAGE,
  standbyNationalFeed,
  SWISS_MOBILITY_BOUNDS,
} from '@/lib/feedCoverage';
import { boundsContainPoint, boundsIntersection, haversineM } from '@/lib/geo';
import { listedPricing } from '@/lib/listedPrices';
import { COUNTRY_SOURCES, REGIONAL_BIKE_SYSTEMS, REGIONAL_SCOOTER_SYSTEMS, feedBase, isAppMapSystem, regionalSource, serviceAreas, type RegionalScooterSystem, type ScooterCountry } from '@/lib/regionalScooterSystems';
import { passesMinimums } from '@/lib/range';
import { addBatteryRanges, batteryFullRange } from '@/lib/batteryFullRanges';
import { skippedSources, type FeedSourceStatus, type ScooterSource } from '@/lib/scooterSources';
import { SERVICE_CLIENT, SERVICE_CONTACT, SERVICE_USER_AGENT } from '@/lib/serviceIdentity';
import { feedPaused } from '@/lib/seasonalPauses';
import { gbfsVehicleKind, isElectricScooter, type GbfsVehicleType } from '@/lib/scooterTypes';
import { isBike, wantsKind, type VehicleKind } from '@/lib/vehicleKinds';
import { stationPlaces, withFreeDocks, type StationInformation, type StationPlace, type StationStatus } from '@/lib/bikeStations';
import {
  DOCKED_BIKE_TYPE, DOCKED_BIKE_TYPES, STATION_MAX_SCOOTERS, dockedStatusTime, dockedVehicles, validateDockedStations, withStringIds, withoutStations,
  type DockedStationInformation, type DockedStationStatus,
} from '@/lib/dockedBikes';
import { bikePointStations, bikePointTime, validateBikePoints } from '@/lib/tflBikePoint';
import { dockGroupStations, validateDockGroups } from '@/lib/urbanSharingDockGroups';
import { validateVcubStations, vcubStations, vcubTime } from '@/lib/bordeauxVcub';
import { CROW_IDLE_PHASE, CROW_TYPES, crowBikes, validateCrowVehicles } from '@/lib/crowVehicles';
import { STADTRAD_TYPES, stadtradStations, stadtradTime, validateStadtradStations } from '@/lib/stadtradStations';
import { VELOSPOT_BIKE_TYPES, validateVelospotStations, velospotStations } from '@/lib/velospotStations';
import { NsOvFietsClient, NsOvFietsEmptyError, withOvEbikes, type NsOvFietsReading } from '@/lib/nsOvFiets';
import { systemServesPoint } from '@/lib/townOutlines';
import type { MapBounds, Vehicle } from '@/lib/types';
import { legacyRentalLink, normalizeRentalUris } from '@/lib/rentalLinks';
import type { RentalUris } from '@/generated/scooterApi';
import { ClientCredentialsToken, type UpstreamAuth } from '@/lib/clientCredentialsToken';
import { upstreamJsonCache, UpstreamHttpError, type CachedJson } from '@/lib/upstreamJsonCache';
import { GCOO_US_AREAS_URL, type GcooZoneSource } from '@/lib/gcooZones';
import type { ZoneSource } from '@/lib/zoneFeeds';
import {
  providerKeyForSystemId,
  type ProviderKey,
} from '@/generated/providers';

const NATIONAL_V23_REGISTRY_URL = 'https://sharedmobility.ch/v2/gbfs';
const SPATIAL_IDENTIFY_URL = 'https://api.sharedmobility.ch/v1/sharedmobility/identify';
const PUBLIBIKE_FREE_FLOATING_URL =
  'https://velospot.info/customer/public/api/pbvsng/freeFloating';
// Also the discoveryUrl of PubliBike's station bikes in Switzerland's catalog (velospotStations), asked for as here, so
// that one request serves both.
const PUBLIBIKE_STATIONS_URL = 'https://velospot.info/customer/public/api/pbvsng/stations';
const PUBLIBIKE_ESCOOTER_TYPE = 5;

const STATUS_REVALIDATE_SECONDS = 30;
const METADATA_REVALIDATE_SECONDS = 3600;
// Hamburg reads StadtRAD's own system every five minutes ("Alle 5 Minuten", its dataset's record): asking more often gives
// nothing new.
const STADTRAD_REVALIDATE_SECONDS = 120;
const STATUS_STALE_IF_ERROR_SECONDS = VEHICLE_MAX_AGE_MS / 1000;
const METADATA_STALE_IF_ERROR_SECONDS = 86400;
const FETCH_TIMEOUT_MS = 15_000;

type AvailabilityFlag = boolean | 0 | 1;

interface RawVehicle {
  lat?: number;
  lon?: number;
  lng?: number;
  current_fuel_percent?: number;
  current_range_meters?: number;
  hopp_battery_level?: number;
  hopp_deeplink?: string;
  bike_id?: string;
  vehicle_id?: string;
  vehicle_type_id?: string;
  pricing_plan_id?: string;
  id?: string;
  /** GBFS 2.1 and later: the station a vehicle is docked at, where its feed lists those too. */
  station_id?: string;
  is_reserved?: AvailabilityFlag;
  is_disabled?: AvailabilityFlag;
  rental_uris?: { ios?: string; android?: string; web?: string };
}

interface PubliBikeFreeFloatingVehicle {
  id?: string;
  latitude?: number;
  longitude?: number;
  type?: number;
}

interface PubliBikeStation {
  id?: string;
  latitude?: number;
  longitude?: number;
  out_of_service?: boolean;
  available_vehicles?: { count?: number; type?: number }[];
}

interface VehicleType extends GbfsVehicleType {
  default_pricing_plan_id?: string;
  max_range_meters?: number;
  /** 'roundtrip_station': returned to the station it was taken from, as carvelo's cargo bikes. */
  return_constraint?: string;
}

// No standing scooter goes this far on a charge. ATOM Mobility gives each scooter its type's
// maximum range scaled by its charge, and Elerent sets that maximum to 1,000 km: its range is
// only the charge, so it is shown as one.
const MAX_SCOOTER_RANGE_M = 200_000;

interface StatusFeed {
  last_updated?: number | string;
  data?: {
    bikes?: RawVehicle[];
    vehicles?: RawVehicle[];
  };
}

interface VehicleTypesFeed {
  data?: {
    vehicle_types?: VehicleType[];
  };
}

interface StationInformationFeed {
  data?: {
    stations?: { station_id?: string; lat?: number; lon?: number; rental_uris?: RawVehicle['rental_uris'] }[];
  };
}

interface StationStatusFeed {
  last_updated?: number | string;
  data?: {
    stations?: {
      station_id?: string;
      is_installed?: AvailabilityFlag;
      is_renting?: AvailabilityFlag;
      vehicle_types_available?: { vehicle_type_id?: string; count?: number }[];
    }[];
  };
}

interface PerMinutePrice {
  end?: number;
  start?: number;
  rate?: number;
  interval?: number;
}

interface PricingPlan {
  plan_id?: string;
  name?: string | Array<{ language: string; text: string }>;
  currency?: string;
  // GBFS says a number; Lyft writes "1.00".
  price?: number | string;
  description?: string | Array<{ language: string; text: string }>;
  per_min_pricing?: PerMinutePrice[];
  per_km_pricing?: unknown[];
  // GBFS says boolean; Bike Share Toronto, SoBi Hamilton and others write 1 and 0.
  is_taxable?: boolean | number;
  // Hopp currently publishes this singular key instead of the GBFS key above.
  per_min_price?: PerMinutePrice[];
}

interface PricingPlansFeed {
  ttl?: number;
  data?: {
    plans?: PricingPlan[];
    pricing_plans?: PricingPlan[];
  };
}

type VehiclePricing = NonNullable<Vehicle['pricing']>;

interface PlanPrices {
  /** The price of each plan the app can show. */
  pricing: ReadonlyMap<string, VehiclePricing>;
  /** Every plan the feed lists, priced or not. */
  listed: ReadonlySet<string>;
  /** The name of each priced plan that gives one, in English where it is translated. */
  names: ReadonlyMap<string, string>;
}

interface PlanOptions {
  authenticated?: boolean;
  source: string;
  country: string;
  wholeUnitPrice?: boolean;
}

interface PricingPlans extends PlanPrices {
  /** Where the plans came from, to fetch them again; absent when the feed has none or they failed. */
  from?: { url: string; options: PlanOptions; fetchedAt: number; ttlSeconds: number };
}

const NO_PLANS: PricingPlans = { pricing: new Map(), listed: new Set(), names: new Map() };

interface RegistryFeed {
  systems?: Array<{
    id: string;
    url: string;
  }>;
}

interface DiscoveryFeedEntry {
  name: string;
  url: string;
}

interface DiscoveryFeed {
  data?: {
    feeds?: DiscoveryFeedEntry[];
    [language: string]: unknown;
  };
}

interface SystemRegionsFeed {
  data?: {
    regions?: Array<{
      name?: string;
    }>;
  };
}

interface SpatialFeature {
  properties?: {
    provider?: {
      id?: string;
    };
  };
}

type SpatialResponse = SpatialFeature[] | {
  geoJsonSearchInformations?: SpatialFeature[];
};

export interface FeedQuery {
  /** Legacy distance origin. New clients calculate distance locally. */
  origin?: [number, number] | null;
  bounds: MapBounds;
  minBattery: number;
  /**
   * In metres: only the scooters that can go at least as far, by their range, or else by their battery
   * times their app's full battery range (range.ts, batteryFullRanges.ts). 0 or absent for any, as before
   * it existed. The clients send it alone; minBattery, judged by the battery alone, is only the older
   * apps'. Given both, the scooters pass both.
   */
  minRange?: number;
  providers?: Set<string>;
  /**
   * The kinds of vehicle asked for (vehicleKinds.ts): scooters alone where absent, as every request before bikes.
   * The range and battery minimums judge scooters alone: a bike rides without a charge.
   */
  vehicleKinds?: ReadonlySet<VehicleKind>;
  outsideCoverage?: boolean;
}

export type { FeedSourceStatus, ScooterSource } from '@/lib/scooterSources';

export interface ScooterFetchMetadata {
  expiresAt?: string;
  partial: boolean;
  stale: boolean;
  failedSources: string[];
  sources: Record<ScooterSource, FeedSourceStatus>;
}

export interface ScooterFetchResult {
  vehicles: Vehicle[];
  meta: ScooterFetchMetadata;
  /** The answer's batteryRanges (batteryFullRanges.ts); none when empty. */
  batteryRanges?: Record<string, number>;
}

export interface SourceVehicles {
  reads?: import('./scooterSnapshots').PositionReads;
  observedAt?: number;
  vehicles: Vehicle[];
  stale: boolean;
  skipped?: boolean;
  /** The operator says the feed's season is over, as Whoosh does for a region closed for the winter. */
  seasonOver?: boolean;
  failedSources?: string[];
  /** The ids of the vehicles the feed put far from its system, which the cache holds a while (strayHold.ts). */
  strayIds?: string[];
  /**
   * The kinds the collection asked its source for, when not every kind: a Lime group's sweep asks for e-bikes only
   * while someone views the group with bikes (LimeBikeViews in server/limeApp.ts).
   */
  kinds?: VehicleKind[];
  /** Of a feed that docks its bikes (RegionalScooterSystem.bikeStations), its stations, where it could read them. */
  stations?: StationPlace[];
  /** The places to end a ride, where the reply that lists the scooters lists them too, as LUUP's does its ports. */
  parking?: import('./parking').ParkingSnapshot;
}

export interface CollectableScooterFeed {
  id: string;
  source: keyof ScooterFetchMetadata['sources'];
  provider: ProviderKey;
  coverage: MapBounds[];
  collect: () => Promise<SourceVehicles>;
  host: string;
  /** Node collectors may scan idle areas less often under an upstream request quota. */
  idleIntervalMs?: number;
  /** How long past that interval it may go without a collection before it expires, when not ten minutes (ownIdleExpiries). */
  idleGraceMs?: number;
  /** How long a request keeps it watched, when not the cache's (FeedScheduler). */
  watchMs?: number;
  /** How long after a collection started a request or its watch starts the next, when not the cache's minute (FeedScheduler). */
  activeIntervalMs?: number;
  /** How long after a collection started a view of groups of scooters starts the next, when not as often as a street's (FeedScheduler). */
  wideIntervalMs?: number;
  /** An app-map sweep whose client spaces every request to its host (FeedScheduler). */
  paced?: boolean;
  /** Independent Node scheduler slots for an account whose client enforces its own pace. */
  concurrencyKey?: string;
  /** Its client keeps turns for an idle sweep, which has a slot of its own and goes to the feed nearest its expiry (FeedScheduler). */
  keepsIdleTurns?: boolean;
  /** Where in its idle interval it is collected, when not where its id puts it (FeedScheduler). */
  idlePhase?: number;
  /** If a collection started then is of its town's night, when the night ends (FeedScheduler). */
  nightEnds?: (time: number) => number | undefined;
  /** A shorter idle interval while it holds, and where in it the feed is collected (FeedScheduler). */
  idleSooner?: () => { intervalMs: number; phase: number } | undefined;
  /** The latest its next idle collection may start, asked as one ends, when before its turn (FeedScheduler). */
  dueBy?: (time: number) => number | undefined;
  /** When its client has the requests its next collection takes to spare, by whether someone looks at it and what shows (FeedScheduler). */
  startsAt?: (now: number, view: { startedAt?: number; looked: boolean; shown: boolean }) => number;
  /** Its GBFS documents, or GCOO's area file, for the zones the map draws when asked (zoneFeeds.ts). */
  zoneSource?: ZoneSource;
  /**
   * The worker it is collected through, as the Ryde bridge's on a Mac: while that has stopped asking
   * for jobs, one report of its silence stands for its feeds' expiries (scooter-cache.ts).
   */
  worker?: { silentSince(now?: number): number | undefined };
  /**
   * How old its last positions may be to stand faded, when not until it is due again while nobody
   * looks (lastSeenMaxAgeMs in server/scooter-cache.ts): Ryde's, whose groups wait hours for a scan, and that of a
   * feed whose file stands still (standsStill).
   */
  lastSeenMaxAgeMs?: number;
  /** Its file stands still for hours at a time and comes back by itself (RegionalScooterSystem.standsStill). */
  standsStill?: true;
}

// The persistent collector refreshes each system independently. A failing
// operator must not discard another city's last successful snapshot.
export async function discoverCollectableFeeds(): Promise<CollectableScooterFeed[]> {
  const registry = await fetchJson<RegistryFeed>(NATIONAL_V23_REGISTRY_URL, {
    validate: validateRegistry,
    authenticated: true, revalidate: METADATA_REVALIDATE_SECONDS,
  });
  return [...nationalCollectableFeeds(registry.data.systems ?? []), ...independentCollectableFeeds()];
}

/**
 * The national feeds of the systems the cache held before a restart, for it to collect until the
 * registry answers: each at the address the registry gives a system,
 * https://sharedmobility.ch/v2/gbfs/<id>/gbfs. sharedmobility.ch refused HTTPS from 02:13 UTC on
 * 31 October 2026, and the cache, restarted by deploys at 02:20, 02:47 and 03:04, collected none of
 * its 15 Swiss feeds, not even the 8 read from Bolt's, Voi's and Dott's rider maps.
 */
export function listedNationalFeeds(systemIds: readonly string[]): CollectableScooterFeed[] {
  return nationalCollectableFeeds(systemIds.map(id => ({ id, url: `${NATIONAL_V23_REGISTRY_URL}/${id}/gbfs` })));
}

function nationalCollectableFeeds(entries: NonNullable<RegistryFeed['systems']>): CollectableScooterFeed[] {
  return entries.flatMap(entry => {
    const system = registrySystem(entry.id, entry.url);
    return system ? [nationalCollectableFeed(system)] : [];
  });
}

function nationalCollectableFeed(system: NationalSystem): CollectableScooterFeed {
  const query: FeedQuery = { bounds: SWISS_MOBILITY_BOUNDS, minBattery: 0 };
  return {
    id: `national:${system.id}`,
    host: new URL(system.discoveryUrl).hostname,
    source: 'national',
    provider: system.provider,
    coverage: knownSystemCoverage(system.id) ?? [SWISS_MOBILITY_BOUNDS],
    collect: () => fetchSystemVehicles(system, query),
    zoneSource: { discoveryUrl: system.discoveryUrl, baseUrl: system.baseUrl, authenticated: system.authenticated },
  };
}

// GCOO's American towns share its area file, each with the zones that reach into it (gcooZones.ts).
const GCOO_US_ZONES: GcooZoneSource = {
  gcooAreasUrl: GCOO_US_AREAS_URL,
  towns: REGIONAL_SCOOTER_SYSTEMS.filter(system => system.gcooAppMap && system.country === 'US')
    .map(system => ({ feedId: `${regionalSource(system)}:${system.id}`, center: system.center, bounds: system.bounds })),
};

export function independentCollectableFeeds(): CollectableScooterFeed[] {
  const query: FeedQuery = { bounds: SWISS_MOBILITY_BOUNDS, minBattery: 0 };
  return [
    ...OPERATOR_SWISS_SYSTEMS.map(system => nationalCollectableFeed(system)),
    ...HOPP_SWISS_TOWNS.map(town => ({
      id: `hopp:${town.id}`, host: new URL(town.discoveryUrl).hostname, source: 'hopp' as const, provider: 'hopp' as const,
      coverage: [town.coverage],
      collect: () => fetchHoppTownVehicles(town, query),
      zoneSource: { discoveryUrl: town.discoveryUrl, baseUrl: new URL('.', town.discoveryUrl).toString() },
    })),
    { id: 'publibike', host: new URL(PUBLIBIKE_FREE_FLOATING_URL).hostname, source: 'publibike', provider: 'publibike',
      coverage: [PUBLIBIKE_FREE_FLOATING_COVERAGE],
      collect: () => fetchPubliBikeFreeFloatingVehicles(query) },
    { id: 'publibike-stations', host: new URL(PUBLIBIKE_STATIONS_URL).hostname, source: 'publibike', provider: 'publibike',
      coverage: PUBLIBIKE_STATION_COVERAGE,
      collect: () => fetchPubliBikeStationVehicles(query) },
    ...REGIONAL_SCOOTER_SYSTEMS.map(system => ({
      host: new URL(system.discoveryUrl).hostname,
      id: `${regionalSource(system)}:${system.id}`, source: regionalSource(system), provider: system.provider,
      coverage: serviceAreas(system).map(area => area.bounds),
      collect: () => fetchRegionalSystemVehicles(system, { bounds: system.bounds, minBattery: 0 }),
      ...(!isAppMapSystem(system) ? {
        zoneSource: { discoveryUrl: system.discoveryUrl, baseUrl: feedBase(system) },
      } : system.gcooAppMap && system.country === 'US' ? { zoneSource: GCOO_US_ZONES } : {}),
    })),
    ...REGIONAL_BIKE_SYSTEMS.map(system => bikeCollectableFeed(system)),
  ];
}

/** The feed of a system of bikes alone (bikesOnly). Its zones are its bikes', and not a scooter rider's to follow. */
export function bikeCollectableFeed(system: RegionalScooterSystem): CollectableScooterFeed {
  return {
    host: new URL(system.discoveryUrl).hostname,
    id: `${regionalSource(system)}:${system.id}`, source: regionalSource(system), provider: system.provider,
    coverage: serviceAreas(system).map(area => area.bounds),
    collect: () => fetchRegionalSystemVehicles(system, { bounds: system.bounds, minBattery: 0 }),
    ...(system.standsStill ? { standsStill: true, lastSeenMaxAgeMs: STANDS_STILL_MAX_AGE_MS } : {}),
    ...(system.crowVehicles ? { idlePhase: CROW_IDLE_PHASE } : {}),
  };
}

interface NationalSystem {
  id: string;
  provider: ProviderKey;
  discoveryUrl: string;
  baseUrl: string;
  /** sharedmobility.ch's copy, which asks for its contact header and gives prices in whole francs. */
  authenticated: boolean;
}

const operatorSwissSystem = (id: string, provider: ProviderKey, discoveryUrl: string): NationalSystem => (
  { id, provider, discoveryUrl, baseUrl: new URL('.', discoveryUrl).toString(), authenticated: false });

// Systems whose operator publishes its own open feed, read there and not from sharedmobility.ch's
// copy, whatever the registry lists: Bird and Lime Opfikon left the map when it stopped on
// 31 October 2026. Their national ids keep their towns, zones, records and alerts. Bird's
// Winterthur, Schaffhausen and Biel feeds have sent no position, there as on sharedmobility.ch,
// and are skipped as inactive until they do. Lime publishes no feed of its own for Zürich, Basel
// or Uster, nor JM Fleets for Bird's Biel partner system, which still come from the registry; while
// Lime's are out of it its rider map stands in (withLimeStandby in server/swissAppMaps.ts). Those
// in LEFT_OUT_SWISS_SYSTEMS are not read at all.
const OPERATOR_SWISS_SYSTEMS: NationalSystem[] = [
  operatorSwissSystem('bird-zurich', 'bird', 'https://mds.bird.co/gbfs/v2/public/zurich/gbfs.json'),
  operatorSwissSystem('bird-basel', 'bird', 'https://mds.bird.co/gbfs/v2/public/basel/gbfs.json'),
  operatorSwissSystem('bird-kloten', 'bird', 'https://mds.bird.co/gbfs/v2/public/kloten/gbfs.json'),
  operatorSwissSystem('bird-winterthur', 'bird', 'https://mds.bird.co/gbfs/v2/public/winterthur/gbfs.json'),
  operatorSwissSystem('bird-schaffhausen', 'bird', 'https://mds.bird.co/gbfs/v2/public/schaffhausen/gbfs.json'),
  operatorSwissSystem('bird-biel', 'bird', 'https://mds.bird.co/gbfs/v2/public/biel/gbfs.json'),
  operatorSwissSystem('lime_opfikon', 'lime', 'https://data.lime.bike/api/partners/v2/gbfs/opfikon/gbfs.json'),
].filter(system => !LEFT_OUT_SWISS_SYSTEMS.has(system.id));

export class ScooterFeedsUnavailableError extends Error {
  readonly failedSources: string[];

  constructor(failedSources: string[]) {
    super('Every configured scooter feed failed');
    this.name = 'ScooterFeedsUnavailableError';
    this.failedSources = failedSources;
  }
}

// sharedmobility.ch asks for an email address as the Authorization: SHAREDMOBILITY_AUTH_EMAIL, or the
// deployment's contact.
function sharedMobilityHeaders(): Record<string, string> {
  const contact = process.env.SHAREDMOBILITY_AUTH_EMAIL || SERVICE_CONTACT;
  return {
    Accept: 'application/json',
    ...(contact ? { Authorization: contact } : {}),
    'User-Agent': SERVICE_USER_AGENT,
  };
}

// Entur, Norway's open mobility API, answers only clients that name themselves
// as "<company>-<application>" (developer.entur.no/docs/getting-started).
export const HOST_HEADERS: Record<string, Record<string, string>> = {
  'api.entur.io': { 'ET-Client-Name': `${SERVICE_CLIENT}-map` },
};

// NRW.Mobidrom, North Rhine-Westphalia's mobility data platform, serves Voi's, Bolt's and Lime's
// feeds there only with an OAuth token, for the client it gives its registered users. One token
// serves every NRW feed; the client's id and secret are set on the cache, which alone reads feeds.
export const HOST_AUTH: Record<string, UpstreamAuth> = {
  'www.mobilitaetsdaten.nrw': new ClientCredentialsToken({
    tokenUrl: 'https://www.mobilitaetsdaten.nrw/keycloak/realms/mobidrom/protocol/openid-connect/token',
    credentials: () => ({ clientId: process.env.MOBIDROM_CLIENT_ID, clientSecret: process.env.MOBIDROM_CLIENT_SECRET }),
  }),
};

// Lime's servers sometimes take 12 to 26 seconds before sending a big city's
// vehicles (Chicago, Seattle: about 3 MB), and answer in about a second otherwise.
export const HOST_TIMEOUTS_MS: Record<string, number> = {
  'data.lime.bike': 40_000,
};

// Social Bicycles's server for Hamilton Bike Share had a clock 34 minutes slow on 23 December 2026, and Long Beach's 33 on
// the 27th: its Date header was late by as much as its documents' last_updated, while its counts, renewed every 2 to 4
// minutes, were of the moment.
export const HOSTS_WITH_A_WRONG_CLOCK: ReadonlySet<string> = new Set(['hamilton.socialbicycles.com', 'www.longbeachbikeshare.com']);

export async function fetchJson<T>(
  url: string,
  options: { authenticated?: boolean; revalidate: number; validate?: (value: unknown) => void; maxAgeSeconds?: number }
): Promise<CachedJson<T>> {
  const host = new URL(url).hostname;
  const headers = {
    ...(options.authenticated
      ? sharedMobilityHeaders()
      : { Accept: 'application/json', 'User-Agent': SERVICE_USER_AGENT }),
    ...HOST_HEADERS[host],
  };

  return upstreamJsonCache.fetch<T>(url, {
    headers,
    auth: HOST_AUTH[host],
    validate: options.validate,
    freshSeconds: options.revalidate,
    staleIfErrorSeconds: options.revalidate < METADATA_REVALIDATE_SECONDS
      ? STATUS_STALE_IF_ERROR_SECONDS
      : METADATA_STALE_IF_ERROR_SECONDS,
    timeoutMs: HOST_TIMEOUTS_MS[host] ?? FETCH_TIMEOUT_MS,
    maxAgeSeconds: options.maxAgeSeconds,
    clockFromDate: HOSTS_WITH_A_WRONG_CLOCK.has(host),
  });
}

function rawVehicles(feed: StatusFeed): RawVehicle[] {
  return feed.data?.bikes ?? feed.data?.vehicles ?? [];
}

function isSet(value: AvailabilityFlag | undefined): boolean {
  return value === true || value === 1;
}

function batteryPercent(vehicle: RawVehicle): number | null {
  if (vehicle.hopp_battery_level != null && Number.isFinite(vehicle.hopp_battery_level)) {
    return Math.max(0, Math.min(100, Math.round(vehicle.hopp_battery_level)));
  }

  if (vehicle.current_fuel_percent == null || !Number.isFinite(vehicle.current_fuel_percent)) {
    return null;
  }

  const value = vehicle.current_fuel_percent <= 1
    ? vehicle.current_fuel_percent * 100
    : vehicle.current_fuel_percent;
  return Math.max(0, Math.min(100, Math.round(value)));
}

function vehicleId(systemId: string, vehicle: RawVehicle): string | null {
  const id = vehicle.bike_id ?? vehicle.vehicle_id ?? vehicle.id;
  if (typeof id !== 'string' || !id) return null;
  return id.startsWith(`${systemId}:`) ? id : `${systemId}:${id}`;
}

/**
 * A vehicle's links, made safe (normalizeRentalUris). The bikes docked at a station share its links, one object
 * (dockedVehicles), made safe once for them all: Hello Cycling's 50,000 bikes stand at 14,000 stations, and making
 * each bike's safe was 40% of its collection's work and much of its garbage (60 ms on a Mac, 36 since).
 */
function sharedRentalUris(provider: ProviderKey, raw: RawVehicle, stationLinks?: Map<object, RentalUris>): RentalUris {
  const links = raw.rental_uris;
  if (!stationLinks || !raw.station_id || raw.hopp_deeplink != null || !links || typeof links !== 'object') {
    return normalizeRentalUris(provider, links, raw.hopp_deeplink);
  }
  let safe = stationLinks.get(links);
  if (!safe) stationLinks.set(links, safe = normalizeRentalUris(provider, links));
  return safe;
}

function toVehicle(
  systemId: string,
  provider: ProviderKey,
  raw: RawVehicle,
  query: Pick<FeedQuery, 'origin'>,
  plans: PlanPrices,
  type?: VehicleType,
  unlinked?: ReadonlyMap<string, string>,
  unlisted?: Set<string>,
  kind: 'scooter' | 'ebike' | 'bike' = 'scooter',
  stationLinks?: Map<object, RentalUris>
): Vehicle | null {
  const lat = raw.lat;
  const lng = raw.lon ?? raw.lng;
  if (lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) return null;

  const bike = kind !== 'scooter';
  const battery = batteryPercent(raw);
  const reported = raw.current_range_meters != null ? Number(raw.current_range_meters) : NaN;
  // A bike's range of 0 is one its feed doesn't know, unless its battery is flat too: nextbike gives 0 m for one in five
  // of its e-bikes, charged ones among them, as all of Bonn's and Köln's (22 December 2026).
  const range = Number.isFinite(reported) && (reported > 0 || (reported === 0 && (!bike || battery === 0))) ? reported : null;
  const maxRange = type?.max_range_meters;
  const rangeIsCharge = range !== null && maxRange != null && maxRange > MAX_SCOOTER_RANGE_M && range <= maxRange;
  const rentalUris = sharedRentalUris(provider, raw, stationLinks);

  const distance = query.origin
    ? Math.round(haversineM(query.origin[0], query.origin[1], lat, lng) * 10) / 10
    : null;
  // The plan it names, or its type, or else the one that can only be its type's (unlinkedPlans): never another kind's.
  const planId = raw.pricing_plan_id ?? type?.default_pricing_plan_id ?? (type && unlinked?.get(type.vehicle_type_id));
  const feedPricing = planId ? plans.pricing.get(planId) : undefined;
  // Where the feed prices none, as Lime's, Bird's and Spin's, the operator's listed price; and on
  // the days the operator charges what its feed doesn't say, as Beryl in Brighton at weekends. A bike
  // has its feed's or one listed for its own kind, never the scooters' (docs/bikes-beta.md).
  const cargo = bike && type?.form_factor === 'cargo_bicycle';
  const pricing = listedPricing(systemId, lat, lng, Date.now(), feedPricing, cargo ? `cargo_${kind}` : kind);
  // A bike's plan missing from the list does not have the list read again: the scooters' alone do, as before bikes.
  if (planId && !bike && !plans.listed.has(planId)) unlisted?.add(planId);

  return {
    provider,
    lat,
    lng,
    battery: battery ?? (rangeIsCharge ? Math.round(range / maxRange * 100) : null),
    range_m: range !== null && range <= MAX_SCOOTER_RANGE_M ? Math.round(range) : null,
    vehicle_id: vehicleId(systemId, raw),
    deep_link: legacyRentalLink(rentalUris),
    rental_uris: rentalUris,
    distance_m: distance,
    ...(pricing ? { pricing } : {}),
    ...(bike ? { vehicle_type: kind } : {}),
    // A cargo bike, as nextbike's CARGObikes, keeps its kind, e-bike or bike, and says it carries loads.
    ...(cargo ? { cargo: true } : {}),
  };
}

function filterVehicles(
  systemId: string,
  vehicles: RawVehicle[],
  types: Map<string, VehicleType>,
  query: FeedQuery,
  plans: PlanPrices = NO_PLANS,
  unlinked?: ReadonlyMap<string, string>,
  unlisted?: Set<string>,
  stations?: ReadonlyMap<string, StationPlace>
): Vehicle[] {
  const provider = providerKeyForSystemId(systemId);
  if (!provider || (query.providers && !query.providers.has(provider))) return [];

  const filtered: Vehicle[] = [];
  const stationLinks = new Map<object, RentalUris>();
  for (const raw of vehicles) {
    if (isSet(raw.is_disabled) || isSet(raw.is_reserved)) continue;
    // Scooters, and the bikes beside them (docs/bikes-beta.md), which the answers give only to a request asking for them.
    const kind = raw.vehicle_type_id ? gbfsVehicleKind(types.get(raw.vehicle_type_id), provider) : null;
    if (!kind) continue;
    // A bike docked at a station its feed's stations draw is counted on its sign (bikeStations), unless the station is
    // closed: its bikes are not to be taken. Elsewhere, as at Voi's few virtual stations in Paris, it is shown as a free one.
    const station = kind !== 'scooter' && raw.station_id ? stations?.get(raw.station_id) : undefined;
    if (station && !station.renting) continue;

    const lat = raw.lat;
    const lng = raw.lon ?? raw.lng;
    if (
      lat == null || lng == null ||
      !Number.isFinite(lat) || !Number.isFinite(lng) ||
      !boundsContainPoint(query.bounds, lat, lng)
    ) continue;

    const vehicle = toVehicle(systemId, provider, raw, query, plans, types.get(raw.vehicle_type_id!), unlinked, unlisted, kind,
      stationLinks);
    if (!vehicle) continue;
    filtered.push(station ? { ...vehicle, station_id: station.id } : vehicle);
  }
  return filtered;
}

/** A kind of vehicle that a plan can be for: what the map calls it (gbfsVehicleKind), with the bikes that carry loads apart. */
type PricedKind = 'scooter' | 'ebike' | 'bike' | 'cargo_ebike' | 'cargo_bike';

function pricedKind(type: VehicleType, provider: ProviderKey): PricedKind | null {
  const kind = gbfsVehicleKind(type, provider);
  return kind && kind !== 'scooter' && type.form_factor === 'cargo_bicycle' ? `cargo_${kind}` : kind;
}

/** What Beryl's plan ids call each kind: 59-bike, 59-ebike, 59-escooter and, in Bournemouth and Hereford, 28-cargo_ebike. */
const BERYL_PLAN_KINDS: Partial<Record<string, PricedKind>> = {
  escooter: 'scooter', ebike: 'ebike', bike: 'bike', cargo_ebike: 'cargo_ebike',
};

/** What Lyft's plan ids call each kind of ride. */
const LYFT_PLAN_KINDS: Partial<Record<string, PricedKind>> = {
  SCOOTER_SINGLE_RIDE: 'scooter', EBIKE_SINGLE_RIDE: 'ebike', BIKE_SINGLE_RIDE: 'bike',
};

/**
 * The plans some operators publish without linking them from their vehicles or their types, by the
 * kind each is for. Lyft lists a plan for each kind of ride side by side, SCOOTER_SINGLE_RIDE
 * ("SCOOTER SINGLE RIDE"), EBIKE_SINGLE_RIDE and, in Chicago and the Bay Area, BIKE_SINGLE_RIDE,
 * and names none on its vehicles. Beryl
 * lists a "Pay As You Ride" plan for its bikes, e-bikes and scooters in each town ("Pay as You
 * Ride" in Canterbury), beside bundles and passes, and numbers them by town: its scooters' is
 * 59-escooter in Norwich, 1150-escooter in Leeds. Its types are "beryl_bike", "bbe" and "scooter",
 * which the plans' minute prices call "bike", "ebike" and "escooter".
 */
const UNLINKED_PLAN_KINDS: Partial<Record<ProviderKey, (planId: string, name?: string) => PricedKind | undefined>> = {
  lyft: planId => LYFT_PLAN_KINDS[planId],
  beryl: (planId, name) => name?.toLowerCase() === 'pay as you ride' ? BERYL_PLAN_KINDS[planId.slice(planId.indexOf('-') + 1)] : undefined,
};

/**
 * Those plans by vehicle type, where each can only be that type's: the feed prices one such plan
 * for its kind, and has one type of that kind, which names no plan of its own. With two scooter
 * types, it could be either's.
 */
export function unlinkedPlans(
  provider: ProviderKey,
  types: ReadonlyMap<string, VehicleType>,
  plans: Pick<PlanPrices, 'pricing' | 'names'>
): ReadonlyMap<string, string> {
  const planKind = UNLINKED_PLAN_KINDS[provider];
  if (!planKind) return new Map();
  const planIds = [...plans.pricing.keys()].map(planId => [planId, planKind(planId, plans.names.get(planId))] as const);
  const kinds = [...types].map(([typeId, type]) => [typeId, pricedKind(type, provider)] as const);
  return new Map(kinds.flatMap(([typeId, kind]) => {
    const own = kind ? planIds.filter(plan => plan[1] === kind) : [];
    const alone = own.length === 1 && kinds.filter(other => other[1] === kind).length === 1;
    return alone && !types.get(typeId)!.default_pricing_plan_id ? [[typeId, own[0][0]] as const] : [];
  }));
}

/**
 * The scooters docked at a feed's stations, which its station status counts by type, without ids.
 * Each one is a vehicle at its station, with the station's link, numbered so that a count dropping
 * from 3 to 2 removes only the third. A station not installed or not renting has none to hire.
 */
function dockedScooters(
  information: StationInformationFeed,
  status: StationStatusFeed,
  isScooter: (typeId: string) => boolean
): RawVehicle[] {
  const places = new Map((information.data?.stations ?? []).map(station => [station.station_id, station]));
  const docked: RawVehicle[] = [];
  for (const station of status.data?.stations ?? []) {
    const place = places.get(station.station_id);
    if (!place || !isSet(station.is_installed) || !isSet(station.is_renting)) continue;
    let index = 0;
    for (const { vehicle_type_id, count } of station.vehicle_types_available ?? []) {
      if (!vehicle_type_id || !isScooter(vehicle_type_id) ||
        !Number.isInteger(count) || count! <= 0 || count! > STATION_MAX_SCOOTERS) continue;
      for (let docks = 0; docks < count!; docks++) {
        docked.push({ vehicle_id: `station:${station.station_id}:${++index}`, vehicle_type_id,
          lat: place.lat, lon: place.lon, rental_uris: place.rental_uris });
      }
    }
  }
  return docked;
}

function typeMap(feed: VehicleTypesFeed): Map<string, VehicleType> {
  return new Map((feed.data?.vehicle_types ?? []).map(type => [type.vehicle_type_id, type]));
}

function minorUnits(value: number | string | undefined): number | null {
  // A price written as a string, as Lyft's "1.00", counts when it is a plain decimal number.
  if (typeof value === 'string') value = /^\d+(?:\.\d+)?$/.test(value.trim()) ? Number(value) : undefined;
  if (value == null || !Number.isFinite(value) || value < 0) return null;
  const minor = Math.round((value + Number.EPSILON) * 100);
  return Number.isSafeInteger(minor) ? minor : null;
}

function describedMinorUnits(
  description: PricingPlan['description'],
  currency: string,
  priceContext: 'unlock' | 'minute'
): number | null {
  if (Array.isArray(description)) {
    description = description.find(value => value.language === 'en')?.text;
  }
  if (typeof description !== 'string') return null;
  const suffix = priceContext === 'unlock' ? 'to\\s+unlock' : 'per\\s+minute';
  const match = description.match(new RegExp(
    `([0-9]+(?:[.,][0-9]+)?)\\s*${currency}\\s+${suffix}`,
    'i'
  )) ?? (DOLLAR_CURRENCIES.has(currency) ? description.match(new RegExp(
    // "$1.00 unlock fee, $0.41 per minute." (Lyft), "$2.50 to unlock + $0.25 per minute" (MetroBike).
    `\\$\\s*([0-9]+(?:\\.[0-9]+)?)\\s+(?:${priceContext === 'unlock' ? 'unlock\\s+fee|' : ''}${suffix})`,
    'i'
  )) : null);
  if (!match) return null;
  return minorUnits(Number(match[1].replace(',', '.')));
}

/** Currencies North American feeds write with a bare "$" in their descriptions. */
const DOLLAR_CURRENCIES = new Set(['USD', 'CAD', 'MXN']);

/**
 * A minute band holds for every ride the app prices when it runs to the
 * longest of them: RIDE_DURATIONS in ridePrice.ts and RideEstimateDuration on
 * iOS, which the cache does not build from.
 */
const LONGEST_PRICED_RIDE_MINUTES = 30;

/**
 * The fee of every minute, and what is charged once on top of the plan's
 * price, where the minute bands come to one flat price a minute:
 * - one band from minute 0 or 1, billed by the minute;
 * - the same, split into bands that follow on with one rate (a table of 30
 *   minute rows reads as one band);
 * - a first minute at its own rate, then one rate a minute, as Bike Share
 *   Toronto, MetroBike Austin and Chattanooga publish an unlock fee: $1.12 for
 *   minute 0 and $0.12 from minute 1 is $1 once and $0.12 for each minute.
 * A band may end, as many North American ones do at the longest trip, as long
 * as it runs through every ride the app prices. Anything else, such as minutes
 * included before the rate starts or billing by the quarter hour, is not a flat
 * minute price and gets no estimate.
 */
function minuteTariff(bands: readonly PerMinutePrice[]): { onceMinorUnits: number; minuteMinorUnits: number } | null {
  const merged: PerMinutePrice[] = [];
  for (const band of [...bands].sort((a, b) => (a.start ?? 0) - (b.start ?? 0))) {
    const last = merged.at(-1);
    if (last && last.end !== undefined && last.end === band.start && last.rate === band.rate && last.interval === band.interval) {
      merged[merged.length - 1] = { ...last, end: band.end };
    } else {
      merged.push({ ...band });
    }
  }
  const lasts = (band: PerMinutePrice) => band.interval === 1 && (band.end === undefined || band.end >= LONGEST_PRICED_RIDE_MINUTES);
  const [first, second] = merged;
  // Dott, Ryde and Pony start their band at minute 1, yet their descriptions
  // say "1 EUR to unlock and 0.37 EUR per minute": every minute is charged. Read
  // to the letter, the first minute would be free, so the estimate is at most
  // one minute's fee above it, never below.
  if (merged.length === 1 && (first.start === 0 || first.start === 1) && lasts(first)) {
    const minute = minorUnits(first.rate);
    return minute == null ? null : { onceMinorUnits: 0, minuteMinorUnits: minute };
  }
  if (merged.length === 2 && first.start === 0 && first.end === 1 && first.interval === 1 && second.start === 1 && lasts(second)) {
    const firstMinute = minorUnits(first.rate);
    const minute = minorUnits(second.rate);
    if (firstMinute == null || minute == null || firstMinute < minute) return null;
    return { onceMinorUnits: firstMinute - minute, minuteMinorUnits: minute };
  }
  return null;
}

/**
 * A plan's price as the app shows it, an unlock fee and one minute price, or null where it cannot
 * be one. The plan's country says whether is_taxable adds tax on top (PRICES_BEFORE_TAX).
 */
export function vehiclePricing(plan: PricingPlan, country: string, wholeUnitPrice = false): VehiclePricing | null {
  const currency = plan.currency?.trim().toUpperCase();
  const minuteBands = plan.per_min_pricing?.length
    ? plan.per_min_pricing
    : plan.per_min_price;
  // The wire contract models an unlock fee and one uniform minute price. Do not
  // flatten tariffs with introductory periods, interval billing or distance charges.
  if (!minuteBands?.length || plan.per_km_pricing?.length) return null;
  const tariff = minuteTariff(minuteBands);
  const price = minorUnits(plan.price);
  if (!currency?.match(/^[A-Z]{3}$/) || price == null || !tariff) return null;
  let unlockFee = price + tariff.onceMinorUnits;
  const minuteFee = tariff.minuteMinorUnits;

  // Descriptions are never used as the tariff source, but they can expose a
  // contradictory canonical value. In that case omitting the estimate is safer.
  const describedUnlockFee = describedMinorUnits(plan.description, currency, 'unlock');
  const describedMinuteFee = describedMinorUnits(plan.description, currency, 'minute');
  // Except for the cents sharedmobility.ch drops: its copy cuts the unlock fee
  // to whole francs, so Dott's CHF 0.95 in Basel, as Dott's own feed and the
  // description have it, arrives as 0, and St. Gallen's 1.20 as 1.
  if (wholeUnitPrice && describedUnlockFee != null && describedUnlockFee - describedUnlockFee % 100 === unlockFee) {
    unlockFee = describedUnlockFee;
  }
  if (
    (describedUnlockFee != null && describedUnlockFee !== unlockFee) ||
    (describedMinuteFee != null && describedMinuteFee !== minuteFee)
  ) {
    return null;
  }

  return {
    currency,
    unlock_fee_minor_units: unlockFee,
    minute_fee_minor_units: minuteFee,
    // US and Canadian prices are given before sales tax, which the rider pays on top. Elsewhere
    // they include VAT or GST, which is all is_taxable means there: Flamingo's in New Zealand.
    ...(PRICES_BEFORE_TAX.has(country) && (plan.is_taxable === true || plan.is_taxable === 1) ? { plus_tax: true } : {}),
  };
}

function pricingPlanMap(feed: PricingPlansFeed, country: string, wholeUnitPrice: boolean): PlanPrices {
  const plans = feed.data?.plans ?? feed.data?.pricing_plans ?? [];
  const pricing = new Map<string, VehiclePricing>();
  const listed = new Set<string>();
  const names = new Map<string, string>();
  for (const plan of plans) {
    const planId = plan.plan_id?.trim();
    if (!planId) continue;
    listed.add(planId);
    const price = vehiclePricing(plan, country, wholeUnitPrice);
    if (!price) continue;
    pricing.set(planId, price);
    const name = Array.isArray(plan.name) ? plan.name.find(value => value.language === 'en')?.text : plan.name;
    if (typeof name === 'string' && name.trim()) names.set(planId, name.trim());
  }
  return { pricing, listed, names };
}

async function loadPricingPlans(url: string, options: PlanOptions, maxAgeSeconds?: number): Promise<PricingPlans> {
  const result = await fetchJson<PricingPlansFeed>(url, {
    authenticated: options.authenticated,
    revalidate: METADATA_REVALIDATE_SECONDS,
    maxAgeSeconds,
  });
  const ttl = Number(result.data.ttl);
  return {
    ...pricingPlanMap(result.data, options.country, options.wholeUnitPrice ?? false),
    from: { url, options, fetchedAt: result.fetchedAt, ttlSeconds: Number.isFinite(ttl) && ttl > 0 ? ttl : 0 },
  };
}

async function fetchPricingPlans(url: string | null, options: PlanOptions): Promise<PricingPlans> {
  if (!url) return NO_PLANS;

  try {
    return await loadPricingPlans(url, options);
  } catch (error) {
    // Pricing enriches availability and must never make otherwise-valid scooters disappear.
    logFallback(`${options.source}:system_pricing_plans`, error);
    return NO_PLANS;
  }
}

/**
 * The soonest a feed's plans are fetched again for a scooter naming a plan they don't list, or
 * the plans' own ttl where it is longer.
 */
const PLAN_REFRESH_SECONDS = 120;

interface PlanRefresh {
  at: number;
  /** The plan ids scooters named that the refresh did not find. */
  unlisted: ReadonlySet<string>;
  /** Refreshes in a row that left one unlisted. */
  misses: number;
}

// By plans URL: one entry a feed at most, changed only when its plans are fetched again.
const planRefreshes = new Map<string, PlanRefresh>();

/** Refreshes of a feed's plans by outcome: listed (every plan the scooters named is now) or unlisted. */
export const planRefreshCounts = { listed: 0, unlisted: 0 };

/** For tests: forgets past refreshes. */
export function forgetPlanRefreshes(): void {
  planRefreshes.clear();
  planRefreshCounts.listed = 0;
  planRefreshCounts.unlisted = 0;
}

/**
 * The feed's scooters, priced from its plans. Plans are kept an hour, positions a minute, so when
 * an operator puts its scooters on new plans, as Lime does each time its rate changes through
 * the day, they would go unpriced until the hour is up. A scooter naming a plan the plans don't
 * list has them fetched again, at most every two minutes (or their ttl, if longer), and the
 * scooters priced from them in the same collection. A plan the refresh doesn't find stays
 * unpriced; it is looked for again after 2, 4, 8… minutes, up to the hour after which the plans
 * are fetched anyway. A plan id not seen before is looked for after two minutes.
 */
async function pricedScooters(
  plans: PricingPlans,
  scooters: (plans: PlanPrices, unlisted?: Set<string>) => Vehicle[]
): Promise<Vehicle[]> {
  const unlisted = new Set<string>();
  const vehicles = scooters(plans, unlisted);
  const from = plans.from;
  if (!from || !unlisted.size) return vehicles;

  const now = Date.now();
  const last = planRefreshes.get(from.url);
  const novel = [...unlisted].some(id => !last?.unlisted.has(id));
  const waitSeconds = Math.min(METADATA_REVALIDATE_SECONDS,
    Math.max(PLAN_REFRESH_SECONDS, from.ttlSeconds) * (novel || !last ? 1 : 2 ** (last.misses - 1)));
  if (now - Math.max(from.fetchedAt, last?.at ?? 0) < waitSeconds * 1000) return vehicles;

  let refreshed: PricingPlans = plans;
  try {
    refreshed = await loadPricingPlans(from.url, from.options, waitSeconds);
  } catch (error) {
    logFallback(`${from.options.source}:system_pricing_plans`, error);
  }
  const still = new Set([...unlisted].filter(id => !refreshed.listed.has(id)));
  planRefreshCounts[still.size ? 'unlisted' : 'listed']++;
  // A plan missing for the first time starts the doubling again.
  const misses = !still.size ? 0 : !last || [...still].some(id => !last.unlisted.has(id)) ? 1 : last.misses + 1;
  planRefreshes.set(from.url, { at: now, unlisted: still, misses });
  return refreshed === plans ? vehicles : scooters(refreshed);
}

function registrySystem(systemId: string, systemUrl: string): NationalSystem | null {
  try {
    const url = new URL(systemUrl);
    if (url.protocol !== 'https:' || url.hostname !== 'sharedmobility.ch') return null;
    if (!url.pathname.endsWith('/gbfs')) return null;

    const provider = providerKeyForSystemId(systemId);
    // Hopp and Velospot come from their own feeds: sharedmobility.ch's copy of
    // Velospot runs 15 to 75 minutes behind, its snapshots varying by request. carvelo's stations are read from
    // MobiData BW, and its copy here lists the same bikes one by one, without them (listsDockedBikes).
    if (!provider || provider === 'hopp' || systemId === 'velospot' || systemId === 'carvelo2go') return null;
    // Systems for towns their operator has left, until rechecked (LEFT_OUT_SWISS_SYSTEMS).
    if (LEFT_OUT_SWISS_SYSTEMS.has(systemId)) return null;
    if (OPERATOR_SWISS_SYSTEMS.some(system => system.id === systemId)) return null;

    const discoveryUrl = url.toString();
    url.pathname = url.pathname.slice(0, -'/gbfs'.length);
    url.search = '';
    url.hash = '';
    return {
      id: systemId,
      provider,
      discoveryUrl,
      baseUrl: url.toString().replace(/\/$/, ''),
      authenticated: true,
    };
  } catch {
    return null;
  }
}

export function discoveryFeedEntries(feed: DiscoveryFeed): DiscoveryFeedEntry[] {
  const data = feed.data;
  if (!data) return [];
  if (Array.isArray(data.feeds)) return data.feeds;

  for (const value of Object.values(data)) {
    if (
      value &&
      typeof value === 'object' &&
      'feeds' in value &&
      Array.isArray(value.feeds)
    ) {
      return value.feeds as DiscoveryFeedEntry[];
    }
  }
  return [];
}

function trustedFeedUrl(rawUrl: string | undefined, trustedBaseUrl: string): string | null {
  if (!rawUrl) return null;
  try {
    const url = new URL(rawUrl);
    const base = new URL(trustedBaseUrl);
    // A discovery read over https that lists its own host's feeds over http, as openOV's for OV-fiets does: they are
    // read over https too, from the same host.
    if (url.protocol === 'http:' && base.protocol === 'https:' && url.host === base.host) url.protocol = 'https:';
    const basePath = base.pathname.replace(/\/$/, '');
    if (
      url.protocol !== 'https:' ||
      url.origin !== base.origin ||
      url.username || url.password ||
      !url.pathname.startsWith(`${basePath}/`)
    ) return null;
    url.hash = '';
    return url.toString();
  } catch {
    return null;
  }
}

export function discoveredFeedUrl(
  entries: DiscoveryFeedEntry[],
  name: string,
  trustedBaseUrl: string
): string | null {
  return trustedFeedUrl(entries.find(entry => entry.name === name)?.url, trustedBaseUrl);
}

function hasElectricScooter(types: Map<string, VehicleType>, provider: string | null): boolean {
  return [...types.values()].some(type => isElectricScooter(type, provider));
}

/** A type the map shows: a scooter, or a bike beside them (docs/bikes-beta.md), which a feed of bikes alone has. */
function hasShownType(types: Map<string, VehicleType>, provider: string | null): boolean {
  return [...types.values()].some(type => gbfsVehicleKind(type, provider) !== null);
}

// Entur lists only the types of the vehicles a feed holds now: under Oslo's night ban Voi's list names no
// scooter, and that copy, kept for an hour, hid Oslo's scooters until 05:30 or later after the ban ended.
// A list without a scooter is fetched again once it is SCOOTERLESS_TYPES_MAX_AGE_SECONDS old.
const SCOOTERLESS_TYPES_MAX_AGE_SECONDS = 300;

async function fetchScooterTypes(
  url: string,
  provider: string | null,
  authenticated?: boolean
): Promise<{ byId: Map<string, VehicleType>; shows: boolean; stale: boolean }> {
  const options = { validate: validateTypes, authenticated, revalidate: METADATA_REVALIDATE_SECONDS };
  let types = await fetchJson<VehicleTypesFeed>(url, options);
  if (!hasElectricScooter(typeMap(types.data), provider)) {
    types = await fetchJson<VehicleTypesFeed>(url, { ...options, maxAgeSeconds: SCOOTERLESS_TYPES_MAX_AGE_SECONDS });
  }
  const byId = typeMap(types.data);
  return { byId, shows: hasShownType(byId, provider), stale: types.stale };
}

function spatialFeatures(response: SpatialResponse): SpatialFeature[] {
  return Array.isArray(response) ? response : response.geoJsonSearchInformations ?? [];
}

function spatialQueryUrl(systemId: string, bounds: MapBounds): string {
  const centerLat = (bounds.south + bounds.north) / 2;
  const centerLng = (bounds.west + bounds.east) / 2;
  const radiusM = Math.ceil(Math.max(
    haversineM(centerLat, centerLng, bounds.south, bounds.west),
    haversineM(centerLat, centerLng, bounds.south, bounds.east),
    haversineM(centerLat, centerLng, bounds.north, bounds.west),
    haversineM(centerLat, centerLng, bounds.north, bounds.east)
  ) + 250);
  const url = new URL(SPATIAL_IDENTIFY_URL);
  url.searchParams.append('filters', 'ch.bfe.sharedmobility.vehicle_type=E-Scooter');
  url.searchParams.append('filters', `ch.bfe.sharedmobility.provider.id=${systemId}`);
  url.searchParams.set('Geometry', `${centerLng},${centerLat}`);
  url.searchParams.set('Tolerance', String(radiusM));
  url.searchParams.set('offset', '0');
  url.searchParams.set('geometryFormat', 'geojson');
  return url.toString();
}

async function spatialSystemMayServe(
  systemId: string,
  bounds: MapBounds
): Promise<{ mayServe: boolean; stale: boolean }> {
  const result = await fetchJson<SpatialResponse>(spatialQueryUrl(systemId, bounds), {
    revalidate: STATUS_REVALIDATE_SECONDS,
  });
  const mayServe = spatialFeatures(result.data).some(feature => (
    feature.properties?.provider?.id === systemId
  ));
  return { mayServe, stale: result.stale };
}

async function unresolvedSystemMayServe(
  system: NationalSystem,
  entries: DiscoveryFeedEntry[],
  query: FeedQuery
): Promise<{ mayServe: boolean; stale: boolean }> {
  // Velospot regions mix many vehicle modes, so region membership cannot prove
  // that e-scooters are offered there. Use the spatial API for it directly.
  const regionsUrl = system.id === 'velospot'
    ? null
    : discoveredFeedUrl(entries, 'system_regions', system.baseUrl);

  if (regionsUrl) {
    try {
      const regions = await fetchJson<SystemRegionsFeed>(regionsUrl, {
        authenticated: true,
        revalidate: METADATA_REVALIDATE_SECONDS,
      });
      const names = (regions.data.data?.regions ?? [])
        .map(region => region.name)
        .filter((name): name is string => Boolean(name));
      const coverage = coverageForRegionNames(names);
      if (coverageIntersects(coverage.bounds, query.bounds)) {
        return { mayServe: true, stale: regions.stale };
      }
      if (coverage.complete) {
        return { mayServe: false, stale: regions.stale };
      }
    } catch (error) {
      logFallback(`${system.id}:system_regions`, error);
    }
  }

  try {
    return await spatialSystemMayServe(system.id, query.bounds);
  } catch (error) {
    // Coverage discovery must never hide valid scooters during an API outage.
    // Fetching one extra GBFS system is the conservative failure mode.
    logFallback(`${system.id}:spatial_coverage`, error);
    return { mayServe: true, stale: true };
  }
}

async function fetchSystemVehicles(
  system: NationalSystem,
  query: FeedQuery
): Promise<SourceVehicles> {
  const knownCoverage = knownSystemCoverage(system.id);
  if (knownCoverage && !coverageIntersects(knownCoverage, query.bounds)) {
    return { vehicles: [], stale: false, skipped: true };
  }

  const { authenticated } = system;
  const discovery = await fetchJson<DiscoveryFeed>(system.discoveryUrl, {
    validate: validateDiscovery,
    authenticated,
    revalidate: METADATA_REVALIDATE_SECONDS,
  });
  const entries = discoveryFeedEntries(discovery.data);
  const statusUrl = discoveredFeedUrl(entries, 'free_bike_status', system.baseUrl);
  const typesUrl = discoveredFeedUrl(entries, 'vehicle_types', system.baseUrl);
  const pricingUrl = discoveredFeedUrl(entries, 'system_pricing_plans', system.baseUrl);
  if (!statusUrl || !typesUrl) {
    return { vehicles: [], stale: discovery.stale, skipped: true };
  }

  const types = await fetchScooterTypes(typesUrl, providerKeyForSystemId(system.id), authenticated);
  const typesById = types.byId;
  if (!types.shows) {
    return { vehicles: [], stale: discovery.stale || types.stale, skipped: true };
  }

  let coverageStale = false;
  if (!knownCoverage) {
    const coverage = await unresolvedSystemMayServe(system, entries, query);
    coverageStale = coverage.stale;
    if (!coverage.mayServe) {
      return {
        vehicles: [],
        stale: discovery.stale || types.stale || coverageStale,
        skipped: true,
      };
    }
  }

  const [status, plans] = await Promise.all([
    fetchJson<StatusFeed>(statusUrl, {
      validate: value => { if (!isAbandonedStatus(value)) validateVehicleStatus(value); },
      authenticated,
      revalidate: STATUS_REVALIDATE_SECONDS,
    }),
    fetchPricingPlans(pricingUrl, { authenticated, source: system.id, country: 'CH', wholeUnitPrice: authenticated }),
  ]);
  // An operator that has left the city, or never sends positions, is not failing.
  if (isAbandonedStatus(status.data)) {
    return { vehicles: [], stale: discovery.stale || types.stale || coverageStale, skipped: true };
  }

  return {
    observedAt: fetchedStatusObservedAt(status),
    vehicles: await pricedScooters(plans, (prices, unlisted) => filterVehicles(
      system.id,
      rawVehicles(status.data),
      typesById,
      query,
      prices,
      undefined,
      unlisted
    )),
    stale: discovery.stale || types.stale || coverageStale || status.stale,
  };
}

async function fetchNationalVehicles(query: FeedQuery): Promise<SourceVehicles> {
  const registry = await fetchJson<RegistryFeed>(NATIONAL_V23_REGISTRY_URL, {
    validate: validateRegistry,
    authenticated: true,
    revalidate: METADATA_REVALIDATE_SECONDS,
  });

  const systems =
    [...(registry.data.systems ?? []).map(system => registrySystem(system.id, system.url)), ...OPERATOR_SWISS_SYSTEMS]
      .filter((system): system is NationalSystem => (
        system !== null &&
        (!query.providers || query.providers.has(system.provider))
      ));

  if (systems.length === 0) {
    return { vehicles: [], stale: registry.stale, skipped: true };
  }

  const results = await Promise.allSettled(
    systems.map(system => fetchSystemVehicles(system, query))
  );

  const availableResults: SourceVehicles[] = [];
  const fulfilledResults: SourceVehicles[] = [];
  const failedSources: string[] = [];
  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      fulfilledResults.push(result.value);
      if (!result.value.skipped) availableResults.push(result.value);
      return;
    }

    failedSources.push(`national:${systems[index].id}`);
    logFallback(systems[index].id, result.reason);
  });

  if (availableResults.length === 0) {
    if (failedSources.length > 0) {
      throw new Error('Every relevant national GBFS system failed or was unavailable');
    }
    return {
      vehicles: [],
      stale: registry.stale || fulfilledResults.some(result => result.stale),
      skipped: true,
    };
  }

  return {
    observedAt: Math.min(...availableResults.map(result => result.observedAt ?? Date.now())),
    vehicles: availableResults.flatMap(result => result.vehicles),
    stale: registry.stale || availableResults.some(result => result.stale),
    failedSources,
  };
}

async function fetchHoppVehicles(query: FeedQuery): Promise<SourceVehicles> {
  if (query.providers && !query.providers.has('hopp')) {
    return { vehicles: [], stale: false, skipped: true };
  }

  const towns = HOPP_SWISS_TOWNS.filter(town => coverageIntersects([town.coverage], query.bounds));
  if (towns.length === 0) {
    return { vehicles: [], stale: false, skipped: true };
  }

  const results = await Promise.allSettled(towns.map(town => fetchHoppTownVehicles(town, query)));
  const served: SourceVehicles[] = [];
  const failedSources: string[] = [];
  results.forEach((result, index) => {
    if (result.status === 'fulfilled') {
      if (!result.value.skipped) served.push(result.value);
      return;
    }
    failedSources.push(`hopp:${towns[index].id}`);
    logFallback(towns[index].id, result.reason);
  });
  if (served.length === 0) {
    if (failedSources.length > 0) throw new ScooterFeedsUnavailableError(failedSources);
    return { vehicles: [], stale: false, skipped: true };
  }
  return {
    observedAt: Math.min(...served.map(result => result.observedAt ?? Date.now())),
    vehicles: served.flatMap(result => result.vehicles),
    stale: served.some(result => result.stale),
    failedSources,
  };
}

async function fetchHoppTownVehicles(
  town: (typeof HOPP_SWISS_TOWNS)[number],
  query: FeedQuery
): Promise<SourceVehicles> {
  const discovery = await fetchJson<DiscoveryFeed>(town.discoveryUrl, {
    validate: validateDiscovery,
    revalidate: METADATA_REVALIDATE_SECONDS,
  });
  const entries = discoveryFeedEntries(discovery.data);
  const baseUrl = new URL('.', town.discoveryUrl).toString();
  const statusUrl = discoveredFeedUrl(entries, 'free_bike_status', baseUrl);
  const typesUrl = discoveredFeedUrl(entries, 'vehicle_types', baseUrl);
  const pricingUrl = discoveredFeedUrl(entries, 'system_pricing_plans', baseUrl);
  if (!statusUrl || !typesUrl) {
    throw new Error(`${town.id} discovery contains no supported scooter feeds`);
  }

  const [status, types, plans] = await Promise.all([
    fetchJson<StatusFeed>(statusUrl, { validate: validateVehicleStatus, revalidate: STATUS_REVALIDATE_SECONDS }),
    fetchScooterTypes(typesUrl, 'hopp'),
    fetchPricingPlans(pricingUrl, { source: town.id, country: 'CH' }),
  ]);
  const typesById = types.byId;
  if (!types.shows) {
    return { vehicles: [], stale: discovery.stale || types.stale, skipped: true };
  }

  return {
    observedAt: fetchedStatusObservedAt(status),
    // Hopp's bike ids are UUIDs, unique across its towns, so they keep the plain "hopp" prefix.
    vehicles: await pricedScooters(plans, (prices, unlisted) => filterVehicles(
      'hopp',
      rawVehicles(status.data),
      typesById,
      query,
      prices,
      undefined,
      unlisted
    )),
    stale: discovery.stale || status.stale || types.stale,
  };
}

async function fetchPubliBikeFreeFloatingVehicles(
  query: FeedQuery
): Promise<SourceVehicles> {
  if (query.providers && !query.providers.has('publibike')) {
    return { vehicles: [], stale: false, skipped: true };
  }

  if (!coverageIntersects([PUBLIBIKE_FREE_FLOATING_COVERAGE], query.bounds)) {
    return { vehicles: [], stale: false, skipped: true };
  }

  const result = await fetchJson<unknown>(PUBLIBIKE_FREE_FLOATING_URL, {
    revalidate: STATUS_REVALIDATE_SECONDS,
  });
  if (!Array.isArray(result.data)) {
    throw new Error('PubliBike free-floating response is not an array');
  }

  const vehicles: Vehicle[] = [];
  for (const raw of result.data as PubliBikeFreeFloatingVehicle[]) {
    const lat = raw.latitude;
    const lng = raw.longitude;
    if (
      raw.type !== PUBLIBIKE_ESCOOTER_TYPE ||
      typeof raw.id !== 'string' || raw.id.length === 0 ||
      lat == null || lng == null ||
      !Number.isFinite(lat) || !Number.isFinite(lng) ||
      !boundsContainPoint(PUBLIBIKE_FREE_FLOATING_COVERAGE, lat, lng) ||
      !boundsContainPoint(query.bounds, lat, lng)
    ) continue;

    const distance = query.origin
      ? Math.round(haversineM(query.origin[0], query.origin[1], lat, lng) * 10) / 10
      : null;
    // The app's API prices nothing: PubliBike's listed price.
    const pricing = listedPricing('publibike-freefloating', lat, lng, Date.now());
    vehicles.push({
      provider: 'publibike',
      lat,
      lng,
      battery: null,
      range_m: null,
      vehicle_id: `publibike-freefloating:${raw.id}`,
      deep_link: null,
      rental_uris: { ios: null, android: null, web: null },
      ...(pricing ? { pricing } : {}),
      distance_m: distance,
    });
  }

  return { vehicles, stale: result.stale, observedAt: result.fetchedAt };
}

// The PubliBike app's station list counts the e-scooters docked at each
// station, without vehicle IDs. Each one becomes a marker at its station,
// numbered so that a count dropping from 3 to 2 removes only the third.
async function fetchPubliBikeStationVehicles(
  query: FeedQuery
): Promise<SourceVehicles> {
  if (query.providers && !query.providers.has('publibike')) {
    return { vehicles: [], stale: false, skipped: true };
  }

  if (!coverageIntersects(PUBLIBIKE_STATION_COVERAGE, query.bounds)) {
    return { vehicles: [], stale: false, skipped: true };
  }

  const result = await fetchJson<unknown>(PUBLIBIKE_STATIONS_URL, {
    revalidate: STATUS_REVALIDATE_SECONDS,
  });
  if (!Array.isArray(result.data)) {
    throw new Error('PubliBike stations response is not an array');
  }

  const vehicles: Vehicle[] = [];
  for (const station of result.data as PubliBikeStation[]) {
    const lat = station.latitude;
    const lng = station.longitude;
    const count = station.available_vehicles?.find(entry => entry.type === PUBLIBIKE_ESCOOTER_TYPE)?.count;
    if (
      station.out_of_service !== false ||
      typeof station.id !== 'string' || station.id.length === 0 ||
      !Number.isInteger(count) || count! <= 0 || count! > STATION_MAX_SCOOTERS ||
      lat == null || lng == null ||
      !Number.isFinite(lat) || !Number.isFinite(lng) ||
      !PUBLIBIKE_STATION_COVERAGE.some(bounds => boundsContainPoint(bounds, lat, lng)) ||
      !boundsContainPoint(query.bounds, lat, lng)
    ) continue;

    const distance = query.origin
      ? Math.round(haversineM(query.origin[0], query.origin[1], lat, lng) * 10) / 10
      : null;
    // PubliBike's listed price, which is Biel's: Locarno's scooters can't be paid per ride.
    const pricing = listedPricing('publibike-station', lat, lng, Date.now());
    for (let index = 1; index <= count!; index++) {
      vehicles.push({
        provider: 'publibike',
        lat,
        lng,
        battery: null,
        range_m: null,
        vehicle_id: `publibike-station:${station.id}:${index}`,
        deep_link: null,
        rental_uris: { ios: null, android: null, web: null },
        ...(pricing ? { pricing } : {}),
        distance_m: distance,
      });
    }
  }

  return { vehicles, stale: result.stale, observedAt: result.fetchedAt };
}

// Zürich's free-floating scooters and the station scooters of Biel and Locarno
// come from two endpoints of the same app; their areas do not overlap.
async function fetchPubliBikeVehicles(query: FeedQuery): Promise<SourceVehicles> {
  const results = await Promise.all([fetchPubliBikeFreeFloatingVehicles(query), fetchPubliBikeStationVehicles(query)]);
  const available = results.filter(result => !result.skipped);
  if (!available.length) return { vehicles: [], stale: false, skipped: true };
  return {
    observedAt: Math.min(...available.map(result => result.observedAt ?? Date.now())),
    vehicles: available.flatMap(result => result.vehicles),
    stale: available.some(result => result.stale),
  };
}

async function fetchRegionalSystemVehicles(
  system: RegionalScooterSystem,
  query: FeedQuery
): Promise<SourceVehicles> {
  if (isAppMapSystem(system)) throw new Error('App map regions require the Node snapshot collector');
  const bounds = boundsIntersection(system.bounds, query.bounds);
  if (!bounds) return { vehicles: [], stale: false, skipped: true };
  return fetchRegionalSystemFeeds(system, query, bounds).catch(skipPausedDottRegion);
}

async function fetchRegionalSystemFeeds(
  system: RegionalScooterSystem,
  query: FeedQuery,
  bounds: MapBounds
): Promise<SourceVehicles> {
  // OV-fiets: NS's own list while it lists locations, openOV's copy when it doesn't (nsOvFiets).
  const fromNs = system.nsOvFiets ? await fetchNsOvFietsBikes(system, query, bounds) : undefined;
  if (fromNs) return fromNs;
  if (system.tflBikePoint) return fetchBikePointVehicles(system, query, bounds);
  if (system.velospotStations) return fetchVelospotStationBikes(system, query, bounds);
  if (system.urbanSharingDockGroups) return fetchDockGroupBikes(system, query, bounds);
  if (system.bordeauxVcub) return fetchVcubBikes(system, query, bounds);
  if (system.stadtradStations) return fetchStadtradBikes(system, query, bounds);
  if (system.crowVehicles) return fetchCrowBikes(system, query, bounds);
  const baseUrl = feedBase(system);
  const discovery = await fetchJson<DiscoveryFeed>(system.discoveryUrl, {
    validate: validateDiscovery,
    revalidate: METADATA_REVALIDATE_SECONDS,
  });
  const entries = discoveryFeedEntries(discovery.data);
  // The bikes carvelo lists one by one are those its stations count (listsDockedBikes).
  const statusUrl = system.listsDockedBikes ? null : discoveredFeedUrl(entries, 'vehicle_status', baseUrl) ??
    discoveredFeedUrl(entries, 'free_bike_status', baseUrl);
  const typesUrl = discoveredFeedUrl(entries, 'vehicle_types', baseUrl);
  // A docked bike share's stations are its data: Vélib' has neither a vehicle status nor types (dockedBikes).
  if (!system.dockedBikes && (!statusUrl || !typesUrl)) {
    throw new Error(`${system.id} discovery contains no supported scooter feeds`);
  }

  const types = typesUrl ? await fetchScooterTypes(typesUrl, system.provider)
    : { byId: new Map<string, VehicleType>(), shows: true, stale: false };
  // LastenVelo Freiburg's bikes all have a motor, which its feed's types leave out (motorisedBikes).
  if (system.motorisedBikes) for (const [id, type] of types.byId) types.byId.set(id, { ...type, propulsion_type: 'electric_assist' });
  const feedTypes = new Set(types.byId.keys());
  const typesById = system.dockedBikes
    ? new Map([...types.byId, ...DOCKED_BIKE_TYPES.map(type => [type.vehicle_type_id,
      system.untypedEbikes ? { ...type, propulsion_type: 'electric_assist' } : type] as const)])
    : types.byId;
  if (!types.shows && !system.dockedBikes) {
    return { vehicles: [], stale: discovery.stale || types.stale, skipped: true };
  }

  // One that stands still is read as of its own time, which the map then says (standsStill).
  const maximumAgeMs = system.standsStill ? STANDS_STILL_MAX_AGE_MS : VEHICLE_MAX_AGE_MS;
  const [status, plans, docked, stations] = await Promise.all([
    statusUrl ? fetchJson<StatusFeed>(statusUrl, {
      validate: value => { if (!isEmptyUndatedStatus(value) && !isLeftoverStatus(value)) validateVehicleStatus(value, maximumAgeMs); },
      revalidate: system.statusSeconds ?? STATUS_REVALIDATE_SECONDS,
    }) : undefined,
    // Another operator's feed prices the ride at its own fares, not the ones the provider's riders pay.
    fetchPricingPlans(system.feedOperator ? null : discoveredFeedUrl(entries, 'system_pricing_plans', baseUrl), {
      source: system.id,
      country: system.country,
    }),
    system.dockedBikes ? fetchDockedBikes(system, entries, baseUrl, feedTypes, typesById)
      : system.stationScooters ? fetchDockedScooters(system, entries, baseUrl, typesById) : undefined,
    system.bikeStations && !system.dockedBikes ? fetchBikeStations(system, entries, baseUrl) : undefined,
  ]);
  if (status && !Array.isArray(status.data.data?.bikes) && !Array.isArray(status.data.data?.vehicles)) {
    throw new Error(`${system.id} status contains no vehicle array`);
  }
  // No scooter out and no time: Bird's town out of season or under snow is empty, not failing. So is a town Bird has
  // left with a few scooters still listed, none of which could be rented in the last day. A docked share's bikes are
  // at its stations, whatever its vehicle status lists.
  if (status && !system.dockedBikes && (isEmptyUndatedStatus(status.data) || isLeftoverStatus(status.data))) {
    return { vehicles: [], stale: discovery.stale || types.stale || status.stale, skipped: true };
  }

  // HSL's depot bikes, listed at no station, are not to rent (stationedBikesOnly).
  const listed = (status ? rawVehicles(status.data) : []).filter(raw => !system.stationedBikesOnly || raw.station_id)
    .map(raw => system.untypedFreeBikes ? { ...raw, vehicle_type_id: raw.vehicle_type_id ?? DOCKED_BIKE_TYPE } : raw);
  const raw = docked ? [...listed, ...docked.vehicles] : listed;
  const strayIds = strayVehicleIds(system, raw);
  const places = docked?.places ?? stations;
  return {
    observedAt: Math.min(status ? fetchedStatusObservedAt(status, Date.now(), maximumAgeMs) : Infinity, docked?.observedAt ?? Infinity),
    vehicles: (await pricedScooters(plans, (prices, unlisted) => filterVehicles(system.id, raw, typesById, {
      ...query,
      bounds,
    // By the feed's own types: a docked share's two (DOCKED_BIKE_TYPES) beside them would each be a second type of a kind.
    }, prices, unlinkedPlans(system.provider, types.byId, prices), unlisted, places)))
      // A bike feed's few scooters, as the three Voi lists at one spot in Brussels, are not its own to show.
      .filter(vehicle => systemServesPoint(system, vehicle.lat, vehicle.lng) && (!system.bikesOnly || isBike(vehicle))),
    stale: discovery.stale || types.stale || Boolean(status?.stale) || Boolean(docked?.stale),
    ...(strayIds.length ? { strayIds } : {}),
    ...(places ? { stations: [...places.values()] } : {}),
  };
}

/**
 * The stations of a feed that docks its bikes (bikeStations), by their id in the feed; undefined where they cannot be
 * read, its docked bikes then shown as free ones rather than the feed failing.
 */
async function fetchBikeStations(
  system: RegionalScooterSystem,
  entries: DiscoveryFeedEntry[],
  baseUrl: string
): Promise<Map<string, StationPlace> | undefined> {
  const informationUrl = discoveredFeedUrl(entries, 'station_information', baseUrl);
  const statusUrl = discoveredFeedUrl(entries, 'station_status', baseUrl);
  try {
    if (!informationUrl || !statusUrl) throw new Error(`${system.id} discovery contains no station feeds`);
    const [information, status] = await Promise.all([
      fetchJson<StationInformation>(informationUrl, { validate: validateStations, revalidate: METADATA_REVALIDATE_SECONDS }),
      fetchJson<StationStatus>(statusUrl, { validate: validateStations, revalidate: STATUS_REVALIDATE_SECONDS }),
    ]);
    const places = stationPlaces(system.id, system.provider, information.data,
      system.docksHoldBikes ? withFreeDocks(status.data) : status.data,
      (lat, lng) => systemServesPoint(system, lat, lng), system.country.toLowerCase());
    // A docked share that lists its bikes one by one, as levélo in Marseille, is one all the same: every bike to rent
    // stands at a dock, dozens on one point, and its signs are drawn from zoom 16 as those of dockedShare are.
    if (system.stationedBikesOnly) for (const place of places.values()) place.docked_share = true;
    return places;
  } catch (error) {
    console.warn(JSON.stringify({ event: 'bike_stations_failed', feed: system.id,
      error: error instanceof Error ? error.message : String(error) }));
    return undefined;
  }
}

// Farther than any van takes a scooter: 3electra puts Kyiv's in Lima, 12,000 km away
// (ukrainian-scooter-feeds.md), and they come back metres from where they left.
const STRAY_DISTANCE_M = 1_000_000;

/** The ids of the vehicles a feed puts so far from its system's bounds that they can't be there. */
function strayVehicleIds(system: RegionalScooterSystem, vehicles: RawVehicle[]): string[] {
  const { south, north, west, east } = system.bounds;
  return vehicles.flatMap(raw => {
    const lat = raw.lat;
    const lng = raw.lon ?? raw.lng;
    if (lat == null || lng == null || !Number.isFinite(lat) || !Number.isFinite(lng)) return [];
    const nearestLat = Math.min(Math.max(lat, south), north);
    const nearestLng = Math.min(Math.max(lng, west), east);
    if (haversineM(lat, lng, nearestLat, nearestLng) <= STRAY_DISTANCE_M) return [];
    const id = vehicleId(system.id, raw);
    return id ? [id] : [];
  });
}

/** The scooters docked at the stations of a system whose catalog entry has stationScooters. */
async function fetchDockedScooters(
  system: RegionalScooterSystem,
  entries: DiscoveryFeedEntry[],
  baseUrl: string,
  types: Map<string, VehicleType>
): Promise<{ vehicles: RawVehicle[]; places?: undefined; observedAt: number; stale: boolean }> {
  const informationUrl = discoveredFeedUrl(entries, 'station_information', baseUrl);
  const statusUrl = discoveredFeedUrl(entries, 'station_status', baseUrl);
  if (!informationUrl || !statusUrl) {
    throw new Error(`${system.id} discovery contains no station feeds`);
  }
  const [information, status] = await Promise.all([
    fetchJson<StationInformationFeed>(informationUrl, { validate: validateStations, revalidate: METADATA_REVALIDATE_SECONDS }),
    fetchJson<StationStatusFeed>(statusUrl, {
      validate: value => { validateStations(value); statusObservedAt(value); },
      revalidate: STATUS_REVALIDATE_SECONDS,
    }),
  ]);
  return {
    vehicles: dockedScooters(information.data, status.data, typeId => isElectricScooter(types.get(typeId), system.provider)),
    observedAt: fetchedStatusObservedAt(status),
    stale: information.stale || status.stale,
  };
}

/**
 * The bikes docked at the stations of a docked bike share (dockedBikes), and its scooters there where it docks them too
 * (stationScooters, Divvy's in Chicago), with its stations, which the map draws. Unlike fetchBikeStations', a failure
 * fails the feed: its stations are its data.
 */
async function fetchDockedBikes(
  system: RegionalScooterSystem,
  entries: DiscoveryFeedEntry[],
  baseUrl: string,
  feedTypes: ReadonlySet<string>,
  types: Map<string, VehicleType>
): Promise<{ vehicles: RawVehicle[]; places: Map<string, StationPlace>; observedAt: number; stale: boolean }> {
  const informationUrl = discoveredFeedUrl(entries, 'station_information', baseUrl);
  const statusUrl = discoveredFeedUrl(entries, 'station_status', baseUrl);
  if (!informationUrl || !statusUrl) {
    throw new Error(`${system.id} discovery contains no station feeds`);
  }
  const [information, status] = await Promise.all([
    fetchJson<DockedStationInformation>(informationUrl, { validate: validateDockedStations, revalidate: METADATA_REVALIDATE_SECONDS }),
    fetchJson<DockedStationStatus>(statusUrl, {
      validate: value => { validateDockedStations(value); statusObservedAt(dockedStatusTime(value)); },
      revalidate: system.statusSeconds ?? STATUS_REVALIDATE_SECONDS,
    }),
  ]);
  return {
    ...dockedShare(system, information.data, system.nsOvFiets ? withOvEbikes(information.data, status.data) : status.data, feedTypes, types),
    observedAt: fetchedStatusObservedAt({ data: dockedStatusTime(status.data), failure: status.failure }),
    stale: information.stale || status.stale,
  };
}

/** A docked share's bikes, each at its station, and its stations, from station feeds as GBFS writes them. */
function dockedShare(
  system: RegionalScooterSystem,
  information: DockedStationInformation,
  status: DockedStationStatus,
  feedTypes: ReadonlySet<string>,
  types: ReadonlyMap<string, VehicleType>
): { vehicles: RawVehicle[]; places: Map<string, StationPlace> } {
  const stationInformation = withoutStations(withStringIds(information), system.testStations);
  const stationStatus = withStringIds(system.docksHoldBikes ? withFreeDocks(status as StationStatus) as DockedStationStatus : status);
  const kindOf = (typeId: string) => {
    const kind = gbfsVehicleKind(types.get(typeId), system.provider);
    return kind === 'scooter' && !system.stationScooters ? null : kind;
  };
  const places = stationPlaces(system.id, system.provider, stationInformation as StationInformation, stationStatus as StationStatus,
    (lat, lng) => systemServesPoint(system, lat, lng), system.country.toLowerCase());
  // A bike that goes back to the station it was taken from, as each of carvelo's, needs no empty dock elsewhere: a
  // station's "0 docks" would send the rider away from the one place that takes it.
  const roundTrips = feedTypes.size > 0 && [...feedTypes].every(id => types.get(id)?.return_constraint === 'roundtrip_station');
  // Its signs are drawn from zoom 16, where its dozens of bikes on one point would be fanned out as dots.
  for (const place of places.values()) {
    place.docked_share = true;
    if (roundTrips) delete place.docks;
  }
  const vehicles = dockedVehicles(stationInformation, stationStatus, feedTypes, kindOf);
  // In its winter break, with no bike at any station, a share is closed whatever its stations say: all winter the 75
  // of Trondheim Bysykkel say they rent, each with 0 bikes.
  if (!vehicles.length && feedPaused(`${regionalSource(system)}:${system.id}`, Date.now())) {
    for (const place of places.values()) place.renting = false;
  }
  return { vehicles, places };
}

const DOCKED_TYPES_BY_ID = new Map<string, VehicleType>(DOCKED_BIKE_TYPES.map(type => [type.vehicle_type_id, type]));
const VELOSPOT_TYPES_BY_ID = new Map<string, VehicleType>(VELOSPOT_BIKE_TYPES.map(type => [type.vehicle_type_id, type]));

/**
 * A docked share read from TfL's BikePoint API (tflBikePoint), Santander Cycles in London: one request, its
 * discoveryUrl, lists every docking station with its bikes, e-bikes and empty docks, read as a GBFS docked share's
 * station feeds (fetchDockedBikes). It is a station status, fresh for 30 seconds as TfL's own max-age says, so a
 * collection asks for it once and no more often than a GBFS share asks for its station status. Its time is the latest
 * change of any station, and it fails, as a GBFS share's out-of-date station status does, when that is too old.
 */
async function fetchBikePointVehicles(
  system: RegionalScooterSystem,
  query: FeedQuery,
  bounds: MapBounds
): Promise<SourceVehicles> {
  const points = await fetchJson<unknown>(system.discoveryUrl, {
    validate: value => { validateBikePoints(value); statusObservedAt(bikePointTime(value)); },
    revalidate: STATUS_REVALIDATE_SECONDS,
  });
  const { information, status } = bikePointStations(points.data);
  const { vehicles, places } = dockedShare(system, information, status, new Set(), DOCKED_TYPES_BY_ID);
  return {
    observedAt: fetchedStatusObservedAt({ data: status, failure: points.failure }),
    vehicles: filterVehicles(system.id, vehicles, DOCKED_TYPES_BY_ID, { ...query, bounds }, NO_PLANS, undefined, undefined, places)
      .filter(vehicle => systemServesPoint(system, vehicle.lat, vehicle.lng) && isBike(vehicle)),
    stale: points.stale,
    stations: [...places.values()],
  };
}

/**
 * PubliBike's station bikes, Velospot's among them (velospotStations): its app's station list, its discoveryUrl, read as a
 * GBFS docked share's station feeds (src/lib/velospotStations.ts). It is the list the 'publibike-stations' feed reads for
 * its e-scooters, asked for as that feed asks, so the one document serves both: a collection of either within 30 seconds
 * of the other's request sends none. It gives no time: its stations are as of when it was read, as the e-scooters are.
 */
async function fetchVelospotStationBikes(
  system: RegionalScooterSystem,
  query: FeedQuery,
  bounds: MapBounds
): Promise<SourceVehicles> {
  const result = await fetchJson<unknown>(system.discoveryUrl, { revalidate: STATUS_REVALIDATE_SECONDS });
  validateVelospotStations(result.data);
  const { information, status } = velospotStations(result.data);
  const { vehicles, places } = dockedShare(system, information, status, new Set(VELOSPOT_TYPES_BY_ID.keys()), VELOSPOT_TYPES_BY_ID);
  return {
    observedAt: result.fetchedAt,
    vehicles: filterVehicles(system.id, vehicles, VELOSPOT_TYPES_BY_ID, { ...query, bounds }, NO_PLANS, undefined, undefined, places)
      .filter(vehicle => systemServesPoint(system, vehicle.lat, vehicle.lng) && isBike(vehicle)),
    stale: result.stale,
    stations: [...places.values()],
  };
}

/** NS's list of OV-fiets' locations (src/lib/nsOvFiets.ts), with the key the cache alone has. */
export const nsOvFietsClient = new NsOvFietsClient({ key: () => process.env.NS_API_KEY });

/**
 * OV-fiets' bikes from NS's own list (nsOvFiets), as of when NS answered, which it asks for at most once a minute; or
 * undefined, for openOV's copy to be read, where there is no key, or NS lists no location in the system, or can't be
 * read. Both sources having nothing is then openOV's failure, as before NS was read: the map says OV-fiets isn't sharing
 * data, never that its stations are empty. Each change of what NS gives is logged once.
 */
async function fetchNsOvFietsBikes(
  system: RegionalScooterSystem,
  query: FeedQuery,
  bounds: MapBounds
): Promise<SourceVehicles | undefined> {
  if (!nsOvFietsClient.keyed) return undefined;
  let reading: NsOvFietsReading;
  try {
    reading = await nsOvFietsClient.read();
  } catch (error) {
    if (error instanceof NsOvFietsEmptyError) nsOvFietsClient.note('empty');
    else nsOvFietsClient.note('failed', { error: error instanceof Error ? error.message : String(error) });
    return undefined;
  }
  const { vehicles, places } = dockedShare(system, reading.information, reading.status, new Set(), DOCKED_TYPES_BY_ID);
  if (!places.size) {
    nsOvFietsClient.note('empty', { listed: reading.information.data.stations.length });
    return undefined;
  }
  nsOvFietsClient.note('listing', { stations: places.size });
  return {
    observedAt: reading.readAt,
    vehicles: filterVehicles(system.id, vehicles, DOCKED_TYPES_BY_ID, { ...query, bounds }, NO_PLANS, undefined, undefined, places)
      .filter(vehicle => systemServesPoint(system, vehicle.lat, vehicle.lng) && isBike(vehicle)),
    stale: false,
    stations: [...places.values()],
  };
}

/**
 * A docked share read from Urban Sharing's rider API (urbanSharingDockGroups), Malmö by bike: one request, its
 * discoveryUrl, lists every dock group with its bikes by category and empty docks, read as a GBFS docked share's station
 * feeds (src/lib/urbanSharingDockGroups.ts). It gives no time: its stations are as of when it was read, as Velospot's.
 */
async function fetchDockGroupBikes(
  system: RegionalScooterSystem,
  query: FeedQuery,
  bounds: MapBounds
): Promise<SourceVehicles> {
  const result = await fetchJson<unknown>(system.discoveryUrl, { validate: validateDockGroups, revalidate: STATUS_REVALIDATE_SECONDS });
  const { information, status } = dockGroupStations(result.data);
  const { vehicles, places } = dockedShare(system, information, status, new Set(), DOCKED_TYPES_BY_ID);
  return {
    observedAt: result.fetchedAt,
    vehicles: filterVehicles(system.id, vehicles, DOCKED_TYPES_BY_ID, { ...query, bounds }, NO_PLANS, undefined, undefined, places)
      .filter(vehicle => systemServesPoint(system, vehicle.lat, vehicle.lng) && isBike(vehicle)),
    stale: result.stale,
    stations: [...places.values()],
  };
}

/**
 * A docked share read from Bordeaux Métropole's open dataset of its stations (bordeauxVcub), Le Vélo par TBM: one request,
 * its discoveryUrl, exports every station with its bikes, e-bikes and empty docks, read as a GBFS docked share's station
 * feeds (src/lib/bordeauxVcub.ts). Its time is the dataset's last update, and it fails, as a GBFS share's out-of-date
 * station status does, when that is too old.
 */
async function fetchVcubBikes(
  system: RegionalScooterSystem,
  query: FeedQuery,
  bounds: MapBounds
): Promise<SourceVehicles> {
  const result = await fetchJson<unknown>(system.discoveryUrl, {
    validate: value => { validateVcubStations(value); statusObservedAt(vcubTime(value)); },
    revalidate: STATUS_REVALIDATE_SECONDS,
  });
  const { information, status } = vcubStations(result.data);
  const { vehicles, places } = dockedShare(system, information, status, new Set(), DOCKED_TYPES_BY_ID);
  return {
    observedAt: fetchedStatusObservedAt({ data: status, failure: result.failure }),
    vehicles: filterVehicles(system.id, vehicles, DOCKED_TYPES_BY_ID, { ...query, bounds }, NO_PLANS, undefined, undefined, places)
      .filter(vehicle => systemServesPoint(system, vehicle.lat, vehicle.lng) && isBike(vehicle)),
    stale: result.stale,
    stations: [...places.values()],
  };
}

const CROW_TYPES_BY_ID = new Map<string, VehicleType>(CROW_TYPES.map(type => [type.vehicle_type_id, type]));

/**
 * An operator's bikes in the Netherlands, read from CROW's list of the country's shared vehicles (crowVehicles): one
 * request, its discoveryUrl, lists every operator's, and each of the systems read from it takes its own provider's
 * (src/lib/crowVehicles.ts). They are as of the list's time, and the feed fails, rather than show old bikes, when that is
 * too old.
 */
async function fetchCrowBikes(
  system: RegionalScooterSystem,
  query: FeedQuery,
  bounds: MapBounds
): Promise<SourceVehicles> {
  const result = await fetchJson<unknown>(system.discoveryUrl, {
    validate: value => { validateCrowVehicles(value); statusObservedAt(value); },
    revalidate: STATUS_REVALIDATE_SECONDS,
  });
  return {
    observedAt: fetchedStatusObservedAt(result),
    vehicles: filterVehicles(system.id, crowBikes(result.data, system.provider), CROW_TYPES_BY_ID, { ...query, bounds })
      .filter(vehicle => systemServesPoint(system, vehicle.lat, vehicle.lng) && isBike(vehicle)),
    stale: result.stale,
  };
}

const STADTRAD_TYPES_BY_ID = new Map<string, VehicleType>(STADTRAD_TYPES.map(type => [type.vehicle_type_id, type]));

/**
 * StadtRAD Hamburg, read from the city's open data (stadtradStations): one request, its discoveryUrl, lists every station
 * with its bikes and electric cargo bikes, read as a GBFS docked share's station feeds (src/lib/stadtradStations.ts). Its
 * time is when a count last moved, and it fails, as a GBFS share's out-of-date station status does, when that is too old.
 */
async function fetchStadtradBikes(
  system: RegionalScooterSystem,
  query: FeedQuery,
  bounds: MapBounds
): Promise<SourceVehicles> {
  const result = await fetchJson<unknown>(system.discoveryUrl, {
    validate: value => { validateStadtradStations(value); statusObservedAt(stadtradTime(value)); },
    revalidate: STADTRAD_REVALIDATE_SECONDS,
  });
  const { information, status } = stadtradStations(result.data);
  const { vehicles, places } = dockedShare(system, information, status, new Set(STADTRAD_TYPES_BY_ID.keys()), STADTRAD_TYPES_BY_ID);
  return {
    observedAt: fetchedStatusObservedAt({ data: status, failure: result.failure }),
    vehicles: filterVehicles(system.id, vehicles, STADTRAD_TYPES_BY_ID, { ...query, bounds }, NO_PLANS, undefined, undefined, places)
      .filter(vehicle => systemServesPoint(system, vehicle.lat, vehicle.lng) && isBike(vehicle)),
    stale: result.stale,
    stations: [...places.values()],
  };
}

// Dott pauses a region out of season, as Tignes until the snow, and answers
// 403 ERR_REGION_OFFLINE until it reopens: no scooters there, not a broken feed.
function skipPausedDottRegion(error: unknown): SourceVehicles {
  if (
    error instanceof UpstreamHttpError && error.status === 403 &&
    error.host === 'gbfs.api.ridedott.com' && error.code === 'ERR_REGION_OFFLINE'
  ) return { vehicles: [], stale: false, skipped: true };
  throw error;
}

async function fetchRegionalVehicles(query: FeedQuery, country: ScooterCountry): Promise<SourceVehicles> {
  // Lime's standby groups are the cache's alone: here the national feed stands for their towns.
  const systems = REGIONAL_SCOOTER_SYSTEMS.filter(system => (
    system.country === country && (!query.providers || query.providers.has(system.provider)) && !standbyNationalFeed(system.id) &&
    coverageIntersects(serviceAreas(system).map(area => area.bounds), query.bounds)
  ));
  if (systems.length === 0) return { vehicles: [], stale: false, skipped: true };

  const available: SourceVehicles[] = [];
  const failedSources: string[] = [];
  // Country-level views should not open dozens of concurrent upstream requests.
  let nextSystem = 0;
  await Promise.all(Array.from({ length: Math.min(4, systems.length) }, async () => {
    while (nextSystem < systems.length) {
      const system = systems[nextSystem++];
      try {
        available.push(await fetchRegionalSystemVehicles(system, query));
      } catch (error) {
        const id = `${regionalSource(system)}:${system.id}`;
        // In its seasonal pause, an operator is expected to be quiet (seasonalPauses.ts).
        if (!feedPaused(id, Date.now())) failedSources.push(id);
        logFallback(system.id, error);
      }
    }
  }));

  const served = available.filter(result => !result.skipped);
  if (served.length === 0 && failedSources.length > 0) {
    throw new ScooterFeedsUnavailableError(failedSources.sort());
  }
  return {
    observedAt: Math.min(...served.map(result => result.observedAt ?? Date.now())),
    vehicles: served.flatMap(result => result.vehicles),
    stale: served.some(result => result.stale),
    skipped: served.length === 0,
    failedSources: failedSources.sort(),
  };
}

function nationalSourceIsRelevant(query: FeedQuery): boolean {
  if (!coverageIntersects([SWISS_MOBILITY_BOUNDS], query.bounds)) return false;
  if (!query.providers) return true;
  return [...query.providers].some(provider => !['hopp', 'pony', 'zeus'].includes(provider));
}

function sourceStatus(result: PromiseSettledResult<SourceVehicles>): FeedSourceStatus {
  if (result.status === 'rejected') return 'failed';
  if (result.value.skipped) return 'skipped';
  if (result.value.failedSources?.length) return 'partial';
  return result.value.stale ? 'stale' : 'fresh';
}

function compareVehicles(a: Vehicle, b: Vehicle): number {
  if (a.distance_m !== null && b.distance_m !== null && a.distance_m !== b.distance_m) {
    return a.distance_m - b.distance_m;
  }
  if (a.distance_m !== null) return -1;
  if (b.distance_m !== null) return 1;

  return a.provider.localeCompare(b.provider) ||
    (a.vehicle_id ?? '').localeCompare(b.vehicle_id ?? '') ||
    a.lat - b.lat ||
    a.lng - b.lng;
}

function logSourceFailure(source: string, reason: unknown): void {
  const message = reason instanceof Error ? reason.message : String(reason);
  console.error(JSON.stringify({ event: 'scooter_feed_failure', source, message }));
}

function logFallback(source: string, reason: unknown): void {
  const message = reason instanceof Error ? reason.message : String(reason);
  console.warn(JSON.stringify({ event: 'scooter_feed_fallback', source, message }));
}

export async function fetchScooters(query: FeedQuery): Promise<ScooterFetchResult> {
  if (query.outsideCoverage) {
    return {
      vehicles: [],
      meta: {
        partial: false,
        stale: false,
        failedSources: [],
        sources: skippedSources(),
      },
    };
  }

  const countries = Object.keys(COUNTRY_SOURCES) as ScooterCountry[];
  const [nationalResult, hoppResult, publibikeResult, ...countryResults] = await Promise.allSettled([
    nationalSourceIsRelevant(query)
      ? fetchNationalVehicles({
        ...query,
        bounds: boundsIntersection(query.bounds, SWISS_MOBILITY_BOUNDS)!,
      })
      : Promise.resolve<SourceVehicles>({ vehicles: [], stale: false, skipped: true }),
    fetchHoppVehicles(query),
    fetchPubliBikeVehicles(query),
    ...countries.map(country => fetchRegionalVehicles(query, country)),
  ]);

  const sourceResults: Array<readonly [ScooterSource, PromiseSettledResult<SourceVehicles>]> = [
    ['national', nationalResult],
    ['hopp', hoppResult],
    ['publibike', publibikeResult],
    ...countries.map((country, index) => [COUNTRY_SOURCES[country], countryResults[index]] as const),
  ];
  const failedSources: string[] = [];
  let rejectedSourceCount = 0;
  for (const [source, result] of sourceResults) {
    if (result.status === 'rejected') {
      rejectedSourceCount++;
      logSourceFailure(source, result.reason);
      failedSources.push(...(result.reason instanceof ScooterFeedsUnavailableError
        ? result.reason.failedSources
        : [source]));
    }
  }

  const attemptedSourceCount = sourceResults.filter(([, result]) => (
    result.status === 'rejected' || !result.value.skipped
  )).length;
  if (attemptedSourceCount > 0 && rejectedSourceCount === attemptedSourceCount) {
    throw new ScooterFeedsUnavailableError(failedSources);
  }

  for (const [, result] of sourceResults) {
    if (result.status === 'fulfilled') {
      failedSources.push(...(result.value.failedSources ?? []));
    }
  }

  const vehicles = sourceResults.flatMap(([, result]) => (
    result.status === 'fulfilled' ? result.value.vehicles : []
  ));

  const unique = new Map<string, Vehicle>();
  for (const vehicle of vehicles) {
    const key = vehicle.vehicle_id
      ? `${vehicle.provider}:${vehicle.vehicle_id}`
      : `${vehicle.provider}:${vehicle.lat}:${vehicle.lng}`;
    unique.set(key, vehicle);
  }

  const filtered = [...unique.values()]
    .filter(vehicle => wantsKind(query.vehicleKinds, vehicle) && passesMinimums(vehicle, query, batteryFullRange))
    .sort(compareVehicles);
  // Of the scooters collected, whatever the minimum: unlike the cache, this route collects only the
  // providers asked for.
  const batteryRanges = addBatteryRanges({}, unique.values());

  const sources = Object.fromEntries(sourceResults.map(([source, result]) => [source, sourceStatus(result)])) as
    Record<ScooterSource, FeedSourceStatus>;
  return {
    vehicles: filtered,
    ...(Object.keys(batteryRanges).length ? { batteryRanges } : {}),
    meta: {
      expiresAt: new Date(Math.min(Date.now(), ...sourceResults.flatMap(([, result]) =>
        result.status === 'fulfilled' && !result.value.skipped && result.value.observedAt !== undefined
          ? [result.value.observedAt] : [])) + VEHICLE_MAX_AGE_MS).toISOString(),
      partial: failedSources.length > 0,
      stale: sourceResults.some(([, result]) => result.status === 'fulfilled' && result.value.stale),
      failedSources,
      sources,
    },
  };
}
