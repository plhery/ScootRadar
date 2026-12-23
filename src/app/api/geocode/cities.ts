import { COUNTRY_NAMES, COUNTRY_REGIONS, COUNTRY_SEARCH_WORDS, type CountryCode } from '@/generated/countries';
import { BIKE_CATALOG_CITIES, CATALOG_CITIES, isPointCovered } from '@/lib/catalogCoverage';
import type { CoveredCountry } from '@/lib/coveredCities';
import { REGIONAL_BIKE_CITIES, REGIONAL_SCOOTER_CITIES } from '@/lib/regionalScooterSystems';
import { ALL_VEHICLE_KINDS } from '@/lib/vehicleKinds';
import { searchText, searchWords, TYPED_WORD } from '@/lib/searchText';
import { outlinedTown } from '@/lib/townOutlines';
import { haversineM } from '@/lib/geo';
import { POSTCODE_AFTER_TOWN } from './addressFormats';

const MAX_CITIES = 5;

/** The languages the apps are shown in; a result's second line is written in the one asked for. */
export const GEOCODE_LANGUAGES = ['en', 'de', 'fr', 'it', 'nl', 'nb', 'pt', 'es', 'is'] as const;
export type GeocodeLanguage = typeof GEOCODE_LANGUAGES[number];


// What the Swiss cities are called in the other languages of the app, and how
// they are typed without an umlaut. The regional catalogues carry their own aliases.
const SWISS_ALIASES: Record<string, string[]> = {
  'ch:basel': ['Bâle', 'Basilea', 'Basle'],
  'ch:bern': ['Berne', 'Berna'],
  'ch:biel': ['Biel', 'Bienne', 'Bienna'],
  'ch:gossau': ['Gossau SG'],
  'ch:schaffhausen': ['Schaffhouse', 'Sciaffusa'],
  'ch:sion': ['Sitten'],
  'ch:st-gallen': ['Sankt Gallen', 'Saint-Gall', 'San Gallo'],
  'ch:wadenswil': ['Waedenswil', 'Richterswil'],
  'ch:wil': ['Wil SG', 'Bronschhofen'],
  'ch:winterthur': ['Winterthour'],
  'ch:zurich': ['Zuerich', 'Zurigo'],
};

const REGIONAL_ALIASES = new Map([...REGIONAL_SCOOTER_CITIES, ...REGIONAL_BIKE_CITIES].map(city => [city.id, city.aliases ?? []]));
// The state or province of a city in a country that lists them: "OR" for Portland, Oregon.
const REGIONS = new Map([...REGIONAL_SCOOTER_CITIES, ...REGIONAL_BIKE_CITIES].flatMap(city => city.region ? [[city.id, city.region] as const] : []));

// Every city with scooter data, Swiss ones included, with all the names it
// answers to: "Zürich" is also found as "Zurich", "Zuerich" and "Zurigo". A
// catalog's aliases are its city's other names: "NYC" and "Brooklyn" for New
// York, where its catalog gives them; "Portland, OR" answers to "Portland" too.
const named = (city: typeof CATALOG_CITIES[number]) => ({
  ...city,
  region: REGIONS.get(city.id),
  names: [city.city, ...(SWISS_ALIASES[city.id] ?? []), ...(REGIONAL_ALIASES.get(city.id) ?? [])]
    .map(name => searchWords(name)),
});
const CITIES = CATALOG_CITIES.map(named);
// With the towns of bikes alone, as Paris, for the website, which shows them (docs/bikes-catalog-plan.md).
const CITIES_WITH_BIKE_TOWNS = [...CITIES, ...BIKE_CATALOG_CITIES.map(city => ({ ...named(city), bikeTown: true }))];

/** A country, or a state or province of one, typed beside a city: "Lindau Deutschland", "Portland, OR". */
export interface Qualifier {
  country: CountryCode;
  region?: string;
}

// What says which country or state a city is in, as typed: a country's words in
// the languages of the app, and a state's or a province's code and names. A
// table rather than Intl.DisplayNames, whose locale data is not a given on the
// server. All are in data/countries.json.
const QUALIFIERS = (() => {
  const qualifiers = new Map<string, Qualifier[]>();
  const add = (words: string, qualifier: Qualifier) => {
    const key = searchText(words);
    const known = qualifiers.get(key) ?? [];
    const same = known.some(({ country, region }) => country === qualifier.country && region === qualifier.region);
    if (key && !same) qualifiers.set(key, [...known, qualifier]);
  };
  for (const [country, words] of Object.entries(COUNTRY_SEARCH_WORDS) as [CountryCode, readonly string[]][]) {
    for (const word of words) add(word, { country });
  }
  for (const [country, regions] of Object.entries(COUNTRY_REGIONS) as [CountryCode, typeof COUNTRY_REGIONS[CountryCode]][]) {
    for (const { code, name, names } of regions?.list ?? []) {
      for (const words of [code, name, ...Object.values(names ?? {})]) add(words, { country, region: code });
    }
  }
  return qualifiers;
})();

