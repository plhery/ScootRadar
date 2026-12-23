import { boundsContainPoint, polygonContainsPoint } from '../src/lib/geo';
import { limeGridCell, limeGridRuns, limeGridTiles, type LimeMapGrid } from '../src/lib/limeGrid';
import type { MapBounds } from '../src/lib/types';

export const LIME_MAP_PROTOCOL = 'whole-service-local-nearest-v1';
export const LIME_QUERY_INTERVAL_MS = 5_000;
/**
 * Every market Lime's rider map lists takes about 17,500 map requests to sweep, a day at twelve
 * requests a minute. Swept every three days while nobody looks, not every day as
 * the other app maps (APP_MAP_IDLE_INTERVAL_MS), they take a third of the requests, and may take
 * half (scripts/generate-lime-app-feeds.mjs checks it): the rest is for the towns people look at.
 */
export const LIME_IDLE_INTERVAL_MS = 72 * 60 * 60_000;
/**
 * Every third turn of an account, while an idle sweep waits, is kept for it (Pacer in sweeps.ts): the
 * third of the requests those sweeps take. On the night of 1 November 2026 a watched Zürich took every
 * turn of two of the three accounts, and nine groups of the Swiss standby went nearly two hours without
 * a first sweep.
 */
export const LIME_ROUTINE_EVERY = 3;
/**
 * How long a request keeps a Lime group watched: a minute and a half, not the cache's ten. The map asks
 * again every minute while it is open, so a view keeps its groups; one panned past or closed is read once
 * more, for nobody. Until 23 December 2026 it was three minutes, and each view was read twice more after
 * its visitor had left: about 6,400 of the 44,000 calls of 22 December, on accounts Lime lets ask 240
 * times an hour (docs/lime-app-map.md, "An account's hour").
 */
export const LIME_WATCH_MS = 90_000;
/**
 * How often a standby group nobody looks at is read while it serves its town: Lime's three days are too long for a
 * town's only source, and a view has it read at once. Every half hour until 23 December 2026, when the accounts of
 * Zürich's, Basel's and Uster's groups were found to spend their hour (LIME_HOUR in limeApp.ts) on evenings without
 * the national feeds.
 */
export const LIME_STANDBY_INTERVAL_MS = 60 * 60_000;
export { LIME_TILE_GROUP_SIZE, limeGridGroups } from '../src/lib/limeGrid';

export type LimeArea = [number, number][];
export function decodeLimeArea(encoded: string): LimeArea {
  if (typeof encoded !== 'string' || encoded.length > 500_000) throw new Error('Invalid Lime service outline');
  const points: LimeArea = [];
  let at = 0, lat = 0, lng = 0;
  function delta() {
    let value = 0, shift = 0, byte: number;
    do {
      if (at >= encoded.length || shift > 30) throw new Error('Invalid Lime service outline');
      byte = encoded.charCodeAt(at++) - 63;
      if (byte < 0 || byte > 63) throw new Error('Invalid Lime service outline');
      value |= (byte & 31) << shift;
      shift += 5;
    } while (byte >= 32);
    return value & 1 ? ~(value >>> 1) : value >>> 1;
  }
  while (at < encoded.length) {
    lat += delta(); lng += delta();
    if (Math.abs(lat) > 9_000_000 || Math.abs(lng) > 18_000_000) throw new Error('Invalid Lime service outline coordinates');
    points.push([lat / 100_000, lng / 100_000]);
  }
  if (points.length < 3) throw new Error('Lime service outline has no area');
  return points;
}
export function limeAreaBounds(areas: LimeArea[]): MapBounds {
  const points = areas.flat();
  if (!points.length) throw new Error('Lime has no scooter service area');
  const latitude = points.map(p => p[0]), longitude = points.map(p => p[1]);
  return { south: Math.min(...latitude), north: Math.max(...latitude), west: Math.min(...longitude), east: Math.max(...longitude) };
}
function segmentMeetsBox(a: [number, number], b: [number, number], box: MapBounds) {
  const dy = b[0] - a[0], dx = b[1] - a[1];
  let low = 0, high = 1;
  for (const [p, q] of [[-dx, a[1] - box.west], [dx, box.east - a[1]], [-dy, a[0] - box.south], [dy, box.north - a[0]]]) {
    if (p === 0) { if (q < 0) return false; }
    else {
      const t = q / p;
      if (p < 0) low = Math.max(low, t);
      else high = Math.min(high, t);
      if (low > high) return false;
    }
  }
  return true;
}
export function limeAreaMeetsBox(area: LimeArea, box: MapBounds) {
  return area.some(p => boundsContainPoint(box, ...p)) ||
    [[box.south, box.west], [box.south, box.east], [box.north, box.west], [box.north, box.east]]
      .some(([lat, lng]) => polygonContainsPoint(area, lat, lng)) ||
    area.some((p, i) => segmentMeetsBox(p, area[(i + 1) % area.length], box));
}

/** Whether the box lies wholly inside the polygon: its corners in it, and none of its edges through the box. */
export function limeAreaHoldsBox(area: LimeArea, box: MapBounds) {
  return [[box.south, box.west], [box.south, box.east], [box.north, box.west], [box.north, box.east]]
    .every(([lat, lng]) => polygonContainsPoint(area, lat, lng)) &&
    !area.some((p, i) => boundsContainPoint(box, ...p) || segmentMeetsBox(p, area[(i + 1) % area.length], box));
}

/**
 * Wide, uncapped map requests still omit vehicles. Every service polygon needs local views. A view
 * wholly inside one of `readElsewhere` is left out: the e-bike zones of a scooter town (bikesOnly)
 * leave out the views of its scooter zones, whose groups read the e-bikes there for a view of bikes
 * and keep those inside their zones, as every bike in such a view is (docs/lime-app-map.md, "E-bikes").
 */
export function limeAreaGrid(areas: LimeArea[], sideM = 1500, readElsewhere: LimeArea[] = []): LimeMapGrid {
  const bounds = limeAreaBounds(areas);
  const latStep = sideM / 111_320;
  const lngStep = latStep / Math.max(Math.cos(bounds.south * Math.PI / 180), Math.cos(bounds.north * Math.PI / 180));
  const rows = Math.max(1, Math.ceil((bounds.north - bounds.south) / latStep));
  const columns = Math.max(1, Math.ceil((bounds.east - bounds.west) / lngStep));
  if (rows * columns > 20_000) throw new Error('Lime service area is too large for local map collection');
  const grid = { south: bounds.south, west: bounds.west, north: bounds.north, east: bounds.east, latStep, lngStep, cells: '' };
  const cells: number[] = [];
  for (let row = 0; row < rows; row++) for (let column = 0; column < columns; column++) {
    const cell = limeGridCell(grid, row, column);
    if (areas.some(area => limeAreaMeetsBox(area, cell)) && !readElsewhere.some(area => limeAreaHoldsBox(area, cell))) {
      cells.push(row * columns + column);
    }
  }
  return { ...grid, cells: limeGridRuns(cells) };
}
export const limeAreaTiles = (areas: LimeArea[], sideM = 1500): MapBounds[] => limeGridTiles(limeAreaGrid(areas, sideM));
