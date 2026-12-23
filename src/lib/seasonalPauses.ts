import type { ProviderBreak } from '@/generated/scooterApi';
import { appRentsBikes } from '@/lib/catalogCoverage';
import { SWISS_SCOOTER_AREAS } from '@/lib/feedCoverage';
import { boundsContainPoint, haversineM } from '@/lib/geo';
import {
  BIKE_AREA_TOWNS, REGIONAL_BIKE_SYSTEMS, REGIONAL_SCOOTER_CITIES, REGIONAL_SCOOTER_SYSTEMS, regionalCityId, regionalSource, serviceAreas,
  type RegionalScooterCity, type RegionalScooterSystem,
} from '@/lib/regionalScooterSystems';
import { wantsBikes, type VehicleKind } from '@/lib/vehicleKinds';

// Some cities have scooters only part of the year: Montréal takes them off its streets each
// winter. A service area of a catalog says so with `seasonal`; its system's, for all its areas
// that set none. Inside the window, the operator's feed may list nothing or stop answering:
// the map says when the scooters come back rather than that the operator is not sharing data,
// and the cache's alerts stay quiet. The iOS ScooterSeasonalPause reads the same windows from
// ScooterCityCatalog, generated from the same catalogs (scripts/generate-provider-catalog.mjs).
//
// Some towns set no day for the scooters to come back: Skien's stop from 15 December "til det er
// snø- og isfritt", until the streets are clear of snow and ice. Their pause ends 'clear'. It
// holds until CLEAR_BY at the latest, so the alerts are back by then if the scooters are not, and
// the dock shows it only while the map has no scooter in view (dockModel.ts), so it gives way as
// soon as the operator brings them back, whichever day that is.
//
// Seaside towns empty with their visitors, and their operators name no day: Dott's Międzyzdroje and Rewal since
// 18 November 2026, Hoppy's Kos and Zakynthos since their last ferries of the autumn. Their pause ends 'spring': it
// holds and gives way as one until the streets are clear, but no snow keeps the scooters away. The apps published
// before it read no end in it, so the answers also name such a feed, while it lists nothing, as one whose season is
// over (`meta.seasonOver`, springPaused): those apps then say the scooters are back when the operator reopens.
//
// Some operators say themselves when a town's season is over: Whoosh closed Almaty, Astana and
// Zapopan on 24 October 2026. The cache keeps it on the feed's snapshot (`seasonOver`), and it
// pauses the feed as a catalog's window does, until the operator says the season is open again.
// The answers name those feeds (`meta.seasonOver`), so the dock shows the town paused, as one
// until the streets are clear, while no scooter is in view. The iOS app does the same from
// ScooterCity.feeds, each city's feeds with their pauses, generated from the same catalogs.

export interface SeasonalPause {
  /** Local "MM-DD": the first day without scooters. */
  from: string;
  /** Local "MM-DD": the first day they are back; or, on no set day, 'clear', once the streets are clear, or 'spring'. */
  until: string;
  /** The IANA time zone the dates are in: "America/Toronto". */
  timeZone: string;
}

/**
 * The first day a pause until the streets are clear, or until spring, no longer holds, local "MM-DD": 1 May, when
 * Tromsø, the northernmost town covered, starts its season by its rule. Until then the cache's
 * alerts stay quiet for the feed even once its scooters are back, which may be weeks earlier;
 * from then on, a feed that has not come back is reported as any other.
 */
export const CLEAR_BY = '05-01';

/** Whether the pause ends on no set day: once the streets are clear, or in spring. */
const openEnded = (pause: SeasonalPause) => pause.until === 'clear' || pause.until === 'spring';

/**
 * When the scooters come back: in a month, 1 for January, once the streets are clear, after a
 * pause from a local "MM-DD", or in spring.
 */
export type SeasonalReturn = { month: number } | { from: string } | { spring: true };

/**
 * A city in its pause: when its scooters come back, or that its operators have closed its season. `besideOpen` where the
 * box of a city that has scooters now holds the point too, as Oslo's does in Lørenskog: the season then gives way once
 * scooters are in view, whatever its end. `bikes` where it is the season of the town's bike shares, and its words are
 * the bikes' (activeBikePause).
 */
export type ActiveSeasonalPause = { city: string; besideOpen?: true; bikes?: true } & (SeasonalReturn | { seasonOver: true });

const dates = new Map<string, Intl.DateTimeFormat>();

