// Which apps rent bikes in the towns of their scooters: data/app-bikes.json, from two weeks of the cache's metrics
// (docs/bikes-beta.md, "Bikes alone"). With Bikes alone chosen the map lists an app only where it rents bikes.
//
//   node scripts/update-app-bikes.mjs bikes.json scooters.json [--write]
//
// The two files are Prometheus's answers to max_over_time(scootradar_feed_bikes{job="scootradar-cache"}[15d]) and
// max_over_time(scootradar_feed_vehicles{job="scootradar-cache"}[15d]). Without --write it only says what would change.
// An app once seen with bikes stays among those that rent them: Ryde's 326 in Bærum on 7 December 2026 were all put
// away for the winter a week later. A Lime market is never found without bikes here: its e-bikes are read only where
// somebody looks for them, so one without any is entered by hand, after its map was asked for them.

import { readFileSync, writeFileSync } from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { catalogSystems } from './country-catalog.mjs';

/** Fewer bikes at once than this, or than one for a hundred of its scooters, are strays of a neighbouring town. */
export const FEWEST_BIKES = 3;
export const FEWEST_SHARE = 0.01;
/** The keys of the feeds whose reader asks for scooters alone, or counts vehicles of no kind: BinBin's, Skyss's, LUUP's. */
const READS_NO_BIKES = ['binbinAppArea', 'skyssAppZone', 'luupAppCities', 'jetAppMap'];

/**
 * The file's lists brought up to date with the catalogs' systems and each feed's most bikes and most scooters at once,
 * `{ id: [bikes, scooters] }`: `with`, the apps' feeds that have listed bikes of their own, `without`, those with
 * scooters and none. A feed in neither is not known, and its app is listed.
 */
export function updatedAppBikes(file, systems, seen) {
  // A Lime market of the catalogs is a feed for each of its refresh groups (`lime_no_app_bergen_004`).
  const groups = {};
  for (const [id, [bikes, scooters]] of Object.entries(seen)) {
    const market = groups[id.replace(/_\d{3,}$/, '')] ??= [0, 0];
    market[0] += bikes;
    market[1] += scooters;
  }
  const ids = new Set(systems.map(system => system.id));
  const kept = new Set(file.with), without = new Set(file.without);
  for (const system of systems) {
    const [bikes, scooters] = (system.limeMapGrid ? groups : seen)[system.id] ?? [0, 0];
    if (bikes >= FEWEST_BIKES && bikes >= scooters * FEWEST_SHARE) kept.add(system.id);
    else if (scooters > 0 && !system.limeMapGrid && !READS_NO_BIKES.some(key => system[key])) without.add(system.id);
  }
  return {
    ...file,
    with: [...kept].filter(id => ids.has(id)).sort(),
    without: [...without].filter(id => ids.has(id) && !kept.has(id)).sort(),
  };
}

/** The highest figures of the feeds, by the id of their system: a feed is named by its source, as `norway:voi_no_oslo`. */
export function feedMaxima(bikes, scooters) {
  const seen = {};
  for (const [answer, index] of [[bikes, 0], [scooters, 1]]) {
    for (const { metric, value } of answer.data.result) (seen[metric.feed.replace(/^[^:]*:/, '')] ??= [0, 0])[index] = Number(value[1]);
  }
  return seen;
}

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
if (process.argv[1] && path.resolve(process.argv[1]) === fileURLToPath(import.meta.url)) {
  const [bikes, scooters] = process.argv.slice(2).filter(argument => !argument.startsWith('--')).map(file => JSON.parse(readFileSync(file, 'utf8')));
  if (!scooters) throw new Error('Usage: node scripts/update-app-bikes.mjs bikes.json scooters.json [--write]');
  const readJson = file => JSON.parse(readFileSync(path.join(root, file), 'utf8'));
  const systems = catalogSystems(readJson('data/countries.json').countries, readJson).filter(system => !system.bikesOnly);
  const target = path.join(root, 'data/app-bikes.json');
  const file = JSON.parse(readFileSync(target, 'utf8'));
  const next = updatedAppBikes(file, systems, feedMaxima(bikes, scooters));
  for (const list of ['with', 'without']) {
    for (const id of next[list].filter(id => !file[list].includes(id))) console.log(`+ ${list}: ${id}`);
    for (const id of file[list].filter(id => !next[list].includes(id))) console.log(`- ${list}: ${id}`);
  }
  console.log(`${next.with.length} with bikes, ${next.without.length} without`);
  if (process.argv.includes('--write')) {
    writeFileSync(target, `${JSON.stringify({ ...next, checked: new Date().toISOString().slice(0, 10) }, null, 2)}\n`);
    console.log('Written: now run npm run generate:providers.');
  }
}
