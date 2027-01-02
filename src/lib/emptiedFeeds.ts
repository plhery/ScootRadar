import catalog from '../../data/emptied-feeds.json';
import { isBike } from '@/lib/vehicleKinds';
import type { Vehicle } from '@/lib/types';

// Feeds that answer as usual, and list none of the scooters they listed the day before, with no word from their operator
// (data/emptied-feeds.json): from 1 January 2027 Bird's rider map lists no scooter in the whole of the United States, its
// own nor Spin's, while Bird's public feeds of other towns there still list thousands (docs/bird-app-map.md). Nothing
// says the scooters have gone, so "No scooters here right now" may be untrue: the map says "No data from Bird right now."

/** A feed of data/emptied-feeds.json: how many scooters it listed before, and the day it emptied. */
export interface EmptiedFeed { id: string; listed: number; since: string; checked: string }

export const EMPTIED_FEEDS: readonly EmptiedFeed[] = catalog.feeds;

const listedById = new Map(EMPTIED_FEEDS.map(feed => [feed.id, feed.listed]));

/** The share of the scooters it listed before from which a feed has data again: one scooter back in a town says little. */
const BACK_SHARE = 0.1;

/** The feed, as the snapshot holds it, with the sweep under way of one read over many minutes. */
type Listed = { id: string; vehicles: readonly Pick<Vehicle, 'vehicle_type'>[]; sweep?: { vehicles: readonly Pick<Vehicle, 'vehicle_type'>[] } };

/**
 * Of the feeds, the ids of those whose operator's map has emptied without a word, while they list fewer than a tenth of
 * the scooters they did.
 */
export function emptiedAmong(feeds: readonly Listed[], listed: ReadonlyMap<string, number> = listedById): string[] {
  if (!listed.size) return [];
  return feeds.filter(feed => {
    const before = listed.get(feed.id.slice(feed.id.indexOf(':') + 1));
    if (before === undefined) return false;
    const scooters = (vehicles: Listed['vehicles']) => vehicles.reduce((count, vehicle) => count + (isBike(vehicle) ? 0 : 1), 0);
    return Math.max(scooters(feed.vehicles), scooters(feed.sweep?.vehicles ?? [])) < before * BACK_SHARE;
  }).map(feed => feed.id);
}
