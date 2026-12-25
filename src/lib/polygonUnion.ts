import type { MultiPolygon, Polygon } from 'polygon-clipping';

// Joining polygons into one shape, which only the zones ask for: the library is 8 KB on the line, loaded with the
// first zones (useZoneData.ts, useRuleCatalogs.ts) rather than before the first scooters.

let union: ((first: Polygon, ...rest: Polygon[]) => MultiPolygon) | null = null;
let loading: Promise<void> | null = null;

/** Loads the library, once; if that fails the zones are drawn as they came, and the next call tries again. */
export function loadPolygonUnion(): Promise<void> {
  if (union) return Promise.resolve();
  loading ??= import('polygon-clipping').then(
    ({ default: { union: join } }) => { union = join; },
    () => { loading = null; },
  );
  return loading;
}

/**
 * The polygons as one shape. Throws for those it can't join, as its sweep fails on some edges two lines share, and
 * before the library has loaded: the caller then draws the pieces as they are.
 */
export function polygonUnion(first: Polygon, ...rest: Polygon[]): MultiPolygon {
  if (!union) throw new Error('polygon-clipping has not loaded');
  return union(first, ...rest);
}

/** Whether pieces that could not be joined won't be on another try either, so that what was drawn instead can be kept. */
export function canUnite(): boolean {
  return union !== null;
}
