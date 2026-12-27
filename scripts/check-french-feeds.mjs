import { readFileSync } from 'node:fs';
import { holdOffMs, hostPacer } from './host-pacing.mjs';
import { seasonalPaused } from './seasonal-pauses.mjs';

// The catalogs of data/countries.json. --countries= takes country codes (FR,DE), a continent
// (--help lists them) or all; --except= leaves countries out: check:europe skips France,
// which check:france covers.
const countries = JSON.parse(readFileSync(new URL('../data/countries.json', import.meta.url), 'utf8')).countries
  .filter(country => country.catalog);
const catalogs = Object.fromEntries(countries.map(country => [country.code, country.catalog]));
const usage = `Usage: node scripts/check-french-feeds.mjs [--countries=CODES] [--except=CODES] [--fail-on=any|gone] [--apps=collect|cache] [--json]
Reads each catalog feed live, France's unless --countries= names others: country codes (FR,DE), a continent
(${[...new Set(countries.map(country => country.continent))].join(', ')}) or all. --apps=cache reads the app maps' states,
and those of the feeds that need the cache's tokens, from the scooter cache instead of collecting them here, as the
weekly workflow does; it needs the cache's METRICS_TOKEN in the environment.`;
const args = process.argv.slice(2);
if (args.some(arg => arg === '--help' || arg === '-h')) {
  console.log(usage);
  process.exit(0);
}
// An unknown option would otherwise run the whole check without it.
const unknown = args.filter(arg => !['--countries=', '--except=', '--fail-on=', '--apps='].some(name => arg.startsWith(name)) && arg !== '--json');
if (unknown.length) {
  console.error(`Unknown option ${unknown.join(' ')}\n${usage}`);
  process.exit(2);
}
const option =name => process.argv.find(arg => arg.startsWith(`--${name}=`))?.split('=')[1].split(',');
const except = option('except') ?? [];
const requested = (option('countries') ?? ['FR']).flatMap(name => name === 'all'
  ? countries.map(country => country.code)
  : countries.some(country => country.continent === name)
    ? countries.filter(country => country.continent === name).map(country => country.code)
    : [name]).filter(country => !except.includes(country));
if (requested.some(country => !catalogs[country]) || except.some(country => !catalogs[country])) {
  throw new Error(`Use --countries=all, a continent or some of ${Object.keys(catalogs).join(',')}`);
}
// --fail-on=gone fails the run only for an entry its operator no longer serves, as the weekly workflow does.
const failOn = process.argv.find(arg => arg.startsWith('--fail-on='))?.split('=')[1] ?? 'any';
if (!['any', 'gone'].includes(failOn)) throw new Error('Use --fail-on=any or --fail-on=gone');
// The app maps are collected here, with the sessions of the environment, or read from the scooter
// cache, which alone holds them all: a second client would spend sessions that rotate on renewal.
const apps = option('apps')?.[0] ?? 'collect';
if (!['collect', 'cache'].includes(apps)) {
  console.error(`Use --apps=collect or --apps=cache\n${usage}`);
  process.exit(2);
}
const catalog = { systems: requested.flatMap(country => JSON.parse(readFileSync(
  new URL(`../${catalogs[country]}`, import.meta.url), 'utf8')).systems.map(system => ({ ...system, country }))) };
const results = [];
const headers = { Accept: 'application/json', 'User-Agent': 'scootradar/2.0 (scootradar.com)' };
// The app collectors bundled below (appCollector) name themselves from the deployment's SITE_URL and SITE_NAME
// (src/lib/serviceIdentity.ts): as this check does, not as a neutral copy at localhost:3000, unless the
// environment names another site.
process.env.SITE_URL ??= 'https://scootradar.com';
process.env.SITE_NAME ??= 'ScootRadar';
// As HOST_HEADERS in src/lib/scooterFeeds.ts: Entur answers only clients that name themselves.
const hostHeaders = { 'api.entur.io': { 'ET-Client-Name': 'scootradar-map' } };
// Dott's listing of a country names only the regions it still serves publicly. Its CDN
// keeps a 404 for hours and an unknown query parameter answers 400: no cache busting.
const DOTT = 'https://gbfs.api.ridedott.com';
const MOBIDATA_BW = 'https://api.mobidata-bw.de';
// As HOST_AUTH in src/lib/scooterFeeds.ts: NRW.Mobidrom answers only with an OAuth token, which the
// scooter cache holds and this check doesn't, so its 401 says nothing about the feed; --apps=cache reads
// its feeds' states there.
const TOKEN_HOSTS = new Set(['www.mobilitaetsdaten.nrw']);
const behindToken = system => TOKEN_HOSTS.has(new URL(system.discoveryUrl).hostname);
// The scooter cache's origin (SCOOTER_SNAPSHOT_API_URL in wrangler.jsonc), whose /feeds gives each feed's
// state, as `${country source}:${system id}`, to the cache's METRICS_TOKEN (a GitHub secret of the same name).
const CACHE = 'https://scooter-data.plhery.com';
const sources = Object.fromEntries(countries.map(country => [country.code, country.source]));

