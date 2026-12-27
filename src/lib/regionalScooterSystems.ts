import { CATALOG_SYSTEMS } from '@/generated/countryCatalogs';
import { COUNTRY_NAMES, COUNTRY_REGIONS, COUNTRY_SEARCH_WORDS, COUNTRY_SOURCES, type CatalogCountry } from '@/generated/countries';
import type { ProviderKey } from '@/generated/providers';
import { limeGridGroups, rydeGridGroups, type LimeMapGrid, type LimeMarketTown } from '@/lib/limeGrid';
import { searchText, searchWords } from '@/lib/searchText';
import type { SeasonalPause } from '@/lib/seasonalPauses';
import type { MapBounds } from '@/lib/types';
import swissAreas from '../../data/swiss-scooter-areas.json';
import townCentres from '../../data/town-centres.json';

// The countries, their catalogs and their sources come from data/countries.json:
// scripts/generate-provider-catalog.mjs writes src/generated/countries.ts.
export type ScooterCountry = CatalogCountry;
export { COUNTRY_SOURCES };
export type RegionalSource = typeof COUNTRY_SOURCES[ScooterCountry];
const COUNTRY_ALIASES = Object.fromEntries((Object.keys(COUNTRY_SOURCES) as ScooterCountry[])
  .map(country => [country, COUNTRY_SEARCH_WORDS[country]])) as Record<ScooterCountry, readonly string[]>;

