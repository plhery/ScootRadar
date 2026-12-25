import { expect, it, vi } from 'vitest';
import { leftOutVehicles, MovesByValue, noteLeftOut, ValueCounts } from './valueCounts';

it('gathers a field\'s values for an hour and says them once a day, the most frequent first', () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  try {
    let now = 0;
    const counts = new ValueCounts('lock_states', () => now);
    for (const value of ['open', 'locked', 'locked']) counts.note(value);
    expect(log).not.toHaveBeenCalled();
    now = 3600_000;
    counts.note('locked');
    counts.note('quiet for the day');
    now += 23 * 3600_000;
    counts.note('quiet for the day');
    expect(log.mock.calls.map(([line]) => JSON.parse(String(line)))).toEqual([{ event: 'lock_states', values: { locked: 3, open: 1 } }]);
    expect(Object.keys(JSON.parse(String(log.mock.calls[0][0])).values)).toEqual(['locked', 'open']);
    now += 3600_000;
    counts.note('open');
    now += 3600_000;
    counts.note('open');
    expect(JSON.parse(String(log.mock.calls[1][0]))).toEqual({ event: 'lock_states', values: { open: 2 } });
  } finally { log.mockRestore(); }
});

it('says once an hour how many vehicles of each value moved since they were first seen', () => {
  const log = vi.spyOn(console, 'log').mockImplementation(() => undefined);
  try {
    let now = 0;
    const moves = new MovesByValue('moves', () => now);
    moves.note('3', 'a', 41, 29); moves.note('3', 'b', 41, 29); moves.note('7', 'c', 41, 29); moves.note('3', 'gone', 41, 29);
    now = 1800_000;
    moves.note('3', 'a', 41.01, 29);
    now = 3600_000;
    moves.note('3', 'a', 41.01, 29);
    now += 60_000;
    moves.note('3', 'b', 41.0005, 29); moves.note('7', 'c', 41, 29);
    now += 3600_000;
    moves.note('7', 'c', 41, 29);
    expect(log.mock.calls.map(([line]) => JSON.parse(String(line)))).toEqual([
      { event: 'moves', hours: 1, values: { 3: { vehicles: 3, again: 1, moved: 1 }, 7: { vehicles: 1, again: 0, moved: 0 } } },
      { event: 'moves', hours: 2, values: { 3: { vehicles: 3, again: 2, moved: 1 }, 7: { vehicles: 1, again: 1, moved: 0 } } }]);
    now += 24 * 3600_000;
    moves.note('7', 'c', 42, 29);
    expect(log).toHaveBeenCalledTimes(2);
  } finally { log.mockRestore(); }
});

it('counts a vehicle the map leaves out by its reader and type, and nothing of a record without a place', () => {
  const note = vi.spyOn(leftOutVehicles, 'note').mockImplementation(() => undefined);
  try {
    noteLeftOut('voi cargo_bike', 'a', 59.9, 10.7);
    noteLeftOut('voi cargo_bike', undefined, 59.9, 10.7);
    noteLeftOut('voi cargo_bike', 'b', undefined, 10.7);
    expect(note.mock.calls).toEqual([['voi cargo_bike', 'voi cargo_bike a', 59.9, 10.7]]);
  } finally { note.mockRestore(); }
});
