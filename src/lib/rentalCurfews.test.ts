import { describe, expect, it } from 'vitest';
import catalog from '../../data/rental-curfews.json';
import { RENTAL_CURFEWS } from './rentalCurfewCatalog';
import { activeCurfew as curfewOf, easterSunday, holidayEvening } from './rentalCurfews';

const activeCurfew = (point: [number, number] | null, now: number) => curfewOf(point, now, RENTAL_CURFEWS);
import { polygonContainsPoint } from './geo';

const OSLO: [number, number] = [59.9139, 10.7522];
const SANDVIKA: [number, number] = [59.8913, 10.5236];
const TRONDHEIM: [number, number] = [63.4305, 10.3951];
const STAVANGER: [number, number] = [58.97, 5.7331];
const TONSBERG: [number, number] = [59.2675, 10.4076];
const TROMSO: [number, number] = [69.6492, 18.9553];
const LILLESTROM: [number, number] = [59.9556, 11.0492];
const FJERDINGBY: [number, number] = [59.9253, 11.045];
const PORSGRUNN: [number, number] = [59.1405, 9.6561];
const SKIEN: [number, number] = [59.2096, 9.609];
const GRIMSTAD: [number, number] = [58.3405, 8.5934];
const LILLESAND: [number, number] = [58.2496, 8.3778];
const STRAUME: [number, number] = [60.3585, 5.1235];
const KLEPPESTO: [number, number] = [60.4087, 5.2262];
const BERGEN: [number, number] = [60.3913, 5.3221];
const BRIGHTON: [number, number] = [50.8225, -0.1372];
const POOLE: [number, number] = [50.715, -1.9872];
const BOURNEMOUTH: [number, number] = [50.7204, -1.8796];
const CHRISTCHURCH_GB: [number, number] = [50.7354, -1.7787];
const NORTHAMPTON: [number, number] = [52.2405, -0.9027];
const KETTERING: [number, number] = [52.3967, -0.7252];
const MATOSINHOS: [number, number] = [41.1844, -8.6963];
const PORTO: [number, number] = [41.1496, -8.611];
const KYIV: [number, number] = [50.4501, 30.5234];
const OBOLON: [number, number] = [50.5014, 30.4983];
const BROVARY: [number, number] = [50.5113, 30.7903];
const DALLAS: [number, number] = [32.7767, -96.797];
const ATLANTA: [number, number] = [33.749, -84.388];
const NASHVILLE: [number, number] = [36.1627, -86.7816];
const BRENTWOOD: [number, number] = [36.0331, -86.7828];
const LINCOLN: [number, number] = [40.8136, -96.7026];
const CHICAGO: [number, number] = [41.8781, -87.6298];
const MINNEAPOLIS: [number, number] = [44.9778, -93.265];
const ST_PAUL: [number, number] = [44.9537, -93.09];
const NC_STATE: [number, number] = [35.7847, -78.6821];
const BIRMINGHAM_AL: [number, number] = [33.5186, -86.8104];
const CINCINNATI: [number, number] = [39.1031, -84.512];
const COVINGTON_KY: [number, number] = [39.0837, -84.5086];
const EAST_LANSING: [number, number] = [42.7471, -84.483];
const PICKERING: [number, number] = [43.8358, -79.0906];
const AJAX: [number, number] = [43.8501, -79.0329];
const MSU_CAMPUS: [number, number] = [42.7318, -84.4822];
const LANSING: [number, number] = [42.7337, -84.5555];
const ST_PETERSBURG: [number, number] = [27.7709, -82.6386];
const GULFPORT_FL: [number, number] = [27.7484, -82.7034];
// Uptown Charlotte, and the Belk Tower on UNC Charlotte's campus.
const CHARLOTTE: [number, number] = [35.2271, -80.8431];
const UNC_CHARLOTTE: [number, number] = [35.3071, -80.7352];
// Kent State's campus, Stow next door, and San Diego State's campus.
const KENT_STATE: [number, number] = [41.149, -81.3415];
const STOW_OH: [number, number] = [41.1595, -81.4404];
const SAN_DIEGO_STATE: [number, number] = [32.7757, -117.0719];
const ILE_SAINTE_HELENE: [number, number] = [45.5146, -73.534];
const ILE_NOTRE_DAME: [number, number] = [45.505, -73.525];
const MONTREAL: [number, number] = [45.5017, -73.5673];
const at = (iso: string) => Date.parse(iso);

