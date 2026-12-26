import { describe, expect, it } from 'vitest';
import { cityOfAddress, GEOCODE_LANGUAGES, namedCities, searchCoveredCities } from '@/app/api/geocode/cities';
import { COVERED_CITIES } from '@/lib/coveredCities';
import { searchRegionalScooterCities } from '@/lib/regionalScooterSystems';

const names = (query: string) => searchCoveredCities(query).map(city => city.display_name);

describe('searchCoveredCities', () => {
  it('finds a city with scooter data by its name, before a city in another country that only starts like it', () => {
    expect(searchCoveredCities('Biel')).toEqual([
      { lat: 47.1368, lng: 7.2468, display_name: 'Biel/Bienne, Switzerland', title: 'Biel/Bienne', subtitle: 'Switzerland', covered: true },
      { lat: 52.024, lng: 8.5372, display_name: 'Bielefeld, Germany', title: 'Bielefeld', subtitle: 'Germany', covered: true },
      { lat: 49.82245, lng: 19.04686, display_name: 'Bielsko-Biała, Poland', title: 'Bielsko-Biała', subtitle: 'Poland', covered: true },
    ]);
    expect(searchCoveredCities('Roma')).toEqual([
      { lat: 41.89332, lng: 12.48293, display_name: 'Roma, Italy', title: 'Roma', subtitle: 'Italy', covered: true },
      { lat: 47.5654, lng: 9.3776, display_name: 'Romanshorn, Switzerland', title: 'Romanshorn', subtitle: 'Switzerland', covered: true },
    ]);
    expect(names('Bern')).toEqual(['Bern, Switzerland']);
    expect(names('Zürich')).toEqual(['Zürich, Switzerland']);
    expect(names('basel')).toEqual(['Basel, Switzerland']);
    expect(names('Winterthur')).toEqual(['Winterthur, Switzerland']);
  });

  it.each([
    ['Zurich', 'Zürich'], ['Zuerich', 'Zürich'], ['Zurigo', 'Zürich'], ['ZÜRICH', 'Zürich'],
    ['Bienne', 'Biel/Bienne'], ['Biel/Bienne', 'Biel/Bienne'], ['Biel Bienne', 'Biel/Bienne'],
    ['Berne', 'Bern'], ['Berna', 'Bern'], ['Bâle', 'Basel'], ['Basilea', 'Basel'],
    ['St. Gallen', 'St. Gallen'], ['St.Gallen', 'St. Gallen'], ['St Gallen', 'St. Gallen'],
    ['Sankt Gallen', 'St. Gallen'], ['Saint-Gall', 'St. Gallen'], ['San Gallo', 'St. Gallen'],
    ['Winterthour', 'Winterthur'], ['Schaffhouse', 'Schaffhausen'], ['Effretikon', 'Illnau-Effretikon'],
    ['Waedenswil', 'Wädenswil'], ['Richterswil', 'Wädenswil'], ['Wil SG', 'Wil'], ['Gossau SG', 'Gossau'],
    ['Sion', 'Sion'], ['Sitten', 'Sion'],
    ['Munich', 'München'], ['Muenchen', 'München'], ['Rome', 'Roma'], ['Cologne', 'Köln'], ['koln', 'Köln'],
    ['Hanover', 'Hannover'], ['Tuebingen', 'Tübingen'], ['Muenster', 'Münster'], ['Ludwigshafen', 'Ludwigshafen am Rhein'],
  ])('finds "%s" as %s', (query, title) => {
    expect(searchCoveredCities(query)[0].title).toBe(title);
  });

  it('lists the cities a few letters could become, a city typed in full first and the others by name', () => {
    expect(names('Ber')).toEqual(['Bergamo, Italy', 'Bergen, Norway', 'Berkeley, CA, United States', 'Berlin, Germany', 'Bern, Switzerland']);
    // Baton Rouge, La Roche-sur-Yon, Le Chesnay-Rocquencourt, Little Rock and Marly-le-Roi by a later word; five at
    // most, so New Rochelle, Roanoke, Rochester, Roma and Romanshorn wait for a third letter, and Rhodes, found by its
    // Greek name, Rodos, and Thessaloniki, by its old name, Salonica, come after the cities found by their own names.
    expect(names('Ro')).toEqual([
      'Baton Rouge, LA, United States', 'La Roche-sur-Yon, France', 'Le Chesnay-Rocquencourt, France',
      'Little Rock, AR, United States', 'Marly-le-Roi, France',
    ]);
    expect(names('Rochester')).toEqual(['Rochester, MN, United States', 'Rochester, NY, United States']);
    expect(names('Rod')).toEqual(['Rhodes, Greece']);
    expect(names('Salo')).toEqual(['Salo, Finland', 'Thessaloniki, Greece']);
    expect(names('Rom')).toEqual(['Roma, Italy', 'Romanshorn, Switzerland']);
    expect(names('Roma')).toEqual(['Roma, Italy', 'Romanshorn, Switzerland']);
    // Saint-Herblain, by a later word, and Vestmannaeyjar, by its island, Heimaey, wait for a third letter.
    expect(names('He')).toEqual([
      'Cleveland Heights, OH, United States', 'Heidelberg, Germany', 'Heilbronn, Germany', 'Hellissandur, Iceland', 'Helsingborg, Sweden',
    ]);
    expect(names('Herb')).toContain('Saint-Herblain, France');
    expect(names('Hei')).toContain('Vestmannaeyjar, Iceland');
    expect(searchCoveredCities('B')).toEqual([]);
    expect(searchCoveredCities('a').length).toBe(0);
  });

  it('returns five cities at most', () => {
    // Two initials: every city with a word that starts with a B, more than five of them.
    expect(names('B B')).toEqual([
      'Baden, Austria', 'Bærum, Norway', 'Baku, Azerbaijan', 'Balneário Camboriú, Brazil', 'Baltimore, MD, United States',
    ]);
  });

  it('takes a country typed beside the city, in any language of the app', () => {
    expect(names('Biel Schweiz')).toEqual(['Biel/Bienne, Switzerland']);
    expect(names('Biel Suisse')).toEqual(['Biel/Bienne, Switzerland']);
    expect(names('Ber Germany')).toEqual(['Berlin, Germany']);
    expect(names('Ber Svizzera')).toEqual(['Bern, Switzerland']);
    expect(names('Leipzig Deutschland')).toEqual(['Leipzig, Germany']);
    expect(names('Roma Svizzera')).toEqual(['Romanshorn, Switzerland']);
    expect(names('Lyon Italia')).toEqual([]);
    // A country alone names no city.
    expect(names('Schweiz')).toEqual([]);
  });

  it('takes a country named in several words', () => {
    for (const query of ['Bath United Kingdom', 'Bath, Great Britain', 'Bath Royaume-Uni', 'Bath Reino Unido', 'Bath Vereinigtes Königreich']) {
      expect(names(query), query).toEqual(['Bath, United Kingdom']);
    }
    expect(names('Portland, United States')).toEqual(['Portland, OR, United States']);
    expect(names('Portland Estados Unidos')).toEqual(['Portland, OR, United States']);
    expect(names('Bath United States')).toEqual([]);
    expect(searchRegionalScooterCities('Bath United Kingdom').map(({ display_name }) => display_name)).toEqual(['Bath, United Kingdom']);
    expect(searchRegionalScooterCities('Portland États-Unis').map(({ display_name }) => display_name)).toEqual(['Portland, OR, United States']);
  });

  it('writes the country in the language asked for, and English when none is', () => {
    const lines = (query: string, language?: 'en' | 'de' | 'fr' | 'it') =>
      searchCoveredCities(query, language).map(city => `${city.title} / ${city.subtitle}`);
    expect(lines('Ber')).toEqual(['Bergamo / Italy', 'Bergen / Norway', 'Berkeley, CA / United States', 'Berlin / Germany', 'Bern / Switzerland']);
    expect(lines('Ber', 'en')).toEqual(['Bergamo / Italy', 'Bergen / Norway', 'Berkeley, CA / United States', 'Berlin / Germany', 'Bern / Switzerland']);
    expect(lines('Ber', 'de')).toEqual(['Bergamo / Italien', 'Bergen / Norwegen', 'Berkeley, CA / Vereinigte Staaten', 'Berlin / Deutschland', 'Bern / Schweiz']);
    expect(lines('Ber', 'fr')).toEqual(['Bergamo / Italie', 'Bergen / Norvège', 'Berkeley, CA / États-Unis', 'Berlin / Allemagne', 'Bern / Suisse']);
    expect(lines('Ber', 'it')).toEqual(['Bergamo / Italia', 'Bergen / Norvegia', 'Berkeley, CA / Stati Uniti', 'Berlin / Germania', 'Bern / Svizzera']);
    expect(lines('Lyon', 'de')).toEqual(['Lyon / Frankreich']);
    expect(lines('Lyon', 'fr')).toEqual(['Lyon / France']);
    expect(lines('Lyon', 'it')).toEqual(['Lyon / Francia']);
    expect(lines('Rome', 'de')).toEqual(['Roma / Italien']);
    expect(lines('Rome', 'fr')).toEqual(['Roma / Italie']);
    expect(lines('Rome', 'it')).toEqual(['Roma / Italia']);
  });

  it('keeps display_name in English in every language, as older app versions decode it', () => {
    for (const language of GEOCODE_LANGUAGES) {
      expect(searchCoveredCities('Munich', language)[0].display_name, language).toBe('München, Germany');
      expect(searchCoveredCities('Zürich', language)[0].display_name, language).toBe('Zürich, Switzerland');
    }
  });

  it('names countries as the "Cities with scooters" chips of the web app do', () => {
    // src/lib/places.ts asks Intl.DisplayNames; a typed city and a chip must read the same.
    for (const language of GEOCODE_LANGUAGES) {
      const regions = new Intl.DisplayNames(`${language}-CH`, { type: 'region' });
      for (const [query, country] of [['Zürich', 'CH'], ['Lyon', 'FR'], ['Berlin', 'DE'], ['Roma', 'IT'], ['Uppsala', 'SE'], ['Rīga', 'LV'], ['Kraków', 'PL'], ['Pécs', 'HU'], ['Piraeus', 'GR'], ['Limassol', 'CY'], ['Mariehamn', 'FI'], ['Rijeka', 'HR'], ['Kyiv', 'UA']]) {
        expect(searchCoveredCities(query, language)[0].subtitle, `${country} in ${language}`).toBe(regions.of(country));
      }
    }
  });

  it('finds a Greek town by its Greek name as by its Latin ones, with or without accents', () => {
    for (const [query, title] of [['Πειραιάς', 'Piraeus'], ['πειραιας', 'Piraeus'], ['Peiraias', 'Piraeus'], ['Ρόδος', 'Rhodes'],
      ['ΡΟΔΟΣ', 'Rhodes'], ['Φαληρ', 'Faliraki'], ['Rhodes Ελλάδα', 'Rhodes'], ['Ρέθυμνο', 'Rethymno'], ['Κως', 'Kos'], ['Ζάκυνθος', 'Zakynthos'], ['Αργοστόλι', 'Argostoli'], ['Cephalonia', 'Argostoli'],
      ['Κεφαλονιά Hellas', 'Argostoli'], ['Ιωάννινα', 'Ioannina'], ['Giannena Hellas', 'Ioannina']]) {
      expect(searchCoveredCities(query)[0]?.title, query).toBe(title);
    }
    expect(searchCoveredCities('Ρόδος', 'de')[0].subtitle).toBe('Griechenland');
    expect(searchCoveredCities('Πειραιάς Italia')).toEqual([]);
    // A country alone names no city.
    expect(searchCoveredCities('Ελλάδα')).toEqual([]);
  });

  it('finds the Uzbek and Georgian towns by their names in the languages of the app, and Uzbekistan as "uz"', () => {
    for (const [query, title] of [['Taschkent', 'Tashkent'], ['Tachkent', 'Tashkent'], ['Tasjkent', 'Tashkent'], ['Taskent', 'Tashkent'],
      ['Toshkent', 'Tashkent'], ['Tashkent uz', 'Tashkent'], ['Buchara', 'Bukhara'], ['Boukhara', 'Bukhara'], ['Bujara', 'Bukhara'],
      ['Andischan', 'Andijan'], ['Ferghana', 'Fergana'], ['Tschirtschik', 'Chirchiq'], ['Tiflis', 'Tbilisi'], ['Batum', 'Batumi']]) {
      expect(searchCoveredCities(query)[0]?.title, query).toBe(title);
    }
    expect(searchCoveredCities('Taschkent', 'de')[0].subtitle).toBe('Usbekistan');
  });

  it('finds a Cypriot town by its English, Greek or transliterated name, and Cyprus in Greek and Turkish', () => {
    for (const [query, title] of [['Paphos', 'Paphos'], ['Pafos', 'Paphos'], ['Πάφος', 'Paphos'], ['παφοσ', 'Paphos'],
      ['Paphos Κύπρος', 'Paphos'], ['Limassol', 'Limassol'], ['Lemesos', 'Limassol'], ['Λεμεσός', 'Limassol'], ['ΛΕΜΕΣΟΣ', 'Limassol'],
      ['Limassol Kıbrıs', 'Limassol'], ['Lemesos KIBRIS', 'Limassol'], ['Limassol kibris', 'Limassol'], ['Lemesos Kypros', 'Limassol']]) {
      expect(searchCoveredCities(query)[0]?.title, query).toBe(title);
    }
    expect(searchCoveredCities('Λεμεσός', 'is')[0].subtitle).toBe('Kýpur');
    expect(searchCoveredCities('Paphos Ελλάδα')).toEqual([]);
    // A country alone names no city.
    expect(searchCoveredCities('Κύπρος')).toEqual([]);
    expect(searchCoveredCities('Kıbrıs')).toEqual([]);
  });

  it('finds Mariehamn by its Swedish or Finnish name, or by Åland, and Finland as Suomi', () => {
    for (const [query, title] of [['Mariehamn', 'Mariehamn'], ['Maarianhamina', 'Mariehamn'], ['mariehamn suomi', 'Mariehamn'],
      ['Maarianhamina Finnland', 'Mariehamn'], ['Åland', 'Mariehamn'], ['Aland', 'Mariehamn'], ['ÅLAND Finland', 'Mariehamn'],
      ['Ahvenanmaa', 'Mariehamn'], ['Ahvenanmaa Suomi', 'Mariehamn'], ['Mariehamn Finlândia', 'Mariehamn']]) {
      expect(searchCoveredCities(query)[0]?.title, query).toBe(title);
    }
    expect(searchCoveredCities('Åland', 'fr')[0].subtitle).toBe('Finlande');
    expect(searchCoveredCities('Mariehamn Sverige')).toEqual([]);
    // A country alone names no city.
    expect(searchCoveredCities('Suomi')).toEqual([]);
    expect(searchCoveredCities('Finland')).toEqual([]);
  });

  it('finds Rijeka by its Italian name, Fiume, and Croatia as Hrvatska or in any of the app\'s languages', () => {
    for (const [query, title] of [['Rijeka', 'Rijeka'], ['rijeka', 'Rijeka'], ['Fiume', 'Rijeka'], ['Rijeka Hrvatska', 'Rijeka'],
      ['Fiume Croazia', 'Rijeka'], ['Rijeka Kroatië', 'Rijeka'], ['Rijeka Kroatie', 'Rijeka'], ['Rijeka Króatía', 'Rijeka'],
      ['Rijeka Croácia', 'Rijeka'], ['Rijeka Kroatien', 'Rijeka']]) {
      expect(searchCoveredCities(query)[0]?.title, query).toBe(title);
    }
    expect(searchCoveredCities('Fiume', 'it')[0].subtitle).toBe('Croazia');
    expect(searchCoveredCities('Rijeka', 'nl')[0].subtitle).toBe('Kroatië');
    expect(searchCoveredCities('Fiume Italia')).toEqual([]);
    // A country alone names no city.
    expect(searchCoveredCities('Hrvatska')).toEqual([]);
    expect(searchCoveredCities('Croatia')).toEqual([]);
  });

  it('finds Kyiv as Kiev, in German, in Cyrillic, and Ukraine in any of the app\'s languages', () => {
    for (const query of ['Kyiv', 'kyiv', 'Kiev', 'Kyjiw', 'Kiew', 'Київ', 'Киев', 'Киів', 'КИЇВ', 'Київ Україна',
      'Kyiv Ucraina', 'Kiev Oekraïne', 'Kyiv Ukraina', 'Kiew Ukraine', 'Kyiv Úkraína', 'Kiev Ucrânia', 'Kyiv Ucrania']) {
      expect(searchCoveredCities(query)[0]?.title, query).toBe('Kyiv');
    }
    expect(searchCoveredCities('Kiev', 'it')[0].subtitle).toBe('Ucraina');
    expect(searchCoveredCities('Київ', 'nl')[0].subtitle).toBe('Oekraïne');
    expect(searchCoveredCities('Kyiv Italia')).toEqual([]);
    // A country alone names no city.
    expect(searchCoveredCities('Україна')).toEqual([]);
    expect(searchCoveredCities('Ukraine')).toEqual([]);
  });

  it('leaves streets, stations and towns without scooter data to the address search', () => {
    for (const query of ['Bahnhofstrasse 1 Zürich', 'Zürich HB', 'Bern Bahnhof', 'Zürichstrasse', 'Rue de Berne', 'Lausanne', 'Genf', 'Genève', 'Luzern', '8001']) {
      expect(searchCoveredCities(query), query).toEqual([]);
    }
  });

  it('finds every city with scooter data by its own name, first', () => {
    for (const city of COVERED_CITIES) {
      // Towns of one name, as the Christchurches of England and New Zealand, come first
      // together; the address search puts the one nearer the map first.
      const namesakes = COVERED_CITIES.filter(other => other.city === city.city).length;
      expect(searchCoveredCities(city.city).slice(0, namesakes), city.city).toContainEqual(expect.objectContaining({
        title: city.city, lat: city.center[0], lng: city.center[1], covered: true,
      }));
    }
  });

  it('finds the cities outside Switzerland as the regional catalogue search does', () => {
    for (const query of ['Munich', 'Rome', 'Lyon', 'Marseille', 'Paris', 'Köln', 'Koeln', 'Frankfurt', 'Saint-Q', 'La', 'He', 'Lyon France', 'Stuttgart Deutschland']) {
      expect(names(query), query).toEqual(searchRegionalScooterCities(query).map(city => city.display_name));
    }
    // Swiss cities take their place among them by name.
    expect(names('St')).toEqual([
      'St. Albert, AB, Canada', 'St. Gallen, Switzerland', 'St. Louis Park, MN, United States', 'St. Louis, MO, United States',
      'St. Paul, MN, United States',
    ]);
    expect(searchRegionalScooterCities('St').map(city => city.display_name)).toEqual([
      'St. Albert, AB, Canada', 'St. Louis Park, MN, United States', 'St. Louis, MO, United States', 'St. Paul, MN, United States',
      'St. Petersburg, FL, United States',
    ]);
  });

  it('puts the cities found by their own names before those found only by another, as a university\'s', () => {
    // East Lansing answers to Michigan State University, Raleigh to NC State and Manhattan, Kansas, to
    // Kansas State University, but "St" is on its way to a St. or a Sta first.
    for (const search of [names, (query: string) => searchRegionalScooterCities(query).map(city => city.display_name)]) {
      expect(search('St')).not.toContain('East Lansing, MI, United States');
      expect(search('Michigan State')).toEqual(['East Lansing, MI, United States']);
      expect(search('NC State')).toEqual(['Raleigh, NC, United States']);
      expect(search('Kansas State')).toEqual(['Manhattan, KS, United States']);
      expect(search('Purdue')).toEqual(['West Lafayette, IN, United States']);
      expect(search('UC')).toEqual(['Berkeley, CA, United States', 'Davis, CA, United States', 'Isla Vista, CA, United States',
        'San Diego, CA, United States']);
      expect(search('NYC')).toEqual(['Bronx, NY, United States', 'Queens, NY, United States']);
      // University Heights and University Park, by their own names, before the towns found by a university's.
      expect(search('Uni').slice(0, 2)).toEqual(['University Heights, OH, United States', 'University Park, MD, United States']);
    }
  });
});

