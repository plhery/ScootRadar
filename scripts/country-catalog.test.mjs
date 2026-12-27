import { readFileSync } from 'node:fs';
import { describe, expect, it } from 'vitest';
import {
  appBikesProblem, bikeSeasons, bikesOnlyProblem, binbinAreasProblem, birdAreasProblem, catalogSystems, cityKm, coverageAreas, countryCreditLinks, curfewZoneProblem, headerText, scooterCities, seasonalProblem, startCities, swissCatalogProblem, swiftCityFeeds, swiftCityPauses,
  swiftCountries, systemsWithBikes, timeZoneProblem, townOutlinesProblem, typescriptCatalogs, typescriptCountries, validateCityWidths, validateCountries,
} from './country-catalog.mjs';
import { limeGridGroups } from '../src/lib/limeGrid';
import { isAppMapSystem } from '../src/lib/regionalScooterSystems';

const readJson = path => JSON.parse(readFileSync(path, 'utf8'));
// A catalog's Lime market is a system for each of its refresh groups, as the generator reads it.
const readCatalog = path => {
  const catalog = readJson(path);
  return { ...catalog, systems: catalog.systems.flatMap(limeGridGroups) };
};
const countries = readJson('data/countries.json');
// The fixtures below stand for North America's countries, the real ones aside.
const europe = { ...countries, countries: countries.countries.filter(country => country.continent === 'europe') };
const swissAreas = readJson('data/swiss-scooter-areas.json');

// Canada as a country agent would add it: one entry, one catalog.
const canada = {
  code: 'CA', continent: 'north-america', catalog: 'data/canadian-scooter-feeds.json', source: 'canada',
  names: { en: 'Canada', de: 'Kanada', fr: 'Canada', it: 'Canada', nl: 'Canada', nb: 'Canada', pt: 'Canadá', es: 'Canadá', is: 'Kanada' },
  searchWords: ['canada', 'kanada', 'canade'],
  anchor: [50, -85], anchorNote: 'In Ontario, between Toronto and Winnipeg.',
  featuredCities: ['ca:Toronto'],
  credits: { attribution: 'Canada: Bird, Neuron GBFS', gbfs: ['Bird', 'Neuron'],
    links: [{ label: 'CA: City of Toronto · OGL Toronto', href: 'https://open.toronto.ca/open-data-license/' }] },
};
const canadianCatalog = { systems: [{ id: 'bird_toronto', provider: 'bird', city: 'Toronto', center: [43.65, -79.38],
  bounds: { south: 43.58, west: -79.64, north: 43.86, east: -79.11 }, timeZone: 'America/Toronto',
  discoveryUrl: 'https://mds.bird.co/gbfs/v2/public/toronto/gbfs.json' }] };
// The United States, whose towns share names across states: one Portland in Oregon, one in Maine.
const unitedStates = {
  code: 'US', continent: 'north-america', catalog: 'data/american-scooter-feeds.json', source: 'unitedstates',
  names: { en: 'United States', de: 'USA', fr: 'États-Unis', it: 'Stati Uniti', nl: 'Verenigde Staten', nb: 'USA', pt: 'Estados Unidos',
    es: 'Estados Unidos', is: 'Bandaríkin' },
  searchWords: ['usa'],
  anchor: [39.8, -98.6],
  regions: { showInCityNames: true, totals: false, list: [{ code: 'ME', name: 'Maine' }, { code: 'OR', name: 'Oregon' }] },
  featuredCities: ['us:or:Portland'],
  credits: { attribution: 'United States: Lime GBFS', gbfs: ['Lime'] },
};
const portlandOregon = { city: 'Portland', center: [45.52, -122.68], bounds: { south: 45.43, west: -122.84, north: 45.65, east: -122.47 } };
const portlandMaine = { city: 'Portland', center: [43.66, -70.26], bounds: { south: 43.62, west: -70.33, north: 43.72, east: -70.2 } };
const americanCatalog = { systems: [
  { id: 'lime_portland', provider: 'lime', region: 'OR', ...portlandOregon, timeZone: 'America/Los_Angeles',
    discoveryUrl: 'https://data.lime.bike/api/partners/v2/gbfs/portland/gbfs.json' },
  // A feed shared by two towns of Maine, each area naming its state.
  { id: 'lime_maine', provider: 'lime', city: 'Portland', center: portlandMaine.center, bounds: portlandMaine.bounds, timeZone: 'America/New_York',
    areas: [{ ...portlandMaine, region: 'ME' }, { city: 'South Portland', region: 'ME', center: [43.63, -70.29],
      bounds: { south: 43.6, west: -70.36, north: 43.65, east: -70.22 } }],
    discoveryUrl: 'https://data.lime.bike/api/partners/v2/gbfs/maine/gbfs.json' },
] };
// New Zealand as a country agent would add it: Oceania's first, its words as the search reads them.
const newZealand = {
  code: 'NZ', continent: 'oceania', catalog: 'data/new-zealand-scooter-feeds.json', source: 'newzealand',
  names: { en: 'New Zealand', de: 'Neuseeland', fr: 'Nouvelle-Zélande', it: 'Nuova Zelanda', nl: 'Nieuw-Zeeland', nb: 'New Zealand',
    pt: 'Nova Zelândia', es: 'Nueva Zelanda', is: 'Nýja-Sjáland' },
  searchWords: ['new zealand', 'nz', 'neuseeland', 'nouvelle zelande', 'aotearoa'],
  anchor: [-41, 174],
  credits: { attribution: 'New Zealand: Lime GBFS', gbfs: ['Lime'] },
};
const newZealandCatalog = { systems: [{ id: 'lime_auckland', provider: 'lime', city: 'Auckland', center: [-36.85, 174.76],
  bounds: { south: -36.95, west: 174.65, north: -36.75, east: 174.87 },
  discoveryUrl: 'https://data.lime.bike/api/partners/v2/gbfs/auckland/gbfs.json' }] };
const fixtures = { 'data/canadian-scooter-feeds.json': canadianCatalog, 'data/american-scooter-feeds.json': americanCatalog,
  'data/new-zealand-scooter-feeds.json': newZealandCatalog };
const read = path => fixtures[path] ?? readCatalog(path);

function generate(data, readCatalog = read) {
  const systems = catalogSystems(data.countries, readCatalog);
  const cities = scooterCities(swissAreas, systems, data.countries);
  validateCountries(data, readCatalog, cities);
  return { cities, typescript: typescriptCountries(data), catalogs: typescriptCatalogs(data.countries), swift: swiftCountries(data.countries) };
}

