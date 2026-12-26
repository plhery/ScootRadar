import { coverageIntersects } from '../src/lib/feedCoverage';
import { polygonContainsPoint } from '../src/lib/geo';
import type { FeedSnapshot } from '../src/lib/scooterSnapshots';
import type { MapBounds } from '../src/lib/types';
import { isBike } from '../src/lib/vehicleKinds';
import { ringKm2, withEdges, type StoredZone, type ZonePolygon } from '../src/lib/zones';
import { runInSlices } from './inSlices';

// An operator forbids its scooters what lies past its own service area in the same words as a park or a square, and on
// the map of every operator that read as a ban for all: on 26 December 2026 GCOO's edge in Arlington said "No riding"
// over central Washington, where 2,329 other scooters stood, and Lime's in Tel Aviv over Bat Yam. The feeds name
// nothing that tells the two apart, but the scooters do: past an operator's edge next to none of its own stand, and the
// others' as close together as around it, while they are few in a place kept clear of everyone's: Zürich's airport has
// 0.6 a km² and its surroundings 6, the Rhine in Köln 4 and its banks 68.

/** Smaller areas are taken for places: a park, a square, a quay. */
const EDGE_MIN_KM2 = 1;
/** Fewer of the others' scooters tell nothing. */
const EDGE_MIN_OTHERS = 10;
/**
 * Past its edge an operator has at most this share of its scooters, and the others this many times as many there, this
 * near to as many a km² as around it: 0.8 to 5 times as many past Dott's edges in Berlin that day, against 0.7 at most
 * in campuses, parks, a harbour and an airport.
 */
const EDGE_OWN_SHARE = 0.02;
const EDGE_OTHERS_TIMES = 10;
const EDGE_OTHERS_DENSITY = 0.75;
/** Around it is its box, widened each way by this share of its size. */
const AROUND = 0.25;
/**
 * An area this large is a whole town or more. Where it is one to end rides at marked places in alone, as Dott's Milton
 * Keynes and Spin's Tampa, over nine in ten of the operator's own scooters stand in it; past an edge one in ten at most
 * did that day, as many as a village or two of its own, and many more of the others'.
 */
const REGION_KM2 = 45;
const REGION_OWN_SHARE = 0.2;
const REGION_OTHERS_TIMES = 3;
/** With fewer scooters of its own, as at night where they are out of use, where they are not tells nothing. */
const EDGE_MIN_OWN_FLEET = 20;

/** A ban kept with this many of the others' scooters in it, and none of its operator's, is one to look at (counts). */
const DOUBT_MIN_OTHERS = 20;

const SLICE_MS = 20;

type CountedFeed = Pick<FeedSnapshot, 'id' | 'provider' | 'coverage' | 'vehicles'>;

function ringBounds(ring: readonly [number, number][]): MapBounds {
  const bounds = { south: Infinity, west: Infinity, north: -Infinity, east: -Infinity };
  for (const [lat, lng] of ring) {
    bounds.south = Math.min(bounds.south, lat); bounds.north = Math.max(bounds.north, lat);
    bounds.west = Math.min(bounds.west, lng); bounds.east = Math.max(bounds.east, lng);
  }
  return bounds;
}

const within = (bounds: MapBounds, lat: number, lng: number) =>
  lat >= bounds.south && lat <= bounds.north && lng >= bounds.west && lng <= bounds.east;

interface Area { rings: { ring: ZonePolygon[number]; bounds: MapBounds }[]; km2: number }

function holds({ rings: [outer, ...holes] }: Area, lat: number, lng: number): boolean {
  return within(outer.bounds, lat, lng) && polygonContainsPoint(outer.ring, lat, lng) &&
    !holes.some(({ ring, bounds }) => within(bounds, lat, lng) && polygonContainsPoint(ring, lat, lng));
}

/** How many scooters of these feeds stand in the area, counted no further than `enough`. */
function standingIn(area: Area, feeds: readonly CountedFeed[], enough: number): number {
  let count = 0;
  for (const feed of feeds) {
    if (!coverageIntersects(feed.coverage, area.rings[0].bounds)) continue;
    for (const vehicle of feed.vehicles) if (!isBike(vehicle) && holds(area, vehicle.lat, vehicle.lng) && ++count >= enough) return count;
  }
  return count;
}

