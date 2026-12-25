// Writes the cities' zones built into the app one file a city, from the city-zones.json that
// scripts/generate-provider-catalog.mjs writes with all of them, so that the app reads those of the city its map is
// over and no other's (CityZoneData): with 78 cities the one file had 11.5 MB, which every launch read.
// node android/scripts/split-city-zones.mjs <the generated resources> <where to write>; the build runs it.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [from, to] = process.argv.slice(2);
const folder = 'com/plhery/scootradar/core/generated';
const read = name => JSON.parse(readFileSync(join(from, folder, name), 'utf8'));

// A zone's id begins with its city's, "wien-parking-1abcfc08"; the cities are in the catalog's order, as the map draws them.
const cities = new Map(read('catalog.json').zoneCities.map(id => [id, []]));
for (const zone of read('city-zones.json')) {
  const zones = cities.get(zone.id.split('-')[0]);
  if (!zones) throw new Error(`${zone.id}: a zone of no city the catalog lists`);
  zones.push(zone);
}

const output = join(to, folder, 'city-zones');
mkdirSync(output, { recursive: true });
const index = [];
for (const [id, zones] of cities) {
  if (!zones.length) throw new Error(`${id}: a city without a zone`);
  const { authority, timeZone, source } = zones[0];
  // Whole millionths of a degree, south, west, north and east of its zones: the map reads the city's file once it is over them.
  const box = [Infinity, Infinity, -Infinity, -Infinity];
  for (const zone of zones) {
    if (zone.authority !== authority || zone.timeZone !== timeZone || zone.source !== source) {
      throw new Error(`${zone.id}: a city's zones have one authority, time zone and source`);
    }
    zone.ring.forEach((value, at) => {
      const side = at % 2;
      box[side] = Math.min(box[side], value);
      box[side + 2] = Math.max(box[side + 2], value);
    });
  }
  index.push({ id, bounds: box });
  // One zone a line, to read when a test fails.
  const lines = zones.map(({ id, kind, maxSpeedKph, ring }) => JSON.stringify({ id, kind, maxSpeedKph, ring }));
  const head = JSON.stringify({ authority, timeZone, source }).slice(0, -1);
  writeFileSync(join(output, `${id}.json`), `${head},"zones":[\n${lines.join(',\n')}\n]}\n`);
}
writeFileSync(join(output, 'index.json'), `[\n${index.map(city => JSON.stringify(city)).join(',\n')}\n]\n`);
