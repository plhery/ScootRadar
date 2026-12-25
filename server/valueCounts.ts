import { haversineM } from '../src/lib/geo';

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

const MOVED_M = 100;

/**
 * How many of the vehicles carrying each value stand more than 100 m from where they were first seen, said once an hour:
 * a value whose vehicles never move while the others' do is one of vehicles nobody can rent. Counted among those seen
 * again an hour or more later; a day starts it afresh.
 */
export class MovesByValue {
  private vehicles = new Map<string, { value: string; at: number; from: readonly [number, number]; hoursLater?: boolean; moved?: boolean }>();
  private startedAt = -Infinity;
  private saidAt = -Infinity;

  constructor(private readonly event: string, private readonly now: () => number = Date.now) {}

  note(value: string, id: string, lat: number, lng: number) {
    const now = this.now();
    if (now - this.startedAt >= EVERY_MS) { this.vehicles.clear(); this.startedAt = this.saidAt = now; }
    const seen = this.vehicles.get(id);
    if (seen) {
      if (now - seen.at >= GATHER_MS) { seen.hoursLater = true; seen.moved = haversineM(...seen.from, lat, lng) > MOVED_M; }
    } else if (this.vehicles.size < 100_000) this.vehicles.set(id, { value: value.slice(0, 80), at: now, from: [lat, lng] });
    if (now - this.saidAt < GATHER_MS) return;
    this.saidAt = now;
    const values: Record<string, { vehicles: number; again: number; moved: number }> = {};
    for (const vehicle of this.vehicles.values()) {
      const count = values[vehicle.value] ??= { vehicles: 0, again: 0, moved: 0 };
      count.vehicles++;
      if (vehicle.hoursLater) count.again++;
      if (vehicle.moved) count.moved++;
    }
    console.log(JSON.stringify({ event: this.event, hours: Math.round((now - this.startedAt) / 3600_000), values }));
  }
}

/**
 * The vehicles that replies we read name and the map leaves out by their type or their place, as Voi's cargo bikes, bikes
 * parked at JET's stations and seated mopeds, by reader and type: for the coverage question of 27 December 2026.
 */
export const leftOutVehicles = new MovesByValue('left_out_vehicles');

/** Notes one, from a record whose fields nobody checked. */
export function noteLeftOut(value: string, id: unknown, lat: unknown, lng: unknown) {
  if ((typeof id === 'string' || typeof id === 'number') && typeof lat === 'number' && typeof lng === 'number') leftOutVehicles.note(value, `${value} ${id}`, lat, lng);
}
