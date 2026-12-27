// The countries of data/countries.json, expanded for the web (src/generated/countries.ts and
// countryCatalogs.ts) and for iOS (ScooterCountryCatalog in ProviderCatalog.generated.swift) by
// scripts/generate-provider-catalog.mjs. Pure functions of the data, so tests can feed them fixtures.
import { readFileSync } from 'node:fs';

// The languages the apps are shown in, as GEOCODE_LANGUAGES in src/app/api/geocode/cities.ts.
export const LANGUAGES = ['en', 'de', 'fr', 'it', 'nl', 'nb', 'pt', 'es', 'is'];
// The Middle East, the Caucasus and Central Asia belong to Asia.
export const CONTINENTS = ['europe', 'north-america', 'south-america', 'africa', 'asia', 'oceania'];
// The feed sources that are not a country's catalog.
const OTHER_SOURCES = ['national', 'hopp', 'publibike'];

const lower = country => country.code.toLowerCase();

// A state or province: "OR", "ON", or ISO 3166-2's "CMX" for Mexico City.
const REGION_CODE = /^[A-Z]{2,3}$/;

const isPoint = point => Array.isArray(point) && point.length === 2 && point.every(Number.isFinite);

/**
 * The regions of a country that has them, by code. A country lists them when two of its towns
 * share a name, as Portland, Oregon and Portland, Maine do: every service area of its catalog
 * then names its region, and its cities' ids include it. Where `totals`, zoomed out, the country
 * shows one total per region, at the region's anchor, rather than one for the whole country.
 */
function regionsOf(country) {
  if (country.regions === undefined) return null;
  const { list, showInCityNames, totals } = country.regions;
  if (!Array.isArray(list) || !list.length || typeof showInCityNames !== 'boolean' || typeof totals !== 'boolean') {
    throw new Error(`${country.code}: regions need a list, showInCityNames and totals`);
  }
  const regions = new Map();
  for (const region of list) {
    if (!REGION_CODE.test(region.code) || regions.has(region.code) || !region.name) {
      throw new Error(`${country.code}: region ${region.code} needs an unrepeated code of two or three capitals and a name`);
    }
    // Its name where a language of the apps writes it otherwise: "Colombie-Britannique".
    if (Object.entries(region.names ?? {}).some(([language, name]) => !LANGUAGES.includes(language) || typeof name !== 'string' || !name)) {
      throw new Error(`${country.code}: region ${region.code} has names in ${LANGUAGES.join(', ')} only`);
    }
    if (totals ? !isPoint(region.anchor) : region.anchor !== undefined) {
      throw new Error(`${country.code}: region ${region.code} needs an anchor${totals ? '' : ' only where the country has totals'}`);
    }
    regions.set(region.code, region);
  }
  return regions;
}

// A local date, "MM-DD", of a year of 365 days.
const DAYS_IN_MONTH = [31, 28, 31, 30, 31, 30, 31, 31, 30, 31, 30, 31];
const isMonthDay = date => /^\d\d-\d\d$/.test(date ?? '')
  && Number(date.slice(3)) >= 1 && Number(date.slice(3)) <= (DAYS_IN_MONTH[Number(date.slice(0, 2)) - 1] ?? 0);
function isTimeZone(timeZone) {
  try {
    new Intl.DateTimeFormat('en', { timeZone });
    return typeof timeZone === 'string';
  } catch {
    return false;
  }
}

// The day a pause until the streets are clear, or until spring, ends at the latest: CLEAR_BY in src/lib/seasonalPauses.ts.
const CLEAR_BY = '05-01';

/**
 * Why a seasonal pause is not one, or null. A pause is the part of the year a service area has
 * no scooters, as Montréal each winter: from its first day without them until the first day
 * they are back, local dates in its time zone, or until "clear", once the streets are clear of
 * snow and ice, as Skien's, or until "spring", as Kos's (src/lib/seasonalPauses.ts).
 */
export function seasonalProblem(pause) {
  const keys = Object.keys(pause ?? {}).sort().join(',');
  if (keys !== 'from,timeZone,until') return 'needs from, until and timeZone, and nothing else';
  const until = ['clear', 'spring'].includes(pause.until) ? CLEAR_BY : pause.until;
  if (!isMonthDay(pause.from) || !isMonthDay(until) || pause.from === until) {
    return `needs from and until as two different dates, "MM-DD", or until "clear" or "spring" from another day than ${CLEAR_BY}`;
  }
  return isTimeZone(pause.timeZone) ? null : `has no time zone ${pause.timeZone}`;
}

/** A service area's seasonal pause: its own, or its system's. */
export const areaSeasonal = (system, area) => area.seasonal ?? system.seasonal;

/** A service area's time zone: its own, or its system's. */
export const areaTimeZone = (system, area) => area.timeZone ?? system.timeZone;

/**
 * The zones of src/generated/timeZones.ts, every one of IANA's zone.tab, each with its country,
 * and the older names that stand for them: US/Eastern, Canada/Eastern, Asia/Tel_Aviv.
 */
