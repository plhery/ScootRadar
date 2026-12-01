import { randomUUID } from 'node:crypto';
import { readFile, writeFile } from 'node:fs/promises';
import { saveAtomically } from './snapshotFile';

/**
 * Which cache saves into the volume. A deploy starts the new container beside the old one, which goes on saving for
 * a minute or two and once more when it stops (DEPLOY.md). Into the one snapshot file, the new container's next save
 * replaced the old one's whole; into the folder, saved a feed at a time (snapshotFile.ts), the old one's saves left
 * feed files the new one takes for its own until their feed changes: three saves from 09:01:35 to 09:02:53 UTC on 1
 * December 2026, about 100 feed files, after the new container had restored. So the newest cache to start claims the volume
 * once it has restored, and renews the claim at each save; an older one saves nothing while the claim is fresh, its
 * save on stopping included, and claims the volume again once the claim is CLAIM_STALE_MS old, as when a new
 * container that failed its health check was removed. Two that hold it at once may both save that once: the next
 * holds give it to the newer.
 */
export const CLAIM_STALE_MS = 3 * 60_000;

interface Claim { version: 1; id: string; startedAt: number; renewedAt: number }

export interface VolumeClaim {
  /**
   * Whether this cache may save now: the volume is its own, and the claim renewed, or claimed from an older cache, or
   * from a newer one that stopped renewing it (`from`, the claim it replaced). Rejects when the claim can't be written.
   */
  hold(now: number): Promise<{ held: boolean; from?: Claim }>;
}

export function claimVolume(path: string, temporaryDirectory: string, startedAt: number, id: string = randomUUID()): VolumeClaim {
  const write = (now: number) => saveAtomically(path, temporaryDirectory, 'claim',
    temporaryPath => writeFile(temporaryPath, `${JSON.stringify({ version: 1, id, startedAt, renewedAt: now } satisfies Claim)}\n`));
  return {
    async hold(now) {
      let claim: Claim | undefined;
      try {
        const read: unknown = JSON.parse(await readFile(path, 'utf8'));
        const value = read as Partial<Claim> | null;
        if (value?.version === 1 && typeof value.id === 'string' && Number.isFinite(value.startedAt) && Number.isFinite(value.renewedAt)) {
          claim = value as Claim;
        }
      } catch {
        // None yet, or unreadable: this cache claims the volume.
      }
      const newer = claim && claim.id !== id && (claim.startedAt > startedAt || (claim.startedAt === startedAt && claim.id > id));
      if (claim && newer && now - claim.renewedAt < CLAIM_STALE_MS) return { held: false, from: claim };
      await write(now);
      return { held: true, ...claim && claim.id !== id && { from: claim } };
    },
  };
}