export interface ScooterServiceArea {
  city: string;
  center: [number, number];
  bounds: MapBounds;
  aliases?: string[];
  /**
   * The state or province, "OR", in the countries that list theirs in data/countries.json, where
   * it is required. Set on a system, it is that of each of its areas that sets none.
   */
  region?: string;
  /**
   * The part of the year the area has no scooters, as Montréal each winter; see
   * seasonalPauses.ts. Set on a system, it is that of each of its areas that sets none.
   */
  seasonal?: SeasonalPause;
  /**
   * The IANA time zone of the town, "America/Chicago", by its name today: required in North
   * America, where it spans several. The feeds' own, US/Central or a wrong one, are never read.
   * Set on a system, it is that of each of its areas that sets none.
   */
  timeZone?: string;
}
export interface RegionalScooterSystem extends ScooterServiceArea {
  id: string;
  country: ScooterCountry;
  provider: ProviderKey;
  discoveryUrl: string;
  /** Anonymous app map region, collected over HTTP/2 by the Node cache instead of GBFS. */
  dottAppRegion?: string;
  /** Rider app region, read by the Node cache using its private Voi session. */
  voiAppZone?: string;
  /** RideMovi's reviewed operating area, swept through its private rider session by the Node cache. */
  ridemoviAppArea?: string;
  /** Official Ryde rider-map market, collected by the authenticated Mac producer. */
  rydeAppArea?: string;
  rydeMapGrid?: LimeMapGrid;
  rydeMapTiles?: MapBounds[];
  /** Bounded scooter viewports, collected completely using the cache's private Lime session. */
  limeAppMap?: true;
  /** ATOM rider-map account, whose app identifiers and rider token are private to the Node cache. */
  atomAppAccount?: string;
  /** Verified full-account reply, collected once across the system's published service areas. */
  atomAppFullMap?: true;
  /** LUUP's reviewed rider-map city ids; station counts are collected by the Node cache. */
  luupAppCities?: string[];
  /** Go Jet's signed-out scooter map, signed privately by the Node cache. */
  jetAppMap?: true;
  /** JET's separate authenticated rider map; the reviewed city id is kept for provenance. */
  jetRiderAppCity?: string;
  /** Whoosh rider-map region; the Node cache covers its enabled ride polygons with bounded views. */
  whooshAppRegion?: string;
  /** Publisher service-zone outlines, Google encoded polylines at precision 5. */
  limeServiceAreas?: string[];
  /** Local views assigned to this independently refreshed part of the service area. */
  limeMapTiles?: MapBounds[];
  /** A catalog's Lime market, whose refresh groups are the systems here (limeGrid.ts). */
  limeMapGrid?: LimeMapGrid;
  /** The other towns a catalog's Lime market takes in, each counted on its own (limeGrid.ts). */
  towns?: LimeMarketTown[];
  limeAppRegion?: string;
  /**
   * BinBin's guest map: the id of its service area in data/binbin-areas.json, which the Node cache
   * sweeps ten nearest scooters at a time.
   */
  binbinAppArea?: string;
  /**
   * Bird's rider map: the id of an operating area in data/bird-app-areas.json, which the Node cache
   * sweeps 250 nearest vehicles at a time with a rider's session, keeping the system's own brand.
   */
  birdAppArea?: string;
  /**
   * Bird operating areas of data/bird-app-areas.json whose scooters a public Bird feed leaves out,
   * within `withinM` of the system's centre: the Node cache sweeps that part of them now and then
   * and adds to the feed those the feed does not list (server/birdSupplement.ts).
   */
  birdAppSupplement?: { areas: string[]; withinM: number };
  /** Beam rider-map city id, of Beam's scooters or of Neuron's, collected in bounded H3 cells by the Node cache. */
  beamAppCity?: number;
  /** Reviewed disjoint operating envelopes, to avoid querying empty gaps between campuses. */
  beamAppAreas?: MapBounds[];
  /** GCOO's open app map, read box by box by the Node cache. */
  gcooAppMap?: true;
  /** Kickgoing's open app map, which also shows Xingxing's scooters, read point by point by the Node cache. */
  kickgoingAppMap?: true;
  /** Swing's app map, read by the Node cache with the app's one-time code. */
  swingAppMap?: true;
  /** Alpaca's open app map, read point by point where its clusters say vehicles stand, by the Node cache. */
  alpacaAppMap?: true;
  /**
   * DART's app map, which lists the whole fleet in one reply: the Node cache reads it once a round,
   * without the phone sign-in the app asks for, and keeps the scooters in the system's areas, its towns.
   */
  dartAppMap?: true;
  /**
   * Bolt's rider-app market id, its operating areas' city_id: the Node cache reads the market whole
   * with its private Bolt session, in one request from the system's centre.
   */
  boltAppCity?: string;
  /** The market's scooter search categories; one must answer, or the centre landed in another market. */
  boltAppCategories?: string[];
  /** Published subregions of a shared feed; fetched once, routed per city. */
  areas?: ScooterServiceArea[];
  /**
   * The operator whose feed this is, when it is not the provider's own, as Pony's
   * feed was for Naolib Micromob's scooters in Nantes until 25 October 2026. Its prices
   * are that operator's, so none is shown, and the provider's link policy drops its links.
   */
  feedOperator?: ProviderKey;
  /**
   * Every station of the feed is a parking station where rides must end, though the feed says
   * neither: Vancouver makes riders end at the city's e-scooter stations, and Lime lists them as
   * plain stations, with no geofencing. Bolt's Liverpool bays flag no `station_parking`: its feed
   * forbids ending a ride (`global_rules`) but in each bay's own zone, its slow zones and three others.
   */
  stationParking?: boolean;
  /**
   * The feed lists no station, but its small zones are the places where a ride ends: its `global_rules` forbid ending
   * one anywhere else (parkingZoneLocations in parking.ts). Hoppy's towns: on 24 December 2026, 3,361 of 3,635 scooters
   * stood within 30 m of the middle of one. Not for every such feed: Moin's in Rostock has one of them 14 km wide.
   */
  parkingZones?: boolean;
  /**
   * Stations of the feed that are its operator's tests, not places to park, left off the map:
   * Ryde's three in Larvik are "rush", "åpne" and "BPZ - få opp en blir parking her" ("get one
   * up, it will be parking here"), a few metres across, where its other towns' stations name a
   * place (1 Nov 2026). Asker's "åpne", made with Larvik's, stands on a football pitch. Of a docked bike
   * share, its test docks, its workshop's and its second copies, whose bikes are left out with them: "PBSC-TEST" in
   * Monaco, "BORNE ATELIER LUX" in Luxembourg, "Polo Tecnológico" given twice in Rosario (23 December 2026).
   */
  testStations?: string[];
  /**
   * Scooters also wait docked at the feed's stations, which its station status counts by type
   * and its vehicle status does not list: Divvy docks Lyft's scooters in Chicago. Each is shown at
   * its station, with no charge or range.
   */
  stationScooters?: boolean;
  /**
   * The feed docks its bikes at stations, which the map draws with their bikes counted (docs/bikes-beta.md,
   * "Stations"): Pony's virtual bays, Beryl's, Lime's parking spots where most of its bikes stand docked, as in Paris and
   * Lille. Its bikes docked at a station are shown on its sign; elsewhere a docked bike is shown as a free one.
   */
  bikeStations?: true;
  /**
   * A bike the feed lists at no station is not to rent: HSL's city bikes are rented and returned at a station alone, and
   * its feed lists the bikes in its depot, 405 at one point on 15 December 2026, with no station. Those are left out.
   */
  stationedBikesOnly?: true;
  /**
   * The feed is a docked bike share's, whose station status counts the bikes docked at each station and whose vehicle
   * status, if it has one, lists none of them, as Citi Bike's and Vélib's (src/lib/dockedBikes.ts): each is a bike at
   * its station, counted on its sign, which the map draws as bikeStations'. Its stations are its data: a feed whose
   * stations fail fails.
   */
  dockedBikes?: true;
  /**
   * The docked share's vehicle status lists, one by one and at no station, the bikes its stations count, so its stations
   * alone are read: carvelo's 65 bikes to rent stood on the points of its 46 open stations on 23 December 2026.
   */
  listsDockedBikes?: true;
  /**
   * The feed's file stands still for hours at a time, its time and its bikes alike, and comes back by itself:
   * Pick-e-Bike's in Basel, on 23 December 2026 from 03:49 to 04:54 UTC, 05:10 to 05:56, 07:25 to 08:27 and 08:27 to
   * 10:28, and for 7 hours that evening. Meanwhile its bikes stand faded where it last listed them, with the time they
   * were seen, for up to 8 hours (STANDS_STILL_MAX_AGE_MS), in no total, and the feed has not failed (standsStill in
   * scooterSnapshots.ts).
   */
  standsStill?: true;
  /**
   * How long its status is kept before it is asked for again, over the 30 seconds of the others: WhiteBikes, whose
   * software gives its bikes for 60, and esel.ac are volunteers' own servers.
   */
  statusSeconds?: number;
  /**
   * The docked share's feed names no type and its operator rents e-bikes alone, so its bikes are e-bikes: docomo's
   * (NOLL) in Japan, 21,749 on 21 December 2026.
   */
  untypedEbikes?: true;
  /**
   * The bikes a docked share's vehicle status lists have no type, as in GBFS 1.0, and are those locked away from its
   * stations, as Hamilton Bike Share's: they are pedal bikes. Without this an untyped vehicle is not shown.
   */
  untypedFreeBikes?: true;
  /**
   * Every bike of the feed has a motor, though its types call them human: LastenVelo Freiburg's cargo bikes ("alle sind
   * motorisiert", its site, 23 December 2026), one type of which is even named "4-rädrig - mit Motor".
   */
  motorisedBikes?: true;
  /**
   * The free docks its stations give are all their docks, those with a bike in them too: Vélo Tanlib's in Niort, whose
   * La Brèche gave 26 with 18 bikes in them, where its own map had 9 free (23 December 2026), and Blue-bike's in Belgium,
   * whose 338 stations each gave their capacity (24 December 2026). The bikes at a station are taken off them.
   */
  docksHoldBikes?: true;
  /**
   * The docked share is read from TfL's open BikePoint API, its discoveryUrl (https://api.tfl.gov.uk/BikePoint), and not
   * from a GBFS discovery: Santander Cycles in London, which has no GBFS feed (src/lib/tflBikePoint.ts). One request a
   * collection lists every docking station with its bikes, e-bikes and empty docks, read as a docked share's station
   * feeds (dockedBikes, which the entry has too).
   */
  tflBikePoint?: true;
  /**
   * The docked share is read from the PubliBike app's station list, its discoveryUrl
   * (https://velospot.info/customer/public/api/pbvsng/stations), and not from a GBFS discovery: PubliBike's station bikes,
   * Velospot's among them, in Switzerland, whose open data has them only late (src/lib/velospotStations.ts). One request a
   * collection lists every station with its bikes and e-bikes, the list whose e-scooters the 'publibike-stations' feed
   * reads, read as a docked share's station feeds (dockedBikes, which the entry has too). The one catalog entry of bikes
   * alone Switzerland has: its towns are its areas, or towns of bikes alone (bikesOnlyProblem in scripts/country-catalog.mjs).
   */
  velospotStations?: true;
  /**
   * The docked share is read from Urban Sharing's rider API, its discoveryUrl
   * (https://rider.api.urbansharing.com/systems/<system>/dock-groups), and not from a GBFS discovery: Malmö by bike, which
   * has none (src/lib/urbanSharingDockGroups.ts). One request a collection lists every station with its bikes by category
   * and empty docks, read as a docked share's station feeds (dockedBikes, which the entry has too).
   */
  urbanSharingDockGroups?: true;
  /**
   * The docked share is read from Bordeaux Métropole's open dataset of its stations, its discoveryUrl (ci_vcub_p's JSON
   * export), and not from a GBFS discovery: Le Vélo par TBM, whose GBFS asks for a key (src/lib/bordeauxVcub.ts). One
   * request a collection lists every station with its bikes, e-bikes and empty docks, read as a docked share's station
   * feeds (dockedBikes, which the entry has too).
   */
  bordeauxVcub?: true;
  /**
   * The docked share is read from Hamburg's open data, its discoveryUrl (the Urban Data Hub's SensorThings API), and not
   * from a GBFS discovery: StadtRAD Hamburg, whose GBFS asks for a key of Deutsche Bahn's (src/lib/stadtradStations.ts).
   * One request a collection lists every station with its bikes and electric cargo bikes, read as a docked share's station
   * feeds (dockedBikes, which the entry has too).
   */
  stadtradStations?: true;
  /**
   * The bikes are read from CROW's open list of every shared vehicle in the Netherlands, the discoveryUrl
   * (https://api.datadeelmobiliteit.nl/vehicles), and not from a GBFS discovery: Lime's, Dott's, Voi's and Bolt's e-bikes
   * there, for which none of them has a public feed (src/lib/crowVehicles.ts). The entry's provider says whose rows are
   * its own. One request lists every operator's, so the four entries are collected together.
   */
  crowVehicles?: true;
  /**
   * The docked share is read first from NS's own list of OV-fiets' locations, with the cache's key (NS_API_KEY;
   * src/lib/nsOvFiets.ts), and from its discoveryUrl, openOV's GBFS copy of NS's data, while NS lists none, can't be read,
   * or there is no key, as on the website. One request a minute at most lists every location with its bikes.
   */
  nsOvFiets?: true;
  /**
   * Where the discovery's feeds may be, when not under the discovery's own directory: Nantes
   * Métropole's Naolib feed lists them on another host of Ecovelo's, its vehicle types at the root.
   */
  feedBaseUrl?: string;
  /**
   * The feed lists bikes alone, as Lyft's Bay Wheels in San Francisco, or Lime's or Voi's rider map in a region of
   * their e-bikes alone, Barcelona's and Dresden's, in towns the catalog has for their scooters or towns of bikes alone
   * (bikesOnlyProblem in scripts/country-catalog.mjs): the Node cache keeps its bikes and no scooter, which the map shows
   * only to a rider asking for bikes (docs/bikes-beta.md). It is in
   * none of the scooter lists: the towns, their coverage, providers and health, the apps' catalogs,
   * parking and zones, curfews and pauses, and the alert on an empty feed.
   */
  bikesOnly?: true;
}

