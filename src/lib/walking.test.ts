import { describe, expect, it } from 'vitest';
import { TIME_ZONES, TIME_ZONE_ALIASES } from '@/generated/timeZones';
import { formatLocale } from '@/lib/formatLocale';
import type { AppLocale } from '@/lib/i18n';
import { timeZoneCountry } from '@/lib/timeZoneCountry';
import {
  distanceParts,
  formatCityDistance,
  formatDistance,
  formatWholeLength,
  measurementSystem,
  timeZoneUnitsRegion,
  walkEstimate,
  walkingDirectionsUrl,
  walkingMinutes,
  type UnitsChoice,
} from '@/lib/walking';

describe('walkingMinutes', () => {
  it('rounds up at eighty metres a minute and never says zero', () => {
    expect(walkingMinutes(0)).toBe(1);
    expect(walkingMinutes(80)).toBe(1);
    expect(walkingMinutes(81)).toBe(2);
    expect(walkingMinutes(320)).toBe(4);
    expect(walkingMinutes(1000)).toBe(13);
  });
});

describe('walkEstimate', () => {
  it('has nothing to say without an origin', () => {
    expect(walkEstimate(null, 47.3769, 8.5417)).toBeNull();
  });

  it('measures from your location', () => {
    const walk = walkEstimate({ point: [47.3769, 8.5417], place: null }, 47.3779, 8.5417);
    expect(walk?.place).toBeNull();
    expect(walk?.distanceM).toBeCloseTo(111.2, 0);
  });

  it('carries the name of a searched place', () => {
    expect(walkEstimate({ point: [47.3779, 8.5403], place: 'Zürich HB' }, 47.3779, 8.5403))
      .toEqual({ distanceM: 0, place: 'Zürich HB' });
  });
});

describe('walkingDirectionsUrl', () => {
  it('asks for a walk to the point and says nothing about where it starts', () => {
    const url = new URL(walkingDirectionsUrl(45.75, 4.85));
    expect(url.origin + url.pathname).toBe('https://www.google.com/maps/dir/');
    expect(Object.fromEntries(url.searchParams)).toEqual({ api: '1', destination: '45.75,4.85', travelmode: 'walking' });
  });
});

/** What useI18n() gives in this language and format region, with the units chosen in the settings. */
function formatterFor(locale: AppLocale, region?: string, units?: UnitsChoice) {
  return {
    locale,
    region,
    units,
    formatNumber: (value: number, options?: Intl.NumberFormatOptions) =>
      new Intl.NumberFormat(formatLocale(locale, region), options).format(value),
  };
}

// Intl separates a number and its unit with a no-break space.
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ');

describe('formatDistance', () => {
  const formatter = formatterFor('en');

  it('shows whole metres below a kilometre', () => {
    expect(formatDistance(126.4, formatter)).toBe('126 m');
    expect(formatDistance(999.4, formatter)).toBe('999 m');
  });

  it('shows kilometres from there, with a decimal only when it says something', () => {
    expect(formatDistance(1000, formatter)).toBe('1 km');
    expect(formatDistance(1449, formatter)).toBe('1.4 km');
    expect(formatDistance(24_000, formatter)).toBe('24 km');
  });
});

describe('measurementSystem', () => {
  it('measures in miles in the US, Liberia, Myanmar and the UK, in metres everywhere else', () => {
    expect(['US', 'LR', 'MM'].map(region => measurementSystem(region))).toEqual(['us', 'us', 'us']);
    expect(measurementSystem('GB')).toBe('uk');
    expect(['CH', 'CA', 'MX', 'IE', '419', undefined].map(region => measurementSystem(region))).toEqual(Array(6).fill('metric'));
    // Automatic is the region's.
    expect(measurementSystem('US', 'auto')).toBe('us');
    expect(measurementSystem('CH', 'auto')).toBe('metric');
  });

  it('measures in kilometres when they are chosen, wherever the region is', () => {
    expect(['US', 'GB', 'CH', undefined].map(region => measurementSystem(region, 'metric'))).toEqual(Array(4).fill('metric'));
  });

  it('measures in miles when they are chosen, with yards in the UK and feet everywhere else', () => {
    expect(measurementSystem('GB', 'imperial')).toBe('uk');
    expect(['US', 'CH', 'DE', undefined].map(region => measurementSystem(region, 'imperial'))).toEqual(Array(4).fill('us'));
  });
});

