import { createHash } from 'node:crypto';
import { mkdirSync, readdirSync, readFileSync, unlinkSync, writeFileSync } from 'node:fs';
import { dirname, resolve } from 'node:path';
import {
  appBikesProblem, bikeCities, bikeSeasons, bikesOnlyProblem, binbinAreasProblem, birdAreasProblem, catalogSystems, coverageAreas, curfewZoneProblem, kotlinCountries, scooterCities, swissCatalogProblem, swiftCityFeeds, swiftCityPauses, swiftCountries,
  systemsWithBikes, townOutlinesProblem,
  typescriptCatalogs, typescriptCountries, typescriptMapStart, typescriptStartCities, validateCountries,
} from './country-catalog.mjs';
import { rentalProblem, siteProblem } from './rental-links.mjs';
import { swiftZoneDownloads, typescriptDatedZones, ZONE_DOWNLOAD_DIRECTORY, zoneDownloadFiles } from './zone-downloads.mjs';

const root = process.cwd();
const sourcePath = resolve(root, 'data/providers.json');
const typescriptPath = resolve(root, 'src/generated/providers.ts');
const swiftPath = resolve(root, 'ios/ScootRadar/Models/ProviderCatalog.generated.swift');
// The cities' zones the iPhone app has as built, which it reads once from its bundle (CityZoneFile.builtIn):
// as Swift literals, their numbers took most of the iOS job's ten minutes of compiling the catalog.
const swiftCityZonesPath = resolve(root, 'ios/ScootRadar/Models/CityZones.generated.json');
// The catalog the apps fetch (docs/live-catalog.md), and its format: a file an app of today could not read is v2.
const LIVE_CATALOG_SCHEMA = 1;
const liveCatalogPath = resolve(root, `public/catalog/v${LIVE_CATALOG_SCHEMA}.json`);
// The Android app's build runs this with --android=<directory> (android/core/build.gradle.kts): it then
// checks the catalog as ever but writes only the Android app's files, into its build directory, so
// they are never stale and the website's checks never see them.
const androidDirectory = process.argv.find(argument => argument.startsWith('--android='))?.slice('--android='.length);
const checkOnly = process.argv.includes('--check');

const readJson = path => JSON.parse(readFileSync(resolve(root, path), 'utf8'));
// A catalog's Lime market is one entry there, and a system for each of its refresh groups
// everywhere else, as src/lib/regionalScooterSystems.ts reads it, through src/lib/limeGrid.ts as
// JavaScript. esbuild writes it, and it is kept in scripts/lime-grid.generated.mjs for a run without the
// repository's npm packages, which reads it in esbuild's place: F-Droid's build of the Android app
// (android/fdroid/install-node-packages.mjs). A run with esbuild fails when that file is out of date. It
// lies outside src/ for the scooter cache, which is built from src/generated/ but never reads it.
const limeGridPath = resolve(root, 'scripts/lime-grid.generated.mjs');
const esbuild = await import('esbuild').catch(error => {
  if (error?.code === 'ERR_MODULE_NOT_FOUND' && !checkOnly && androidDirectory) return null;
  throw error;
});
const limeGrid = esbuild
  ? `// Written by scripts/generate-provider-catalog.mjs: src/lib/limeGrid.ts as JavaScript, for a run without esbuild.\n${
    (await esbuild.transform(readFileSync(resolve(root, 'src/lib/limeGrid.ts'), 'utf8'), { loader: 'ts', format: 'esm' })).code}`
  : readFileSync(limeGridPath, 'utf8');
const { limeGridGroups, rydeGridGroups } = await import(`data:text/javascript;base64,${Buffer.from(limeGrid).toString('base64')}`);
const readCatalog = path => {
  const catalog = readJson(path);
  return { ...catalog, systems: catalog.systems.flatMap(limeGridGroups).flatMap(rydeGridGroups) };
};
const providers = JSON.parse(readFileSync(sourcePath, 'utf8'));
const swissAreas = readJson('data/swiss-scooter-areas.json');
const countriesPath = resolve(root, 'src/generated/countries.ts');
const catalogsPath = resolve(root, 'src/generated/countryCatalogs.ts');
const coveredCitiesPath = resolve(root, 'src/generated/coveredCities.ts');
const mapStartPath = resolve(root, 'src/generated/mapStart.ts');
const startCitiesPath = resolve(root, 'src/generated/startCities.ts');
const appBikesPath = resolve(root, 'src/generated/appBikes.ts');
const datedZonesPath = resolve(root, 'src/generated/datedZoneCities.ts');
const { landingFirst, countries } = readJson('data/countries.json');
// Every catalog's systems, in the order of data/countries.json, each with its country. Those of bikes alone
// (bikesOnly) are in none of the scooter lists: the apps from release 1.5.5 have their areas and their towns apart
// (bikeSystems), which count only with bikes chosen, as on the website (docs/bikes-catalog-plan.md).
const catalogEntries = catalogSystems(countries, readCatalog);
const regionalSystems = catalogEntries.filter(system => !system.bikesOnly);
const bikeSystems = catalogEntries.filter(system => system.bikesOnly);
// The feeds of scooters whose app rents bikes there too, or may: with bikes alone chosen the others are not listed.
const appBikes = readJson('data/app-bikes.json');
const bikeRentingSystems = systemsWithBikes(regionalSystems, appBikes);
const swissBikeProviders = area => area.providers.filter(provider => !appBikes.swissWithout[area.id]?.includes(provider));
const curfews = readJson('data/rental-curfews.json').curfews;
const ruleZones = readJson('data/rule-zones.json').zones;
// The apps draw a city's zones, each one ring, but not yet the pavements a scooter may ride on,
// lines, nor an area where scooters park only in racks or marked places, kinds that only the
// website draws (src/lib/ruleZones.ts): they are left out here, and so is a city with nothing
// else, Nagoya or Helsingborg, so that neither app's catalog lists them.
const WEBSITE_ONLY_KINDS = new Set(['pavement', 'racksOnly']);
// A city marked download is built into neither: the apps download its zones from the website
// (docs/city-zone-downloads.md), which publishes them under public/zones/v1/.
const zoneCities = readJson('data/city-zones.json').cities
  .map(city => {
    const { zones, ...file } = readJson(`data/city-zones/${city.id}.json`);
    return { ...city, ...file, zones: zones.filter(zone => !WEBSITE_ONLY_KINDS.has(zone.kind)) };
  })
  .filter(city => city.zones.length);
const cityZones = zoneCities.filter(city => !city.download);
const downloadCityZones = zoneCities.filter(city => city.download);
// But those of certain days alone, which an app learns of from the index on those days (src/lib/zoneIndex.ts).
const builtInDownloads = downloadCityZones.filter(city => !city.days);

function validateCatalog() {
  if (!Array.isArray(providers) || providers.length === 0) {
    throw new Error('Provider catalog must contain at least one provider');
  }

  const keys = new Set();
  for (const provider of providers) {
    if (!/^[a-z][a-z0-9_]*$/.test(provider.key)) {
      throw new Error(`Invalid provider key: ${provider.key}`);
    }
    if (keys.has(provider.key)) throw new Error(`Duplicate provider key: ${provider.key}`);
    keys.add(provider.key);
    if (!provider.name || !provider.initial || !/^#[0-9a-f]{6}$/i.test(provider.color)) {
      throw new Error(`Invalid display metadata for provider: ${provider.key}`);
    }
    if (provider.switzerland !== undefined && provider.switzerland !== true) {
      throw new Error(`Provider ${provider.key}: switzerland is true or left out`);
    }
    // A bike share with no scooters (docs/bikes-catalog-plan.md, "Providers the apps don't know"): known to the apps,
    // so that its bikes count and filter in them, but named in none of the website's words for scooters.
    if (provider.bikesOnly !== undefined && provider.bikesOnly !== true) {
      throw new Error(`Provider ${provider.key}: bikesOnly is true or left out`);
    }
    const matchers = provider.systemIds ?? {};
    if (!(matchers.exact?.length || matchers.prefixes?.length)) {
      throw new Error(`Provider ${provider.key} needs a system ID matcher`);
    }
    // The operator's app, for scooters whose feed gives no link: a universal link the app claims,
    // whose page sends a phone without the app to its store, and the app's App Store id. Spin's is
    // the exception: no Spin host is claimed, so its link is its site, and a phone opens the app's page
    // in its store (the site linked both stores until it closed, December 2026). BinBin's app
    // claims all of binbin.tech on Android, and on the iPhone only paths below its root, as /scooter:
    // there its link opens the App Store page too. Voi's and Bolt's links are those their feeds
    // publish, on the link services their apps claim, so they carry a path and a query: Voi's is the
    // one it gives every scooter, Bolt's its store link. googlePlayId is the app's package on Google
    // Play, whose page the Android app opens where the app is not installed, as the iPhone opens the
    // App Store's; each was checked on its public Play page to be the operator's (10 November 2026).
    // Without one, Android opens the link in the browser.
    // storeOn is where no app is known to claim the link, which is then only the operator's site: there the website
    // opens the app's page in the store, whose button opens the app where it is installed (23 December 2026, by each
    // host's apple-app-site-association and assetlinks.json). The apps need none of it: they try the link for an app first.
    if (provider.app !== undefined && !(
      /^https:\/\/[a-z0-9.-]+\/[\w\-.~%&=?/]*$/.test(provider.app.link) && Number.isInteger(provider.app.appStoreId) && provider.app.appStoreId > 0
    )) {
      throw new Error(`Provider ${provider.key}: app needs an https link and an App Store id`);
    }
    if (provider.app?.googlePlayId !== undefined && !/^[A-Za-z]\w*(\.[A-Za-z]\w*)+$/.test(provider.app.googlePlayId)) {
      throw new Error(`Provider ${provider.key}: googlePlayId needs to be an Android package name`);
    }
    const { link = '', googlePlayId, storeOn } = provider.app ?? {};
    if (storeOn !== undefined && !(Array.isArray(storeOn) && ['ios', 'ios,android', 'android'].includes(String(storeOn)))) {
      throw new Error(`Provider ${provider.key}: storeOn is "ios", "android" or both, in that order`);
    }
    if (storeOn?.includes('android') && !googlePlayId) throw new Error(`Provider ${provider.key}: storeOn "android" needs a googlePlayId`);
    if (/^https:\/\/(apps\.apple|play\.google)\.com\//.test(link) && storeOn?.length !== 2) {
      throw new Error(`Provider ${provider.key}: a link to one store needs storeOn for both, or it opens on the other's phones`);
    }
    if (provider.rental !== undefined) validateRental(provider);
    // The site of a brand without an app (LastenVelo Freiburg's), which its cards' button opens instead: the apps read
    // it from 1.5.16 on, and those before pass over it (docs/live-catalog.md).
    if (provider.site !== undefined) {
      const problem = siteProblem(provider);
      if (problem) throw new Error(`Provider ${provider.key}: site ${problem}`);
    }
  }
}

