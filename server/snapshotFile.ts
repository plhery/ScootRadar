import { randomUUID } from 'node:crypto';
import { createWriteStream } from 'node:fs';
import { mkdir, open, readdir, readFile, rename, rm, stat, writeFile } from 'node:fs/promises';
import { join } from 'node:path';
import { pipeline } from 'node:stream/promises';
import type { FeedSnapshot, MobilitySnapshot } from '../src/lib/scooterSnapshots';
import type { FeedStateEntry } from './feedStateLog';

// The cache saved the snapshot as one file until December 2026 (createSnapshotStore now): one JSON
// document, so that any version of the cache could read it, written a feed at a time, one feed to a
// line, and read back the same way:
//
//   {"version":1,"updatedAt":…,"overview":{…},"feeds":[
//   {…the first feed…},
//   {…the last feed…}
//   ]}
//
// Saved whole, a snapshot of 150,000 vehicles is a string of some 70 million characters,
// twice that in bytes, as one name outside Latin-1 (Київ) makes all of it two-byte, then a
// buffer as long again; read back whole, the same again before it is parsed. A feed at a time,
// the most the cache holds besides the snapshot is the largest feed.

const FEEDS_START = ',"feeds":[';
const FEEDS_END = ']}';

function isSnapshot(value: unknown): value is MobilitySnapshot {
  const snapshot = value as MobilitySnapshot | null;
  return snapshot?.version === 1 && Array.isArray(snapshot.feeds) && Array.isArray(snapshot.overview?.cities);
}

/** Writes the snapshot to the path, a feed at a time, as the cache did until December 2026. */
export async function writeSnapshot(path: string, snapshot: MobilitySnapshot): Promise<void> {
  const { feeds, ...rest } = snapshot;
  // Each line is written once the file has taken the one before.
  await pipeline(function* lines() {
    // JSON.stringify never writes a line break of its own: one inside a name is written \n.
    yield `${JSON.stringify(rest).slice(0, -1)}${FEEDS_START}\n`;
    // A sweep under way is not kept: a restart ends it.
    for (const [index, feed] of feeds.entries()) {
      yield `${JSON.stringify(feed.sweep ? { ...feed, sweep: undefined } : feed)}${index < feeds.length - 1 ? ',' : ''}\n`;
    }
    yield `${FEEDS_END}\n`;
  }, createWriteStream(path));
}

/**
 * Reads a snapshot writeSnapshot wrote, a feed at a time, or one saved whole by an earlier
 * version: null if it is of another version, which the cache leaves to be replaced. Rejects a
 * file cut short or not JSON. The cache reads one once, when it first runs with createSnapshotStore,
 * or after a version that wrote it ran again.
 */
export async function readSnapshot(path: string): Promise<MobilitySnapshot | null> {
  const file = await open(path);
  let head: Omit<MobilitySnapshot, 'feeds'> | undefined;
  let whole: unknown;
  const feeds: MobilitySnapshot['feeds'] = [];
  let ended = false;
  try {
    for await (const line of file.readLines({ encoding: 'utf8' })) {
      if (ended || whole !== undefined) {
        if (line) throw new Error('Snapshot file continues after its end');
      } else if (!head) {
        if (line.endsWith(FEEDS_START)) head = JSON.parse(`${line.slice(0, -FEEDS_START.length)}}`);
        // Saved whole, by a version before this one.
        else whole = JSON.parse(line);
      } else if (line === FEEDS_END) {
        ended = true;
      } else {
        feeds.push(JSON.parse(line.endsWith(',') ? line.slice(0, -1) : line));
      }
    }
  } finally {
    await file.close().catch(() => {});
  }
  if (whole !== undefined) return isSnapshot(whole) ? whole : null;
  if (!head || !ended) throw new Error('Snapshot file is cut short');
  const snapshot = { ...head, feeds };
  return isSnapshot(snapshot) ? snapshot : null;
}