export function timeZoneTable(source) {
  const zones = new Map([...source.matchAll(/^ {2}'([^']+)': \{ country: '([A-Z]{2})'/gm)].map(([, name, country]) => [name, country]));
  const aliases = new Map([...source.matchAll(/^ {2}'([^']+)': '([^']+)',$/gm)].map(([, alias, zone]) => [alias, zone]));
  return { zones, aliases };
}
const TIME_ZONES_SOURCE = readFileSync(new URL('../src/generated/timeZones.ts', import.meta.url), 'utf8');
const TOWN_CENTRES = JSON.parse(readFileSync(new URL('../data/town-centres.json', import.meta.url), 'utf8')).centres;
const TIME_ZONES = timeZoneTable(TIME_ZONES_SOURCE);

/**
 * Why a service area's time zone is not its town's, or null. Feeds give theirs under older names
 * (US/Eastern, Canada/Pacific, Asia/Tel_Aviv), or wrongly: Veo says America/Chicago for every
 * town, Flamingo Etc/UTC. The app reads none of them; a town's zone is the catalog's, by its
 * canonical name.
 */
export function timeZoneProblem(timeZone, country, table = TIME_ZONES) {
  if (typeof timeZone !== 'string' || !timeZone) return 'needs its time zone, timeZone';
  if (table.aliases.has(timeZone)) return `has ${timeZone}, an older name of ${table.aliases.get(timeZone)}: write that`;
  const zoneCountry = table.zones.get(timeZone);
  if (!zoneCountry) return `has no time zone ${timeZone}`;
  return zoneCountry === country ? null : `has ${timeZone}, a time zone of ${zoneCountry}`;
}

/** Every catalog's systems, in the order of data/countries.json, each with its country. */
export function catalogSystems(countries, readCatalog) {
  return countries.filter(country => country.catalog).flatMap(country => {
    const regions = regionsOf(country);
    return readCatalog(country.catalog).systems.map(system => {
      if (system.country !== undefined && system.country !== country.code) {
        throw new Error(`${country.catalog}: ${system.id} is in ${system.country}, not ${country.code}`);
      }
      for (const area of system.areas ?? [system]) {
        const pause = areaSeasonal(system, area);
        const problem = pause === undefined ? null : seasonalProblem(pause);
        if (problem) throw new Error(`${country.catalog}: the seasonal pause of ${system.id} in ${area.city} ${problem}`);
        // Every town outside Europe says its time zone, which its seasonal pause and night bans keep:
        // a country there may have several, as Australia, whose Brisbane keeps no summer time.
        const timeZone = areaTimeZone(system, area);
        const zoneProblem = country.continent !== 'europe' || timeZone !== undefined
          ? timeZoneProblem(timeZone, country.code) : null;
        if (zoneProblem) throw new Error(`${country.catalog}: ${system.id} in ${area.city} ${zoneProblem}`);
        if (pause && timeZone && pause.timeZone !== timeZone) {
          throw new Error(`${country.catalog}: the seasonal pause of ${system.id} in ${area.city} is in ${pause.timeZone}, the town in ${timeZone}`);
        }
        const region = areaRegion(system, area);
        if (regions ? !regions.has(region) : region !== undefined) {
          throw new Error(`${country.catalog}: ${system.id} in ${area.city} ${regions
            ? `needs one of ${country.code}'s regions, not ${region}` : `has a region, and ${country.code} has none`}`);
        }
      }
      return { ...system, country: country.code };
    });
  });
}

/**
 * Why a night ban's time zone is not that of the towns it covers, or null: a ban is read by its
 * own zone, which must be the one the catalog gives the service areas around its middle.
 */
export function curfewZoneProblem(curfew, systems) {
  const points = curfew.areas.flat();
  const [lat, lng] = [0, 1].map(axis => points.reduce((sum, point) => sum + point[axis], 0) / points.length);
  const zones = new Set(systems.flatMap(system => (system.areas ?? [system])
    .filter(({ bounds }) => lat >= bounds.south && lat <= bounds.north && lng >= bounds.west && lng <= bounds.east)
    .map(area => areaTimeZone(system, area)).filter(Boolean)));
  return zones.size && !zones.has(curfew.timeZone)
    ? `The night ban of ${curfew.city} is in ${curfew.timeZone}, and the towns around it in ${[...zones].join(', ')}` : null;
}

/** A service area's state or province: its own, or its system's. */
export const areaRegion = (system, area) => area.region ?? system.region;

/** The id of a town: "no:Oslo", or "us:or:Portland" where the country has regions. */
export function cityId(country, region, city) {
  return region ? `${country.toLowerCase()}:${region.toLowerCase()}:${city}` : `${country.toLowerCase()}:${city}`;
}

/**
 * The Swiss areas, then REGIONAL_SCOOTER_CITIES as src/lib/regionalScooterSystems.ts merges
 * them: one entry per city, its bounds enclosing every operator's envelope, its name saying its
 * region where the country's names do: "Portland, OR". A city of the catalogs also lists the
 * feeds of its service areas, each with the area's pause, for iOS to tell a town whose operators
 * have all closed its season, as closedForSeason in src/lib/seasonalPauses.ts.
 */
export function scooterCities(swissAreas, systems, countries) {
  const cities = new Map(swissAreas.map(area => [area.id, {
    id: area.id, name: area.city, country: 'CH', center: area.center, bounds: area.bounds,
  }]));
  const namedWithRegion = new Set(countries.filter(country => country.regions?.showInCityNames).map(country => country.code));
  const sources = new Map(countries.map(country => [country.code, country.source]));
  const samePause = (a, b) => a === b || (!!a && !!b && a.from === b.from && a.until === b.until && a.timeZone === b.timeZone);
  for (const system of systems) {
    for (const area of system.areas ?? [system]) {
      // A Swiss app map counts in its town's area, which is already one (swissCatalogProblem), and so do Swiss bikes
      // alone there, PubliBike's, nextbike's and Donkey's; theirs elsewhere are towns of bikes alone, as Fribourg and
      // Luzern (bikesOnlyProblem).
      if (system.country === 'CH' && swissAreas.some(swiss => swiss.city === area.city)) continue;
      const region = areaRegion(system, area);
      const id = cityId(system.country, region, area.city);
      const previous = cities.get(id);
      // As mergeCities: each pause once, and none where one area has scooters all year.
      const pause = areaSeasonal(system, area);
      const pauses = pause && (!previous || previous.pauses)
        ? [...previous?.pauses ?? [], pause].filter((entry, index, all) => all.findIndex(other => samePause(other, entry)) === index)
        : undefined;
      // A feed id as meta.seasonOver names it: "kazakhstan:whoosh_kz_nqz". Each feed and pause once.
      const feed = { id: `${sources.get(system.country)}:${system.id}`, ...(pause ? { pause } : {}) };
      const feeds = [...previous?.feeds ?? [], feed]
        .filter((entry, index, all) => all.findIndex(other => other.id === entry.id && samePause(other.pause, entry.pause)) === index);
      cities.set(id, {
        id,
        name: region && namedWithRegion.has(system.country) ? `${area.city}, ${region}` : area.city,
        ...(region ? { region } : {}),
        ...(pauses ? { pauses } : {}),
        feeds,
        country: system.country,
        // As mergeCities: the town's own where its first area's is another place.
        center: TOWN_CENTRES[id] ?? previous?.center ?? area.center,
        bounds: previous ? {
          south: Math.min(previous.bounds.south, area.bounds.south),
          west: Math.min(previous.bounds.west, area.bounds.west),
          north: Math.max(previous.bounds.north, area.bounds.north),
          east: Math.max(previous.bounds.east, area.bounds.east),
        } : area.bounds,
      });
    }
  }
  return [...cities.values()];
}

/**
 * The towns of bikes alone, as REGIONAL_BIKE_CITIES in src/lib/regionalScooterSystems.ts merges them: those the areas
 * of the systems of bikes alone (`bikeSystems`, bikesOnly) name and none of `cities`, the scooter towns, is, as Paris.
 * Each has its id, name, country, centre and bounds, and neither feeds nor pauses: the season of a town's bikes is in
 * bikeSeasons, below. The apps from release 1.5.5 find them by any search, and show one found whole; the bikes of a scooter
 * town past its box, as London's, are in their coverage by their areas (coverageAreas), and its box stays its
 * scooters' (docs/bikes-catalog-plan.md).
 */
export function bikeCities(cities, bikeSystems, countries) {
  const scooterTowns = new Set(cities.map(city => city.id));
  // Switzerland's areas, whose PubliBike station bikes are theirs.
  const swissAreas = cities.filter(city => city.country === 'CH').map(({ id, name, center, bounds }) => ({ id, city: name, center, bounds }));
  return scooterCities(swissAreas, bikeSystems, countries).filter(city => !scooterTowns.has(city.id))
    .map(({ id, name, region, country, center, bounds }) => ({ id, name, ...(region ? { region } : {}), country, center, bounds }));
}

/**
 * The towns whose every bike share closes for the season, as Trondheim and Vilnius, with their pauses: what the apps tell
 * a rider looking for bikes, as activeBikePause in src/lib/seasonalPauses.ts. Their `feeds` are those of `rentingSystems`,
 * the apps that rent bikes beside their scooters, whose area reaches into the town: its season is told only while they
 * are in their pause too, so a town one of them rents bikes in all year is left out, as is one beside a town of bikes
 * that stay out.
 */
export function bikeSeasons(bikeSystems, rentingSystems, countries) {
  const touch = (a, b) => a.south <= b.north && b.south <= a.north && a.west <= b.east && b.west <= a.east;
  const towns = scooterCities([], bikeSystems, countries);
  const renting = scooterCities([], rentingSystems, countries);
  return towns.flatMap(({ id, name, region, country, center, bounds, pauses }) => {
    if (!pauses || towns.some(town => !town.pauses && touch(town.bounds, bounds))) return [];
    const feeds = renting.filter(town => touch(town.bounds, bounds)).flatMap(town => town.feeds);
    if (feeds.some(feed => !feed.pause)) return [];
    return [{ id, name, ...(region ? { region } : {}), country, center, bounds, pauses, feeds }];
  });
}

const swiftPause = pause => `ScooterSeasonalPause(from: ${JSON.stringify(pause.from)}, ` +
  `until: ${JSON.stringify(pause.until)}, timeZone: ${JSON.stringify(pause.timeZone)})`;

/** The pauses argument of a city's ScooterCity in Swift, after its bounds; none for most. */
export function swiftCityPauses(city) {
  if (!city.pauses) return '';
  return `, pauses: [${city.pauses.map(swiftPause).join(', ')}]`;
}

/**
 * The service areas the iOS app tests a viewport against for each provider, as the web's
 * serviceAreas: a Lime market's local views joined where they touch along a row, of which
 * thousands would otherwise each be a statement of ProviderCatalog.generated.swift.
 */
export function coverageAreas(systems) {
  const areas = [];
  for (const system of systems) {
    if (!system.limeMapTiles) {
      for (const area of system.areas ?? [system]) areas.push({ provider: system.provider, bounds: area.bounds });
      continue;
    }
    for (const tile of system.limeMapTiles) {
      const last = areas.at(-1);
      if (last?.market === system.limeAppRegion && last.bounds.south === tile.south && last.bounds.north === tile.north &&
        last.bounds.east === tile.west) last.bounds = { ...last.bounds, east: tile.east };
      else areas.push({ provider: system.provider, market: system.limeAppRegion, bounds: tile });
    }
  }
  return areas.map(({ provider, bounds }) => ({ provider, bounds }));
}

/** The id data/app-bikes.json has a feed of scooters by: a Lime market's refresh groups by the market, any other its own. */
const appBikesId = system => (system.limeMapTiles ? system.id.replace(/_\d+$/, '') : system.id);

/**
 * The feeds of scooters whose app is listed with bikes alone chosen, by data/app-bikes.json (docs/bikes-beta.md, "Bikes
 * alone"): all but those known to list none, as appRentsBikes on the web.
 */
export function systemsWithBikes(systems, appBikes) {
  const without = new Set(appBikes.without);
  return systems.filter(system => !without.has(appBikesId(system)));
}

/** Why data/app-bikes.json does not fit the catalogs, or null: a feed or a Swiss town it names must be there, once. */
export function appBikesProblem(appBikes, systems, swissAreas) {
  const ids = new Set(systems.map(appBikesId)), seen = new Set();
  for (const id of [...appBikes.with, ...appBikes.without]) {
    if (!ids.has(id)) return `data/app-bikes.json: ${id} is no feed of scooters`;
    if (seen.has(id)) return `data/app-bikes.json: ${id} is listed twice`;
    seen.add(id);
  }
  const towns = new Map(swissAreas.map(area => [area.id, area.providers]));
  for (const [town, providers] of Object.entries(appBikes.swissWithout)) {
    if (!towns.has(town)) return `data/app-bikes.json: ${town} is no Swiss town`;
    const other = providers.find(provider => !towns.get(town).includes(provider));
    if (other) return `data/app-bikes.json: ${other} is not in ${town}`;
  }
  return null;
}

/** The feeds argument of a city's ScooterCity in Swift, after its pauses; none for a Swiss one. */
export function swiftCityFeeds(city) {
  if (!city.feeds?.length) return '';
  const feeds = city.feeds.map(feed => `ScooterCityFeed(id: ${JSON.stringify(feed.id)}` +
    `${feed.pause ? `, pause: ${swiftPause(feed.pause)}` : ''})`);
  return `, feeds: [${feeds.join(', ')}]`;
}

// The widest a city may be, in km. Wider, a merged envelope is most likely two towns of one name
// in different regions, which the catalog should tell apart with a region. In Europe the widest
// is Perpignan, 57 km.
export const MAX_CITY_KM = 150;
// The cities that may be wider, by id, each with the reason. None so far.
export const WIDE_CITIES = {};

/** How wide a city's bounds are, in km, north to south or east to west, whichever is more. */
export function cityKm({ south, west, north, east }) {
  const kmPerDegree = 111.195;
  const middle = (south + north) / 2 * Math.PI / 180;
  return Math.max((north - south) * kmPerDegree, (east - west) * kmPerDegree * Math.cos(middle));
}

export function validateCityWidths(cities, wideCities = WIDE_CITIES) {
  const wide = cities.filter(city => !wideCities[city.id] && cityKm(city.bounds) > MAX_CITY_KM);
  if (wide.length) {
    throw new Error(`Cities wider than ${MAX_CITY_KM} km: ${wide.map(city => `${city.id} (${Math.round(cityKm(city.bounds))} km)`)
      .join(', ')}. Tell apart two towns of one name with their region, or list a city in WIDE_CITIES saying why.`);
  }
  const needless = Object.keys(wideCities).filter(id => !cities.some(city => city.id === id && cityKm(city.bounds) > MAX_CITY_KM));
  if (needless.length) throw new Error(`WIDE_CITIES lists cities that are not wider than ${MAX_CITY_KM} km: ${needless.join(', ')}`);
}

export function validateCountries({ countries, landingFirst }, readCatalog, cities, wideCities = WIDE_CITIES) {
  const codes = new Set();
  const sources = new Set(OTHER_SOURCES);
  for (const country of countries) {
    const { code } = country;
    if (!/^[A-Z]{2}$/.test(code) || codes.has(code)) throw new Error(`Invalid or repeated country code: ${code}`);
    codes.add(code);
    if (!CONTINENTS.includes(country.continent)) throw new Error(`${code}: continent is one of ${CONTINENTS.join(', ')}`);
    // Switzerland's cities are its open data's areas, data/swiss-scooter-areas.json, and its catalog,
    // if any, adds only app maps to them (swissCatalogProblem); every other country has a catalog of
    // its own, data/<adjective>-scooter-feeds.json, and a source in meta.sources.
    if (!country.catalog !== !country.source || (code !== 'CH' && !country.catalog)) {
      throw new Error(`${code}: every country but CH needs a catalog and a source, and CH both or neither`);
    }
    if (country.catalog && !/^data\/[a-z-]+-scooter-feeds\.json$/.test(country.catalog)) {
      throw new Error(`${code}: catalog is data/<adjective>-scooter-feeds.json`);
    }
    if (country.catalog && !readCatalog(country.catalog).systems?.length) throw new Error(`${country.catalog} lists no system`);
    if (country.source !== undefined && (!/^[a-z]+$/.test(country.source) || sources.has(country.source))) {
      throw new Error(`${code}: invalid or repeated source ${country.source}`);
    }
    sources.add(country.source);
    // Where ride prices are given before sales tax, as in the US and Canada; elsewhere they include it.
    if (country.pricesBeforeTax !== undefined && country.pricesBeforeTax !== true) {
      throw new Error(`${code}: pricesBeforeTax is true, or left out where prices include tax`);
    }
    if (!LANGUAGES.every(language => typeof country.names?.[language] === 'string' && country.names[language])) {
      throw new Error(`${code}: names needs ${LANGUAGES.join(', ')}`);
    }
    // As the search reads them (src/lib/searchText.ts, which searchText.test.ts holds every country's to):
    // "new zealand", "ελλαδα", "ישראל", "الامارات".
    if (!country.searchWords?.length || country.searchWords.some(word => !/^[\p{Ll}\p{Lo}\p{N}]+(?: [\p{Ll}\p{Lo}\p{N}]+)*$/u.test(word) ||
      /(?![\u3099\u309a])\p{Mn}/u.test(word.normalize('NFKD')))) {
      throw new Error(`${code}: searchWords are lower case words without accents, one space between two`);
    }
    if (code === 'CH' && country.regions) throw new Error('CH: Switzerland\'s areas have no regions');
    regionsOf(country);
    if (country.anchor?.length !== 2 || !country.anchor.every(Number.isFinite)) throw new Error(`${code}: invalid anchor`);
    const credits = country.credits ?? {};
    if (!credits.attribution || (credits.gbfs ?? []).some(name => typeof name !== 'string' || !name) ||
      (credits.links ?? []).some(link => !link.label || !link.href?.startsWith('https://'))) {
      throw new Error(`${code}: credits need an attribution, and their links a label and an https address`);
    }
    // A link credited to a country carries the code its other credits use, "UK" for Britain.
    const foreign = (credits.links ?? []).find(link => /^[A-Z]{2}: /.test(link.label) && !link.label.startsWith(`${credits.code ?? code}: `));
    if (foreign) throw new Error(`${code}: the credit ${foreign.label} names another code than ${credits.code ?? code}`);
  }
  if (!landingFirst.every(code => codes.has(code))) throw new Error('landingFirst names a country that is not listed');
  // The credits are listed by their label, on the web and on iOS.
  const labels = countryCreditLinks(countries).map(link => link.label);
  if (new Set(labels).size !== labels.length) throw new Error('Two credits of data/countries.json share a label');
  const cityIds = new Set(cities.map(city => city.id));
  for (const country of countries) {
    const missing = (country.featuredCities ?? []).filter(id => !cityIds.has(id) || !id.startsWith(`${lower(country)}:`));
    if (missing.length) throw new Error(`${country.code}: featured cities not in its catalog: ${missing.join(', ')}`);
  }
  validateCityWidths(cities, wideCities);
}

// Ray casting over a ring of [lat, lng] points, as polygonContainsPoint in src/lib/geo.ts.
function ringHolds(ring, [lat, lng]) {
  let inside = false;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) {
    const [latI, lngI] = ring[i];
    const [latJ, lngJ] = ring[j];
    if ((latI > lat) !== (latJ > lat) && lng < ((lngJ - lngI) * (lat - latI)) / (latJ - latI) + lngI) inside = !inside;
  }
  return inside;
}

// Twice the area of a ring of [lat, lng] points, in square degrees: enough to tell the larger of two outlines.
function ringSize(ring) {
  let sum = 0;
  for (let i = 0, j = ring.length - 1; i < ring.length; j = i++) sum += (ring[j][1] - ring[i][1]) * (ring[j][0] + ring[i][0]);
  return Math.abs(sum) * Math.cos((ring[0][0] * Math.PI) / 180);
}

/**
 * Why data/town-outlines.json is wrong, or null: each outline is a covered city's, given once,
 * in rings of [lat, lng] points; the smallest outline holding a covered city's centre is that
 * city's own, so an outline may hold another only around it, as Lille Métropole's holds Roubaix's.
 */
export function townOutlinesProblem({ towns }, cities) {
  const byId = new Map(cities.map(city => [city.id, city]));
  const seen = new Set();
  for (const town of towns) {
    const city = byId.get(town.city);
    if (!city) return `data/town-outlines.json: ${town.city} is no covered city`;
    if (seen.has(town.city)) return `data/town-outlines.json: ${town.city} is outlined twice`;
    seen.add(town.city);
    if (!town.areas?.length || town.areas.some(area => area.length < 3 ||
      !area.every(point => point.length === 2 && point.every(Number.isFinite)))) {
      return `data/town-outlines.json: ${town.city} needs rings of [lat, lng] points`;
    }
  }
  const size = town => town.areas.reduce((sum, area) => sum + ringSize(area), 0);
  const bySize = [...towns].sort((a, b) => size(a) - size(b));
  for (const city of cities) {
    const holder = bySize.find(town => town.areas.some(area => ringHolds(area, city.center)));
    const own = towns.find(town => town.city === city.id);
    if (own && holder !== own) {
      return holder
        ? `data/town-outlines.json: the outline of ${holder.city} holds the centre of ${city.id}`
        : `data/town-outlines.json: the outline of ${city.id} misses the centre of ${city.id}`;
    }
    if (!own && holder && holder.city.split(':')[0] === city.id.split(':')[0]) {
      return `data/town-outlines.json: the outline of ${holder.city} holds the centre of ${city.id}, which has none`;
    }
  }
  return null;
}

/**
 * Why the BinBin service areas are wrong, or null. The cache sweeps an area's outline from
 * data/binbin-areas.json for the BinBin system naming it as its binbinAppArea, and keeps the
 * scooters inside: each BinBin system names one, each area is named once, and its outline lies
 * within the system's bounds, around its centre.
 */
export function binbinAreasProblem(systems, { areas }) {
  const byId = new Map(areas.map(area => [area.id, area]));
  const named = new Set();
  for (const system of systems) {
    if ((system.provider === 'binbin') !== (system.binbinAppArea !== undefined)) {
      return `${system.id}: a BinBin system, and only one, names its binbinAppArea`;
    }
    if (system.binbinAppArea === undefined) continue;
    const area = byId.get(system.binbinAppArea);
    if (!area) return `${system.id}: data/binbin-areas.json has no area ${system.binbinAppArea}`;
    if (named.has(area.id)) return `${system.id}: another system sweeps BinBin's area ${area.id}`;
    named.add(area.id);
    const { south, west, north, east } = system.bounds;
    if (!area.rings.flat().every(([lat, lng]) => lat >= south && lat <= north && lng >= west && lng <= east)) {
      return `${system.id}: the outline of BinBin's area ${area.id} reaches beyond its bounds`;
    }
    if (!area.rings.some(ring => ringHolds(ring, system.center))) {
      return `${system.id}: its centre is outside the outline of BinBin's area ${area.id}`;
    }
  }
  const unnamed = areas.filter(area => !named.has(area.id)).map(area => area.id);
  return unnamed.length ? `data/binbin-areas.json: no system sweeps ${unnamed.join(', ')}` : null;
}

/**
 * Why Bird's app map areas are wrong, or null. The cache sweeps an area's outline from
 * data/bird-app-areas.json for the Bird or Spin system naming it as its birdAppArea, and keeps that
 * brand's scooters inside. Most Bird and Spin systems are public feeds and name none; one may name
 * areas as its birdAppSupplement, whose part within `withinM` of its centre is swept by day in its
 * time zone, and the scooters there its feed leaves out added to it (server/birdSupplement.ts). An
 * area is named once per brand, and its outline lies within the system's bounds, around an app
 * system's centre, and within reach of a supplement's.
 */
export function birdAreasProblem(systems, { areas }) {
  const byId = new Map(areas.map(area => [area.id, area]));
  const named = new Set();
  for (const system of systems) {
    if (system.birdAppArea === undefined && system.birdAppSupplement === undefined) continue;
    const key = system.birdAppArea === undefined ? 'birdAppSupplement' : 'birdAppArea';
    if (system.provider !== 'bird' && system.provider !== 'spin') return `${system.id}: only a Bird or Spin system names a ${key}`;
    if (system.birdAppArea !== undefined && system.birdAppSupplement !== undefined) {
      return `${system.id}: a system names a birdAppArea or a birdAppSupplement, not both`;
    }
    const supplement = system.birdAppSupplement;
    if (supplement !== undefined) {
      if (!Array.isArray(supplement.areas) || !supplement.areas.length || !supplement.areas.every(id => typeof id === 'string') ||
        !Number.isFinite(supplement.withinM) || supplement.withinM <= 0 || supplement.withinM > 25_000 ||
        Object.keys(supplement).some(name => name !== 'areas' && name !== 'withinM')) {
        return `${system.id}: a birdAppSupplement names its areas and the metres from the centre, up to 25 km, it sweeps them within`;
      }
      if (!system.timeZone) return `${system.id}: a birdAppSupplement is swept by day in its timeZone, which it lacks`;
    }
    for (const id of supplement?.areas ?? [system.birdAppArea]) {
      const area = byId.get(id);
      if (!area) return `${system.id}: data/bird-app-areas.json has no area ${id}`;
      if (named.has(`${system.provider}:${area.id}`)) return `${system.id}: another system sweeps Bird's area ${area.id}`;
      named.add(`${system.provider}:${area.id}`);
      named.add(area.id);
      const { south, west, north, east } = system.bounds;
      if (!area.rings.flat().every(([lat, lng]) => lat >= south && lat <= north && lng >= west && lng <= east)) {
        return `${system.id}: the outline of Bird's area ${area.id} reaches beyond its bounds`;
      }
      const holds = area.rings.some(ring => ringHolds(ring, system.center));
      if (!supplement && !holds) return `${system.id}: its centre is outside the outline of Bird's area ${area.id}`;
      if (supplement && !holds && !area.rings.flat().some(point => metresBetween(point, system.center) <= supplement.withinM)) {
        return `${system.id}: Bird's area ${area.id} lies farther than ${supplement.withinM} m from its centre`;
      }
    }
  }
  const unnamed = areas.filter(area => !named.has(area.id)).map(area => area.id);
  return unnamed.length ? `data/bird-app-areas.json: no system sweeps ${unnamed.join(', ')}` : null;
}

/** Metres between two [lat, lng] points, on the 6,371 km sphere. */
function metresBetween([lat1, lng1], [lat2, lng2]) {
  const radians = Math.PI / 180;
  const a = Math.sin((lat2 - lat1) * radians / 2) ** 2 +
    Math.cos(lat1 * radians) * Math.cos(lat2 * radians) * Math.sin((lng2 - lng1) * radians / 2) ** 2;
  return 2 * 6_371_000 * Math.asin(Math.sqrt(a));
}

/**
 * Why Switzerland's catalog is wrong, or null. Its towns are the areas of
 * data/swiss-scooter-areas.json, which the open data covers; the catalog adds the Lime app maps of
 * the towns where it lists no Lime, as Kloten, and of those it would otherwise lose with
 * sharedmobility.ch, as Zürich (LIME_STANDBY_MARKETS in src/lib/feedCoverage.ts). Each names an
 * area's town, its centre within that area's bounds, and its scooters count there (regionalCityId
 * in src/lib/regionalScooterSystems.ts). Its other entries, PubliBike's, nextbike's and Donkey's station bikes, are
 * bikes alone (bikesOnlyProblem).
 */
export function swissCatalogProblem(systems, swissAreas) {
  for (const system of systems) {
    // PubliBike's, nextbike's and Donkey's station bikes are bikes alone (bikesOnlyProblem).
    if (system.country !== 'CH' || system.bikesOnly) continue;
    if (!system.limeAppMap) return `${system.id}: Switzerland's catalog lists only Lime app maps`;
    for (const area of system.areas ?? [system]) {
      const town = swissAreas.find(swiss => swiss.city === area.city);
      if (!town) return `${system.id}: data/swiss-scooter-areas.json has no town ${area.city}`;
      const { south, west, north, east } = town.bounds;
      const [lat, lng] = area.center;
      if (lat < south || lat > north || lng < west || lng > east) return `${system.id}: its centre is outside the bounds of ${town.id}`;
    }
  }
  return null;
}

// The operators whose bikes in the Netherlands are read from CROW's list, by their name there, which is their provider's
// key: they have no feed of their own for the country. felyx, Check and Donkey, in it too, have one (src/lib/crowVehicles.ts).
const CROW_OPERATORS = new Set(['lime', 'dott', 'voi', 'bolt']);

/**
 * Why a system of bikes alone (bikesOnly in src/lib/regionalScooterSystems.ts) is not where it may be,
 * or null. It reads a public feed, as nextbike's and Donkey's in Switzerland too, Lime's rider map (a market of
 * data/lime-app-regions.json whose zones are its e-bikes', as Barcelona's) or Voi's (a zone of its map, `voiAppZone`,
 * read for its e-bikes alone, as Dresden's), outside Switzerland, whose open data gives the bikes of the rider
 * maps' operators, PubliBike's station bikes, read from its app's station list (velospotStations), or an operator's
 * bikes in CROW's list of the Netherlands' shared vehicles (crowVehicles). A Swiss
 * system's towns are Switzerland's areas, by their names, or towns of bikes alone. Each of its
 * service areas is either a town the catalogs have for their scooters, `cities`, by its id, where its bikes
 * count, or a town of bikes alone, as Paris, which no scooter system names: a bike town (REGIONAL_BIKE_CITIES),
 * no wider than a town may be, whose middle is in no scooter town of its country, or it would most likely be
 * one of them under another name. A scooter town's bikes may reach past its bounds, as Lime's e-bike zones
 * around London's scooter zone do: the town with them, its bike bounds (SCOOTER_TOWN_BIKE_BOUNDS in
 * src/lib/regionalScooterSystems.ts), is no wider than a town may be either. Neither is in the apps' scooter
 * lists: the apps from release 1.5.5 have the bike towns apart (bikeCities) and the bike areas apart (coverageAreas
 * of the bike systems), which count only with bikes chosen.
 */
export function bikesOnlyProblem(systems, cities) {
  const towns = new Map(cities.map(city => [city.id, city]));
  // The keys of a Lime market's refresh group (limeGridGroups in src/lib/limeGrid.ts), its grid before it is split.
  const limeKeys = new Set(['limeAppMap', 'limeAppRegion', 'limeMapGrid', 'limeMapTiles']);
  // Voi's rider map reads a zone by its id (server/voiApp.ts).
  const voiKeys = new Set(['voiAppZone']);
  const bikeTowns = new Map(), bikeExtents = new Map();
  for (const system of systems) {
    if (system.bikesOnly === undefined) continue;
    if (system.bikesOnly !== true) return `${system.id}: bikesOnly is true or left out`;
    if (system.velospotStations !== undefined && (system.velospotStations !== true || system.country !== 'CH' ||
      system.dockedBikes !== true)) return `${system.id}: velospotStations is true, in Switzerland, on a docked share`;
    if (system.crowVehicles !== undefined && (system.crowVehicles !== true || system.country !== 'NL' ||
      !CROW_OPERATORS.has(system.provider))) return `${system.id}: crowVehicles is true, in the Netherlands, for ${[...CROW_OPERATORS].join(', ')}`;
    if (system.country === 'CH' && (system.limeAppMap !== undefined || system.voiAppZone !== undefined)) {
      return `${system.id}: Switzerland's open data gives its rider maps' bikes; its other bikes come from a public feed or PubliBike's own station list (velospotStations)`;
    }
    const riderMapKeys = system.provider === 'lime' && system.limeAppMap === true ? limeKeys
      : system.provider === 'voi' && typeof system.voiAppZone === 'string' ? voiKeys : new Set();
    const appKey = Object.keys(system).find(key => /App|MapGrid|MapTiles/.test(key) && !riderMapKeys.has(key));
    if (appKey) return `${system.id}: a feed of bikes alone is a public feed or Lime's or Voi's rider map, and has no ${appKey}`;
    for (const area of system.areas ?? [system]) {
      // A Swiss area by its name, "Biel/Bienne", as regionalCityId in src/lib/regionalScooterSystems.ts.
      const swiss = system.country === 'CH' ? cities.find(city => city.country === 'CH' && city.name === area.city) : undefined;
      const id = swiss?.id ?? cityId(system.country, areaRegion(system, area), area.city);
      const town = towns.get(id);
      if (!town) {
        const previous = bikeTowns.get(id);
        bikeTowns.set(id, { id, country: system.country, center: previous?.center ?? area.center, bounds: previous ? {
          south: Math.min(previous.bounds.south, area.bounds.south), west: Math.min(previous.bounds.west, area.bounds.west),
          north: Math.max(previous.bounds.north, area.bounds.north), east: Math.max(previous.bounds.east, area.bounds.east),
        } : area.bounds });
        continue;
      }
      const extent = bikeExtents.get(id) ?? town.bounds;
      bikeExtents.set(id, { south: Math.min(extent.south, area.bounds.south), west: Math.min(extent.west, area.bounds.west),
        north: Math.max(extent.north, area.bounds.north), east: Math.max(extent.east, area.bounds.east) });
    }
  }
  for (const [id, extent] of bikeExtents) {
    if (cityKm(extent) > MAX_CITY_KM) return `${id}'s bikes reach ${Math.round(cityKm(extent))} km across with the town`;
  }
  for (const town of bikeTowns.values()) {
    if (cityKm(town.bounds) > MAX_CITY_KM) return `${town.id}, a town of bikes alone, is ${Math.round(cityKm(town.bounds))} km wide`;
    const [lat, lng] = town.center;
    const holding = cities.find(city => city.country === town.country && lat >= city.bounds.south && lat <= city.bounds.north &&
      lng >= city.bounds.west && lng <= city.bounds.east);
    if (holding) return `${town.id}, a town of bikes alone, has its middle in ${holding.id}: name that town`;
  }
  return null;
}

/**
 * One line per continent for the GBFS feeds credited together, "DE/IT/…/UA: Dott, Bolt, …",
 * then each country's own links, in the order of data/countries.json. Links that countries
 * share are credited once, where the last gives it: "FR/…/IL: OpenStreetMap boundaries · ODbL".
 */
export function countryCreditLinks(countries) {
  const lines = CONTINENTS.flatMap(continent => {
    const crediting = countries.filter(country => country.continent === continent && country.credits?.gbfs?.length);
    if (!crediting.length) return [];
    const names = [...new Set(crediting.flatMap(country => country.credits.gbfs))];
    return [{ label: `${crediting.map(country => country.credits.code ?? country.code).join('/')}: ${names.join(', ')}`,
      href: 'https://github.com/MobilityData/gbfs' }];
  });
  const links = [];
  for (const link of countries.flatMap(country => country.credits?.links ?? [])) {
    const [, code, what] = link.label.match(/^([A-Z]{2}): (.+)$/) ?? [];
    const shared = what ? links.findIndex(other => other.what === what && other.href === link.href) : -1;
    const [entry] = shared >= 0 ? links.splice(shared, 1) : [{ ...link, codes: [], what }];
    links.push({ ...entry, codes: code ? [...entry.codes, code] : entry.codes });
  }
  return [...lines, ...links.map(({ label, href, codes, what }) => ({ label: what ? `${codes.join('/')}: ${what}` : label, href }))];
}

// A note as comment lines of at most 100 characters.
function comment(note, indent) {
  if (!note) return '';
  const lines = [];
  let line = '';
  for (const word of note.split(' ')) {
    if (line && indent.length + 3 + line.length + word.length > 100) {
      lines.push(line);
      line = word;
    } else line = line ? `${line} ${word}` : word;
  }
  lines.push(line);
  return lines.map(text => `${indent}// ${text}\n`).join('');
}

const list = values => JSON.stringify(values).replace(/","/g, '", "');


/** The text in ASCII, its accents dropped: "Linkoping". A letter it cannot write so is an error in the catalogue. */
export function headerText(text) {
  const ascii = text.normalize('NFKD').replace(/[\u0300-\u036f]/g, '').replace(/[\u2018\u2019]/g, "'")
    .replace(/[\u2013\u2014]/g, '-').replace(/\u00b7/g, '-');
  if (!/^[\x20-\x7e]*$/.test(ascii)) throw new Error(`Not ASCII once its accents are dropped: ${JSON.stringify(text)}`);
  return ascii;
}

export function typescriptCountries({ countries, landingFirst }) {
  const catalogs = countries.filter(country => country.catalog);
  const record = value => `{\n${countries.map(country => `  ${country.code}: ${value(country)},`).join('\n')}\n}`;
  const order = [...landingFirst, ...countries.map(country => country.code).filter(code => !landingFirst.includes(code))];
  return `// Generated by scripts/generate-provider-catalog.mjs from data/countries.json. Do not edit directly.
// The catalogs themselves are in countryCatalogs.ts, so that the pages that need only the
// countries' names or credits don't load every city.

/** Every country with scooter data, in the order of data/countries.json. */
export const COUNTRY_CODES = ${list(countries.map(country => country.code))} as const;
export type CountryCode = typeof COUNTRY_CODES[number];

/** The countries with a catalog, data/<adjective>-scooter-feeds.json: all, Switzerland's only for its app maps. */
export type CatalogCountry = ${catalogs.map(country => `'${country.code}'`).join(' | ')};

export type CountryNameLanguage = ${LANGUAGES.map(language => `'${language}'`).join(' | ')};

export type Continent = ${CONTINENTS.map(continent => `'${continent}'`).join(' | ')};

/** Where each catalog country's feeds are reported in meta.sources. */
export const COUNTRY_SOURCES = {
${catalogs.map(country => `  ${country.code}: '${country.source}',`).join('\n')}
} as const;

export const COUNTRY_CONTINENTS: Record<CountryCode, Continent> = ${record(country => `'${country.continent}'`)};

/**
 * The countries whose ride prices are given before sales tax, which the rider pays on top, as in
 * the US and Canada: there a pricing plan's is_taxable shows the price "+ tax". Everywhere else
 * consumer prices include VAT or GST, whatever is_taxable says.
 */
export const PRICES_BEFORE_TAX: ReadonlySet<string> = new Set<CountryCode>(${list(countries.filter(country => country.pricesBeforeTax).map(country => country.code))});

/** A table rather than Intl.DisplayNames, whose locale data is not a given on the server. */
export const COUNTRY_NAMES: Record<CountryCode, Readonly<Record<CountryNameLanguage, string>>> = ${record(country =>
    `{ ${LANGUAGES.map(language => `${language}: ${JSON.stringify(country.names[language])}`).join(', ')} }`)};

/** Typed beside a city to say which one is meant: "Lindau Deutschland". */
export const COUNTRY_SEARCH_WORDS: Record<CountryCode, readonly string[]> = ${record(country => list(country.searchWords))};

/** Where a country's total stands, zoomed out: inland and about the middle of the country. */
export const COUNTRY_ANCHORS: Record<CountryCode, readonly [number, number]> = {
${countries.map(country => `${comment(country.anchorNote, '  ')}  ${country.code}: [${country.anchor.join(', ')}],`).join('\n')}
};

/** A state or province of a country that has them. */
export interface CountryRegion {
  code: string;
  name: string;
  /** Its name where a language of the apps writes it otherwise. */
  names?: Partial<Record<CountryNameLanguage, string>>;
  /** Where its total stands, zoomed out, where the country's totals are its regions'. */
  anchor?: readonly [number, number];
}

/**
 * The states or provinces of the countries that list them. Their code is part of a city's id,
 * "us:or:Portland", and, where showInCityNames, of its name: "Portland, OR". Where totals,
 * zoomed out, the country shows one total per region rather than one for the whole country.
 */
export const COUNTRY_REGIONS: Partial<Record<CountryCode, {
  showInCityNames: boolean; totals: boolean; list: readonly CountryRegion[];
}>> = {${countries.filter(country => country.regions).map(({ code, regions }) => `
  ${code}: { showInCityNames: ${regions.showInCityNames}, totals: ${regions.totals}, list: [
${regions.list.map(region => `${comment(region.anchorNote, '    ')}    { code: ${JSON.stringify(region.code)}, name: ${JSON.stringify(region.name)}${
    region.names ? `, names: { ${Object.entries(region.names).map(([language, name]) => `${language}: ${JSON.stringify(name)}`).join(', ')} }` : ''}${
    region.anchor ? `, anchor: [${region.anchor.join(', ')}]` : ''} },\n`).join('')}  ] },`).join('')}${
  countries.some(country => country.regions) ? '\n' : ''}};

/** The cities the landing page names, by their id in the catalogue. */
export const FEATURED_CITIES: Record<CountryCode, readonly string[]> = ${record(country => list(country.featuredCities ?? []))};

/** The order of the countries on the landing page. */
export const LANDING_COUNTRY_ORDER: readonly CountryCode[] = ${list(order)};

/**
 * Whose data the map shows, by country, which the X-Mobility-Data-Source header of an answer names for the
 * countries whose data it holds. In ASCII, as a header must be: "Linköping" reached browsers as "Link\uFFFDping".
 */
export const COUNTRY_ATTRIBUTIONS: Record<CountryCode, string> = ${record(country => JSON.stringify(headerText(country.credits.attribution)))};
`;
}

/** How far across a border a time zone may open the map when its own country has no city: Europe/Monaco on Nice. */
const NEIGHBOUR_REACH_KM = 150;

/** On the sphere haversineM of src/lib/geo.ts measures on. */
function kmBetween([lat1, lng1], [lat2, lng2]) {
  const radians = degrees => degrees * Math.PI / 180;
  const a = Math.sin(radians(lat2 - lat1) / 2) ** 2 +
    Math.cos(radians(lat1)) * Math.cos(radians(lat2)) * Math.sin(radians(lng2 - lng1) / 2) ** 2;
  return 2 * 6371 * Math.asin(Math.sqrt(a));
}

/**
 * The cities the map opens on, each with the time zones it does so for, older names included: the covered city
 * nearest the zone's main place in the zone's country (Europe/Paris opens on the one nearest Paris, America/Chicago
 * on the US city nearest Chicago), or within 150 km of it when the country has none. A zone with no city near is in
 * none, nor is one the table does not know, such as UTC.
 */
export function startCities(cities, source = TIME_ZONES_SOURCE) {
  const { aliases } = timeZoneTable(source);
  const starts = new Map();
  for (const [, name, country, lat, lng] of source.matchAll(/^ {2}'([^']+)': \{ country: '([A-Z]{2})', point: \[(-?[\d.]+), (-?[\d.]+)\] \},$/gm)) {
    let home = null;
    let neighbour = null;
    for (const city of cities) {
      const km = kmBetween([Number(lat), Number(lng)], city.center);
      if (city.country === country && (!home || km < home.km)) home = { city, km };
      if (!neighbour || km < neighbour.km) neighbour = { city, km };
    }
    const city = home?.city ?? (neighbour && neighbour.km <= NEIGHBOUR_REACH_KM ? neighbour.city : null);
    if (city) starts.set(name, city);
  }
  const zones = new Map();
  for (const [name, city] of [...starts, ...[...aliases].map(([alias, zone]) => [alias, starts.get(zone)])]) {
    if (city) zones.set(city, [...zones.get(city) ?? [], name]);
  }
  return cities.filter(city => zones.has(city)).map(city => ({ city, zones: zones.get(city) }));
}