/** The directory every feed of a system's discovery must be under: its own, unless the catalog names another. */
export const feedBase = (system: Pick<RegionalScooterSystem, 'discoveryUrl' | 'feedBaseUrl'>) =>
  new URL(system.feedBaseUrl ?? '.', system.discoveryUrl).toString();

// Reviewed service regions and endpoints, never an unvalidated runtime registry download.
const CATALOG_ENTRIES = (CATALOG_SYSTEMS as RegionalScooterSystem[]).flatMap(limeGridGroups).flatMap(rydeGridGroups);
export const REGIONAL_SCOOTER_SYSTEMS = CATALOG_ENTRIES.filter(system => !system.bikesOnly);
/** The systems whose feeds list bikes alone (bikesOnly), collected for their bikes by the Node cache. */
export const REGIONAL_BIKE_SYSTEMS = CATALOG_ENTRIES.filter(system => system.bikesOnly);

export function isAppMapSystem(system: RegionalScooterSystem) {
  return Boolean(system.dottAppRegion || system.voiAppZone || system.limeAppMap || system.atomAppAccount || system.luupAppCities ||
    system.jetAppMap || system.jetRiderAppCity || system.whooshAppRegion || system.binbinAppArea || system.birdAppArea || system.beamAppCity || system.gcooAppMap || system.kickgoingAppMap ||
    system.swingAppMap || system.alpacaAppMap || system.dartAppMap || system.boltAppCity || system.ridemoviAppArea || system.rydeAppArea);
}

