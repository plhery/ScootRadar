import type { Polygon } from 'polygon-clipping';
import { daysNow, localDay } from './datedCities';
import { boundsIntersect } from './geo';
import { canUnite, polygonUnion } from './polygonUnion';
import { localClock } from './rentalCurfews';
import type { MapBounds } from './types';
import { ZONES_MIN_ZOOM, type ZoneKind } from './zones';

// Streets where a city or its police forbids riding or asks scooters to go slowly, and areas where it
// forbids riding, from data/rule-zones.json (ruleZoneCatalog.ts, which the map page loads once it is up), traced on OpenStreetMap where the city names them but
// publishes no shape: Seoul's "kickboard-free streets", Warsaw's Old Town. And the zones cities set for shared e-scooters, Bergen's,
// Porto's and Boise's, and Arlington National Cemetery, where federal rules forbid riding, from
// data/city-zones.json (cityZones.ts loads each city's as a view reaches it): where to park,
// where not to, where to ride slowly and where not to ride; and central Helsingborg, where they
// may park only in a bicycle rack or a marked place. And Nagoya's pavements where a
// scooter in its 6 km/h mode may ride, by the Aichi police's rules, which are lines, not areas.
// Unlike the operators' zones they are the law, so the map draws them from zoom 14 whether or
// not the zones are turned on, dimmer outside their hours, and the legend says who sets them,
// linked to where they say so.

/**
 * What a rule asks: what the operators' zones ask; or, which only cities say, that scooters are
 * parked there, that they are parked there only in racks or marked places, or that they may ride
 * on the pavement there.
 */
export type RuleKind = ZoneKind | 'parking' | 'racksOnly' | 'pavement';

/** Local "HH:MM", from and until. */
export interface RuleHours {
  from: string;
  until: string;
}

interface RuleZoneCommon {
  id: string;
  place: string;
  /** Who sets it, as the legend names them, with any credit the shapes need: "Seoul, lines © OpenStreetMap", "Bergen kommune". */
  authority: string;
  rule: RuleKind;
  /** The speed a slow rule sets, when the city gives one, which the legend shows: "Slow: 6 km/h". */
  maxSpeedKph?: number;
  /** The local day it starts, "YYYY-MM-DD"; since always when left out. */
  from?: string;
  /** The days a city sets it for alone, as San Francisco on its highest tides: on any other it is not drawn at all. */
  days?: { from: string; until: string };
  timeZone: string;
  /** Every day; all day when left out. */
  hours?: RuleHours[];
  source: { title: string; url: string };
}

/** A street, drawn as a band round its centrelines; or a pavement, drawn as its line. */
export interface RuleStreet extends RuleZoneCommon {
  /** The street's centrelines, or the pavement's line, each of [lat, lng] points. */
  lines: [number, number][][];
  ring?: undefined;
}

/** An area, drawn as it is. */
export interface RuleArea extends RuleZoneCommon {
  /** Its edge, [lat, lng] points, the first not repeated at the end. */
  ring: [number, number][];
  lines?: undefined;
}

export type RuleZone = RuleStreet | RuleArea;

/** A rule zone as the map draws it. */
export type RuleZoneShape = RuleZone & {
  /** Polygons, each its outer ring and then its holes, each ring of [lat, lng] points; none for a pavement, drawn as its lines. */
  polygons: [number, number][][][];
  /** Whether its hours hold now. */
  inForce: boolean;
};

/** How wide a street's band is drawn: the street and its pavements, so that it shows from zoom 14. */
const BAND_WIDTH_M = 14;
const M_PER_DEGREE_LAT = 110_540;
const M_PER_DEGREE_LNG_AT_EQUATOR = 111_320;
/** The corners of the circle each bend of a band is rounded with. */
const ROUND_CORNERS = 12;

function minutesOfDay(time: string): number {
  const [hours, minutes] = time.split(':').map(Number);
  return hours * 60 + minutes;
}

