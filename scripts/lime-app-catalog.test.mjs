import { expect, it } from 'vitest';
import { limeAppCatalogs, limeAuditFingerprint } from './lime-app-catalog.mjs';
import { decodeLimeArea, limeAreaGrid, limeAreaTiles } from '../server/limeAreas';
import { boundsContainPoint } from '../src/lib/geo';
import { limeGridGroups } from '../src/lib/limeGrid';
import { serviceAreas } from '../src/lib/regionalScooterSystems';

it('removes the last generated market while preserving public feeds', () => {
  const publicFeed = { id: 'public' };
  const previous = { systems: [publicFeed, { id: 'retired', limeAppMap: true }] };
  const warnings = [];
  const catalogs = limeAppCatalogs({ verifiedOn: '2026-11-18', markets: [] },
    [{ code: 'RO', catalog: 'ro.json' }], () => previous, {}, message => warnings.push(message));
  expect(catalogs.get('ro.json')?.systems).toEqual([publicFeed]);
  expect(warnings.join(' ')).toContain('retired');
});

it('partitions the complete service grid into bounded groups and preserves public feeds and their provenance', () => {
  const publicFeed = { id: 'public', provider: 'lime', city: 'Public city', discoveryUrl: 'https://example.com/gbfs.json' };
  const previous = { verifiedOn: '2026-10-25', catalogSource: 'https://example.com/catalog', serviceAreaSources: ['https://example.com/public-geofence'], systems: [publicFeed,
    { id: 'old-app-group', limeAppMap: true }] };
  const market = { country: 'RO', city: 'Deva', center: [.015, .015], timeZone: 'Europe/Bucharest', regionToken: 'region',
    serviceAreas: [{ polygon: '???ozDozD??nzDnzD?' }], sourceDocuments: ['https://assets.lime.bike/zones_attributes/example.json'] };
  const warnings = [];
  const result = limeAppCatalogs({ verifiedOn: '2026-10-24', markets: [market] },
    [{ code: 'RO', catalog: 'ro.json' }], () => previous, { decodeLimeArea, limeAreaGrid }, message => warnings.push(message)).get('ro.json');
  expect(result.catalogSource).toBe(previous.catalogSource);
  expect(result.serviceAreaSources).toEqual(previous.serviceAreaSources);
  expect(result.verifiedOn).toBe('2026-10-25');
  expect(result.systems[0]).toBe(publicFeed);
  expect(result.systems.some(s => s.id === 'old-app-group')).toBe(false);
  expect(warnings).toEqual(['ro.json: old-app-group is no market of data/lime-app-regions.json, so it is left out']);
  // The market is one entry, as compact as its grid; its refresh groups are made from it.
  expect(result.systems.filter(s => s.limeAppMap).map(s => s.id)).toEqual(['lime_ro_app_deva']);
  const app = result.systems.filter(s => s.limeAppMap).flatMap(limeGridGroups);
  expect(app.map(s => s.id)).toEqual(app.map((_, i) => `lime_ro_app_deva_${String(i).padStart(3, '0')}`));
  expect(app.every(s => s.limeMapTiles.length <= 4 && s.limeMapTiles.length > 0)).toBe(true);
  const tiles = app.flatMap(s => s.limeMapTiles);
  const expected = limeAreaTiles([decodeLimeArea(market.serviceAreas[0].polygon)]);
  expect(tiles).toHaveLength(expected.length);
  expect(new Set(tiles.map(b => JSON.stringify(b))).size).toBe(expected.length);
  // The first group wraps onto the next row. Its enclosing rectangle also
  // contains the next group's cells; a street view there must wake only its owner.
  expect(app.filter(s => boundsContainPoint(s.bounds, .02, .02))).toHaveLength(2);
  expect(app.filter(s => serviceAreas(s).some(area => boundsContainPoint(area.bounds, .02, .02)))).toHaveLength(1);
});

it('gives a market its region, for a town whose name other states share', () => {
  const market = { country: 'US', city: 'Newport', region: 'WA', center: [.015, .015], timeZone: 'America/Los_Angeles', regionToken: 'spokane',
    serviceAreas: [{ polygon: '???ozDozD??nzDnzD?' }], sourceDocuments: ['https://assets.lime.bike/zones_attributes/example.json'] };
  const result = limeAppCatalogs({ verifiedOn: '2026-10-25', markets: [market, { ...market, city: 'Spokane', region: undefined }] },
    [{ code: 'US', catalog: 'us.json' }], () => ({ systems: [] }), { decodeLimeArea, limeAreaGrid }).get('us.json');
  expect(result.systems.map(s => [s.city, s.region])).toEqual([['Newport', 'WA'], ['Spokane', undefined]]);
  expect('region' in result.systems[1]).toBe(false);
});