export function serviceAreas(system: RegionalScooterSystem): ScooterServiceArea[] {
  return system.areas ?? [system];
}
export function regionalSource(system: RegionalScooterSystem) { return COUNTRY_SOURCES[system.country]; }
// A set, as /health and the metrics ask it of each of 8,074 feeds: a list of the sources made for each was an
// eighth of what the cache allocated on 5 December 2026.
const REGIONAL_SOURCES: ReadonlySet<string> = new Set(Object.values(COUNTRY_SOURCES));
export function isRegionalSource(source: string): source is RegionalSource {
  return REGIONAL_SOURCES.has(source);
}

// Lime's e-bikes in Barcelona and Voi's in Dresden are app maps' too, of bikes alone (bikesOnly).
const APP_MAP_FEEDS = new Set(CATALOG_ENTRIES.filter(isAppMapSystem).map(system => `${regionalSource(system)}:${system.id}`));
/** Whether the feed is an operator's app map, read in views as its app does (DATA_SOURCES.md). */
export const isAppMapFeed = (feed: { id: string }) => APP_MAP_FEEDS.has(feed.id) ||
  isRydeGroupFeed(feed);
/** A native Ryde refresh group, sharing one account-wide Mac worker. */
export const isRydeGroupFeed = (feed: { id: string }) =>
  /^(norway|sweden|finland|germany):ryde_app_[a-z0-9_-]+$/.test(feed.id);