// The snapshot is saved as a folder, a feed to a file, so that a save writes only the feeds that
// changed since the last. Saved whole every minute, the one file was 320 MB on 1 December 2026, 460 GB
// written a day, each save 2.2 to 2.7 seconds, when some 60 of the 7,900 feeds, 13 MB, changed in a
// minute:
//
//   head.json                          {"version":1,"updatedAt":…,"feeds":["france:dott_fr_lyon",…]}
//   overview.json                      the city totals, written when they are built again (hourly)
//   feeds/france%3Adott_fr_lyon.json   a feed, written when it changed
//
// Each file is written whole into the temporary folder and renamed into place (saveAtomically): the
// city totals and the feeds that changed first, then the head, which lists the feeds in order, then
// the files of the feeds that left are removed. A save cut short leaves every file whole, as it was
// or as it is now, and a snapshot made of them: a feed not in the head yet is collected again, and one
// whose file is gone is left out.

/** What a save of the snapshot wrote. */
export interface SnapshotSaved {
  /** The feeds in the snapshot, those written, and those whose file was removed as they left it. */
  feeds: number;
  written: number;
  removed: number;
  /** The bytes written, with the head and the city totals. */
  bytes: number;
}

export interface SnapshotStore {
  /**
   * Reads the snapshot saved, or the one file an earlier version saved if that is more recent: null if
   * none was saved, or saved by another version. Its feeds count as saved: the next save writes only
   * those changed since. Rejects a head or city totals not JSON.
   */
  restore(): Promise<MobilitySnapshot | null>;
  /**
   * Saves the snapshot as `kept` keeps each feed (retained), writing only the feeds that changed since
   * they were saved or restored, and removes the one file an earlier version saved once it has.
   */
  save(snapshot: MobilitySnapshot, kept: (feed: FeedSnapshot) => FeedSnapshot): Promise<SnapshotSaved>;
}

const STORE_VERSION = 1;
const feedFile = (id: string) => `${encodeURIComponent(id)}.json`;

// Each object a fingerprint names, by a number of its own, which does not keep it alive.
const objectNumbers = new WeakMap<object, number>();
let objects = 0;
function token(value: unknown): string {
  if (value === null || typeof value !== 'object') return JSON.stringify(value) ?? '-';
  let number = objectNumbers.get(value);
  if (number === undefined) objectNumbers.set(value, number = ++objects);
  return `#${number}`;
}

/**
 * What a feed's file holds: the record's fields but its sweep, which is not saved, each object by which
 * it is, as a record's fields are replaced and never changed in place (a sweep under way replaces the
 * record with its sweep alone changed); and which of its data the save drops past its cap (retained).
 */
function fingerprint(feed: FeedSnapshot, kept: FeedSnapshot): string {
  let text = `${kept.vehicles === feed.vehicles ? '' : 'v'}${kept.parking === feed.parking ? '' : 'p'}`;
  for (const [key, value] of Object.entries(feed)) if (key !== 'sweep') text += `,${key}=${token(value)}`;
  return text;
}

const missing = (error: unknown) => (error as NodeJS.ErrnoException).code === 'ENOENT';

/**
 * The snapshot saved in `directory`, through `temporaryDirectory` on the same volume; `legacyPath` is
 * the one file the cache saved it as before, read if more recent than the folder, and removed once the
 * folder has been saved.
 */