/** The local date in the zone at that instant, "MM-DD". */
function localDate(time: number, timeZone: string): string {
  let format = dates.get(timeZone);
  if (!format) {
    format = new Intl.DateTimeFormat('en-GB', { timeZone, month: '2-digit', day: '2-digit' });
    dates.set(timeZone, format);
  }
  const parts = format.formatToParts(time);
  const part = (type: string) => parts.find(entry => entry.type === type)?.value ?? '';
  return `${part('month')}-${part('day')}`;
}

/**
 * Whether the pause holds at that instant. A window from "11-16" until "04-15" spans the new year;
 * one until the streets are clear, or until spring, holds until CLEAR_BY.
 */
export function pauseHolds(pause: SeasonalPause, now: number): boolean {
  const today = localDate(now, pause.timeZone);
  const until = openEnded(pause) ? CLEAR_BY : pause.until;
  return pause.from < until
    ? today >= pause.from && today < until
    : today >= pause.from || today < until;
}

// Days from one "MM-DD" to the next, forward, in a year of 365 days.
const DAYS_BEFORE_MONTH = [0, 31, 59, 90, 120, 151, 181, 212, 243, 273, 304, 334];
const dayOfYear = (date: string) => DAYS_BEFORE_MONTH[Number(date.slice(0, 2)) - 1] + Number(date.slice(3, 5));
const daysUntil = (from: string, to: string) => (dayOfYear(to) - dayOfYear(from) + 365) % 365;

/**
 * When the scooters come back, when every one of the pauses holds: the soonest of their ends. One
 * until the streets are clear may end any day, so the answer is then the day the last of the
 * operators took its scooters in: Tampere's are away since Voi's of 11 December 2026, not Dott's of
 * the 2nd. One until spring is told only where no other has more to say. Null when one of them does not hold, or there
 * are none.
 */
export function pausesReturn(pauses: readonly SeasonalPause[] | undefined, now: number): SeasonalReturn | null {
  if (!pauses?.length || !pauses.every(pause => pauseHolds(pause, now))) return null;
  if (pauses.some(pause => pause.until === 'clear')) {
    const daysAway = (pause: SeasonalPause) => daysUntil(pause.from, localDate(now, pause.timeZone));
    return { from: pauses.reduce((last, pause) => daysAway(pause) < daysAway(last) ? pause : last).from };
  }
  const dated = pauses.filter(pause => !openEnded(pause));
  if (!dated.length) return { spring: true };
  const soonest = dated.reduce((best, pause) =>
    daysUntil(localDate(now, pause.timeZone), pause.until) < daysUntil(localDate(now, best.timeZone), best.until) ? pause : best);
  return { month: Number(soonest.until.slice(0, 2)) };
}

/** A system's pauses, one per service area; undefined where an area has none. */
export function systemPauses(system: RegionalScooterSystem): (SeasonalPause | undefined)[] {
  return serviceAreas(system).map(area => area.seasonal ?? system.seasonal);
}

/**
 * Each regional system, by its feed's id (`<source>:<system>`), those of bikes alone too: nextbike takes Frýdek-Místek's
 * bikes in on 30 November and its feed answers 404 until 1 March. A pause of theirs keeps the cache's alerts quiet and
 * the feed out of the failed ones, as a scooter feed's, and the dock tells it to a rider looking for bikes
 * (activeBikePause). The apps' catalogs have their towns' pauses apart (bikeSeasons in scripts/country-catalog.mjs).
 */
export const SYSTEMS_BY_FEED = new Map([...REGIONAL_SCOOTER_SYSTEMS, ...REGIONAL_BIKE_SYSTEMS]
  .map(system => [`${regionalSource(system)}:${system.id}`, system]));

/**
 * Whether the feed's every service area is in its seasonal pause: its operator is expected to
 * be quiet, so a failure or old positions say nothing about it. Feeds without a catalog entry,
 * Switzerland's, never pause.
 */
export function feedPaused(feedId: string, now: number, systems: ReadonlyMap<string, RegionalScooterSystem> = SYSTEMS_BY_FEED): boolean {
  const system = systems.get(feedId);
  if (!system) return false;
  const pauses = systemPauses(system);
  return pauses.every(pause => pause !== undefined && pauseHolds(pause, now));
}

/**
 * Whether the feed is paused: its every service area in its seasonal pause (feedPaused), or its
 * operator saying its season is over.
 */