const LIME_GROUP_FEEDS = new Set(CATALOG_ENTRIES.filter(system => system.limeMapTiles).map(system => `${regionalSource(system)}:${system.id}`));
/** Whether the feed is one of the refresh groups of a Lime market's grid (limeGridGroups). */
export const isLimeGroupFeed = (feed: { id: string }) => LIME_GROUP_FEEDS.has(feed.id);
const BIKE_FEEDS = new Set(REGIONAL_BIKE_SYSTEMS.map(system => `${regionalSource(system)}:${system.id}`));
/** Whether the feed lists bikes alone (bikesOnly): it counts for none of the scooters' towns, health or alerts. */
export const isBikesOnlyFeed = (feed: { id: string }) => BIKE_FEEDS.has(feed.id);
/**
 * Whether the feed collects parking: a regional one, but no app map's, as they have none (server/scooter-cache.ts),
 * nor a bike feed's, whose stations are its bikes' and not where a scooter's ride ends.
 */
export function collectsParking(feed: { id: string; source: string }) {
  return isRegionalSource(feed.source) && !isAppMapFeed(feed) && !isBikesOnlyFeed(feed);
}

// Switzerland's towns are the areas of its open data; its catalog's app maps count in them.
const SWISS_AREA_IDS = new Map(swissAreas.map(area => [area.city, area.id]));

/**
 * The id of the city a system's service area is in: "no:Oslo", or, where the country has
 * regions, "us:or:Portland", so that Portland, Maine is another city. A Swiss one is its
 * town's area, "ch:kloten" (swissCatalogProblem in scripts/country-catalog.mjs).
 */
export function regionalCityId(system: RegionalScooterSystem, area: ScooterServiceArea) {
  if (system.country === 'CH') return SWISS_AREA_IDS.get(area.city) ?? `ch:${area.city}`;
  const region = area.region ?? system.region;
  return region
    ? `${system.country.toLowerCase()}:${region.toLowerCase()}:${area.city}`
    : `${system.country.toLowerCase()}:${area.city}`;
}