describe('timeZoneUnitsRegion', () => {
  it('follows the time zone: miles and feet in the US, Liberia and Myanmar, miles and yards in the UK', () => {
    const zones = ['America/New_York', 'America/Los_Angeles', 'America/Indiana/Indianapolis', 'America/Kentucky/Louisville',
      'Pacific/Honolulu', 'US/Eastern', 'Africa/Monrovia', 'Asia/Yangon', 'Asia/Rangoon'];
    expect(zones.map(timeZoneUnitsRegion)).toEqual(Array(zones.length).fill('US'));
    const british = ['Europe/London', 'Europe/Belfast', 'Europe/Guernsey', 'Europe/Isle_of_Man', 'Europe/Jersey'];
    expect(british.map(timeZoneUnitsRegion)).toEqual(Array(british.length).fill('GB'));
  });

  it('measures in metres in any other place, Canada, Mexico and Ireland among them', () => {
    const zones = ['Europe/Zurich', 'Europe/Paris', 'Europe/Dublin', 'Europe/Oslo', 'America/Toronto', 'America/Mexico_City',
      'America/Puerto_Rico', 'Asia/Jerusalem', 'Australia/Sydney'];
    expect(zones.map(zone => measurementSystem(timeZoneUnitsRegion(zone)))).toEqual(Array(zones.length).fill('metric'));
  });

  it('takes every zone of the world, by its name or an older one, for its own country', () => {
    const regionOf = (country: string) => ['US', 'LR', 'MM'].includes(country) ? 'US'
      : ['GB', 'GG', 'IM', 'JE'].includes(country) ? 'GB' : '001';
    // Older names without a continent, such as GB and Navajo, name no place here; US/Samoa measures as the US does.
    const names = [...Object.keys(TIME_ZONES), ...Object.keys(TIME_ZONE_ALIASES)].filter(name => name.includes('/') && name !== 'US/Samoa');
    const wrong = names.filter(name => timeZoneUnitsRegion(name) !== regionOf(timeZoneCountry(name)!));
    expect(names.length).toBeGreaterThan(500);
    expect(wrong).toEqual([]);
  });

  it('leaves the format region to decide where the zone names no place', () => {
    expect(['UTC', 'Etc/GMT+5', 'GMT', '', undefined].map(timeZoneUnitsRegion)).toEqual(Array(5).fill(undefined));
  });
});

describe('distances in the units of the time zone', () => {
  it('writes metres for an American English browser in Zurich, and miles for a Swiss German one in New York', () => {
    expect(formatDistance(300, { ...formatterFor('en', 'US'), unitsRegion: timeZoneUnitsRegion('Europe/Zurich') })).toBe('300 m');
    expect(formatCityDistance(61_400, { ...formatterFor('en', 'US'), unitsRegion: '001' })).toBe('61 km');
    expect(plain(formatDistance(3000, { ...formatterFor('de', 'CH'), unitsRegion: 'US' }))).toBe('1.9 mi');
    expect(plain(formatDistance(300, { ...formatterFor('de', 'CH'), unitsRegion: 'US' }))).toBe("1'000 ft");
  });

  it('writes yards for an American English browser in London, under Automatic and with miles chosen', () => {
    expect(plain(formatDistance(300, { ...formatterFor('en', 'US'), unitsRegion: 'GB' }))).toBe('350 yd');
    expect(plain(formatDistance(300, { ...formatterFor('en', 'US', 'imperial'), unitsRegion: 'GB' }))).toBe('350 yd');
    expect(formatDistance(300, { ...formatterFor('en', 'US', 'metric'), unitsRegion: 'GB' })).toBe('300 m');
  });
});

