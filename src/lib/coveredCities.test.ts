import { readdirSync, readFileSync } from 'node:fs';
import { COUNTRY_CODES } from '@/generated/countries';
import { SWISS_PROVIDER_KEYS } from '@/generated/providers';
import { describe, expect, it } from 'vitest';
import { BIKE_CATALOG_CITIES, CATALOG_CITIES, isPointCovered, providersForViewport } from '@/lib/catalogCoverage';
import {
  COVERED_CITIES, COVERED_CITY_TOTAL, COVERED_COUNTRY_TOTAL, COVERED_PROVIDER_TOTAL,
} from '@/lib/coveredCities';
import { SWISS_SCOOTER_AREAS } from '@/lib/feedCoverage';
import { boundsContainPoint } from '@/lib/geo';
import { nearestCities } from '@/lib/nearestCities';
import {
  BIKE_AREA_TOWNS, REGIONAL_BIKE_SYSTEMS, REGIONAL_SCOOTER_CITIES, REGIONAL_SCOOTER_SYSTEMS, regionalCityId, regionalSource, serviceAreas,
} from '@/lib/regionalScooterSystems';
import { activeBikePause } from '@/lib/seasonalPauses';

const PARADEPLATZ: [number, number] = [47.369, 8.539];
const LUNGERN: [number, number] = [46.7741, 8.1558];
const LAUSANNE: [number, number] = [46.5197, 6.6323];

const boundsOf = (id: string) => CATALOG_CITIES.find(city => city.id === id)!.bounds;

function viewportAround([lat, lng]: [number, number]) {
  return { south: lat - 0.001, west: lng - 0.001, north: lat + 0.001, east: lng + 0.001 };
}

