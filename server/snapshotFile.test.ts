import { mkdtemp, readdir, readFile, rm, stat, utimes, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { FeedSnapshot, MobilitySnapshot } from '../src/lib/scooterSnapshots';
import { retained } from './cadence';
import type { FeedStateEntry } from './feedStateLog';
import { createSnapshotStore, FEED_STATES_MAX_AGE_MS, readFeedStates, readSnapshot, writeFeedStates, writeSnapshot } from './snapshotFile';

const feed = (id: string, name = 'Lyon'): FeedSnapshot => ({
  id, source: 'france', provider: 'dott', coverage: [{ south: 45.7, west: 4.8, north: 45.8, east: 4.9 }],
  vehicles: [{ provider: 'dott', lat: 45.76, lng: 4.85, battery: 80, range_m: 20_000, vehicle_id: `${id}:1`, deep_link: null,
    rental_uris: { ios: 'https://go.ridedott.com/vehicles/1?platform=ios', android: null, web: null }, distance_m: null }],
  parking: { locations: [{ id: 'p1', provider: 'dott', name, lat: 45.76, lng: 4.85, mandatory: false }], stale: false } as FeedSnapshot['parking'],
  observedAt: 1_000, attemptedAt: 2_000, collectedAt: 2_000, stale: false, failed: false, skipped: false,
});
const snapshot = (feeds: FeedSnapshot[]): MobilitySnapshot => ({ version: 1, updatedAt: 3_000, feeds,
  overview: { generatedAt: 3_000, feedIds: feeds.map(({ id }) => id),
    cities: [{ id: 'ua:Київ', city: 'Київ', lat: 50.45, lng: 30.52, batteries: { dott: [1, 2] }, sources: {}, failedSources: [] }] },
} as unknown as MobilitySnapshot);

let directory: string;
beforeEach(async () => { directory = await mkdtemp(join(tmpdir(), 'scootradar-snapshot-')); });
afterEach(async () => { await rm(directory, { recursive: true, force: true }); });

describe('the saved snapshot', () => {
  const store = () => createSnapshotStore(join(directory, 'snapshot'), join(directory, 'tmp'), join(directory, 'scooters.json'));
  const feedsDirectory = () => join(directory, 'snapshot', 'feeds');
  const asSaved = (feed: FeedSnapshot) => feed;
  const ids = (saved: MobilitySnapshot | null) => saved?.feeds.map(({ id }) => id);

  it('is saved a feed to a file and restored as it was, in its order', async () => {
    // A line break or a name outside Latin-1 inside a feed stays inside its file.
    const saved = snapshot([feed('fr:b', 'Rue de la\nRépublique'), feed('fr:a'), feed('ua:c', 'Хрещатик')]);
    expect(await store().save(saved, asSaved)).toMatchObject({ feeds: 3, written: 3, removed: 0 });
    expect((await readdir(feedsDirectory())).sort()).toEqual(['fr%3Aa.json', 'fr%3Ab.json', 'ua%3Ac.json']);
    expect(await readdir(join(directory, 'tmp'))).toEqual([]);
    expect(await store().restore()).toEqual(saved);
  });

  it('writes only the feeds changed since they were saved or restored, and the city totals when built again', async () => {
    const [a, b, c] = [feed('fr:a'), feed('fr:b'), feed('fr:c')];
    const first = store();
    const saved = snapshot([a, b, c]);
    await first.save(saved, asSaved);
    // Collected again, b is written; a sweep under way, which is not saved, writes nothing.
    const collected = { ...b, attemptedAt: 5_000 };
    const sweeping = { ...a, sweep: { startedAt: 4_000, vehicles: [], swept: [] } };
    const written = await first.save({ ...saved, updatedAt: 6_000, feeds: [sweeping, collected, c] }, asSaved);
    const size = async (...path: string[]) => (await stat(join(directory, 'snapshot', ...path))).size;
    expect(written).toEqual({ feeds: 3, written: 1, removed: 0, bytes: await size('feeds', 'fr%3Ab.json') + await size('head.json') });
    // A cache restarted writes none of what it restored, until the city totals are built again.
    const second = store();
    const restored = (await second.restore())!;
    expect(restored).toEqual({ ...saved, updatedAt: 6_000, feeds: [a, collected, c] });
    expect(await second.save(restored, asSaved)).toMatchObject({ written: 0, bytes: await size('head.json') });
    const overview = { ...restored.overview, generatedAt: 7_000 };
    expect(await second.save({ ...restored, overview }, asSaved))
      .toMatchObject({ written: 0, bytes: await size('head.json') + await size('overview.json') });
    expect((await store().restore())!.overview).toEqual(overview);
  });

  it('drops the data past its cap, and writes a feed again when its data passes it', async () => {
    const capped = feed('us:bird_us_a'), other = feed('fr:a');
    let at = capped.observedAt + 10 * 60_000;
    const kept = (feed: FeedSnapshot) => retained(feed, at, feed.id === capped.id ? 15 * 60_000 : undefined);
    const saving = store();
    expect(await saving.save(snapshot([capped, other]), kept)).toMatchObject({ written: 2 });
    at = capped.observedAt + 16 * 60_000;
    expect(await saving.save(snapshot([capped, other]), kept)).toMatchObject({ written: 1 });
    expect(await saving.save(snapshot([capped, other]), kept)).toMatchObject({ written: 0 });
    expect((await store().restore())!.feeds).toEqual([{ ...capped, vehicles: [] }, other]);
  });

  it('removes the files of the feeds that left it, and of those its head does not list', async () => {
    await store().save(snapshot([feed('fr:a'), feed('fr:b')]), asSaved);
    // A feed written by a save cut short before the head.
    await writeFile(join(feedsDirectory(), 'fr%3Ax.json'), JSON.stringify(feed('fr:x')));
    const restarted = store();
    const restored = (await restarted.restore())!;
    expect(ids(restored)).toEqual(['fr:a', 'fr:b']);
    expect(await restarted.save({ ...restored, feeds: restored.feeds.slice(1) }, asSaved))
      .toMatchObject({ feeds: 1, written: 0, removed: 1 });
    expect(await readdir(feedsDirectory())).toEqual(['fr%3Ab.json']);
    expect(ids(await store().restore())).toEqual(['fr:b']);
  });

  it('restores the feeds whose file is whole, and nothing without a head of its version', async () => {
    const failed = vi.spyOn(console, 'error').mockImplementation(() => {});
    try {
      expect(await store().restore()).toBeNull();
      await store().save(snapshot([feed('fr:a'), feed('fr:b'), feed('fr:c')]), asSaved);
      await rm(join(feedsDirectory(), 'fr%3Aa.json'));
      await writeFile(join(feedsDirectory(), 'fr%3Ac.json'), '{"id":');
      expect(ids(await store().restore())).toEqual(['fr:b']);
      expect(failed).toHaveBeenCalledWith('Snapshot restore left out 1 unreadable feeds');
      const head = join(directory, 'snapshot', 'head.json');
      await writeFile(head, JSON.stringify({ ...JSON.parse(await readFile(head, 'utf8')), version: 2 }));
      expect(await store().restore()).toBeNull();
      await writeFile(head, '{"version":');
      await expect(store().restore()).rejects.toThrow(SyntaxError);
    } finally {
      failed.mockRestore();
    }
  });

  it('reads the one file an earlier version saved, if more recent, and removes it once saved', async () => {
    const legacy = join(directory, 'scooters.json');
    const saved = snapshot([feed('fr:a'), feed('fr:b')]);
    await writeSnapshot(legacy, saved);
    const first = store();
    const restored = (await first.restore())!;
    expect(restored).toEqual(saved);
    expect(await first.save(restored, asSaved)).toMatchObject({ written: 2 });
    await expect(stat(legacy)).rejects.toMatchObject({ code: 'ENOENT' });
    expect(await store().restore()).toEqual(saved);
    // Saved again by a version rolled back to, after the folder.
    const head = await stat(join(directory, 'snapshot', 'head.json'));
    await writeSnapshot(legacy, snapshot([feed('fr:c')]));
    await utimes(legacy, head.atime, new Date(head.mtimeMs + 1_000));
    expect(ids(await store().restore())).toEqual(['fr:c']);
    // Saved before the folder, it is not read, and goes at the next save.
    await utimes(legacy, head.atime, new Date(head.mtimeMs - 1_000));
    const third = store();
    const folder = (await third.restore())!;
    expect(ids(folder)).toEqual(['fr:a', 'fr:b']);
    expect(await third.save(folder, asSaved)).toMatchObject({ written: 0 });
    await expect(stat(legacy)).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('writes at the next save what a save that failed did not', async () => {
    // A file where the temporary folder goes.
    await writeFile(join(directory, 'tmp'), '');
    const saving = store();
    const saved = snapshot([feed('fr:a'), feed('fr:b')]);
    await expect(saving.save(saved, asSaved)).rejects.toThrow();
    await rm(join(directory, 'tmp'));
    expect(await saving.save(saved, asSaved)).toMatchObject({ written: 2 });
    expect(await store().restore()).toEqual(saved);
  });
});

describe('the snapshot saved as one file, until December 2026', () => {
  it('is written a feed to a line and read back as it was', async () => {
    const path = join(directory, 'scooters.json');
    // A line break or a name outside Latin-1 inside a feed stays inside its line.
    const saved = snapshot([feed('fr:a'), feed('fr:b', 'Rue de la\nRépublique'), feed('ua:c', 'Хрещатик')]);
    await writeSnapshot(path, saved);
    const text = await readFile(path, 'utf8');
    expect(text.split('\n')).toHaveLength(6);
    expect(text.split('\n')[1]).toBe(`${JSON.stringify(saved.feeds[0])},`);
    expect(await readSnapshot(path)).toEqual(saved);
  });

  it('leaves out a sweep under way, which a restart ends', async () => {
    const path = join(directory, 'scooters.json');
    const sweeping = { ...feed('fr:a'), sweep: { startedAt: 2_500, vehicles: [], swept: [] } };
    await writeSnapshot(path, snapshot([sweeping]));
    expect(await readSnapshot(path)).toEqual(snapshot([feed('fr:a')]));
  });

  it('stays one JSON document, which the versions before this one read whole', async () => {
    const path = join(directory, 'scooters.json');
    const saved = snapshot([feed('fr:a'), feed('fr:b')]);
    await writeSnapshot(path, saved);
    expect(JSON.parse(await readFile(path, 'utf8'))).toEqual(saved);
    await writeSnapshot(path, snapshot([]));
    expect(JSON.parse(await readFile(path, 'utf8'))).toEqual(snapshot([]));
    expect(await readSnapshot(path)).toEqual(snapshot([]));
  });

  it('is read when an earlier version saved it whole', async () => {
    const path = join(directory, 'scooters.json');
    const saved = snapshot([feed('fr:a'), feed('fr:b')]);
    await writeFile(path, JSON.stringify(saved));
    expect(await readSnapshot(path)).toEqual(saved);
  });

  it('is left to be replaced when of another version, and refused when cut short or not JSON', async () => {
    const path = join(directory, 'scooters.json');
    await writeFile(path, JSON.stringify({ ...snapshot([]), version: 2 }));
    expect(await readSnapshot(path)).toBeNull();
    await writeSnapshot(path, snapshot([feed('fr:a'), feed('fr:b')]));
    const lines = (await readFile(path, 'utf8')).split('\n');
    await writeFile(path, lines.slice(0, 2).join('\n'));
    await expect(readSnapshot(path)).rejects.toThrow('cut short');
    await writeFile(path, `${lines.slice(0, 2).join('\n')}\n{"id":`);
    await expect(readSnapshot(path)).rejects.toThrow(SyntaxError);
    await writeFile(path, `${lines.join('\n')}{}\n`);
    await expect(readSnapshot(path)).rejects.toThrow('continues after its end');
    await expect(readSnapshot(join(directory, 'missing.json'))).rejects.toMatchObject({ code: 'ENOENT' });
  });

  it('fails when the file cannot be written', async () => {
    await expect(writeSnapshot(join(directory, 'missing', 'scooters.json'), snapshot([feed('fr:a')])))
      .rejects.toMatchObject({ code: 'ENOENT' });
  });
});

describe('the saved feed states', () => {
  const now = 1_800_000_000_000;
  const states = {
    'norway:dott_no_trondheim': { state: 'expired', since: now - 3600_000, change: { event: 'snapshot_feed_state',
      feed: 'norway:dott_no_trondheim', state: 'expired', previous: 'ok', secondsInPrevious: 900, observationAgeSeconds: 960,
      attemptAgeSeconds: 0 } },
    'national:dott_zurich': { state: 'ok', since: now - 60_000 },
    'sweden:qick_se_orebro': { state: 'warming', since: now - 30_000 },
  } satisfies Record<string, FeedStateEntry>;

  it('are read back as they were, with their age', async () => {
    const path = join(directory, 'feed-states.json');
    await writeFeedStates(path, states, now - 90_000);
    expect(await readFeedStates(path, now)).toEqual({ ageMs: 90_000, feeds: states });
  });

  it('are not restored once 10 minutes old, as after an outage', async () => {
    const path = join(directory, 'feed-states.json');
    await writeFeedStates(path, states, now - FEED_STATES_MAX_AGE_MS);
    expect(await readFeedStates(path, now)).toEqual({ ageMs: FEED_STATES_MAX_AGE_MS, feeds: {} });
  });

  it('keep when the catalog was last discovered however old they are, so a restart does not reset the discovery alert', async () => {
    const path = join(directory, 'feed-states.json');
    // sharedmobility.ch's registry last answered at 01:56 UTC on 31 October 2026, and every restart
    // after made the alert count from the restart.
    const discoveredAt = now - 18 * 3600_000;
    await writeFeedStates(path, states, now - 3600_000, discoveredAt);
    expect(await readFeedStates(path, now)).toEqual({ ageMs: 3600_000, discoveredAt, feeds: {} });
    await writeFeedStates(path, states, now - 60_000, discoveredAt);
    expect(await readFeedStates(path, now)).toEqual({ ageMs: 60_000, discoveredAt, feeds: states });
    // Never discovered, as before the first discovery or by a version before this one, or at a time
    // after the save, which none can be: none.
    await writeFeedStates(path, states, now);
    expect(await readFeedStates(path, now)).toEqual({ ageMs: 0, feeds: states });
    await writeFile(path, JSON.stringify({ version: 1, savedAt: now, discoveredAt: now + 1, feeds: states }));
    expect(await readFeedStates(path, now)).toEqual({ ageMs: 0, feeds: states });
    await writeFile(path, JSON.stringify({ version: 1, savedAt: now, discoveredAt: 'yesterday', feeds: states }));
    expect(await readFeedStates(path, now)).toEqual({ ageMs: 0, feeds: states });
  });

  it("keep since when a worker has been silent however old they are, and leave a time that can't be one", async () => {
    const path = join(directory, 'feed-states.json');
    // The Ryde bridge's worker was paused at 02:41 UTC on 5 November 2026, and each deploy after
    // counted its silence from the restart (SCOOTRADAR-CACHE-66).
    const silentSince = now - 4 * 3600_000;
    await writeFeedStates(path, states, now - 3600_000, undefined, { 'Ryde bridge': silentSince });
    expect(await readFeedStates(path, now)).toEqual({ ageMs: 3600_000, workerSilences: { 'Ryde bridge': silentSince }, feeds: {} });
    await writeFile(path, JSON.stringify({ version: 1, savedAt: now, workerSilences: { 'Ryde bridge': now + 1, other: 'yesterday' },
      feeds: states }));
    expect(await readFeedStates(path, now)).toEqual({ ageMs: 0, feeds: states });
    await writeFile(path, JSON.stringify({ version: 1, savedAt: now, workerSilences: [silentSince], feeds: states }));
    expect(await readFeedStates(path, now)).toEqual({ ageMs: 0, feeds: states });
  });

  it('keep when a visitor last looked at each Ryde city however old they are, and leave a time that cannot be one', async () => {
    const path = join(directory, 'feed-states.json');
    const lookedAt = now - 26 * 3600_000;
    await writeFeedStates(path, states, now - 25 * 3600_000, undefined, undefined, { 'no-oslo': lookedAt });
    expect(await readFeedStates(path, now)).toEqual({ ageMs: 25 * 3600_000, rydeLooks: { 'no-oslo': lookedAt }, feeds: {} });
    await writeFile(path, JSON.stringify({ version: 1, savedAt: now, rydeLooks: { 'no-oslo': now + 1, 'se-lund': 'yesterday' }, feeds: states }));
    expect(await readFeedStates(path, now)).toEqual({ ageMs: 0, feeds: states });
  });

  it('are refused when missing, cut short or not JSON, left when of another version, and keep only entries of their shape', async () => {
    const path = join(directory, 'feed-states.json');
    await expect(readFeedStates(path, now)).rejects.toMatchObject({ code: 'ENOENT' });
    await writeFeedStates(path, states, now);
    await writeFile(path, (await readFile(path, 'utf8')).slice(0, 60));
    await expect(readFeedStates(path, now)).rejects.toThrow(SyntaxError);
    await writeFile(path, 'not JSON');
    await expect(readFeedStates(path, now)).rejects.toThrow(SyntaxError);
    await writeFile(path, JSON.stringify({ version: 2, savedAt: now, feeds: states }));
    expect(await readFeedStates(path, now)).toBeNull();
    await writeFile(path, JSON.stringify({ version: 1, feeds: states }));
    expect(await readFeedStates(path, now)).toBeNull();
    await writeFile(path, JSON.stringify({ version: 1, savedAt: now, feeds: { ...states, 'fr:a': { state: 'lost', since: now },
      'fr:b': { state: 'ok' }, 'fr:c': { state: 'expired', since: now, change: 'expired' }, 'fr:d': null } }));
    expect(await readFeedStates(path, now)).toEqual({ ageMs: 0, feeds: states });
  });
});
