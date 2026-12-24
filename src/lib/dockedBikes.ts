// The bikes of a docked bike share (dockedBikes in the catalogs; docs/bikes-beta.md, "Stations"): its station status
// counts them at each station, without ids, and its vehicle status, where it has one, lists none of them (Lyft's lists
// its free e-bikes alone). Each is a bike at its station, counted on the station's sign as a bike that says where it is
// docked would be.

import type { GbfsVehicleType } from './scooterTypes';

/** The types of a share's counts where its feed has none of its own, as Vélib's. */
export const DOCKED_BIKE_TYPE = 'docked:bike';
export const DOCKED_EBIKE_TYPE = 'docked:ebike';
export const DOCKED_BIKE_TYPES: readonly GbfsVehicleType[] = [
  { vehicle_type_id: DOCKED_BIKE_TYPE, form_factor: 'bicycle', propulsion_type: 'human' },
  { vehicle_type_id: DOCKED_EBIKE_TYPE, form_factor: 'bicycle', propulsion_type: 'electric_assist' },
];

// Far above any real station: OV-fiets' biggest, at Utrecht Centraal, held 863 bikes on 3 December 2026, and 13 of its
// stations more than 300; Citi Bike's biggest held 114 on 1 December 2026, Vélib's 61. They bound the vehicles a
// malformed count can make.
export const STATION_MAX_BIKES = 2_000;
export const STATION_MAX_SCOOTERS = 50;

type Flag = boolean | 0 | 1 | undefined;
const isSet = (value: Flag) => value === true || value === 1;

export interface DockedStationInformation {
  last_updated?: number | string;
  lastUpdatedOther?: number;
  data?: { stations?: Array<{ station_id?: unknown; name?: unknown; lat?: unknown; lon?: unknown; rental_uris?: unknown }> };
}

export interface DockedStationStatus {
  last_updated?: number | string;
  lastUpdatedOther?: number;
  /** OV-fiets' (openOV's GBFS 1.0), which has it in place of last_updated. */
  last_update?: number;
  data?: { stations?: Array<{
    station_id?: unknown;
    is_installed?: Flag;
    is_renting?: Flag;
    vehicle_types_available?: Array<{ vehicle_type_id?: unknown; count?: unknown }>;
    num_bikes_available?: unknown;
    num_vehicles_available?: unknown;
    num_ebikes_available?: unknown;
    num_bikes_available_types?: unknown;
  }> };
}

export interface DockedVehicle {
  vehicle_id: string;
  vehicle_type_id: string;
  station_id: string;
  lat: number;
  lon: number;
  rental_uris?: { ios?: string; android?: string; web?: string };
}

const stationId = (id: unknown) => typeof id === 'string' ? id
  : typeof id === 'number' && Number.isSafeInteger(id) ? String(id) : undefined;

/** A station feed whose ids are strings or whole numbers, as Vélib's are (213688169). */
export function validateDockedStations(value: unknown): void {
  const stations = (value as DockedStationStatus | undefined)?.data?.stations;
  if (!Array.isArray(stations)) throw new Error('Station list is missing');
  for (const station of stations) {
    if (!station || typeof station !== 'object' || stationId(station.station_id) === undefined) throw new Error('Invalid station ID');
  }
}

/**
 * The time of a station status, where GBFS writes it, where Vélib' does (lastUpdatedOther, and no last_updated), or where
 * openOV's copy of OV-fiets' does (last_update, and no last_updated).
 */
export const dockedStatusTime = (value: unknown) => {
  const status = (value ?? {}) as DockedStationStatus;
  return { last_updated: status.last_updated ?? status.lastUpdatedOther ?? status.last_update };
};

/** A station feed with its ids as strings, as the stations of the other feeds have them (stationPlaces). */
export function withStringIds<T extends DockedStationInformation | DockedStationStatus>(feed: T): T {
  const stations = feed.data?.stations;
  if (!stations?.some(station => typeof station?.station_id === 'number')) return feed;
  return { ...feed, data: { ...feed.data, stations: stations.map(station => ({ ...station, station_id: stationId(station.station_id) })) } };
}

/** A share's stations but those that are no place to take a bike (RegionalScooterSystem.testStations): none of their bikes is read either. */
export function withoutStations(feed: DockedStationInformation, left: readonly string[] | undefined): DockedStationInformation {
  if (!left?.length) return feed;
  return { ...feed, data: { ...feed.data, stations: feed.data?.stations?.filter(station => !left.includes(stationId(station?.station_id) ?? '')) } };
}

