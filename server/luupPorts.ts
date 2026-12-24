import { mkdir, readFile, writeFile } from 'node:fs/promises';
import { dirname, join } from 'node:path';
import { saveAtomically } from './snapshotFile';

const DAY_MS = 24 * 3600_000;
/** How long a port is taken to still take scooters after the last one stood there. */
export const LUUP_SCOOTER_PORT_DAYS = 30;

/**
 * The ports where a scooter stood lately, each with the day of the last one, kept beside the snapshot. LUUP very likely has
 * ports for its bikes alone, and its list does not say which: on 24 December 2026, 48 of Kyoto's 161 ports with six
 * vehicles or more had no scooter, and 3 no bike. So only a port that has had one is shown as a place to leave a scooter.
 */
export class LuupScooterPorts {
  private readonly path: string;
  private days?: Promise<Map<string, number>>;
  private saving = Promise.resolve();

  constructor(path = join(dirname(process.env.SCOOTER_SNAPSHOT_PATH ?? '/data/scooters.json'), 'luup-scooter-ports.json')) {
    this.path = path;
  }

  /** None kept, or a file that cannot be read, starts again from the next reads. */
  private load() {
    return this.days ??= readFile(this.path, 'utf8').then(text => {
      const saved = (JSON.parse(text) as { days?: unknown } | null)?.days;
      return new Map(Object.entries(saved && typeof saved === 'object' ? saved : {})
        .filter((entry): entry is [string, number] => Number.isInteger(entry[1])));
    }).catch(() => new Map<string, number>());
  }

  /** Notes the ports a read found a scooter at, and gives all those that had one lately. */
  async note(withScooter: readonly string[], now: number): Promise<ReadonlyMap<string, number>> {
    const days = await this.load();
    const today = Math.floor(now / DAY_MS);
    const fresh = withScooter.filter(id => days.get(id) !== today);
    for (const id of fresh) days.set(id, today);
    for (const [id, day] of days) if (day < today - LUUP_SCOOTER_PORT_DAYS) days.delete(id);
    if (fresh.length) await this.save(days);
    return days;
  }

  private save(days: ReadonlyMap<string, number>) {
    const directory = join(dirname(this.path), 'tmp');
    return this.saving = this.saving.then(async () => {
      await mkdir(directory, { recursive: true });
      await saveAtomically(this.path, directory, 'luup-scooter-ports', path => writeFile(path, JSON.stringify({ days: Object.fromEntries(days) })));
    }).catch(error => console.warn(JSON.stringify({ event: 'luup_scooter_ports_save_failed', error: error instanceof Error ? error.message : String(error) })));
  }
}