// The rental links' rules (the schemes and hosts "Open in" may open) are checked in rental-links.mjs.
function validateRental({ key, rental }) {
  const problem = rentalProblem(rental);
  if (problem) throw new Error(`Provider ${key}: rental ${problem}`);
}

const rentalProviders = providers.filter(provider => provider.rental);

// A note as comment lines of at most 120 characters, each starting with prefix (its indent and "// ").
function commentLines(text, prefix) {
  const lines = [];
  let line = '';
  for (const word of text.split(/\s+/)) {
    if (line && prefix.length + line.length + 1 + word.length > 120) {
      lines.push(prefix + line);
      line = word;
    } else {
      line = line ? `${line} ${word}` : word;
    }
  }
  if (line) lines.push(prefix + line);
  return lines.map(comment => `${comment}\n`).join('');
}

// The languages the apps are shown in, as GEOCODE_LANGUAGES in src/app/api/geocode/cities.ts.
// Longest prefixes first, so that "hoppy_be_kortrijk" is Hoppy's and not Hopp's.
const longestPrefix = provider => Math.max(0, ...(provider.systemIds?.prefixes ?? []).map(prefix => prefix.length));
const matcherOrder = [...providers].sort((a, b) => longestPrefix(b) - longestPrefix(a));

// The stores the website opens instead of the link, with the Android app's id where it is one of them.
const storePages = ({ storeOn, googlePlayId }) => (storeOn
  ? `${storeOn.includes('android') ? `, googlePlayId: ${JSON.stringify(googlePlayId)}` : ''}, storeOn: ${JSON.stringify(storeOn)}`
  : '');

function typescriptCatalog() {
  const entries = providers.map(provider => (
    `  ${provider.key}: { name: ${JSON.stringify(provider.name)}, color: ${JSON.stringify(provider.color)}, initial: ${JSON.stringify(provider.initial)}`
    + `${provider.app ? `, app: { link: ${JSON.stringify(provider.app.link)}, appStoreId: ${provider.app.appStoreId}${storePages(provider.app)} }` : ''}`
    + `${provider.site ? `, site: ${JSON.stringify(provider.site)}` : ''}`
    + `${provider.bikesOnly ? ', bikesOnly: true' : ''} },`
  )).join('\n');
  const matchers = matcherOrder.map(provider => (
    `  ${provider.key}: ${JSON.stringify(provider.systemIds ?? {})},`
  )).join('\n');
  const rentalLinks = rentalProviders.map(({ key, rental }) => (
    (rental.note ? commentLines(rental.note, '  // ') : '')
    + `  ${key}: { schemes: ${JSON.stringify(rental.schemes)}, `
    + `httpsHosts: ${JSON.stringify([...rental.hosts, ...rental.website?.hosts ?? []])}`
    + `${rental.website?.withoutQuery ? ', withoutQuery: true' : ''} },`
  )).join('\n');

  return `// Generated by scripts/generate-provider-catalog.mjs. Do not edit directly.

export interface ProviderConfig {
  name: string;
  color: string;
  initial: string;
  /** The operator's app, for scooters whose feed gives no link: a universal link the app claims, whose page sends a phone without the app to its store. Spin's site is the one link no app claims. */
  app?: {
    link: string;
    appStoreId: number;
    /** The app's package on Google Play, where storeOn has Android. */
    googlePlayId?: string;
    /** The phones on which no app is known to claim the link: the app's page in the store opens there instead. */
    storeOn?: readonly ('ios' | 'android')[];
  };
  /** The site of a brand without an app, which its cards' button opens. */
  site?: string;
  /** A bike share with no scooters, which the website's words for scooters (the landing page's) do not name. */
  bikesOnly?: true;
}

const PROVIDER_DEFINITIONS = {
${entries}
} as const;

export type ProviderKey = keyof typeof PROVIDER_DEFINITIONS;

export const PROVIDERS: Record<string, ProviderConfig> = PROVIDER_DEFINITIONS;

export const PROVIDER_KEYS = Object.keys(PROVIDER_DEFINITIONS) as ProviderKey[];

/** The providers the Swiss open data names; the others run scooters only abroad. */
export const SWISS_PROVIDER_KEYS: readonly ProviderKey[] = ${JSON.stringify(providers.filter(provider => provider.switzerland).map(provider => provider.key))};

const SYSTEM_ID_MATCHERS: Record<ProviderKey, { exact?: string[]; prefixes?: string[] }> = {
${matchers}
};

export function providerKeyForSystemId(systemId: string): ProviderKey | null {
  const normalized = systemId.toLowerCase();
  for (const provider of Object.keys(SYSTEM_ID_MATCHERS) as ProviderKey[]) {
    const matcher = SYSTEM_ID_MATCHERS[provider];
    if (matcher.exact?.includes(normalized)) return provider;
    if (matcher.prefixes?.some(prefix => normalized.startsWith(prefix))) return provider;
  }
  return null;
}

/** The links an operator's app opens on a scooter, which src/lib/rentalLinks.ts lets through: data/providers.json's rental, with its website part. */
export interface RentalLinkPolicy {
  /** The URL schemes the operator's app claims. */
  schemes: readonly string[];
  /** The https hosts its links are on, and their subdomains. */
  httpsHosts: readonly string[];
  /** Links whose query names the vehicle for good, past the id the feed rotates. */
  withoutQuery?: boolean;
}

export const RENTAL_LINK_POLICIES: Record<string, RentalLinkPolicy> = {
${rentalLinks}
};
`;
}

// The iPhone app's brands as data: ScooterProvider (ScooterCatalog.swift) is a struct over its key since 1.5.12, so that
// the live catalog can add brands to it (docs/live-catalog.md). Each key of data/providers.json is a static member, as
// it was a case of the enum before, and its name, initials, colour and app are a row of a table, not a switch.
function swiftCatalog() {
  const members = providers.map(provider => `    static let ${provider.key} = ScooterProvider(bundled: ${JSON.stringify(provider.key)})`).join('\n');
  const details = providers.map(provider => (
    `        ScooterProviderDetails(key: ${JSON.stringify(provider.key)}, name: ${JSON.stringify(provider.name)}, ` +
    `initials: ${JSON.stringify(provider.initial)}, color: 0x${provider.color.slice(1).toUpperCase()}` +
    `${provider.app ? `, app: ${JSON.stringify(provider.app.link)}, appStoreID: ${provider.app.appStoreId}` : ''}` +
    `${provider.site ? `, site: ${JSON.stringify(provider.site)}` : ''}),`
  )).join('\n');
  const matchers = matcherOrder.map(provider => (
    `        (.${provider.key}, ${JSON.stringify(provider.systemIds?.exact ?? [])}, ${JSON.stringify(provider.systemIds?.prefixes ?? [])}),`
  )).join('\n');

  return `// Generated by scripts/generate-provider-catalog.mjs. Do not edit directly.

import SwiftUI
import UIKit

/// The brands of data/providers.json, as the app is built with them. ScooterProvider and the catalog in use, which the
/// live catalog may add brands to, are in ScooterCatalog.swift (docs/live-catalog.md).
extension ScooterProvider {
${members}

    /// Each brand's name, initials, colour (0xRRGGBB) and operator's app (a universal link it claims and its App Store
    /// id), or its site where it has no app, in data/providers.json's order. A live catalog keeps them for these keys.
    static let bundledDetails: [ScooterProviderDetails] = [
${details}
    ]

    /// Each brand's feed IDs, in the order they are matched: the longest prefix first, so that "hoppy_be_kortrijk" is
    /// Hoppy's and not Hopp's. A live catalog's replace them.
    static let bundledMatchers: [(provider: ScooterProvider, exact: [String], prefixes: [String])] = [
${matchers}
    ]
}
`;
}

