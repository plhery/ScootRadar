import { describe, expect, it } from 'vitest';
import { isTranslationKey, SUPPORTED_LOCALES, translate, translationKeys, type TranslationKey } from '@/lib/i18n';
import type { UiText } from '@/lib/uiText';
import { vehicleNameKey, vehicleText, vehicleWord } from '@/lib/vehicleWords';
import '@/test/languages';

const placeholders = (sentence: string) => [...sentence.matchAll(/\{(\w+)\}/g)].map(match => match[1]).sort();
// What is said of one bike, by what it is ("Lime bike", its card), not another mode's words for a scooter's sentence.
const BIKE_NAMES = new Set(['marker.bike', 'card.kind.bike', 'card.close.bike']);
// Said of the scooters' season or of the bikes', never of the two at once: Both has no sentence of its own (dockModel.ts).
const ONE_KIND = new Set(['dock.season.bike', 'dock.seasonUntilSpring.bike']);

describe('the words of what the map shows', () => {
  it('are the sentence for bikes, or for both, where there is one, and the scooters\' sentence elsewhere', () => {
    expect(vehicleWord('dock.empty')).toBe('dock.empty');
    expect(vehicleWord('dock.empty', 'scooter')).toBe('dock.empty');
    expect(vehicleWord('dock.empty', 'bike')).toBe('dock.empty.bike');
    expect(vehicleWord('dock.empty', 'both')).toBe('dock.empty.vehicle');
    // A night ban is a scooter rule, said in its words whatever is shown.
    expect(vehicleWord('maint.backAround', 'bike')).toBe('maint.backAround');
  });

  it('turn a sentence, its singular and its parts', () => {
    const text: UiText = {
      key: 'dock.nearby.other',
      one: { key: 'dock.nearby.one', count: 1 },
      numbers: { count: 1 },
      parts: { tail: { key: 'dock.finding' }, rule: { key: 'maint.backAround' } },
    };
    expect(vehicleText(text, 'scooter')).toBe(text);
    expect(vehicleText(text, 'bike')).toEqual({
      key: 'dock.nearby.other.bike',
      one: { key: 'dock.nearby.one.bike', count: 1 },
      numbers: { count: 1 },
      parts: { tail: { key: 'dock.finding.bike' }, rule: { key: 'maint.backAround' } },
    });
    expect(vehicleText(text, 'both').key).toBe('dock.nearby.other.vehicle');
  });

  it('name a vehicle by what it is, whatever is shown', () => {
    expect(vehicleNameKey({})).toBe('marker.scooter');
    expect(vehicleNameKey({}, true)).toBe('marker.scooterAway');
    expect(vehicleNameKey({ vehicle_type: 'ebike' })).toBe('marker.ebike');
    expect(vehicleNameKey({ vehicle_type: 'ebike' }, true)).toBe('marker.ebikeAway');
    expect(vehicleNameKey({ vehicle_type: 'bike' })).toBe('marker.bike');
    expect(vehicleNameKey({ vehicle_type: 'cargo' }, true)).toBe('marker.bikeAway');
    // A cargo bike, electric or not; a scooter is never one, whatever it says.
    expect(vehicleNameKey({ vehicle_type: 'ebike', cargo: true })).toBe('marker.cargoEbike');
    expect(vehicleNameKey({ vehicle_type: 'ebike', cargo: true }, true)).toBe('marker.cargoEbikeAway');
    expect(vehicleNameKey({ vehicle_type: 'bike', cargo: true })).toBe('marker.cargoBike');
    expect(vehicleNameKey({ vehicle_type: 'bike', cargo: true }, true)).toBe('marker.cargoBikeAway');
    expect(vehicleNameKey({ cargo: true })).toBe('marker.scooter');
  });

  it('come in pairs, for bikes and for both, of a sentence that is there, in every language with its placeholders', () => {
    const worded = (['bike', 'vehicle'] as const).flatMap(noun =>
      translationKeys().filter(key => key.endsWith(`.${noun}`) && !BIKE_NAMES.has(key)).map(key => [key, key.slice(0, -noun.length - 1)] as const));
    expect(worded.length).toBeGreaterThan(40);
    for (const [key, base] of worded) {
      expect(isTranslationKey(base), base).toBe(true);
      const other = key.endsWith('.bike') ? `${base}.vehicle` : `${base}.bike`;
      expect(isTranslationKey(other), other).toBe(!ONE_KIND.has(key));
      for (const locale of SUPPORTED_LOCALES) {
        const sentence = translate(locale, key as TranslationKey);
        expect(sentence, `${locale} ${key}`).not.toBe('');
        expect(sentence, `${locale} ${key}`).not.toBe(translate(locale, base as TranslationKey));
        expect(placeholders(sentence), `${locale} ${key}`).toEqual(placeholders(translate(locale, base as TranslationKey)));
      }
    }
  });

  it('say no scooter in a sentence for bikes', () => {
    const scooterWords: Record<string, RegExp> = {
      en: /scooter/i, de: /scooter|roller/i, fr: /trottinette/i, it: /monopattin/i, nl: /step/i,
      nb: /sparkesykkel|sparkesykler/i, pt: /trotinete|patinete/i, es: /patinete/i, is: /rafskút/i,
    };
    const bikeKeys = translationKeys().filter(key => key.endsWith('.bike'));
    for (const locale of SUPPORTED_LOCALES) {
      for (const key of bikeKeys) expect(translate(locale, key as TranslationKey), `${locale} ${key}`).not.toMatch(scooterWords[locale]);
    }
  });
});
