// Lime's, Dott's, Voi's and Bolt's e-bikes in the Netherlands, where none of the four has a public feed of its own, are
// read from the list of every shared vehicle in the country that CROW, the knowledge centre of the Netherlands' road
// authorities, publishes from what the operators send the municipalities' Dashboard Deelmobiliteit
// (https://docs.dashboarddeelmobiliteit.nl, "Available Vehicles API": "an open API", no key; crowVehicles in the
// catalogs). It has no parameters: the same answer is every operator's, everywhere, and each of the four systems takes
// its own operator's rows, by the operator's name (system_id), which is our provider's.
//
// A row is a vehicle standing in public space: its place, whether it is reserved or out of order, and what it is
// (form_factor, propulsion_type), with neither its battery nor its range. Its id is a new one after every ride. The list
// has its time, renewed every half minute.
//
// One request lists them all: 26,106 vehicles, 4.7 MB of JSON, not compressed, on 27 December 2026, 7,130 of them free
// e-bikes of the four. The cache asks once for the four systems (STATUS_REVALIDATE_SECONDS), which come due together
// (CROW_IDLE_PHASE). The list's other brands, felyx, Check and Donkey among them, have feeds of their own or none here.

import type { GbfsVehicleType } from './scooterTypes';
import { sourceShapeError, watchSourceShape } from './sourceShape';

const READER = 'crow-vehicles';
watchSourceShape(READER);

const EBIKE_TYPE = 'ebike';
/**
 * What the four operators' bikes are: e-bikes all. The list leaves the propulsion of a few of Dott's empty, 44 of 1,950
 * on 27 December 2026, whose fleet has no other.
 */
export const CROW_TYPES: readonly GbfsVehicleType[] = [
  { vehicle_type_id: EBIKE_TYPE, form_factor: 'bicycle', propulsion_type: 'electric_assist' },
];

/** Where in the idle interval the systems read from the list are collected: at one point, for one request (FeedScheduler). */
export const CROW_IDLE_PHASE = 0.37;

interface CrowVehicle {
  system_id: string;
  vehicle_id: string;
  lat: number;
  lon: number;
  is_reserved: boolean;
  is_disabled: boolean;
  form_factor: string;
}

const isVehicle = (row: unknown): row is CrowVehicle => {
  if (!row || typeof row !== 'object') return false;
  const { system_id, vehicle_id, lat, lon, is_reserved, is_disabled, form_factor } = row as Record<string, unknown>;
  return typeof system_id === 'string' && typeof vehicle_id === 'string' && Boolean(vehicle_id) && typeof lat === 'number' &&
    typeof lon === 'number' && typeof is_reserved === 'boolean' && typeof is_disabled === 'boolean' && typeof form_factor === 'string';
};

const rowsOf = (value: unknown): unknown => (value as { data?: { vehicles?: unknown } } | null | undefined)?.data?.vehicles;

/**
 * Its answer, a list of vehicles, at least one of them, if it lists any, read whole: whose it is, its id, its place, its
 * two states and what it is. Any other is a change of shape, counted (src/lib/sourceShape.ts).
 */
export function validateCrowVehicles(value: unknown): void {
  const rows = rowsOf(value);
  if (!Array.isArray(rows)) throw sourceShapeError(READER, 'vehicle list is missing');
  if (rows.length && !rows.some(isVehicle)) throw sourceShapeError(READER, 'no vehicle has an operator, an id, a place, its states and a kind');
}

/**
 * The operator's bikes, as a GBFS vehicle status lists them, each of CROW_TYPES. Its mopeds and cars, as Check's, are
 * left out by what they are, and so is a row that can't be read.
 */
export function crowBikes(value: unknown, operator: string) {
  const rows = rowsOf(value);
  return (Array.isArray(rows) ? rows : []).filter(isVehicle)
    .filter(row => row.system_id === operator && row.form_factor === 'bicycle')
    .map(({ vehicle_id, lat, lon, is_reserved, is_disabled }) => ({
      vehicle_id, lat, lon, is_reserved, is_disabled, vehicle_type_id: EBIKE_TYPE }));
}