// The apps take rental without its website part (ScooterRentalLinkPolicy in ScooterModels.swift).
function swiftRentalLinks() {
  const entries = rentalProviders.map(({ key, rental }) => (
    (rental.note ? commentLines(rental.note, '        // ') : '')
    + `        ${JSON.stringify(key)}: ProviderPolicy(schemes: ${JSON.stringify(rental.schemes)}, httpsHosts: ${JSON.stringify(rental.hosts)}),`
  )).join('\n');

  return `
extension ScooterRentalLinkPolicy {
    /// data/providers.json's rental: the URL schemes each operator's app claims and the https hosts its links are
    /// on, without what only the website takes (its website part), as the app is built with them. A live catalog
    /// keeps them and adds those of the brands it adds (ScooterCatalog.current.rentalPolicies).
    static let bundledPolicies: [String: ProviderPolicy] = [
${entries}
    ]
}
`;
}

// The cities src/lib/coveredCities.ts lists, as scooterCities merges them (the iPhone's ScooterCityCatalog), and
// how many providers run there by the name riders see, written out so that the search finds the closest cities
// before the catalogs they come from are loaded (useCatalogCoverage.ts). A row a city: id, name, country and
// centre; nothing on the map reads its bounds.
function typescriptCoveredCities() {
  const rows = scooterCities(swissAreas, regionalSystems, countries).map(({ id, name, country, center }) =>
    `  ${JSON.stringify([id, name, country, ...center])},`);
  const names = new Map(providers.map(provider => [provider.key, provider.name]));
  const keys = [...providers.filter(provider => provider.switzerland).map(provider => provider.key),
    ...regionalSystems.map(system => system.provider)];
  for (const key of keys) if (!names.has(key)) throw new Error(`Unknown provider in a catalog: ${key}`);
  return `// Generated by scripts/generate-provider-catalog.mjs. Do not edit directly.

import type { CountryCode } from './countries';

export type CoveredCityRow = readonly [id: string, name: string, country: CountryCode, latitude: number, longitude: number];

/** The Swiss areas, then every town of the other catalogs once (COVERED_CITIES in src/lib/coveredCities.ts). */
export const COVERED_CITY_ROWS: readonly CoveredCityRow[] = [
${rows.join('\n')}
];

/** How many providers run their scooters, by the name riders see (COVERED_PROVIDER_TOTAL). */
export const COVERED_PROVIDER_TOTAL = ${new Set(keys.map(key => names.get(key))).size};
`;
}

// Of data/app-bikes.json, what the map asks: the feeds, and in Switzerland the towns' operators, without bikes.
function typescriptAppBikes() {
  const towns = Object.entries(appBikes.swissWithout);
  return `// Generated by scripts/generate-provider-catalog.mjs. Do not edit directly.

/** The feeds of scooters whose app rents no bikes in their town, a Lime market's groups by the market (data/app-bikes.json). */
export const SYSTEMS_WITHOUT_BIKES: readonly string[] = [
${appBikes.without.map(id => `  ${JSON.stringify(id)},`).join('\n')}
];

/** The operators of each Swiss town that rent no bikes there. */
export const SWISS_WITHOUT_BIKES: Readonly<Record<string, readonly string[]>> = {
${towns.map(([town, keys]) => `  ${JSON.stringify(town)}: ${JSON.stringify(keys)},`).join('\n')}
};
`;
}

function writeOrCheck(path, expected) {
  if (checkOnly) {
    let actual = '';
    try {
      actual = readFileSync(path, 'utf8');
    } catch {}
    if (actual !== expected) {
      console.error(`${path} is out of date. Run npm run generate:providers.`);
      process.exitCode = 1;
    }
    return;
  }
  mkdirSync(dirname(path), { recursive: true });
  writeFileSync(path, expected);
}

// The download cities' files, in a directory of their own: a file there of no city is stale, and
// deleted, or with --check reported.
function writeZoneDownloads() {
  const directory = resolve(root, ZONE_DOWNLOAD_DIRECTORY);
  const files = zoneDownloadFiles(downloadCityZones);
  let present = [];
  try {
    present = readdirSync(directory);
  } catch {}
  for (const name of present.filter(name => !(name in files))) {
    if (checkOnly) {
      console.error(`${ZONE_DOWNLOAD_DIRECTORY}/${name} is of no city to download. Run npm run generate:providers.`);
      process.exitCode = 1;
    } else {
      unlinkSync(resolve(directory, name));
    }
  }
  for (const [name, contents] of Object.entries(files)) writeOrCheck(resolve(directory, name), contents);
}

const swiftBounds = b => `GeoBounds(south: ${b.south}, west: ${b.west}, north: ${b.north}, east: ${b.east})`;
const swiftSwissArea = area => `SwissArea(center: GeoPoint(latitude: ${area.center[0]}, longitude: ${area.center[1]}), ` +
  `bounds: ${swiftBounds(area.bounds)}, providers: [${area.providers.map(key => `.${key}`).join(', ')}])`;

// Unoptimised (Debug) Swift gives every statement's temporaries a stack slot of their own, so one function of a
// thousand appends needs more than the 1 MB an iPhone gives its main thread, and a Debug build closed at launch.
// The appends are spread over functions of at most this many, called one after the other.
const SWIFT_APPENDS_PER_FUNCTION = 100;

/** The calls and the functions that append `statements` to `variable`, a `type`, a hundred at most each. */
function swiftAppendFunctions(name, variable, type, statements) {
  const chunks = [];
  for (let start = 0; start < statements.length; start += SWIFT_APPENDS_PER_FUNCTION) {
    chunks.push(statements.slice(start, start + SWIFT_APPENDS_PER_FUNCTION));
  }
  return {
    calls: chunks.map((_, index) => `        ${name}${index}(&${variable})`).join('\n'),
    functions: chunks.map((chunk, index) => `
    private static func ${name}${index}(_ ${variable}: inout ${type}) {
${chunk.join('\n')}
    }`).join('\n'),
  };
}

/** Numbers as the lines of a Swift array literal, twenty a line. */
function swiftIntegers(numbers) {
  const lines = [];
  for (let start = 0; start < numbers.length; start += 20) lines.push(`        ${numbers.slice(start, start + 20).join(', ')},`);
  return lines.join('\n');
}