describe('distances in the units chosen', () => {
  it('writes metres and kilometres for an American English page set to kilometres', () => {
    const formatter = formatterFor('en', 'US', 'metric');
    expect(formatDistance(300, formatter)).toBe('300 m');
    expect(formatDistance(1449, formatter)).toBe('1.4 km');
    expect(distanceParts(320, formatter)).toEqual({ value: '320', unit: 'm' });
    expect(formatCityDistance(61_400, formatter)).toBe('61 km');
    expect(formatWholeLength(5, formatter)).toBe('5 km');
  });

  it('writes feet and miles for a German page in Germany set to miles', () => {
    const formatter = formatterFor('de', 'DE', 'imperial');
    expect(plain(formatDistance(300, formatter))).toBe('1.000 ft');
    expect(plain(formatDistance(3000, formatter))).toBe('1,9 mi');
    expect(distanceParts(300, formatter)).toEqual({ value: '1.000', unit: 'ft' });
    expect(plain(formatCityDistance(61_400, formatter))).toBe('38 mi');
    expect(plain(formatWholeLength(3, formatter))).toBe('3 mi');
  });

  it('writes yards under half a mile for a British page set to miles, as under Automatic', () => {
    expect(plain(formatDistance(300, formatterFor('en', 'GB', 'imperial')))).toBe('350 yd');
    expect(plain(formatDistance(300, formatterFor('en', 'GB', 'auto')))).toBe('350 yd');
    expect(plain(formatDistance(300, formatterFor('en', 'US', 'auto')))).toBe('1,000 ft');
    expect(formatDistance(300, formatterFor('en', 'GB', 'metric'))).toBe('300 m');
  });
});

describe('distances where the region measures in miles', () => {
  // The same lengths as ScooterModelsTests.testLengthsAreInMilesWhereTheRegionMeasuresInMiles on iOS.
  const lengths: [number, string, string][] = [
    [2, '7 ft', '2 yd'], [12, '40 ft', '10 yd'], [80, '250 ft', '90 yd'],
    [100, '350 ft', '100 yd'], [300, '1,000 ft', '350 yd'], [800, '2,600 ft', '850 yd'],
    [805, '0.5 mi', '0.5 mi'], [1000, '0.62 mi', '0.62 mi'], [3000, '1.9 mi', '1.9 mi'],
    [14_000, '8.7 mi', '8.7 mi'], [61_000, '38 mi', '38 mi'],
  ];

  it('gives feet in the US and yards in the UK under half a mile, then miles, as iOS does on roads', () => {
    for (const [meters, us, uk] of lengths) {
      expect(plain(formatDistance(meters, formatterFor('en', 'US'))), `${meters} m`).toBe(us);
      expect(plain(formatDistance(meters, formatterFor('en', 'GB'))), `${meters} m`).toBe(uk);
    }
  });

  it('names the units in the UI language', () => {
    expect(plain(formatDistance(300, formatterFor('fr', 'US')))).toBe('1 000 pi');
    expect(plain(formatDistance(3000, formatterFor('es', 'US')))).toBe('1.9 mi');
    expect(plain(formatDistance(3000, formatterFor('nb', 'GB')))).toBe('1,9 miles');
  });

  it('splits the number from its unit', () => {
    expect(distanceParts(300, formatterFor('en', 'US'))).toEqual({ value: '1,000', unit: 'ft' });
    expect(distanceParts(14_000, formatterFor('en', 'GB'))).toEqual({ value: '8.7', unit: 'mi' });
    expect(distanceParts(320, formatterFor('en', 'CH'))).toEqual({ value: '320', unit: 'm' });
    expect(distanceParts(1449, formatterFor('en'))).toEqual({ value: '1.4', unit: 'km' });
  });

  it('leaves Switzerland and Canada in metres', () => {
    expect(formatDistance(300, formatterFor('en', 'CH'))).toBe('300 m');
    // French with the no-break space ICU writes, as the iPhone and Android apps do: Canada's, and Switzerland's narrow one.
    expect(formatDistance(1449, formatterFor('fr', 'CA'))).toBe('1,4\u00A0km');
    expect(formatDistance(1449, formatterFor('fr', 'CH'))).toBe('1,4\u202Fkm');
    expect(formatDistance(800, formatterFor('es', 'MX'))).toBe('800 m');
  });
});

describe('formatCityDistance', () => {
  it('rounds to whole kilometres, or whole miles, and never shows zero', () => {
    expect(formatCityDistance(61_400, formatterFor('en'))).toBe('61 km');
    expect(formatCityDistance(61_500, formatterFor('en'))).toBe('62 km');
    expect(formatCityDistance(300, formatterFor('en', 'CH'))).toBe('1 km');
    expect(plain(formatCityDistance(61_400, formatterFor('en', 'US')))).toBe('38 mi');
    expect(plain(formatCityDistance(300, formatterFor('en', 'GB')))).toBe('1 mi');
  });
});