describe('covered cities', () => {
  it('lists the Swiss areas, then every regional city once', () => {
    expect(COVERED_CITIES).toHaveLength(SWISS_SCOOTER_AREAS.length + REGIONAL_SCOOTER_CITIES.length);
    expect(new Set(COVERED_CITIES.map(city => city.id)).size).toBe(COVERED_CITIES.length);
    expect(COVERED_CITIES.slice(0, SWISS_SCOOTER_AREAS.length).every(city => city.country === 'CH')).toBe(true);
    // Every country of data/countries.json has cities but the Netherlands, Luxembourg, Argentina and Monaco, whose
    // towns have bikes alone (OV-fiets', vel'OH!'s, Ecobici's and MonaBike's), and no city is elsewhere.
    expect(new Set(COVERED_CITIES.map(city => city.country))).toEqual(new Set(COUNTRY_CODES.filter(code => !['NL', 'LU', 'AR', 'MC'].includes(code))));
    expect(COUNTRY_CODES).toEqual(expect.arrayContaining(['CH', 'FR', 'DE', 'IT', 'BE', 'NO', 'GB', 'PT', 'ES', 'IS', 'SE', 'LV', 'PL', 'HU', 'GR', 'CY', 'FI', 'HR', 'UA']));
    expect(COVERED_CITIES).toEqual(expect.arrayContaining([
      {
        id: 'ch:zurich',
        city: 'Zürich',
        country: 'CH',
        center: [47.3769, 8.5417],
      },
      expect.objectContaining({ id: 'fr:Lyon', city: 'Lyon', country: 'FR', center: [45.7578, 4.832] }),
      expect.objectContaining({ id: 'de:München', city: 'München', country: 'DE' }),
      expect.objectContaining({ id: 'it:Roma', city: 'Roma', country: 'IT' }),
    ]));
  });

  it('is the catalogs\' list, as their generator writes it so that the map page starts without them', () => {
    expect(COVERED_CITIES).toEqual(CATALOG_CITIES.map(({ id, city, country, center }) => ({ id, city, country, center })));
    expect(boundsOf('ch:zurich')).toEqual({ south: 47.27, west: 8.34, north: 47.49, east: 8.73 });
  });

  it('gives a city with several operators one entry enclosing all of them', () => {
    expect(COVERED_CITIES.filter(city => city.city === 'Bordeaux')).toHaveLength(1);
    // Dott reaches further south, north and east than Pony, Pony further west.
    expect(boundsOf('fr:Bordeaux')).toEqual({ south: 44.7393, west: -0.7866, north: 44.9989, east: -0.3947 });
  });

  it('keeps every city centre inside its own bounds and inside coverage', () => {
    for (const city of COVERED_CITIES) {
      expect(boundsContainPoint(boundsOf(city.id), ...city.center), city.id).toBe(true);
      expect(isPointCovered(...city.center), city.id).toBe(true);
    }
  });

  it.each<[place: string, point: [number, number], covered: boolean]>([
    ['Zürich Paradeplatz', PARADEPLATZ, true],
    ['Marseille', [43.2965, 5.3698], true],
    ['Berlin', [52.52, 13.405], true],
    ['Roma', [41.9028, 12.4964], true],
    ['Lungern', LUNGERN, false],
    ['Lausanne', LAUSANNE, false],
    ['Paris', [48.8566, 2.3522], false],
    // Washington's boxes stop at the Potomac (docs/american-scooter-feeds.md); Alexandria has GCOO's own.
    ['the White House', [38.8977, -77.0365], true],
    ['Hains Point, Washington', [38.8558, -77.0213], true],
    ['Old Town Alexandria, Virginia', [38.8048, -77.0469], true],
    ['the Alexandria waterfront', [38.8046, -77.0395], true],
    ['National Harbor, Maryland', [38.7826, -77.017], false],
    ['the Atlantic', [0, -30], false],
  ])('knows whether %s has scooter data', (_place, point, covered) => {
    expect(isPointCovered(...point)).toBe(covered);
    // "No data" in search must agree with what the map offers once you get there.
    expect(providersForViewport(viewportAround(point)).length > 0).toBe(covered);
  });

  it('follows operator envelopes rather than the merged city box', () => {
    // North-east corner of the Freiburg box: north of Zeus's area and east of Yoio's.
    const corner: [number, number] = [48.06, 7.925];
    expect(boundsContainPoint(boundsOf('de:Freiburg im Breisgau'), ...corner)).toBe(true);
    expect(isPointCovered(...corner)).toBe(false);
    expect(providersForViewport(viewportAround(corner))).toEqual([]);
  });
});

describe('nearest covered cities', () => {
  it('returns the closest cities first with their distance in metres', () => {
    const nearest = nearestCities(COVERED_CITIES, LUNGERN, 3);

    expect(nearest.map(city => [city.city, city.country])).toEqual([['Bern', 'CH'], ['Wädenswil', 'CH'], ['Zürich', 'CH']]);
    expect(nearest[0]).toEqual({
      id: 'ch:bern',
      city: 'Bern',
      country: 'CH',
      center: [46.948, 7.4474],
      distanceM: expect.closeTo(57_227, 0),
    });
    expect(Math.round(nearest[1].distanceM / 1000)).toBe(64);
  });

  it('crosses borders and starts with the city you are in', () => {
    expect(nearestCities(COVERED_CITIES, LAUSANNE, 6).map(city => city.city))
      .toEqual(['Sion', 'Bern', 'Biel/Bienne', 'Tignes', 'Basel', 'Bourgoin-Jallieu']);
    expect(nearestCities(COVERED_CITIES, [47.3769, 8.5417], 1)).toEqual([
      expect.objectContaining({ city: 'Zürich', distanceM: 0 }),
    ]);
  });

  it('never returns more than asked for, or more than there are', () => {
    expect(nearestCities(COVERED_CITIES, LUNGERN, 0)).toEqual([]);
    expect(nearestCities(COVERED_CITIES, LUNGERN, -2)).toEqual([]);
    const all = nearestCities(COVERED_CITIES, LUNGERN, 10_000);
    expect(all).toHaveLength(COVERED_CITIES.length);
    expect(all.every((city, index) => index === 0 || all[index - 1].distanceM <= city.distanceM)).toBe(true);
  });
});

