import { describe, expect, it } from 'vitest';
import { boxIndex, listsMeeting } from '@/lib/boxIndex';
import { boundsIntersect, crossesDateLine } from '@/lib/geo';
import type { MapBounds } from '@/lib/types';

const box = (south: number, west: number, north: number, east: number): MapBounds => ({ south, west, north, east });

/** Whether two boxes meet, said the long way: each as one or two ranges of longitude that keep to -180..180. */
function meet(a: MapBounds, b: MapBounds): boolean {
  const ranges = (bounds: MapBounds) => crossesDateLine(bounds) ? [[bounds.west, 180], [-180, bounds.east]] : [[bounds.west, bounds.east]];
  return a.south <= b.north && a.north >= b.south
    && ((crossesDateLine(a) && crossesDateLine(b)) || ranges(a).some(([west, east]) => ranges(b).some(([from, to]) => west <= to && east >= from)));
}

describe('boxIndex', () => {
  const edges = [-180, -179, -90, 0, 10, 179, 180];
  const boxes = edges.flatMap(west => edges.flatMap(east => [box(-10, west, 10, east), box(10, west, 20, east), box(30, west, 40, east)]));

  it('finds what boundsIntersect finds, on either side of the 180° line and at the edges', () => {
    const index = boxIndex(boxes.map(bounds => [bounds]));
    for (const query of boxes) {
      const expected = boxes.flatMap((bounds, at) => meet(bounds, query) ? [at] : []);
      expect(listsMeeting(index, query)).toEqual(expected);
      expect(boxes.flatMap((bounds, at) => boundsIntersect(bounds, query) ? [at] : [])).toEqual(expected);
    }
  });

  it('names a list once whichever of its boxes meet, in order, and none without boxes', () => {
    const index = boxIndex([[box(0, 0, 1, 1), box(5, 5, 6, 6)], [], [box(0, 0, 9, 9), box(1, 1, 2, 2), box(3, 3, 4, 4)], [box(50, 50, 51, 51)]]);
    expect(listsMeeting(index, box(0, 0, 10, 10))).toEqual([0, 2]);
    expect(listsMeeting(index, box(5.5, 5.5, 5.6, 5.6))).toEqual([0, 2]);
    expect(listsMeeting(index, box(50, 50, 50, 50))).toEqual([3]);
    expect(listsMeeting(index, box(60, 60, 61, 61))).toEqual([]);
    expect(listsMeeting(boxIndex([]), box(0, 0, 1, 1))).toEqual([]);
  });
});