const pairs = (...counts: Array<[string, number]>) => counts.filter(([, n]) => n > 0);
const count = (value: unknown) => typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : 0;

/**
 * A station's vehicles to rent, by type: by the feed's types where it counts them so (vehicle_types_available, as
 * Lyft's), else by Vélib's two kinds ("mechanical" and "ebike" in num_bikes_available_types), else its e-bikes among its
 * bikes (num_ebikes_available, or BCycle's "electric" in num_bikes_available_types, an object there), else its bikes, or
 * GBFS 3's vehicles, as pedal bikes.
 */
export function stationCounts(
  state: NonNullable<NonNullable<DockedStationStatus['data']>['stations']>[number],
  feedTypes: ReadonlySet<string>
): Array<[typeId: string, count: number]> {
  if (feedTypes.size && Array.isArray(state.vehicle_types_available)) {
    return state.vehicle_types_available.flatMap(({ vehicle_type_id: id, count: n }) =>
      typeof id === 'string' && feedTypes.has(id) && count(n) ? [[id, count(n)] as [string, number]] : []);
  }
  if (Array.isArray(state.num_bikes_available_types)) {
    const kinds = Object.assign({}, ...state.num_bikes_available_types.filter(kind => kind && typeof kind === 'object'));
    return pairs([DOCKED_BIKE_TYPE, count(kinds.mechanical)], [DOCKED_EBIKE_TYPE, count(kinds.ebike)]);
  }
  const bikes = count(state.num_bikes_available ?? state.num_vehicles_available);
  const electric = (state.num_bikes_available_types as { electric?: unknown } | null | undefined)?.electric;
  const ebikes = Math.min(count(electric ?? state.num_ebikes_available), bikes);
  return pairs([DOCKED_BIKE_TYPE, bikes - ebikes], [DOCKED_EBIKE_TYPE, ebikes]);
}

/** What a docked vehicle is, as gbfsVehicleKind says. */
export type DockedKind = 'scooter' | 'bike' | 'ebike';

/** The most of a kind a station may hold: a count above it is malformed and makes none. */
const MOST: Record<DockedKind, number> = { scooter: STATION_MAX_SCOOTERS, bike: STATION_MAX_BIKES, ebike: STATION_MAX_BIKES };

/**
 * The vehicles docked at a share's stations, of the kinds `kindOf` gives (null for a type not to show): each at its
 * station, with the station's links, numbered by kind so that a count dropping from 3 to 2 removes only the third, and a
 * bike docked or taken leaves the scooters' ids as they were (`station:<id>:<n>`, as before bikes; `station:<id>:ebike:<n>`).
 * A station not installed or not renting has none to hire.
 */
export function dockedVehicles(
  information: DockedStationInformation,
  status: DockedStationStatus,
  feedTypes: ReadonlySet<string>,
  kindOf: (typeId: string) => DockedKind | null
): DockedVehicle[] {
  const places = new Map((information.data?.stations ?? []).flatMap(station => {
    const id = stationId(station?.station_id);
    return id !== undefined ? [[id, station] as const] : [];
  }));
  const docked: DockedVehicle[] = [];
  for (const state of status.data?.stations ?? []) {
    const id = stationId(state?.station_id);
    const place = id !== undefined ? places.get(id) : undefined;
    if (!place || typeof place.lat !== 'number' || typeof place.lon !== 'number' ||
      !isSet(state.is_installed) || !isSet(state.is_renting)) continue;
    const links = place.rental_uris && typeof place.rental_uris === 'object'
      ? { rental_uris: place.rental_uris as DockedVehicle['rental_uris'] } : {};
    const numbers: Partial<Record<DockedKind, number>> = {};
    for (const [typeId, n] of stationCounts(state, feedTypes)) {
      const kind = kindOf(typeId);
      if (!kind || n > MOST[kind]) continue;
      for (let docks = 0; docks < n; docks++) {
        const number = numbers[kind] = (numbers[kind] ?? 0) + 1;
        docked.push({ vehicle_id: kind === 'scooter' ? `station:${id}:${number}` : `station:${id}:${kind}:${number}`,
          vehicle_type_id: typeId, station_id: id!, lat: place.lat, lon: place.lon, ...links });
      }
    }
  }
  return docked;
}