// At most two requests a second to one host, whatever the number of feeds it serves.
const pacer = hostPacer(500);

async function json(url, retries = 2) {
  await pacer.wait(url);
  const response = await fetch(url, { headers: { ...headers, ...hostHeaders[new URL(url).hostname] }, signal: AbortSignal.timeout(15_000) });
  if (response.status === 429 && retries > 0) {
    pacer.holdOff(url, holdOffMs(response));
    await response.body?.cancel();
    return json(url, retries - 1);
  }
  if (!response.ok) {
    // Dott names the error in the body: {"error":"Not Found: ERR_REGION_NOT_FOUND"}.
    const code = (await response.text().catch(() => '')).match(/\bERR_[A-Z_]+\b/)?.[0];
    // A host that refuses us without naming why, as Dott does a paused region, is left alone for a while.
    if (response.status === 429 || (response.status === 403 && !code)) pacer.holdOff(url, holdOffMs(response));
    throw Object.assign(new Error(`HTTP ${response.status}${code ? ` ${code}` : ''} at ${new URL(url).pathname}`),
      { status: response.status, code });
  }
  return response.json();
}

function feedEntries(discovery) {
  const data = discovery.data;
  return data?.feeds ?? Object.values(data ?? {}).find(value => Array.isArray(value?.feeds))?.feeds;
}

// As feedBase in src/lib/regionalScooterSystems.ts: the discovery's directory, unless the catalog names another.
function feedUrl(entries, names, system) {
  const base = new URL(system.feedBaseUrl ?? '.', system.discoveryUrl);
  const entry = names.map(name => entries.find(entry => entry.name === name)).find(Boolean);
  if (!entry) throw new Error(`Missing ${names.join('/')} feed`);
  const url = new URL(entry.url);
  // As trustedFeedUrl in src/lib/scooterFeeds.ts: openOV's discovery for OV-fiets, read over https, lists its own
  // host's feeds over http, and they are read over https too.
  if (url.protocol === 'http:' && base.protocol === 'https:' && url.host === base.host) url.protocol = 'https:';
  if (url.protocol !== 'https:' || url.origin !== base.origin || url.username || url.password || !url.pathname.startsWith(base.pathname)) {
    throw new Error(`Feed URL outside reviewed city base: ${url.origin}${url.pathname}`);
  }
  return url;
}

// As src/lib/scooterTypes.ts: Zeus's own feeds call its standing scooters electric_assist.
const scooterTypes = (types, provider) => new Set(types.data.vehicle_types.filter(type => (
  ['scooter', 'scooter_standing'].includes(type.form_factor) &&
  (type.propulsion_type === 'electric' || (type.propulsion_type === 'electric_assist' && provider === 'zeus'))
)).map(type => type.vehicle_type_id));
// As gbfsVehicleKind in src/lib/scooterTypes.ts: the bikes of a feed of bikes alone (bikesOnly), counted in its place.
const bikeTypes = types => new Set(types.data.vehicle_types.filter(type => ['bicycle', 'cargo_bicycle'].includes(type.form_factor) &&
  ['electric_assist', 'electric', 'human'].includes(type.propulsion_type)).map(type => type.vehicle_type_id));

// MobiData BW republishes some of Dott's German regions, as dott_<region>; the catalog reads those there.
const dottRegion = url => {
  const { origin, pathname } = new URL(url);
  if (origin === MOBIDATA_BW) return pathname.match(/^\/sharing\/gbfs\/v3\/dott_([^/]+)\/gbfs$/)?.[1];
  return origin === DOTT ? pathname.match(/^\/public\/v2\/([^/]+)\/[^/]+\.json$/)?.[1] : undefined;
};