describe('the countries of data/countries.json', () => {
  it('turns one more entry and its catalog into a covered country on the web and on iOS', () => {
    const { typescript, catalogs, swift } = generate({ ...europe, countries: [...europe.countries, canada] });
    expect(typescript).toMatch(/export const COUNTRY_CODES = \[.*"CA"\] as const;/);
    expect(typescript).toMatch(/export type CatalogCountry = .*'CA';/);
    expect(typescript).toContain("  CA: 'canada',\n} as const;");
    expect(typescript).toContain('  // In Ontario, between Toronto and Winnipeg.\n  CA: [50, -85],');
    expect(typescript).toContain('  CA: { en: "Canada", de: "Kanada", fr: "Canada"');
    expect(typescript).toMatch(/LANDING_COUNTRY_ORDER: readonly CountryCode\[\] = \["CH", "DE", "FR", "IT", .*"CA"\];/);
    expect(typescript).toContain('  CA: "Canada: Bird, Neuron GBFS",');
    expect(catalogs).toContain("import canadianCatalog from '../../data/canadian-scooter-feeds.json';");
    expect(catalogs).toContain("  ...canadianCatalog.systems.map(system => ({ ...system, country: 'CA' as const })),");
    expect(swift).toContain('        // In Ontario, between Toronto and Winnipeg.\n        "ca": (50, -85),');
    // North America's feeds are credited on a line of their own, after Europe's.
    expect(countryCreditLinks([...europe.countries, canada]).map(link => link.label)).toEqual([
      'DE/IT/BE/UK/PT/ES/IS/DK/SE/LV/PL/HU/GR/CY/FI/HR/UA: Dott, Bolt, Hopp, Lime, Voi, Zeus, Yoio, Bird, Elerent, Hoppy, Ride Mobility, HSL city bikes, 3electra',
      'CA: Bird, Neuron',
      'CH: MobiData BW shared bike data',
      'FR: Bordeaux Métropole open data · Licence Ouverte',
      "FR: levélo, Métropole d'Aix-Marseille-Provence · ODbL",
      "FR: Vilvolt, Communauté d'agglomération d'Épinal · ODbL",
      'FR: Vélivert, Saint-Étienne Métropole (Régie Vélivert - Fifteen) · ODbL',
      'FR: LE vélo STAR, STAR (Rennes Métropole) · ODbL',
      'FR: Vélonecy, Grand Annecy · ODbL',
      'FR: C.vélo, Clermont Auvergne Métropole / SMTC-AC, CityBike France · Licence Ouverte 2.0',
      'FR: Vélo Tanlib, Tanlib (Niort Agglo) · Licence Ouverte 2.0',
      'DE: MobiData BW e-scooter data', 'CH/DE: MobiData BW · dl-de/by-2-0, modified', 'Voi Technology Germany GmbH via NRW.Mobidrom, CC BY-SA 4.0, modified',
      'DE: StadtRAD stations, Freie und Hansestadt Hamburg, Behörde für Verkehr und Mobilitätswende (BVM)', 'DE: StadtRAD stations · dl-de/by-2-0, modified',
      'CH/DE: MobiData BW cargo bike data', 'DE: esel.ac Bikesharing e. V.', 'DE: esel.ac Bikesharing e. V. · CC BY 4.0, modified',
      'BE: Pony · transportdata.be', 'NO: Entur AS · NLOD', 'NO: Oslo Bysykkel · NLOD', 'NO: Trondheim Bysykkel · NLOD',
      'NO: Kartverket boundaries · CC BY 4.0',
      'UK: Beryl · CDLA-Permissive-2.0',
      'UK: Santander Cycles · Powered by TfL Open Data', 'UK: Contains OS data © Crown copyright and database rights 2016 and Geomni UK Map data © and database rights [2019]',
      'UK: ONS boundaries · OGL v3.0', 'PT: DGT boundaries · CC BY 4.0',
      // OpenStreetMap's boundaries, which several countries give, are credited once.
      'AT/PT: Bird map',
      'ES: BIKI, Fuente: AUVASA',
      'ES: BIKI · CC BY 3.0 ES, modified',
      'DE/SE: Qick map',
      'DE/IT/NO/ES/GR: RideMovi map',
      'DE/AT/IT/ES/PL/HU/GR/FI: Dott map',
      'DE/AT/IT/NO/UK/DK/SE/FI: Voi map',
      'DE/NO/SE/FI: Ryde map',
      'BY: Whoosh map', 'TR: Beam map',
      // Where the last country to give it gives it: Turkey, for Antalya's boulevard.
      'CH/FR/DE/IT/BE/UK/PT/ES/SE/PL/FI/UA/TR: OpenStreetMap boundaries · ODbL',
      // Ireland's, since Lime's e-bikes in Castlebar (30 November 2026).
      'LT: Cyclocity Vilnius, JCDecaux · Open Licence', 'SK: WhiteBikes, Cyklokoalícia',
      'SI: BicikeLJ and MBajk, JCDecaux · Open Licence',
      'DE/BE/PT/IS/SE/LV/PL/CY/UA/RO/EE/LT/SK/BG/MD/SI/IE: Bolt map', 'CH/FR/DE/AT/IT/BE/NO/UK/PT/ES/DK/SE/PL/HU/GR/RO/CZ/IE: Lime map',
      'IE: Bleeper, Dublin City Council (Smart Dublin)',
      'IE: Moby, Dublin City Council (Smart Dublin)',
      'IE: Smart Dublin · CC BY 4.0, modified',
      'TR/MK/BA/XK: BinBin map',
      'CH/DE/AT/IT/BE/NO/UK/PT/DK/LV/PL/HU/GR/CY/UA/RO/CZ/EE/LT/SK/BG/MD/SI/IE/MK/BA/XK: GeoNames · CC BY 4.0',
      'NL: OV-fiets · NS',
      'NL: OV-fiets fallback · openOV · CC BY-SA 3.0',
      'NL: Dashboard Deelmobiliteit · CROW',
      'CA: City of Toronto · OGL Toronto',
    ]);
  });

  it('refuses an entry the apps could not show', () => {
    const withCanada = changes => ({ ...europe, countries: [...europe.countries, { ...canada, ...changes }] });
    expect(() => generate(withCanada({ names: { ...canada.names, is: undefined } }))).toThrow('CA: names needs en, de');
    expect(() => generate(withCanada({ source: 'uk' }))).toThrow('CA: invalid or repeated source uk');
    // Its towns' zone is Britain's, so the code is what is refused.
    const inLondon = path => path === canada.catalog ? { systems: [{ ...canadianCatalog.systems[0], timeZone: 'Europe/London' }] } : read(path);
    expect(() => generate(withCanada({ code: 'GB' }), inLondon)).toThrow('Invalid or repeated country code: GB');
    expect(() => generate(withCanada({ continent: 'america' }))).toThrow('CA: continent is one of');
    expect(() => generate(withCanada({ catalog: undefined }))).toThrow('every country but CH needs a catalog');
    // Switzerland has a catalog of app maps and its source, or neither.
    const withSwitzerland = changes => ({ ...europe, countries: europe.countries.map(country => country.code === 'CH' ? { ...country, ...changes } : country) });
    expect(() => generate(withSwitzerland({ source: undefined }))).toThrow('CH: every country but CH needs a catalog and a source, and CH both or neither');
    expect(() => generate(withSwitzerland({ catalog: undefined, source: undefined }))).not.toThrow();
    for (const word of ['Canadá', 'canadá', 'nouveau-brunswick', 'new  brunswick', ' canada', 'canada ']) {
      expect(() => generate(withCanada({ searchWords: [word] })), word).toThrow('lower case words without accents, one space between two');
    }
    expect(() => generate(withCanada({ featuredCities: ['ca:Montréal'] }))).toThrow('CA: featured cities not in its catalog: ca:Montréal');
    expect(() => generate(withCanada({ credits: { ...canada.credits,
      links: [{ label: 'Voi Technology Germany GmbH via NRW.Mobidrom, CC BY-SA 4.0, modified',
        href: 'https://creativecommons.org/licenses/by-sa/4.0/' }] } }))).toThrow('share a label');
    expect(() => generate(withCanada({ credits: { ...canada.credits,
      links: [{ label: 'US: Bird map', href: 'https://www.bird.co/' }] } }))).toThrow('CA: the credit US: Bird map names another code than CA');
  });

  it('lists the countries whose prices are given before sales tax, and only with true', () => {
    expect(generate({ ...europe, countries: [...europe.countries, canada] }).typescript)
      .toContain('export const PRICES_BEFORE_TAX: ReadonlySet<string> = new Set<CountryCode>([]);');
    expect(generate({ ...europe, countries: [...europe.countries, { ...canada, pricesBeforeTax: true }] }).typescript)
      .toContain('export const PRICES_BEFORE_TAX: ReadonlySet<string> = new Set<CountryCode>(["CA"]);');
    expect(() => generate({ ...europe, countries: [...europe.countries, { ...canada, pricesBeforeTax: false }] }))
      .toThrow('CA: pricesBeforeTax is true, or left out where prices include tax');
  });

  it('takes a country of Asia or Oceania, with words of several words or in its own script', () => {
    // Its towns' cities, without the checks of their time zones (catalogSystems).
    const europeanSystems = catalogSystems(europe.countries, read);
    const validate = country => {
      const data = { ...europe, countries: [...europe.countries, country] };
      const systems = [...europeanSystems, ...newZealandCatalog.systems.map(system => ({ ...system, country: country.code }))];
      validateCountries(data, read, scooterCities(swissAreas, systems, data.countries));
      return data;
    };
    const withNewZealand = validate(newZealand);
    const typescript = typescriptCountries(withNewZealand);
    expect(typescript).toContain("export type Continent = 'europe' | 'north-america' | 'south-america' | 'africa' | 'asia' | 'oceania';");
    expect(typescript).toContain("  NZ: 'oceania',\n};");
    expect(typescript).toContain('  NZ: ["new zealand", "nz", "neuseeland", "nouvelle zelande", "aotearoa"],');
    // Oceania's feeds are credited on a line of their own.
    expect(countryCreditLinks(withNewZealand.countries).map(link => link.label)[1]).toBe('NZ: Lime');

    const israel = { ...newZealand, code: 'IL', continent: 'asia', source: 'israel', searchWords: ['israel', 'ישראל'] };
    const emirates = { ...newZealand, code: 'AE', continent: 'asia', source: 'emirates', searchWords: ['uae', 'united arab emirates', 'الامارات'] };
    for (const country of [israel, emirates]) expect(() => validate(country)).not.toThrow();
    // Written as typed rather than as the search reads them: with a hamza, or a geresh.
    for (const word of ['الإمارات', 'ז׳בוטינסקי']) {
      expect(() => validate({ ...israel, searchWords: [word] }), word).toThrow('IL: searchWords are lower case words without accents');
    }
  });

  it('tells apart two towns of one name by their state, in their id and in their name', () => {
    const { cities, typescript } = generate({ ...europe, countries: [...europe.countries, unitedStates] });
    const american = cities.filter(city => city.country === 'US');
    expect(american.map(({ id, name, region }) => ({ id, name, region }))).toEqual([
      { id: 'us:or:Portland', name: 'Portland, OR', region: 'OR' },
      { id: 'us:me:Portland', name: 'Portland, ME', region: 'ME' },
      { id: 'us:me:South Portland', name: 'South Portland, ME', region: 'ME' },
    ]);
    expect(Math.max(...american.map(city => cityKm(city.bounds)))).toBeLessThan(40);
    expect(typescript).toContain('}>> = {\n  US: { showInCityNames: true, totals: false, list: [\n    { code: "ME", name: "Maine" },\n' +
      '    { code: "OR", name: "Oregon" },\n  ] },\n};');
    // A country whose names leave the region out still has it in its ids.
    const quiet = { ...unitedStates, regions: { ...unitedStates.regions, showInCityNames: false } };
    expect(generate({ ...europe, countries: [...europe.countries, quiet] }).cities.filter(city => city.country === 'US')
      .map(city => [city.id, city.name])).toEqual([['us:or:Portland', 'Portland'], ['us:me:Portland', 'Portland'], ['us:me:South Portland', 'South Portland']]);
  });

  it('refuses a city wider than a town, as two towns of one name without their state would be', () => {
    const withoutRegion = place => ({ ...place, region: undefined });
    const withoutRegions = { systems: americanCatalog.systems.map(system => ({ ...withoutRegion(system),
      ...(system.areas ? { areas: system.areas.map(withoutRegion) } : {}) })) };
    const readWithout = path => path === unitedStates.catalog ? withoutRegions : read(path);
    const noRegions = { ...unitedStates, regions: undefined };
    expect(() => generate({ ...europe, countries: [...europe.countries, { ...noRegions, featuredCities: ['us:Portland'] }] }, readWithout))
      .toThrow(/Cities wider than 150 km: us:Portland \(4\d{3} km\)/);
    // Every area of a country with regions names one of them, and only such a country's areas do.
    expect(() => generate({ ...europe, countries: [...europe.countries, unitedStates] }, readWithout))
      .toThrow("american-scooter-feeds.json: lime_portland in Portland needs one of US's regions, not undefined");
    const inWashington = { systems: [{ ...americanCatalog.systems[0], region: 'WA' }] };
    expect(() => generate({ ...europe, countries: [...europe.countries, unitedStates] }, path => path === unitedStates.catalog ? inWashington : read(path)))
      .toThrow("needs one of US's regions, not WA");
    const regionalCanada = { systems: [{ ...canadianCatalog.systems[0], region: 'ON' }] };
    expect(() => generate({ ...europe, countries: [...europe.countries, canada] }, path => path === canada.catalog ? regionalCanada : read(path)))
      .toThrow('bird_toronto in Toronto has a region, and CA has none');
    expect(() => generate({ ...europe, countries: [...europe.countries,
      { ...unitedStates, regions: { showInCityNames: true, totals: false, list: [{ code: 'Oregon', name: 'Oregon' }] } }] }))
      .toThrow('US: region Oregon needs an unrepeated code of two or three capitals and a name');
  });

  it('gives each state its total, zoomed out, where the country asks for it', () => {
    const withTotals = { ...unitedStates, regions: { showInCityNames: true, totals: true, list: [
      { code: 'ME', name: 'Maine', anchor: [45.3, -69.2] },
      { code: 'OR', name: 'Oregon', names: { fr: 'Orégon' }, anchor: [43.9, -120.6], anchorNote: 'East of the Cascades.' },
    ] } };
    const { typescript, swift } = generate({ ...europe, countries: [...europe.countries, withTotals] });
    expect(typescript).toContain('  US: { showInCityNames: true, totals: true, list: [\n' +
      '    { code: "ME", name: "Maine", anchor: [45.3, -69.2] },\n' +
      '    // East of the Cascades.\n    { code: "OR", name: "Oregon", names: { fr: "Orégon" }, anchor: [43.9, -120.6] },\n  ] },');
    expect(swift).toContain('    static let regionTotals: [String: [String: ScooterRegion]] = [\n        "us": [\n' +
      '            "me": ScooterRegion(name: "Maine", latitude: 45.3, longitude: -69.2),\n' +
      '            // East of the Cascades.\n' +
      '            "or": ScooterRegion(name: "Oregon", names: ["fr": "Orégon"], latitude: 43.9, longitude: -120.6),\n        ],\n    ]');
    // A country without state totals, as Mexico, has none on iOS, where only totals need its regions.
    expect(generate({ ...europe, countries: [...europe.countries, unitedStates] }).swift)
      .toContain('static let regionTotals: [String: [String: ScooterRegion]] = [:]');

    const withRegions = regions => ({ ...europe, countries: [...europe.countries, { ...unitedStates, regions }] });
    expect(() => generate(withRegions({ ...withTotals.regions, list: [{ code: 'ME', name: 'Maine' }, withTotals.regions.list[1]] })))
      .toThrow('US: region ME needs an anchor');
    expect(() => generate(withRegions({ ...withTotals.regions, totals: false })))
      .toThrow('US: region ME needs an anchor only where the country has totals');
    expect(() => generate(withRegions({ ...withTotals.regions, list: [withTotals.regions.list[0],
      { ...withTotals.regions.list[1], names: { fr_CA: 'Orégon' } }] }))).toThrow('US: region OR has names in en, de');
    expect(() => generate(withRegions({ showInCityNames: true, list: withTotals.regions.list })))
      .toThrow('US: regions need a list, showInCityNames and totals');
  });

  it('lets a listed city be wider, and only one that is', () => {
    const cities = [{ id: 'us:Portland', bounds: { south: 43.6, west: -122.84, north: 45.65, east: -70.2 } },
      { id: 'fr:Lyon', bounds: { south: 45.7, west: 4.77, north: 45.81, east: 4.93 } }];
    expect(() => validateCityWidths(cities, { 'us:Portland': 'A fixture.' })).not.toThrow();
    expect(() => validateCityWidths(cities, { 'us:Portland': 'A fixture.', 'fr:Lyon': 'Not wide.' }))
      .toThrow('WIDE_CITIES lists cities that are not wider than 150 km: fr:Lyon');
    expect(() => validateCityWidths(cities, {})).toThrow('us:Portland (4166 km)');
  });

  it('keeps the seasonal pauses of a city\'s areas for iOS, and refuses one that is not a window of dates', () => {
    const winter = { from: '11-16', until: '04-15', timeZone: 'America/Toronto' };
    const early = { from: '12-01', until: '04-01', timeZone: 'America/Toronto' };
    const toronto = canadianCatalog.systems[0];
    const paused = { systems: [{ ...toronto, seasonal: winter },
      { ...toronto, id: 'lime_toronto', provider: 'lime', areas: [{ ...toronto, seasonal: early }, { ...toronto, city: 'Mississauga' }] },
      { ...toronto, id: 'neuron_toronto', provider: 'neuron', seasonal: winter }] };
    const { cities } = generate({ ...europe, countries: [...europe.countries, canada] }, path => path === canada.catalog ? paused : read(path));
    const city = id => cities.find(entry => entry.id === id);
    // Each pause once; none where an area has scooters all year.
    expect(city('ca:Toronto').pauses).toEqual([winter, early]);
    expect(city('ca:Mississauga')).not.toHaveProperty('pauses');
    expect(swiftCityPauses(city('ca:Toronto'))).toBe(', pauses: [ScooterSeasonalPause(from: "11-16", until: "04-15", ' +
      'timeZone: "America/Toronto"), ScooterSeasonalPause(from: "12-01", until: "04-01", timeZone: "America/Toronto")]');
    expect(swiftCityPauses(city('ca:Mississauga'))).toBe('');
    // Each feed with its own area's pause, for iOS to tell a town its operators have closed.
    expect(city('ca:Toronto').feeds).toEqual([{ id: 'canada:bird_toronto', pause: winter },
      { id: 'canada:lime_toronto', pause: early }, { id: 'canada:neuron_toronto', pause: winter }]);
    expect(swiftCityFeeds(city('ca:Mississauga'))).toBe(', feeds: [ScooterCityFeed(id: "canada:lime_toronto")]');
    expect(swiftCityFeeds(city('ca:Toronto'))).toMatch(/^, feeds: \[ScooterCityFeed\(id: "canada:bird_toronto", pause: ScooterSeasonalPause\(from: "11-16", /);
    expect(swiftCityFeeds(city('ch:zurich'))).toBe('');

    expect(seasonalProblem(winter)).toBeNull();
    // Skien's scooters stop on 15 December, back once the streets are clear.
    expect(seasonalProblem({ ...winter, from: '12-15', until: 'clear' })).toBeNull();
    expect(seasonalProblem({ ...winter, from: '05-01', until: 'clear' })).toMatch('until "clear" or "spring" from another day than 05-01');
    // Kos's scooters stop with the season, back in spring.
    expect(seasonalProblem({ ...winter, from: '11-03', until: 'spring' })).toBeNull();
    expect(seasonalProblem({ ...winter, from: '05-01', until: 'spring' })).toMatch('from another day than 05-01');
    expect(seasonalProblem({ ...winter, until: 'snow' })).toMatch('two different dates');
    expect(seasonalProblem({ ...winter, until: '02-29' })).toMatch('two different dates');
    expect(seasonalProblem({ ...winter, until: '11-16' })).toMatch('two different dates');
    expect(seasonalProblem({ ...winter, from: '4-15' })).toMatch('two different dates');
    expect(seasonalProblem({ from: '11-16', until: '04-15' })).toMatch('needs from, until and timeZone');
    expect(seasonalProblem({ ...winter, months: 5 })).toMatch('nothing else');
    expect(seasonalProblem({ ...winter, timeZone: 'America/Montreal_' })).toBe('has no time zone America/Montreal_');
    const wrong = { systems: [{ ...toronto, areas: [{ ...toronto, seasonal: { ...winter, until: '13-01' } }] }] };
    expect(() => catalogSystems([canada], () => wrong)).toThrow(
      'data/canadian-scooter-feeds.json: the seasonal pause of bird_toronto in Toronto needs from and until as two different dates, "MM-DD"');
  });

  it('gives each town outside Europe its time zone, by its name today, whatever its feed says', () => {
    const toronto = canadianCatalog.systems[0];
    const withZone = timeZone => ({ systems: [{ ...toronto, timeZone }] });
    expect(() => catalogSystems([canada], () => withZone(undefined))).toThrow('bird_toronto in Toronto needs its time zone, timeZone');
    // Bird's and Lime's feeds give older names; some, as Canada/Pacific for a town of Alberta, are not even the town's.
    expect(() => catalogSystems([canada], () => withZone('Canada/Eastern')))
      .toThrow('bird_toronto in Toronto has Canada/Eastern, an older name of America/Toronto: write that');
    expect(() => catalogSystems([unitedStates], () => ({ systems: [{ ...americanCatalog.systems[0], timeZone: 'US/Pacific' }] })))
      .toThrow('lime_portland in Portland has US/Pacific, an older name of America/Los_Angeles: write that');
    // Veo gives America/Chicago for its towns of every zone, and a zone of Canada is not one of the US.
    expect(() => catalogSystems([canada], () => withZone('America/New_York'))).toThrow('has America/New_York, a time zone of US');
    expect(() => catalogSystems([canada], () => withZone('America/Toronto_'))).toThrow('has no time zone America/Toronto_');
    // An area keeps its system's zone, or gives its own.
    const twoZones = { systems: [{ ...toronto, areas: [{ ...toronto }, { ...toronto, city: 'Winnipeg', timeZone: 'America/Winnipeg' }] }] };
    expect(() => catalogSystems([canada], () => twoZones)).not.toThrow();
    // A seasonal pause is counted in its town's zone.
    const paused = { systems: [{ ...toronto, seasonal: { from: '11-16', until: '04-15', timeZone: 'America/Winnipeg' } }] };
    expect(() => catalogSystems([canada], () => paused))
      .toThrow('the seasonal pause of bird_toronto in Toronto is in America/Winnipeg, the town in America/Toronto');
    // Nor only in North America: New Zealand's towns say theirs, which Flamingo's feed gives as Etc/UTC.
    const newZealand = { ...canada, code: 'NZ', continent: 'oceania', catalog: 'data/new-zealand-scooter-feeds.json', source: 'newzealand' };
    const auckland = { id: 'flamingo_auckland', provider: 'flamingo', city: 'Auckland', center: [-36.85, 174.76],
      bounds: { south: -37, west: 174.6, north: -36.7, east: 174.9 }, discoveryUrl: 'https://api.flamingoscooters.com/gbfs/auckland/gbfs.json' };
    expect(() => catalogSystems([newZealand], () => ({ systems: [auckland] })))
      .toThrow('data/new-zealand-scooter-feeds.json: flamingo_auckland in Auckland needs its time zone, timeZone');
    expect(() => catalogSystems([newZealand], () => ({ systems: [{ ...auckland, timeZone: 'Etc/UTC' }] })))
      .toThrow('flamingo_auckland in Auckland has no time zone Etc/UTC');
    expect(() => catalogSystems([newZealand], () => ({ systems: [{ ...auckland, timeZone: 'NZ' }] })))
      .toThrow('flamingo_auckland in Auckland has NZ, an older name of Pacific/Auckland: write that');
    expect(() => catalogSystems([newZealand], () => ({ systems: [{ ...auckland, timeZone: 'Pacific/Auckland' }] }))).not.toThrow();
    // Europe's towns need none, and the one they give is checked all the same.
    expect(() => catalogSystems(europe.countries.filter(({ code }) => code === 'FR'), readCatalog)).not.toThrow();
    expect(timeZoneProblem(undefined, 'CH')).toBe('needs its time zone, timeZone');
    expect(timeZoneProblem('Europe/Zurich', 'CH')).toBeNull();
    expect(timeZoneProblem('Europe/Berlin', 'CH')).toBe('has Europe/Berlin, a time zone of DE');
    // Bonaire's zone is the Caribbean Netherlands', which ISO 3166 counts apart from the Netherlands.
    expect(timeZoneProblem('America/Costa_Rica', 'CR')).toBeNull();
    expect(timeZoneProblem('America/Kralendijk', 'BQ')).toBeNull();
    expect(timeZoneProblem('America/Santo_Domingo', 'DO')).toBeNull();
    expect(timeZoneProblem('Asia/Bahrain', 'BH')).toBeNull();
    expect(timeZoneProblem('America/Kralendijk', 'NL')).toBe('has America/Kralendijk, a time zone of BQ');
    expect(timeZoneProblem('America/Curacao', 'BQ')).toBe('has America/Curacao, a time zone of CW');
  });

  it('refuses a night ban counted in another zone than its town\'s', () => {
    const curfew = { city: 'Toronto', timeZone: 'America/Toronto', areas: [[[43.6, -79.4], [43.7, -79.4], [43.7, -79.3]]] };
    expect(curfewZoneProblem(curfew, canadianCatalog.systems)).toBeNull();
    expect(curfewZoneProblem({ ...curfew, timeZone: 'America/Chicago' }, canadianCatalog.systems))
      .toBe('The night ban of Toronto is in America/Chicago, and the towns around it in America/Toronto');
    // Away from every town, there is none to compare with.
    expect(curfewZoneProblem({ ...curfew, timeZone: 'America/Chicago', areas: [[[10, 10], [10.1, 10], [10, 10.1]]] }, canadianCatalog.systems)).toBeNull();
  });

  it('checks the town outlines against the towns they outline', () => {
    const cities = [{ id: 'il:A', center: [32.05, 34.75] }, { id: 'il:B', center: [32.05, 34.85] }];
    const square = (west, east) => [[32, west], [32.1, west], [32.1, east], [32, east]];
    const outline = (city, ring) => ({ city, areas: [ring] });
    const problem = (...towns) => townOutlinesProblem({ towns }, cities);
    expect(problem(outline('il:A', square(34.7, 34.8)), outline('il:B', square(34.8, 34.9)))).toBeNull();
    expect(problem(outline('il:C', square(34.7, 34.8)))).toBe('data/town-outlines.json: il:C is no covered city');
    expect(problem(outline('il:A', square(34.7, 34.8)), outline('il:A', square(34.7, 34.8))))
      .toBe('data/town-outlines.json: il:A is outlined twice');
    expect(problem(outline('il:A', [[32, 34.7], [32.1, 34.7]]))).toBe('data/town-outlines.json: il:A needs rings of [lat, lng] points');
    // A town inside another's outline, as Roubaix in Lille Métropole's: the smaller outline holding a centre is its own.
    expect(problem(outline('il:A', square(34.7, 34.9)), outline('il:B', square(34.8, 34.9)))).toBeNull();
    expect(problem(outline('il:A', square(34.7, 34.9)), outline('il:B', square(34.86, 34.9))))
      .toBe('data/town-outlines.json: the outline of il:A holds the centre of il:B');
    expect(problem(outline('il:A', square(34.7, 34.86)), outline('il:B', square(34.8, 34.99))))
      .toBe('data/town-outlines.json: the outline of il:A holds the centre of il:B');
    expect(problem(outline('il:A', square(34.7, 34.9))))
      .toBe('data/town-outlines.json: the outline of il:A holds the centre of il:B, which has none');
    expect(problem(outline('il:A', square(34.8, 34.9)))).toBe('data/town-outlines.json: the outline of il:A misses the centre of il:A');
    const real = readJson('data/town-outlines.json');
    expect(townOutlinesProblem(real, scooterCities(swissAreas, catalogSystems(countries.countries, readCatalog), countries.countries))).toBeNull();
  });

  it('sweeps each BinBin area for one BinBin system, within its bounds and around its centre', () => {
    const ring = [[37, 30], [37.1, 30], [37.1, 30.1], [37, 30.1]];
    const system = { id: 'binbin_tr_a', provider: 'binbin', binbinAppArea: '1', center: [37.05, 30.05],
      bounds: { south: 37, west: 30, north: 37.1, east: 30.1 } };
    const areas = { areas: [{ id: '1', title: 'A', rings: [ring] }] };
    expect(binbinAreasProblem([system], areas)).toBeNull();
    expect(binbinAreasProblem([{ ...system, binbinAppArea: undefined }], areas))
      .toBe('binbin_tr_a: a BinBin system, and only one, names its binbinAppArea');
    expect(binbinAreasProblem([system, { ...system, id: 'voi_x', provider: 'voi' }], areas))
      .toBe('voi_x: a BinBin system, and only one, names its binbinAppArea');
    expect(binbinAreasProblem([{ ...system, binbinAppArea: '2' }], areas)).toBe('binbin_tr_a: data/binbin-areas.json has no area 2');
    expect(binbinAreasProblem([system, { ...system, id: 'binbin_tr_b' }], areas))
      .toBe('binbin_tr_b: another system sweeps BinBin\'s area 1');
    expect(binbinAreasProblem([{ ...system, bounds: { ...system.bounds, north: 37.09 } }], areas))
      .toBe('binbin_tr_a: the outline of BinBin\'s area 1 reaches beyond its bounds');
    expect(binbinAreasProblem([{ ...system, center: [37.05, 30.2] }], areas))
      .toBe('binbin_tr_a: its centre is outside the outline of BinBin\'s area 1');
    expect(binbinAreasProblem([], areas)).toBe('data/binbin-areas.json: no system sweeps 1');
    expect(binbinAreasProblem(catalogSystems(countries.countries, readCatalog), readJson('data/binbin-areas.json'))).toBeNull();
  });

  it('sweeps each Bird area for a Bird or Spin system, once a brand, within its bounds and around its centre', () => {
    const ring = [[30, -97], [30.1, -97], [30.1, -96.9], [30, -96.9]];
    const system = { id: 'bird_us_app_a', provider: 'bird', birdAppArea: 'x', center: [30.05, -96.95],
      bounds: { south: 30, west: -97, north: 30.1, east: -96.9 } };
    const areas = { areas: [{ id: 'x', title: 'A', rings: [ring] }] };
    expect(birdAreasProblem([system, { ...system, id: 'bird_us_a', birdAppArea: undefined }], areas)).toBeNull();
    expect(birdAreasProblem([system, { ...system, id: 'spin_us_app_a', provider: 'spin' }], areas)).toBeNull();
    expect(birdAreasProblem([{ ...system, provider: 'lime' }], areas)).toBe('bird_us_app_a: only a Bird or Spin system names a birdAppArea');
    expect(birdAreasProblem([{ ...system, birdAppArea: 'y' }], areas)).toBe('bird_us_app_a: data/bird-app-areas.json has no area y');
    expect(birdAreasProblem([system, { ...system, id: 'bird_us_app_b' }], areas))
      .toBe('bird_us_app_b: another system sweeps Bird\'s area x');
    expect(birdAreasProblem([{ ...system, bounds: { ...system.bounds, north: 30.09 } }], areas))
      .toBe('bird_us_app_a: the outline of Bird\'s area x reaches beyond its bounds');
    expect(birdAreasProblem([{ ...system, center: [30.05, -96.8] }], areas))
      .toBe('bird_us_app_a: its centre is outside the outline of Bird\'s area x');
    expect(birdAreasProblem([], areas)).toBe('data/bird-app-areas.json: no system sweeps x');
    expect(birdAreasProblem(catalogSystems(countries.countries, readCatalog), readJson('data/bird-app-areas.json'))).toBeNull();
  });

  it('adds to a public Bird feed the scooters of its areas near its centre, swept by day in its time zone', () => {
    const ring = [[41.9, 12.4], [41.95, 12.4], [41.95, 12.5], [41.9, 12.5]];
    const east = [[41.85, 12.51], [41.9, 12.51], [41.9, 12.55], [41.85, 12.55]];
    const feed = { id: 'bird_it_a', provider: 'bird', birdAppSupplement: { areas: ['x', 'y'], withinM: 4_500 }, timeZone: 'Europe/Rome',
      center: [41.89, 12.5], bounds: { south: 41.8, west: 12.3, north: 42, east: 12.6 } };
    const areas = { areas: [{ id: 'x', title: 'A', rings: [ring] }, { id: 'y', title: 'B', rings: [east] }] };
    expect(birdAreasProblem([feed], areas)).toBeNull();
    expect(birdAreasProblem([{ ...feed, timeZone: undefined }], areas))
      .toBe('bird_it_a: a birdAppSupplement is swept by day in its timeZone, which it lacks');
    for (const supplement of ['x', { areas: [], withinM: 4_500 }, { areas: ['x', 'y'] }, { areas: ['x', 'y'], withinM: 30_000 },
      { areas: ['x', 'y'], withinM: 4_500, centre: [41.9, 12.5] }]) {
      expect(birdAreasProblem([{ ...feed, birdAppSupplement: supplement }], areas))
        .toBe('bird_it_a: a birdAppSupplement names its areas and the metres from the centre, up to 25 km, it sweeps them within');
    }
    expect(birdAreasProblem([{ ...feed, provider: 'lime' }], areas)).toBe('bird_it_a: only a Bird or Spin system names a birdAppSupplement');
    expect(birdAreasProblem([{ ...feed, birdAppArea: 'x' }], areas)).toBe('bird_it_a: a system names a birdAppArea or a birdAppSupplement, not both');
    expect(birdAreasProblem([{ ...feed, birdAppSupplement: { areas: ['x', 'z'], withinM: 4_500 } }], areas))
      .toBe('bird_it_a: data/bird-app-areas.json has no area z');
    expect(birdAreasProblem([feed, { ...feed, id: 'bird_it_app_a', birdAppSupplement: undefined, birdAppArea: 'x', center: [41.92, 12.45] }], areas))
      .toBe('bird_it_app_a: another system sweeps Bird\'s area x');
    expect(birdAreasProblem([{ ...feed, bounds: { ...feed.bounds, north: 41.94 } }], areas))
      .toBe('bird_it_a: the outline of Bird\'s area x reaches beyond its bounds');
    // The nearest corner of area x is 1.1 km from the centre, area y's 1.4 km.
    expect(birdAreasProblem([{ ...feed, birdAppSupplement: { areas: ['x', 'y'], withinM: 1_200 } }], areas))
      .toBe('bird_it_a: Bird\'s area y lies farther than 1200 m from its centre');
    expect(birdAreasProblem([{ ...feed, birdAppSupplement: { areas: ['x'], withinM: 4_500 } }], areas))
      .toBe('data/bird-app-areas.json: no system sweeps y');
  });

  it('puts a feed of bikes alone in towns the catalogs have for their scooters, or in a town of bikes alone that is none of theirs', () => {
    const town = { south: 37.6991, north: 37.8216, west: -122.5259, east: -122.3469 };
    const cities = [{ id: 'us:ca:San Francisco', name: 'San Francisco, CA', country: 'US', center: [37.7749, -122.4194], bounds: town }];
    const system = { id: 'lyft_us_san_francisco', provider: 'lyft', country: 'US', city: 'San Francisco', region: 'CA',
      center: [37.7749, -122.4194], bounds: town, discoveryUrl: 'https://gbfs.lyft.com/gbfs/2.3/bay/gbfs.json', bikesOnly: true };
    expect(bikesOnlyProblem([system], cities)).toBeNull();
    expect(bikesOnlyProblem([{ ...system, bikesOnly: false }], cities)).toBe('lyft_us_san_francisco: bikesOnly is true or left out');
    // A town no scooter system names is one of bikes alone, as Paris: unless its middle is in a scooter town,
    // which it most likely is under another name, or it is wider than a town may be.
    const oakland = { ...system, city: 'Oakland', center: [37.8044, -122.2712], bounds: { south: 37.7, west: -122.35, north: 37.88, east: -122.11 } };
    expect(bikesOnlyProblem([oakland], cities)).toBeNull();
    expect(bikesOnlyProblem([{ ...system, city: 'Frisco' }], cities))
      .toBe('us:ca:Frisco, a town of bikes alone, has its middle in us:ca:San Francisco: name that town');
    expect(bikesOnlyProblem([{ ...system, region: 'OR' }], cities))
      .toBe('us:or:San Francisco, a town of bikes alone, has its middle in us:ca:San Francisco: name that town');
    expect(bikesOnlyProblem([oakland, { ...oakland, id: 'other', bounds: { ...oakland.bounds, east: -120 } }], cities))
      .toBe('us:ca:Oakland, a town of bikes alone, is 207 km wide');
    // A scooter town's bikes may reach past its bounds, as Lime's e-bike zones around London's scooter zone: the
    // town with them is no wider than a town may be.
    expect(bikesOnlyProblem([{ ...system, bounds: { ...town, north: 37.9 } }], cities)).toBeNull();
    expect(bikesOnlyProblem([{ ...system, bounds: { ...town, north: 38.2 } }, { ...system, id: 'b', bounds: { ...town, south: 37 } }], cities)).toBeNull();
    expect(bikesOnlyProblem([{ ...system, bounds: { ...town, north: 38.4 } }, { ...system, id: 'b', bounds: { ...town, south: 37 } }], cities))
      .toBe('us:ca:San Francisco\'s bikes reach 156 km across with the town');
    expect(bikesOnlyProblem([{ ...system, limeAppMap: true }], cities))
      .toBe('lyft_us_san_francisco: a feed of bikes alone is a public feed or Lime\'s or Voi\'s rider map, and has no limeAppMap');
    // Lime's rider map, in a region of its e-bikes alone, as Barcelona's: a refresh group of its grid, and no other app's key.
    const limeGroup = { ...system, id: 'lime_us_app_san_francisco_000', provider: 'lime', discoveryUrl: 'https://web-production.lime.bike/api/rider/v2/map/bike_pins',
      limeAppMap: true, limeAppRegion: 'REGION', limeMapTiles: [town] };
    expect(bikesOnlyProblem([limeGroup], cities)).toBeNull();
    expect(bikesOnlyProblem([{ ...limeGroup, voiAppZone: '1' }], cities))
      .toBe('lime_us_app_san_francisco_000: a feed of bikes alone is a public feed or Lime\'s or Voi\'s rider map, and has no voiAppZone');
    expect(bikesOnlyProblem([{ ...limeGroup, bounds: { ...town, north: 37.9 } }], cities)).toBeNull();
    // Voi's rider map, a zone read for its e-bikes alone, as Dresden's: its zone, and no other app's key.
    const voiZone = { ...system, id: 'voi_us_app_384', provider: 'voi', discoveryUrl: 'https://api.voiapp.io/v2/rides/vehicles?zone_id=384&include_suggestion=false',
      voiAppZone: '384' };
    expect(bikesOnlyProblem([voiZone], cities)).toBeNull();
    expect(bikesOnlyProblem([{ ...voiZone, limeAppRegion: 'REGION' }], cities))
      .toBe('voi_us_app_384: a feed of bikes alone is a public feed or Lime\'s or Voi\'s rider map, and has no limeAppRegion');
    expect(bikesOnlyProblem([{ ...voiZone, provider: 'dott' }], cities))
      .toBe('voi_us_app_384: a feed of bikes alone is a public feed or Lime\'s or Voi\'s rider map, and has no voiAppZone');
    // CROW's list of the Netherlands' shared vehicles, for the four operators read from it, there alone.
    const crow = { id: 'lime_nl_crow', provider: 'lime', country: 'NL', city: 'Utrecht', center: [52.09, 5.12],
      bounds: { south: 52.03, north: 52.14, west: 5.02, east: 5.2 }, discoveryUrl: 'https://api.datadeelmobiliteit.nl/vehicles',
      bikesOnly: true, crowVehicles: true };
    expect(bikesOnlyProblem([crow], cities)).toBeNull();
    for (const wrong of [{ provider: 'felyx' }, { country: 'BE' }, { crowVehicles: 'lime' }]) {
      expect(bikesOnlyProblem([{ ...crow, ...wrong }], cities))
        .toBe('lime_nl_crow: crowVehicles is true, in the Netherlands, for lime, dott, voi, bolt');
    }
    // In Switzerland, whose open data gives the rider maps' operators' bikes, a public feed, as nextbike's and Donkey's.
    expect(bikesOnlyProblem([{ ...limeGroup, country: 'CH' }], cities))
      .toBe('lime_us_app_san_francisco_000: Switzerland\'s open data gives its rider maps\' bikes; its other bikes come from a public feed or PubliBike\'s own station list (velospotStations)');
    expect(bikesOnlyProblem([{ ...voiZone, country: 'CH' }], cities))
      .toBe('voi_us_app_384: Switzerland\'s open data gives its rider maps\' bikes; its other bikes come from a public feed or PubliBike\'s own station list (velospotStations)');
    const thun = { id: 'donkey_ch_thun', provider: 'donkey', country: 'CH', city: 'Thun', timeZone: 'Europe/Zurich', center: [46.758, 7.628],
      bounds: { south: 46.7232, north: 46.7902, west: 7.5892, east: 7.6743 },
      discoveryUrl: 'https://stables.donkey.bike/api/public/gbfs/3.0/donkey_thun/gbfs.json', bikesOnly: true, bikeStations: true };
    expect(bikesOnlyProblem([thun], cities)).toBeNull();
    // PubliBike's station bikes, read from its app's station list, a docked share's: in a Swiss area, by its name, or in
    // a town of bikes alone, whose middle is in none of them.
    const bern = { id: 'ch:bern', name: 'Bern', country: 'CH', center: [46.948, 7.4474], bounds: { south: 46.9, west: 7.35, north: 47, east: 7.55 } };
    const publibike = { id: 'publibike_ch_bikes', provider: 'publibike', country: 'CH', city: 'Bern', center: [46.9475, 7.4438],
      bounds: { south: 46.8622, north: 47.0255, west: 7.3285, east: 7.57 }, discoveryUrl: 'https://velospot.info/customer/public/api/pbvsng/stations',
      bikesOnly: true, dockedBikes: true, velospotStations: true };
    expect(bikesOnlyProblem([publibike], [...cities, bern])).toBeNull();
    expect(bikesOnlyProblem([{ ...publibike, city: 'Fribourg', center: [46.8004, 7.1435],
      bounds: { south: 46.7672, north: 46.8294, west: 7.0743, east: 7.1822 } }], [...cities, bern])).toBeNull();
    expect(bikesOnlyProblem([{ ...publibike, city: 'Köniz' }], [...cities, bern]))
      .toBe('ch:Köniz, a town of bikes alone, has its middle in ch:bern: name that town');
    expect(bikesOnlyProblem([{ ...publibike, dockedBikes: undefined }], [...cities, bern]))
      .toBe('publibike_ch_bikes: velospotStations is true, in Switzerland, on a docked share');
    expect(bikesOnlyProblem([{ ...system, dockedBikes: true, velospotStations: true }], cities))
      .toBe('lyft_us_san_francisco: velospotStations is true, in Switzerland, on a docked share');
    expect(bikesOnlyProblem([{ ...system, bikesOnly: undefined, city: 'Oakland' }], cities)).toBeNull();
    // The catalogs' own: their towns are those of the scooters, which they leave as they were.
    const systems = catalogSystems(countries.countries, readCatalog);
    const scooters = systems.filter(entry => !entry.bikesOnly);
    expect(systems.length).toBeGreaterThan(scooters.length);
    expect(bikesOnlyProblem(systems, scooterCities(swissAreas, scooters, countries.countries))).toBeNull();
  });

  it('lists the towns whose every bike share closes for the season, unless an app rents bikes there all year', () => {
    const countryList = [{ code: 'LT', catalog: 'x', source: 'lithuania' }];
    const pause = { from: '11-01', until: '04-01', timeZone: 'Europe/Vilnius' };
    const bounds = { south: 54.66, west: 25.24, north: 54.72, east: 25.32 };
    const cyclocity = { id: 'cyclocity_lt_vilnius', provider: 'cyclocity', country: 'LT', source: 'lithuania', city: 'Vilnius', center: [54.69, 25.28],
      bounds, seasonal: pause, bikesOnly: true };
    const seasons = (bikes, renting = []) => bikeSeasons(bikes, renting, countryList).map(({ id, pauses, feeds }) => ({ id, pauses, feeds }));
    expect(seasons([cyclocity])).toEqual([{ id: 'lt:Vilnius', pauses: [pause], feeds: [] }]);
    // A second bike share that stays out, in the town or in one its box meets, whose bikes may be in view.
    const allYear = { ...cyclocity, id: 'nextbike_lt', provider: 'nextbike', seasonal: undefined };
    expect(seasons([cyclocity, allYear])).toEqual([]);
    expect(seasons([cyclocity, { ...allYear, city: 'Trakai', bounds: { ...bounds, west: 24.8, east: 25.25 } }])).toEqual([]);
    expect(seasons([cyclocity, { ...allYear, city: 'Trakai', bounds: { ...bounds, west: 24.8, east: 25.2 } }]).map(town => town.id)).toEqual(['lt:Vilnius']);
    // An app that rents bikes beside its scooters: all year, or on a break of its own, which the apps then wait for too.
    const bolt = { ...cyclocity, id: 'bolt_lt_vilnius', provider: 'bolt', seasonal: undefined, bikesOnly: undefined };
    expect(seasons([cyclocity], [bolt])).toEqual([]);
    const winter = { ...pause, from: '12-01', until: '03-01' };
    expect(seasons([cyclocity], [{ ...bolt, seasonal: winter }]))
      .toEqual([{ id: 'lt:Vilnius', pauses: [pause], feeds: [{ id: 'lithuania:bolt_lt_vilnius', pause: winter }] }]);
  });

  it('adds only Lime app maps to Switzerland, each in the town of a Swiss area, and no town of its own', () => {
    const system = { id: 'lime_ch_app_kloten', provider: 'lime', country: 'CH', city: 'Kloten', center: [47.4659, 8.5887], limeAppMap: true };
    expect(swissCatalogProblem([system], swissAreas)).toBeNull();
    expect(swissCatalogProblem([{ ...system, limeAppMap: undefined }], swissAreas))
      .toBe('lime_ch_app_kloten: Switzerland\'s catalog lists only Lime app maps');
    expect(swissCatalogProblem([{ ...system, city: 'Atlantis' }], swissAreas))
      .toBe('lime_ch_app_kloten: data/swiss-scooter-areas.json has no town Atlantis');
    expect(swissCatalogProblem([{ ...system, center: [47.37, 8.54] }], swissAreas))
      .toBe('lime_ch_app_kloten: its centre is outside the bounds of ch:kloten');
    expect(swissCatalogProblem([{ ...system, country: 'DE', limeAppMap: undefined }], swissAreas)).toBeNull();
    // PubliBike's station bikes are bikes alone, which bikesOnlyProblem places.
    expect(swissCatalogProblem([{ ...system, limeAppMap: undefined, city: 'Fribourg', bikesOnly: true }], swissAreas)).toBeNull();
    const systems = catalogSystems(countries.countries, readCatalog);
    expect(swissCatalogProblem(systems, swissAreas)).toBeNull();
    const scooters = systems.filter(entry => !entry.bikesOnly);
    expect(scooterCities(swissAreas, scooters, countries.countries).filter(city => city.country === 'CH'))
      .toEqual(scooterCities(swissAreas, [], countries.countries));
  });

  it('keeps each system in the country of its catalog', () => {
    const misplaced = { systems: [{ ...canadianCatalog.systems[0], country: 'US' }] };
    expect(() => catalogSystems([canada], () => misplaced)).toThrow('bird_toronto is in US, not CA');
  });

  it('credits each app map read in a country in its attribution, and links it there wherever its map is linked', () => {
    // Week review of 24 November 2026, S3: RideMovi's rider map in Germany, Italy, Norway, Spain and Greece, and
    // Bird's in Austria, Spain and Portugal, were read but credited nowhere: not in X-Mobility-Data-Source, nor in
    // the map's or the apps' credits. A GBFS credit ("Spain: Bird, Hopp, Hoppy GBFS") does not name a map.
    const names = new Map(readJson('data/providers.json').map(provider => [provider.key, provider.name.split(' ')[0]]));
    const linksOf = country => country.credits.links ?? [];
    const linkedMaps = new Set(countries.countries.flatMap(linksOf).map(link => link.label.replace(/^[A-Z]{2}: /, '').split(' ')[0]));
    const read = new Set();
    const uncredited = new Set();
    for (const system of catalogSystems(countries.countries, readCatalog).filter(isAppMapSystem)) {
      const country = countries.countries.find(entry => entry.code === system.country);
      const code = country.credits.code ?? country.code;
      // Spin's areas are read from Bird's map.
      const name = system.birdAppArea ? 'Bird' : names.get(system.provider);
      read.add(`${code}: ${name}`);
      const maps = country.credits.attribution.split(';').filter(part => /\b(app|map)\b/.test(part));
      if (!maps.some(part => part.includes(name))) uncredited.add(`${code}: ${name} (attribution)`);
      if (linkedMaps.has(name) && !linksOf(country).some(link => link.label.startsWith(`${code}: ${name} `))) {
        uncredited.add(`${code}: ${name} (link)`);
      }
    }
    // Controls: Lime's rider map in Italy, JET's in Georgia.
    expect([...read]).toEqual(expect.arrayContaining(['IT: Lime', 'GE: JET', 'DE: RideMovi', 'AT: Bird']));
    expect([...uncredited].sort()).toEqual([]);
    // Tbilisi is read from JET's rider app, as Uzbekistan's towns are; Batumi from Go Jet's map.
    const labels = countryCreditLinks(countries.countries).map(link => link.label);
    expect(labels).toContain('UZ/GE: JET app');
    expect(labels.find(label => label.endsWith(': JET map'))).toMatch(/\/GE: JET map$/);
  });

  it('tells the day of the Canaries\' app maps in the islands\' time, an hour behind the mainland\'s', () => {
    // Without one, Dott's Playa de las Américas and Santa Cruz de Tenerife swept by Madrid's day, 07:00 to 20:00 on
    // the islands (week review of 24 November 2026, choice 8). Their GBFS feeds give their own.
    const canaries = catalogSystems(countries.countries, readCatalog)
      .filter(system => system.country === 'ES' && isAppMapSystem(system) && system.center[1] < -13);
    expect(canaries.map(system => system.id)).toEqual(expect.arrayContaining(
      ['dott_es_playa_de_las_americas', 'dott_es_santa_cruz_de_tenerife', 'ridemovi_es_playa_de_las_americas']));
    expect(canaries.filter(system => system.timeZone !== 'Atlantic/Canary').map(system => system.id)).toEqual([]);
  });

  it('joins a Lime market\'s local views along each row for iOS, and keeps every other area as it is', () => {
    const tile = (south, west) => ({ south, north: south + 1, west, east: west + 1 });
    const systems = [
      { provider: 'bird', bounds: tile(9, 9), areas: [{ bounds: tile(5, 5) }, { bounds: tile(6, 6) }] },
      { provider: 'lime', limeAppRegion: 'A', limeMapTiles: [tile(0, 0), tile(0, 1), tile(0, 2), tile(1, 0)] },
      { provider: 'lime', limeAppRegion: 'A', limeMapTiles: [tile(1, 1), tile(1, 3)] },
      { provider: 'lime', limeAppRegion: 'B', limeMapTiles: [tile(1, 4)] },
    ];
    expect(coverageAreas(systems)).toEqual([
      { provider: 'bird', bounds: tile(5, 5) }, { provider: 'bird', bounds: tile(6, 6) },
      { provider: 'lime', bounds: { south: 0, north: 1, west: 0, east: 3 } },
      { provider: 'lime', bounds: { south: 1, north: 2, west: 0, east: 2 } },
      { provider: 'lime', bounds: tile(1, 3) },
      { provider: 'lime', bounds: tile(1, 4) },
    ]);
  });
});

describe('data/app-bikes.json', () => {
  const systems = [{ id: 'voi_no_oslo' }, { id: 'ryde_no_baerum' }, { id: 'new_no_town' },
    { id: 'lime_no_app_bergen_000', limeMapTiles: [] }, { id: 'lime_no_app_bergen_001', limeMapTiles: [] }];
  const towns = [{ id: 'ch:zurich', providers: ['bolt', 'lime'] }];
  const file = { with: ['ryde_no_baerum'], without: ['voi_no_oslo', 'lime_no_app_bergen'], swissWithout: { 'ch:zurich': ['bolt'] } };

  it('leaves out of the feeds with bikes those known to list none, a Lime market whole, and keeps those not known', () => {
    expect(systemsWithBikes(systems, file).map(system => system.id)).toEqual(['ryde_no_baerum', 'new_no_town']);
  });

  it('names feeds and Swiss towns that exist, once each', () => {
    expect(appBikesProblem(file, systems, towns)).toBeNull();
    expect(appBikesProblem({ ...file, without: ['voi_no_gone'] }, systems, towns)).toMatch(/voi_no_gone is no feed of scooters/);
    expect(appBikesProblem({ ...file, without: ['ryde_no_baerum'] }, systems, towns)).toMatch(/ryde_no_baerum is listed twice/);
    expect(appBikesProblem({ ...file, swissWithout: { 'ch:chur': [] } }, systems, towns)).toMatch(/ch:chur is no Swiss town/);
    expect(appBikesProblem({ ...file, swissWithout: { 'ch:zurich': ['voi'] } }, systems, towns)).toMatch(/voi is not in ch:zurich/);
  });
});

describe('headerText', () => {
  it('writes an attribution in ASCII, as a header must be, and refuses one it cannot', () => {
    expect(headerText("Linköping's and Gävle's slow streets · ODbL – Métropole")).toBe("Linkoping's and Gavle's slow streets - ODbL - Metropole");
    expect(() => headerText('Seoul 서울')).toThrow(/Not ASCII/);
  });
});

// Beside Europe, North America, Oceania and the Middle East as country agents may add them; some
// country codes are those of catalogs to come.
const START_CANDIDATES = [
  { id: 'ch:zurich', country: 'CH', center: [47.3769, 8.5417] },
  { id: 'ch:st-gallen', country: 'CH', center: [47.4245, 9.3767] },
  { id: 'fr:Nice', country: 'FR', center: [43.7031, 7.2661] },
  { id: 'fr:Houilles', country: 'FR', center: [48.926, 2.188] },
  { id: 'de:Berlin', country: 'DE', center: [52.52, 13.405] },
  { id: 'ua:Kyiv', country: 'UA', center: [50.45, 30.5234] },
  { id: 'ca:on:toronto', country: 'CA', center: [43.6532, -79.3832] },
  { id: 'ca:qc:montreal', country: 'CA', center: [45.5019, -73.5674] },
  { id: 'us:tx:austin', country: 'US', center: [30.2672, -97.7431] },
  { id: 'us:or:portland', country: 'US', center: [45.5152, -122.6784] },
  { id: 'mx:cdmx', country: 'MX', center: [19.4326, -99.1332] },
  { id: 'nz:Auckland', country: 'NZ', center: [-36.8485, 174.7633] },
  { id: 'nz:Christchurch', country: 'NZ', center: [-43.5321, 172.6362] },
  { id: 'au:Sydney', country: 'AU', center: [-33.8688, 151.2093] },
  { id: 'au:Melbourne', country: 'AU', center: [-37.8136, 144.9631] },
  { id: 'il:Tel Aviv', country: 'IL', center: [32.0853, 34.7818] },
];
/** The id of the city the map opens on for a device in this time zone. */
const startId = (timeZone, cities = START_CANDIDATES) =>
  startCities(cities).find(({ zones }) => zones.includes(timeZone))?.city.id ?? null;

describe('startCities', () => {
  it('opens on the covered city nearest the main place of the zone, in its country', () => {
    expect(startId('Europe/Zurich')).toBe('ch:zurich');
    expect(startId('Europe/Berlin')).toBe('de:Berlin');
    // Paris itself has no shared scooters: the nearest town that has them.
    expect(startId('Europe/Paris')).toBe('fr:Houilles');
    expect(startId('America/Toronto')).toBe('ca:on:toronto');
    expect(startId('America/Mexico_City')).toBe('mx:cdmx');
    // A zone of the country without a city of its own opens on the country's nearest.
    expect(startId('America/Chicago')).toBe('us:tx:austin');
    expect(startId('America/Los_Angeles')).toBe('us:or:portland');
    expect(startId('America/Halifax')).toBe('ca:qc:montreal');
  });

  it('opens beyond Europe and North America as soon as a country there has a city', () => {
    expect(startId('Pacific/Auckland')).toBe('nz:Auckland');
    expect(startId('Asia/Jerusalem')).toBe('il:Tel Aviv');
    expect(startId('Australia/Sydney')).toBe('au:Sydney');
    // Perth has no city of its own: the nearest of Australia's.
    expect(startId('Australia/Perth')).toBe('au:Melbourne');
    expect(startId('Australia/Brisbane')).toBe('au:Sydney');
  });

  it('knows the older names a device may report', () => {
    expect(startId('Europe/Kiev')).toBe('ua:Kyiv');
    expect(startId('America/Montreal')).toBe('ca:on:toronto');
    expect(startId('US/Central')).toBe('us:tx:austin');
    expect(startId('Mexico/General')).toBe('mx:cdmx');
    expect(startId('Asia/Tel_Aviv')).toBe('il:Tel Aviv');
    expect(startId('Israel')).toBe('il:Tel Aviv');
    expect(startId('NZ')).toBe('nz:Auckland');
  });

  it('crosses a border only to a city within 150 km, where the country has none', () => {
    expect(startId('Europe/Monaco')).toBe('fr:Nice');
    expect(startId('Europe/Vaduz')).toBe('ch:st-gallen');
    expect(startId('Europe/Vienna')).toBeNull();
  });

  it('keeps Switzerland for zones it does not know or that have nothing near', () => {
    expect(startId('UTC')).toBeNull();
    expect(startId('Etc/UTC')).toBeNull();
    expect(startId('Factory')).toBeNull();
    expect(startId('Etc/GMT+5')).toBeNull();
    // Known, in a country with no city and none within 150 km.
    expect(startId('Asia/Tokyo')).toBeNull();
    expect(startId('Africa/Cairo')).toBeNull();
    // North America before any of its cities is covered.
    expect(startId('America/New_York', START_CANDIDATES.filter(({ country }) => !['US', 'CA', 'MX'].includes(country)))).toBeNull();
  });
});