describe('the count of covered cities and countries', () => {
  // Read from the catalogs themselves, so a catalog the app does not read, or a
  // town it drops, changes one count and not the other.
  function fromCatalogs() {
    const swissAreas: { id: string; city: string }[] = JSON.parse(readFileSync('data/swiss-scooter-areas.json', 'utf8'));
    const cities = new Set<string>(swissAreas.map(({ id }) => id));
    const countries = new Set(['CH']);
    // A catalog data/countries.json does not list counts as a country of its own.
    const listed = new Map((JSON.parse(readFileSync('data/countries.json', 'utf8')).countries as { code: string; catalog?: string }[])
      .map(({ code, catalog }) => [catalog, code]));
    for (const file of readdirSync('data').filter(name => name.endsWith('-scooter-feeds.json'))) {
      for (const system of JSON.parse(readFileSync(`data/${file}`, 'utf8')).systems) {
        // A feed of bikes alone adds no town of the scooters: its towns are theirs, or of bikes alone, as Paris.
        if (system.bikesOnly) continue;
        const country: string = listed.get(`data/${file}`) ?? `unlisted ${file}`;
        countries.add(country);
        // A Lime market's other towns count too, as Garden City in Boise's.
        for (const { city, region = system.region } of system.areas ?? [system, ...system.towns ?? []]) {
          // Switzerland's catalog adds app maps to its areas, by their town.
          const swiss = country === 'CH' ? swissAreas.find(area => area.city === city)?.id : undefined;
          cities.add(swiss ?? [country, region, city].filter(Boolean).map((part, index, parts) =>
            index < parts.length - 1 ? part.toLowerCase() : part).join(':'));
        }
      }
    }
    return { cities: cities.size, countries: countries.size };
  }

  it('counts every Swiss area and every town of the catalogs once, and their countries', () => {
    expect({ cities: COVERED_CITY_TOTAL, countries: COVERED_COUNTRY_TOTAL }).toEqual(fromCatalogs());
    expect(COVERED_CITY_TOTAL).toBe(COVERED_CITIES.length);
    expect(COVERED_COUNTRY_TOTAL).toBe(new Set(COVERED_CITIES.map(city => city.country)).size);
  });

  it('counts the providers of the catalogs by the name riders see', () => {
    // Bolt's Hopp in Washington is named Hopp, as the Icelandic Hopp is: one name, counted once.
    const providers = new Map<string, string>((JSON.parse(readFileSync('data/providers.json', 'utf8')) as { key: string; name: string }[])
      .map(({ key, name }) => [key, name]));
    const names = new Set(SWISS_PROVIDER_KEYS.map(key => providers.get(key)));
    for (const file of readdirSync('data').filter(name => name.endsWith('-scooter-feeds.json'))) {
      // A provider of bikes alone, as Vélib', runs no scooter: the count is of those that do.
      for (const { provider, bikesOnly } of JSON.parse(readFileSync(`data/${file}`, 'utf8')).systems) {
        if (!bikesOnly) names.add(providers.get(provider));
      }
    }
    expect(names).not.toContain(undefined);
    expect(COVERED_PROVIDER_TOTAL).toBe(names.size);
  });

  it('counts each town of a feed shared by several, and a town with several operators once', () => {
    // Beryl runs one feed for Bournemouth, Christchurch and Poole; Voi and Bolt both run Reutlingen and Tübingen.
    for (const id of ['gb:Bournemouth', 'gb:Christchurch', 'gb:Poole', 'de:Reutlingen', 'de:Tübingen', 'fr:Bordeaux']) {
      expect(COVERED_CITIES.filter(city => city.id === id), id).toHaveLength(1);
    }
  });
});