// paused: Dott has closed the region for a while, as Tignes out of season; the map skips it. A feed that
// fails or is gone in its catalog's seasonal window is paused too (seasonalPaused in seasonal-pauses.mjs).
// gone: the operator no longer serves the feed publicly, so the entry should leave the catalog.
function state(system, error) {
  if (!error) return 'ok';
  if (dottRegion(system.discoveryUrl) && error.status === 403 && error.code === 'ERR_REGION_OFFLINE') return 'paused';
  if (error.status === 401 && behindToken(system)) return 'failed';
  if ([401, 404, 410].includes(error.status)) return 'gone';
  return 'failed';
}

// Load Node-only app collectors on demand; their endpoints are not GBFS discovery.
const appModules = new Map();
async function appCollector(provider) {
  if (!appModules.has(provider)) appModules.set(provider, import('esbuild').then(async ({ build }) => {
    const result = await build({ entryPoints: [new URL(`../server/${provider}App.ts`, import.meta.url).pathname],
      bundle: true, platform: 'node', format: 'esm', write: false });
    return import(`data:text/javascript;base64,${Buffer.from(result.outputFiles[0].text).toString('base64')}`);
  }));
  const adapter = await appModules.get(provider);
  return adapter[`collect${provider[0].toUpperCase() + provider.slice(1)}Region`];
}
const isAppMap = system => system.dottAppRegion || system.voiAppZone || system.limeAppMap || system.atomAppAccount ||
  system.luupAppCities || system.jetAppMap || system.jetRiderAppCity || system.whooshAppRegion || system.binbinAppArea || system.birdAppArea || system.beamAppCity ||
  system.gcooAppMap || system.kickgoingAppMap || system.swingAppMap || system.alpacaAppMap || system.dartAppMap ||
  system.boltAppCity || system.ridemoviAppArea || system.rydeAppArea;

// A system's feeds in the scooter cache: itself, or a Lime market's refresh groups, `${id}_000` and on
// (limeGridGroups in src/lib/limeGrid.ts).
function cachedFeeds(system) {
  const id = `${sources[system.country]}:${system.id}`;
  if (!system.limeMapGrid && !system.rydeMapGrid) return cacheFeeds.byId.has(id) ? [cacheFeeds.byId.get(id)] : [];
  return [...cacheFeeds.byId.values()].filter(feed => feed.id.startsWith(`${id}_`) && /^\d{3}$/.test(feed.id.slice(id.length + 1)));
}

// An app map, or a feed behind the cache's token, as the scooter cache last collected it: paused when the
// operator has closed the region or ended its season, failed when the cache's collections fail; never gone,
// which only the operator could say.
function cachedFeed(system, result, version) {
  if (cacheFeeds.error) throw new Error(`Scooter cache feeds unreadable: ${cacheFeeds.error}`);
  const groups = cachedFeeds(system);
  const feeds = [...new Set(groups.map(feed => feed.servedBy ? cacheFeeds.byId.get(feed.servedBy) ?? feed : feed))];
  if (!feeds.length) throw new Error('Not among the scooter cache\'s feeds');
  const observedAt = Math.min(...feeds.map(feed => feed.observedAt || Infinity));
  const age = Number.isFinite(observedAt) && { updatedAt: new Date(observedAt).toISOString(),
    ageSeconds: Math.max(0, Math.round((Date.now() - observedAt) / 1000)) };
  const paused = feed => feed.state === 'skipped' || feed.seasonOver;
  if (feeds.every(paused)) {
    return { ...result, state: 'paused', version, ...age,
      error: feeds.some(feed => feed.seasonOver) ? 'Season over, says the operator' : 'Closed by the operator for now' };
  }
  const failing = feeds.filter(feed => feed.state !== 'ok' && !paused(feed));
  if (failing.length) {
    throw new Error(`The scooter cache's collection is ${[...new Set(failing.map(feed => feed.state))].join(', ')}` +
      (feeds.length > 1 ? ` for ${failing.length} of its ${feeds.length} groups` : ''));
  }
  return { ...result, state: 'ok', version, availableScooters: feeds.reduce((sum, feed) => sum + feed.vehicles, 0),
    withBattery: null, withRange: null, withRentalLink: 0, ...age };
}

