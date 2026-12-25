import { activeCurfew, curfewsAt, type RentalCurfew } from '@/lib/rentalCurfews';
import { RENTAL_CURFEWS } from '@/lib/rentalCurfewCatalog';
import { serviceAreas, type RegionalScooterSystem } from '@/lib/regionalScooterSystems';
import { SYSTEMS_BY_FEED } from '@/lib/seasonalPauses';

// The night bans of the feeds' cities, as the cache reads them: apart from seasonalPauses.ts, whose
// pauses the map page reads at once, so that the bans' boundaries (rentalCurfewCatalog.ts) are not part of it.

/**
 * The feeds of several towns that their operator takes down whole for the ban of one of them, by that ban's id. Voi's
 * listed none of Sandnes's scooters either, from ten minutes past midnight to ten past five, on each of the five nights
 * Stavanger's ban held from 11 to 25 December 2026, Christmas Eve's included; and Vennesla's on Kristiansand's two, though
 * not on the weeknights when Vennesla alone bans. Ryde and Bolt go on listing theirs in such feeds.
 */
const CLOSED_BY: ReadonlyMap<string, string> = new Map([
  ['norway:voi_no_stavanger_sandnes', 'stavanger'],
  ['norway:voi_no_kristiansand_vennesla', 'kristiansand'],
]);

/**
 * Whether a night ban holds at every one of the feed's service areas (rentalCurfews.ts), or the one its operator closes
 * them all for (CLOSED_BY): the operator may then take the feed down until morning, as Dott takes Trondheim's on Friday
 * and Saturday nights, while Entur keeps serving its last positions. The map already says renting is banned; the alerts
 * wait for the morning.
 */
export function feedCurfewed(feedId: string, now: number, systems: ReadonlyMap<string, RegionalScooterSystem> = SYSTEMS_BY_FEED): boolean {
  const system = systems.get(feedId);
  if (!system) return false;
  const closedBy = CLOSED_BY.get(feedId);
  return areaBans(system).every(({ center, bans }) => activeCurfew(center, now, bans) !== null)
    || (!!closedBy && areaBans(system).some(({ center, bans }) => activeCurfew(center, now, bans.filter(ban => ban.id === closedBy)) !== null));
}

/**
 * When the first night ban in force then at one of the feed's service areas ends, if one is: an
 * operator hides its scooters in the ban, so a collection then finds none where they stand by morning.
 */
export function feedCurfewEnds(feedId: string, now: number, systems: ReadonlyMap<string, RegionalScooterSystem> = SYSTEMS_BY_FEED): number | undefined {
  const system = systems.get(feedId);
  let end: number | undefined;
  for (const { center, bans } of system ? areaBans(system) : []) {
    const until = bans.length ? activeCurfew(center, now, bans)?.until : undefined;
    if (until !== undefined && (end === undefined || until < end)) end = until;
  }
  return end;
}

// Each service area's centre with the bans whose areas hold it, found the first time its system is asked about, as
// neither changes while the cache runs. The metrics ask about every feed at each scrape, and each of their service
// areas looked through all the bans' areas: an eighth of what the cache allocated on 5 December 2026.
const AREA_BANS = new WeakMap<RegionalScooterSystem, { center: [number, number]; bans: RentalCurfew[] }[]>();
function areaBans(system: RegionalScooterSystem) {
  let areas = AREA_BANS.get(system);
  if (!areas) {
    areas = serviceAreas(system).map(area => ({ center: area.center, bans: curfewsAt(area.center, RENTAL_CURFEWS) }));
    AREA_BANS.set(system, areas);
  }
  return areas;
}