/** Whether the zone's rule holds at that instant: from its first day, if it has one, within its hours. */
export function ruleInForce(zone: Pick<RuleZone, 'from' | 'timeZone' | 'hours'>, now: number): boolean {
  if (zone.from && localDay(now, zone.timeZone) < zone.from) return false;
  if (!zone.hours) return true;
  const { minutes } = localClock(now, zone.timeZone);
  return zone.hours.some(({ from, until }) => {
    const start = minutesOfDay(from);
    const end = minutesOfDay(until);
    return start <= end ? minutes >= start && minutes < end : minutes >= start || minutes < end;
  });
}

/** The ids, a space between, of the zones a city sets for other days than this one. */
export function zonesOffToday(zones: readonly RuleZone[], now: number): string {
  return zones.filter(zone => zone.days && !daysNow([zone.days], zone.timeZone, now)).map(zone => zone.id).join(' ');
}

/** The zones but those off today (zonesOffToday): the same list when none is. */
export function zonesLeft(zones: RuleZone[], off: string): RuleZone[] {
  if (!off) return zones;
  const ids = new Set(off.split(' '));
  return zones.filter(zone => !ids.has(zone.id));
}

/**
 * The street's band: each piece of its centrelines widened to `widthM`, its bends and ends
 * rounded, all as one shape.
 */
export function bandPolygons(lines: [number, number][][], widthM = BAND_WIDTH_M): [number, number][][][] {
  const pieces: Polygon[] = [];
  for (const line of lines) {
    const kx = M_PER_DEGREE_LNG_AT_EQUATOR * Math.cos((line[0][0] * Math.PI) / 180);
    const half = widthM / 2;
    for (const [lat, lng] of line) {
      pieces.push([Array.from({ length: ROUND_CORNERS + 1 }, (_, index): [number, number] => {
        const angle = ((index % ROUND_CORNERS) / ROUND_CORNERS) * 2 * Math.PI;
        return [lat + (half * Math.sin(angle)) / M_PER_DEGREE_LAT, lng + (half * Math.cos(angle)) / kx];
      })]);
    }
    for (let index = 1; index < line.length; index++) {
      const [lat0, lng0] = line[index - 1];
      const [lat1, lng1] = line[index];
      const dx = (lng1 - lng0) * kx;
      const dy = (lat1 - lat0) * M_PER_DEGREE_LAT;
      const length = Math.hypot(dx, dy);
      if (!length) continue;
      // Half the width across the piece, in degrees.
      const across: [number, number] = [(dx / length) * half / M_PER_DEGREE_LAT, (-dy / length) * half / kx];
      pieces.push([[
        [lat0 + across[0], lng0 + across[1]], [lat1 + across[0], lng1 + across[1]],
        [lat1 - across[0], lng1 - across[1]], [lat0 - across[0], lng0 - across[1]], [lat0 + across[0], lng0 + across[1]],
      ]]);
    }
  }
  // The union reads [lat, lng] as [x, y], and gives the points back in that order. Pieces it
  // can't join (its sweep fails on some edges two lines share) are drawn as they are, as the
  // iPhone draws them, rather than the map failing.
  const [first, ...rest] = pieces;
  if (!first) return [];
  try {
    return polygonUnion(first, ...rest);
  } catch {
    return pieces as [number, number][][][];
  }
}

/** Point by point, without a copy of them: Berlin's zones have 66,000. */
function lineBounds(line: [number, number][]): MapBounds {
  let south = Infinity;
  let north = -Infinity;
  let west = Infinity;
  let east = -Infinity;
  for (const [lat, lng] of line) {
    if (lat < south) south = lat;
    if (lat > north) north = lat;
    if (lng < west) west = lng;
    if (lng > east) east = lng;
  }
  return { south, north, west, east };
}

/**
 * The ring turned the way the union turns a band's outer rings, its points read as [x, y]:
 * the map fills each kind's zones as one shape, which only covers where two of them overlap
 * if they all turn the same way.
 */
