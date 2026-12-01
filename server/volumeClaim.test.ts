import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import { CLAIM_STALE_MS, claimVolume } from './volumeClaim';

let directory: string;
beforeEach(async () => { directory = await mkdtemp(join(tmpdir(), 'scootradar-claim-')); });
afterEach(async () => { await rm(directory, { recursive: true, force: true }); });

describe('the volume claim', () => {
  const path = () => join(directory, 'owner.json');
  const claim = (startedAt: number, id: string) => claimVolume(path(), join(directory, 'tmp'), startedAt, id);

  it('is taken by the first cache, and renewed at each hold', async () => {
    const cache = claim(1_000, 'a');
    expect(await cache.hold(2_000)).toEqual({ held: true });
    expect(await cache.hold(62_000)).toEqual({ held: true });
    expect(JSON.parse(await readFile(path(), 'utf8'))).toEqual({ version: 1, id: 'a', startedAt: 1_000, renewedAt: 62_000 });
  });

  it('passes to a newer cache, and the older one saves nothing while it is renewed', async () => {
    const old = claim(1_000, 'old'), next = claim(500_000, 'new');
    await old.hold(490_000);
    expect(await next.hold(510_000)).toEqual({ held: true, from: { version: 1, id: 'old', startedAt: 1_000, renewedAt: 490_000 } });
    expect(await old.hold(520_000)).toEqual({ held: false, from: { version: 1, id: 'new', startedAt: 500_000, renewedAt: 510_000 } });
    // The older one's save on stopping, too.
    await next.hold(570_000);
    expect((await old.hold(575_000)).held).toBe(false);
    expect(JSON.parse(await readFile(path(), 'utf8'))).toMatchObject({ id: 'new', renewedAt: 570_000 });
  });

  it('comes back to an older cache once the newer one has stopped renewing it', async () => {
    const old = claim(1_000, 'old'), next = claim(500_000, 'new');
    await next.hold(510_000);
    expect((await old.hold(510_000 + CLAIM_STALE_MS - 1)).held).toBe(false);
    expect(await old.hold(510_000 + CLAIM_STALE_MS)).toEqual({ held: true,
      from: { version: 1, id: 'new', startedAt: 500_000, renewedAt: 510_000 } });
    expect(JSON.parse(await readFile(path(), 'utf8'))).toMatchObject({ id: 'old', renewedAt: 510_000 + CLAIM_STALE_MS });
  });

  it('is never given up by the newer cache, however old the claim it finds', async () => {
    const old = claim(1_000, 'old'), next = claim(500_000, 'new');
    await next.hold(510_000);
    await old.hold(510_000 + CLAIM_STALE_MS);
    expect((await next.hold(900_000)).held).toBe(true);
    expect((await old.hold(900_001)).held).toBe(false);
  });

  it('tells two caches started the same millisecond apart by their ids', async () => {
    const a = claim(1_000, 'a'), b = claim(1_000, 'b');
    await a.hold(2_000);
    expect((await b.hold(3_000)).held).toBe(true);
    expect((await a.hold(4_000)).held).toBe(false);
  });

  it('is taken over a file it cannot read', async () => {
    await writeFile(path(), '{"version":1,"id":');
    expect(await claim(1_000, 'a').hold(2_000)).toEqual({ held: true });
    await writeFile(path(), '{"version":2,"id":"z","startedAt":9000,"renewedAt":9000}\n');
    expect(await claim(1_000, 'a').hold(9_500)).toEqual({ held: true });
  });

  it('rejects when the claim cannot be written', async () => {
    await expect(claimVolume(join(directory, 'missing', 'owner.json'), join(directory, 'tmp'), 1_000, 'a').hold(2_000))
      .rejects.toThrow();
  });
});