// Names that end in what is also a country's or a state's name, and so say no
// country: Staten Island is no town in Iceland (Ísland), New England none in
// England, New Mexico none in Mexico, New South Wales none in Wales. The names
// of the states and provinces are such names too, and those of the cities, but
// for a city in the country or state its name ends with: "Austin TX" is Austin
// in Texas, whichever way it is read.
const NAMES_OF_NO_CITY = [
  'Staten Island', 'Long Island', 'Rhode Island', 'Vancouver Island', 'Prince Edward Island', 'New England', 'New Mexico',
  'Ciudad de Mexico', 'Estado de Mexico', 'Baja California', 'West Virginia', 'Kansas City', 'New South Wales',
  ...Object.values(COUNTRY_REGIONS).flatMap(regions => (regions?.list ?? []).flatMap(({ name, names }) => [name, ...Object.values(names ?? {})])),
];
const KNOWN_NAMES = (() => {
  const known = new Map<string, ({ country: CountryCode; region?: string } | null)[]>();
  const add = (name: string, city: { country: CountryCode; region?: string } | null) => {
    if (name.includes(' ')) known.set(name, [...(known.get(name) ?? []), city]);
  };
  for (const name of NAMES_OF_NO_CITY) add(searchText(name), null);
  for (const city of CITIES) for (const parts of city.names) add(parts.join(' '), city);
  return known;
})();
const LONGEST_QUALIFIER = Math.max(1, ...[...QUALIFIERS.keys()].map(key => key.split(' ').length));
const LONGEST_KNOWN_NAME = Math.max(1, ...[...KNOWN_NAMES.keys()].map(name => name.split(' ').length));

/** How many words at the end of a part of a query say a country or a state: those of the longest such name, unless a longer name known otherwise ends the part. */
function qualifierAtEnd(part: readonly string[]): number {
  let count = Math.min(LONGEST_QUALIFIER, part.length);
  while (count > 0 && !QUALIFIERS.has(part.slice(-count).join(' '))) count--;
  const qualifier = QUALIFIERS.get(part.slice(-count).join(' '));
  for (let longer = count + 1; qualifier && longer <= Math.min(LONGEST_KNOWN_NAME, part.length); longer++) {
    const owners = KNOWN_NAMES.get(part.slice(-longer).join(' ')) ?? [];
    if (owners.some(city => !city || !inQualified([qualifier], city))) return 0;
  }
  return count;
}

/** A word of a query, as the catalogue writes it, with where it is in the query. */
interface QueryWord {
  word: string;
  start: number;
  end: number;
  /** Whether a comma comes before it. */
  afterComma: boolean;
}

// Initials written with full stops are one word: "D.C." is DC, "U.S.A." is USA. Arabic's
// comma and East Asia's are commas: "شارع الشيخ زايد، دبي" is an address in Dubai.
function plainQuery(query: string): string {
  return query.replace(/(?<![\p{L}\p{N}])(\p{L})\.(?=\p{L}(?:\.|(?![\p{L}\p{N}])))/gu, '$1').replace(/[،，、]/g, ',');
}

function queryWords(query: string): QueryWord[] {
  let previousEnd = 0;
  return [...query.matchAll(TYPED_WORD)].flatMap(match => {
    const afterComma = query.slice(previousEnd, match.index).includes(',');
    previousEnd = match.index + match[0].length;
    return searchWords(match[0])
      .map((word, index) => ({ word, start: match.index, end: previousEnd, afterComma: afterComma && index === 0 }));
  });
}

/**
 * The countries and states typed at the end of a query, up to two of them, and
 * how many of its words come before them: "Portland, OR, USA" is Portland in
 * Oregon in the US. A country or a state is said only at the end, and after a
 * place: "Staten Island" is no place in Iceland, nor "Washington" alone the state.
 */
