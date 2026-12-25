// The streets of the map come before what else the page loads once it is up. The catalogs (useCatalogCoverage.ts) and
// the cities' rules (useRuleCatalogs.ts) with the zones they lead to (useCityZones.ts), 310 to 800 KB together, were
// asked for in the same moment as the first tiles, and on a slow line shared it with them: in Berlin, 1.1 MB of tiles,
// a phone showed its scooters over a blank ground until 13.8 s, and the zones at 15.6 s. One after the other, each is
// there sooner or no later.

/** How long the rest waits for tiles that don't come. */
export const STREETS_LONGEST_MS = 10_000;

let coming = false;
let timer: ReturnType<typeof setTimeout> | undefined;
const waiting = new Set<() => void>();

/** The map is about to ask for its first tiles. */
export function streetsComing(): void {
  coming = true;
  clearTimeout(timer);
  timer = setTimeout(streetsHere, STREETS_LONGEST_MS);
}

/** The first tiles are drawn, can't be had, or are no longer waited for. */
export function streetsHere(): void {
  coming = false;
  clearTimeout(timer);
  const loads = [...waiting];
  waiting.clear();
  for (const load of loads) load();
}

/** Loads now where no tiles are on their way, and once they are drawn otherwise. Gives the way to call it off. */
export function afterStreets(load: () => void): () => void {
  if (!coming) {
    load();
    return () => {};
  }
  waiting.add(load);
  return () => { waiting.delete(load); };
}
