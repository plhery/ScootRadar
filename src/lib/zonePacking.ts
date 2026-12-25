import type { ZoneFile } from '@/lib/cityZones';

// A city's file of zones as the browser is sent it: each line of points as one text, which is half as much on the
// line as the numbers of data/city-zones/<id>.json (Berlin 225 KB for 483 KB) and gives the very same points.
// scripts/zone-file-loader.mjs writes it when the site is built; the files themselves stay as the apps' catalogs read them.

/** The points are written in millionths of a degree, as many decimals as the files have. */
export const POINT_SCALE = 1_000_000;

/** A line's points: each number the step from the one before it, in characters of five bits, the lowest first. */
export function unpackPoints(text: string): number[][] {
  const points: number[][] = [];
  const last = [0, 0];
  let axis = 0;
  let value = 0;
  let shift = 0;
  for (let index = 0; index < text.length; index++) {
    // From "0" on, but for the backslash, which a text in a script would need twice.
    const code = text.charCodeAt(index);
    const bits = code - (code > 92 ? 49 : 48);
    value |= (bits & 31) << shift;
    if (bits & 32) { shift += 5; continue; }
    last[axis] += value & 1 ? ~(value >> 1) : value >> 1;
    if (axis) points.push([last[0] / POINT_SCALE, last[1] / POINT_SCALE]);
    axis ^= 1;
    value = shift = 0;
  }
  return points;
}

type PackedZone = Omit<ZoneFile['zones'][number], 'ring' | 'lines'> & { ring?: string; lines?: string[] };

/** The file as data/city-zones/<id>.json has it. */
export function unpackZones(file: { zones: PackedZone[] }): ZoneFile {
  return {
    zones: file.zones.map(({ ring, lines, ...zone }) =>
      (lines ? { ...zone, lines: lines.map(unpackPoints) } : { ...zone, ring: unpackPoints(ring!) })),
  };
}
