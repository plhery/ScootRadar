import { readdirSync, readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import { unpackPoints, unpackZones } from '@/lib/zonePacking';
import zoneFileLoader, { packPoints, packZones } from '../../scripts/zone-file-loader.mjs';

describe('a city\'s packed zones', () => {
  it('are the very zones of its file, for every city', () => {
    for (const name of readdirSync('data/city-zones')) {
      const { zones } = JSON.parse(readFileSync(`data/city-zones/${name}`, 'utf8'));
      expect(unpackZones(JSON.parse(JSON.stringify(packZones({ zones })))), name).toEqual({ zones });
    }
  });

  it('keep a point on either side of the equator and of Greenwich, and far from the one before', () => {
    const points = [[0, 0], [-90, -180], [90, 180], [0.000001, -0.000001], [-33.868801, 151.209302], [52.52, 13.405], [52.52, 13.405]];
    expect(unpackPoints(packPoints(points))).toEqual(points);
    expect(unpackPoints('')).toEqual([]);
    // In a script no character of it needs a backslash.
    expect(packPoints(points)).not.toMatch(/[\\'"]/);
  });

  it('refuse a point it could not give back', () => {
    expect(() => packPoints([[52.5200001, 13.405]])).toThrow('Not a point of six decimals');
    expect(() => packPoints([[52.52]])).toThrow('Not a point of six decimals');
  });

  it('are written into the site as a script that gives them back, whatever the names hold', () => {
    const file = { source: 'left out', zones: [{ id: 'x-1', kind: 'slow', name: 'L\'\\ "Aéroport"\u2028', ring: [[45.72, 5.08], [45.73, 5.08], [45.73, 5.09]] }] };
    const script = zoneFileLoader(JSON.stringify(file));
    const [, literal] = script.match(/JSON\.parse\(('[^\n]*')\)/)!;
    // The literal is read as the browser reads the script.
    expect(unpackZones(JSON.parse(new Function(`return ${literal}`)()))).toEqual({ zones: file.zones });
  });
});
