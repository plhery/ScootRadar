import { describe, expect, it } from 'vitest';
import {
  addressQuery,
  parseClientParams,
  parseStoredClientParams,
  serializeClientParams,
  settingsSetBy,
  settingsToSave,
  startingClientParams,
} from '@/lib/clientParams';

const parse = (query: string) => parseClientParams(new URLSearchParams(query));

describe('client params', () => {
  it('parses valid URL settings', () => {
    expect(parseClientParams(new URLSearchParams({
      origin: '47.3769,8.5417',
      minRange: '5000',
      theme: 'dark',
      map: 'detailed',
    }))).toEqual({
      origin: [47.3769, 8.5417],
      minRange: 5000,
      theme: 'dark',
      map: 'detailed',
    });
  });

  it('rejects out-of-range coordinates and malformed values', () => {
    expect(parseClientParams(new URLSearchParams({
      origin: '999,999',
      minRange: 'abc',
      theme: 'sepia',
      map: 'satellite',
      tile: 'sepia',
    }))).toEqual({
      origin: null,
      minRange: undefined,
      theme: undefined,
      map: undefined,
    });
  });

  it('leaves everything undefined when the URL says nothing', () => {
    expect(parse('')).toEqual({ origin: null, minRange: undefined, theme: undefined, map: undefined });
    expect(parse('minRange=')).toMatchObject({ minRange: undefined });
  });

  it('reads a range minimum in whole metres, and nothing else', () => {
    expect(parse('minRange=5000').minRange).toBe(5000);
    expect(parse('minRange=4828').minRange).toBe(4828);
    expect(parse('minRange=0').minRange).toBe(0);
    // Far beyond the slider: the map shows it at the slider's end.
    expect(parse('minRange=250000').minRange).toBe(250_000);
    for (const wrong of ['', ' ', '-5000', '5000.5', '5e3', '5km', 'abc', '1e400', '99999999999999999999']) {
      expect(parse(`minRange=${encodeURIComponent(wrong)}`).minRange, wrong).toBeUndefined();
    }
    expect(parse('').minRange).toBeUndefined();
  });

  it('ignores the battery minimum of links from before the range minimum, beside one or alone', () => {
    expect(parse('minBattery=60')).toEqual({ origin: null, minRange: undefined, theme: undefined, map: undefined });
    expect(parse('minBattery=30&minRange=5000')).toEqual({ origin: null, minRange: 5000, theme: undefined, map: undefined });
    expect(parse('minBattery=60&theme=dark')).toMatchObject({ theme: 'dark' });
    expect(parse('minBattery=60')).not.toHaveProperty('minBattery');
  });

  it('accepts each theme and map style by name', () => {
    expect(parse('theme=light')).toMatchObject({ theme: 'light', map: undefined });
    expect(parse('theme=auto')).toMatchObject({ theme: 'auto' });
    expect(parse('map=calm')).toMatchObject({ theme: undefined, map: 'calm' });
  });

  it('reads the old tile setting', () => {
    expect(parse('tile=dark')).toMatchObject({ theme: 'dark', map: undefined });
    expect(parse('tile=osm')).toMatchObject({ theme: undefined, map: 'detailed' });
    expect(parse('tile=light')).toMatchObject({ theme: undefined, map: undefined });
  });

  it('prefers the new settings over the old one', () => {
    expect(parse('tile=dark&theme=light')).toMatchObject({ theme: 'light', map: undefined });
    expect(parse('tile=osm&map=calm')).toMatchObject({ theme: undefined, map: 'calm' });
    expect(parse('tile=osm&theme=dark')).toMatchObject({ theme: 'dark', map: 'detailed' });
  });

  it('accepts only recognized string values from storage', () => {
    expect(parseStoredClientParams(JSON.stringify({
      origin: '47.4,8.5',
      minRange: '8000',
      theme: 'dark',
      map: 'detailed',
      extra: 'ignored',
    }))).toEqual({
      origin: null,
      minRange: 8000,
      theme: 'dark',
      map: 'detailed',
    });
    expect(parseStoredClientParams(JSON.stringify({ minRange: 8000, theme: ['dark'] }))).toBeNull();
    expect(parseStoredClientParams('["47.4,8.5"]')).toBeNull();
    expect(parseStoredClientParams('{bad json')).toBeNull();
    expect(parseStoredClientParams(null)).toBeNull();
  });

  it('restores settings stored by earlier releases, without their battery minimum', () => {
    expect(parseStoredClientParams(JSON.stringify({ minBattery: '50', tile: 'osm' })))
      .toEqual({ origin: null, minRange: undefined, theme: undefined, map: 'detailed' });
    expect(parseStoredClientParams(JSON.stringify({ tile: 'dark' })))
      .toEqual({ origin: null, minRange: undefined, theme: 'dark', map: undefined });
    // A battery minimum alone, or the old default, says nothing the new defaults do not.
    expect(parseStoredClientParams(JSON.stringify({ minBattery: '60' }))).toBeNull();
    expect(parseStoredClientParams(JSON.stringify({ tile: 'light' }))).toBeNull();
  });

  it('starts from the settings saved, where a link sets none of them', () => {
    const saved = parseStoredClientParams(JSON.stringify({ minRange: '8000', theme: 'dark', zones: '0' }));
    // A shared place: the place is the link's, the settings stay those of this device.
    expect(startingClientParams(parse('origin=47.3769,8.5417'), saved))
      .toEqual({ origin: [47.3769, 8.5417], minRange: 8000, theme: 'dark', map: undefined, zones: false });
    // A campaign's tag, or anything else the map does not read, a battery minimum too, sets nothing.
    expect(startingClientParams(parse('utm_source=newsletter&utm_medium=email&minBattery=30'), saved))
      .toEqual({ origin: null, minRange: 8000, theme: 'dark', map: undefined, zones: false });
    expect(startingClientParams(parse(''), saved)).toEqual({ ...saved, origin: null });
    expect(startingClientParams(parse('theme=neon'), saved)).toMatchObject({ theme: 'dark' });
  });

  it('changes only the settings a link sets', () => {
    const saved = parseStoredClientParams(JSON.stringify({ minRange: '8000', theme: 'dark', zones: '0' }));
    expect(startingClientParams(parse('map=detailed'), saved))
      .toEqual({ origin: null, minRange: 8000, theme: 'dark', map: 'detailed', zones: false });
    // Even back to what nothing chosen means.
    expect(startingClientParams(parse('theme=auto&zones=1&minRange=0'), saved))
      .toEqual({ origin: null, minRange: 0, theme: 'auto', map: undefined, zones: true });
    // Nothing saved: the link's alone.
    expect(startingClientParams(parse('tile=dark&minRange=5000'), null))
      .toEqual({ origin: null, minRange: 5000, theme: 'dark', map: undefined, zones: undefined });
  });

  it('names the settings a link sets, which are its visit\'s alone', () => {
    expect([...settingsSetBy(parse('origin=47.3769,8.5417&utm_source=newsletter&minBattery=30&theme=neon'))]).toEqual([]);
    expect([...settingsSetBy(parse('minRange=0&tile=dark&map=detailed&zones=1'))]).toEqual(['minRange', 'theme', 'map', 'zones']);
    expect([...settingsSetBy(parse('tile=osm'))]).toEqual(['map']);
  });

  it('saves the settings shown but those a link set and the rider has not changed, which stay as saved', () => {
    const saved = parseStoredClientParams(JSON.stringify({ minRange: '8000', theme: 'dark', zones: '0' }));
    const shown = { minRange: 5000, theme: 'light', map: 'detailed', zones: true, vehicles: 'scooter', parking: true } as const;
    expect(settingsToSave(shown, saved, new Set()).toString()).toBe('minRange=5000&theme=light&map=detailed');
    expect(settingsToSave(shown, saved, new Set(['minRange', 'theme', 'map', 'zones'])).toString()).toBe('minRange=8000&theme=dark&zones=0');
    expect(settingsToSave(shown, saved, new Set(['map'])).toString()).toBe('minRange=5000&theme=light');
    // Nothing saved: what nothing chosen means.
    expect(settingsToSave(shown, null, new Set(['minRange', 'theme', 'map', 'zones'])).toString()).toBe('');
  });

  it('serializes only non-default settings', () => {
    expect(serializeClientParams({ theme: 'auto', map: 'calm' }).toString()).toBe('');
    expect(serializeClientParams({ minRange: 15_000, theme: 'dark', map: 'detailed' }).toString())
      .toBe('minRange=15000&theme=dark&map=detailed');
    expect(serializeClientParams({ theme: 'light', map: 'calm' }).toString()).toBe('theme=light');
    expect(serializeClientParams({ minRange: 4828, theme: 'auto', map: 'calm' }).toString()).toBe('minRange=4828');
    expect(serializeClientParams({ minRange: 0, theme: 'auto', map: 'calm' }).toString()).toBe('');
  });

  it('keeps the zones layer in the URL only while it is off', () => {
    expect(parse('zones=0').zones).toBe(false);
    // Links from when the zones were off unless turned on.
    expect(parse('zones=1').zones).toBe(true);
    expect(parse('zones=no').zones).toBeUndefined();
    expect(serializeClientParams({ theme: 'auto', map: 'calm', zones: false }).toString()).toBe('zones=0');
    expect(serializeClientParams({ theme: 'auto', map: 'calm', zones: true }).toString()).toBe('');
    expect(parseStoredClientParams(JSON.stringify({ zones: '0' }))).toMatchObject({ zones: false });
    expect(parseStoredClientParams(JSON.stringify({ zones: '1' }))).toMatchObject({ zones: true });
  });

  it('keeps the parking bays in the URL only while they are off, and saves them as a link sets them', () => {
    expect(parse('parking=0').parking).toBe(false);
    expect(parse('parking=1').parking).toBe(true);
    expect(parse('parking=no').parking).toBeUndefined();
    expect(parse('').parking).toBeUndefined();
    expect(serializeClientParams({ theme: 'auto', map: 'calm', parking: false }).toString()).toBe('parking=0');
    expect(serializeClientParams({ theme: 'auto', map: 'calm', parking: true }).toString()).toBe('');
    expect(serializeClientParams({ theme: 'auto', map: 'calm', parking: true }, new Set(['parking'])).toString()).toBe('parking=1');
    expect(parseStoredClientParams(JSON.stringify({ parking: '0' }))).toMatchObject({ parking: false });
    expect(parseStoredClientParams(JSON.stringify({ parking: '1' }))).toMatchObject({ parking: true });
    const saved = parseStoredClientParams(JSON.stringify({ parking: '0' }));
    expect(startingClientParams(parse(''), saved).parking).toBe(false);
    expect(startingClientParams(parse('parking=1'), saved).parking).toBe(true);
    expect([...settingsSetBy(parse('parking=1'))]).toEqual(['parking']);
    const shown = { minRange: 0, theme: 'auto', map: 'calm', zones: true, vehicles: 'scooter', parking: true } as const;
    // A link that showed the bays for its visit leaves them off for the next.
    expect(settingsToSave(shown, saved, new Set(['parking'])).toString()).toBe('parking=0');
    expect(settingsToSave({ ...shown, parking: false }, null, new Set()).toString()).toBe('parking=0');
  });

  it('never writes the old tile setting, a battery minimum or an origin', () => {
    const written = serializeClientParams({ minRange: 5000, theme: 'dark', map: 'detailed' });
    expect(written.has('tile')).toBe(false);
    expect(written.has('minBattery')).toBe(false);
    expect(written.has('origin')).toBe(false);
  });

  it('reads back what it wrote', () => {
    for (const settings of [
      { minRange: 0, theme: 'auto', map: 'calm' },
      { minRange: 5000, theme: 'light', map: 'detailed' },
      { minRange: 14_484, theme: 'dark', map: 'calm' },
    ] as const) {
      const parsed = parseClientParams(serializeClientParams(settings));
      expect({
        minRange: parsed.minRange ?? 0,
        theme: parsed.theme ?? 'auto',
        map: parsed.map ?? 'calm',
      }).toEqual(settings);
    }
  });

  describe('the vehicles shown (bikes in beta)', () => {
    it('reads Bikes and Both from the address, in either order, and nothing for none or a kind it does not know', () => {
      expect(parse('vehicles=bike').vehicles).toBe('bike');
      expect(parse('vehicles=scooter,bike').vehicles).toBe('both');
      expect(parse('vehicles=bike,scooter').vehicles).toBe('both');
      expect(parse('vehicles=scooter%2Cbike').vehicles).toBe('both');
      expect(parse('vehicles=scooter').vehicles).toBe('scooter');
      expect(parse('').vehicles).toBeUndefined();
      expect(parse('vehicles=car').vehicles).toBeUndefined();
      expect(parse('vehicles=').vehicles).toBeUndefined();
    });

    it('writes nothing for Scooters, and the request\'s own value for the others, with its comma', () => {
      expect(serializeClientParams({ theme: 'auto', map: 'calm', vehicles: 'scooter' }).toString()).toBe('');
      expect(serializeClientParams({ theme: 'auto', map: 'calm', vehicles: 'bike' }).toString()).toBe('vehicles=bike');
      expect(addressQuery(serializeClientParams({ minRange: 5000, theme: 'auto', map: 'calm', vehicles: 'both' })))
        .toBe('minRange=5000&vehicles=scooter,bike');
      // A link that named scooters keeps naming them on its visit.
      expect(serializeClientParams({ theme: 'auto', map: 'calm', vehicles: 'scooter' }, new Set(['vehicles'])).toString())
        .toBe('vehicles=scooter');
    });

    it('is saved on the device, and restored, as the other settings are; a link\'s is its visit\'s alone', () => {
      expect(parseStoredClientParams(JSON.stringify({ vehicles: 'bike' }))).toMatchObject({ vehicles: 'bike' });
      expect(parseStoredClientParams(JSON.stringify({ vehicles: 'scooter,bike' }))).toMatchObject({ vehicles: 'both' });
      expect(parseStoredClientParams(JSON.stringify({ vehicles: 'planes' }))).toBeNull();
      const saved = parseStoredClientParams(JSON.stringify({ vehicles: 'bike' }));
      expect(startingClientParams(parse(''), saved).vehicles).toBe('bike');
      expect(startingClientParams(parse('vehicles=scooter,bike'), saved).vehicles).toBe('both');
      expect([...settingsSetBy(parse('vehicles=bike'))]).toEqual(['vehicles']);
      const shown = { minRange: 0, theme: 'auto', map: 'calm', zones: true, vehicles: 'both', parking: true } as const;
      expect(addressQuery(settingsToSave(shown, saved, new Set()))).toBe('vehicles=scooter,bike');
      expect(settingsToSave(shown, saved, new Set(['vehicles'])).toString()).toBe('vehicles=bike');
      expect(settingsToSave(shown, null, new Set(['vehicles'])).toString()).toBe('');
    });

    it('reads back what it wrote', () => {
      for (const vehicles of ['scooter', 'bike', 'both'] as const) {
        const written = addressQuery(serializeClientParams({ theme: 'auto', map: 'calm', vehicles }));
        expect(parse(written).vehicles ?? 'scooter').toBe(vehicles);
      }
    });
  });
});
