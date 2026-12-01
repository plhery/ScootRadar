import type { CollectableScooterFeed } from '../src/lib/scooterFeeds';
import type { FeedSnapshot } from '../src/lib/scooterSnapshots';

type Definition = Pick<CollectableScooterFeed, 'id' | 'source' | 'provider' | 'coverage'>;

const sameCoverage = (a: FeedSnapshot['coverage'], b: FeedSnapshot['coverage']) => a === b || (a.length === b.length &&
  a.every((bounds, index) => bounds.south === b[index].south && bounds.west === b[index].west &&
    bounds.north === b[index].north && bounds.east === b[index].east));

/**
 * Restored observations keep their age; reviewed coverage comes from the current catalog. A record whose
 * coverage the catalog leaves as it was stays the same record: the snapshot's save tells a changed feed by
 * its record's fields (snapshotFile.ts), and a copy of every record with the catalog's coverage made the
 * first save after each start write all 7,922 feeds again, 318 MB, at each of four deploys on 1 December 2026.
 */
export function registerFeedDefinitions(records: Map<string, FeedSnapshot>, definitions: readonly Definition[]) {
  for (const definition of definitions) {
    const previous = records.get(definition.id);
    if (previous && sameCoverage(previous.coverage, definition.coverage)) continue;
    records.set(definition.id, previous ? { ...previous, coverage: definition.coverage } : {
      id: definition.id, source: definition.source, provider: definition.provider,
      coverage: definition.coverage, vehicles: [], observedAt: 0, attemptedAt: 0,
      stale: true, failed: true, skipped: false,
    });
  }
}

/**
 * The catalog, asked for again after `pauseMs` if the first try fails, as a fetch is when its body
 * comes back cut off. sharedmobility.ch's registry answered a single 504 as the cache started on
 * 25 October 2026, and the next try, a minute later, took it. A second failure is thrown, for the
 * caller to report.
 */
export async function discoverOnceMore<T>(discover: () => Promise<T>, pauseMs: number, onRetry: (error: unknown) => void): Promise<T> {
  try {
    return await discover();
  } catch (error) {
    onRetry(error);
    await new Promise(resolve => setTimeout(resolve, pauseMs));
    return discover();
  }
}
