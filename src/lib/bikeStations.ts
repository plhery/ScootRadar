// The stations of the apps whose bikes dock (docs/bikes-beta.md, "Stations"): where they are, whether they rent,
// and, in an answer, the bikes docked at each, counted from the bikes themselves.

import { haversineM } from './geo';
import { normalizeRentalUris } from './rentalLinks';
import type { BikeStation, Vehicle } from './types';

/**
 * A station as the cache keeps it, of a feed whose catalog entry has bikeStations: its bikes are not kept with it but
 * counted when an answer is made, from the bikes docked at it (Vehicle.station_id), so that the filters count them.
 */
export type StationPlace = Omit<BikeStation, 'bikes' | 'ebikes' | 'distance_m'>;

type Flag = boolean | 0 | 1 | undefined;
const isSet = (value: Flag) => value === true || value === 1;

export interface StationInformation {
  data?: { stations?: Array<{
    station_id?: unknown; name?: unknown; address?: unknown; lat?: unknown; lon?: unknown; is_virtual_station?: unknown;
    capacity?: unknown;
    rental_uris?: { ios?: unknown; android?: unknown; web?: unknown };
  }> };
}
export interface StationStatus {
  last_updated?: number | string;
  data?: { stations?: Array<{
    station_id?: unknown; is_installed?: Flag; is_renting?: Flag; is_returning?: Flag; num_docks_available?: unknown;
    num_bikes_available?: unknown; num_vehicles_available?: unknown; num_bikes_disabled?: unknown; num_vehicles_disabled?: unknown;
  }> };
}

/**
 * A station status whose free docks are all the docks, those with a bike in them too (RegionalScooterSystem.docksHoldBikes),
 * with the bikes at each station, broken ones as well, taken off them.
 */
export function withFreeDocks(status: StationStatus): StationStatus {
  const count = (value: unknown) => typeof value === 'number' && value > 0 ? value : 0;
  return { ...status, data: { ...status.data, stations: status.data?.stations?.map(state => typeof state?.num_docks_available === 'number'
    ? { ...state, num_docks_available: Math.max(0, state.num_docks_available
      - count(state.num_vehicles_available ?? state.num_bikes_available) - count(state.num_vehicles_disabled ?? state.num_bikes_disabled)) }
    : state) } };
}

/** A name as GBFS 2 writes it, or GBFS 3's in several languages, the one asked for first. */
function stationName(name: unknown, language: string): string {
  if (typeof name === 'string') return name.trim().slice(0, 120);
  if (Array.isArray(name)) {
    const named = name.find(entry => entry?.language === language) ?? name.find(entry => typeof entry?.text === 'string');
    return named ? stationName(named.text, language) : '';
  }
  return '';
}

/**
 * The apps whose virtual stations are unnamed: Lime names its parking spots in Paris "updated" and in Lille by codes
 * ("PP49", "YAODY"), Pony its bays by theirs ("marseille_parking_M01_07_zid9OK2JXRU"). The others name theirs as places.
 */
const CODED_SPOTS: ReadonlySet<string> = new Set(['lime', 'pony']);

/** A station's name as a rider reads it: MEVO's are codes ("SOP033"), and its address says where it is ("Polna 66/68, 81-740 Sopot"). */
function placeName(provider: string, station: { name?: unknown; address?: unknown }, virtual: boolean, language: string): string {
  if (virtual && CODED_SPOTS.has(provider)) return '';
  return (provider === 'mevo' && stationName(station.address, language)) || stationName(station.name, language);
}

/**
 * A feed's stations, by their id in the feed, where it says how each is (its station status): a station with no status
 * is left out, unknown, and so is a dock that says it is not installed. A station rents when it says so and, if it has
 * docks, is installed: Pony's virtual bays all say is_installed false, and rent (1 December 2026).
 */
export function stationPlaces(
  feedId: string,
  provider: string,
  information: StationInformation,
  status: StationStatus,
  serves: (lat: number, lng: number) => boolean,
  language: string
): Map<string, StationPlace> {
  const states = new Map((status.data?.stations ?? []).flatMap(state =>
    typeof state?.station_id === 'string' ? [[state.station_id, state] as const] : []));
  const places = new Map<string, StationPlace>();
  for (const station of information.data?.stations ?? []) {
    const { station_id: id, lat, lon } = station ?? {};
    if (typeof id !== 'string' || !id || typeof lat !== 'number' || typeof lon !== 'number' ||
      !Number.isFinite(lat) || !Number.isFinite(lon) || Math.abs(lat) > 90 || Math.abs(lon) > 180 || !serves(lat, lon)) continue;
    const state = states.get(id);
    if (!state) continue;
    const virtual = station.is_virtual_station === true;
    // A dock not installed is not on the street: Citi Bike lists 41 such, last heard of in 1970 (1 December 2026).
    if (!virtual && (state.is_installed === false || state.is_installed === 0)) continue;
    const free = state.num_docks_available;
    // nextbike's "0 docks free" at a station whose capacity it doesn't give is a place where no dock is counted: a third
    // of its fixed stations, all but two of Switzerland's, take bikes back and say so (22 December 2026).
    const uncounted = provider === 'nextbike' && free === 0 && !(typeof station.capacity === 'number' && station.capacity > 0);
    const docks = virtual ? undefined : state.is_returning === false || state.is_returning === 0 ? 0 : uncounted ? undefined
      : typeof free === 'number' && Number.isInteger(free) && free >= 0 ? free : undefined;
    const links = normalizeRentalUris(provider, station.rental_uris);
    places.set(id, {
      id: `${feedId}:${id}`, provider, name: placeName(provider, station, virtual, language), lat, lng: lon, virtual,
      renting: isSet(state.is_renting) && (virtual || isSet(state.is_installed)),
      ...(docks !== undefined ? { docks } : {}),
      ...(links.ios || links.android || links.web ? { rental_uris: links } : {}),
    });
  }
  return places;
}

/**
 * The stations of an answer: each in view, with the bikes of the answer docked at it counted, and its distance from
 * the request's origin. A station whose app is filtered out is not one of them.
 */
export function answerStations(
  places: Iterable<StationPlace>,
  vehicles: readonly Vehicle[],
  inView: (station: StationPlace) => boolean,
  origin?: readonly [number, number] | null
): BikeStation[] {
  const counts = new Map<string, { bikes: number; ebikes: number; cargo: number }>();
  for (const vehicle of vehicles) {
    if (!vehicle.station_id) continue;
    const count = counts.get(vehicle.station_id) ?? { bikes: 0, ebikes: 0, cargo: 0 };
    count.bikes++;
    if (vehicle.vehicle_type === 'ebike') count.ebikes++;
    if (vehicle.cargo) count.cargo++;
    counts.set(vehicle.station_id, count);
  }
  const stations: BikeStation[] = [];
  for (const place of places) {
    if (!inView(place)) continue;
    const { bikes, ebikes, cargo } = counts.get(place.id) ?? { bikes: 0, ebikes: 0, cargo: 0 };
    stations.push({ ...place, bikes, ebikes, ...(cargo > 0 ? { cargo } : {}),
      ...(origin ? { distance_m: Math.round(haversineM(origin[0], origin[1], place.lat, place.lng) * 10) / 10 } : {}) });
  }
  return stations;
}
