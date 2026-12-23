import { formatLocale } from '@/lib/formatLocale';
import type { AppLocale, TranslationKey } from '@/lib/i18n';
import { icelandic, lacksIcelandic } from '@/lib/icelandic';
import type { UnitsChoice } from '@/lib/walking';

/** A sentence and its raw values, so the logic that picks it stays free of React and locale. */
export interface UiText {
  key: TranslationKey;
  /** Substituted as they are, e.g. provider names. */
  values?: Record<string, string>;
  /** Formatted for the locale before they are substituted. */
  numbers?: Record<string, number>;
  /** Epoch milliseconds, substituted for {time} as a clock time. */
  time?: number;
  /** The time zone of a place {time} is told for, by whose clock it is told: see formatClockTime. */
  timeZone?: string;
  /** {time} is of another day: the day of the week stands before it, "Fri at 14:05". */
  weekday?: boolean;
  /** 1 for January, substituted for {month} as the month's name: "April", "avril". */
  month?: number;
  /** A day of the year, "MM-DD", substituted for {date} as the day and the month's name: "15 December", "15. Dezember". */
  date?: string;
  /**
   * For a sentence about a count: its singular form, which takes the place of
   * `key` where the language shown uses the singular for that count.
   */
  one?: { key: TranslationKey; count: number };
  /**
   * Phrases of their own, formatted like this one and substituted for their
   * name, so that each count of a sentence about two takes its own form:
   * "{cities} in {countries}".
   */
  parts?: Record<string, UiText>;
}

/** The value of useI18n() satisfies this. */
export interface UiTextFormatter {
  locale: AppLocale;
  /** The format region, Switzerland when absent; see formatLocale.ts. */
  region?: string;
  /** The region whose units Automatic follows, the format region's when absent. See walking.ts. */
  unitsRegion?: string;
  /** The units chosen in the settings, over the region's; Automatic when absent. See walking.ts. */
  units?: UnitsChoice;
  t: (key: TranslationKey, values?: Record<string, string | number>) => string;
  formatNumber: (value: number) => string;
}

/**
 * "09:05" and "23:05" in Switzerland, "9:05 AM" and "11:05 PM" in the US,
 * "23 h 05" in Quebec: two-digit hours on a 24-hour clock, as iOS writes them,
 * and no leading zero on a 12-hour one. For a place in another time zone, given,
 * the time by the place's clock, named after it where the device's clock reads
 * otherwise: Oslo's night ban ends at "05:00 GMT+2" seen from New York.
 */
export function formatClockTime(time: number, locale: AppLocale, region?: string, timeZone?: string): string {
  const tag = formatLocale(locale, region);
  const clock = { hour: clockHour(tag), minute: '2-digit' as const };
  if (!timeZone || !clockDiffers(time, timeZone)) return new Date(time).toLocaleTimeString(tag, clock);
  const parts = new Intl.DateTimeFormat(tag, { ...clock, timeZone, timeZoneName: 'short' }).formatToParts(time);
  // Icelandic has the zone first, "GMT+1 – 05:00", which reads as a span of time.
  if (parts[0]?.type === 'timeZoneName') return `${new Date(time).toLocaleTimeString(tag, { ...clock, timeZone })} ${parts[0].value}`;
  return parts.map(part => part.value).join('');
}

/** A rule's local "HH:MM", as formatClockTime writes clock times, by no device's clock: "23:00", "11:00 PM". */
export function formatWallTime(time: string, locale: AppLocale, region?: string): string {
  const tag = formatLocale(locale, region);
  const [hours, minutes] = time.split(':').map(Number);
  return new Date(Date.UTC(2001, 0, 1, hours, minutes)).toLocaleTimeString(tag, { hour: clockHour(tag), minute: '2-digit', timeZone: 'UTC' });
}

function clockHour(tag: string): 'numeric' | '2-digit' {
  const { hourCycle } = new Intl.DateTimeFormat(tag, { hour: 'numeric' }).resolvedOptions();
  return hourCycle === 'h11' || hourCycle === 'h12' ? 'numeric' : '2-digit';
}

