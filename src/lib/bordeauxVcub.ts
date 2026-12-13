// Le Vélo par TBM, Bordeaux Métropole's docked bike share, has a GBFS feed only through Mecatran, with a key in its
// address: its stations are read from Bordeaux Métropole's open dataset of them, ci_vcub_p ("Station Le Vélo en temps
// réel", Licence Ouverte, no key; bordeauxVcub in the catalogs), exported whole as JSON with the fields read alone
// selected. Each record is a station with its number (ident), its name, its place, its state (etat: CONNECTEE, or
// MAINTENANCE as 2 were), its empty docks (nbplaces) and its bikes (nbvelos), the electric ones (nbelec) and the others
// (nbclassiq, written as text), as of the dataset's last update (mdate, the same on every record, every few minutes).
// Read as a docked share's station feeds are written in GBFS (src/lib/dockedBikes.ts), its bikes and stations are a GBFS
// docked share's.
//
// One request lists them all: 220 stations, 47 kB of JSON with those fields, on 13 December 2026, with 1,637 bikes, 609
// of them electric. The portal allows an address 50,000 requests a day.

import { sourceShapeError, watchSourceShape } from './sourceShape';

const READER = 'bordeaux-vcub';
watchSourceShape(READER);

export interface VcubStation {
  ident?: unknown;
  nom?: unknown;
  etat?: unknown;
  nbplaces?: unknown;
  nbvelos?: unknown;
  nbelec?: unknown;
  nbclassiq?: unknown;
  mdate?: unknown;
  geo_point_2d?: { lat?: unknown; lon?: unknown };
}

const records = (value: unknown): VcubStation[] => Array.isArray(value)
  ? value.filter((station): station is VcubStation => Boolean(station) && typeof station === 'object') : [];
const stationId = (ident: unknown) => typeof ident === 'number' && Number.isSafeInteger(ident) ? String(ident) : undefined;
const whole = (value: unknown) => typeof value === 'number' && Number.isInteger(value) && value >= 0 ? value
  : typeof value === 'string' && /^\d{1,6}$/.test(value) ? Number(value) : undefined;
const place = (station: VcubStation): [number, number] | undefined => {
  const { lat, lon } = station.geo_point_2d ?? {};
  return typeof lat === 'number' && typeof lon === 'number' && Number.isFinite(lat) && Number.isFinite(lon) ? [lat, lon] : undefined;
};
const readable = (station: VcubStation) => stationId(station.ident) !== undefined && place(station) !== undefined &&
  whole(station.nbvelos) !== undefined && whole(station.nbelec) !== undefined && typeof station.etat === 'string';

/**
 * When the dataset was last updated, as GBFS's last_updated, in seconds: the latest mdate of its records, all one.
 */
export function vcubTime(value: unknown): { last_updated?: number } {
  let latest = -Infinity;
  for (const { mdate } of records(value)) {
    const time = typeof mdate === 'string' ? Date.parse(mdate) : NaN;
    if (time > latest) latest = time;
  }
  return Number.isFinite(latest) ? { last_updated: Math.floor(latest / 1000) } : {};
}

/**
 * Its answer, a list of records, each with a number, and at least one, if it lists any, read whole: its place, its state
 * and its bikes, with the dataset's time. Any other is a change of shape, counted (src/lib/sourceShape.ts).
 */
export function validateVcubStations(value: unknown): void {
  if (!Array.isArray(value)) throw sourceShapeError(READER, 'station list is missing');
  if (value.some(station => !station || typeof station !== 'object' || stationId((station as VcubStation).ident) === undefined)) {
    throw sourceShapeError(READER, 'invalid station number');
  }
  if (!value.length) return;
  if (!records(value).some(readable)) throw sourceShapeError(READER, 'no station has a place, a state and counts');
  if (vcubTime(value).last_updated === undefined) throw sourceShapeError(READER, 'no station has its time');
}

interface StationInformation { station_id: string; name: string; lat: number; lon: number }
interface StationStatus {
  station_id: string;
  is_installed: true;
  is_renting: boolean;
  is_returning: boolean;
  num_docks_available?: number;
  num_bikes_available?: number;
  num_bikes_available_types?: [{ mechanical: number }, { ebike: number }];
}

/**
 * The records as a docked share's station_information and station_status, by their numbers ("1"), each named as the
 * dataset names it. Every station listed is installed, renting and returning while CONNECTEE, and closed in any other
 * state, as in MAINTENANCE, grey on the map with its bikes not to rent. Its bikes are by Vélib's two kinds, nbelec
 * electric and the rest pedalled; its empty docks are its places to return.
 */
export function vcubStations(value: unknown): {
  information: { data: { stations: StationInformation[] } };
  status: { last_updated?: number; data: { stations: StationStatus[] } };
} {
  const information: StationInformation[] = [];
  const status: StationStatus[] = [];
  for (const station of records(value)) {
    const id = stationId(station.ident);
    const at = place(station);
    if (id === undefined || !at) continue;
    const open = station.etat === 'CONNECTEE';
    const [bikes, electric] = [whole(station.nbvelos), whole(station.nbelec)];
    information.push({ station_id: id, name: typeof station.nom === 'string' ? station.nom : '', lat: at[0], lon: at[1] });
    status.push({
      station_id: id, is_installed: true, is_renting: open, is_returning: open,
      num_docks_available: whole(station.nbplaces), num_bikes_available: bikes,
      ...(bikes !== undefined && electric !== undefined && electric <= bikes
        ? { num_bikes_available_types: [{ mechanical: bikes - electric }, { ebike: electric }] } : {}),
    });
  }
  return { information: { data: { stations: information } }, status: { ...vcubTime(value), data: { stations: status } } };
}
