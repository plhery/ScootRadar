// StadtRAD Hamburg, the city's docked bike share (DB Connect), has a GBFS feed only through Deutsche Bahn's API
// Marketplace, with a key: its stations are read from Hamburg's own open data, the Urban Data Hub's SensorThings API
// (service HH_STA_StadtRad, Datenlizenz Deutschland Namensnennung 2.0, no key; stadtradStations in the catalogs). Each
// station is a Thing with its name and place, and each of its counts a Datastream (layerName Fahrraeder, and at 55 of
// them E-Lastenraeder, the electric cargo bikes) whose latest Observation is the bikes there. Read as a docked share's
// station feeds are written in GBFS (src/lib/dockedBikes.ts), its bikes and stations are a GBFS docked share's.
//
// One request lists them all: 428 counts of 373 stations, 250 kB of JSON (26 kB gzipped), on 23 December 2026, with
// 3,812 bikes and 47 cargo bikes. A count is written when it changes, so an old one is mostly a station where nobody came
// or went; five with bikes had not moved for four months or more, a festival's and a closed station's among them, and are
// left out by STADTRAD_STATION_DAYS. The counts together move every five minutes, but for some quiet nights, so the
// latest one is the time of the whole (stadtradTime).
//
// The city's copy stops altogether now and then, while its API goes on answering with the last counts: five times in the
// six weeks to 24 December 2026, the first four for 9 hours to nearly 5 days, each until a working day between 08:00 and
// 13:00 UTC. The bikes then leave the map, as nobody has newer counts without DB's key, and Sentry hears of it only
// once it outlasts them all (STALL_REPORT_DELAYS_MS in server/feedStateLog.ts).

import { localClock } from './rentalCurfews';
import type { GbfsVehicleType } from './scooterTypes';
import { sourceShapeError, watchSourceShape } from './sourceShape';

const READER = 'stadtrad-stations';
watchSourceShape(READER);

/** A station with bikes whose count hasn't moved for this long is closed: its bikes are not there to rent. */
export const STADTRAD_STATION_DAYS = 7;

/** What its counts are: StadtRAD's bikes are pedalled, its cargo bikes electric. */
export const STADTRAD_TYPES: readonly GbfsVehicleType[] = [
  { vehicle_type_id: 'bike', form_factor: 'bicycle', propulsion_type: 'human' },
  { vehicle_type_id: 'cargo', form_factor: 'cargo_bicycle', propulsion_type: 'electric_assist' },
];

const COUNTS = { Fahrraeder: 'bikes', 'E-Lastenraeder': 'cargo' } as const;

interface Geometry { coordinates?: unknown; lat?: unknown; lng?: unknown }

interface Datastream {
  properties?: { layerName?: unknown };
  Observations?: { result?: unknown; phenomenonTime?: unknown }[];
  Thing?: { '@iot.id'?: unknown; description?: unknown; Locations?: { location?: { geometry?: Geometry } }[] };
}

const datastreams = (value: unknown): Datastream[] => {
  const list = (value as { value?: unknown } | null)?.value;
  return Array.isArray(list) ? list.filter((stream): stream is Datastream => Boolean(stream) && typeof stream === 'object') : [];
};
const stationId = ({ Thing }: Datastream) => {
  const id = Thing?.['@iot.id'];
  return typeof id === 'number' && Number.isSafeInteger(id) ? String(id) : undefined;
};
const kind = ({ properties }: Datastream) => {
  const layer = properties?.layerName;
  return typeof layer === 'string' && Object.hasOwn(COUNTS, layer) ? COUNTS[layer as keyof typeof COUNTS] : undefined;
};
// A GeoJSON point, [lng, lat], or at seven stations { lat, lng }. Dammtor's is 0, 0, which no town's bounds hold.
const place = ({ Thing }: Datastream): [number, number] | undefined => {
  const geometry = Thing?.Locations?.[0]?.location?.geometry;
  const [lng, lat]: unknown[] = Array.isArray(geometry?.coordinates) ? geometry.coordinates : [geometry?.lng, geometry?.lat];
  return typeof lat === 'number' && typeof lng === 'number' && Number.isFinite(lat) && Number.isFinite(lng) ? [lat, lng] : undefined;
};
const latest = ({ Observations }: Datastream): { count: number; time: number } | undefined => {
  const observation = Observations?.[0];
  const count = observation?.result;
  const time = typeof observation?.phenomenonTime === 'string' ? Date.parse(observation.phenomenonTime) : NaN;
  return typeof count === 'number' && Number.isInteger(count) && count >= 0 && Number.isFinite(time) ? { count, time } : undefined;
};

