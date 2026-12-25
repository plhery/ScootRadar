const GATHER_MS = 3600_000;
const EVERY_MS = 24 * 3600_000;
const MOST = 60;

/**
 * How often each value of a field nobody can read yet comes, in the cache's log: gathered over an hour, then said once a
 * day, the most frequent first. It is to learn what a value means before the map uses it, as feedFields.ts names the
 * fields nobody reads and holds no value. A vehicle seen in several replies counts in each.
 */
export class ValueCounts {
  private counts = new Map<string, number>();
  private since = -Infinity;
  private saidAt = -Infinity;

  constructor(private readonly event: string, private readonly now: () => number = Date.now) {}

  note(value: string) {
    const now = this.now();
    if (now - this.saidAt < EVERY_MS) return;
    if (!this.counts.size) this.since = now;
    const key = value.slice(0, 160);
    if (this.counts.has(key) || this.counts.size < 1_000) this.counts.set(key, (this.counts.get(key) ?? 0) + 1);
    if (now - this.since < GATHER_MS) return;
    console.log(JSON.stringify({ event: this.event, values: Object.fromEntries([...this.counts].sort((a, b) => b[1] - a[1]).slice(0, MOST)) }));
    this.counts = new Map();
    this.saidAt = now;
  }
}
