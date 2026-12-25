// This file imports types alone: scripts/generate-provider-catalog.mjs runs a copy of it by itself.
import type { MapBounds } from './types';

/** How many local views a Lime refresh group holds: a street view wakes the groups near it, not the city. */
export const LIME_TILE_GROUP_SIZE = 4;

/**
 * A Lime market's local views as its catalog keeps them (scripts/lime-app-catalog.mjs): cells of
 * latStep by lngStep from the south-west corner of its service polygons' bounds, and those that
 * meet a polygon, as runs of their indexes counted row by row from there, "0-5,9,12-14". Written
 * out view by view, Lime's markets made the catalogs, which every map page loads, megabytes larger.
 */
export interface LimeMapGrid {
  south: number;
  west: number;
  north: number;
  east: number;
  latStep: number;
  lngStep: number;
  cells: string;
}

const round = (value: number) => Math.round(value * 1e8) / 1e8;
const columnsOf = (grid: LimeMapGrid) => Math.max(1, Math.ceil((grid.east - grid.west) / grid.lngStep));

/** The cell of the grid at a row and column, cut at its bounds, as server/limeAreas.ts tests it against the polygons. */
export function limeGridCell(grid: LimeMapGrid, row: number, column: number): MapBounds {
  return { south: grid.south + row * grid.latStep, north: Math.min(grid.north, grid.south + (row + 1) * grid.latStep),
    west: grid.west + column * grid.lngStep, east: Math.min(grid.east, grid.west + (column + 1) * grid.lngStep) };
}

/** The indexes of the grid's cells as its catalog writes them. */
export function limeGridRuns(indexes: readonly number[]): string {
  const runs: string[] = [];
  for (let i = 0; i < indexes.length;) {
    let last = i;
    while (last + 1 < indexes.length && indexes[last + 1] === indexes[last] + 1) last++;
    runs.push(last > i ? `${indexes[i]}-${indexes[last]}` : String(indexes[i]));
    i = last + 1;
  }
  return runs.join(',');
}

/** The market's local views, in order, to a hundred-millionth of a degree. */
export function limeGridTiles(grid: LimeMapGrid): MapBounds[] {
  if (!grid.cells) return [];
  const columns = columnsOf(grid);
  const tiles: MapBounds[] = [];
  for (const run of grid.cells.split(',')) {
    const [first, last = first] = run.split('-').map(Number);
    if (!Number.isInteger(first) || !Number.isInteger(last) || last < first) throw new Error(`Invalid Lime grid cells ${run}`);
    for (let index = first; index <= last; index++) {
      const cell = limeGridCell(grid, Math.floor(index / columns), index % columns);
      tiles.push({ south: round(cell.south), north: round(cell.north), west: round(cell.west), east: round(cell.east) });
    }
  }
  return tiles;
}

/** A town within a Lime market's service area that counts its scooters on its own, by its outline. */
export interface LimeMarketTown {
  city: string;
  /** Its own state where it is not the market's, as Council Bluffs, Iowa, in Omaha's. */
  region?: string;
  center: [number, number];
  bounds: MapBounds;
}

interface LimeMarketEntry {
  id: string;
  city: string;
  center: [number, number];
  aliases?: string[];
  towns?: LimeMarketTown[];
  limeMapGrid?: LimeMapGrid;
}

/** Where two boxes overlap, if they do with any area. */
function overlap(a: MapBounds, b: MapBounds): MapBounds | null {
  const box = { south: Math.max(a.south, b.south), west: Math.max(a.west, b.west),
    north: Math.min(a.north, b.north), east: Math.min(a.east, b.east) };
  return box.south < box.north && box.west < box.east ? box : null;
}

/** The smallest box around some, of which there is one at least, none across the 180° line. */
export function boundsAround(boxes: readonly MapBounds[]): MapBounds {
  let { south, north, west, east } = boxes[0];
  for (const box of boxes) {
    if (box.south < south) south = box.south;
    if (box.north > north) north = box.north;
    if (box.west < west) west = box.west;
    if (box.east > east) east = box.east;
  }
  return { south, north, west, east };
}

/**
 * The refresh groups of a catalog's Lime market, each a system and cache feed of its own,
 * "lime_de_app_berlin_000" and on: LIME_TILE_GROUP_SIZE consecutive views, each an area of its
 * own, so that a view in the gap of a group's rectangle wakes only the group whose cell it meets.
 * The market's other towns are areas too, each where it meets a view: its scooters count there by
 * the town's outline (townOf in scooterSnapshots.ts). Any other system is itself.
 */
export function limeGridGroups<T extends LimeMarketEntry>(system: T): T[] {
  const { limeMapGrid: grid, towns = [], ...market } = system;
  if (!grid) return [system];
  const tiles = limeGridTiles(grid);
  const groups: T[] = [];
  const place = { city: market.city, center: market.center, ...(market.aliases?.length ? { aliases: market.aliases } : {}) };
  for (let i = 0; i < tiles.length; i += LIME_TILE_GROUP_SIZE) {
    const group = tiles.slice(i, i + LIME_TILE_GROUP_SIZE);
    const areas: (typeof place & { region?: string; bounds: MapBounds })[] = [];
    for (const bounds of group) {
      areas.push({ ...place, bounds });
      for (const town of towns) {
        const met = overlap(bounds, town.bounds);
        if (met) areas.push({ city: town.city, ...(town.region ? { region: town.region } : {}), center: town.center, bounds: met });
      }
    }
    groups.push({ ...market, id: `${market.id}_${String(i / LIME_TILE_GROUP_SIZE).padStart(3, '0')}`,
      bounds: boundsAround(group), areas, limeMapTiles: group } as unknown as T);
  }
  return groups;
}

/** Ryde shares the compact grid representation; two views keep a watched group quick to refresh. */
export function rydeGridGroups<T extends { id: string; city: string; center: [number,number]; rydeMapGrid?: LimeMapGrid }>(system: T): T[] {
  const {rydeMapGrid:grid,...market}=system;
  if(!grid)return [system];
  const tiles=limeGridTiles(grid),groups:T[]=[];
  for(let i=0;i<tiles.length;i+=2){
    const group=tiles.slice(i,i+2);
    groups.push({...market,id:`${market.id}_${String(i/2).padStart(3,'0')}`,
      bounds:boundsAround(group),
      areas:group.map(bounds=>({city:market.city,center:market.center,bounds})),rydeMapTiles:group} as unknown as T);
  }
  return groups;
}
