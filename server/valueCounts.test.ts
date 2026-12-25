import { expect, it, vi } from 'vitest';
import { ValueCounts } from './valueCounts';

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
