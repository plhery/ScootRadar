import { activeCurfew, curfewsAt, type RentalCurfew } from '@/lib/rentalCurfews';
import { RENTAL_CURFEWS } from '@/lib/rentalCurfewCatalog';
import { serviceAreas, type RegionalScooterSystem } from '@/lib/regionalScooterSystems';
import { SYSTEMS_BY_FEED } from '@/lib/seasonalPauses';

// The night bans of the feeds' cities, as the cache reads them: apart from seasonalPauses.ts, whose
// pauses the map page reads at once, so that the bans' boundaries (rentalCurfewCatalog.ts) are not part of it.

/**
 * Whether a night ban holds at every one of the feed's service areas (rentalCurfews.ts): its
 * operator may then take the feed down until morning, as Dott takes Trondheim's on Friday and
 * Saturday nights, while Entur keeps serving its last positions. The map already says renting is
 * banned; the alerts wait for the morning.
 */
export function feedCurfewed(feedId: string, now: number, systems: ReadonlyMap<string, RegionalScooterSystem> = SYSTEMS_BY_FEED): boolean {
  const system = systems.get(feedId);
  return !!system && areaBans(system).every(({ center, bans }) => activeCurfew(center, now, bans) !== null);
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