export type RegionalScooterCity = Omit<ScooterServiceArea, 'seasonal' | 'timeZone'> & {
  id: string;
  country: ScooterCountry;
  /**
   * The seasonal pauses of the city's service areas, each once, when every one of them has
   * one: the city has no scooters while all of them hold.
   */
  pauses?: SeasonalPause[];
};

/**
 * One entry per city, its bounds enclosing every operator's envelope, so overview health
 * includes every operator. Its name is the one riders see, "Portland, OR" where the country's
 * names say the region; the town's own name is then one of its aliases. Its centre, where the map
 * opens it, is its first area's, or that of data/town-centres.json where the area's is not the town's.
 */
export function mergeCities(systems: readonly RegionalScooterSystem[], regions: typeof COUNTRY_REGIONS = COUNTRY_REGIONS,
  centres: Record<string, number[]> = townCentres.centres) {
  // Each city's object is made once, at the end, and not at each of the 17,000 areas, most of them views of a Lime
  // market: the website's Worker does this at each of its starts, and the map page on the reader's phone.
  const cities = new Map<string, { area: ScooterServiceArea; country: ScooterCountry; name: string; region?: string;
    pauses?: SeasonalPause[]; center: [number, number]; aliases: Set<string>; bounds: MapBounds }>();
  for (const system of systems) {
    for (const area of serviceAreas(system)) {
      const id = regionalCityId(system, area);
      const region = area.region ?? system.region;
      const name = region && regions[system.country]?.showInCityNames ? `${area.city}, ${region}` : area.city;
      const pause = area.seasonal ?? system.seasonal;
      let city = cities.get(id);
      if (!city) {
        city = { area, country: system.country, name, region, pauses: pause && [pause],
          center: area.center, aliases: new Set(), bounds: area.bounds };
        cities.set(id, city);
      } else {
        // One area without a pause has scooters all year, and so has the city.
        if (!pause) city.pauses = undefined;
        else if (city.pauses && !city.pauses.some(other =>
          other.from === pause.from && other.until === pause.until && other.timeZone === pause.timeZone)) city.pauses.push(pause);
        const { bounds } = city;
        if (area.bounds.south < bounds.south || area.bounds.west < bounds.west || area.bounds.north > bounds.north || area.bounds.east > bounds.east) {
          city.bounds = {
            south: Math.min(bounds.south, area.bounds.south), west: Math.min(bounds.west, area.bounds.west),
            north: Math.max(bounds.north, area.bounds.north), east: Math.max(bounds.east, area.bounds.east),
          };
        }
        Object.assign(city, { area, country: system.country, name, region });
      }
      for (const alias of area.aliases ?? []) city.aliases.add(alias);
      if (name !== area.city) city.aliases.add(area.city);
    }
  }
  return Array.from(cities, ([id, { area, country, name, region, pauses, center, aliases, bounds }]): RegionalScooterCity => {
    const place: ScooterServiceArea = { ...area };
    delete place.seasonal;
    delete place.timeZone;
    return { ...place, id, city: name, country, ...(region ? { region } : {}), ...(pauses ? { pauses } : {}),
      center: (centres[id] as [number, number] | undefined) ?? center, aliases: [...aliases], bounds };
  });
}
// Switzerland's towns are its areas, SWISS_SCOOTER_AREAS in feedCoverage.ts, and not the catalog's.
export const REGIONAL_SCOOTER_CITIES = mergeCities(REGIONAL_SCOOTER_SYSTEMS.filter(system => system.country !== 'CH'));
// The scooter towns, Switzerland's areas among them, which a town of bikes alone is none of.
const SCOOTER_TOWNS: ReadonlyMap<string, { id: string; bounds: MapBounds }> =
  new Map([...swissAreas, ...REGIONAL_SCOOTER_CITIES].map(town => [town.id, town]));
