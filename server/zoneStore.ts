import { LAST_SEEN_MAX_AGE_MS } from '../src/lib/dataFreshness';
import { feedLeft } from '../src/lib/departedProviders';
import { coverageIntersects } from '../src/lib/feedCoverage';
import type { CollectableScooterFeed, FeedQuery } from '../src/lib/scooterFeeds';
import { isBikesOnlyFeed } from '../src/lib/regionalScooterSystems';
import { backInPause, bikesRunInPause, type FeedSnapshot } from '../src/lib/scooterSnapshots';
import { feedPaused, snapshotPaused } from '../src/lib/seasonalPauses';
import { isBike } from '../src/lib/vehicleKinds';
import { fetchFeedZones } from '../src/lib/zoneFeeds';
import { zoneResponse, zonesForAll, type StoredZone, type ZoneResponse } from '../src/lib/zones';

export interface ZoneFeed {
  id: string;
  load: () => Promise<StoredZone[]>;
}

interface Entry {
  zones: StoredZone[];
  loadedAt: number;
  failed: boolean;
  /** Whether any read of the feed's zones succeeded: a failure alone leaves its rules unknown, not absent. */
  read: boolean;
  wantedAt: number;
}

interface ZoneStoreOptions {
  /** How long a feed's zones are kept before they are read again; its documents are kept as long. */
  refreshMs?: number;
  /** How soon a feed whose zones failed is tried again. */
  retryMs?: number;
  /** Zones nobody asked for in this long are let go. */
  forgetMs?: number;
  now?: () => number;
  onError?: (feedId: string, error: unknown) => void;
  /** Tells the feed's own edge from the places scooters are kept out of, at each read of its zones (zoneEdges.ts). */
  edges?: (feedId: string, zones: StoredZone[]) => StoredZone[] | Promise<StoredZone[]>;
}

/**
 * The zones of the feeds someone looks at with zones on, read when first
 * asked for and again an hour later while asked for: the zones of a feed
 * nobody looks at from zoom 14 are never read.
 */
export function createZoneStore(options: ZoneStoreOptions = {}) {
  const refreshMs = options.refreshMs ?? 3600_000;
  const retryMs = options.retryMs ?? 60_000;
  const forgetMs = options.forgetMs ?? 6 * 3600_000;
  const now = options.now ?? Date.now;
  const edges = options.edges ?? ((_feedId: string, zones: StoredZone[]) => zones);
  const entries = new Map<string, Entry>();
  const loading = new Map<string, Promise<void>>();

  function load(feed: ZoneFeed) {
    const done = feed.load().then(zones => edges(feed.id, zones)).then(zones => {
      entries.set(feed.id, { zones, loadedAt: now(), failed: false, read: true, wantedAt: entries.get(feed.id)?.wantedAt ?? now() });
    }, (error: unknown) => {
      // The zones read before stay until those of the next try.
      const old = entries.get(feed.id);
      entries.set(feed.id, {
        zones: old?.zones ?? [], loadedAt: now(), failed: true, read: old?.read ?? false, wantedAt: old?.wantedAt ?? now(),
      });
      options.onError?.(feed.id, error);
    }).finally(() => loading.delete(feed.id));
    loading.set(feed.id, done);
  }

  return {
    /** Reads the zones of these feeds that are not kept, or kept too long. */
    demand(feeds: ZoneFeed[]) {
      const at = now();
      for (const [id, entry] of entries) if (at - entry.wantedAt > forgetMs) entries.delete(id);
      for (const feed of feeds) {
        const entry = entries.get(feed.id);
        if (entry) entry.wantedAt = at;
        if (loading.has(feed.id) || (entry && at - entry.loadedAt < (entry.failed ? retryMs : refreshMs))) continue;
        load(feed);
      }
    },
    /** Whether the zones of any of these feeds are on their way and none were read before. */
    pending(ids: string[]): boolean {
      return ids.some(id => loading.has(id) && !entries.has(id));
    },
    /** Whether any of these feeds' zones failed to be read and none were read before, even while tried again. */
    unavailable(ids: string[]): boolean {
      return ids.some(id => { const entry = entries.get(id); return entry !== undefined && !entry.read; });
    },
    /** Resolves once these feeds' zones are read, or after timeoutMs. */
    async wait(ids: string[], timeoutMs: number): Promise<void> {
      const waiting = ids.flatMap(id => loading.get(id) ?? []);
      if (!waiting.length) return;
      let timer: ReturnType<typeof setTimeout> | undefined;
      await Promise.race([Promise.all(waiting), new Promise(resolve => { timer = setTimeout(resolve, timeoutMs); })]);
      clearTimeout(timer);
    },
    zones(ids: string[]): StoredZone[] {
      return ids.flatMap(id => entries.get(id)?.zones ?? []);
    },
  };
}