function swiftCoverage() {
  const systems = swiftAppendFunctions('appendRegionalSystems', 'systems', '[(ScooterProvider, GeoBounds)]',
    coverageAreas(regionalSystems).map(area => `        systems.append((.${area.provider}, ${swiftBounds(area.bounds)}))`));
  const bikes = swiftAppendFunctions('appendBikeAreas', 'areas', '[(ScooterProvider, GeoBounds)]',
    coverageAreas(bikeSystems).map(area => `        areas.append((.${area.provider}, ${swiftBounds(area.bounds)}))`));
  return `
/// The areas each operator runs in, as the app is built with them, read once into ScooterCatalogSnapshot.bundled:
/// read them through ScooterProviderCoverage, which a live catalog's replace.
enum ScooterBundledCoverage {
    typealias SwissArea = ScooterProviderCoverage.SwissArea

    static let swissAreas: [SwissArea] = [
${swissAreas.map(area => `        ${swiftSwissArea(area)},`).join('\n')}
    ]

    /// Those of each Swiss town's operators that rent bikes there, in swissAreas' order.
    static let swissBikes: [[ScooterProvider]] = [
${swissAreas.map(area => `        [${swissBikeProviders(area).map(key => `.${key}`).join(', ')}],`).join('\n')}
    ]

    // A statement an area, as ScooterBundledCities' cities: one literal of them all is costly to type-check.
    static func regionalSystems() -> [(ScooterProvider, GeoBounds)] {
        var systems: [(ScooterProvider, GeoBounds)] = []
${systems.calls}
        return systems
    }
${systems.functions}

    /// The rows of regionalSystems, from 0, whose app rents bikes there too (data/app-bikes.json): with Bikes alone
    /// chosen the others are left out (docs/bikes-beta.md, "Bikes alone").
    static let systemsWithBikes: [Int] = [
${swiftIntegers(areasWithBikes())}
    ]

    /// The areas of the feeds of bikes alone (bikesOnly): Dott's and Voi's in Paris, a town of bikes alone, and
    /// Lime's e-bike zones past London's scooter zone. They count with bikes chosen, as on the website.
    static func bikeAreas() -> [(ScooterProvider, GeoBounds)] {
        var areas: [(ScooterProvider, GeoBounds)] = []
${bikes.calls}
        return areas
    }
${bikes.functions}

    static let swissProviders: [ScooterProvider] = [${providers.filter(provider => provider.switzerland).map(provider => `.${provider.key}`).join(', ')}]
}

/// Where each operator runs: the app's build's (ScooterBundledCoverage) or a live catalog's, whichever
/// ScooterCatalog.current is (docs/live-catalog.md).
enum ScooterProviderCoverage {
    /// A Swiss town: its centre, its box, padded, and the operators renting scooters in the town itself.
    struct SwissArea: Equatable, Sendable {
        let center: GeoPoint
        let bounds: GeoBounds
        let providers: [ScooterProvider]
        /// Those of them that rent bikes there; nil where the catalog doesn't say, one older than the list.
        var bikes: [ScooterProvider]? = nil
    }

    /// The providers the Swiss open data names; the others run scooters only abroad.
    static var swissProviders: [ScooterProvider] { ScooterCatalog.current.swissProviders }

    /// The Swiss operators in the viewport, in catalogue order, as swissProvidersForViewport on the web: those of the
    /// towns whose centre is in the view, or, in a view holding none, of the town meeting it whose centre is nearest
    /// the view's. The towns' boxes are padded and overlap, Winterthur's holding Kloten's and Opfikon's, so a box
    /// meeting the view says little. Until 15 December 2026 every Swiss view listed all seven, so Bird with none in
    /// Zürich, which it left on 7 December, and in Bern, where it never ran. An operator with scooters in view is
    /// listed anyway, by the model (availableProviders). With \`bikesAlone\`, those of them that rent bikes there.
    static func swissProviders(in viewport: GeoBounds, bikesAlone: Bool = false) -> [ScooterProvider] {
        let catalog = ScooterCatalog.current
        let meeting = catalog.swissAreas.filter { $0.bounds.intersects(viewport) }
        guard !meeting.isEmpty else { return [] }
        var towns = meeting.filter { viewport.contains(latitude: $0.center.latitude, longitude: $0.center.longitude) }
        if towns.isEmpty {
            let center = viewport.center
            let scale = cos(center.latitude * .pi / 180)
            func distance(_ area: SwissArea) -> Double {
                let latitude = area.center.latitude - center.latitude
                let longitude = (area.center.longitude - center.longitude) * scale
                return latitude * latitude + longitude * longitude
            }
            // The first of the nearest, as on the web.
            if let nearest = meeting.min(by: { distance($0) < distance($1) }) { towns = [nearest] }
        }
        let here = Set(towns.flatMap { bikesAlone ? $0.bikes ?? $0.providers : $0.providers })
        return catalog.swissProviders.filter { here.contains($0) }
    }

    /// The providers operating in the viewport, in catalogue order: those of scooters, and with bikes those of
    /// bikes alone too, as providersForViewport on the web.
    static func providers(in viewport: GeoBounds, bikes: Bool = false) -> [ScooterProvider] {
        let catalog = ScooterCatalog.current
        var available = Set(swissProviders(in: viewport))
        for (provider, bounds) in catalog.regionalSystems where bounds.intersects(viewport) {
            available.insert(provider)
        }
        if bikes {
            for (provider, bounds) in catalog.bikeAreas where bounds.intersects(viewport) {
                available.insert(provider)
            }
        }
        return catalog.providers.filter { available.contains($0) }
    }

    /// The providers that rent bikes in the viewport, in catalogue order, as providersForViewport on the web with bikes
    /// alone: those of bikes alone, and of those of scooters the ones that rent bikes there too, whatever their feeds
    /// list at the moment (docs/bikes-beta.md, "Bikes alone"): in Oslo Oslo Bysykkel, not Voi, Bolt and Ryde. Every
    /// provider with a live catalog that doesn't say which.
    static func bikeProviders(in viewport: GeoBounds) -> [ScooterProvider] {
        let catalog = ScooterCatalog.current
        guard let systems = catalog.systemsWithBikes else { return providers(in: viewport, bikes: true) }
        var available = Set(swissProviders(in: viewport, bikesAlone: true))
        for (provider, bounds) in systems where bounds.intersects(viewport) {
            available.insert(provider)
        }
        for (provider, bounds) in catalog.bikeAreas where bounds.intersects(viewport) {
            available.insert(provider)
        }
        return catalog.providers.filter { available.contains($0) }
    }

    /// Whether a provider operates at the point: one of scooters, and with bikes one of bikes alone too, as
    /// isPointCovered on the web.
    static func contains(latitude: Double, longitude: Double, bikes: Bool = false) -> Bool {
        let catalog = ScooterCatalog.current
        return catalog.swissAreas.contains { $0.bounds.contains(latitude: latitude, longitude: longitude) } ||
            catalog.regionalSystems.contains { $0.1.contains(latitude: latitude, longitude: longitude) } ||
            (bikes && catalog.bikeAreas.contains { $0.1.contains(latitude: latitude, longitude: longitude) })
    }
}
`;
}

function swiftCities() {
  const covered = scooterCities(swissAreas, regionalSystems, countries);
  const cities = covered.map(city => {
    if (!countries.some(country => country.code === city.country) || !city.center.every(Number.isFinite)) {
      throw new Error(`Invalid covered city: ${city.id}`);
    }
    return `        cities.append(ScooterCity(id: ${JSON.stringify(city.id)}, name: ${JSON.stringify(city.name)}, countryCode: ${JSON.stringify(city.country)}, ` +
      `center: GeoPoint(latitude: ${city.center[0]}, longitude: ${city.center[1]}), bounds: ${swiftBounds(city.bounds)}${swiftCityPauses(city)}${swiftCityFeeds(city)}))`;
  });
  const appends = swiftAppendFunctions('appendCities', 'cities', '[ScooterCity]', cities);
  const bikeTowns = swiftAppendFunctions('appendBikeCities', 'bikeCities', '[ScooterCity]',
    bikeCities(covered, bikeSystems, countries).map(city =>
      `        bikeCities.append(ScooterCity(id: ${JSON.stringify(city.id)}, name: ${JSON.stringify(city.name)}, countryCode: ${JSON.stringify(city.country)}, ` +
      `center: GeoPoint(latitude: ${city.center[0]}, longitude: ${city.center[1]}), bounds: ${swiftBounds(city.bounds)}))`));
  const seasons = swiftAppendFunctions('appendBikeSeasons', 'bikeSeasons', '[ScooterCity]',
    bikeSeasons(bikeSystems, bikeRentingSystems, countries).map(city =>
      `        bikeSeasons.append(ScooterCity(id: ${JSON.stringify(city.id)}, name: ${JSON.stringify(city.name)}, countryCode: ${JSON.stringify(city.country)}, ` +
      `center: GeoPoint(latitude: ${city.center[0]}, longitude: ${city.center[1]}), bounds: ${swiftBounds(city.bounds)}${swiftCityPauses(city)}${swiftCityFeeds(city)}))`));

  return `
struct ScooterCity: Identifiable, Equatable, Sendable {
    let id: String
    let name: String
    /// CH, FR, DE, IT, BE, NO or GB.
    let countryCode: String
    let center: GeoPoint
    let bounds: GeoBounds
    /// The seasonal pauses of its service areas when every one has one, like pauses on the web.
    var pauses: [ScooterSeasonalPause] = []
    /// The feeds of its service areas, each with the area's pause: it is off season once their
    /// operators have all closed its season or are in their pause, as closedForSeason on the web.
    var feeds: [ScooterCityFeed] = []
}

/// A feed with a service area in a city, by the id meta.seasonOver names it with.
struct ScooterCityFeed: Equatable, Sendable {
    /// "kazakhstan:whoosh_kz_nqz": the country's source, then the system's id.
    let id: String
    /// The seasonal pause of its service area there, if it has one.
    var pause: ScooterSeasonalPause? = nil
}

struct ScooterCityDistance: Identifiable, Equatable, Sendable {
    let city: ScooterCity
    let distanceMeters: Double

    var id: String { city.id }
}

/// Every city with scooter data, one entry per city, like COVERED_CITIES on the web: the app's build's
/// (ScooterBundledCities) or a live catalog's, whichever ScooterCatalog.current is (docs/live-catalog.md).
enum ScooterCityCatalog {
    static var cities: [ScooterCity] { ScooterCatalog.current.cities }

    /// The towns of bikes alone, as Paris, which no scooter provider serves (REGIONAL_BIKE_CITIES on the web): a
    /// search finds them, and one found or linked to is shown whole. In none of the scooter lists:
    /// not the start city, the nearest cities, the counts below, nor a season's, as on the web.
    static var bikeCities: [ScooterCity] { ScooterCatalog.current.bikeCities }

    /// The towns whose every bike share closes for the season, as Vilnius, with their pauses and, as feeds, those of the
    /// apps that rent bikes beside their scooters there (bikeSeasons in scripts/country-catalog.mjs).
    static var bikeSeasons: [ScooterCity] { ScooterCatalog.current.bikeSeasons }

    /// How many cities the app covers, and in how many countries, for the card outside coverage:
    /// the cities above and their countries, as COVERED_CITY_TOTAL and COVERED_COUNTRY_TOTAL count them on the web.
    static var cityCount: Int { ScooterCatalog.current.cityCount }
    static var countryCount: Int { ScooterCatalog.current.countryCount }

    /// Cities by distance from the point to their centre, nearest first.
    static func nearest(to point: GeoPoint, count: Int) -> [ScooterCityDistance] {
        let distances = cities.map { city in
            ScooterCityDistance(city: city, distanceMeters: distanceMeters(from: point, to: city.center))
        }
        return Array(distances.sorted { $0.distanceMeters < $1.distanceMeters }.prefix(max(0, count)))
    }

    /// Whether the point is inside an operator's service area, like isPointCovered on the web: with bikes, a
    /// service area of bikes alone too.
    static func contains(latitude: Double, longitude: Double, bikes: Bool = false) -> Bool {
        ScooterProviderCoverage.contains(latitude: latitude, longitude: longitude, bikes: bikes)
    }

    static func contains(_ point: GeoPoint, bikes: Bool = false) -> Bool {
        contains(latitude: point.latitude, longitude: point.longitude, bikes: bikes)
    }

    // haversineM from src/lib/geo.ts, so both apps show the same distances.
    private static func distanceMeters(from origin: GeoPoint, to destination: GeoPoint) -> Double {
        let radians = Double.pi / 180
        let latitudeDelta = (destination.latitude - origin.latitude) * radians
        let longitudeDelta = (destination.longitude - origin.longitude) * radians
        let a = pow(sin(latitudeDelta / 2), 2) +
            cos(origin.latitude * radians) * cos(destination.latitude * radians) * pow(sin(longitudeDelta / 2), 2)
        return 2 * 6_371_000 * asin(min(1, a.squareRoot()))
    }
}

/// The cities as the app is built with them, read once into ScooterCatalogSnapshot.bundled: read them through
/// ScooterCityCatalog, which a live catalog's replace.
enum ScooterBundledCities {
    /// A live catalog with fewer than nine tenths of these cities is not used.
    static let cityCount = ${covered.length}
    static let countryCount = ${new Set(covered.map(city => city.country)).size}

    // A statement a city: as one array literal, the cities with their feeds took Swift's type
    // checker over 30 GB, and CI's Macs, which have 7, killed the compiler (24 Oct 2026).
    static func cities() -> [ScooterCity] {
        var cities: [ScooterCity] = []
        cities.reserveCapacity(cityCount)
${appends.calls}
        return cities
    }
${appends.functions}

    static func bikeCities() -> [ScooterCity] {
        var bikeCities: [ScooterCity] = []
${bikeTowns.calls}
        return bikeCities
    }
${bikeTowns.functions}

    static func bikeSeasons() -> [ScooterCity] {
        var bikeSeasons: [ScooterCity] = []
${seasons.calls}
        return bikeSeasons
    }
${seasons.functions}
}
`;
}