it('keeps a market\'s seasonal pause, for every one of its groups', () => {
  const seasonal = { from: '11-16', until: '04-15', timeZone: 'America/Toronto' };
  const market = { country: 'CA', city: 'Laval', region: 'QC', center: [.015, .015], timeZone: 'America/Toronto', regionToken: 'laval',
    serviceAreas: [{ polygon: '???ozDozD??nzDnzD?' }], sourceDocuments: ['https://assets.lime.bike/zones_attributes/example.json'], seasonal };
  const result = limeAppCatalogs({ verifiedOn: '2026-10-26', markets: [market, { ...market, city: 'Montréal', seasonal: undefined }] },
    [{ code: 'CA', catalog: 'ca.json' }], () => ({ systems: [] }), { decodeLimeArea, limeAreaGrid }).get('ca.json');
  expect(result.systems[0].seasonal).toEqual(seasonal);
  expect(result.systems[0]).toHaveProperty('seasonal');
  expect(limeGridGroups(result.systems[0]).every(group => group.seasonal === seasonal)).toBe(true);
  expect('seasonal' in result.systems[1]).toBe(false);
});

it('marks a market of e-bikes alone, as Barcelona\'s, for every one of its groups', () => {
  const market = { country: 'DE', city: 'Dresden', center: [.015, .015], timeZone: 'Europe/Berlin', regionToken: 'dresden', bikesOnly: true,
    serviceAreas: [{ polygon: '???ozDozD??nzDnzD?' }], sourceDocuments: ['https://assets.lime.bike/zones_attributes/example.json'] };
  const result = limeAppCatalogs({ verifiedOn: '2026-11-30', markets: [market, { ...market, city: 'Leipzig', bikesOnly: undefined }] },
    [{ code: 'DE', catalog: 'de.json' }], () => ({ systems: [] }), { decodeLimeArea, limeAreaGrid }).get('de.json');
  expect(result.systems[0].bikesOnly).toBe(true);
  expect(limeGridGroups(result.systems[0]).every(group => group.bikesOnly === true && group.limeAppMap === true)).toBe(true);
  expect('bikesOnly' in result.systems[1]).toBe(false);
});

it('reads a scooter town\'s e-bikes past its scooter zone, as London\'s, in a market of their own, leaving out the views inside that zone', () => {
  // Google's polyline encoding, as Lime's zone documents write their polygons.
  const encode = points => {
    let lat = 0, lng = 0;
    return points.map(([a, b]) => {
      const [y, x] = [Math.round(a * 1e5), Math.round(b * 1e5)];
      const text = [y - lat, x - lng].map(value => {
        let n = value < 0 ? ~(value << 1) : value << 1, out = '';
        while (n >= 0x20) { out += String.fromCharCode((0x20 | (n & 0x1f)) + 63); n >>= 5; }
        return out + String.fromCharCode(n + 63);
      }).join('');
      [lat, lng] = [y, x];
      return text;
    }).join('');
  };
  const square = (south, west, side) => encode([[south, west], [south, west + side], [south + side, west + side], [south + side, west]]);
  const scooters = { country: 'GB', city: 'London', center: [.06, .06], timeZone: 'Europe/London', regionToken: 'london',
    serviceAreas: [{ polygon: square(.03, .03, .06) }], sourceDocuments: ['https://assets.lime.bike/zones_attributes/London.json'] };
  const bikes = { ...scooters, bikesOnly: true, serviceAreas: [{ polygon: square(0, 0, .12) }] };
  const systems = limeAppCatalogs({ verifiedOn: '2026-11-30', markets: [scooters, bikes] }, [{ code: 'GB', catalog: 'gb.json' }],
    () => ({ systems: [] }), { decodeLimeArea, limeAreaGrid }).get('gb.json').systems;
  expect(systems.map(system => system.id)).toEqual(['lime_gb_app_london', 'lime_gb_app_london_bikes']);
  const tiles = limeGridGroups(systems[1]).flatMap(group => group.limeMapTiles);
  const inside = tile => tile.south >= .03 && tile.west >= .03 && tile.north <= .09 && tile.east <= .09;
  expect(tiles.length).toBeLessThan(limeAreaTiles([decodeLimeArea(bikes.serviceAreas[0].polygon)]).length);
  expect(tiles.some(inside)).toBe(false);
  // Every place of the bike zone outside the scooters' is in a view of the bike market.
  for (let lat = .001; lat < .12; lat += .004) for (let lng = .001; lng < .12; lng += .004) {
    if (lat > .03 && lat < .09 && lng > .03 && lng < .09) continue;
    expect(tiles.some(tile => boundsContainPoint(tile, lat, lng))).toBe(true);
  }
  // A town of e-bikes alone keeps its own name, as Barcelona's.
  const alone = limeAppCatalogs({ verifiedOn: '2026-11-30', markets: [{ ...bikes, city: 'Potters Bar' }] }, [{ code: 'GB', catalog: 'gb.json' }],
    () => ({ systems: [] }), { decodeLimeArea, limeAreaGrid }).get('gb.json').systems;
  expect(alone.map(system => system.id)).toEqual(['lime_gb_app_potters_bar']);
});