function outerRing(ring: [number, number][]): [number, number][] {
  let twiceArea = 0;
  for (let index = 0; index < ring.length; index++) {
    const [x0, y0] = ring[index];
    const [x1, y1] = ring[(index + 1) % ring.length];
    twiceArea += x0 * y1 - x1 * y0;
  }
  return twiceArea < 0 ? [...ring].reverse() : ring;
}

/**
 * A city's zone as its outer ring and its holes, turned the other way. A zone's file keeps a hole
 * in its one ring by a bridge from the ring's first point to the hole's and back
 * (scripts/boundaries.mjs): its two sides cancel in the fill, but its edge would be a line across
 * the zone, 20 km long in Berlin's. So each stretch between the first point's returns that closes
 * on itself is a hole; any other, and the rest, the outer ring.
 */
function areaPolygon(ring: [number, number][]): [number, number][][] {
  const [first] = ring;
  const same = (a: [number, number], b: [number, number]) => a[0] === b[0] && a[1] === b[1];
  const outer = [first];
  const holes: [number, number][][] = [];
  let stretch: [number, number][] = [];
  for (const point of ring.slice(1)) {
    if (!same(point, first)) { stretch.push(point); continue; }
    if (stretch.length >= 4 && same(stretch[0], stretch[stretch.length - 1])) holes.push(stretch.slice(0, -1));
    else outer.push(...stretch, point);
    stretch = [];
  }
  outer.push(...stretch);
  return [outerRing(outer), ...holes.map(hole => [...outerRing(hole)].reverse())];
}

const zoneBounds = new Map<string, MapBounds[]>();
const shapes = new Map<string, [number, number][][][]>();
/** The points of each piece of a line bounded on its own. */
const PIECE_POINTS = 16;

/** Its bounds piece by piece: the whole of Chicago's lakefront trail, 22 km, would put it over the Loop beside it. */
function boundsOf(zone: RuleZone) {
  let bounds = zoneBounds.get(zone.id);
  if (!bounds) {
    bounds = zone.ring ? [lineBounds(zone.ring)] : zone.lines.flatMap(line =>
      Array.from({ length: Math.max(1, Math.ceil((line.length - 1) / PIECE_POINTS)) },
        (_, index) => lineBounds(line.slice(index * PIECE_POINTS, (index + 1) * PIECE_POINTS + 1))));
    zoneBounds.set(zone.id, bounds);
  }
  return bounds;
}

/** Built the first time it is in view: a long street's band takes tens of milliseconds. */
function shapeOf(zone: RuleZone) {
  let shape = shapes.get(zone.id);
  if (!shape) {
    shape = zone.ring ? [areaPolygon(zone.ring)]
      // A pavement is drawn as its line: a band as wide as a street's would cover the street beside it.
      : zone.rule === 'pavement' ? [] : bandPolygons(zone.lines);
    if (zone.ring || canUnite()) shapes.set(zone.id, shape);
  }
  return shape;
}

const NONE: RuleZoneShape[] = [];

export function visibleRules(view: { bounds: MapBounds; zoom: number } | null, zones: RuleZone[]) {
  if (!view || view.zoom < ZONES_MIN_ZOOM) return NONE;
  return zones.filter(zone => boundsOf(zone).some(bounds => boundsIntersect(view.bounds, bounds)));
}

export function ruleShape(zone: RuleZone, inForce: boolean): RuleZoneShape {
  return { ...zone, polygons: shapeOf(zone), inForce };
}

/** The rule zones of those over the view, from zoom 14 in, each with whether it holds at that instant. */
export function ruleZonesInView(view: { bounds: MapBounds; zoom: number } | null, now: number, zones: RuleZone[]): RuleZoneShape[] {
  const shown = visibleRules(view, zones);
  return shown.length ? shown.map(zone => ruleShape(zone, ruleInForce(zone, now))) : NONE;
}