// data/rental-curfews.json, which src/lib/rentalCurfews.ts reads as it is.
function swiftCurfews() {
  const time = value => {
    if (!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value)) throw new Error(`Invalid curfew time: ${value}`);
    const [hours, minutes] = value.split(':').map(Number);
    return hours * 60 + minutes;
  };
  // Calendar's weekdays: 1 is Sunday.
  const weekdays = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const night = ({ days, dates, from, until }) => {
    if (days !== undefined && (days.length === 0 || !days.every(day => weekdays.includes(day)))) {
      throw new Error(`Invalid curfew days: ${days}`);
    }
    // Holiday evenings as src/lib/rentalCurfews.ts reads them (holidayEvening). A "MM-DD" must be a day of every
    // year: the website and the iPhone would roll "02-30" over into March, where the Android app reads no evening.
    for (const date of dates ?? []) {
      const [, month, day] = /^(\d\d)-(\d\d)$/.exec(date) ?? [];
      const fixed = month && new Date(Date.UTC(2023, Number(month) - 1, Number(day))).toISOString().slice(5, 10) === date;
      if (!fixed && !/^(easter|midsummerEve)([+-]\d+)?$/.test(date)) throw new Error(`Invalid curfew date: ${date}`);
    }
    const evenings = days ? `[${days.map(day => weekdays.indexOf(day) + 1).join(', ')}]` : 'nil';
    const holidays = dates?.length ? `, dates: ${JSON.stringify(dates).replaceAll('","', '", "')}` : '';
    return `RentalCurfew.Night(evenings: ${evenings}, fromMinute: ${time(from)}, untilMinute: ${time(until)}${holidays})`;
  };
  // Each city's rings go in a property of their own, as bare numbers. One list
  // holding a GeoPoint call for every corner took Swift's type checker more
  // than 20 minutes on CI once the American bans had doubled the corners.
  const areasName = id => {
    if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(id)) throw new Error(`Invalid curfew id: ${id}`);
    return `${id.replace(/-([a-z0-9])/g, (_, letter) => letter.toUpperCase())}Areas`;
  };
  const names = new Set();
  const areas = [];
  const entries = curfews.map(curfew => {
    if (!curfew.nights.length) throw new Error(`Curfew without nights: ${curfew.id}`);
    if (!curfew.areas.length || curfew.areas.some(area => area.length < 3 ||
      !area.every(point => point.length === 2 && point.every(Number.isFinite)))) {
      throw new Error(`Invalid curfew area: ${curfew.id}`);
    }
    const zoneProblem = curfewZoneProblem(curfew, regionalSystems);
    if (zoneProblem) throw new Error(zoneProblem);
    const name = areasName(curfew.id);
    if (names.has(name)) throw new Error(`Duplicate curfew id: ${curfew.id}`);
    names.add(name);
    areas.push(`    private static let ${name}: [[Double]] = [${curfew.areas.map(area => `[${area.flat().join(', ')}]`).join(', ')}]`);
    return `        RentalCurfew(\n            city: ${JSON.stringify(curfew.city)}, timeZone: ${JSON.stringify(curfew.timeZone)},\n` +
      `            nights: [${curfew.nights.map(night).join(', ')}],\n            areas: rings(${name})\n        ),`;
  }).join('\n');

  return `
/// Cities that ban renting shared scooters at night, as src/lib/rentalCurfews.ts reads them.
extension RentalCurfew {
    static let all: [RentalCurfew] = [
${entries}
    ]

    /// Each ring as latitude, longitude, latitude, longitude…
    private static func rings(_ coordinates: [[Double]]) -> [[GeoPoint]] {
        coordinates.map { ring in
            stride(from: 0, to: ring.count, by: 2).map { GeoPoint(latitude: ring[$0], longitude: ring[$0 + 1]) }
        }
    }

${areas.join('\n')}
}
`;
}

const ruleZoneIds = new Set();
const validPoints = list => list.every(point => point.length === 2 && point.every(Number.isFinite));

/**
 * A street, its centrelines, where riding is forbidden or slow; or an area, one ring, where it is: no
 * other rule is drawn from OpenStreetMap's shapes, as only these are allowed (DATA_SOURCES.md).
 */
function validateRuleZone(zone) {
  if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(zone.id) || ruleZoneIds.has(zone.id)) throw new Error(`Invalid rule zone id: ${zone.id}`);
  ruleZoneIds.add(zone.id);
  if (zone.rule !== 'noRide' && zone.rule !== 'slow') throw new Error(`Unknown rule: ${zone.rule} (${zone.id})`);
  // The speed a city sets, which the zones' legend shows, on the website and in the apps: "Slow: 6 km/h".
  if (zone.maxSpeedKph !== undefined && (zone.rule !== 'slow' || !Number.isInteger(zone.maxSpeedKph) ||
    zone.maxSpeedKph < 1 || zone.maxSpeedKph > 25)) throw new Error(`Invalid rule zone speed: ${zone.id}`);
  // A rule with no first day, as Chicago's trails, holds since always: the apps read an empty one so.
  if (zone.from !== undefined && !/^\d{4}-\d\d-\d\d$/.test(zone.from)) throw new Error(`Invalid rule zone start: ${zone.id}`);
  if (!/^https:\/\//.test(zone.source?.url) || !zone.authority) throw new Error(`Rule zone without a source: ${zone.id}`);
  if (zone.ring !== undefined) {
    if (zone.lines !== undefined || zone.ring.length < 3 || !validPoints(zone.ring)) throw new Error(`Invalid rule zone ring: ${zone.id}`);
  } else if (!zone.lines?.length || zone.lines.some(line => line.length < 2 || !validPoints(line))) {
    throw new Error(`Invalid rule zone line: ${zone.id}`);
  }
}

