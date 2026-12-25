// What protomaps-leaflet imports for others and this map never uses: Protomaps' own colours, as the map brings its
// own (quietGround.ts), and its one-file tile archives, as the map's tiles are single files at an address. Next puts
// this file in their place (next.config.ts), so that nobody waits for 56 KB of script that never runs.

export function namedFlavor(): never {
  throw new Error('Protomaps\' colours are left out of the site: next.config.ts, resolveAlias.');
}

export class PMTiles {
  constructor() {
    throw new Error('Tile archives are left out of the site: next.config.ts, resolveAlias.');
  }
}