describe('activeCurfew', () => {
  it('uses municipal boundaries and the different weekend hours around Helsinki', () => {
    const helsinki: [number, number] = [60.1699, 24.9384];
    const espoo: [number, number] = [60.2055, 24.6559];
    const vantaa: [number, number] = [60.2934, 25.0378];
    // Friday at 23:30 EEST: Helsinki is closed; its neighbours close at midnight.
    expect(activeCurfew(helsinki, at('2026-10-16T20:30:00Z'))?.city).toBe('Helsinki');
    expect(activeCurfew(espoo, at('2026-10-16T20:30:00Z'))).toBeNull();
    expect(activeCurfew(vantaa, at('2026-10-16T20:30:00Z'))).toBeNull();
    for (const point of [helsinki, espoo, vantaa]) {
      expect(activeCurfew(point, at('2026-10-16T21:30:00Z'))?.until).toBe(at('2026-10-17T02:00:00Z'));
      expect(activeCurfew(point, at('2026-10-17T02:00:00Z'))).toBeNull();
      expect(activeCurfew(point, at('2026-10-15T21:30:00Z'))).toBeNull();
    }
    // Kauniainen is an enclave inside Espoo and has no entry of its own.
    expect(activeCurfew([60.2124, 24.728], at('2026-10-16T21:30:00Z'))).toBeNull();
    expect(activeCurfew([61.4978, 23.761], at('2026-10-16T21:30:00Z'))).toBeNull();
  });

  it('closes Turku, Lahti and Porvoo after Friday and Saturday only', () => {
    const towns: [[number, number], string][] = [[[60.4518, 22.2666], 'Turku'], [[60.9827, 25.6612], 'Lahti'], [[60.3923, 25.6651], 'Porvoo']];
    for (const [point, city] of towns) {
      // Friday 16 October 2026: 23:30, then 00:30 Saturday, Helsinki time.
      expect(activeCurfew(point, at('2026-10-16T20:30:00Z'))).toBeNull();
      expect(activeCurfew(point, at('2026-10-16T21:30:00Z'))).toEqual({ city, until: at('2026-10-17T02:00:00Z'), timeZone: 'Europe/Helsinki' });
      // Thursday 00:30.
      expect(activeCurfew(point, at('2026-10-14T21:30:00Z'))).toBeNull();
    }
  });

  it('holds in Oslo from 23:00 to 05:00, Oslo time', () => {
    // 22:59 and 23:00 in Oslo, summer time.
    expect(activeCurfew(OSLO, at('2026-10-12T20:59:00Z'))).toBeNull();
    expect(activeCurfew(OSLO, at('2026-10-12T21:00:00Z'))).toEqual({ city: 'Oslo', until: at('2026-10-13T03:00:00Z'), timeZone: 'Europe/Oslo' });
    expect(activeCurfew(OSLO, at('2026-10-13T02:59:30Z'))).toEqual({ city: 'Oslo', until: at('2026-10-13T03:00:00Z'), timeZone: 'Europe/Oslo' });
    expect(activeCurfew(OSLO, at('2026-10-13T03:00:00Z'))).toBeNull();
  });

  it('ends at 05:00 on the nights the clocks change', () => {
    // Back from 03:00 to 02:00 on 25 October 2026: the night has seven hours.
    expect(activeCurfew(OSLO, at('2026-10-24T21:30:00Z'))?.until).toBe(at('2026-10-25T04:00:00Z'));
    // Forward from 02:00 to 03:00 on 28 March 2027: five.
    expect(activeCurfew(OSLO, at('2027-03-27T22:30:00Z'))?.until).toBe(at('2027-03-28T03:00:00Z'));
  });

  it('holds in Trondheim on Friday and Saturday nights only', () => {
    // Monday 12 October 2026, 23:30 in Trondheim.
    expect(activeCurfew(TRONDHEIM, at('2026-10-12T21:30:00Z'))).toBeNull();
    // Friday 23:30, then Saturday 04:00 and Sunday 00:30.
    expect(activeCurfew(TRONDHEIM, at('2026-10-16T21:30:00Z'))).toEqual({ city: 'Trondheim', until: at('2026-10-17T03:00:00Z'), timeZone: 'Europe/Oslo' });
    expect(activeCurfew(TRONDHEIM, at('2026-10-17T02:00:00Z'))?.until).toBe(at('2026-10-17T03:00:00Z'));
    expect(activeCurfew(TRONDHEIM, at('2026-10-17T22:30:00Z'))?.until).toBe(at('2026-10-18T03:00:00Z'));
    // Sunday 23:30.
    expect(activeCurfew(TRONDHEIM, at('2026-10-18T21:30:00Z'))).toBeNull();
  });

  it('reads a night that starts at midnight as the early hours after the evening', () => {
    // Stavanger bans 00:00–05:00 after Friday and Saturday: not at Friday 23:30, but at Saturday 00:30.
    expect(activeCurfew(STAVANGER, at('2026-10-16T21:30:00Z'))).toBeNull();
    expect(activeCurfew(STAVANGER, at('2026-10-16T22:30:00Z'))).toEqual({ city: 'Stavanger', until: at('2026-10-17T03:00:00Z'), timeZone: 'Europe/Oslo' });
    // Not after Thursday.
    expect(activeCurfew(STAVANGER, at('2026-10-15T22:30:00Z'))).toBeNull();
  });

  it('closes Rælingen an hour before Lillestrøm next door, on Friday and Saturday nights', () => {
    // Friday 16 October 2026, 23:30 in Rælingen: Rælingen's ban runs from 23:00, Lillestrøm's from midnight.
    expect(activeCurfew(FJERDINGBY, at('2026-10-16T21:30:00Z'))).toEqual({ city: 'Rælingen', until: at('2026-10-17T03:00:00Z'), timeZone: 'Europe/Oslo' });
    expect(activeCurfew(LILLESTROM, at('2026-10-16T21:30:00Z'))).toBeNull();
    expect(activeCurfew(LILLESTROM, at('2026-10-16T22:30:00Z'))).toEqual({ city: 'Lillestrøm', until: at('2026-10-17T03:00:00Z'), timeZone: 'Europe/Oslo' });
    // Thursday 23:30.
    expect(activeCurfew(FJERDINGBY, at('2026-10-15T21:30:00Z'))).toBeNull();
  });

  it('closes Porsgrunn from 23:00 every night, while Skien next door stays open', () => {
    // Wednesday 14 October 2026, 23:30 in Porsgrunn.
    expect(activeCurfew(PORSGRUNN, at('2026-10-14T21:30:00Z'))).toEqual({ city: 'Porsgrunn', until: at('2026-10-15T03:00:00Z'), timeZone: 'Europe/Oslo' });
    expect(activeCurfew(SKIEN, at('2026-10-14T21:30:00Z'))).toBeNull();
    // 22:30, and 05:00 the next morning.
    expect(activeCurfew(PORSGRUNN, at('2026-10-14T20:30:00Z'))).toBeNull();
    expect(activeCurfew(PORSGRUNN, at('2026-10-15T03:00:00Z'))).toBeNull();
  });

  it('keeps each southern and western town to its own hours', () => {
    // Wednesday 14 October 2026, 23:30 in Norway: Lillesand closes from 23:00, Grimstad from midnight.
    expect(activeCurfew(LILLESAND, at('2026-10-14T21:30:00Z'))).toEqual({ city: 'Lillesand', until: at('2026-10-15T03:00:00Z'), timeZone: 'Europe/Oslo' });
    expect(activeCurfew(GRIMSTAD, at('2026-10-14T21:30:00Z'))).toBeNull();
    expect(activeCurfew(GRIMSTAD, at('2026-10-14T22:30:00Z'))).toEqual({ city: 'Grimstad', until: at('2026-10-15T02:00:00Z'), timeZone: 'Europe/Oslo' });
    // 00:30: Øygarden closes every night, Askøy and Bergen only after Friday and Saturday.
    expect(activeCurfew(STRAUME, at('2026-10-14T22:30:00Z'))).toEqual({ city: 'Øygarden', until: at('2026-10-15T03:00:00Z'), timeZone: 'Europe/Oslo' });
    expect(activeCurfew(KLEPPESTO, at('2026-10-14T22:30:00Z'))).toBeNull();
    expect(activeCurfew(BERGEN, at('2026-10-14T22:30:00Z'))).toBeNull();
    expect(activeCurfew(KLEPPESTO, at('2026-10-16T22:30:00Z'))).toEqual({ city: 'Askøy', until: at('2026-10-17T03:00:00Z'), timeZone: 'Europe/Oslo' });
    expect(activeCurfew(BERGEN, at('2026-10-16T22:30:00Z'))).toEqual({ city: 'Bergen', until: at('2026-10-17T03:00:00Z'), timeZone: 'Europe/Oslo' });
    // Friday at 23:30: Bergen closes from 23:00, Askøy from midnight.
    expect(activeCurfew(BERGEN, at('2026-10-16T21:30:00Z'))?.city).toBe('Bergen');
    expect(activeCurfew(KLEPPESTO, at('2026-10-16T21:30:00Z'))).toBeNull();
  });

  it('takes the window of the night it is when a city has several', () => {
    // Tønsberg: 23:00–05:00 after Friday and Saturday, 01:00–05:00 after the other evenings.
    expect(activeCurfew(TONSBERG, at('2026-10-13T21:30:00Z'))).toBeNull();
    expect(activeCurfew(TONSBERG, at('2026-10-13T23:30:00Z'))).toEqual({ city: 'Tønsberg', until: at('2026-10-14T03:00:00Z'), timeZone: 'Europe/Oslo' });
    expect(activeCurfew(TONSBERG, at('2026-10-16T21:30:00Z'))?.until).toBe(at('2026-10-17T03:00:00Z'));
  });

  it('finds a city on an island of its municipality', () => {
    // Tromsø's centre is on Tromsøya; its ban runs to 06:00 after Friday and Saturday.
    expect(activeCurfew(TROMSO, at('2026-10-16T21:30:00Z'))).toEqual({ city: 'Tromsø', until: at('2026-10-17T04:00:00Z'), timeZone: 'Europe/Oslo' });
  });

  it('reads British bans in London time', () => {
    // 00:30 in Brighton, summer time; Poole closes from 22:00.
    expect(activeCurfew(BRIGHTON, at('2026-10-12T23:30:00Z'))).toEqual({ city: 'Brighton', until: at('2026-10-13T04:00:00Z'), timeZone: 'Europe/London' });
    expect(activeCurfew(BRIGHTON, at('2026-10-12T22:30:00Z'))).toBeNull();
    expect(activeCurfew(POOLE, at('2026-10-12T21:30:00Z'))).toEqual({ city: 'Poole', until: at('2026-10-13T04:00:00Z'), timeZone: 'Europe/London' });
    // Beryl's feed for the three towns lists no scooter through the ban: the map says why, by town.
    for (const [point, city] of [[BOURNEMOUTH, 'Bournemouth'], [CHRISTCHURCH_GB, 'Christchurch']] as const) {
      expect(activeCurfew(point, at('2026-10-12T21:00:00Z'))).toEqual({ city, until: at('2026-10-13T04:00:00Z'), timeZone: 'Europe/London' });
      expect(activeCurfew(point, at('2026-10-13T04:00:00Z'))).toBeNull();
    }
    // Northampton closes from 23:00 to 04:00; Kettering, on the same Voi map, has no ban.
    expect(activeCurfew(NORTHAMPTON, at('2026-10-12T21:59:00Z'))).toBeNull();
    expect(activeCurfew(NORTHAMPTON, at('2026-10-12T22:00:00Z'))).toEqual({ city: 'Northampton', until: at('2026-10-13T03:00:00Z'), timeZone: 'Europe/London' });
    expect(activeCurfew(KETTERING, at('2026-10-12T22:00:00Z'))).toBeNull();
  });

  it('reads Matosinhos in Lisbon time, and stops at Porto', () => {
    // 22:00 in Matosinhos, summer time, until 06:00; Porto lets scooters rent all night.
    expect(activeCurfew(MATOSINHOS, at('2026-10-12T20:59:00Z'))).toBeNull();
    expect(activeCurfew(MATOSINHOS, at('2026-10-12T21:00:00Z'))).toEqual({ city: 'Matosinhos', until: at('2026-10-13T05:00:00Z'), timeZone: 'Europe/Lisbon' });
    expect(activeCurfew(PORTO, at('2026-10-12T23:00:00Z'))).toBeNull();
  });

  it('reads Kyiv\'s martial-law curfew in Kyiv time, across the city and not beyond it', () => {
    // 01:00 in Kyiv, summer time, until 05:00.
    expect(activeCurfew(KYIV, at('2026-10-14T21:59:00Z'))).toBeNull();
    expect(activeCurfew(KYIV, at('2026-10-14T22:00:00Z'))).toEqual({ city: 'Kyiv', until: at('2026-10-15T02:00:00Z'), timeZone: 'Europe/Kyiv' });
    expect(activeCurfew(OBOLON, at('2026-10-15T01:59:00Z'))?.until).toBe(at('2026-10-15T02:00:00Z'));
    expect(activeCurfew(KYIV, at('2026-10-15T02:00:00Z'))).toBeNull();
    // 01:30 in winter time.
    expect(activeCurfew(KYIV, at('2026-11-09T23:30:00Z'))).toEqual({ city: 'Kyiv', until: at('2026-11-10T03:00:00Z'), timeZone: 'Europe/Kyiv' });
    expect(activeCurfew(BROVARY, at('2026-10-14T23:00:00Z'))).toBeNull();
  });

  it('reads American bans by each city\'s clock, and stops at its line', () => {
    // Dallas lets rides start until 20:45, Central time, and opens again at 05:00.
    expect(activeCurfew(DALLAS, at('2026-10-15T01:44:00Z'))).toBeNull();
    expect(activeCurfew(DALLAS, at('2026-10-15T01:45:00Z'))).toEqual({ city: 'Dallas', until: at('2026-10-15T10:00:00Z'), timeZone: 'America/Chicago' });
    // Atlanta bans only 02:00 to 04:00, Eastern time.
    expect(activeCurfew(ATLANTA, at('2026-10-15T05:59:00Z'))).toBeNull();
    expect(activeCurfew(ATLANTA, at('2026-10-15T06:00:00Z'))).toEqual({ city: 'Atlanta', until: at('2026-10-15T08:00:00Z'), timeZone: 'America/New_York' });
    // Nashville from midnight, and not in Brentwood, beyond Davidson County.
    expect(activeCurfew(NASHVILLE, at('2026-10-15T05:30:00Z'))?.until).toBe(at('2026-10-15T10:00:00Z'));
    expect(activeCurfew(BRENTWOOD, at('2026-10-15T05:30:00Z'))).toBeNull();
    // Lincoln from 23:00 in winter time, until 06:00.
    expect(activeCurfew(LINCOLN, at('2026-11-10T05:00:00Z'))).toEqual({ city: 'Lincoln', until: at('2026-11-10T12:00:00Z'), timeZone: 'America/Chicago' });
    // Chicago tests riders at night instead.
    expect(activeCurfew(CHICAGO, at('2026-10-15T06:00:00Z'))).toBeNull();
    // Minneapolis from midnight to 04:00, Central time; St. Paul has no ban.
    expect(activeCurfew(MINNEAPOLIS, at('2026-10-15T04:59:00Z'))).toBeNull();
    expect(activeCurfew(MINNEAPOLIS, at('2026-10-15T05:00:00Z'))).toEqual({ city: 'Minneapolis', until: at('2026-10-15T09:00:00Z'), timeZone: 'America/Chicago' });
    expect(activeCurfew(ST_PAUL, at('2026-10-15T06:00:00Z'))).toBeNull();
    // Raleigh from 23:00 to 06:00, Eastern time, on NC State's campus too.
    expect(activeCurfew(NC_STATE, at('2026-10-15T02:59:00Z'))).toBeNull();
    expect(activeCurfew(NC_STATE, at('2026-10-15T03:00:00Z'))).toEqual({ city: 'Raleigh', until: at('2026-10-15T10:00:00Z'), timeZone: 'America/New_York' });
    // Birmingham from 23:00 to 06:00, Central time.
    expect(activeCurfew(BIRMINGHAM_AL, at('2026-10-15T04:00:00Z'))).toEqual({ city: 'Birmingham', until: at('2026-10-15T11:00:00Z'), timeZone: 'America/Chicago' });
    // Cincinnati from 23:00 to 06:00, Eastern time, and not across the river in Covington.
    expect(activeCurfew(CINCINNATI, at('2026-10-27T02:59:00Z'))).toBeNull();
    expect(activeCurfew(CINCINNATI, at('2026-10-27T03:00:00Z'))).toEqual({ city: 'Cincinnati', until: at('2026-10-27T10:00:00Z'), timeZone: 'America/New_York' });
    expect(activeCurfew(CINCINNATI, at('2026-11-10T04:00:00Z'))?.until).toBe(at('2026-11-10T11:00:00Z'));
    expect(activeCurfew(COVINGTON_KY, at('2026-10-27T03:00:00Z'))).toBeNull();
    // East Lansing's streets from 03:00 to 06:00, Eastern time, but not Michigan State's campus nor Lansing.
    expect(activeCurfew(EAST_LANSING, at('2026-10-27T06:59:00Z'))).toBeNull();
    expect(activeCurfew(EAST_LANSING, at('2026-10-27T07:00:00Z'))).toEqual({ city: 'East Lansing', until: at('2026-10-27T10:00:00Z'), timeZone: 'America/Detroit' });
    expect(activeCurfew(EAST_LANSING, at('2026-11-10T08:00:00Z'))?.until).toBe(at('2026-11-10T11:00:00Z'));
    expect(activeCurfew(MSU_CAMPUS, at('2026-10-27T07:00:00Z'))).toBeNull();
    expect(activeCurfew(LANSING, at('2026-10-27T07:00:00Z'))).toBeNull();
    // St. Petersburg from 02:00 to 05:00, Eastern time, and not next door in Gulfport.
    expect(activeCurfew(ST_PETERSBURG, at('2026-10-27T05:59:00Z'))).toBeNull();
    expect(activeCurfew(ST_PETERSBURG, at('2026-10-27T06:00:00Z'))).toEqual({ city: 'St. Petersburg', until: at('2026-10-27T09:00:00Z'), timeZone: 'America/New_York' });
    expect(activeCurfew(ST_PETERSBURG, at('2026-11-10T07:00:00Z'))?.until).toBe(at('2026-11-10T10:00:00Z'));
    expect(activeCurfew(GULFPORT_FL, at('2026-10-27T06:00:00Z'))).toBeNull();
    // Charlotte's streets from 01:30 to 05:00, Eastern time, but not UNC Charlotte's campus, where Lime rents at all hours.
    expect(activeCurfew(CHARLOTTE, at('2026-10-27T05:29:00Z'))).toBeNull();
    expect(activeCurfew(CHARLOTTE, at('2026-10-27T05:30:00Z'))).toEqual({ city: 'Charlotte', until: at('2026-10-27T09:00:00Z'), timeZone: 'America/New_York' });
    expect(activeCurfew(UNC_CHARLOTTE, at('2026-10-27T05:30:00Z'))).toBeNull();
    // Kent from midnight to 05:00, Eastern time, on Kent State's campus and across the city, and not in Stow.
    expect(activeCurfew(KENT_STATE, at('2026-11-10T04:59:00Z'))).toBeNull();
    expect(activeCurfew(KENT_STATE, at('2026-11-10T05:00:00Z'))).toEqual({ city: 'Kent', until: at('2026-11-10T10:00:00Z'), timeZone: 'America/New_York' });
    expect(activeCurfew(KENT_STATE, at('2026-10-27T04:00:00Z'))?.until).toBe(at('2026-10-27T09:00:00Z'));
    expect(activeCurfew(STOW_OH, at('2026-11-10T05:00:00Z'))).toBeNull();
    // San Diego's code hours bind the city's contract holders, not San Diego State's Spin partnership.
    expect(activeCurfew(SAN_DIEGO_STATE, at('2026-11-10T08:30:00Z'))).toBeNull();
  });

  it('closes Parc Jean-Drapeau from 23:00 to 06:00, on both its islands, and not Montréal\'s streets', () => {
    // The park's own hours, Montréal time; its islands are each under a square kilometre.
    expect(activeCurfew(ILE_SAINTE_HELENE, at('2026-10-27T02:59:00Z'))).toBeNull();
    expect(activeCurfew(ILE_SAINTE_HELENE, at('2026-10-27T03:00:00Z')))
      .toEqual({ city: 'Parc Jean-Drapeau', until: at('2026-10-27T10:00:00Z'), timeZone: 'America/Toronto' });
    expect(activeCurfew(ILE_NOTRE_DAME, at('2026-10-27T09:59:00Z'))?.city).toBe('Parc Jean-Drapeau');
    expect(activeCurfew(ILE_NOTRE_DAME, at('2026-10-27T10:00:00Z'))).toBeNull();
    expect(activeCurfew(MONTREAL, at('2026-10-27T03:00:00Z'))).toBeNull();
  });

  it('closes Pickering from 22:45, when Bird\'s scooters are switched off, to 06:00, and not Ajax next door', () => {
    expect(activeCurfew(PICKERING, at('2026-10-28T02:44:00Z'))).toBeNull();
    expect(activeCurfew(PICKERING, at('2026-10-28T02:45:00Z')))
      .toEqual({ city: 'Pickering', until: at('2026-10-28T10:00:00Z'), timeZone: 'America/Toronto' });
    expect(activeCurfew(PICKERING, at('2026-10-28T10:00:00Z'))).toBeNull();
    expect(activeCurfew(AJAX, at('2026-10-28T02:45:00Z'))).toBeNull();
  });

  it('stops at the edge of Oslo, and needs a place', () => {
    expect(activeCurfew(SANDVIKA, at('2026-10-12T22:00:00Z'))).toBeNull();
    expect(activeCurfew(null, at('2026-10-12T22:00:00Z'))).toBeNull();
  });
});