/** How many times as many of these feeds' scooters stand on a km² of the area as on one around it. */
function densityOfAround(area: Area, feeds: readonly CountedFeed[]): number {
  const { south, west, north, east } = area.rings[0].bounds;
  const [lat, lng] = [(north - south) * AROUND, (east - west) * AROUND];
  const box = { south: south - lat, west: west - lng, north: north + lat, east: east + lng };
  const boxKm2 = ringKm2([[box.south, box.west], [box.south, box.east], [box.north, box.east], [box.north, box.west]]);
  let [inside, around] = [0, 0];
  for (const feed of feeds) {
    if (!coverageIntersects(feed.coverage, box)) continue;
    for (const vehicle of feed.vehicles) {
      if (isBike(vehicle) || !within(box, vehicle.lat, vehicle.lng)) continue;
      if (holds(area, vehicle.lat, vehicle.lng)) inside++; else around++;
    }
  }
  return around ? inside / area.km2 / (around / (boxKm2 - area.km2)) : Infinity;
}

/**
 * Tells, among the no-riding and no-parking areas of a feed, those that are only its operator's own edge, by where the
 * scooters of all the feeds stand when its zones are read. One found to be an edge stays one while next to none of its
 * operator's scooters stand in it, however few of the others' do, so that it does not come and go with the night.
 */
export function createZoneEdges(feeds: () => Iterable<CountedFeed>) {
  const found = new Map<string, Set<string>>();
  const doubted = new Map<string, number>();
  const tell = async (feedId: string, zones: StoredZone[]): Promise<StoredZone[]> => {
    const all = [...feeds()];
    const feed = all.find(candidate => candidate.id === feedId);
    const fleet = feed?.vehicles.filter(vehicle => !isBike(vehicle)).length ?? 0;
    const before = found.get(feedId);
    if (!feed || (fleet < EDGE_MIN_OWN_FLEET && !before)) return zones;
    const others = all.filter(candidate => candidate.provider !== feed.provider);
    const edges = new Set<string>();
    let doubts = 0;
    const isEdge = (polygon: ZonePolygon): boolean => {
      const [outer] = polygon;
      const km2 = ringKm2(outer);
      if (km2 < EDGE_MIN_KM2) return false;
      const key = `${outer[0]} ${outer.length} ${km2.toFixed(2)}`;
      const known = before?.has(key) ?? false;
      if (fleet < EDGE_MIN_OWN_FLEET) return known;
      const area = { rings: polygon.map(ring => ({ ring, bounds: ringBounds(ring) })),
        km2: polygon.slice(1).reduce((rest, hole) => rest - ringKm2(hole), km2) };
      const region = km2 > REGION_KM2;
      const most = Math.floor(fleet * (region ? REGION_OWN_SHARE : EDGE_OWN_SHARE));
      const inside = standingIn(area, [feed], most + 1);
      if (inside > most) return false;
      const needed = Math.max(EDGE_MIN_OTHERS, inside * (region ? REGION_OTHERS_TIMES : EDGE_OTHERS_TIMES));
      if (!known) {
        const standing = standingIn(area, others, Math.max(needed, DOUBT_MIN_OTHERS));
        if (standing < needed) return false;
        if (!region && densityOfAround(area, others) < EDGE_OTHERS_DENSITY) {
          if (!inside && standing >= DOUBT_MIN_OTHERS) doubts++;
          return false;
        }
      }
      edges.add(key);
      return true;
    };
    // Zürich's or Oslo's take some 0.2 s, in which others are answered.
    const told = await runInSlices(function* () {
      const seen: StoredZone[] = [];
      for (const zone of zones) {
        seen.push(zone.kind === 'slow' ? zone : withEdges(zone, isEdge));
        yield;
      }
      return seen;
    }(), SLICE_MS);
    if (fleet >= EDGE_MIN_OWN_FLEET) { found.set(feedId, edges); doubted.set(feedId, doubts); }
    return told;
  };
  /** By feed, its areas told to be edges, and those kept as bans though many of the others' scooters stand in them. */
  const counts = () => [...found].map(([feed, { size }]) => ({ feed, edges: size, doubted: doubted.get(feed) ?? 0 }));
  return Object.assign(tell, { counts });
}
