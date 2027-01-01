import { describe, expect, it } from 'vitest';
import { PROVIDERS } from '@/lib/types';
import {
  BIKE_PROVIDER_ONLY_STORAGE_KEY, BIKE_PROVIDERS_OFF_CHECKED_STORAGE_KEY, BIKE_PROVIDERS_OFF_STORAGE_KEY, LEGACY_PROVIDERS_STORAGE_KEY, PROVIDER_ONLY_STORAGE_KEY,
  PROVIDERS_OF_NOVEMBER_2026, PROVIDERS_OFF_CHECKED_STORAGE_KEY, PROVIDERS_OFF_STORAGE_KEY, PROVIDERS_SINCE_5_DECEMBER_2026, providerOnlyToSave, providersOffByKind,
  providersOffToSave, savedProvidersOff,
} from './providerFilterStorage';

const BEFORE = ['bird', 'bolt', 'dott', 'hopp', 'lime', 'pony', 'publibike', 'voi'];
const NOW = [...BEFORE, 'zeus', 'whoosh', 'ridemovi'];
const reading = (stored: Record<string, string>) => (key: string) => stored[key] ?? null;
const sorted = (set: Set<string> | null) => set && [...set].sort();

describe('the providers a visitor keeps off', () => {
  it('reads those turned off, among the providers the map has', () => {
    expect(sorted(savedProvidersOff(reading({ [PROVIDERS_OFF_STORAGE_KEY]: '["bolt","gone"]' }), NOW))).toEqual(['bolt']);
    expect(sorted(savedProvidersOff(reading({ [PROVIDERS_OFF_STORAGE_KEY]: '[]' }), NOW))).toEqual([]);
    // Ahead of a legacy list, which a visit since then removes.
    expect(sorted(savedProvidersOff(reading({ [PROVIDERS_OFF_STORAGE_KEY]: '["voi"]', [LEGACY_PROVIDERS_STORAGE_KEY]: '["lime"]' }), NOW))).toEqual(['voi']);
  });

  it('turns no provider added since 11 October 2026 off from a legacy list of those on', () => {
    // Written on a visit before 11 October, filters untouched: every provider then.
    expect(sorted(savedProvidersOff(reading({ [LEGACY_PROVIDERS_STORAGE_KEY]: JSON.stringify(BEFORE) }), NOW))).toEqual([]);
    // Lime alone, then or since: the others of then go off, the providers added since stay on.
    expect(sorted(savedProvidersOff(reading({ [LEGACY_PROVIDERS_STORAGE_KEY]: '["lime"]' }), NOW)))
      .toEqual(['bird', 'bolt', 'dott', 'hopp', 'pony', 'publibike', 'voi']);
    expect(sorted(savedProvidersOff(reading({ [LEGACY_PROVIDERS_STORAGE_KEY]: '["lime","zeus"]' }), NOW)))
      .toEqual(['bird', 'bolt', 'dott', 'hopp', 'pony', 'publibike', 'voi']);
    expect(sorted(savedProvidersOff(reading({ [LEGACY_PROVIDERS_STORAGE_KEY]: JSON.stringify([...BEFORE, 'whoosh']) }), NOW))).toEqual(['zeus']);
    // Written since: every provider of its day, those added after it missing.
    expect(sorted(savedProvidersOff(reading({ [LEGACY_PROVIDERS_STORAGE_KEY]: JSON.stringify([...BEFORE, 'zeus']) }), NOW))).toEqual([]);
  });

  it('keeps nothing from a list it cannot read, or one naming a provider the map no longer has, as before', () => {
    expect(savedProvidersOff(reading({}), NOW)).toBeNull();
    expect(savedProvidersOff(reading({ [PROVIDERS_OFF_STORAGE_KEY]: '{', [LEGACY_PROVIDERS_STORAGE_KEY]: '[1]' }), NOW)).toBeNull();
    expect(savedProvidersOff(reading({ [LEGACY_PROVIDERS_STORAGE_KEY]: '["lime","gone"]' }), NOW)).toBeNull();
  });

  it('keeps a visitor with one provider on to that one, whatever the map adds since', () => {
    const lime = { [PROVIDER_ONLY_STORAGE_KEY]: 'lime', [PROVIDERS_OFF_STORAGE_KEY]: JSON.stringify(BEFORE.filter(provider => provider !== 'lime')) };
    expect(sorted(savedProvidersOff(reading(lime), BEFORE))).toEqual(BEFORE.filter(provider => provider !== 'lime'));
    expect(sorted(savedProvidersOff(reading(lime), NOW))).toEqual(NOW.filter(provider => provider !== 'lime').sort());
    // Ahead of a legacy list too.
    expect(sorted(savedProvidersOff(reading({ [PROVIDER_ONLY_STORAGE_KEY]: 'voi', [LEGACY_PROVIDERS_STORAGE_KEY]: '["lime"]' }), NOW)))
      .toEqual(NOW.filter(provider => provider !== 'voi').sort());
  });

  it('reads the list of those off as before where the one provider kept on is not one the map has', () => {
    expect(sorted(savedProvidersOff(reading({ [PROVIDER_ONLY_STORAGE_KEY]: 'gone', [PROVIDERS_OFF_STORAGE_KEY]: '["bolt"]' }), NOW))).toEqual(['bolt']);
    expect(sorted(savedProvidersOff(reading({ [PROVIDER_ONLY_STORAGE_KEY]: 'gone', [LEGACY_PROVIDERS_STORAGE_KEY]: '["lime"]' }), NOW)))
      .toEqual(['bird', 'bolt', 'dott', 'hopp', 'pony', 'publibike', 'voi']);
    expect(savedProvidersOff(reading({ [PROVIDER_ONLY_STORAGE_KEY]: '' }), NOW)).toBeNull();
  });

  it('keeps the one provider on where exactly one of the map\'s is, and none otherwise', () => {
    expect(providerOnlyToSave(NOW, new Set(['lime']))).toBe('lime');
    expect(providerOnlyToSave(NOW, new Set(['lime', 'gone']))).toBe('lime');
    expect(providerOnlyToSave(NOW, new Set(['lime', 'zeus']))).toBeNull();
    expect(providerOnlyToSave(NOW, new Set())).toBeNull();
    expect(providerOnlyToSave(NOW, new Set(NOW))).toBeNull();
  });

  it('keeps the providers not shown, sorted', () => {
    expect(providersOffToSave(NOW, new Set(NOW))).toBe('[]');
    expect(providersOffToSave(NOW, new Set(['lime', 'zeus']))).toBe(JSON.stringify(['bird', 'bolt', 'dott', 'hopp', 'pony', 'publibike', 'ridemovi', 'voi', 'whoosh']));
  });
});