export function snapshotPaused(feed: { id: string; seasonOver?: boolean }, now: number,
  systems: ReadonlyMap<string, RegionalScooterSystem> = SYSTEMS_BY_FEED): boolean {
  return !!feed.seasonOver || feedPaused(feed.id, now, systems);
}

/** Whether the feed's every service area is in a pause until spring. */
export function springPaused(feedId: string, now: number, systems: ReadonlyMap<string, RegionalScooterSystem> = SYSTEMS_BY_FEED): boolean {
  const system = systems.get(feedId);
  return !!system && systemPauses(system).every(pause => pause?.until === 'spring' && pauseHolds(pause, now));
}

// The feed, provider and pause of each service area, by city id.
let cityAreas: Map<string, { feed: string; provider: string; pause: SeasonalPause | undefined }[]> | undefined;

function areasByCity(): NonNullable<typeof cityAreas> {
  if (!cityAreas) {
    cityAreas = new Map();
    for (const system of REGIONAL_SCOOTER_SYSTEMS) {
      for (const area of serviceAreas(system)) {
        const id = regionalCityId(system, area);
        cityAreas.set(id, [...cityAreas.get(id) ?? [],
          { feed: `${regionalSource(system)}:${system.id}`, provider: system.provider, pause: area.seasonal ?? system.seasonal }]);
      }
    }
  }
  return cityAreas;
}

/**
 * Whether the city's operators have all closed its season, or are in their own pause, and one
 * at least has closed it: `seasonOver` holds the feeds whose operator says so.
 */
function closedForSeason(cityId: string, now: number, seasonOver: ReadonlySet<string>): boolean {
  if (!seasonOver.size) return false;
  const areas = areasByCity().get(cityId) ?? [];
  return areas.some(area => seasonOver.has(area.feed))
    && areas.every(area => seasonOver.has(area.feed) || (area.pause !== undefined && pauseHolds(area.pause, now)));
}

/**
 * The city at that point, when its scooters are away for the season, and when they come back: of the cities whose box
 * holds the point, the one whose centre is nearest, as the breaks of the answer are (townAround in scooterSnapshots.ts,
 * which reads the towns' outlines too, too heavy for the page). Null outside every city, where that one has scooters
 * now, and in Switzerland. `seasonOver` holds the feeds whose operator says their season is over.
 */
export function activeSeasonalPause(point: [number, number] | null, now: number,
  cities: readonly RegionalScooterCity[] = REGIONAL_SCOOTER_CITIES,
  seasonOver: ReadonlySet<string> = new Set()): ActiveSeasonalPause | null {
  if (!point) return null;
  const around = cities.filter(city => boundsContainPoint(city.bounds, point[0], point[1]));
  if (!around.length || SWISS_SCOOTER_AREAS.some(area => boundsContainPoint(area.bounds, point[0], point[1]))) return null;
  const metres = (city: RegionalScooterCity) => haversineM(point[0], point[1], city.center[0], city.center[1]);
  const nearest = around.reduce((best, city) => metres(city) < metres(best) ? city : best);
  const seasonOf = (city: RegionalScooterCity) => pausesReturn(city.pauses, now)
    ?? (closedForSeason(city.id, now, seasonOver) ? { seasonOver: true as const } : null);
  const back = seasonOf(nearest);
  if (!back) return null;
  return { city: nearest.city, ...back, ...(around.some(city => city !== nearest && !seasonOf(city)) ? { besideOpen: true as const } : {}) };
}

// The systems of the apps that rent bikes beside their scooters, picked out once.
let bikeRentingSystems: readonly RegionalScooterSystem[] | undefined;

/** Whether a system has a service area at the point that is not in its seasonal pause. */
const runsAt = ([lat, lng]: [number, number], now: number) => (system: RegionalScooterSystem) =>
  serviceAreas(system).some(area => {
    const pause = area.seasonal ?? system.seasonal;
    return boundsContainPoint(area.bounds, lat, lng) && !(pause && pauseHolds(pause, now));
  });

/**
 * The town at that point when its every bike share (bikesOnly) is closed for the season, and when its bikes come back:
 * Trondheim Bysykkel, away from 1 December 2026 until spring, and Vilnius's Cyclocity, until April. Null while one of
 * `scooterSystems` runs there: with bikes alone chosen, the apps that rent bikes beside their scooters, by default.
 */
