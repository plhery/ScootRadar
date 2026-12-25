import { afterEach, beforeEach, expect, it, vi } from 'vitest';
import { afterStreets, streetsComing, streetsHere, STREETS_LONGEST_MS } from './streetsFirst';

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => {
  streetsHere();
  vi.useRealTimers();
});

it('loads at once where no tiles are on their way', () => {
  const load = vi.fn();
  afterStreets(load);
  expect(load).toHaveBeenCalledTimes(1);
});

it('holds the rest until the first tiles are drawn, and loads it once', () => {
  const load = vi.fn();
  streetsComing();
  afterStreets(load);
  expect(load).not.toHaveBeenCalled();
  streetsHere();
  streetsHere();
  expect(load).toHaveBeenCalledTimes(1);
  // From then on nothing waits: the tiles of a later move hold up nothing.
  const next = vi.fn();
  afterStreets(next);
  expect(next).toHaveBeenCalledTimes(1);
});

it('waits no longer than ten seconds for tiles that don\'t come', () => {
  const load = vi.fn();
  streetsComing();
  afterStreets(load);
  vi.advanceTimersByTime(STREETS_LONGEST_MS - 1);
  expect(load).not.toHaveBeenCalled();
  vi.advanceTimersByTime(1);
  expect(load).toHaveBeenCalledTimes(1);
});

it('drops a load called off, as the page asks again at each new answer', () => {
  const [first, second] = [vi.fn(), vi.fn()];
  streetsComing();
  afterStreets(first)();
  afterStreets(second);
  streetsHere();
  expect(first).not.toHaveBeenCalled();
  expect(second).toHaveBeenCalledTimes(1);
});