describe('a visitor who kept one provider before the map kept that choice', () => {
  const FORTY = [...PROVIDERS_OF_NOVEMBER_2026];
  const LATER = [...FORTY, 'newco'];
  /** The providers shown with what was kept, on a map with the providers given. */
  const shown = (providers: string[], stored: Record<string, string>) => {
    const off = savedProvidersOff(reading(stored), providers);
    return providers.filter(provider => !off?.has(provider)).sort();
  };
  /** What a save keeps with the providers given shown, flag and all. */
  const saved = (providers: string[], on: string[]) => {
    const only = providerOnlyToSave(providers, new Set(on));
    return {
      [PROVIDERS_OFF_STORAGE_KEY]: providersOffToSave(providers, new Set(on)),
      ...(only ? { [PROVIDER_ONLY_STORAGE_KEY]: only } : {}),
      [PROVIDERS_OFF_CHECKED_STORAGE_KEY]: '1',
    };
  };

  it('are the map\'s providers of 14 November 2026', () => {
    expect(FORTY).toHaveLength(40);
    expect(FORTY.every(provider => provider in PROVIDERS)).toBe(true);
  });

  it('keeps Lime alone from a list of those off kept before 10 November, on a map that adds a provider since', () => {
    const before = { [PROVIDERS_OFF_STORAGE_KEY]: JSON.stringify(FORTY.filter(provider => provider !== 'lime')) };
    expect(shown(LATER, before)).toEqual(['lime']);
    expect(shown(FORTY, before)).toEqual(['lime']);
    // A one-provider key kept with it goes first, as before.
    expect(shown(LATER, { ...before, [PROVIDER_ONLY_STORAGE_KEY]: 'voi' })).toEqual(['voi']);
  });

  it('turns a provider added since on for a visitor who kept two, with or without the flag', () => {
    const two = { [PROVIDERS_OFF_STORAGE_KEY]: JSON.stringify(FORTY.filter(provider => !['bolt', 'lime'].includes(provider))) };
    expect(shown(LATER, two)).toEqual(['bolt', 'lime', 'newco']);
    expect(shown(LATER, saved(FORTY, ['bolt', 'lime']))).toEqual(['bolt', 'lime', 'newco']);
  });

  it('reads the list once: Lime and a provider added since, saved with the flag, stay both on', () => {
    const both = saved(LATER, ['lime', 'newco']);
    expect(both[PROVIDER_ONLY_STORAGE_KEY]).toBeUndefined();
    expect(shown(LATER, both)).toEqual(['lime', 'newco']);
    // Without the flag the same list would read as Lime alone.
    const unflagged = Object.fromEntries(Object.entries(both).filter(([key]) => key !== PROVIDERS_OFF_CHECKED_STORAGE_KEY));
    expect(shown(LATER, unflagged)).toEqual(['lime']);
  });

  it('reads the list as kept where its one provider left on is no longer on the map', () => {
    const gone = FORTY.filter(provider => provider !== 'zippy');
    expect(shown(gone, { [PROVIDERS_OFF_STORAGE_KEY]: JSON.stringify(gone) })).toEqual([]);
  });
});