function swiftRuleZones() {
  const time = value => {
    if (!/^([01][0-9]|2[0-3]):[0-5][0-9]$/.test(value)) throw new Error(`Invalid rule zone time: ${value}`);
    const [hours, minutes] = value.split(':').map(Number);
    return hours * 60 + minutes;
  };
  // Each street's lines, or each area's ring, go in a property of their own, as bare numbers, as the
  // curfews' rings do.
  const propertyName = (id, kind) => `${id.replace(/-([a-z0-9])/g, (_, letter) => letter.toUpperCase())}${kind}`;
  const lines = [];
  const entries = ruleZones.map(zone => {
    validateRuleZone(zone);
    const hours = (zone.hours ?? []).map(({ from, until }) => `.init(fromMinute: ${time(from)}, untilMinute: ${time(until)})`);
    const head = `        CityRuleZone(\n            id: ${JSON.stringify(zone.id)}, authority: ${JSON.stringify(zone.authority)},\n` +
      // A street forbids riding unless it says otherwise; an area always says. A slow one's speed follows, where it has one.
      `            timeZone: ${JSON.stringify(zone.timeZone)},${zone.rule === 'noRide' && !zone.ring ? '' : ` kind: .${zone.rule},`}` +
      `${zone.maxSpeedKph === undefined ? '' : ` maxSpeedKph: ${zone.maxSpeedKph},`}` +
      ` firstDay: ${JSON.stringify(zone.from ?? '')}, hours: [${hours.join(', ')}],\n` +
      `            source: URL(string: ${JSON.stringify(zone.source.url)})!,\n`;
    if (zone.ring) {
      lines.push(`    private static let ${propertyName(zone.id, 'Ring')}: [Double] = [${zone.ring.flat().join(', ')}]`);
      return `${head}            ring: ring(${propertyName(zone.id, 'Ring')})\n        ),`;
    }
    lines.push(`    private static let ${propertyName(zone.id, 'Lines')}: [[Double]] = [${zone.lines.map(line => `[${line.flat().join(', ')}]`).join(', ')}]`);
    return `${head}            lines: points(${propertyName(zone.id, 'Lines')})\n        ),`;
  }).join('\n');

  return `
/// Streets where a city forbids riding or asks scooters to go slowly, and areas where it forbids riding,
/// traced on OpenStreetMap, as src/lib/ruleZones.ts reads data/rule-zones.json.
extension CityRuleZone {
    static let all: [CityRuleZone] = [
${entries}
    ]

    /// Each line as latitude, longitude, latitude, longitude…
    private static func points(_ coordinates: [[Double]]) -> [[GeoPoint]] {
        coordinates.map(ring)
    }

    /// A ring, or a line, as latitude, longitude, latitude, longitude…
    private static func ring(_ coordinates: [Double]) -> [GeoPoint] {
        stride(from: 0, to: coordinates.count, by: 2).map { GeoPoint(latitude: coordinates[$0], longitude: coordinates[$0 + 1]) }
    }

${lines.join('\n')}
}
`;
}

// The cities' zones, built in or downloaded, as the apps read them.
function validateCityZones() {
  const kinds = new Set(['parking', 'noParking', 'slow', 'noRide']);
  const ids = new Set(ruleZones.map(zone => zone.id));
  for (const city of zoneCities) {
    if (!/^[a-z]+$/.test(city.id) || !city.authority || !/^https:\/\//.test(city.source?.url)) {
      throw new Error(`City zones without a source: ${city.id}`);
    }
    if (city.download !== undefined && city.download !== true) throw new Error(`City zones ${city.id}: download is true or left out`);
    if (city.download && !(city.place && city.timeZone && ['south', 'west', 'north', 'east'].every(edge => Number.isFinite(city.bounds?.[edge])))) {
      throw new Error(`City zones to download without a place, time zone or bounds: ${city.id}`);
    }
    if (city.zones.length === 0) throw new Error(`City without zones: ${city.id}`);
    // Zones of certain days are downloaded: an app has what is built into it for good. The days in order, none twice.
    const day = value => /^\d{4}-\d\d-\d\d$/.test(value) && !Number.isNaN(Date.parse(value));
    if (city.days !== undefined && !(city.download && city.days.length && city.days.every(({ from, until, authority }, index) =>
      day(from) && day(until) && from <= until && authority && (index === 0 || city.days[index - 1].until < from)))) {
      throw new Error(`Invalid days of city zones: ${city.id}`);
    }
    for (const zone of city.zones) {
      if (!/^[a-z][a-z0-9]*(-[a-z0-9]+)*$/.test(zone.id) || !zone.id.startsWith(`${city.id}-`) || ids.has(zone.id)) {
        throw new Error(`Invalid city zone id: ${zone.id}`);
      }
      ids.add(zone.id);
      if (!kinds.has(zone.kind)) throw new Error(`Unknown city zone kind: ${zone.kind} (${zone.id})`);
      if (zone.ring.length < 3 || !zone.ring.every(point => point.length === 2 && point.every(Number.isFinite))) {
        throw new Error(`Invalid city zone ring: ${zone.id}`);
      }
    }
  }
}

function swiftCityZones({ data, places }) {
  const cities = places.map(({ city, start, end }) => {
    const points = city.zones.flatMap(zone => zone.ring);
    const edge = (pick, axis) => points.reduce((found, point) => pick(found, point[axis]), points[0][axis]);
    const bounds = { south: edge(Math.min, 0), west: edge(Math.min, 1), north: edge(Math.max, 0), east: edge(Math.max, 1) };
    const own = JSON.parse(data.subarray(start, end));
    if (own.id !== city.id || own.zones.length !== city.zones.length) throw new Error(`City zones not where the iPhone app reads them: ${city.id}`);
    return `        City(id: ${JSON.stringify(city.id)}, bounds: ${swiftBounds(bounds)}, bytes: ${start}..<${end}),`;
  });
  return `
/// The cities whose zones for shared scooters are built in, as src/lib/ruleZones.ts reads data/city-zones.json: where
/// to park, where not to, where to ride slowly and where not to ride, each one ring. A city's are read from
/// CityZones.generated.json in the app's bundle, which this generator writes beside this file.
extension BuiltInCityZones {
    nonisolated static let inApp: [City] = [
${cities.join('\n')}
    ]
}
`;
}

/**
 * The cities' zones the iPhone app has as built: each city as a downloaded city's file is
 * (docs/city-zone-downloads.md), its id and zones, each zone's ring as latitude, longitude, latitude,
 * longitude…, with who sets them, the time zone and the source. One zone a line, to read a diff. With it, the
 * bytes each city is at, as the app reads only those near the map.
 */
function swiftCityZonesData() {
  const cities = cityZones.map(city => {
    const head = JSON.stringify({ id: city.id, authority: city.authority, timeZone: city.timeZone, source: city.source.url });
    const zones = city.zones.map(zone => JSON.stringify({ id: zone.id, kind: zone.kind, maxSpeedKph: zone.maxSpeedKph, ring: zone.ring.flat() }));
    return `${head.slice(0, -1)}, "zones": [\n${zones.join(',\n')}\n]}`;
  });
  const head = '{"cities": [\n';
  const text = `${head}${cities.join(',\n')}\n]}\n`;
  JSON.parse(text);
  let start = Buffer.byteLength(head);
  const places = cityZones.map((city, index) => {
    const end = start + Buffer.byteLength(cities[index]);
    const place = { city, start, end };
    start = end + Buffer.byteLength(',\n');
    return place;
  });
  return { data: Buffer.from(text), places };
}

// The Android app names the providers as the iPhone app does, in Kotlin's casing (BoltHopp), and reads
// the rest of the catalog from catalog.json: as Kotlin code, its thousands of areas and cities would pass
// the JVM's limit of 64 KB of code a method. android/core's CatalogParityTest checks both apps hold the
// same catalog.
const kotlinCase = key => key.replace(/(?:^|_)([a-z0-9])/g, (_, letter) => letter.toUpperCase());
const kotlinString = value => JSON.stringify(value).replace(/\$/g, '\\$');