/** Whether a time zone's clock reads otherwise than the device's at that instant; not for one the browser does not know. */
function clockDiffers(time: number, timeZone: string): boolean {
  const clock = (zone?: string) =>
    new Date(time).toLocaleString('en-GB', { timeZone: zone, day: 'numeric', hour: '2-digit', minute: '2-digit', hourCycle: 'h23' });
  try {
    return clock(timeZone) !== clock();
  } catch {
    return false;
  }
}

/**
 * Whether a count takes the singular in this language: 1 in all of them, 0 as
 * well in French ("0 trottinette"), and 21, 31, 101 and so on in Icelandic. The
 * logic that picks a sentence does not know the language, so this is decided
 * where the sentence is written.
 */
export function isSingular(count: number, locale: AppLocale): boolean {
  if (lacksIcelandic(locale)) return icelandic.isSingular(count);
  // Plain "pt" follows Brazil, where 0 is singular too; the app is written for Portugal.
  return new Intl.PluralRules(locale === 'pt' ? 'pt-PT' : locale).select(count) === 'one';
}

/** The month's name in the language, as it stands in a sentence: "April", "avril". 1 is January. */
export function formatMonth(month: number, locale: AppLocale, region?: string): string {
  if (lacksIcelandic(locale)) return icelandic.month(month);
  return new Intl.DateTimeFormat(formatLocale(locale, region), { month: 'long', timeZone: 'UTC' })
    .format(Date.UTC(2001, month - 1, 15));
}

/**
 * A day of the year, "MM-DD", as the language and region write it: "15 December", "December 15" in the US. French
 * writes the first of a month "1er décembre", which Intl gives as "1 décembre".
 */
export function formatDayOfYear(date: string, locale: AppLocale, region?: string): string {
  const [month, dayOfMonth] = date.split('-').map(Number);
  if (lacksIcelandic(locale)) return icelandic.dayOfYear(month, dayOfMonth);
  const day = new Intl.DateTimeFormat(formatLocale(locale, region), { day: 'numeric', month: 'long', timeZone: 'UTC' })
    .format(Date.UTC(2001, month - 1, dayOfMonth));
  return locale === 'fr' ? day.replace(/^1(?=\s)/, '1er') : day;
}

export function formatUiText(text: UiText, formatter: UiTextFormatter): string {
  const { locale, region, t, formatNumber } = formatter;
  const values: Record<string, string | number> = { ...text.values };
  for (const [name, value] of Object.entries(text.numbers ?? {})) values[name] = formatNumber(value);
  const clock = text.time === undefined ? undefined : formatClockTime(text.time, locale, region, text.timeZone);
  if (clock !== undefined) values.time = clock;
  if (text.weekday && text.time !== undefined && clock !== undefined) {
    values.time = t('time.otherDay', { day: formatWeekday(text.time, locale, region), time: clock });
  }
  if (text.month !== undefined) values.month = formatMonth(text.month, locale, region);
  if (text.date !== undefined) values.date = formatDayOfYear(text.date, locale, region);
  for (const [name, part] of Object.entries(text.parts ?? {})) values[name] = formatUiText(part, formatter);
  const sentence = t(text.one && isSingular(text.one.count, locale) ? text.one.key : text.key, values);
  return text.weekday && typeof values.time === 'string' ? sayOnce(sentence, values.time, t('time.otherDay')) : sentence;
}

/** The day of the week, short, as the language and region write it: "Sun", "dim.". */
function formatWeekday(time: number, locale: AppLocale, region?: string): string {
  if (lacksIcelandic(locale)) return icelandic.weekday(new Date(time).getDay());
  return new Intl.DateTimeFormat(formatLocale(locale, region), { weekday: 'short' }).format(time);
}

/**
 * The sentences about a time say their word before it, "last seen at 14:02", and a time of another day holds the same
 * word after its day (`otherDay`, "{day} at {time}"), so the sentence's goes: "last seen Sun at 14:02", where it read
 * "last seen at Sun 14:02". As in the apps (ScooterDockStatus.seenSentence).
 */
function sayOnce(sentence: string, time: string, otherDay: string): string {
  const at = sentence.indexOf(time);
  const word = /\{day\}\s(.+)\s\{time\}/.exec(otherDay)?.[1];
  const before = sentence.slice(0, at).trimEnd();
  if (at <= 0 || !word || !before.endsWith(` ${word}`)) return sentence;
  return before.slice(0, before.length - word.length) + sentence.slice(at);
}
