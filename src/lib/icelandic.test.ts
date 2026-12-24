import { afterEach, describe, expect, it, vi } from 'vitest';
import { formatSpeedLimits } from '@/components/ZoneLegend';
import { COUNTRY_CODES, COUNTRY_NAMES } from '@/generated/countries';
import { countryNamer, formatList, formatLocale, languageNamer, pageLanguage } from '@/lib/formatLocale';
import { SUPPORTED_LOCALES, translate, type AppLocale } from '@/lib/i18n';
import { formatListedDay, formatRidePrice } from '@/lib/ridePrice';
import { formatClockTime, formatDayOfYear, formatMonth, formatUiText, isSingular } from '@/lib/uiText';
import { formatDistance } from '@/lib/walking';
import '@/test/languages';

// Node has Icelandic: what it writes is what a browser without it, as Chrome, has to.
const withoutIcelandic = () => vi.spyOn(Intl.DateTimeFormat, 'supportedLocalesOf').mockReturnValue([]);
const plain = (text: string) => text.replace(/[\u00a0\u202f]/g, ' ');

afterEach(() => vi.restoreAllMocks());

/** Everything the page writes through Intl. 1 February 2026 is a Sunday. */
function written(locale: AppLocale): string[] {
  const i18n = { locale, region: 'IS', t: (key: Parameters<typeof translate>[1], values?: Parameters<typeof translate>[2]) => translate(locale, key, values),
    formatNumber: (value: number) => new Intl.NumberFormat(formatLocale(locale, 'IS')).format(value) };
  const days = Array.from({ length: 7 }, (_, day) => new Date(2026, 1, 1 + day, 7, 5).getTime());
  const months = Array.from({ length: 12 }, (_, month) => month + 1);
  return [
    ...days.map(time => formatUiText({ key: 'dock.lastSeen.idle.many', time, weekday: true }, i18n)),
    ...months.map(month => formatMonth(month, locale, 'IS')),
    ...months.map(month => formatDayOfYear(`${String(month).padStart(2, '0')}-05`, locale, 'IS')),
    ...months.map(month => formatListedDay(`2026-${String(month).padStart(2, '0')}-05`, locale, 'IS', Date.UTC(2026, 5, 1))),
    formatListedDay('2025-10-18', locale, 'IS', Date.UTC(2026, 5, 1)),
    formatClockTime(days[0], locale, 'IS'),
    i18n.formatNumber(12_345.6),
    formatDistance(300, i18n),
    formatDistance(13_900, i18n),
    formatRidePrice(35_000, 'ISK', locale, 'IS'),
    formatRidePrice(123_450, 'CHF', locale, 'IS'),
    formatSpeedLimits([6, 15], locale, 'IS') ?? '',
    formatList(['Bird', 'Dott', 'Lime'], locale, 'IS'),
    ...SUPPORTED_LOCALES.map(languageNamer(locale)),
    ...COUNTRY_CODES.filter(code => code !== 'XK').map(countryNamer(locale, 'IS')),
    ...Array.from({ length: 130 }, (_, count) => String(isSingular(count, locale))),
  ].map(plain);
}

describe('Icelandic in a browser without it', () => {
  it('reads as where the browser has Icelandic', () => {
    const expected = written('is');
    expect(expected[0]).toBe('Dauf tákn: staðan sun. kl. 07:05');
    withoutIcelandic();
    expect(written('is')).toEqual(expected);
  });

  it('names Kosovo as the catalog does, and a country it does not know by its code', () => {
    withoutIcelandic();
    expect(countryNamer('is')('XK')).toBe(COUNTRY_NAMES.XK.is);
    expect(countryNamer('is')('ZZ')).toBe('ZZ');
  });

  it('leaves the page in Icelandic, and the other languages as they are', () => {
    const german = written('de');
    withoutIcelandic();
    expect(pageLanguage('is', 'IS')).toBe('is-IS');
    expect(written('de')).toEqual(german);
  });
});