// TfL's BikePoint API, not a GBFS discovery (tflBikePoint, src/lib/tflBikePoint.ts): the bikes docked at Santander
// Cycles' stations, installed and not locked, as of the latest change of any of them.
async function bikePoints(system, result) {
  const places = await json(system.discoveryUrl);
  if (!Array.isArray(places)) throw new Error('BikePoint list is missing');
  let availableBikes = 0;
  let updatedAt = -Infinity;
  for (const place of places) {
    const properties = Array.isArray(place?.additionalProperties) ? place.additionalProperties : [];
    for (const { modified } of properties) if (Date.parse(modified) > updatedAt) updatedAt = Date.parse(modified);
    const counts = Object.fromEntries(properties.map(property => [property.key, property.value]));
    const { south, north, west, east } = system.bounds;
    if (counts.Installed === 'true' && counts.Locked === 'false' && /^\d+$/.test(counts.NbBikes) &&
      place.lat >= south && place.lat <= north && place.lon >= west && place.lon <= east) availableBikes += Number(counts.NbBikes);
  }
  const ageSeconds = Math.round((Date.now() - updatedAt) / 1000);
  if (!Number.isFinite(updatedAt) || ageSeconds > 900 || ageSeconds < -300) throw new Error('Status timestamp missing or out of date');
  return { ...result, state: 'ok', version: 'tfl-bikepoint', availableBikes, withBattery: 0, withRange: 0, withRentalLink: 0,
    updatedAt: new Date(updatedAt).toISOString(), ageSeconds };
}

// The PubliBike app's station list, not a GBFS discovery (velospotStations, src/lib/velospotStations.ts): the bikes and
// e-bikes, types 1 to 4, at its stations not out of service in the entry's areas. The list gives no time: it is as of now.
async function velospotStations(system, result) {
  const stations = await json(system.discoveryUrl);
  if (!Array.isArray(stations)) throw new Error('PubliBike station list is missing');
  let availableBikes = 0;
  for (const station of stations) {
    const { latitude: lat, longitude: lon } = station ?? {};
    if (station?.out_of_service !== false || !Number.isFinite(lat) || !Number.isFinite(lon) ||
      !(system.areas ?? [system]).some(({ bounds }) => lat >= bounds.south && lat <= bounds.north && lon >= bounds.west && lon <= bounds.east)) continue;
    for (const { type, count } of Array.isArray(station.available_vehicles) ? station.available_vehicles : []) {
      if ([1, 2, 3, 4].includes(type) && Number.isInteger(count) && count > 0) availableBikes += count;
    }
  }
  return { ...result, state: 'ok', version: 'velospot', availableBikes, withBattery: 0, withRange: 0, withRentalLink: 0,
    updatedAt: new Date().toISOString(), ageSeconds: 0 };
}

// Urban Sharing's rider API, not a GBFS discovery (urbanSharingDockGroups, src/lib/urbanSharingDockGroups.ts): the bikes
// and e-bikes at Malmö by bike's dock groups active and online in the entry's areas. The list gives no time: it is as of now.
async function dockGroups(system, result) {
  const answer = await json(system.discoveryUrl);
  if (!Array.isArray(answer?.data)) throw new Error('Dock group list is missing');
  let availableBikes = 0;
  for (const group of answer.data) {
    const [lon, lat] = Array.isArray(group?.geometry?.center?.coordinates) ? group.geometry.center.coordinates : [];
    if (group?.state !== 'active' || group.online !== true || !Number.isFinite(lat) || !Number.isFinite(lon) ||
      !(system.areas ?? [system]).some(({ bounds }) => lat >= bounds.south && lat <= bounds.north && lon >= bounds.west && lon <= bounds.east)) continue;
    const categories = group.availabilityInfo?.availableVehicleCategories;
    for (const { category, count } of Array.isArray(categories) ? categories : []) {
      if ((category === 'bike' || category === 'ebike') && Number.isInteger(count) && count > 0) availableBikes += count;
    }
  }
  return { ...result, state: 'ok', version: 'urbansharing-dock-groups', availableBikes, withBattery: 0, withRange: 0, withRentalLink: 0,
    updatedAt: new Date().toISOString(), ageSeconds: 0 };
}

