import { spawnSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { describe, expect, it } from 'vitest';

const script = fileURLToPath(new URL('./check-french-feeds.mjs', import.meta.url));
const run = (...args) => spawnSync(process.execPath, [script, ...args], { encoding: 'utf8', timeout: 10_000 });
// The check with the scooter cache's /feeds answered from FEEDS, and any other request refused.
const STUB = `data:text/javascript,globalThis.fetch = async (url, init) => {
  if (String(url) === 'https://scooter-data.plhery.com/feeds') {
    return init.headers.Authorization === 'Bearer test-metrics-token' ? new Response(process.env.FEEDS) : new Response('{}', { status: 401 });
  }
  throw new Error('No request outside the stub');
};`;
const runWithFeeds = (feeds, ...args) => spawnSync(process.execPath, ['--import', STUB, script, ...args],
  { encoding: 'utf8', timeout: 10_000, env: { ...process.env, METRICS_TOKEN: 'test-metrics-token',
    FEEDS: JSON.stringify({ updatedAt: Date.now(), feeds }) } });

// Both answer before the first request, so neither reads a feed.
describe('the live catalog check', () => {
  it('prints its usage on --help', () => {
    const { status, stdout } = run('--help');
    expect(status).toBe(0);
    expect(stdout).toMatch(/^Usage: node scripts\/check-french-feeds\.mjs .*--fail-on=any\|gone/);
    expect(stdout).toContain('north-america');
    expect(stdout).toContain('--apps=cache reads the app maps');
  });

  it('refuses an option it does not know, instead of running the whole check without it', () => {
    for (const option of ['--nope', 'json', '--country=FR']) {
      const { status, stderr } = run('--countries=FR', option);
      expect(status, option).toBe(2);
      expect(stderr, option).toContain(`Unknown option ${option}\nUsage:`);
    }
  });

  it('counts the national feed once when it serves the Basel standby groups', () => {
    const national = 'national:lime_basel';
    const feeds = ['000', '001'].map(group => ({ id: 'switzerland:lime_ch_app_basel_' + group,
      state: 'standby', servedBy: national, vehicles: 0 }));
    const result = runWithFeeds([...feeds, { id: national, state: 'ok', vehicles: 12, observedAt: Date.now() }],
      '--countries=CH', '--apps=cache', '--fail-on=gone', '--json');
    const market = JSON.parse(result.stdout).systems.find(system => system.system === 'lime_ch_app_basel');
    expect(market).toMatchObject({ state: 'ok', availableScooters: 12 });
  });

  it('reads Japan\'s app maps from the scooter cache, a Lime market from its groups', () => {
    const now = Date.now();
    const luup = JSON.parse(readFileSync(new URL('../data/japanese-scooter-feeds.json', import.meta.url), 'utf8'))
      .systems.filter(system => system.luupAppCities).map(system => system.id);
    const states = { luup_jp_osaka: 'failing', luup_jp_kyoto: 'skipped' };
    const feeds = luup.filter(id => id !== 'luup_jp_nagoya').map(id => ({
      id: `japan:${id}`, state: states[id] ?? 'ok', vehicles: states[id] ? 0 : 2, observedAt: now - 60_000,
      ...(id === 'luup_jp_sendai' && { seasonOver: true }),
    })).concat(
      { id: 'japan:lime_jp_app_naha_000', state: 'ok', vehicles: 3, observedAt: now - 300_000 },
      { id: 'japan:lime_jp_app_naha_001', state: 'ok', vehicles: 4, observedAt: now - 60_000 },
      { id: 'japan:lime_jp_app_naha_old', state: 'failing', vehicles: 0, observedAt: null },
    );
    const { status, stdout } = runWithFeeds(feeds, '--countries=JP', '--fail-on=gone', '--apps=cache', '--json');
    expect(status).toBe(0);
    const systems = Object.fromEntries(JSON.parse(stdout).systems.map(result => [result.system, result]));
    expect(systems.luup_jp_shibuya).toMatchObject({ state: 'ok', availableScooters: 2, version: 'app-map (cache)' });
    expect(systems.luup_jp_osaka).toMatchObject({ state: 'failed', error: 'The scooter cache\'s collection is failing' });
    expect(systems.luup_jp_kyoto).toMatchObject({ state: 'paused', error: 'Closed by the operator for now' });
    expect(systems.luup_jp_sendai).toMatchObject({ state: 'paused', error: 'Season over, says the operator' });
    expect(systems.luup_jp_nagoya).toMatchObject({ state: 'failed', error: 'Not among the scooter cache\'s feeds' });
    expect(systems.lime_jp_app_naha).toMatchObject({ state: 'ok', availableScooters: 7 });
    expect(systems.lime_jp_app_naha.ageSeconds).toBeGreaterThanOrEqual(300);
  });

  it('reads Ryde markets from their private collector groups instead of fetching their native endpoint',()=>{
    const now=Date.now();
    const {status,stdout}=runWithFeeds([
      {id:'finland:ryde_app_fi_helsinki_000',state:'ok',vehicles:3,observedAt:now-60000},
      {id:'finland:ryde_app_fi_helsinki_001',state:'ok',vehicles:5,observedAt:now-30000},
    ],'--countries=FI','--apps=cache','--fail-on=gone','--json');
    expect(status).toBe(0);
    const helsinki=JSON.parse(stdout).systems.find(s=>s.system==='ryde_app_fi_helsinki');
    expect(helsinki).toMatchObject({state:'ok',availableScooters:8,version:'app-map (cache)'});
  });

  // Bogotá's Tembici, the docked share of a catalog of two entries, answered from ANSWERS by address: a JSON body,
  // or { fail } for a request whose connection the host closes. The scooter cache refuses, so Medellín's app map fails.
  const BOGOTA = 'https://bogota.publicbikesystem.net/customer/gbfs/v3.0';
  const ANSWERS_STUB = `data:text/javascript,globalThis.fetch = async url => {
    const answer = JSON.parse(process.env.ANSWERS)[String(url)];
    if (answer?.fail) throw new TypeError(answer.fail);
    return answer ? new Response(JSON.stringify(answer)) : new Response('{}', { status: 401 });
  };`;
  const bogota = feeds => {
    const answers = Object.fromEntries(Object.entries(feeds).map(([name, body]) => [`${BOGOTA}/${name}`, body]));
    answers[`${BOGOTA}/gbfs.json`] = { version: '3.0', data: { feeds: Object.keys(feeds).map(name => ({ name, url: `${BOGOTA}/${name}` })) } };
    const { status, stdout, stderr } = spawnSync(process.execPath, ['--import', ANSWERS_STUB, script, '--countries=CO', '--apps=cache', '--fail-on=gone', '--json'],
      { encoding: 'utf8', timeout: 10_000, env: { ...process.env, METRICS_TOKEN: 'test-metrics-token', ANSWERS: JSON.stringify(answers) } });
    return { status, stderr, share: status === null ? undefined : JSON.parse(stdout || '{}').systems?.find(system => system.system === 'tembici_co_bogota') };
  };
  const place = (station_id, lat = 4.65, lon = -74.05) => ({ station_id, lat, lon });
  const open = { is_installed: true, is_renting: true };

  it('counts a docked share\'s bikes at its stations, by its own types', () => {
    const last_updated = Math.round(Date.now() / 1000) - 60;
    const types = [['bike', 'bicycle', 'human'], ['ebike', 'bicycle', 'electric_assist'], ['moped', 'moped', 'electric']]
      .map(([vehicle_type_id, form_factor, propulsion_type]) => ({ vehicle_type_id, form_factor, propulsion_type }));
    const { status, share } = bogota({
      vehicle_types: { data: { vehicle_types: types } },
      station_information: { data: { stations: [place('a'), place('closed'), place('far', 6.2), place('huge'), place(7)] } },
      station_status: { last_updated, data: { stations: [
        { station_id: 'a', ...open, vehicle_types_available: [{ vehicle_type_id: 'bike', count: 3 }, { vehicle_type_id: 'ebike', count: 2 },
          { vehicle_type_id: 'moped', count: 4 }], num_vehicles_available: 9 },
        { station_id: 'closed', is_installed: true, is_renting: false, vehicle_types_available: [{ vehicle_type_id: 'bike', count: 5 }] },
        { station_id: 'far', ...open, vehicle_types_available: [{ vehicle_type_id: 'bike', count: 6 }] },
        { station_id: 'huge', ...open, vehicle_types_available: [{ vehicle_type_id: 'bike', count: 2_001 }] },
        { station_id: 7, is_installed: 1, is_renting: 1, vehicle_types_available: [{ vehicle_type_id: 'ebike', count: 1 }] },
        { station_id: 'unknown', ...open, vehicle_types_available: [{ vehicle_type_id: 'bike', count: 8 }] },
      ] } },
    });
    expect(status).toBe(0);
    expect(share).toMatchObject({ state: 'ok', version: '3.0', availableBikes: 6 });
    expect(share.ageSeconds).toBeGreaterThanOrEqual(60);
  });

  it('counts one with neither types nor a vehicle status, as V\u00e9lib\', by its two kinds and at its own time', () => {
    const { share } = bogota({
      station_information: { data: { stations: [place(1), place(2)] } },
      station_status: { lastUpdatedOther: Math.round(Date.now() / 1000), data: { stations: [
        { station_id: 1, ...open, num_bikes_available: 7, num_bikes_available_types: [{ mechanical: 4 }, { ebike: 3 }] },
        { station_id: 2, ...open, num_bikes_available: 5, num_ebikes_available: 2 },
      ] } },
    });
    expect(share).toMatchObject({ state: 'ok', availableBikes: 12 });
  });

  it('fails a docked share whose station status is out of date, or lacks its stations', () => {
    const station_information = { data: { stations: [place(1)] } };
    const stations = [{ station_id: 1, ...open, num_bikes_available: 7 }];
    expect(bogota({ station_information, station_status: { last_updated: Math.round(Date.now() / 1000) - 3_600, data: { stations } } }).share)
      .toMatchObject({ state: 'failed', error: 'Status timestamp missing or out of date' });
    expect(bogota({ station_information, station_status: { last_updated: Math.round(Date.now() / 1000), data: {} } }).share)
      .toMatchObject({ state: 'failed', error: 'Station list is missing' });
    expect(bogota({ station_information }).share).toMatchObject({ state: 'failed', error: 'Missing station_status feed' });
  });

  // On 7 December 2026 JCDecaux's host closed the connection of one such request, of a share whose discovery names
  // types and no vehicle status: the request had no reader left, and its failure ended the whole check without a report.
  it('reports a feed whose host closes the connection as failed, and goes on', () => {
    const { status, stderr, share } = bogota({
      vehicle_types: { fail: 'fetch failed' },
      station_information: { data: { stations: [place(1)] } },
      station_status: { last_updated: Math.round(Date.now() / 1000), data: { stations: [{ station_id: 1, ...open, num_bikes_available: 7 }] } },
    });
    expect(stderr).toBe('');
    expect(status).toBe(0);
    expect(share).toMatchObject({ state: 'failed', error: 'fetch failed' });
  });

  it('refuses an --apps= mode it does not know', () => {
    const { status, stderr } = run('--countries=DE', '--apps=nope');
    expect(status).toBe(2);
    expect(stderr).toContain('Use --apps=collect or --apps=cache\nUsage:');
  });
});