/**
 * How long the counts may stand still at night, in minutes of Hamburg's day, and still be taken for now's: nobody came or
 * went. In nine of the 33 nights of 13 November to 23 December 2026 that have counts, they stood still for over 15 minutes,
 * always between 01:45 and 05:35 and for 45 at most: the bikes would have left the map each time. By day they move every
 * five minutes.
 */
const QUIET_NIGHT = { from: 60, until: 360, stillMinutes: 60 } as const;

/**
 * The time of the whole, as GBFS's last_updated, in seconds: when a count last moved, at any station, or `now` in a quiet
 * night (QUIET_NIGHT).
 */
export function stadtradTime(value: unknown, now = Date.now()): { last_updated?: number } {
  let last = -Infinity;
  for (const stream of datastreams(value)) last = Math.max(last, latest(stream)?.time ?? -Infinity);
  if (!Number.isFinite(last)) return {};
  const { minutes } = localClock(now, 'Europe/Berlin');
  const quiet = minutes >= QUIET_NIGHT.from && minutes < QUIET_NIGHT.until && now - last <= QUIET_NIGHT.stillMinutes * 60_000;
  return { last_updated: Math.floor((quiet ? Math.max(last, now) : last) / 1000) };
}

/**
 * Its answer, a list of counts, each of a station with a number, and at least one, if it lists any, read whole: its kind,
 * its place, its bikes and their time. Any other is a change of shape, counted (src/lib/sourceShape.ts). So is a list cut
 * in pages, whose rest would be missed.
 */
export function validateStadtradStations(value: unknown): void {
  if (!Array.isArray((value as { value?: unknown } | null)?.value)) throw sourceShapeError(READER, 'station list is missing');
  if ((value as Record<string, unknown>)['@iot.nextLink'] !== undefined) throw sourceShapeError(READER, 'station list is cut in pages');
  const list = datastreams(value);
  if (list.some(stream => stationId(stream) === undefined)) throw sourceShapeError(READER, 'invalid station number');
  if (list.length && !list.some(stream => kind(stream) && place(stream) && latest(stream))) {
    throw sourceShapeError(READER, 'no station has a place, a count and its time');
  }
}

interface StationInformation { station_id: string; name: string; lat: number; lon: number }
interface StationStatus {
  station_id: string;
  is_installed: true;
  is_renting: boolean;
  is_returning: boolean;
  num_bikes_available: number;
  vehicle_types_available: { vehicle_type_id: string; count: number }[];
}

/**
 * The counts as a docked share's station_information and station_status, by the stations' numbers, each named as the city
 * names it, without its "StadtRad-Station". Its bikes are the pedalled ones and the electric cargo bikes, by
 * STADTRAD_TYPES' ids. A station is closed, grey on the map, when none of its counts has moved for STADTRAD_STATION_DAYS
 * before the latest of all. The city gives no empty docks.
 */
export function stadtradStations(value: unknown): {
  information: { data: { stations: StationInformation[] } };
  status: { last_updated?: number; data: { stations: StationStatus[] } };
} {
  const time = stadtradTime(value);
  const stations = new Map<string, StationInformation & { bikes: number; cargo: number; moved: number }>();
  for (const stream of datastreams(value)) {
    const [id, at, of, count] = [stationId(stream), place(stream), kind(stream), latest(stream)];
    if (id === undefined || !at || !of || !count) continue;
    const name = typeof stream.Thing?.description === 'string' ? stream.Thing.description.replace(/^StadtRad-Station\s+/i, '').trim() : '';
    const station = stations.get(id) ?? { station_id: id, name, lat: at[0], lon: at[1], bikes: 0, cargo: 0, moved: -Infinity };
    station[of] = count.count;
    station.moved = Math.max(station.moved, count.time);
    stations.set(id, station);
  }
  const closedBefore = (time.last_updated ?? 0) * 1000 - STADTRAD_STATION_DAYS * 24 * 60 * 60_000;
  return {
    information: { data: { stations: [...stations.values()].map(({ station_id, name, lat, lon }) => ({ station_id, name, lat, lon })) } },
    status: { ...time, data: { stations: [...stations.values()].map(({ station_id, bikes, cargo, moved }) => {
      const open = moved >= closedBefore;
      return {
        station_id, is_installed: true, is_renting: open, is_returning: open, num_bikes_available: bikes + cargo,
        vehicle_types_available: [{ vehicle_type_id: 'bike', count: bikes }, { vehicle_type_id: 'cargo', count: cargo }],
      };
    }) } },
  };
}