function qualifiersAtEnd(words: readonly QueryWord[]): { count: number; qualifiers: Qualifier[][] } {
  let count = words.length;
  const qualifiers: Qualifier[][] = [];
  while (qualifiers.length < 2) {
    let partStart = count - 1;
    while (partStart > 0 && !words[partStart].afterComma) partStart--;
    const part = words.slice(Math.max(0, partStart), count).map(({ word }) => word);
    const length = qualifierAtEnd(part);
    if (!length || length >= count) break;
    const options = QUALIFIERS.get(part.slice(-length).join(' '))!;
    // A state before its country, not before another state: "Washington, DC" is no city in two states.
    if (qualifiers.length && !options.some(option => option.region &&
      qualifiers[0].some(({ country, region }) => !region && country === option.country))) break;
    qualifiers.push(options);
    count -= length;
  }
  return { count, qualifiers };
}

/** Whether a city is in every country or state typed beside it. */
function inQualified(qualifiers: readonly Qualifier[][], city: { country: string; region?: string }): boolean {
  return qualifiers.every(options => options.some(({ country, region }) =>
    country === city.country && (!region || region === city.region)));
}

/** What is typed before the countries and states that end it, and those: "austin" and Texas for "Austin TX". */
export interface QualifiedQuery {
  words: string[];
  qualifiers: Qualifier[][];
}

/** A query ended by countries or states, as the catalog's cities are read: "Austin TX", "Rothschild Wisconsin". None for others. */
export function qualifiedQuery(query: string): QualifiedQuery | null {
  const words = queryWords(plainQuery(query));
  const { count, qualifiers } = qualifiersAtEnd(words);
  return qualifiers.length ? { words: words.slice(0, count).map(({ word }) => word), qualifiers } : null;
}

/** The words of a qualified query that name a place, where the place is in the countries and states typed after them. */
export function wordsNaming(query: QualifiedQuery, country: string, region: string): string[] | null {
  return inQualified(query.qualifiers, { country, region }) ? query.words : null;
}

export interface CityMatch {
  lat: number;
  lng: number;
  display_name: string;
  title: string;
  subtitle: string;
  covered: boolean;
  /**
   * A town of bikes alone, chosen as a whole: the map page knows the scooter towns' centres (COVERED_CITIES) but not
   * these, so the row says so, and the map opens at the town as for a scooter city (places.ts, toPlace).
   */
  city?: true;
}

/** A city with scooter data a query names, and whether it names it in full rather than by its start. */
export interface NamedCity {
  city: CityMatch;
  exact: boolean;
  country: CoveredCountry;
}

/**
 * The cities with scooter data that a query names, found without a geocoding
 * request: a city typed in full first, then those that only start like it, by name.
 * The second line is the country in the language asked for.
 */
export function searchCoveredCities(query: string, language: GeocodeLanguage = 'en', bikes = false): CityMatch[] {
  return namedCities(query, language, bikes).map(({ city }) => city);
}

/**
 * searchCoveredCities, saying of each city whether it was typed in full. With `bikes`, as the website asks, the
 * towns of bikes alone too, each covered.
 */
export function namedCities(query: string, language: GeocodeLanguage = 'en', bikes = false): NamedCity[] {
  const cities = bikes ? CITIES_WITH_BIKE_TOWNS : CITIES;
  const words = queryWords(plainQuery(query));
  const { count, qualifiers } = qualifiersAtEnd(words);
  const find = (cityWords: string[], within: Qualifier[][]) => cityWords.join('').length < 2 ? [] : cities
    .filter(city => inQualified(within, city) && city.names.some(parts =>
      cityWords.every(word => parts.some(part => part.startsWith(word)))));
  const qualified = words.slice(0, count).map(({ word }) => word);
  // What is typed with a country or a state none of its cities starts like is
  // read whole: "Pilar de la" is on its way to Pilar de la Horadada, not in Louisiana.
  let cityWords = qualified;
  let found = find(qualified, qualifiers);
  if (!found.length && qualifiers.length) {
    cityWords = words.map(({ word }) => word);
    found = find(cityWords, []);
  }

  const typed = cityWords.join(' ');
  // A city found by its own name comes before one found only by another name, whose words
  // may be common ones: "St" is on its way to St. Gallen before Michigan State University.
  const byOwnName = (city: typeof CITIES[number]) => cityWords.every(word => city.names[0].some(part => part.startsWith(word)));
  return found
    .map(city => ({ city, exact: city.names.some(parts => parts.join(' ') === typed), own: byOwnName(city) }))
    .sort((a, b) => Number(b.exact) - Number(a.exact) || Number(b.own) - Number(a.own) || a.city.city.localeCompare(b.city.city))
    .slice(0, MAX_CITIES)
    .map(({ city, exact }) => ({
      city: {
        lat: city.center[0],
        lng: city.center[1],
        // Decoded by app versions that predate title and subtitle; those always received English.
        display_name: `${city.city}, ${COUNTRY_NAMES[city.country].en}`,
        title: city.city,
        subtitle: COUNTRY_NAMES[city.country][language],
        covered: isPointCovered(city.center[0], city.center[1], bikes ? ALL_VEHICLE_KINDS : undefined),
        ...('bikeTown' in city ? { city: true as const } : {}),
      },
      exact,
      country: city.country,
    }));
}