// Bordeaux Métropole's open dataset of Le Vélo's stations, not a GBFS discovery (bordeauxVcub, src/lib/bordeauxVcub.ts):
// the bikes at its stations CONNECTEE in the entry's areas, as of the dataset's last update.
async function vcubStations(system, result) {
  const stations = await json(system.discoveryUrl);
  if (!Array.isArray(stations)) throw new Error('Le Vélo station list is missing');
  let availableBikes = 0;
  let updatedAt = -Infinity;
  for (const station of stations) {
    if (Date.parse(station?.mdate) > updatedAt) updatedAt = Date.parse(station.mdate);
    const { lat, lon } = station?.geo_point_2d ?? {};
    if (station?.etat !== 'CONNECTEE' || !Number.isInteger(station.nbvelos) || !Number.isFinite(lat) || !Number.isFinite(lon) ||
      !(system.areas ?? [system]).some(({ bounds }) => lat >= bounds.south && lat <= bounds.north && lon >= bounds.west && lon <= bounds.east)) continue;
    availableBikes += Math.max(0, station.nbvelos);
  }
  const ageSeconds = Math.round((Date.now() - updatedAt) / 1000);
  if (!Number.isFinite(updatedAt) || ageSeconds > 900 || ageSeconds < -300) throw new Error('Status timestamp missing or out of date');
  return { ...result, state: 'ok', version: 'bordeaux-vcub', availableBikes, withBattery: 0, withRange: 0, withRentalLink: 0,
    updatedAt: new Date(updatedAt).toISOString(), ageSeconds };
}

// Hamburg's open data of StadtRAD's stations, not a GBFS discovery (stadtradStations, src/lib/stadtradStations.ts): the
// bikes and cargo bikes at its stations in the entry's areas, as of the last count to move, without the stations where none
// has moved for a week.
async function stadtradStations(system, result) {
  const answer = await json(system.discoveryUrl);
  if (!Array.isArray(answer?.value) || answer['@iot.nextLink'] !== undefined) throw new Error('StadtRAD station list is missing or cut in pages');
  const stations = new Map();
  let updatedAt = -Infinity;
  for (const { properties, Observations: [count] = [], Thing } of answer.value) {
    const geometry = Thing?.Locations?.[0]?.location?.geometry;
    const [lon, lat] = Array.isArray(geometry?.coordinates) ? geometry.coordinates : [geometry?.lng, geometry?.lat];
    const moved = Date.parse(count?.phenomenonTime);
    if (moved > updatedAt) updatedAt = moved;
    if (!['Fahrraeder', 'E-Lastenraeder'].includes(properties?.layerName) || !Number.isInteger(count?.result) || !Number.isFinite(moved) ||
      !(system.areas ?? [system]).some(({ bounds }) => lat >= bounds.south && lat <= bounds.north && lon >= bounds.west && lon <= bounds.east)) continue;
    const station = stations.get(Thing['@iot.id']) ?? { bikes: 0, moved: -Infinity };
    station.bikes += Math.max(0, count.result);
    station.moved = Math.max(station.moved, moved);
    stations.set(Thing['@iot.id'], station);
  }
  const ageSeconds = Math.round((Date.now() - updatedAt) / 1000);
  if (!Number.isFinite(updatedAt) || ageSeconds > 900 || ageSeconds < -300) throw new Error('Status timestamp missing or out of date');
  const availableBikes = [...stations.values()].reduce((sum, { bikes, moved }) => sum + (moved >= updatedAt - 7 * 86_400_000 ? bikes : 0), 0);
  return { ...result, state: 'ok', version: 'stadtrad-stations', availableBikes, withBattery: 0, withRange: 0, withRentalLink: 0,
    updatedAt: new Date(updatedAt).toISOString(), ageSeconds };
}