export function createSnapshotStore(directory: string, temporaryDirectory: string, legacyPath?: string): SnapshotStore {
  const headPath = join(directory, 'head.json');
  const overviewPath = join(directory, 'overview.json');
  const feedsDirectory = join(directory, 'feeds');
  // What each feed's file holds (fingerprint), and the city totals'.
  const savedAs = new Map<string, string>();
  let overviewWritten: string | undefined;
  // The one file of an earlier version, removed at the first save.
  let legacyLeft = false;
  // Files of feeds the head does not list, as a save cut short leaves: removed at the first save.
  let straysLeft = true;

  async function restoreFolder(): Promise<MobilitySnapshot | null> {
    let head: { version?: unknown; updatedAt?: unknown; feeds?: unknown };
    try {
      head = JSON.parse(await readFile(headPath, 'utf8'));
    } catch (error) {
      if (missing(error)) return null;
      throw error;
    }
    if (head?.version !== STORE_VERSION || typeof head.updatedAt !== 'number' || !Array.isArray(head.feeds)) return null;
    const overview = JSON.parse(await readFile(overviewPath, 'utf8')) as MobilitySnapshot['overview'];
    const ids = head.feeds.filter((id): id is string => typeof id === 'string');
    const feeds: (FeedSnapshot | undefined)[] = new Array(ids.length);
    let next = 0, unreadable = 0;
    // A few files at a time: thousands at once would hold as many buffers.
    await Promise.all(Array.from({ length: 8 }, async () => {
      while (next < ids.length) {
        const index = next++;
        try {
          const feed = JSON.parse(await readFile(join(feedsDirectory, feedFile(ids[index])), 'utf8')) as FeedSnapshot;
          if (feed?.id === ids[index] && Array.isArray(feed.vehicles)) feeds[index] = feed;
          else unreadable++;
        } catch (error) {
          if (!missing(error)) unreadable++;
        }
      }
    }));
    if (unreadable) console.error(`Snapshot restore left out ${unreadable} unreadable feeds`);
    const snapshot = { version: 1 as const, updatedAt: head.updatedAt, overview,
      feeds: feeds.filter((feed): feed is FeedSnapshot => feed !== undefined) };
    if (!isSnapshot(snapshot)) return null;
    for (const feed of snapshot.feeds) savedAs.set(feed.id, fingerprint(feed, feed));
    overviewWritten = token(overview);
    return snapshot;
  }

  async function write(path: string, name: string, text: string) {
    await saveAtomically(path, temporaryDirectory, name, temporaryPath => writeFile(temporaryPath, text));
    return Buffer.byteLength(text);
  }

  return {
    async restore() {
      const [legacy, head] = await Promise.all([legacyPath, headPath].map(path => path
        ? stat(path).then(stats => stats.mtimeMs, error => { if (missing(error)) return undefined; throw error; }) : undefined));
      legacyLeft = legacy !== undefined;
      // Saved by an earlier version, after the folder if there is one: a version rolled back to.
      if (legacyPath && legacy !== undefined && (head === undefined || legacy > head)) return readSnapshot(legacyPath);
      return restoreFolder();
    },

    async save(snapshot, kept) {
      await mkdir(feedsDirectory, { recursive: true });
      const ids = new Set<string>();
      let written = 0, bytes = 0;
      const overview = token(snapshot.overview);
      if (overview !== overviewWritten) {
        bytes += await write(overviewPath, 'overview', `${JSON.stringify(snapshot.overview)}\n`);
        overviewWritten = overview;
      }
      for (const feed of snapshot.feeds) {
        ids.add(feed.id);
        const saved = kept(feed);
        const print = fingerprint(feed, saved);
        if (savedAs.get(feed.id) === print) continue;
        // A sweep under way is not kept: a restart ends it.
        bytes += await write(join(feedsDirectory, feedFile(feed.id)), 'feed',
          `${JSON.stringify(saved.sweep ? { ...saved, sweep: undefined } : saved)}\n`);
        savedAs.set(feed.id, print);
        written++;
      }
      bytes += await write(headPath, 'head', `${JSON.stringify({ version: STORE_VERSION, updatedAt: snapshot.updatedAt, feeds: [...ids] })}\n`);
      let removed = 0;
      for (const id of savedAs.keys()) {
        if (ids.has(id)) continue;
        await rm(join(feedsDirectory, feedFile(id)), { force: true });
        savedAs.delete(id);
        removed++;
      }
      if (straysLeft) {
        const files = new Set([...ids].map(feedFile));
        for (const name of await readdir(feedsDirectory)) {
          if (!files.has(name)) await rm(join(feedsDirectory, name), { force: true });
        }
        straysLeft = false;
      }
      if (legacyLeft && legacyPath) {
        await rm(legacyPath, { force: true });
        legacyLeft = false;
      }
      return { feeds: ids.size, written, removed, bytes };
    },
  };
}

// The feed states (createFeedStateLog) are saved beside the snapshot, with it, as one JSON document
// small enough to write whole, with when the feed catalog was last discovered:
//
//   {"version":1,"savedAt":…,"discoveredAt":…,"feeds":{"norway:dott_no_trondheim":{"state":"expired","since":…,"change":{…}},…}}

/**
 * How soon after they were saved the feed states are restored: a deploy stops the cache for a
 * minute or two, and they are saved every minute and on shutdown. A feed collected on time expires
 * ten minutes or more after its next collection is due (30 minutes after the last for one collected
 * every 20), so a shorter outage expires none on its own. After a longer one, feeds that were ok
 * would expire for the outage alone, and Sentry would hear of each not collected again within
 * minutes of the restart: the cache starts as it did before it restored them, each feed's first
 * state its baseline.
 */