/**
 * The little of the countries and of the `cities` (scooterCities) that the map page starts with. In a file of its own,
 * since a file is loaded whole, with all that any page uses of it: from countries.ts and coveredCities.ts these came
 * with every country's regions and every city, 27 KB on the line before the first scooters.
 */
export function typescriptMapStart(countries, cities) {
  return `// Generated by scripts/generate-provider-catalog.mjs from data/countries.json and the catalogs. Do not edit directly.
// What the map page needs of them before its first scooters: nothing that can wait belongs here.

import type { CountryCode } from './countries';

/** The Icelandic names of the countries, for a browser that has none of its own (src/lib/icelandic.ts). */
export const ICELANDIC_COUNTRY_NAMES: Record<CountryCode, string> = {
${countries.map(country => `  ${country.code}: ${JSON.stringify(country.names.is)},`).join('\n')}
};

/** The countries' own credits, after Switzerland's and France's: their GBFS feeds, then their licences. */
export const COUNTRY_CREDIT_LINKS: readonly { label: string; href: string }[] = [
${countryCreditLinks(countries).map(link => `  { label: ${JSON.stringify(link.label)}, href: ${JSON.stringify(link.href)} },`).join('\n')}
];

/** How many cities and countries ScootRadar covers (src/lib/coveredCities.ts). */
export const COVERED_CITY_TOTAL = ${cities.length};
export const COVERED_COUNTRY_TOTAL = ${new Set(cities.map(city => city.country)).size};
`;
}