describe('iOS city catalogue', () => {
  /** The towns the Swift catalog appends to `list`, as the web's lists have them. */
  function swiftCities(list: 'cities' | 'bikeCities' | 'bikeSeasons') {
    const swift = readFileSync('ios/ScootRadar/Models/ProviderCatalog.generated.swift', 'utf8');
    const text = '("(?:[^"\\\\]|\\\\.)*")';
    const number = '(-?[\\d.]+)';
    const pattern = new RegExp(
      `^        ${list}\\.append\\(ScooterCity\\(id: ${text}, name: ${text}, countryCode: ${text}, ` +
      `center: GeoPoint\\(latitude: ${number}, longitude: ${number}\\), ` +
      `bounds: GeoBounds\\(south: ${number}, west: ${number}, north: ${number}, east: ${number}\\)` +
      // A town with a winter pause, Ottawa's, lists it after its bounds, then a town of the
      // catalogs its feeds.
      `(?:, pauses: \\[[^\\]]*\\])?(?:, feeds: \\[[^\\]]*\\])?\\)\\)$`,
      'gm'
    );
    return [...swift.matchAll(pattern)].map(([, id, name, country, lat, lng, south, west, north, east]) => ({
      id: JSON.parse(id),
      city: JSON.parse(name),
      country: JSON.parse(country),
      center: [Number(lat), Number(lng)],
      bounds: { south: Number(south), west: Number(west), north: Number(north), east: Number(east) },
    }));
  }

  // scripts/generate-provider-catalog.mjs repeats the merge in plain JavaScript;
  // the iOS app must offer exactly the cities the web app does.
  it('is generated with the same cities, in the same order', () => {
    expect(swiftCities('cities')).toEqual(CATALOG_CITIES);
  });

  // From release 1.5.5 the apps' search finds the towns of bikes alone, as Paris, and the nearest towns list them
  // with bikes chosen (docs/bikes-catalog-plan.md).
  it('is generated with the towns of bikes alone apart, as the website finds them', () => {
    const bikeTowns = swiftCities('bikeCities');
    expect(bikeTowns).toEqual(BIKE_CATALOG_CITIES);
    expect(bikeTowns.map(town => town.id)).toContain('fr:Paris');
    expect(bikeTowns.filter(town => CATALOG_CITIES.some(city => city.id === town.id))).toEqual([]);
  });

  // The towns whose bikes the website says are off season at some time of the year (activeBikePause), as Vilnius.
  it('is generated with the towns whose every bike share closes for the season', () => {
    const days = Array.from({ length: 12 }, (_, month) => Date.UTC(2027, month, 20, 12));
    const closing = BIKE_AREA_TOWNS.filter(town => days.some(day => activeBikePause(town.center, day)?.city === town.city));
    expect(closing.map(town => town.id)).toContain('lt:Vilnius');
    expect(swiftCities('bikeSeasons')).toEqual(closing.map(({ id, city, country, center, bounds }) => ({ id, city, country, center, bounds })));
  });

  // Where a rider asking for bikes is covered, and which providers run there: the areas of the feeds of bikes alone,
  // Lime's views joined along a row as the scooters' are (coverageAreas in scripts/country-catalog.mjs).
  it('is generated with the areas of bikes alone apart, each provider where its feeds are', () => {
    const swift = readFileSync('ios/ScootRadar/Models/ProviderCatalog.generated.swift', 'utf8');
    const number = '(-?[\\d.]+)';
    const areas = [...swift.matchAll(new RegExp(`^        areas\\.append\\(\\(\\.([a-z0-9_]+), GeoBounds\\(south: ${number}, ` +
      `west: ${number}, north: ${number}, east: ${number}\\)\\)\\)$`, 'gm'))]
      .map(([, provider, south, west, north, east]) => ({ provider, south: Number(south), west: Number(west), north: Number(north), east: Number(east) }));
    expect(areas.length).toBeGreaterThan(0);
    expect(new Set(areas.map(area => area.provider))).toEqual(new Set(REGIONAL_BIKE_SYSTEMS.map(system => system.provider)));
    for (const system of REGIONAL_BIKE_SYSTEMS) {
      for (const { bounds } of serviceAreas(system)) {
        const [lat, lng] = [(bounds.south + bounds.north) / 2, (bounds.west + bounds.east) / 2];
        expect(areas.some(area => area.provider === system.provider && boundsContainPoint(area, lat, lng)), system.id).toBe(true);
      }
    }
    // Each area is one of theirs, or Lime's views of a row joined: none is in a scooter area's place alone.
    const bikeBounds = REGIONAL_BIKE_SYSTEMS.flatMap(system => serviceAreas(system).map(area => area.bounds));
    for (const area of areas) {
      expect(bikeBounds.some(bounds => boundsContainPoint(area, (bounds.south + bounds.north) / 2, (bounds.west + bounds.east) / 2))).toBe(true);
    }
  });

  // The app tells a town whose operators have all closed its season as closedForSeason does
  // in seasonalPauses.ts: from each feed with a service area there, and that area's pause.
  it('is generated with the feeds of each town, and their pauses', () => {
    const swift = readFileSync('ios/ScootRadar/Models/ProviderCatalog.generated.swift', 'utf8');
    const feed = /ScooterCityFeed\(id: "([^"]+)"(?:, pause: ScooterSeasonalPause\(from: "([^"]+)", until: "([^"]+)", timeZone: "([^"]+)"\))?\)/g;
    const generated = new Map([...swift.matchAll(/ScooterCity\(id: ("(?:[^"\\]|\\.)*")[^\n]*?, feeds: \[([^\]]*)\]\)/g)]
      .map(([, id, feeds]) => [JSON.parse(id) as string, [...feeds.matchAll(feed)]
        .map(([, feedId, from, until, timeZone]) => (from ? { id: feedId, pause: { from, until, timeZone } } : { id: feedId }))]));
    type Feed = { id: string; pause?: { from: string; until: string; timeZone: string } };
    const same = (a: Feed, b: Feed) => a.id === b.id && a.pause?.from === b.pause?.from
      && a.pause?.until === b.pause?.until && a.pause?.timeZone === b.pause?.timeZone;
    const expected = new Map<string, Feed[]>();
    // A Swiss area lists no feeds: there is no season to close in Switzerland (activeSeasonalPause).
    for (const system of REGIONAL_SCOOTER_SYSTEMS.filter(candidate => candidate.country !== 'CH')) {
      for (const area of serviceAreas(system)) {
        const id = regionalCityId(system, area);
        const pause = area.seasonal ?? system.seasonal;
        const entry: Feed = { id: `${regionalSource(system)}:${system.id}`,
          ...(pause ? { pause: { from: pause.from, until: pause.until, timeZone: pause.timeZone } } : {}) };
        const feeds = expected.get(id) ?? [];
        if (!feeds.some(other => same(other, entry))) expected.set(id, [...feeds, entry]);
      }
    }

    expect(generated).toEqual(expected);
    // Jet and Bolt run in Almaty besides Whoosh, and took their scooters in for the winter of 2026, each on its own day.
    expect(generated.get('kz:Almaty')).toEqual([
      { id: 'kazakhstan:jet_kz_almaty', pause: { from: '12-02', until: 'clear', timeZone: 'Asia/Almaty' } },
      { id: 'kazakhstan:whoosh_kz_ala' },
      { id: 'kazakhstan:bolt_kz_app_122', pause: { from: '11-30', until: 'clear', timeZone: 'Asia/Almaty' } },
    ]);
  });

  it('is generated with the same count of cities and countries', () => {
    const swift = readFileSync('ios/ScootRadar/Models/ProviderCatalog.generated.swift', 'utf8');
    expect(swift).toContain(`static let cityCount = ${COVERED_CITY_TOTAL}\n`);
    expect(swift).toContain(`static let countryCount = ${COVERED_COUNTRY_TOTAL}\n`);
  });
});