// From release 1.5.12 the provider is a class, not an enum: the live catalog adds the brands of keys the app was not
// built with (docs/live-catalog.md, android/core's LiveCatalog.kt), so entries, fromRawValue, forSystemID and
// swissProviders read the catalog the app runs with, which LiveCatalog installs once as the app starts.
function kotlinCatalog() {
  const names = new Set(providers.map(provider => kotlinCase(provider.key)));
  if (names.size !== providers.length) throw new Error('Two providers share a Kotlin name');
  const list = values => values.map(kotlinString).join(', ');
  const entries = providers.map(provider => (
    `        val ${kotlinCase(provider.key)}: ScooterProvider = ScooterProvider(${kotlinString(provider.key)}, ${kotlinString(provider.name)}, ` +
    `${kotlinString(provider.initial)}, 0xFF${provider.color.slice(1).toUpperCase()}, ` +
    `${provider.app ? `OperatorApp(${[provider.app.link, provider.app.googlePlayId].filter(value => value !== undefined).map(kotlinString).join(', ')})` : 'null'}` +
    `${provider.site ? `, site = ${kotlinString(provider.site)}` : ''})`
  )).join('\n');
  const bundled = providers.map(provider => `            ${kotlinCase(provider.key)},`).join('\n');
  const matchers = matcherOrder.map(provider => (
    `            SystemIDMatcher(${kotlinCase(provider.key)}, listOf(${list(provider.systemIds?.exact ?? [])}), ` +
    `listOf(${list(provider.systemIds?.prefixes ?? [])})),`
  )).join('\n');
  const swiss = providers.filter(provider => provider.switzerland).map(provider => kotlinCase(provider.key)).join(', ');

  return `// Generated by scripts/generate-provider-catalog.mjs. Do not edit directly.

package com.plhery.scootradar.core.generated

import com.plhery.scootradar.core.model.LiveCatalog

/**
 * An operator: one the app was built with, a value of the companion under the iPhone's name in Kotlin's casing
 * (BoltHopp), or one the live catalog added since (docs/live-catalog.md), which [fromRawValue] and [entries] give.
 * Two are the same operator when their keys are. A key the app was built with keeps its bundled name, initials,
 * colour and app whatever the live catalog says.
 */
class ScooterProvider private constructor(
    val rawValue: String,
    val displayName: String,
    val shortName: String,
    /** 0xAARRGGBB. */
    val color: Long,
    val app: OperatorApp?,
    /** Whether the live catalog added it: a brand of a key the app was not built with. */
    val isLive: Boolean = false,
    /** The site of a brand without an app, which its cards' button opens. */
    val site: String? = null,
) {
    val id: String get() = rawValue

    override fun equals(other: Any?): Boolean = this === other || (other is ScooterProvider && other.rawValue == rawValue)

    override fun hashCode(): Int = rawValue.hashCode()

    override fun toString(): String = rawValue

    /**
     * The operator's app, for scooters whose feed gives no link: a link to a site's root that its app
     * claims, and its package on Google Play, whose page opens where it is not installed. Spin's site
     * is the one link no app claims.
     */
    data class OperatorApp(val link: String, val googlePlayId: String? = null)

    /** The feed or system IDs of a provider: exactly these, or any starting with one of the prefixes. */
    internal class SystemIDMatcher(val provider: ScooterProvider, val exact: List<String>, val prefixes: List<String>) {
        fun matches(normalized: String): Boolean = normalized in exact || prefixes.any { normalized.startsWith(it) }
    }

    companion object {
${entries}

        /** The providers the app was built with, in data/providers.json's order. */
        internal val bundled: List<ScooterProvider> = listOf(
${bundled}
        )

        /** The providers the app was built with that the Swiss open data names. */
        internal val bundledSwiss: List<ScooterProvider> = listOf(${swiss})

        /** The feed IDs of the providers the app was built with, the longest prefix first. */
        internal val bundledMatchers: List<SystemIDMatcher> by lazy {
            listOf(
${matchers}
            )
        }

        /** A brand the live catalog adds, of a key the app was not built with (LiveCatalog). */
        internal fun live(
            rawValue: String, displayName: String, shortName: String, color: Long, app: OperatorApp?, site: String? = null,
        ): ScooterProvider {
            require(bundled.none { it.rawValue == rawValue }) { "$rawValue is built in" }
            return ScooterProvider(rawValue, displayName, shortName, color, app, isLive = true, site = site)
        }

        /** Every provider: those the app was built with, in their order, then those the live catalog added, in its. */
        val entries: List<ScooterProvider> get() = LiveCatalog.session.providers

        /** The providers the Swiss open data names; the others run scooters only abroad. */
        val swissProviders: List<ScooterProvider> get() = LiveCatalog.session.swissProviders

        fun fromRawValue(rawValue: String): ScooterProvider? = LiveCatalog.session.provider(rawValue)

        /** The provider behind a feed or system ID such as "lime_zurich", like providerKeyForSystemId on the web. */
        fun forSystemID(systemID: String): ScooterProvider? = LiveCatalog.session.forSystemID(systemID)
    }
}
`;
}

// As the iPhone app has them: rental without its website part.
function kotlinRentalLinks() {
  const set = values => (values.length ? `setOf(${values.map(kotlinString).join(', ')})` : 'emptySet()');
  const entries = rentalProviders.map(({ key, rental }) => (
    (rental.note ? commentLines(rental.note, '    // ') : '')
    + `    ${kotlinString(key)} to ProviderPolicy(schemes = ${set(rental.schemes)}, httpsHosts = ${set(rental.hosts)}),`
  )).join('\n');

  return `// Generated by scripts/generate-provider-catalog.mjs. Do not edit directly.

package com.plhery.scootradar.core.generated

import com.plhery.scootradar.core.model.ScooterRentalLinkPolicy.ProviderPolicy

/**
 * data/providers.json's rental: the URL schemes each operator's app claims and the https hosts its links are on,
 * without what only the website takes (its website part), as the iPhone app has them.
 */
internal val rentalLinkPolicies: Map<String, ProviderPolicy> = mapOf(
${entries}
)
`;
}

const boundsList = b => [b.south, b.west, b.north, b.east];
const pauseData = p => ({ from: p.from, until: p.until, timeZone: p.timeZone });
// One entry a line, to read when a test fails.
const jsonList = items => (items.length ? `[\n${items.map(item => JSON.stringify(item)).join(',\n')}\n]` : '[]');

/** The positions among coverageAreas(regionalSystems) of the areas of bikeRentingSystems. */
function areasWithBikes() {
  const row = ({ provider, bounds }) => `${provider} ${boundsList(bounds)}`;
  const positions = new Map(coverageAreas(regionalSystems).map((area, index) => [row(area), index]));
  return [...new Set(coverageAreas(bikeRentingSystems).map(area => {
    const position = positions.get(row(area));
    // Areas are joined within a feed or a Lime market, which rents bikes or does not as a whole.
    if (position === undefined) throw new Error(`${row(area)} is no area of the catalogs`);
    return position;
  }))].sort((a, b) => a - b);
}

// Where each operator runs and the towns, as Android's catalog.json and the live catalog have them.
function coverageData() {
  const scooterTowns = scooterCities(swissAreas, regionalSystems, countries);
  return {
    // Each Swiss town's centre, box and operators, as the iPhone's SwissArea, and those of them that rent bikes there.
    swissAreas: swissAreas.map(area => ({ center: area.center, bounds: boundsList(area.bounds), providers: area.providers,
      bikes: swissBikeProviders(area) })),
    regionalSystems: coverageAreas(regionalSystems).map(area => [area.provider, ...boundsList(area.bounds)]),
    // The positions in regionalSystems of the areas whose app rents bikes there too: with bikes alone chosen only these
    // are listed, and of a Swiss town's operators its bikes (docs/bikes-beta.md, "Bikes alone").
    systemsWithBikes: areasWithBikes(),
    // The areas and the towns of bikes alone, which count with bikes chosen, as the iPhone's bikeAreas and bikeCities.
    bikeAreas: coverageAreas(bikeSystems).map(area => [area.provider, ...boundsList(area.bounds)]),
    cities: scooterTowns.map(city => ({
      id: city.id,
      name: city.name,
      countryCode: city.country,
      center: city.center,
      bounds: boundsList(city.bounds),
      ...(city.pauses ? { pauses: city.pauses.map(pauseData) } : {}),
      ...(city.feeds?.length ? { feeds: city.feeds.map(feed => ({ id: feed.id, ...(feed.pause ? { pause: pauseData(feed.pause) } : {}) })) } : {}),
    })),
    bikeCities: bikeCities(scooterTowns, bikeSystems, countries).map(city => ({
      id: city.id, name: city.name, countryCode: city.country, center: city.center, bounds: boundsList(city.bounds),
    })),
    // The towns whose every bike share closes for the season, told with bikes chosen, as the iPhone's bikeSeasons; `feeds`
    // are those of the apps that rent bikes beside their scooters there, each in a pause of its own.
    bikeSeasons: bikeSeasons(bikeSystems, bikeRentingSystems, countries).map(city => ({
      id: city.id, name: city.name, countryCode: city.country, center: city.center, bounds: boundsList(city.bounds),
      pauses: city.pauses.map(pauseData),
      ...(city.feeds.length ? { feeds: city.feeds.map(feed => ({ id: feed.id, pause: pauseData(feed.pause) })) } : {}),
    })),
  };
}

// The catalog the apps fetch from the website, from release 1.5.12, to show a brand or a town added after their
// release without an update (docs/live-catalog.md): each provider's name, initials, colour, app, feed IDs and rental
// links, and coverageData's areas and towns. A file an app of today could not read goes to /catalog/v2.json, and
// v1.json stays as it is for the apps that read it.
function liveCatalog() {
  const coverage = coverageData();
  const body = {
    schema: LIVE_CATALOG_SCHEMA,
    providers: providers.map(provider => ({
      key: provider.key,
      name: provider.name,
      initials: provider.initial,
      color: provider.color,
      ...(provider.app ? {
        app: {
          link: provider.app.link,
          appStoreId: provider.app.appStoreId,
          ...(provider.app.googlePlayId ? { googlePlayId: provider.app.googlePlayId } : {}),
        },
      } : {}),
      ...(provider.site ? { site: provider.site } : {}),
      systemIds: { exact: provider.systemIds?.exact ?? [], prefixes: provider.systemIds?.prefixes ?? [] },
      // The apps' part of rental, as their bundled policies have it: without the website's.
      ...(provider.rental ? { rental: { schemes: provider.rental.schemes, hosts: provider.rental.hosts } } : {}),
      ...(provider.switzerland ? { switzerland: true } : {}),
    })),
    // The order the feed IDs are matched in: the longest prefix first, so "bolt_hopp" before "bolt".
    matcherOrder: matcherOrder.map(provider => provider.key),
    ...coverage,
    countries: kotlinCountries(countries),
  };
  const sections = Object.entries(body).map(([key, value]) => {
    if (key === 'schema') return `${JSON.stringify(key)}: ${value}`;
    if (key === 'countries') return `${JSON.stringify(key)}: ${JSON.stringify(value, null, 1)}`;
    return `${JSON.stringify(key)}: ${Array.isArray(value) && typeof value[0] === 'object' ? jsonList(value) : JSON.stringify(value)}`;
  });
  // What the apps compare to tell a catalog they have from a new one: the hash of the rest.
  const revision = createHash('sha256').update(sections.join(',\n')).digest('hex').slice(0, 16);
  const data = `{\n${[`"revision": ${JSON.stringify(revision)}`, ...sections].join(',\n')}\n}\n`;
  JSON.parse(data);
  return data;
}