describe('the providers whose bikes a visitor keeps off (Desk [552])', () => {
  /** The providers off for bikes, with what was kept and a list of those off for scooters. */
  const bikesOff = (stored: Record<string, string>, scootersOff?: string[]) => sorted(providersOffByKind(
    reading(scootersOff ? { ...stored, [PROVIDERS_OFF_STORAGE_KEY]: JSON.stringify(scootersOff), [PROVIDERS_OFF_CHECKED_STORAGE_KEY]: '1' } : stored), NOW).bikes);

  it('reads its own list, among the providers the map has', () => {
    expect(bikesOff({ [BIKE_PROVIDERS_OFF_STORAGE_KEY]: '["publibike","gone"]' }, ['bolt'])).toEqual(['publibike']);
  });

  it('starts from the providers off for scooters where none was kept, and from none where neither was', () => {
    expect(bikesOff({}, ['lime', 'voi'])).toEqual(['lime', 'voi']);
    expect(bikesOff({ [PROVIDER_ONLY_STORAGE_KEY]: 'lime' })).toEqual(NOW.filter(provider => provider !== 'lime').sort());
    expect(providersOffByKind(reading({}), NOW)).toEqual({ scooters: null, bikes: null });
  });

  it('keeps an empty list as every bike on, whatever is off for scooters', () => {
    expect(bikesOff({ [BIKE_PROVIDERS_OFF_STORAGE_KEY]: '[]' }, ['lime'])).toEqual([]);
    expect(bikesOff({ [BIKE_PROVIDERS_OFF_STORAGE_KEY]: '[]', [PROVIDER_ONLY_STORAGE_KEY]: 'lime' })).toEqual([]);
  });

  it('falls back to the scooters\' list where its own cannot be read', () => {
    expect(bikesOff({ [BIKE_PROVIDERS_OFF_STORAGE_KEY]: '{' }, ['dott'])).toEqual(['dott']);
  });
});