describe('namedCities', () => {
  it('says of each city whether it was typed in full, and in which country it is', () => {
    expect(namedCities('Ber').map(({ city, exact, country }) => [city.title, exact, country])).toEqual([
      ['Bergamo', false, 'IT'], ['Bergen', false, 'NO'], ['Berkeley, CA', false, 'US'], ['Berlin', false, 'DE'], ['Bern', false, 'CH'],
    ]);
    expect(namedCities('Bienne').map(({ city, exact }) => [city.title, exact])).toEqual([['Biel/Bienne', true]]);
    // By its short name.
    expect(namedCities('Freiburg').map(({ city, exact, country }) => [city.title, exact, country])).toEqual([
      ['Freiburg im Breisgau', true, 'DE'],
    ]);
  });

  it('finds the towns of bikes alone by the names their riders write, before places elsewhere of the like', () => {
    // On 23 December 2026 the address search answered Bettmeralp's Domostrasse for Donostia, and Piura for La Coruna.
    for (const [query, town] of [['Donostia', 'San Sebastián'], ['Donostia / San Sebastián', 'San Sebastián'], ['La Coruna', 'A Coruña'],
      ['Bilbo', 'Bilbao'], ['Quebec City', 'Québec, QC'], ['Québec Stadt', 'Québec, QC'], ['St Etienne', 'Saint-Étienne'], ['Monte Carlo', 'Monaco'],
      ['CABA', 'Buenos Aires'], ['Wilna', 'Vilnius']]) {
      expect(namedCities(query, 'en', true)[0], query).toMatchObject({ city: { title: town }, exact: true });
    }
  });
});