function kotlinCatalogData() {
  const bounds = boundsList;
  // The times and days were checked as the Swift catalog was written.
  const minute = value => value.split(':').map(Number).reduce((hours, minutes) => hours * 60 + minutes);
  const weekdays = ['sun', 'mon', 'tue', 'wed', 'thu', 'fri', 'sat'];
  const list = jsonList;
  const coverage = coverageData();
  const sections = {
    swissAreas: list(coverage.swissAreas),
    regionalSystems: list(coverage.regionalSystems),
    // On one line, as in the live list: positions in the rows above.
    systemsWithBikes: JSON.stringify(coverage.systemsWithBikes),
    bikeAreas: list(coverage.bikeAreas),
    cities: list(coverage.cities),
    bikeCities: list(coverage.bikeCities),
    bikeSeasons: list(coverage.bikeSeasons),
    curfews: list(curfews.map(curfew => ({
      city: curfew.city,
      timeZone: curfew.timeZone,
      nights: curfew.nights.map(({ days, dates, from, until }) => ({
        ...(days ? { evenings: days.map(day => weekdays.indexOf(day) + 1) } : {}),
        fromMinute: minute(from),
        untilMinute: minute(until),
        // The holiday evenings, which the iPhone's catalog doesn't carry yet (docs/curfew-holiday-nights.md).
        ...(dates?.length ? { dates } : {}),
      })),
      areas: curfew.areas.map(area => area.flat()),
    }))),
    ruleZones: list(ruleZones.map(zone => ({
      id: zone.id,
      authority: zone.authority,
      timeZone: zone.timeZone,
      firstDay: zone.from ?? '',
      hours: (zone.hours ?? []).map(({ from, until }) => ({ fromMinute: minute(from), untilMinute: minute(until) })),
      source: zone.source.url,
      // A street's centrelines, or an area's ring.
      ...(zone.rule === 'noRide' ? {} : { kind: zone.rule }),
      ...(zone.maxSpeedKph === undefined ? {} : { maxSpeedKph: zone.maxSpeedKph }),
      ...(zone.ring ? { ring: zone.ring.flat() } : { lines: zone.lines.map(line => line.flat()) }),
    }))),
    // The cities whose zones the app downloads, as the iPhone's CityZoneDownloads.builtIn has them, and the
    // cities whose zones are built in (builtInCities): docs/city-zone-downloads.md.
    zoneDownloads: list(builtInDownloads.map(city => ({
      id: city.id,
      place: city.place,
      authority: city.authority,
      timeZone: city.timeZone,
      source: city.source.url,
      bounds: bounds(city.bounds),
    }))),
    zoneCities: JSON.stringify(cityZones.map(city => city.id)),
    countries: JSON.stringify(kotlinCountries(countries), null, 1),
  };
  const data = `{\n${Object.entries(sections).map(([key, value]) => `${JSON.stringify(key)}: ${value}`).join(',\n')}\n}\n`;
  JSON.parse(data);
  return data;
}

// The cities' zones built in, apart from the rest of the catalog: nine tenths of its bytes, which only the map's zones
// need, from zoom 14 in. The app reads them after the rest, and its map opens without waiting for them (CityZoneData).
// Their rings are in whole millionths of a degree, which the app reads without parsing a decimal number for each of
// the 600 000 or so: a coordinate has six decimals at most, and one with a seventh stops the build rather than be
// rounded. The zones were checked as the Swift catalog was written.
function kotlinCityZonesData() {
  const microdegrees = value => {
    const micro = Math.round(value * 1e6);
    if (micro / 1e6 !== value) throw new Error(`A city zone's coordinate ${value} has more than six decimals`);
    return micro;
  };
  const zones = cityZones.flatMap(city => city.zones.map(zone => ({
    id: zone.id,
    authority: city.authority,
    timeZone: city.timeZone,
    kind: zone.kind,
    maxSpeedKph: zone.maxSpeedKph,
    source: city.source.url,
    ring: zone.ring.flat().map(microdegrees),
  })));
  // One zone a line, to read when a test fails.
  const data = zones.length ? `[\n${zones.map(zone => JSON.stringify(zone)).join(',\n')}\n]\n` : '[]\n';
  JSON.parse(data);
  return data;
}

validateCatalog();
validateCountries({ landingFirst, countries }, readCatalog, scooterCities(swissAreas, regionalSystems, countries));
// Read by src/lib/townOutlines.ts as it is; the apps have no copy.
const outlineProblem = townOutlinesProblem(readJson('data/town-outlines.json'), scooterCities(swissAreas, regionalSystems, countries));
if (outlineProblem) throw new Error(outlineProblem);
// Read by server/binbinApp.ts as it is.
const binbinProblem = binbinAreasProblem(regionalSystems, readJson('data/binbin-areas.json'));
if (binbinProblem) throw new Error(binbinProblem);
// Read by server/birdApp.ts as it is.
const birdProblem = birdAreasProblem(regionalSystems, readJson('data/bird-app-areas.json'));
if (birdProblem) throw new Error(birdProblem);
const swissProblem = swissCatalogProblem(regionalSystems, swissAreas);
if (swissProblem) throw new Error(swissProblem);
// The operators each Swiss town lists in the apps, as swissProvidersForViewport on the web: one at least, each Swiss.
const swissKeys = new Set(providers.filter(provider => provider.switzerland).map(provider => provider.key));
for (const area of swissAreas) {
  if (!area.providers?.length || !area.center?.every(Number.isFinite)) throw new Error(`${area.id}: a Swiss town needs its centre and its providers`);
  const unknown = area.providers.find(key => !swissKeys.has(key));
  if (unknown) throw new Error(`${area.id}: ${unknown} is not a Swiss provider`);
  if (new Set(area.providers).size !== area.providers.length) throw new Error(`${area.id}: a provider is listed twice`);
}
const appBikesFault = appBikesProblem(appBikes, regionalSystems, swissAreas);
if (appBikesFault) throw new Error(appBikesFault);
const bikesProblem = bikesOnlyProblem(catalogEntries, scooterCities(swissAreas, regionalSystems, countries));
if (bikesProblem) throw new Error(bikesProblem);
validateCityZones();
const cityZonesData = swiftCityZonesData();
// Written in every case: writing it checks the curfews and rule zones.
const swift = swiftCatalog() + swiftRentalLinks() + swiftCoverage() + swiftCities() + swiftCurfews() + swiftRuleZones() +
  swiftCityZones(cityZonesData) + swiftZoneDownloads(builtInDownloads) + swiftCountries(countries);
if (androidDirectory) {
  // The Android app's build never writes the website's files, but tells when the JavaScript kept for
  // a run without esbuild is out of date, as --check does.
  let kept = '';
  try {
    kept = readFileSync(limeGridPath, 'utf8');
  } catch {}
  if (esbuild && kept !== limeGrid) {
    console.error(`${limeGridPath} is out of date. Run npm run generate:providers.`);
    process.exitCode = 1;
  }
  const generated = 'com/plhery/scootradar/core/generated';
  for (const [path, contents] of [
    [`kotlin/${generated}/ProviderCatalog.kt`, kotlinCatalog()],
    [`kotlin/${generated}/RentalLinkPolicies.kt`, kotlinRentalLinks()],
    [`resources/${generated}/catalog.json`, kotlinCatalogData()],
    [`resources/${generated}/city-zones.json`, kotlinCityZonesData()],
  ]) {
    mkdirSync(dirname(resolve(androidDirectory, path)), { recursive: true });
    writeFileSync(resolve(androidDirectory, path), contents);
  }
} else {
  writeOrCheck(typescriptPath, typescriptCatalog());
  writeOrCheck(countriesPath, typescriptCountries({ landingFirst, countries }));
  writeOrCheck(catalogsPath, typescriptCatalogs(countries));
  writeOrCheck(coveredCitiesPath, typescriptCoveredCities());
  writeOrCheck(mapStartPath, typescriptMapStart(countries, scooterCities(swissAreas, regionalSystems, countries)));
  writeOrCheck(startCitiesPath, typescriptStartCities(scooterCities(swissAreas, regionalSystems, countries)));
  writeOrCheck(appBikesPath, typescriptAppBikes());
  writeOrCheck(datedZonesPath, typescriptDatedZones(downloadCityZones));
  writeOrCheck(swiftPath, swift);
  writeOrCheck(swiftCityZonesPath, cityZonesData.data.toString());
  writeOrCheck(limeGridPath, limeGrid);
  writeOrCheck(liveCatalogPath, liveCatalog());
  writeZoneDownloads();
}
