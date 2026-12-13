// Malmö by bike, Malmö's docked bike share on Urban Sharing's system, has no GBFS feed: its stations are read from the
// list the map on its own site reads, Urban Sharing's rider API (https://rider.api.urbansharing.com/systems/bmo-malmo/
// dock-groups, no key; urbanSharingDockGroups in the catalogs). Each dock group is a station with its id, its title, its
// place (a GeoJSON point, longitude first), its state, whether it is online, and its bikes by category and empty docks,
// and none gives a time. Read as a docked share's station feeds are written in GBFS (src/lib/dockedBikes.ts), its bikes
// and stations are a GBFS docked share's.
//
// One request lists them all: 99 dock groups, 116 kB of JSON, on 13 December 2026: 95 active and online, with 819 bikes,
// and 4 in "testing", which its site does not count.

import { sourceShapeError, watchSourceShape } from './sourceShape';

const READER = 'urbansharing-dock-groups';
watchSourceShape(READER);

export interface DockGroup {
  id?: unknown;
  title?: unknown;
  state?: unknown;
  online?: unknown;
  availabilityInfo?: { availableDocks?: unknown; availableVehicleCategories?: unknown };
  geometry?: { center?: { coordinates?: unknown } };
}

const groups = (value: unknown): DockGroup[] => {
  const data = value && typeof value === 'object' ? (value as { data?: unknown }).data : undefined;
  return Array.isArray(data) ? data.filter((group): group is DockGroup => Boolean(group) && typeof group === 'object') : [];
};
const groupId = (id: unknown) => typeof id === 'number' && Number.isSafeInteger(id) ? String(id)
  : typeof id === 'string' && id ? id : undefined;
const count = (value: unknown) => typeof value === 'number' && Number.isInteger(value) && value > 0 ? value : 0;
const place = (group: DockGroup): [number, number] | undefined => {
  const coordinates = group.geometry?.center?.coordinates;
  if (!Array.isArray(coordinates)) return undefined;
  const [lon, lat] = coordinates;
  return typeof lat === 'number' && typeof lon === 'number' && Number.isFinite(lat) && Number.isFinite(lon) ? [lat, lon] : undefined;
};
const readable = (group: DockGroup) => groupId(group.id) !== undefined && place(group) !== undefined &&
  typeof group.availabilityInfo?.availableDocks === 'number' && Array.isArray(group.availabilityInfo.availableVehicleCategories);

/**
 * Its answer, `{ data: [...] }`, each dock group with an id, and at least one, if it lists any, read whole: its place,
 * its empty docks and its bikes by category. Any other is a change of shape, counted (src/lib/sourceShape.ts).
 */
export function validateDockGroups(value: unknown): void {
  const data = value && typeof value === 'object' ? (value as { data?: unknown }).data : undefined;
  if (!Array.isArray(data)) throw sourceShapeError(READER, 'dock group list is missing');
  if (data.some(group => !group || typeof group !== 'object' || groupId((group as DockGroup).id) === undefined)) {
    throw sourceShapeError(READER, 'invalid dock group id');
  }
  if (data.length && !groups(value).some(readable)) throw sourceShapeError(READER, 'no dock group has a place and counts');
}

interface StationInformation { station_id: string; name: string; lat: number; lon: number }
interface StationStatus {
  station_id: string;
  is_installed: boolean;
  is_renting: boolean;
  is_returning: boolean;
  num_docks_available: number;
  num_bikes_available: number;
  num_bikes_available_types: [{ mechanical: number }, { ebike: number }];
}

/**
 * The dock groups as a docked share's station_information and station_status, by their own ids ("9433"), each named by
 * its title ("035 - Kronprinsen"). One active is installed, and renting and returning while it is online; one in another
 * state, as the four in "testing" were, is not, and is left out with its bikes, as a GBFS dock not installed is. Its bikes
 * are its categories', by Vélib's two kinds: "bike" pedalled, "ebike" electric, any other left out.
 */
export function dockGroupStations(value: unknown): {
  information: { data: { stations: StationInformation[] } };
  status: { data: { stations: StationStatus[] } };
} {
  const information: StationInformation[] = [];
  const status: StationStatus[] = [];
  for (const group of groups(value)) {
    const id = groupId(group.id);
    const at = place(group);
    if (id === undefined || !at) continue;
    let mechanical = 0;
    let ebike = 0;
    const categories = group.availabilityInfo?.availableVehicleCategories;
    for (const entry of Array.isArray(categories) ? categories as unknown[] : []) {
      const { category, count: n } = (entry && typeof entry === 'object' ? entry : {}) as { category?: unknown; count?: unknown };
      if (category === 'bike') mechanical += count(n);
      else if (category === 'ebike') ebike += count(n);
    }
    const installed = group.state === 'active';
    const open = installed && group.online === true;
    information.push({ station_id: id, name: typeof group.title === 'string' ? group.title : '', lat: at[0], lon: at[1] });
    status.push({ station_id: id, is_installed: installed, is_renting: open, is_returning: open,
      num_docks_available: count(group.availabilityInfo?.availableDocks), num_bikes_available: mechanical + ebike,
      num_bikes_available_types: [{ mechanical }, { ebike }] });
  }
  return { information: { data: { stations: information } }, status: { data: { stations: status } } };
}