// A docked bike share's bikes (dockedBikes; dockedVehicles and stationCounts in src/lib/dockedBikes.ts): its station
// status counts them at each station, by the feed's types where it counts them so, else by Vélib's two kinds, else
// as bikes. Those at a station installed and renting, in the entry's areas; a count above 2,000 is malformed.
const whole = value => Number.isInteger(value) && value > 0 ? value : 0;
const isSet = value => value === true || value === 1;
const stationId = id => typeof id === 'string' ? id : Number.isSafeInteger(id) ? String(id) : undefined;
function stationBikes(state, types) {
  if (types?.all.size && Array.isArray(state.vehicle_types_available)) {
    return state.vehicle_types_available.map(({ vehicle_type_id: id, count }) => types.bikes.has(id) ? whole(count) : 0);
  }
  if (Array.isArray(state.num_bikes_available_types)) {
    const kinds = Object.assign({}, ...state.num_bikes_available_types.filter(kind => kind && typeof kind === 'object'));
    return [whole(kinds.mechanical), whole(kinds.ebike)];
  }
  const all = whole(state.num_bikes_available ?? state.num_vehicles_available);
  const electric = Math.min(whole(state.num_ebikes_available), all);
  return [all - electric, electric];
}
function dockedBikes(system, feedTypes, information, status) {
  if (!Array.isArray(information.data?.stations) || !Array.isArray(status.data?.stations)) throw new Error('Station list is missing');
  const types = feedTypes && { all: new Set(feedTypes.data.vehicle_types.map(type => type.vehicle_type_id)), bikes: bikeTypes(feedTypes) };
  const places = new Map(information.data.stations.map(station => [stationId(station?.station_id), station]));
  let available = 0;
  for (const state of status.data.stations) {
    const place = places.get(stationId(state?.station_id));
    if (!place || !Number.isFinite(place.lat) || !Number.isFinite(place.lon) || !isSet(state.is_installed) || !isSet(state.is_renting) ||
      !(system.areas ?? [system]).some(({ bounds }) => place.lat >= bounds.south && place.lat <= bounds.north &&
        place.lon >= bounds.west && place.lon <= bounds.east)) continue;
    for (const count of stationBikes(state, types)) if (count <= 2_000) available += count;
  }
  // Vélib' writes its time as lastUpdatedOther and openOV's copy of OV-fiets' as last_update (dockedStatusTime).
  return { available, lastUpdated: status.last_updated ?? status.lastUpdatedOther ?? status.last_update };
}

// CROW's list of the Netherlands' shared vehicles, not a GBFS discovery (crowVehicles, src/lib/crowVehicles.ts): the bikes
// of the entry's operator free to rent in its areas, as of the list's time.
async function crowVehicles(system, result) {
  const answer = await json(system.discoveryUrl);
  if (!Array.isArray(answer?.data?.vehicles)) throw new Error('CROW vehicle list is missing');
  const availableBikes = answer.data.vehicles.filter(({ system_id, form_factor, is_reserved, is_disabled, lat, lon }) =>
    system_id === system.provider && form_factor === 'bicycle' && is_reserved === false && is_disabled === false &&
    system.areas.some(({ bounds }) => lat >= bounds.south && lat <= bounds.north && lon >= bounds.west && lon <= bounds.east)).length;
  const updatedAt = Date.parse(answer.last_updated);
  const ageSeconds = Math.round((Date.now() - updatedAt) / 1000);
  if (!Number.isFinite(updatedAt) || ageSeconds > 900 || ageSeconds < -300) throw new Error('Status timestamp missing or out of date');
  return { ...result, state: 'ok', version: 'crow-vehicles', availableBikes, withBattery: 0, withRange: 0, withRentalLink: 0,
    updatedAt: new Date(updatedAt).toISOString(), ageSeconds };
}