/** A city's own name without the state the catalog writes after it: "Portland" for "Portland, OR". */
function townName(city: typeof CITIES[number]): string {
  return city.region && city.city.endsWith(`, ${city.region}`) ? city.city.slice(0, -city.region.length - 2) : city.city;
}

/**
 * The catalog's name for a town of its country that a geocoder names in another script, as
 * the apps' languages write it: "Kiryat Ono" for "קרית אונו", by one of the town's names,
 * the nearest where two towns share it, or by the outline holding the place.
 */
export function catalogTownName(name: string, country: string, lat: number, lng: number): string | undefined {
  const words = searchText(name);
  const inCountry = CITIES.filter(city => city.country === country);
  const named = inCountry.filter(city => city.names.some(parts => parts.join(' ') === words));
  const distance = (city: typeof CITIES[number]) => haversineM(lat, lng, city.center[0], city.center[1]);
  const city = named.length
    ? named.reduce((nearest, other) => distance(other) < distance(nearest) ? other : nearest)
    : outlinedTown(inCountry, lat, lng);
  return city && townName(city);
}

// Words that tie a city's name to the street before it: "10 Rue de Lyon" is no address in Lyon.
const LINKING_WORDS = new Set([
  'a', 'al', 'am', 'an', 'au', 'aux', 'bei', 'd', 'da', 'das', 'de', 'dei', 'del', 'della', 'der', 'des', 'di', 'do',
  'dos', 'du', 'en', 'im', 'in', 'l', 'la', 'le', 'les', 'of', 'sur', 'van', 'vom', 'von', 'y', 'zum', 'zur',
]);

interface AddressCityName {
  center: [number, number];
  id: string;
  country: CountryCode;
  region?: string;
  parts: string[];
  /** A short name of its own, which places no address in the city but says that the name is not another's alone. */
  short?: true;
}

// The names an address is placed in a city by: its own, without the state that
// may follow it ("Portland" for "Portland, OR"), and its other names. Not a short
// name of its own that other towns also have: "Freiburg" is Freiburg im Breisgau's,
// and Fribourg's in German. It counts against another town of the name: "Halle" is
// Halle (Saale)'s too, not the Belgian town's alone.
const addressNames = (cities: typeof CITIES): AddressCityName[] => cities.flatMap(city => {
  const own = searchWords(townName(city));
  const shortened = (name: string[]) => name.length < own.length && name.every((part, index) => part === own[index]);
  const regional = (REGIONAL_ALIASES.get(city.id) ?? []).map(alias => searchWords(alias));
  return [own, ...(SWISS_ALIASES[city.id] ?? []).map(alias => searchWords(alias)), ...regional]
    .map((parts, index) => ({ center: city.center, id: city.id, country: city.country, region: city.region, parts,
      ...(index > 0 && regional.includes(parts) && shortened(parts) ? { short: true as const } : {}) }));
});

/** The names that are one city's only: not Tenerife, the name of two, nor Portland, unless a state says which. */
function ownNames(names: readonly AddressCityName[]): AddressCityName[] {
  const cities = new Map<string, Set<string>>();
  for (const { id, parts } of names) cities.set(parts.join(' '), (cities.get(parts.join(' ')) ?? new Set()).add(id));
  return names.filter(({ parts, short }) => !short && cities.get(parts.join(' '))?.size === 1);
}

/** The names an address is read by: every one, for a state typed after it to choose from, and those of one city alone. */
const addressCities = (cities: typeof CITIES) => {
  const all = addressNames(cities);
  return { all, own: ownNames(all) };
};
const ADDRESS_CITIES = addressCities(CITIES);
// With the towns of bikes alone, for the website and the apps that show them: "Pilatusstrasse 10, Luzern" over Zürich.
const ADDRESS_CITIES_WITH_BIKE_TOWNS = addressCities(CITIES_WITH_BIKE_TOWNS);

