import { boxIndex, listsMeeting, type BoxIndex } from '@/lib/boxIndex';
import type { FeedSnapshot } from '@/lib/scooterSnapshots';
import type { MapBounds } from '@/lib/types';

/**
 * What the answers ask of all the snapshot's feeds, told from one look at each. A snapshot's list of feeds is replaced
 * by the next collection's and never changed, so the look serves every question of an answer, and every answer until
 * then. Each answer went through the 5,800 feeds five times, half of what an answer took in a small town.
 */
interface FeedLookup {
  coverage: BoxIndex;
  /** Those whose operator has closed their season. */
  seasonOver: readonly FeedSnapshot[];
  /** Those whose file stands still for hours at a time, now or not. */
  standsStill: readonly FeedSnapshot[];
  /** Those whose last collection failed. */
  failed: readonly FeedSnapshot[];
}

const lookups = new WeakMap<readonly FeedSnapshot[], FeedLookup>();
// Where the feeds run hardly ever changes: one look's boxes serve the next, once each feed's are seen to be the same.
let known: { coverages: MapBounds[][]; index: BoxIndex } | undefined;

const sameBoxes = (a: MapBounds[], b: MapBounds[]) => a === b || (a.length === b.length && a.every((box, index) =>
  box.south === b[index].south && box.west === b[index].west && box.north === b[index].north && box.east === b[index].east));

function lookAt(feeds: readonly FeedSnapshot[]): FeedLookup {
  const seasonOver: FeedSnapshot[] = [], standsStill: FeedSnapshot[] = [], failed: FeedSnapshot[] = [];
  const coverages = new Array<MapBounds[]>(feeds.length);
  let same = known?.coverages.length === feeds.length;
  for (let index = 0; index < feeds.length; index++) {
    const feed = feeds[index];
    coverages[index] = feed.coverage;
    same &&= sameBoxes(feed.coverage, known!.coverages[index]);
    if (feed.seasonOver) seasonOver.push(feed);
    if (feed.standsStill) standsStill.push(feed);
    if (feed.failed) failed.push(feed);
  }
  known = { coverages, index: same ? known!.index : boxIndex(coverages) };
  return { coverage: known.index, seasonOver, standsStill, failed };
}

/** The look at the feeds, taken the first time it is asked for. */
export function feedLookup(feeds: readonly FeedSnapshot[]): FeedLookup {
  let lookup = lookups.get(feeds);
  if (!lookup) lookups.set(feeds, lookup = lookAt(feeds));
  return lookup;
}

/** The feeds whose coverage meets the box (coverageIntersects), in their order. */
export const feedsMeeting = (feeds: readonly FeedSnapshot[], bounds: MapBounds): FeedSnapshot[] =>
  listsMeeting(feedLookup(feeds).coverage, bounds).map(index => feeds[index]);