async function inspect(system) {
  const result = { system: system.id, country: system.country, city: system.city, provider: system.provider, discoveryUrl: system.discoveryUrl };
  try {
    if (system.tflBikePoint) return await bikePoints(system, result);
    if (system.velospotStations) return await velospotStations(system, result);
    if (system.urbanSharingDockGroups) return await dockGroups(system, result);
    if (system.bordeauxVcub) return await vcubStations(system, result);
    if (system.stadtradStations) return await stadtradStations(system, result);
    if (system.crowVehicles) return await crowVehicles(system, result);
    if (isAppMap(system) && apps === 'cache') return cachedFeed(system, result, 'app-map (cache)');
    if (behindToken(system) && apps === 'cache') return cachedFeed(system, result, 'gbfs (cache)');
    if (isAppMap(system)) {
      const collect = await appCollector(system.atomAppAccount ? 'atom' : system.kickgoingAppMap ? 'kickgoing'
        : system.swingAppMap ? 'swing' : system.birdAppArea ? 'bird' : system.provider);
      const snapshot = await collect(system);
      return { ...result, state: 'ok', version: 'app-map', availableScooters: snapshot.vehicles.length,
        withBattery: snapshot.vehicles.filter(v => v.battery !== null).length, withRange: snapshot.vehicles.filter(v => typeof v.range_m === 'number').length, withRentalLink: 0,
        updatedAt: new Date(snapshot.observedAt).toISOString(), ageSeconds: Math.max(0, Math.round((Date.now() - snapshot.observedAt) / 1000)) };
    }
    const discovery = await json(system.discoveryUrl);
    const entries = feedEntries(discovery);
    if (!Array.isArray(entries)) throw new Error('Invalid GBFS discovery');
    // Each feed's address before any request: a feed the discovery lacks throws here, with no request left without a
    // reader. One left so, of a docked share with types and no vehicle status, ended the whole check when its host
    // closed the connection (7 December 2026).
    const named = (...names) => entries.some(entry => names.includes(entry.name));
    const urls = [
      system.dockedBikes && !named('vehicle_types') ? null : feedUrl(entries, ['vehicle_types'], system),
      // A docked share's stations are its data: Vélib' has neither a vehicle status nor types.
      // carvelo's lists the bikes its stations count (listsDockedBikes).
      system.listsDockedBikes || (system.dockedBikes && !named('vehicle_status', 'free_bike_status')) ? null
        : feedUrl(entries, ['vehicle_status', 'free_bike_status'], system),
      ...system.dockedBikes ? [feedUrl(entries, ['station_information'], system), feedUrl(entries, ['station_status'], system)] : [],
    ];
    const [types, status, stationInformation, stationStatus] = await Promise.all(urls.map(url => url && json(url)));
    const docked = system.dockedBikes && dockedBikes(system, types, stationInformation, stationStatus);
    const scooters = !types ? new Set() : system.bikesOnly ? bikeTypes(types) : scooterTypes(types, system.provider);
    const vehicles = status ? status.data?.vehicles ?? status.data?.bikes : [];
    if (!Array.isArray(vehicles)) throw new Error('Missing vehicle array');
    // A docked share's time is its station status's, whatever its vehicle status says.
    const lastUpdated = docked ? docked.lastUpdated : status.last_updated;
    const updatedAt = typeof lastUpdated === 'number' ? lastUpdated * 1000 : Date.parse(lastUpdated);
    const ageSeconds = Math.round((Date.now() - updatedAt) / 1000);
    if (!Number.isFinite(updatedAt) || ageSeconds > 900 || ageSeconds < -300) throw new Error('Status timestamp missing or out of date');
    const available = vehicles.filter(vehicle => (
      scooters.has(vehicle.vehicle_type_id) && !vehicle.is_reserved && !vehicle.is_disabled &&
      // A docked bike is not shown (filterVehicles in src/lib/scooterFeeds.ts).
      !(system.bikesOnly && vehicle.station_id) &&
      Number.isFinite(vehicle.lat) && Number.isFinite(vehicle.lon) &&
      (system.areas ?? [system]).some(area => vehicle.lat >= area.bounds.south && vehicle.lat <= area.bounds.north &&
        vehicle.lon >= area.bounds.west && vehicle.lon <= area.bounds.east)
    ));
    return {
      ...result, state: 'ok', version: discovery.version, ...system.bikesOnly ? { availableBikes: available.length + (docked ? docked.available : 0) }
        // A docked share in a town of scooters, as Lyft's in Portland: its free scooters, and the bikes at its stations.
        : { availableScooters: available.length, ...docked && { availableBikes: docked.available } },
      withBattery: available.filter(vehicle => Number.isFinite(vehicle.current_fuel_percent) || Number.isFinite(vehicle.hopp_battery_level)).length,
      withRange: available.filter(vehicle => Number.isFinite(vehicle.current_range_meters)).length,
      withRentalLink: available.filter(vehicle => vehicle.rental_uris?.ios || vehicle.rental_uris?.android || vehicle.rental_uris?.web).length,
      updatedAt: new Date(updatedAt).toISOString(), ageSeconds,
    };
  } catch (error) {
    return seasonalPaused(system, { ...result, state: state(system, error), error: error.message }, Date.now());
  }
}

// One request per country: the regions Dott lists, each with its feeds.
async function dottListing(country) {
  const regions = new Map();
  for (const entry of feedEntries(await json(`${DOTT}/public/v2/countries/${country.toLowerCase()}/gbfs.json`)) ?? []) {
    const region = dottRegion(entry.url);
    if (region) regions.set(region, { ...regions.get(region), [entry.name]: entry.url });
  }
  if (regions.size === 0) throw new Error('Dott listing names no region');
  return regions;
}

// A region Dott lists that the catalog lacks: worth a review if it has scooters.
async function uncataloged(region, feeds) {
  try {
    const scooters = scooterTypes(await json(feeds.vehicle_types), 'dott');
    if (scooters.size === 0) return { region, scooters: 0 };
    const status = await json(feeds.free_bike_status);
    const vehicles = status.data?.bikes ?? status.data?.vehicles ?? [];
    return { region, scooters: vehicles.filter(vehicle => (
      scooters.has(vehicle.vehicle_type_id) && !vehicle.is_reserved && !vehicle.is_disabled
    )).length };
  } catch (error) {
    return { region, error: error.message };
  }
}