/** Every town the areas of the bike systems name, those with scooters too, as Vilnius: its bounds and pauses are its bikes'. */
export const BIKE_AREA_TOWNS = mergeCities(REGIONAL_BIKE_SYSTEMS);
/**
 * The towns of bikes alone: those the areas of the bike systems (bikesOnly) name and no scooter system does, as
 * Paris, where Dott and Voi have e-bikes and no scooter (bikesOnlyProblem in scripts/country-catalog.mjs). They
 * answer and count a rider asking for bikes, and are found by the website's search whatever is chosen, but are in
 * none of the scooter lists: COVERED_CITIES, the start city and the landing pages. The apps' generated catalogs carry
 * them apart from release 1.5.5 (bikeCities), found by any search (docs/bikes-catalog-plan.md). A town
 * that gets scooters is theirs. Switzerland's are PubliBike's station bikes' (velospotStations), as Fribourg: those
 * in or beside one of its areas are that area's, by its name.
 */
export const REGIONAL_BIKE_CITIES: RegionalScooterCity[] = BIKE_AREA_TOWNS.filter(city => !SCOOTER_TOWNS.has(city.id));
/**
 * The bounds of a scooter town for its bikes, where its bike areas reach past its scooters' bounds, as Lime's e-bike
 * zones around London's scooter zone (bikesOnlyProblem in scripts/country-catalog.mjs): a bike there counts in the town
 * (cityOverviewSteps), and a request for bikes there is answered (BIKE_COVERAGE, from the areas themselves). The
 * apps from release 1.5.5 have the areas themselves (their bikeAreas), and their towns' boxes stay the scooters'
 * (docs/bikes-catalog-plan.md).
 */
export const SCOOTER_TOWN_BIKE_BOUNDS: ReadonlyMap<string, MapBounds> = new Map(BIKE_AREA_TOWNS.flatMap(bikes => {
  // A Swiss area's PubliBike stations reach past it too, as Sion's to Ardon and Vétroz.
  const town = SCOOTER_TOWNS.get(bikes.id);
  if (!town) return [];
  const bounds = { south: Math.min(town.bounds.south, bikes.bounds.south), west: Math.min(town.bounds.west, bikes.bounds.west),
    north: Math.max(town.bounds.north, bikes.bounds.north), east: Math.max(town.bounds.east, bikes.bounds.east) };
  const past = bounds.south < town.bounds.south || bounds.west < town.bounds.west || bounds.north > town.bounds.north || bounds.east > town.bounds.east;
  return past ? [[town.id, bounds] as const] : [];
}));

/** The country whose search words a query ends with, the longest such words, and the words before them: "Lindau Deutschland", "Portland United States". */
function countryAtEnd(words: readonly string[]): { country?: ScooterCountry; cityWords: readonly string[] } {
  let found: { country?: ScooterCountry; cityWords: readonly string[] } = { cityWords: words };
  for (const [country, aliases] of Object.entries(COUNTRY_ALIASES) as [ScooterCountry, readonly string[]][]) {
    for (const alias of aliases) {
      const aliasWords = alias.split(' ');
      const cityWords = words.slice(0, -aliasWords.length);
      if (aliasWords.length < words.length && cityWords.length < found.cityWords.length &&
        aliasWords.every((word, index) => words[cityWords.length + index] === word)) found = { country, cityWords };
    }
  }
  return found;
}

/** Local city navigation stays available without a geocoding network request. */
export function searchRegionalScooterCities(query: string, countries?: ScooterCountry[]) {
  const { country, cityWords } = countryAtEnd(searchWords(query));
  if (cityWords.join('').length < 2) return [];
  const byOwnName = (city: RegionalScooterCity) =>
    cityWords.every(word => searchWords(city.city).some(part => part.startsWith(word)));
  return REGIONAL_SCOOTER_CITIES.filter(city => (!countries || countries.includes(city.country)) &&
    (!country || country === city.country) && [city.city, ...(city.aliases ?? [])].some(name =>
      cityWords.every(word => searchWords(name).some(part => part.startsWith(word)))))
    // Typed in full first, then found by its own name rather than only by another, then by name.
    .sort((a, b) => Number(searchText(b.city) === cityWords.join(' ')) - Number(searchText(a.city) === cityWords.join(' ')) ||
      Number(byOwnName(b)) - Number(byOwnName(a)) || a.city.localeCompare(b.city))
    .slice(0, 5).map(city => ({ lat: city.center[0], lng: city.center[1],
      display_name: `${city.city}, ${COUNTRY_NAMES[city.country].en}` }));
}
