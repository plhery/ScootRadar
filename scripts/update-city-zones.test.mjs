import { spawnSync } from 'node:child_process';
import { mkdtempSync, mkdirSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { expect, it } from 'vitest';

it('retains a layer when co-located ArcGIS features saturate every subdivision', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'zones-limit-'));
  try {
    mkdirSync(join(cwd, 'data/city-zones'), { recursive: true });
    const url = 'https://fixture.invalid/MapServer';
    const layer = { kind: 'parking', layer: 0, url, envelope: '0,0,1,1' };
    writeFileSync(join(cwd, 'data/city-zones.json'), JSON.stringify({ verifiedOn: '2026-10-30', cities: [{ id: 'test', layers: [layer] }] }));
    const previous = join(cwd, 'data/city-zones/test.json');
    writeFileSync(previous, '{"zones":[]}');
    writeFileSync(join(cwd, 'fixture.mjs'), `let requests = 0;
      globalThis.setTimeout = callback => { callback(); };
      globalThis.fetch = async url => {
        if (++requests > 30) throw Error("request budget exceeded");
        return Response.json(url.includes('/identify?') ? { results: [{}, {}] } : { maxRecordCount: 2 });
      };`);
    const output = spawnSync(process.execPath, ['--import', './fixture.mjs', resolve('scripts/update-city-zones.mjs'), 'test'], { cwd, encoding: 'utf8' });
    expect(output.status).toBe(1);
    expect(JSON.parse(readFileSync(join(cwd, 'data/city-zones.json'))).verifiedOn).toBe('2026-10-30');
    expect(output.stderr).toContain('subdivision limit');
    expect(readFileSync(previous, 'utf8')).toBe('{"zones":[]}');
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

it('restores the scooter corral colour after drawing a bike-only symbol', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'zones-colour-'));
  try {
    mkdirSync(join(cwd, 'data/city-zones'), { recursive: true });
    const layer = { kind: 'parking', format: 'geopdf', url: 'https://fixture.invalid/map.pdf',
      ocg: 'Corrals', symbols: { '1': 'Scooter', '0': null }, nameField: 'name' };
    writeFileSync(join(cwd, 'data/city-zones.json'), JSON.stringify({ cities: [{ id: 'test', layers: [layer] }] }));
    const pdf = `/VP [ << /BBox [0 0 10 10] /WKT (PROJCS["Mercator"]) /GPTS [0 0 1 0 1 1 0 1] /LPTS [0 0 0 1 1 1 1 0]
1 0 obj << /Type /OCG /Name (Corrals) >> endobj
2 0 obj << /Properties << /Layer 1 0 R >> >> endobj
3 0 obj << /Subtype /Form >> stream
/OC /Layer BDC 1 g 1 1 1 1 re f q 0 g 3 3 1 1 re f Q 5 5 1 1 re f EMC
endstream endobj`;
    writeFileSync(join(cwd, 'fixture.mjs'), 'globalThis.fetch = async () => new Response(' + JSON.stringify(pdf) + ')');
    const result = spawnSync(process.execPath, ['--import', './fixture.mjs', resolve('scripts/update-city-zones.mjs')], { cwd, encoding: 'utf8' });
    expect(result.status, result.stderr).toBe(0);
    const { zones } = JSON.parse(readFileSync(join(cwd, 'data/city-zones/test.json')));
    expect(zones.map(zone => zone.name)).toEqual(['Scooter', 'Scooter']);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});

it('reads a layer by its name, whatever number the service gives it, and keeps the last zones when no layer has it', () => {
  const cwd = mkdtempSync(join(tmpdir(), 'zones-name-'));
  try {
    mkdirSync(join(cwd, 'data/city-zones'), { recursive: true });
    const url = 'https://fixture.invalid/MapServer';
    const catalog = layers => writeFileSync(join(cwd, 'data/city-zones.json'), JSON.stringify({ verifiedOn: '2026-10-30', cities: [{ id: 'test', place: 'Test', layers }] }));
    // The City of London's parking places went from 86 to 84 in December 2026, and 86 to its monuments.
    const query = { kind: 'parking', url, layerName: 'Parking places' };
    catalog([query, { kind: 'noRide', url, layerName: 'No go', nameField: 'name', envelope: '0,0,1,1' }]);
    writeFileSync(join(cwd, 'fixture.mjs'), `const square = at => [[at, at], [at, at + 0.001], [at + 0.001, at + 0.001], [at + 0.001, at], [at, at]];
      const answer = url => url.includes('/84/query?') ? { features: [{ attributes: { OBJECTID: 1, Name: 'Bay' }, geometry: { rings: [square(0.1)] } }] }
        // A zone of two parts, as Bergen's at Møllendal.
        : url.includes('/identify?') && url.includes('all%3A7&') ? { results: [{ attributes: { OBJECTID: '36', name: 'Two parts' }, geometry: { rings: [square(0.2), square(0.3)] } }] }
        : { layers: [{ id: 84, name: 'Parking places' }, { id: 86, name: 'Monuments' }, { id: 7, name: 'No go' }] };
      globalThis.fetch = async url => Response.json(answer(String(url)));`);
    const run = () => spawnSync(process.execPath, ['--import', './fixture.mjs', resolve('scripts/update-city-zones.mjs')], { cwd, encoding: 'utf8' });
    const read = run();
    expect(read.status, read.stderr).toBe(0);
    const file = join(cwd, 'data/city-zones/test.json');
    expect(JSON.parse(readFileSync(file)).zones.map(({ id, name }) => [id, name])).toEqual([
      ['test-no-ride-36-1', 'Two parts'], ['test-no-ride-36-2', 'Two parts'], ['test-parking-1', 'Bay']]);
    const before = readFileSync(file, 'utf8');
    catalog([{ ...query, layerName: 'Gone' }]);
    const gone = run();
    expect(gone.status).toBe(1);
    expect(gone.stderr).toContain('0 layers named Gone; its last zones are kept');
    expect(readFileSync(file, 'utf8')).toBe(before);
  } finally {
    rmSync(cwd, { recursive: true, force: true });
  }
});
