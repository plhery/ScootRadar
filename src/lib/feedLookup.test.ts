import { describe, expect, it } from 'vitest';
import { feedLookup, feedsMeeting } from '@/lib/feedLookup';
import type { FeedSnapshot } from '@/lib/scooterSnapshots';
import type { MapBounds } from '@/lib/types';

const OSLO: MapBounds = { south: 59.8, west: 10.6, north: 60, east: 10.9 };
const BERGEN: MapBounds = { south: 60.3, west: 5.2, north: 60.5, east: 5.4 };
const feed = (id: string, coverage: MapBounds[], more: Partial<FeedSnapshot> = {}): FeedSnapshot => ({ id, source: 'norway', provider: 'voi',
  coverage, vehicles: [], observedAt: 1, attemptedAt: 1, stale: false, failed: false, skipped: false, ...more });
const ids = (feeds: readonly FeedSnapshot[]) => feeds.map(({ id }) => id);

describe('feedLookup', () => {
  it('finds the feeds of a view, each as its own snapshot has it', () => {
    const before = [feed('a', [OSLO]), feed('b', [BERGEN]), feed('c', [BERGEN, OSLO])];
    expect(feedsMeeting(before, OSLO)).toEqual([before[0], before[2]]);
    const collected = { ...before[0], observedAt: 2 };
    const after = [collected, before[1], before[2]];
    expect(feedsMeeting(after, OSLO)[0]).toBe(collected);
    expect(feedsMeeting(before, OSLO)[0]).toBe(before[0]);
  });

  it('follows a feed whose coverage changes, and one that comes or goes', () => {
    const first = [feed('a', [OSLO]), feed('b', [BERGEN])];
    expect(ids(feedsMeeting(first, OSLO))).toEqual(['a']);
    // Read back after a restart: the same boxes in lists of their own.
    expect(ids(feedsMeeting([feed('a', [{ ...OSLO }]), feed('b', [{ ...BERGEN }])], OSLO))).toEqual(['a']);
    const moved = [feed('a', [BERGEN]), feed('b', [OSLO])];
    expect(ids(feedsMeeting(moved, OSLO))).toEqual(['b']);
    expect(ids(feedsMeeting([...moved, feed('c', [OSLO])], OSLO))).toEqual(['b', 'c']);
    expect(ids(feedsMeeting([moved[0]], OSLO))).toEqual([]);
    // An earlier snapshot, as one an answer still holds, keeps its own.
    expect(ids(feedsMeeting(first, OSLO))).toEqual(['a']);
  });

  it('names the feeds closed for the season, standing still, and failed', () => {
    const lookup = feedLookup([feed('a', [OSLO], { seasonOver: true }), feed('b', [OSLO], { standsStill: true, failed: true }), feed('c', [OSLO])]);
    expect([ids(lookup.seasonOver), ids(lookup.standsStill), ids(lookup.failed)]).toEqual([['a'], ['b'], ['b']]);
  });
});
