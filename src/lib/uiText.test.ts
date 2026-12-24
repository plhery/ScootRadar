import { describe, expect, it } from 'vitest';
import { translate, type AppLocale, type TranslationKey } from '@/lib/i18n';
import { formatClockTime, formatDayOfYear, formatUiText, formatWallTime, isSingular, type UiTextFormatter } from '@/lib/uiText';
import '@/test/languages';

// Echoes the key and its values, so the test shows what reaches the dictionary.
const i18n: UiTextFormatter = {
  locale: 'de',
  t: (key: TranslationKey, values = {}) =>
    [key, ...Object.entries(values).map(([name, value]) => `${name}=${value}`)].join(' '),
  formatNumber: value => new Intl.NumberFormat('de-CH').format(value),
};

// Built in local time, so the expectations hold in any time zone.
const AT = new Date(2026, 9, 3, 14, 2).getTime();

describe('formatDayOfYear', () => {
  it('writes the first of a month as French does', () => {
    for (const region of ['CH', 'FR', 'BE', undefined]) {
      expect(formatDayOfYear('12-01', 'fr', region)).toBe('1er décembre');
      expect(formatDayOfYear('12-11', 'fr', region)).toBe('11 décembre');
    }
    expect(formatDayOfYear('12-01', 'de', 'CH')).toBe('1. Dezember');
    expect(formatDayOfYear('12-01', 'en', 'US')).toBe('December 1');
  });
});

describe('formatClockTime', () => {
  it('shows hours and minutes on the 24-hour clock in every app language', () => {
    for (const locale of ['de', 'fr', 'it', 'nl', 'nb', 'pt', 'es', 'is', 'en'] as const) {
      expect(formatClockTime(AT, locale)).toBe('14:02');
    }
    expect(formatClockTime(new Date(2026, 9, 3, 7, 5).getTime(), 'en')).toBe('07:05');
  });

  it('puts the day of the week before a time of another day, and the sentence\'s word between the two', () => {
    const say = (locale: AppLocale, region?: string): UiTextFormatter =>
      ({ locale, region, t: (key, values) => translate(locale, key, values), formatNumber: value => String(value) });
    const idle = (locale: AppLocale, weekday: boolean, region?: string) =>
      formatUiText({ key: 'dock.lastSeen.idle.many', time: AT, ...(weekday ? { weekday } : {}) }, say(locale, region)).replaceAll('\u202f', ' ');
    // 3 October 2026 is a Saturday.
    const sentences: Record<AppLocale, [today: string, anotherDay: string]> = {
      en: ['Faded ones last seen at 14:02', 'Faded ones last seen Sat at 14:02'],
      de: ['Blasse Fahrzeuge: Stand 14:02', 'Blasse Fahrzeuge: Stand Sa, 14:02'],
      fr: ['En pâle, positions de 14:02', 'En pâle, positions de sam. à 14:02'],
      it: ['Posizioni sbiadite rilevate alle 14:02', 'Posizioni sbiadite rilevate sab alle 14:02'],
      nb: ['Bleke sist sett kl. 14:02', 'Bleke sist sett lør. kl. 14:02'],
      nl: ['Vervaagd: laatst gezien om 14:02', 'Vervaagd: laatst gezien za om 14:02'],
      pt: ['Esbatidas: vistas pela última vez às 14:02', 'Esbatidas: vistas pela última vez sábado às 14:02'],
      es: ['Posiciones tenues registradas a las 14:02', 'Posiciones tenues registradas el sáb a las 14:02'],
      is: ['Dauf tákn: staðan kl. 14:02', 'Dauf tákn: staðan lau. kl. 14:02'],
    };
    for (const [locale, [today, anotherDay]] of Object.entries(sentences) as [AppLocale, [string, string]][]) {
      expect(idle(locale, false)).toBe(today);
      expect(idle(locale, true)).toBe(anotherDay);
    }
    expect(idle('en', true, 'US')).toBe('Faded ones last seen Sat at 2:02 PM');

    // In the middle of a sentence, in the form its count takes, and where the sentence has no word of its own.
    const faded = (locale: AppLocale, count: number) => formatUiText({ key: 'providers.faded.labelUpdating', numbers: { count }, time: AT,
      weekday: true, one: { key: 'providers.faded.labelUpdating.one', count } }, say(locale));
    expect(faded('nb', 1)).toBe('1 blek, sist sett lør. kl. 14:02, oppdateres.');
    expect(faded('fr', 2)).toBe('2 en pâle, positions de sam. à 14:02, mise à jour en cours.');
    const tip = (locale: AppLocale) => formatUiText({ key: 'lastSeen.tip', values: { name: 'Voi' }, time: AT, weekday: true }, say(locale));
    expect(tip('en')).toBe('Voi · last seen Sat at 14:02');
    expect(tip('es')).toBe('Voi · última posición el sáb a las 14:02');
  });

  it('tells the time of a place by its clock, and names its time zone where the device\'s clock reads otherwise', () => {
    const device = Intl.DateTimeFormat().resolvedOptions().timeZone;
    // Fourteen hours ahead of UTC, or eleven behind where the device is fourteen ahead.
    const [elsewhere, offset] = new Date(AT).getTimezoneOffset() === -840 ? ['Pacific/Pago_Pago', 'GMT-11'] : ['Pacific/Kiritimati', 'GMT+14'];
    const there = new Date(AT).toLocaleTimeString('en-GB', { timeZone: elsewhere, hour: '2-digit', minute: '2-digit' });

    expect(formatClockTime(AT, 'en', 'CH', device)).toBe('14:02');
    expect(formatClockTime(AT, 'en', 'CH', elsewhere)).toBe(`${there} ${offset}`);
    expect(formatClockTime(AT, 'en', 'US', elsewhere)).toMatch(/^\d{1,2}:\d{2}\s[AP]M GMT[+-]1[14]$/);
    // Icelandic writes the zone first, "GMT+14 – 14:02", which reads as a span of time.
    expect(formatClockTime(AT, 'is', 'IS', elsewhere)).toBe(`${there} ${offset}`);
    // A zone the browser does not know: the device's clock, as before.
    expect(formatClockTime(AT, 'en', 'CH', 'Mars/Olympus_Mons')).toBe('14:02');
  });

  it('passes the time zone of a sentence on to its time', () => {
    const elsewhere = new Date(AT).getTimezoneOffset() === -840 ? 'Pacific/Pago_Pago' : 'Pacific/Kiritimati';
    expect(formatUiText({ key: 'dock.curfew', values: { city: 'Oslo' }, time: AT, timeZone: elsewhere }, i18n))
      .toBe(`dock.curfew city=Oslo time=${formatClockTime(AT, 'de', undefined, elsewhere)}`);
  });
});