describe('cityOfAddress', () => {
  it.each<[query: string, address: string, city: string]>([
    ['Bahnhofstrasse 10 Biel', 'Bahnhofstrasse 10', 'Biel/Bienne'],
    ['Bahnhofstrasse 10, Biel/Bienne', 'Bahnhofstrasse 10', 'Biel/Bienne'],
    ['Bahnhofstrasse 10, Bienne', 'Bahnhofstrasse 10', 'Biel/Bienne'],
    ['Kolosseum, Roma', 'Kolosseum', 'Roma'],
    ['Zürich, Langstrasse 120', 'Langstrasse 120', 'Zürich'],
    ['8004 Zürich', '8004', 'Zürich'],
    ['10 Rue de la République Lyon', '10 Rue de la République', 'Lyon'],
    ['Bahnhofstrasse 10 St. Gallen', 'Bahnhofstrasse 10', 'St. Gallen'],
    ['Karl Johans gate 10 Oslo', 'Karl Johans gate 10', 'Oslo'],
    // The longest name: not Hove, another name of Brighton's too.
    ['12 North Street, Brighton and Hove', '12 North Street', 'Brighton'],
  ])('finds "%s" as "%s" in %s', (query, address, city) => {
    const { center } = COVERED_CITIES.find(covered => covered.city === city)!;
    expect(cityOfAddress(query)).toMatchObject({ address, center });
  });

  it.each([
    // Streets named after a city, wherever they are.
    'Via Roma', 'Via Roma 10', 'Bristol Road', '10 Rue de Lyon', 'Rue de Lyon', 'Gare de Lyon',
    // Stations of a city, which the address search finds by its name.
    'Zürich HB', 'Basel SBB',
    // A city alone.
    'Lyon',
    // A name other towns have too: Fribourg is Freiburg in German, and two towns of our list are on Tenerife.
    'Bahnhofstrasse 10 Freiburg', 'Calle Mayor 5, Tenerife',
    // Nothing, or next to nothing, to look for.
    ', Biel', '1 Biel',
  ])('leaves "%s" to the search everywhere', query => {
    expect(cityOfAddress(query)).toBeNull();
  });

  it('knows the towns of bikes alone where they are asked for', () => {
    const at = (query: string) => {
      const found = cityOfAddress(query, true);
      return found && [found.address, ...found.center.map(Math.round)];
    };
    expect(at('Pilatusstrasse 10, Luzern')).toEqual(['Pilatusstrasse 10', 47, 8]);
    expect(at('Place du Châtelet, Paris')).toEqual(['Place du Châtelet', 49, 2]);
    expect(at('Damrak 1 Amsterdam')).toEqual(['Damrak 1', 52, 5]);
    // Everett in Massachusetts has bikes, and the one in Washington scooters: a state says which.
    expect(at('10 Main Street, Everett')).toBeNull();
    expect(at('10 Main Street, Everett, MA')).toEqual(['10 Main Street', 42, -71]);
    expect(at('10 Main Street, Everett, WA')).toEqual(['10 Main Street', 48, -122]);
    // Halle in Belgium is on the list by its own name, and Halle (Saale) by its short one.
    expect(at('Parkstraße 10, Halle')).toBeNull();
    // Streets named after a town, wherever they are; and nothing for a build that knows no bikes.
    for (const query of ['Rue de Paris', '10 Rue de Paris', 'Amsterdam']) expect(at(query)).toBeNull();
    expect(cityOfAddress('Damrak 1 Amsterdam')).toBeNull();
  });
});