export function activeBikePause(point: [number, number] | null, now: number,
  scooterSystems: readonly RegionalScooterSystem[] = bikeRentingSystems ??= REGIONAL_SCOOTER_SYSTEMS.filter(appRentsBikes),
  towns: readonly RegionalScooterCity[] = BIKE_AREA_TOWNS): ActiveSeasonalPause | null {
  const season = activeSeasonalPause(point, now, towns);
  return season && !season.besideOpen && !scooterSystems.some(runsAt(point!, now)) ? { ...season, bikes: true } : null;
}

/**
 * The season of the town at that point for a rider who asks for `kinds`: its scooters' (activeSeasonalPause), or its bike
 * shares' (activeBikePause) with bikes alone, and with both where no app has scooters, as Frýdek-Místek.
 */
export function seasonAt(point: [number, number] | null, now: number, seasonOver?: ReadonlySet<string>,
  kinds?: ReadonlySet<VehicleKind>): ActiveSeasonalPause | null {
  if (!wantsBikes(kinds)) return activeSeasonalPause(point, now, undefined, seasonOver);
  if (!kinds!.has('scooter')) return activeBikePause(point, now);
  return activeSeasonalPause(point, now, undefined, seasonOver) ?? activeBikePause(point, now, REGIONAL_SCOOTER_SYSTEMS);
}

/**
 * How many days a break with no set end is told by a greyed chip (providersOnBreak): its first month. One with a set
 * end is told the whole break, with the month the scooters are back.
 */
export const BREAK_CHIP_DAYS = 30;

const DAY_MS = 86_400_000;

/** A provider's break in a town, as the answer gives it (meta.onBreak): when the scooters are back, if it is known. */
export type { ProviderBreak };

/** The local year in the zone at that instant. */
function localYear(time: number, timeZone: string): number {
  return Number(new Intl.DateTimeFormat('en-GB', { timeZone, year: 'numeric' }).format(time));
}

/** The next local day "MM-DD" falls on, today excluded, as "YYYY-MM-DD". */
function nextDay(date: string, now: number, timeZone: string): string {
  const year = localYear(now, timeZone) + (date <= localDate(now, timeZone) ? 1 : 0);
  return `${year}-${date}`;
}

/**
 * The providers on a break in the town, in catalogue order: those whose every service area in it is in its seasonal
 * pause, or of a feed whose operator has closed its season
 * (`seasonOver`, by feed id, with when the cache first saw it closed, or null if it doesn't know). Each is named for
 * the whole break when every pause of its has a set day to end (`back`, the soonest), and else for the break's first
 * BREAK_CHIP_DAYS: from the day its last area paused, a pause until the streets are clear or spring from its first day, a
 * closed season from when it was first seen; one whose start is not known is not named.
 */
export function providersOnBreak(town: Pick<RegionalScooterCity, 'id' | 'city'>, now: number,
  seasonOver: ReadonlyMap<string, number | null> = new Map()): ProviderBreak[] {
  const { city } = town;
  const byProvider = new Map<string, { feed: string; pause: SeasonalPause | undefined }[]>();
  for (const area of areasByCity().get(town.id) ?? []) byProvider.set(area.provider, [...byProvider.get(area.provider) ?? [], area]);
  const breaks: ProviderBreak[] = [];
  for (const [provider, areas] of byProvider) {
    const closed = (feed: string) => seasonOver.has(feed);
    if (!areas.every(area => closed(area.feed) || (area.pause !== undefined && pauseHolds(area.pause, now)))) continue;
    // Every area paused to a set day, none closed by its operator: the whole break, back on the soonest of their ends.
    if (areas.every(area => !closed(area.feed) && !openEnded(area.pause!))) {
      const back = areas.map(area => nextDay(area.pause!.until, now, area.pause!.timeZone)).sort()[0];
      breaks.push({ provider, city, back });
      continue;
    }
    // Days since each area closed; the break began with the last of them.
    const days = areas.map(area => {
      if (closed(area.feed)) {
        const since = seasonOver.get(area.feed);
        return since == null ? null : (now - since) / DAY_MS;
      }
      return daysUntil(area.pause!.from, localDate(now, area.pause!.timeZone));
    });
    if (days.some(day => day === null)) continue;
    if (Math.min(...(days as number[])) >= BREAK_CHIP_DAYS) continue;
    breaks.push({ provider, city,
      ...(areas.some(area => !closed(area.feed) && area.pause!.until === 'clear') && !areas.some(area => closed(area.feed))
        ? { untilClear: true } : {}) });
  }
  return breaks;
}

