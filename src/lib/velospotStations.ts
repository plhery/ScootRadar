// PubliBike's station bikes, and Velospot's, which it runs, are read from the list of stations its own app reads
// (https://velospot.info/customer/public/api/pbvsng/stations; velospotStations in the catalogs), the list whose e-scooters
// the 'publibike-stations' feed shows in Biel and Locarno (scooterFeeds.ts). Each station gives its id, its place, whether
// it is out of service and its vehicles by type, and neither its name nor a time. Read as a docked share's station feeds
// are written in GBFS (src/lib/dockedBikes.ts), its bikes and stations are a GBFS docked share's.
//
// The types, from the operator's own GBFS copy at MobiData BW (velospot_ch, whose stations are these by id and place):
// 1 its bikes, 2 its e-bikes, 3 its bikes with a battery of the rider's own ("hbike", pedalled), 4 its cargo e-bikes,
// 5 its e-scooters and 6 none at any station (2 December 2026). Every station there is virtual: a place to leave a bike,
// locked with its own lock, and no dock.
//
// One request lists them all: 1,683 stations, 440 kB of JSON, on 2 December 2026.

import { DOCKED_BIKE_TYPE, DOCKED_BIKE_TYPES, DOCKED_EBIKE_TYPE } from './dockedBikes';
import type { GbfsVehicleType } from './scooterTypes';

export interface VelospotStation {
  id?: unknown;
  latitude?: unknown;
  longitude?: unknown;
  out_of_service?: unknown;
  available_vehicles?: unknown;
}

const CARGO_EBIKE_TYPE = 'docked:cargo_ebike';
/** What its bikes are: a docked share's two kinds, and its cargo e-bikes. */
export const VELOSPOT_BIKE_TYPES: readonly GbfsVehicleType[] = [...DOCKED_BIKE_TYPES,
  { vehicle_type_id: CARGO_EBIKE_TYPE, form_factor: 'cargo_bicycle', propulsion_type: 'electric_assist' }];

/** Which of them each of its types is: its bikes and those with the rider's battery are pedalled. */
const KINDS: ReadonlyMap<unknown, string> = new Map([
  [1, DOCKED_BIKE_TYPE], [3, DOCKED_BIKE_TYPE], [2, DOCKED_EBIKE_TYPE], [4, CARGO_EBIKE_TYPE],
]);

/** A list of stations, each with an id, as the PubliBike app's station list answers. */
export function validateVelospotStations(value: unknown): void {
  if (!Array.isArray(value)) throw new Error('PubliBike stations response is not an array');
  for (const station of value) {
    if (!station || typeof station !== 'object' || typeof (station as VelospotStation).id !== 'string' ||
      !(station as VelospotStation).id) throw new Error('Invalid PubliBike station ID');
  }
}

interface StationInformation { station_id: string; lat: unknown; lon: unknown; is_virtual_station: true }
interface StationStatus {
  station_id: string;
  is_installed: true;
  is_renting: boolean;
  is_returning: boolean;
  num_bikes_available: number;
  vehicle_types_available: { vehicle_type_id: string; count: number }[];
}

const count = (value: unknown) => typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : 0;

/**
 * The stations as a docked share's station_information and station_status, by their own ids ("168"): each virtual, as the
 * operator's GBFS says, and unnamed, renting and returning unless it is out of service, as 44 were on 2 December 2026, 33
 * of Basel's among them, and its bikes by VELOSPOT_BIKE_TYPES, its cargo e-bikes last, so that the other e-bikes' numbers
 * are as without them (dockedVehicles). Its e-scooters are not among them: they are the 'publibike-stations' feed's.
 */
export function velospotStations(value: unknown): {
  information: { data: { stations: StationInformation[] } };
  status: { data: { stations: StationStatus[] } };
} {
  const information: StationInformation[] = [];
  const status: StationStatus[] = [];
  for (const station of Array.isArray(value) ? value as VelospotStation[] : []) {
    if (!station || typeof station !== 'object' || typeof station.id !== 'string' || !station.id) continue;
    const bikes = new Map(VELOSPOT_BIKE_TYPES.map(type => [type.vehicle_type_id, 0]));
    for (const entry of Array.isArray(station.available_vehicles) ? station.available_vehicles as unknown[] : []) {
      const { type, count: n } = (entry && typeof entry === 'object' ? entry : {}) as { type?: unknown; count?: unknown };
      const kind = KINDS.get(type);
      if (kind) bikes.set(kind, bikes.get(kind)! + count(n));
    }
    const open = station.out_of_service === false;
    information.push({ station_id: station.id, lat: station.latitude, lon: station.longitude, is_virtual_station: true });
    status.push({ station_id: station.id, is_installed: true, is_renting: open, is_returning: open,
      num_bikes_available: [...bikes.values()].reduce((sum, n) => sum + n, 0),
      vehicle_types_available: [...bikes].map(([vehicle_type_id, n]) => ({ vehicle_type_id, count: n })) });
  }
  return { information: { data: { stations: information } }, status: { data: { stations: status } } };
}