/** The cities the map opens on, which its page brings and its code does not (src/lib/firstScootersScript.ts). */
export function typescriptStartCities(cities) {
  return `// Generated by scripts/generate-provider-catalog.mjs from the catalogs. Do not edit directly.

/** The cities the map opens on: the centre of each, and the time zones of the devices it does so for. */
export const START_CITIES: readonly (readonly [latitude: number, longitude: number, timeZones: string])[] = [
${startCities(cities).map(({ city, zones }) =>
    `  [${city.center.join(', ')}, ${JSON.stringify(zones.join(' '))}], // ${city.id}`).join('\n')}
];
`;
}

export function typescriptCatalogs(countries) {
  const catalogs = countries.filter(country => country.catalog);
  const name = country => `${country.catalog.match(/^data\/([a-z-]+)-scooter-feeds\.json$/)[1]
    .replace(/-([a-z])/g, (_, letter) => letter.toUpperCase())}Catalog`;
  return `// Generated by scripts/generate-provider-catalog.mjs from data/countries.json. Do not edit directly.

${catalogs.map(country => `import ${name(country)} from '../../${country.catalog}';`).join('\n')}

/** Every catalog's systems, each with its country, in the order of data/countries.json. */
export const CATALOG_SYSTEMS = [
${catalogs.map(country => `  ...${name(country)}.systems.map(system => ({ ...system, country: '${country.code}' as const })),`).join('\n')}
];
`;
}

function swiftRegionTotals(countries) {
  const totals = countries.filter(country => country.regions?.totals);
  if (!totals.length) return ':';
  return `\n${totals.map(country => `        "${lower(country)}": [\n${country.regions.list.map(region =>
    `${comment(region.anchorNote, '            ')}            "${region.code.toLowerCase()}": ScooterRegion(name: ${JSON.stringify(region.name)}, ${
      region.names ? `names: [${Object.entries(region.names).map(([language, name]) => `"${language}": ${JSON.stringify(name)}`).join(', ')}], ` : ''
    }latitude: ${region.anchor[0]}, longitude: ${region.anchor[1]}),\n`).join('')}        ],\n`).join('')}    `;
}

/** What swiftCountries gives the iPhone app, as data for the Android app's catalog.json. */
export function kotlinCountries(countries) {
  return {
    anchors: Object.fromEntries(countries.map(country => [lower(country), country.anchor])),
    credits: countryCreditLinks(countries).map(link => ({ title: link.label, url: link.href })),
    regionTotals: Object.fromEntries(countries.filter(country => country.regions?.totals).map(country => [
      lower(country),
      Object.fromEntries(country.regions.list.map(region => [region.code.toLowerCase(), {
        name: region.name,
        ...(region.names ? { names: region.names } : {}),
        latitude: region.anchor[0],
        longitude: region.anchor[1],
      }])),
    ])),
  };
}

export function swiftCountries(countries) {
  return `
