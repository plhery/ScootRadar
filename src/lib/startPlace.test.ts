import { describe, expect, it } from 'vitest';
import { TIME_ZONES, TIME_ZONE_ALIASES, TZDATA_VERSION } from '@/generated/timeZones';
import { COVERED_CITIES } from '@/lib/coveredCities';
import { START_PLACES } from '@/lib/firstScootersScript';
import { startCentre as startCentreAmong } from '@/lib/startPlace';
import { timeZoneCountry } from '@/lib/timeZoneCountry';

const startCentre = (timeZone: string | undefined) => startCentreAmong(timeZone, START_PLACES);
const centre = (id: string) => COVERED_CITIES.find(city => city.id === id)!.center;

// Which city a zone opens on is the generator's to pick: startCities in scripts/country-catalog.test.mjs.
describe('startCentre', () => {
  it('is the centre of the city its generator picked for the zone, by its name or an older one', () => {
    expect(startCentre('Europe/Zurich')).toEqual(centre('ch:zurich'));
    expect(startCentre('Europe/Berlin')).toEqual(centre('de:Berlin'));
    expect(startCentre('Europe/Kiev')).toEqual(startCentre('Europe/Kyiv'));
    expect(startCentre('Israel')).toEqual(startCentre('Asia/Jerusalem'));
    expect(startCentre('Israel')).not.toBeNull();
  });

  it('is a covered city of the zone\'s own country wherever the country has one', () => {
    const countries = new Set<string>(COVERED_CITIES.map(city => city.country));
    for (const timeZone of [...Object.keys(TIME_ZONES), ...Object.keys(TIME_ZONE_ALIASES)]) {
      const country = timeZoneCountry(timeZone)!;
      const start = startCentre(timeZone);
      if (countries.has(country)) expect(start, timeZone).not.toBeNull();
      if (!start) continue;
      const city = COVERED_CITIES.find(({ center }) => center[0] === start[0] && center[1] === start[1])!;
      expect(city, timeZone).toBeDefined();
      if (countries.has(country)) expect(city.country, timeZone).toBe(country);
    }
  });

  it('is none, and Switzerland stays, for a zone no table knows or a part of a name', () => {
    for (const timeZone of [undefined, '', ' ', 'UTC', 'Etc/UTC', 'Factory', 'Etc/GMT+5', 'Europe', 'Europe/Ber', 'constructor', '__proto__']) {
      expect(startCentre(timeZone), String(timeZone)).toBeNull();
    }
    // Nor does a page without the places keep the map from opening.
    expect(startCentreAmong('Europe/Zurich', '')).toBeNull();
  });
});

describe('timeZoneCountry', () => {
  it('is the country of a zone the table knows, by its name or an older one, and none for another', () => {
    expect(timeZoneCountry('America/Chicago')).toBe('US');
    expect(timeZoneCountry('America/Montreal')).toBe('CA');
    expect(timeZoneCountry('Europe/Zurich')).toBe('CH');
    expect(timeZoneCountry('Asia/Dubai')).toBe('AE');
    expect(timeZoneCountry('Asia/Tel_Aviv')).toBe('IL');
    expect(timeZoneCountry('Asia/Tokyo')).toBe('JP');
    expect(timeZoneCountry('UTC')).toBeNull();
    expect(timeZoneCountry('Etc/UTC')).toBeNull();
    expect(timeZoneCountry('Factory')).toBeNull();
    expect(timeZoneCountry('__proto__')).toBeNull();
    expect(timeZoneCountry(undefined)).toBeNull();
  });
});

describe('the time zone table', () => {
  it('lists every zone of the world from a named IANA release, with each alias pointing at a zone it lists', () => {
    expect(TZDATA_VERSION).toMatch(/^\d{4}[a-z]$/);
    expect(TIME_ZONES['Europe/Oslo']).toEqual({ country: 'NO', point: [59.9167, 10.75] });
    expect(TIME_ZONES['America/Toronto'].country).toBe('CA');
    expect(TIME_ZONES['Pacific/Honolulu'].country).toBe('US');
    expect(TIME_ZONES['Pacific/Auckland'].country).toBe('NZ');
    expect(TIME_ZONES['Asia/Tokyo'].country).toBe('JP');
    expect(TIME_ZONES['Africa/Cairo'].country).toBe('EG');
    expect(TIME_ZONE_ALIASES['Asia/Tel_Aviv']).toBe('Asia/Jerusalem');
    // Not a place: a device in UTC opens on Switzerland.
    expect(TIME_ZONES['Etc/UTC']).toBeUndefined();
    expect(TIME_ZONE_ALIASES.UTC).toBeUndefined();
    expect(Object.keys(TIME_ZONES).length).toBeGreaterThan(400);
    for (const [alias, zone] of Object.entries(TIME_ZONE_ALIASES)) expect(TIME_ZONES[zone], alias).toBeDefined();
  });
});
