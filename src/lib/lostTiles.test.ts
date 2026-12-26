// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { askForLostFiles, groundFiles } from '@/lib/quietGround';

const TILES = 'https://tiles.openfreemap.org/planet/20261007_001001_pt/{z}/{x}/{y}.pbf';

/** A map at zoom 16, where a file of zoom 14 holds four by four tiles, over two files side by side. */
function map() {
  const tile = (x: number, y: number, z = 16) => [`${x}:${y}:${z}`, { coords: { x, y, z } }] as const;
  const left: (() => void)[] = [];
  const layer = {
    _tiles: Object.fromEntries([tile(0, 0), tile(1, 0), tile(4, 0), tile(0, 0, 15)]),
    _tileZoom: 16,
    _wrapCoords: (coords: { x: number; y: number; z: number }) => coords,
    _tileCoordsToKey: ({ x, y, z }: { x: number; y: number; z: number }) => `${x}:${y}:${z}`,
    views: new Map([['', { dataTileForDisplayTile: ({ x, y }: { x: number; y: number }) => ({ dataTile: { z: 14, x: x >> 2, y: y >> 2 } }) }]]),
    rerenderTile: vi.fn<(key: string) => void>(),
    once: (_event: string, run: () => void) => { left.push(run); },
  };
  return { layer, again: askForLostFiles(layer as unknown as Parameters<typeof askForLostFiles>[0]), leave: () => left.forEach(run => run()) };
}

beforeEach(() => { vi.useFakeTimers(); });
afterEach(() => { vi.useRealTimers(); });

describe('a file of the streets that did not come', () => {
  it('is asked for again after 2, 5, 10 and 30 seconds, for the tiles of it on the map', () => {
    const { layer, again } = map();
    layer.rerenderTile.mockImplementation(key => { if (key === '0:0:16') again.lost('14/0/0'); });
    again.lost('14/0/0');
    for (const [round, wait] of [2_000, 5_000, 10_000, 30_000, 30_000].entries()) {
      vi.advanceTimersByTime(wait - 1);
      expect(layer.rerenderTile).toHaveBeenCalledTimes(round * 2);
      vi.advanceTimersByTime(1);
      expect(layer.rerenderTile.mock.calls.slice(round * 2)).toEqual([['0:0:16'], ['1:0:16']]);
    }
  });

  it('is asked for at once when the browser is back online, and only then', () => {
    const { layer, again, leave } = map();
    window.dispatchEvent(new Event('online'));
    expect(layer.rerenderTile).not.toHaveBeenCalled();
    again.lost('14/1/0');
    window.dispatchEvent(new Event('online'));
    expect(layer.rerenderTile.mock.calls).toEqual([['4:0:16']]);
    vi.advanceTimersByTime(60_000);
    expect(layer.rerenderTile).toHaveBeenCalledTimes(1);
    again.lost('14/1/0');
    leave();
    window.dispatchEvent(new Event('online'));
    vi.advanceTimersByTime(60_000);
    expect(layer.rerenderTile).toHaveBeenCalledTimes(1);
  });

  it('is not asked for once the map has left it', () => {
    const { layer, again } = map();
    again.lost('14/9/9');
    vi.advanceTimersByTime(60_000);
    expect(layer.rerenderTile).not.toHaveBeenCalled();
  });

  it('is one the network lost or a server could not give now, not one the layer gave up or the server has none of', async () => {
    const answers: (() => Promise<Response>)[] = [];
    const lost = vi.fn();
    const came = vi.fn();
    const { getZxy } = groundFiles(TILES, () => answers.shift()!(), { lost, came });
    answers.push(async () => { throw new TypeError('Failed to fetch'); });
    await expect(getZxy(14, 1, 1)).rejects.toThrow('Failed to fetch');
    answers.push(async () => new Response('busy', { status: 503 }));
    await expect(getZxy(14, 2, 1)).rejects.toThrow('Map tiles: 503');
    expect(lost.mock.calls).toEqual([['14/1/1'], ['14/2/1']]);
    answers.push(async () => new Response('', { status: 404 }));
    await getZxy(14, 3, 1);
    expect(came).toHaveBeenCalledTimes(1);
    const controller = new AbortController();
    controller.abort();
    answers.push(async () => { throw controller.signal.reason; });
    await expect(getZxy(14, 4, 1, controller.signal)).rejects.toThrow();
    expect(lost).toHaveBeenCalledTimes(2);
  });
});