export const FEED_STATES_MAX_AGE_MS = 10 * 60_000;

const FEED_STATES = new Set(['ok', 'failing', 'expired', 'warming']);

function isFeedStateEntry(value: unknown): value is FeedStateEntry {
  const entry = value as Partial<FeedStateEntry> | null;
  return typeof entry?.state === 'string' && FEED_STATES.has(entry.state) && Number.isFinite(entry.since) &&
    (entry.change === undefined || entry.change?.event === 'snapshot_feed_state');
}

/**
 * Writes the feed states, saved at `savedAt`, to the path, with when the catalog was last discovered
 * if it was, since when each worker reported silent has been (RydeBroker.restoreSilence), and when a
 * visitor last looked at each Ryde city (RydeWatchedViews.restoreLooks).
 */
export async function writeFeedStates(path: string, feeds: Readonly<Record<string, FeedStateEntry>>, savedAt: number,
  discoveredAt?: number, workerSilences?: Readonly<Record<string, number>>, rydeLooks?: Readonly<Record<string, number>>): Promise<void> {
  await writeFile(path, `${JSON.stringify({ version: 1, savedAt, discoveredAt, workerSilences, rydeLooks, feeds })}\n`);
}

/**
 * Reads the feed states writeFeedStates wrote, with how long before `now`: none if saved
 * FEED_STATES_MAX_AGE_MS or more before, and null if of another version. An entry of another shape
 * is left out. Rejects a file cut short or not JSON. When the catalog was last discovered is kept
 * however old the file is: a restart doesn't make it any more recent, and the "feed discovery
 * stale" alert goes on counting from it, where it counted from the restart while sharedmobility.ch
 * was down on 31 October 2026, and each deploy put it out. So are the workers' silences: a worker
 * cannot ask for jobs while the cache is down. And the Ryde cities looked at, which count a week.
 */
export async function readFeedStates(path: string, now: number): Promise<{ ageMs: number; discoveredAt?: number;
  workerSilences?: Record<string, number>; rydeLooks?: Record<string, number>; feeds: Record<string, FeedStateEntry> } | null> {
  const saved = JSON.parse(await readFile(path, 'utf8')) as
    { version?: unknown; savedAt?: unknown; discoveredAt?: unknown; workerSilences?: unknown; rydeLooks?: unknown; feeds?: unknown } | null;
  if (saved?.version !== 1 || typeof saved.savedAt !== 'number' || !saved.feeds || typeof saved.feeds !== 'object') return null;
  const ageMs = now - saved.savedAt;
  const savedAt = saved.savedAt;
  const past = (value: unknown): value is number => typeof value === 'number' && value > 0 && value <= savedAt;
  const discoveredAt = past(saved.discoveredAt) ? saved.discoveredAt : undefined;
  const times = (value: unknown) => value && typeof value === 'object' && !Array.isArray(value)
    ? Object.entries(value).filter((entry): entry is [string, number] => past(entry[1])) : [];
  const silences = times(saved.workerSilences), looks = times(saved.rydeLooks);
  return { ageMs, ...(discoveredAt ? { discoveredAt } : {}),
    ...(silences.length ? { workerSilences: Object.fromEntries(silences) } : {}),
    ...(looks.length ? { rydeLooks: Object.fromEntries(looks) } : {}), feeds: ageMs < FEED_STATES_MAX_AGE_MS
    ? Object.fromEntries(Object.entries(saved.feeds).filter(([, entry]) => isFeedStateEntry(entry))) : {} };
}

/**
 * Writes a file into temporaryDirectory, then renames it over `path`, which a reader then finds whole
 * or as it was. The directory must be on the same volume as the path, for the rename to be atomic.
 */
export async function saveAtomically(path: string, temporaryDirectory: string, name: string,
  write: (temporaryPath: string) => Promise<void>): Promise<void> {
  const temporaryPath = join(temporaryDirectory, `${name}.${randomUUID()}.json.tmp`);
  try {
    await mkdir(temporaryDirectory, { recursive: true });
    await write(temporaryPath);
    await rename(temporaryPath, path);
  } finally {
    await rm(temporaryPath, { force: true }).catch(() => {});
  }
}