// Norway's Dott comes through Entur, whose manifest stands in for Dott's listing.
const dottCountries = requested.filter(country => catalog.systems.some(system => (
  system.country === country && dottRegion(system.discoveryUrl)
)));
const listings = Object.fromEntries(await Promise.all(dottCountries.map(async country => {
  try {
    return [country, { regions: await dottListing(country) }];
  } catch (error) {
    return [country, { error: error.message }];
  }
})));

const cacheFeeds = apps === 'cache' && catalog.systems.some(system => isAppMap(system) || behindToken(system)) ? await (async () => {
  try {
    if (!process.env.METRICS_TOKEN) throw new Error('METRICS_TOKEN is not set: the cache shows its feeds only to it');
    const response = await fetch(`${CACHE}/feeds`, { headers: { ...headers, Authorization: `Bearer ${process.env.METRICS_TOKEN}` },
      signal: AbortSignal.timeout(30_000) });
    if (!response.ok) throw new Error(`HTTP ${response.status}`);
    return { byId: new Map((await response.json()).feeds.map(feed => [feed.id, feed])) };
  } catch (error) {
    return { error: error.message };
  }
})() : {};

let next = 0;
await Promise.all(Array.from({ length: 4 }, async () => {
  while (next < catalog.systems.length) results.push(await inspect(catalog.systems[next++]));
}));
results.sort((a, b) => a.system.localeCompare(b.system));

const dott = {};
for (const country of dottCountries) {
  const { regions, error } = listings[country];
  if (error) {
    dott[country] = { error };
    continue;
  }
  const entries = results.filter(result => result.country === country && dottRegion(result.discoveryUrl));
  for (const result of entries) result.listed = regions.has(dottRegion(result.discoveryUrl));
  const cataloged = new Set(entries.map(result => dottRegion(result.discoveryUrl)));
  const missing = [...regions].filter(([region]) => !cataloged.has(region));
  const lacking = [];
  for (const [region, feeds] of missing) lacking.push(await uncataloged(region, feeds));
  dott[country] = {
    listedRegions: regions.size,
    notListed: entries.filter(result => !result.listed).map(({ system, state }) => ({ system, state })),
    uncataloged: lacking,
  };
}

const count = state => results.filter(result => result.state === state).length;
const plural = (amount, noun) => `${amount} ${noun}${amount === 1 ? '' : 's'}`;
const report = {
  checkedAt: new Date().toISOString(),
  systems: results,
  totalAvailableScooters: results.reduce((total, result) => total + (result.availableScooters ?? 0), 0),
  gone: count('gone'),
  paused: count('paused'),
  failures: count('gone') + count('failed') + Object.values(dott).filter(listing => listing.error).length,
  dott,
};
if (process.argv.includes('--json')) {
  console.log(JSON.stringify(report, null, 2));
} else {
  console.table(results.map(({ system, city, state, version, availableScooters, availableBikes, withBattery, withRange, ageSeconds, error }) => (
    { system, city, state, version, availableScooters, ...availableBikes !== undefined ? { availableBikes } : {}, withBattery, withRange, ageSeconds, error }
  )));
  console.log(`${report.totalAvailableScooters} available scooters; ${report.gone} gone, ${report.paused} paused and ` +
    `${count('failed')} failed feeds. Checked ${report.checkedAt}.`);
  for (const [country, listing] of Object.entries(dott)) {
    if (listing.error) {
      console.log(`Dott ${country} listing failed: ${listing.error}`);
      continue;
    }
    const notListed = listing.notListed.map(({ system, state }) => `${system} (${state})`);
    const lacking = listing.uncataloged.filter(({ scooters }) => scooters !== 0)
      .map(({ region, scooters, error }) => `${region} (${error ?? plural(scooters, 'scooter')})`);
    const empty = listing.uncataloged.filter(({ scooters }) => scooters === 0).map(({ region }) => region);
    console.log(`Dott ${country} lists ${plural(listing.listedRegions, 'region')}. Catalog entries it does not list: ` +
      `${notListed.join(', ') || 'none'}. Listed regions with scooters the catalog lacks: ${lacking.join(', ') || 'none'}` +
      `${empty.length ? ` (no scooters in ${empty.join(', ')})` : ''}.`);
  }
}
if (report.gone > 0 || (failOn === 'any' && report.failures > 0)) process.exitCode = 1;