describe('a visitor with one provider\'s bikes alone', () => {
  const ALL = PROVIDERS_SINCE_5_DECEMBER_2026.flat();
  const LATER = [...ALL, 'newco'];
  /** The map's providers up to and with the one given, and those that came with it. */
  const upTo = (newest: string) =>
    PROVIDERS_SINCE_5_DECEMBER_2026.slice(0, PROVIDERS_SINCE_5_DECEMBER_2026.findIndex(added => added.includes(newest)) + 1).flat();
  const allBut = (providers: readonly string[], ...on: string[]) => JSON.stringify(providers.filter(provider => !on.includes(provider)).sort());
  /** The providers shown for each type on a map with the providers given, "all" where that is every one. */
  const shown = (providers: readonly string[], stored: Record<string, string>) => {
    const { scooters, bikes } = providersOffByKind(reading({ [PROVIDERS_OFF_CHECKED_STORAGE_KEY]: '1', ...stored }), providers);
    const on = (off: Set<string> | null) => off?.size ? providers.filter(provider => !off.has(provider)).sort() : 'all';
    return { scooters: on(scooters), bikes: on(bikes) };
  };
  /** What a save keeps of the bikes with the providers given on. */
  const saved = (providers: readonly string[], ...on: string[]) => {
    const only = providerOnlyToSave(providers, new Set(on));
    return {
      [BIKE_PROVIDERS_OFF_STORAGE_KEY]: providersOffToSave(providers, new Set(on)),
      ...(only ? { [BIKE_PROVIDER_ONLY_STORAGE_KEY]: only } : {}),
      [BIKE_PROVIDERS_OFF_CHECKED_STORAGE_KEY]: '1',
    };
  };

  it('dates a list by the map\'s providers since 5 December 2026, each once', () => {
    expect(new Set(ALL).size).toBe(122);
    expect(ALL).toHaveLength(122);
    expect(ALL.filter(provider => !(provider in PROVIDERS))).toEqual([]);
  });

  it('keeps it alone whatever the map adds since, and turns a new one on beside two', () => {
    expect(shown(LATER, saved(ALL, 'voi')).bikes).toEqual(['voi']);
    expect(shown(LATER, saved(ALL, 'lime', 'voi')).bikes).toEqual(['lime', 'newco', 'voi']);
    expect(shown(LATER, saved(ALL, ...ALL)).bikes).toBe('all');
    // One the map no longer has: the list, as kept.
    expect(shown(['lime', 'newco', 'voi'], { ...saved(ALL, 'voi'), [BIKE_PROVIDER_ONLY_STORAGE_KEY]: 'gone' }).bikes).toEqual(['newco', 'voi']);
  });

  it('puts it back alone from a list kept before the rule, whenever that was', () => {
    for (const newest of ['zippy', 'moin', 'neuron', 'long_beach_bike_share']) {
      expect(shown(LATER, { [BIKE_PROVIDERS_OFF_STORAGE_KEY]: allBut(upTo(newest), 'voi') }).bikes).toEqual(['voi']);
    }
    // One that came among the newest of the list's day.
    expect(shown(LATER, { [BIKE_PROVIDERS_OFF_STORAGE_KEY]: allBut(upTo('dublinbikes'), 'dublinbikes') }).bikes).toEqual(['dublinbikes']);
  });

  it('puts it back alone where a new one was turned off by hand since, which makes the list no newer', () => {
    for (const since of ['felyx', 'neuron', 'newco']) {
      expect(shown(LATER, { [BIKE_PROVIDERS_OFF_STORAGE_KEY]: allBut([...upTo('zippy'), since], 'voi') }).bikes).toEqual(['voi']);
    }
    // An older one on by hand beside it makes the list no older.
    expect(shown(LATER, { [BIKE_PROVIDERS_OFF_STORAGE_KEY]: allBut(upTo('neuron'), 'moin', 'voi') }).bikes)
      .toEqual(['long_beach_bike_share', 'moin', 'newco', 'voi']);
  });

  it('takes the one alone for scooters where the list, older than it, leaves none on', () => {
    const neuron = { [PROVIDER_ONLY_STORAGE_KEY]: 'neuron', [PROVIDERS_OFF_STORAGE_KEY]: allBut(ALL, 'neuron') };
    expect(shown(LATER, { ...neuron, [BIKE_PROVIDERS_OFF_STORAGE_KEY]: allBut(upTo('neuron'), 'neuron') })).toEqual({ scooters: ['neuron'], bikes: ['neuron'] });
    // Neuron's own bikes turned off since, its scooters alone left on: nothing to tell, even from a scooters' list as old.
    const off = { ...neuron, [BIKE_PROVIDERS_OFF_STORAGE_KEY]: allBut(upTo('neuron')) };
    expect(shown(LATER, off)).toEqual({ scooters: ['neuron'], bikes: ['long_beach_bike_share', 'newco'] });
    expect(shown(LATER, { ...off, [PROVIDERS_OFF_STORAGE_KEY]: allBut(upTo('neuron'), 'neuron') }))
      .toEqual({ scooters: ['neuron'], bikes: ['long_beach_bike_share', 'newco'] });
  });

  it('shows all again where the tap on the one alone left nothing of its day on, for scooters or bikes', () => {
    const tapped = { [PROVIDERS_OFF_STORAGE_KEY]: allBut(ALL), [BIKE_PROVIDERS_OFF_STORAGE_KEY]: allBut(upTo('neuron')) };
    expect(shown(ALL, tapped)).toEqual({ scooters: 'all', bikes: 'all' });
    expect(shown(LATER, tapped)).toEqual({ scooters: 'all', bikes: 'all' });
  });

  it('shows all again too where a provider added since the tap is the only one on for scooters', () => {
    // Voi's chip tapped on 27 December, once those of the 23rd had joined its bikes; Neuron came on the 28th, alone.
    const joined = { [PROVIDER_ONLY_STORAGE_KEY]: 'neuron', [PROVIDERS_OFF_STORAGE_KEY]: allBut(ALL, 'neuron') };
    expect(shown(ALL, { ...joined, [BIKE_PROVIDERS_OFF_STORAGE_KEY]: allBut(upTo('moin')) })).toEqual({ scooters: 'all', bikes: 'all' });
    expect(shown(LATER, { [PROVIDER_ONLY_STORAGE_KEY]: 'newco', [PROVIDERS_OFF_STORAGE_KEY]: allBut(ALL), [BIKE_PROVIDERS_OFF_STORAGE_KEY]: allBut(upTo('neuron')) }))
      .toEqual({ scooters: 'all', bikes: 'all' });
    // Chosen alone for both, and the newest of all.
    expect(shown(LATER, { [PROVIDER_ONLY_STORAGE_KEY]: 'newco', [PROVIDERS_OFF_STORAGE_KEY]: allBut(ALL), [BIKE_PROVIDERS_OFF_STORAGE_KEY]: allBut(ALL) }))
      .toEqual({ scooters: ['newco'], bikes: ['newco'] });
  });

  it('leaves the lists as kept where the scooters have some on, or the bikes two', () => {
    const none = { [BIKE_PROVIDERS_OFF_STORAGE_KEY]: allBut(upTo('neuron')) };
    expect(shown(ALL, { ...none, [PROVIDERS_OFF_STORAGE_KEY]: '[]' })).toEqual({ scooters: 'all', bikes: ['long_beach_bike_share'] });
    expect(shown(ALL, { ...none, [PROVIDERS_OFF_STORAGE_KEY]: allBut(ALL, 'bolt', 'voi') })).toEqual({ scooters: ['bolt', 'voi'], bikes: ['long_beach_bike_share'] });
    expect(shown(ALL, { [BIKE_PROVIDERS_OFF_STORAGE_KEY]: allBut(upTo('neuron'), 'lime', 'voi') }).bikes).toEqual(['lime', 'long_beach_bike_share', 'voi']);
    expect(shown(ALL, { [BIKE_PROVIDERS_OFF_STORAGE_KEY]: '["publibike"]' }).bikes).toHaveLength(121);
  });

  it('leaves two chosen with Both as kept, were one the newest: what joins by itself is on for bikes only', () => {
    for (const [providers, newest] of [[ALL, 'long_beach_bike_share'], [LATER, 'newco'], [LATER, 'long_beach_bike_share']] as const) {
      const off = allBut(providers, 'lime', newest);
      expect(shown(providers, { [PROVIDERS_OFF_STORAGE_KEY]: off, [BIKE_PROVIDERS_OFF_STORAGE_KEY]: off })).toEqual({ scooters: ['lime', newest], bikes: ['lime', newest] });
    }
    // Lime alone for scooters, its key kept or not: Long Beach joined its bikes.
    const joined = { [PROVIDERS_OFF_STORAGE_KEY]: allBut(ALL, 'lime'), [BIKE_PROVIDERS_OFF_STORAGE_KEY]: allBut(upTo('neuron'), 'lime') };
    expect(shown(ALL, joined).bikes).toEqual(['lime']);
    expect(shown(ALL, { ...joined, [PROVIDER_ONLY_STORAGE_KEY]: 'lime' })).toEqual({ scooters: ['lime'], bikes: ['lime'] });
  });

  it('reads the list where it says otherwise of the one kept on, as an old page still open leaves them', () => {
    const voi = saved(ALL, 'voi');
    expect(shown(ALL, { ...voi, [BIKE_PROVIDERS_OFF_STORAGE_KEY]: '[]' }).bikes).toBe('all');
    expect(shown(ALL, { ...voi, [BIKE_PROVIDERS_OFF_STORAGE_KEY]: allBut(ALL, 'lime') }).bikes).toEqual(['lime']);
  });

  it('reads an old list once: with the flag, one provider and a later one are a choice', () => {
    const both = saved(ALL, 'voi', 'long_beach_bike_share');
    expect(shown(ALL, both).bikes).toEqual(['long_beach_bike_share', 'voi']);
    const unflagged = { [BIKE_PROVIDERS_OFF_STORAGE_KEY]: both[BIKE_PROVIDERS_OFF_STORAGE_KEY] };
    expect(shown(ALL, unflagged).bikes).toEqual(['voi']);
  });
});
