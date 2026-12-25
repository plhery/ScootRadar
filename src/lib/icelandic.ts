import type { CountryCode } from '@/generated/countries';
import { ICELANDIC_COUNTRY_NAMES } from '@/generated/mapStart';
import type { AppLocale } from '@/lib/i18n';

// Chrome carries no Icelandic among its languages' data, and Intl then answers in the browser's own language: the
// Icelandic website read "staðan Sat kl. 7:20 AM", "aftur í April" and "Bird, Dott, and Lime" in an English Chrome.
// There the words come from the tables here, written as Intl writes them where it has Icelandic (Safari, Firefox and
// Node), and numbers, clock times and lists from a language that writes them the same (formatLocale.ts).

const WEEKDAYS = ['sun.', 'mán.', 'þri.', 'mið.', 'fim.', 'fös.', 'lau.'];
const MONTHS = ['janúar', 'febrúar', 'mars', 'apríl', 'maí', 'júní', 'júlí', 'ágúst', 'september', 'október', 'nóvember', 'desember'];
const SHORT_MONTHS = ['jan.', 'feb.', 'mar.', 'apr.', 'maí', 'jún.', 'júl.', 'ágú.', 'sep.', 'okt.', 'nóv.', 'des.'];
const LANGUAGES: Readonly<Record<AppLocale, string>> = {
  de: 'þýska', fr: 'franska', it: 'ítalska', nl: 'hollenska', nb: 'norska', pt: 'portúgalska', es: 'spænska', is: 'íslenska', en: 'enska',
};

/** Whether the page is in Icelandic in a browser that cannot write it. */
export function lacksIcelandic(locale: AppLocale | undefined): boolean {
  return locale === 'is' && Intl.DateTimeFormat.supportedLocalesOf('is').length === 0;
}

/** Icelandic's words where the browser has none of its own. Months are 1 to 12. */
export const icelandic = {
  weekday: (day: number) => WEEKDAYS[day],
  month: (month: number) => MONTHS[month - 1],
  dayOfYear: (month: number, day: number) => `${day}. ${MONTHS[month - 1]}`,
  shortDay: (month: number, day: number, year?: number) => `${day}. ${SHORT_MONTHS[month - 1]}${year === undefined ? '' : ` ${year}`}`,
  language: (language: AppLocale) => LANGUAGES[language],
  country: (code: string): string | undefined => ICELANDIC_COUNTRY_NAMES[code as CountryCode],
  isSingular: (count: number) => count % 10 === 1 && count % 100 !== 11,
};
