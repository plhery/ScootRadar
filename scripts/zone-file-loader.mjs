// Turbopack's loader of data/city-zones/<id>.json for the website (next.config.ts): the zones with each line of points
// packed as one text, which src/lib/zonePacking.ts unpacks in the browser. What the file holds besides its zones, for
// the apps' catalogs and the checks, is left out: the map reads the zones alone.

const POINT_SCALE = 1_000_000;

/** The points as unpackPoints in src/lib/zonePacking.ts reads them. Throws for one with more decimals than it keeps. */
export function packPoints(points) {
  let text = '';
  const last = [0, 0];
  for (const point of points) {
    for (const axis of [0, 1]) {
      const whole = Math.round(point[axis] * POINT_SCALE);
      if (point.length !== 2 || whole / POINT_SCALE !== point[axis]) throw new Error(`Not a point of six decimals: ${JSON.stringify(point)}`);
      const step = whole - last[axis];
      last[axis] = whole;
      let rest = step < 0 ? (~step * 2) + 1 : step * 2;
      do {
        const bits = (rest % 32) + (rest >= 32 ? 32 : 0);
        rest = Math.floor(rest / 32);
        text += String.fromCharCode(bits + (bits >= 44 ? 49 : 48));
      } while (rest);
    }
  }
  return text;
}

export function packZones({ zones }) {
  return {
    zones: zones.map(zone => (zone.lines ? { ...zone, lines: zone.lines.map(packPoints) } : { ...zone, ring: packPoints(zone.ring) })),
  };
}

export default function zoneFileLoader(source) {
  const packed = JSON.stringify(packZones(JSON.parse(source))).replace(/[\\']/g, '\\$&').replace(/[\u2028\u2029]/g,
    character => `\\u${character.charCodeAt(0).toString(16)}`);
  return `import { unpackZones } from '@/lib/zonePacking';\nexport default unpackZones(JSON.parse('${packed}'));\n`;
}