it('keeps geometry audit evidence valid across label changes and invalidates it when a tile changes', () => {
  const market = { country: 'RO', city: 'Deva', regionToken: 'region', serviceAreas: [{ polygon: 'outline' }] };
  const systems = [{ limeMapTiles: [{ south: 0, north: 1, west: 0, east: 1 }] }];
  const fingerprint = limeAuditFingerprint('protocol', market, systems);
  expect(limeAuditFingerprint('protocol', { ...market, aliases: ['Déva'] }, systems)).toBe(fingerprint);
  expect(limeAuditFingerprint('protocol', market, [{ limeMapTiles: [] }])).not.toBe(fingerprint);
  expect(limeAuditFingerprint('changed-protocol', market, systems)).not.toBe(fingerprint);
});

it('keeps the catalog grid when the same grid computed on another processor differs in its last bit', () => {
  const market = { country: 'RO', city: 'Deva', center: [.015, .015], timeZone: 'Europe/Bucharest', regionToken: 'region',
    serviceAreas: [{ polygon: '???ozDozD??nzDnzD?' }], sourceDocuments: ['https://assets.lime.bike/zones_attributes/example.json'] };
  const grid = limeAreaGrid([decodeLimeArea(market.serviceAreas[0].polygon)]);
  const step = new Float64Array([grid.lngStep]);
  new BigUint64Array(step.buffer)[0] += 1n;
  const generate = lngStep => limeAppCatalogs({ verifiedOn: '2026-10-25', markets: [market] }, [{ code: 'RO', catalog: 'ro.json' }],
    () => ({ systems: [{ id: 'lime_ro_app_deva', limeAppMap: true, limeMapGrid: { ...grid, lngStep } }] }), { decodeLimeArea, limeAreaGrid })
    .get('ro.json').systems[0].limeMapGrid.lngStep;
  expect(step[0]).not.toBe(grid.lngStep);
  expect(generate(step[0])).toBe(step[0]);
  expect(generate(grid.lngStep * 1.001)).toBe(grid.lngStep);
});

it('stops on a key set by hand on a market\'s entry in the catalog, which it would drop, and tells of what it changes', () => {
  const market = { country: 'CA', city: 'Regina', region: 'SK', center: [.015, .015], timeZone: 'America/Regina', regionToken: 'regina',
    serviceAreas: [{ polygon: '???ozDozD??nzDnzD?' }], sourceDocuments: ['https://assets.lime.bike/zones_attributes/example.json'] };
  const seasonal = { from: '11-01', until: '05-01', timeZone: 'America/Regina' };
  const generate = (systems, markets = [market]) => {
    const warnings = [];
    limeAppCatalogs({ verifiedOn: '2026-11-02', markets }, [{ code: 'CA', catalog: 'ca.json' }], () => ({ systems }),
      { decodeLimeArea, limeAreaGrid }, message => warnings.push(message));
    return warnings;
  };
  // A pause written into the country's catalog instead of data/lime-app-regions.json.
  expect(() => generate([{ id: 'lime_ca_app_regina', limeAppMap: true, seasonal }]))
    .toThrow('ca.json: lime_ca_app_regina has "seasonal", which its market (Regina) in data/lime-app-regions.json doesn\'t give');
  // Set on the market, it is written and nothing is said.
  expect(generate([{ id: 'lime_ca_app_regina', limeAppMap: true, seasonal }], [{ ...market, seasonal }])).toEqual([]);
  // A value the market changes, and an entry whose market is gone, are told.
  expect(generate([{ id: 'lime_ca_app_regina', limeAppMap: true, seasonal: { ...seasonal, until: '04-15' } },
    { id: 'lime_ca_app_moose_jaw', limeAppMap: true }], [{ ...market, seasonal }])).toEqual([
    'ca.json: lime_ca_app_regina\'s "seasonal" becomes {"from":"11-01","until":"05-01","timeZone":"America/Regina"} from ' +
      'data/lime-app-regions.json ({"from":"11-01","until":"04-15","timeZone":"America/Regina"} in the catalog)',
    'ca.json: lime_ca_app_moose_jaw is no market of data/lime-app-regions.json, so it is left out',
  ]);
});