describe('formatWallTime', () => {
  it('writes a rule\'s local time as the region writes clock times, whatever the device\'s time zone', () => {
    expect(formatWallTime('23:00', 'de')).toBe('23:00');
    expect(formatWallTime('12:00', 'en', 'CH')).toBe('12:00');
    expect(formatWallTime('23:00', 'en', 'US').replace(/\s/g, ' ')).toBe('11:00 PM');
  });
});

describe('formatUiText', () => {
  it('passes a plain key through', () => {
    expect(formatUiText({ key: 'dock.live' }, i18n)).toBe('dock.live');
  });

  it('substitutes names as they are', () => {
    expect(formatUiText({ key: 'dock.down.two', values: { first: 'Bird', second: 'Dott' } }, i18n))
      .toBe('dock.down.two first=Bird second=Dott');
  });

  it('formats numbers for the locale', () => {
    const grouped = new Intl.NumberFormat('de-CH').format(5412);
    expect(grouped).not.toBe('5412');
    expect(formatUiText({ key: 'dock.truncated', numbers: { shown: 2000, total: 5412 } }, i18n))
      .toBe(`dock.truncated shown=${new Intl.NumberFormat('de-CH').format(2000)} total=${grouped}`);
  });

  it('turns the time into a clock time', () => {
    expect(formatUiText({ key: 'dock.refreshFailed', time: AT }, i18n)).toBe('dock.refreshFailed time=14:02');
  });

  it('takes the singular form of a sentence about a count where the language uses it', () => {
    const scooters = (count: number) => ({ key: 'dock.onMap.other', one: { key: 'dock.onMap.one', count } }) as const;
    const french = { ...i18n, locale: 'fr' } as const;
    // German: one, and nothing else.
    expect(formatUiText(scooters(1), i18n)).toBe('dock.onMap.one');
    expect(formatUiText(scooters(0), i18n)).toBe('dock.onMap.other');
    expect(formatUiText(scooters(2), i18n)).toBe('dock.onMap.other');
    // French: none as well, "0 trottinette sur cette carte".
    expect(formatUiText(scooters(0), french)).toBe('dock.onMap.one');
    expect(formatUiText(scooters(1), french)).toBe('dock.onMap.one');
    expect(formatUiText(scooters(2), french)).toBe('dock.onMap.other');
    expect(formatUiText(scooters(5412), french)).toBe('dock.onMap.other');
  });
});

describe('formatUiText with parts', () => {
  it('formats each part as a sentence of its own, with its own count and form, before substituting it', () => {
    const counted = (key: 'cities' | 'countries', count: number) => ({
      key: `coverage.${key}.other`, numbers: { count }, one: { key: `coverage.${key}.one`, count },
    }) as const;
    const icelandic = { ...i18n, locale: 'is' } as const;
    const text = (cities: number, countries: number) =>
      ({ key: 'coverage.body', parts: { cities: counted('cities', cities), countries: counted('countries', countries) } }) as const;

    expect(formatUiText(text(1, 2), i18n))
      .toBe('coverage.body cities=coverage.cities.one count=1 countries=coverage.countries.other count=2');
    expect(formatUiText(text(21, 22), icelandic))
      .toBe('coverage.body cities=coverage.cities.one count=21 countries=coverage.countries.other count=22');
    expect(formatUiText(text(5412, 21), i18n))
      .toBe(`coverage.body cities=coverage.cities.other count=${new Intl.NumberFormat('de-CH').format(5412)} countries=coverage.countries.other count=21`);
  });
});

describe('isSingular', () => {
  it('is true for one in every app language, and for none only in French', () => {
    for (const locale of ['en', 'de', 'fr', 'it', 'nl', 'nb', 'pt', 'es', 'is'] as const) {
      expect(isSingular(1, locale)).toBe(true);
      expect(isSingular(2, locale)).toBe(false);
      expect(isSingular(1000, locale)).toBe(false);
      expect(isSingular(0, locale)).toBe(locale === 'fr');
    }
  });

  it('is true in Icelandic for a count ending in one, except eleven', () => {
    for (const count of [21, 31, 101, 1001]) expect(isSingular(count, 'is')).toBe(true);
    for (const count of [11, 111, 20]) expect(isSingular(count, 'is')).toBe(false);
    expect(isSingular(21, 'pt')).toBe(false);
  });
});