export type ZoneStore = ReturnType<typeof createZoneStore>;

/**
 * Whether nobody can ride with the feed now, so that its zones bind nobody and may be gone too: its operator lists
 * nothing there (skipped), as Dott in Düsseldorf, or has put its vehicles away for the season; not where it rents bikes
 * on (bikesRunInPause), or is back before its pause ends (backInPause), as Voi in Kristiansand.
 */
export const zonesPaused = (feed: FeedSnapshot | { id: string }, now: number): boolean => !('vehicles' in feed)
  ? snapshotPaused(feed, now)
  : feed.skipped || (snapshotPaused(feed, now) && !bikesRunInPause(feed) && !backInPause(feed));

/** The scooters a feed still lists where its operator left behind a few: Bird's listed 38 in Rome and 8 in Los Angeles. */
const LEFT_BEHIND = 50;

/**
 * Whether the feed's operator has left the town with its scooters (feedLeft). While it still lists hundreds, the map
 * shows them, and so their zones: Spin's day in Tampa, 1 January 2027, begins in UTC at seven on New Year's Eve there.
 * A feed taken down with its operator keeps the scooters of its last read, which the map shows for three hours more.
 */
export const zonesLeft = (feedId: string, feed: FeedSnapshot | undefined, now: number): boolean => feedLeft(feedId, now) &&
  !(feed && now - feed.observedAt <= LAST_SEEN_MAX_AGE_MS && feed.vehicles.filter(vehicle => !isBike(vehicle)).length >= LEFT_BEHIND);

/**
 * The zones of the feeds whose areas reach into the query's, waiting up to
 * waitMs for those not read yet; an answer without them says it is pending,
 * and one without those that failed with none read before says they are
 * unavailable. The zones of a feed nobody can ride with now are not read: one
 * that lists nothing in the town, as Bird's in Biel, or is in its seasonal pause
 * (`paused`), whose operator may take it down, as Dott Trondheim's until March,
 * where the map said the zones were unavailable all winter beside the city's own;
 * and one whose operator has left the town (`left`): Spin's no-parking areas lay
 * over San Francisco three weeks after its last scooter, and Bird's over Rome,
 * for riders of other operators to keep to. What lies beyond an operator's
 * service area is left out where another feed's scooters are asked for too
 * (zonesForAll).
 */
export async function answerZones(store: ZoneStore, definitions: readonly CollectableScooterFeed[], query: FeedQuery,
  waitMs: number, load = fetchFeedZones,
  paused: (feedId: string) => boolean = id => feedPaused(id, Date.now()),
  left: (feedId: string) => boolean = id => feedLeft(id, Date.now())): Promise<ZoneResponse> {
  const inView = definitions.filter(feed => !left(feed.id) && !paused(feed.id) && (!query.providers || query.providers.has(feed.provider)) &&
    coverageIntersects(feed.coverage, query.bounds));
  const alone = inView.filter(feed => !isBikesOnlyFeed(feed)).length <= 1;
  const feeds = inView.filter(feed => feed.zoneSource)
    .map(feed => ({ id: feed.id, load: () => load(feed.id, feed.provider, feed.zoneSource!) }));
  const ids = feeds.map(feed => feed.id);
  store.demand(feeds);
  await store.wait(ids, waitMs);
  return zoneResponse(zonesForAll(store.zones(ids), alone), query.bounds,
    { pending: store.pending(ids), unavailable: store.unavailable(ids) });
}
