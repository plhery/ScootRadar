import { edgesIntersect } from '@/lib/geo';
import type { MapBounds } from '@/lib/types';

/**
 * The boxes of many lists, the coverage of every feed or the service areas of every system, their edges side by side
 * in one array of numbers. Each answer of the cache asks several times which of some 5,800 feeds, of 19,000 boxes, meet
 * its view: from the feeds' own objects, each somewhere else in memory, that took 4 to 5 ms each time on the server
 * (25 December 2026).
 */
export interface BoxIndex {
  /** South, west, north and east of each box, a list's after another's. */
  readonly edges: Float64Array;
  /** Which list each box is of, in ascending order. */
  readonly lists: Int32Array;
}

export function boxIndex(lists: readonly (readonly MapBounds[])[]): BoxIndex {
  const count = lists.reduce((sum, boxes) => sum + boxes.length, 0);
  const edges = new Float64Array(count * 4), owners = new Int32Array(count);
  let box = 0;
  lists.forEach((boxes, list) => {
    for (const { south, west, north, east } of boxes) {
      const at = box * 4;
      edges[at] = south;
      edges[at + 1] = west;
      edges[at + 2] = north;
      edges[at + 3] = east;
      owners[box++] = list;
    }
  });
  return { edges, lists: owners };
}

/** The lists with a box meeting the query's (boundsIntersect), by their index, in order. */
export function listsMeeting({ edges, lists }: BoxIndex, { south, west, north, east }: MapBounds): number[] {
  const meeting: number[] = [];
  let last = -1;
  for (let box = 0, at = 0; box < lists.length; box++, at += 4) {
    if (lists[box] !== last && edgesIntersect(edges[at], edges[at + 1], edges[at + 2], edges[at + 3], south, west, north, east)) {
      last = lists[box];
      meeting.push(last);
    }
  }
  return meeting;
}
