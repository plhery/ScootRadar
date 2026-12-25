// Cuts the catalog scripts/generate-provider-catalog.mjs writes for the app, catalog.json and the 11.5 MB of
// city-zones.json, into the files the app reads apart, each when it needs it (CatalogData.kt):
// - coverage.json, where the operators are, the towns and the countries: only without a live catalog, which has them too
//   (docs/live-catalog.md); and towns.json, how many towns that is, which a live catalog is checked against;
// - rules.json, the night bans and the streets' rules;
// - city-zones/, the cities' zones built in, a file a city; index.json, where those cities are; and downloads.json, the
//   cities whose zones the app downloads instead.
// node android/scripts/split-catalog.mjs <the generated resources> <where to write>; the build runs it.
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
import { join } from 'node:path';

const [from, to] = process.argv.slice(2);
const folder = 'com/plhery/scootradar/core/generated';
const read = name => JSON.parse(readFileSync(join(from, folder, name), 'utf8'));
const write = (name, text) => writeFileSync(join(to, folder, name), text);
// One entry a line, to read when a test fails.
const list = entries => (entries.length ? `[\n${entries.map(entry => JSON.stringify(entry)).join(',\n')}\n]` : '[]');
mkdirSync(join(to, folder, 'city-zones'), { recursive: true });

const { curfews, ruleZones, zoneDownloads, zoneCities, ...coverage } = read('catalog.json');
const object = sections => `{\n${Object.entries(sections)
  .map(([name, value]) => `${JSON.stringify(name)}: ${Array.isArray(value) ? list(value) : JSON.stringify(value)}`)
  .join(',\n')}\n}\n`;
write('coverage.json', object(coverage));
write('towns.json', `${coverage.cities.length}\n`);
write('rules.json', object({ curfews, ruleZones }));
write('city-zones/downloads.json', `${list(zoneDownloads)}\n`);

// A zone's id begins with its city's, "wien-parking-1abcfc08"; the cities are in the catalog's order, as the map draws them.
const cities = new Map(zoneCities.map(id => [id, []]));
for (const zone of read('city-zones.json')) {
  const zones = cities.get(zone.id.split('-')[0]);
  if (!zones) throw new Error(`${zone.id}: a zone of no city the catalog lists`);
  zones.push(zone);
}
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
  const rings = zones.map(({ id, kind, maxSpeedKph, ring }) => ({ id, kind, maxSpeedKph, ring }));
  write(`city-zones/${id}.json`, `${JSON.stringify({ authority, timeZone, source }).slice(0, -1)},"zones":${list(rings)}}\n`);
}
write('city-zones/index.json', `${list(index)}\n`);