describe('holiday nights', () => {
  const day = (days: number) => new Date(days * 86_400_000).toISOString().slice(0, 10);
  const HELSINKI: [number, number] = [60.1699, 24.9384];
  const ESPOO: [number, number] = [60.2055, 24.6559];
  const TURKU: [number, number] = [60.4518, 22.2666];
  const LAHTI: [number, number] = [60.9827, 25.6612];

  it('finds Easter Sunday and Finland\'s Midsummer Eve', () => {
    expect([2026, 2027, 2028].map(year => day(easterSunday(year)))).toEqual(['2026-04-05', '2027-03-28', '2028-04-16']);
    expect(day(holidayEvening('easter+38', 2027))).toBe('2027-05-05');
    expect([2026, 2027].map(year => day(holidayEvening('midsummerEve', year)))).toEqual(['2026-06-19', '2027-06-25']);
    expect(day(holidayEvening('12-24', 2026))).toBe('2026-12-24');
    expect(holidayEvening('christmas', 2026)).toBeNaN();
  });

  it('reads every holiday date in the catalog', () => {
    const dates = catalog.curfews.flatMap(curfew => curfew.nights.flatMap(night => (night as { dates?: string[] }).dates ?? []));
    expect(dates.length).toBeGreaterThan(0);
    for (const date of dates) expect(holidayEvening(date, 2027)).not.toBeNaN();
  });

  it('closes Stavanger and Tromsø the nights before public holidays, and not a week earlier', () => {
    // Thursday 6 May 2027 is Ascension Day: 00:30 that morning in Stavanger.
    expect(activeCurfew(STAVANGER, at('2027-05-05T22:30:00Z'))).toEqual({ city: 'Stavanger', until: at('2027-05-06T03:00:00Z'), timeZone: 'Europe/Oslo' });
    expect(activeCurfew(STAVANGER, at('2027-04-28T22:30:00Z'))).toBeNull();
    // Christmas Eve, Thursday 24 December 2026, 23:30 in Tromsø.
    expect(activeCurfew(TROMSO, at('2026-12-24T22:30:00Z'))).toEqual({ city: 'Tromsø', until: at('2026-12-25T05:00:00Z'), timeZone: 'Europe/Oslo' });
    expect(activeCurfew(TROMSO, at('2026-12-17T22:30:00Z'))).toBeNull();
  });

  it('closes Tønsberg from 23:00 the night before Maundy Thursday, from 01:00 a week earlier', () => {
    expect(activeCurfew(TONSBERG, at('2027-03-24T22:30:00Z'))).toEqual({ city: 'Tønsberg', until: at('2027-03-25T04:00:00Z'), timeZone: 'Europe/Oslo' });
    expect(activeCurfew(TONSBERG, at('2027-03-17T22:30:00Z'))).toBeNull();
  });

  it('closes the Finnish towns on the nights their licences name', () => {
    // Vappu night, Thursday 30 April 2026: Helsinki from 23:00, Espoo from midnight.
    expect(activeCurfew(HELSINKI, at('2026-04-30T20:30:00Z'))).toEqual({ city: 'Helsinki', until: at('2026-05-01T02:00:00Z'), timeZone: 'Europe/Helsinki' });
    expect(activeCurfew(ESPOO, at('2026-04-30T20:30:00Z'))).toBeNull();
    expect(activeCurfew(ESPOO, at('2026-04-30T21:30:00Z'))?.city).toBe('Espoo');
    expect(activeCurfew(HELSINKI, at('2026-04-23T20:30:00Z'))).toBeNull();
    // Lahti, 00:30 on Midsummer Eve, Friday 19 June 2026, and a week earlier.
    expect(activeCurfew(LAHTI, at('2026-06-18T21:30:00Z'))).toEqual({ city: 'Lahti', until: at('2026-06-19T02:00:00Z'), timeZone: 'Europe/Helsinki' });
    expect(activeCurfew(LAHTI, at('2026-06-11T21:30:00Z'))).toBeNull();
    // Turku, 00:30 on New Year's Day 2027, a Friday: the night of New Year's Eve, a Thursday.
    expect(activeCurfew(TURKU, at('2026-12-31T22:30:00Z'))).toEqual({ city: 'Turku', until: at('2027-01-01T03:00:00Z'), timeZone: 'Europe/Helsinki' });
    expect(activeCurfew(TURKU, at('2026-12-24T22:30:00Z'))).toBeNull();
  });

  it("closes Geraldton from 01:00 to 05:30, Perth time, when Beam's map empties", () => {
    const geraldton: [number, number] = [-28.7774, 114.6149];
    // 00:50 AWST: Beam still listed 180 scooters on 1 and 2 November 2026.
    expect(activeCurfew(geraldton, at('2026-11-01T16:50:00Z'))).toBeNull();
    expect(activeCurfew(geraldton, at('2026-11-01T17:00:00Z'))).toEqual({ city: 'Geraldton', until: at('2026-11-01T21:30:00Z'), timeZone: 'Australia/Perth' });
    expect(activeCurfew(geraldton, at('2026-11-01T21:30:00Z'))).toBeNull();
    // Perth, 420 km south, keeps its scooters all night.
    expect(activeCurfew([-31.9523, 115.8613], at('2026-11-01T18:00:00Z'))).toBeNull();
  });

  it("closes Wollongong from midnight to 05:00, Sydney time, when Neuron gives a rider there no scooter", () => {
    const wollongong: [number, number] = [-34.424, 150.8935];
    // 23:50 AEDT, 11 hours ahead of UTC in December.
    expect(activeCurfew(wollongong, at('2026-12-26T12:50:00Z'))).toBeNull();
    expect(activeCurfew(wollongong, at('2026-12-26T13:00:00Z'))).toEqual({ city: 'Wollongong', until: at('2026-12-26T18:00:00Z'), timeZone: 'Australia/Sydney' });
    expect(activeCurfew(wollongong, at('2026-12-26T18:00:00Z'))).toBeNull();
    // Port Phillip, whose Neuron scooters were on the map at 04:50 that night.
    expect(activeCurfew([-37.8676, 144.9808], at('2026-12-26T17:50:00Z'))).toBeNull();
  });

  it("closes New Plymouth from 23:30 to 05:00, New Zealand time, JOLT's hours there and in none of its other towns", () => {
    const newPlymouth: [number, number] = [-39.0572, 174.0752];
    // 23:20 NZDT, 13 hours ahead of UTC in December.
    expect(activeCurfew(newPlymouth, at('2026-12-23T10:20:00Z'))).toBeNull();
    expect(activeCurfew(newPlymouth, at('2026-12-23T10:30:00Z'))).toEqual({ city: 'New Plymouth', until: at('2026-12-23T16:00:00Z'), timeZone: 'Pacific/Auckland' });
    expect(activeCurfew(newPlymouth, at('2026-12-23T16:00:00Z'))).toBeNull();
    // Napier.
    expect(activeCurfew([-39.4928, 176.912], at('2026-12-23T12:00:00Z'))).toBeNull();
  });
});

describe('polygonContainsPoint', () => {
  const square: [number, number][] = [[0, 0], [0, 2], [2, 2], [2, 0]];

  it('tells inside from outside', () => {
    expect(polygonContainsPoint(square, 1, 1)).toBe(true);
    expect(polygonContainsPoint(square, 1, 3)).toBe(false);
    expect(polygonContainsPoint(square, -1, 1)).toBe(false);
  });
});
