/** The days, first and last, a city sets its zones for, in its own time zone, and who the legend says sets them then: "SFMTA, Jan 18–24". */
export interface ZoneDays {
  /** "YYYY-MM-DD". */
  from: string;
  until: string;
  authority: string;
}

const dates = new Map<string, Intl.DateTimeFormat>();

/** The day it is there, as data/city-zones.json writes one: "2027-01-24". */
export function localDay(now: number, timeZone: string): string {
  let date = dates.get(timeZone);
  if (!date) {
    date = new Intl.DateTimeFormat('en-CA', { timeZone, year: 'numeric', month: '2-digit', day: '2-digit' });
    dates.set(timeZone, date);
  }
  return date.format(now);
}

/** Which of the days a city sets its zones for it is there now; undefined on any other day. */
export function daysNow<Days extends Pick<ZoneDays, 'from' | 'until'>>(days: readonly Days[], timeZone: string, now: number): Days | undefined {
  const today = localDay(now, timeZone);
  return days.find(({ from, until }) => from <= today && today <= until);
}