/// The countries of data/countries.json, as src/generated/countries.ts has them on the web: the app's build's
/// (ScooterBundledCountries) or a live catalog's, whichever ScooterCatalog.current is (docs/live-catalog.md).
enum ScooterCountryCatalog {
    /// Where a country's total stands, zoomed out: inland and about the middle of the country.
    static var anchors: [String: (latitude: Double, longitude: Double)] { ScooterCatalog.current.countryAnchors }

    /// The countries' own credits, after Switzerland's and France's: their GBFS feeds, then their licences.
    static var credits: [(title: String, url: String)] { ScooterCatalog.current.countryCredits }

    /// The countries whose totals, zoomed out, are their states' or provinces', and those by code.
    static var regionTotals: [String: [String: ScooterRegion]] { ScooterCatalog.current.regionTotals }
}

/// The countries as the app is built with them, read once into ScooterCatalogSnapshot.bundled: read them through
/// ScooterCountryCatalog, which a live catalog's replace.
enum ScooterBundledCountries {
    static let anchors: [String: (latitude: Double, longitude: Double)] = [
${countries.map(country => `${comment(country.anchorNote, '        ')}        "${lower(country)}": (${country.anchor.join(', ')}),`).join('\n')}
    ]

    static let credits: [(title: String, url: String)] = [
${countryCreditLinks(countries).map(link => `        (${JSON.stringify(link.label)}, ${JSON.stringify(link.href)}),`).join('\n')}
    ]

    static let regionTotals: [String: [String: ScooterRegion]] = [${swiftRegionTotals(countries)}]
}

/// A state or province whose total stands apart, zoomed out.
struct ScooterRegion: Equatable, Sendable {
    let name: String
    /// Its name where a language of the app writes it otherwise: "Colombie-Britannique".
    var names: [String: String] = [:]
    let latitude: Double
    let longitude: Double
}
`;
}