/**
 * An address typed with the city it is in, and the centre of that city:
 * "Bahnhofstrasse 10, Biel" is "Bahnhofstrasse 10" in Biel. The city is a city
 * with scooter data, or with `bikes` a town of bikes alone too, written after a
 * comma or after a house number, or first and followed by a comma; its state or country may follow it, and say which of
 * two towns of a name it is, and a postcode written after the town
 * (addressFormats.ts). Not "Via Roma" nor "Bristol Road": streets named after a
 * city, wherever they are. `town` is the city's name as typed: another of its name, not of the list, may be close
 * to the map, as Baden in Aargau to Zürich.
 */
export function cityOfAddress(typed: string, bikes = false): AddressInCity | null {
  const cities = bikes ? ADDRESS_CITIES_WITH_BIKE_TOWNS : ADDRESS_CITIES;
  const query = plainQuery(typed);
  // "1100 Congress Ave, Austin, TX 78701", "George St, Sydney NSW 2000" and "10 Queen Street, Auckland 1010":
  // the city before its state and postcode.
  const withoutPostcode = query.replace(POSTCODE_AFTER_TOWN, '');
  const words = queryWords(withoutPostcode);
  const { count, qualifiers } = qualifiersAtEnd(words);
  if (qualifiers.length) {
    const names = ownNames(cities.all.filter(name => inQualified(qualifiers, name)));
    const inCity = addressIn(withoutPostcode.slice(0, words[count].start), names, true);
    if (inCity) return { ...inCity, qualified: true };
  }
  // Only a city the postcode follows: in "Zürich, Langstrasse 1200", 1200 is the house number.
  const beforePostcode = withoutPostcode === query ? null : addressIn(withoutPostcode, cities.own, false, false);
  return beforePostcode ?? addressIn(query, cities.own, false);
}

// "5400", "114 55" and "1012 AB", at the end of an address its town follows. No house number is so long in the countries
// that write it after the street.
const POSTCODE_BEFORE_TOWN = /(?:\d{4,}|\d{3} \d{2}|\d{4} ?[a-z]{2})$/i;

interface AddressInCity {
  address: string;
  center: [number, number];
  town: string;
  /** What was typed with the town before the address, or as typed with a postcode, which says which town it is. */
  townFirst: string;
  /** With its state or its country, which says which town of the name it is. */
  qualified?: true;
}

/** An address typed with one of these cities; with a state or a country after it, when qualified; after the address only, unless cityFirst. */
function addressIn(
  query: string,
  names: readonly AddressCityName[],
  qualified: boolean,
  cityFirst = true
): AddressInCity | null {
  const words = queryWords(query);
  const between = (before: number, after: number) => query.slice(words[before].end, words[after].start);
  const found = names.flatMap(({ center, parts }) => {
    const count = parts.length;
    if (count >= words.length) return [];
    // A city named as a state or a country is that city, with no state after it, only after a house number:
    // "1600 Pennsylvania Ave, Washington" is in Washington, DC, and "Seattle, Washington" in the state.
    const alsoQualifier = !qualified && QUALIFIERS.has(parts.join(' '));
    const last = words.length - count;
    if (parts.every((part, index) => words[last + index].word === part)) {
      const address = query.slice(0, words[last].start).replace(/[^\p{L}\p{M}\p{N}]+$/u, '');
      const afterComma = between(last - 1, last).includes(',');
      const afterNumber = /\d/.test(address) && !LINKING_WORDS.has(words[last - 1].word);
      const townFirst = POSTCODE_BEFORE_TOWN.test(address) ? query : `${query.slice(words[last].start).trim()}, ${address}`;
      return (afterComma && !alsoQualifier) || afterNumber ? [{ center, count, address, town: parts.join(' '), townFirst }] : [];
    }
    if (cityFirst && parts.every((part, index) => words[index].word === part) && between(count - 1, count).includes(',')) {
      const address = query.slice(words[count].start).trim();
      return !alsoQualifier || /\d/.test(address) ? [{ center, count, address, town: parts.join(' '), townFirst: query }] : [];
    }
    return [];
  })
    // "Brighton and Hove" rather than "Hove".
    .sort((a, b) => b.count - a.count)[0];
  return found && found.address.length >= 2 ? { address: found.address, center: found.center, town: found.town, townFirst: found.townFirst } : null;
}
