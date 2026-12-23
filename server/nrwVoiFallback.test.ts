import { describe, expect, it, vi } from 'vitest';
import { REGIONAL_SCOOTER_SYSTEMS, type RegionalScooterSystem } from '../src/lib/regionalScooterSystems';
import type { CollectableScooterFeed, SourceVehicles } from '../src/lib/scooterFeeds';
import type { FeedSnapshot } from '../src/lib/scooterSnapshots';
import type { Vehicle } from '../src/lib/types';
import { FALLBACK_AFTER_MS, FALLBACK_READ_MS, NRW_VOI_ZONES, NrwVoiFallback, withNrwVoiFallback } from './nrwVoiFallback';

const MINUTE = 60_000;
const koeln = REGIONAL_SCOOTER_SYSTEMS.find(system => system.id === 'voi_de_koeln')!;
const scooter = (id: string): Vehicle => ({ provider: 'voi', vehicle_id: id, lat: 50.94, lng: 6.96, battery: 80, range_m: null,
  deep_link: null, distance_m: null });

function setUp() {
  let now = Date.UTC(2026, 11, 17, 10, 0);
  // The feed: fresh positions, or NRW.Mobidrom's 404.
  let feedServes = true;
  const official = vi.fn(async (): Promise<SourceVehicles> => {
    if (!feedServes) throw new Error('GBFS request failed with HTTP 404');
    return { observedAt: now - 30_000, stale: false, vehicles: [scooter('voi_de_koeln:gbfs-1')] };
  });
  const read = vi.fn(async (system: RegionalScooterSystem): Promise<SourceVehicles> =>
    ({ observedAt: now, stale: false, vehicles: [scooter(`${system.id}:app-${system.voiAppZone}`)] }));
  const lines: string[] = [];
  const fallback = new NrwVoiFallback(read, () => now, line => lines.push(line));
  const feed: CollectableScooterFeed = { id: 'germany:voi_de_koeln', source: 'germany' as CollectableScooterFeed['source'],
    provider: 'voi', coverage: [koeln.bounds], collect: official, host: 'www.mobilitaetsdaten.nrw' };
  const [wrapped] = withNrwVoiFallback([feed], REGIONAL_SCOOTER_SYSTEMS, () => undefined, fallback);
  return { fallback, wrapped, read, official, lines,
    stop: () => { feedServes = false; }, resume: () => { feedServes = true; }, pass: (ms: number) => { now += ms; } };
}

describe('Voi\'s NRW.Mobidrom feeds, with their rider-map zones standing in', () => {
  it('names a zone of Voi\'s map for each of the twelve feeds, each a Voi system of the catalog', () => {
    expect(NRW_VOI_ZONES.size).toBe(12);
    for (const [feed, zone] of NRW_VOI_ZONES) {
      const system = REGIONAL_SCOOTER_SYSTEMS.find(entry => `germany:${entry.id}` === feed);
      expect(system?.provider, feed).toBe('voi');
      expect(system?.discoveryUrl, feed).toContain('mobilitaetsdaten.nrw');
      expect(zone).toMatch(/^\d+$/);
    }
    expect(new Set(NRW_VOI_ZONES.values()).size).toBe(12);
  });

  it('asks Voi nothing while the feed is fresh', async () => {
    const { wrapped, read, official, fallback } = setUp();
    for (let minute = 0; minute < 30; minute++) {
      const result = await wrapped.collect();
      expect(result.vehicles.map(vehicle => vehicle.vehicle_id)).toEqual(['voi_de_koeln:gbfs-1']);
    }
    expect(official).toHaveBeenCalledTimes(30);
    expect(read).not.toHaveBeenCalled();
    expect(fallback.counts().find(entry => entry.feed === 'germany:voi_de_koeln'))
      .toEqual({ feed: 'germany:voi_de_koeln', active: false, stops: 0, calls: 0 });
  });

  it('gives the zone\'s vehicles, which name no price, the last the town had for their kind', async () => {
    const price = { currency: 'EUR', unlock_fee_minor_units: 0, minute_fee_minor_units: 18 };
    const record = { observedAt: Date.UTC(2026, 11, 22, 9, 0), vehicles: [scooter('voi_de_koeln:gbfs-0'),
      { ...scooter('voi_de_koeln:gbfs-1'), pricing: price }] } as unknown as FeedSnapshot;
    const zone: SourceVehicles = { observedAt: 1, stale: false, vehicles: [scooter('voi_de_koeln:app-1'), { ...scooter('voi_de_koeln:app-2'), vehicle_type: 'ebike' }] };
    const fallback = new NrwVoiFallback(async () => zone, () => record.observedAt + FALLBACK_AFTER_MS, () => {});
    const feed = { id: 'germany:voi_de_koeln', provider: 'voi', collect: async () => { throw new Error('GBFS request failed with HTTP 404'); } } as unknown as CollectableScooterFeed;
    const read = (of: FeedSnapshot | undefined) => withNrwVoiFallback([feed], REGIONAL_SCOOTER_SYSTEMS, () => of, fallback)[0].collect();
    // A bike never gets the scooters'.
    expect((await read(record)).vehicles.map(vehicle => vehicle.pricing)).toEqual([price, undefined]);
  });

  it('reads the zone once the feed has been stale for 10 minutes, at most every 2 minutes, and leaves it as soon as the feed is back', async () => {
    const { wrapped, read, fallback, lines, stop, resume, pass } = setUp();
    await wrapped.collect();
    stop();
    // Stale, not yet for 10 minutes: the feed's own failure, as before.
    for (let minute = 1; minute < 10; minute++) {
      pass(MINUTE);
      await expect(wrapped.collect()).rejects.toThrow('HTTP 404');
    }
    expect(read).not.toHaveBeenCalled();
    pass(FALLBACK_AFTER_MS - 9 * MINUTE + 30_000);
    const first = await wrapped.collect();
    expect(read).toHaveBeenCalledTimes(1);
    expect(read.mock.calls[0][0]).toMatchObject({ id: 'voi_de_koeln', voiAppZone: '240', bounds: koeln.bounds });
    expect(first.vehicles.map(vehicle => vehicle.vehicle_id)).toEqual(['voi_de_koeln:app-240']);
    // Collected every minute meanwhile, the zone is read every 2 minutes.
    for (let minute = 1; minute <= 10; minute++) {
      pass(MINUTE);
      expect((await wrapped.collect()).vehicles).toHaveLength(1);
    }
    expect(read).toHaveBeenCalledTimes(1 + 10 * MINUTE / FALLBACK_READ_MS);
    expect(fallback.counts().find(entry => entry.feed === 'germany:voi_de_koeln'))
      .toEqual({ feed: 'germany:voi_de_koeln', active: true, stops: 1, calls: 6 });
    // Back: the feed's own scooters, and no more calls.
    resume();
    pass(MINUTE);
    expect((await wrapped.collect()).vehicles.map(vehicle => vehicle.vehicle_id)).toEqual(['voi_de_koeln:gbfs-1']);
    pass(FALLBACK_READ_MS);
    await wrapped.collect();
    expect(read).toHaveBeenCalledTimes(6);
    expect(fallback.counts().find(entry => entry.feed === 'germany:voi_de_koeln'))
      .toEqual({ feed: 'germany:voi_de_koeln', active: false, stops: 1, calls: 6 });
    expect(lines.map(line => JSON.parse(line).event)).toEqual(['nrw_voi_fallback_on', 'nrw_voi_fallback_off']);
    expect(JSON.parse(lines[1])).toMatchObject({ feed: 'germany:voi_de_koeln', calls: 6 });
    // A second stop counts as one more.
    stop();
    pass(FALLBACK_AFTER_MS + MINUTE);
    await wrapped.collect();
    expect(fallback.counts().find(entry => entry.feed === 'germany:voi_de_koeln')).toMatchObject({ active: true, stops: 2, calls: 7 });
  });

  it('takes a feed frozen on old positions for stale too, and keeps the zone\'s last scooters should a read fail', async () => {
    const { read } = setUp();
    let now = Date.UTC(2026, 11, 17, 10, 0);
    const frozen: CollectableScooterFeed = { id: 'germany:voi_de_koeln', source: 'germany' as CollectableScooterFeed['source'],
      provider: 'voi', coverage: [koeln.bounds], host: 'www.mobilitaetsdaten.nrw',
      collect: async () => ({ observedAt: Date.UTC(2026, 11, 17, 9, 0), stale: false, vehicles: [scooter('voi_de_koeln:gbfs-1')] }) };
    const clock = new NrwVoiFallback(read, () => now, () => undefined);
    // After a start, the positions held for the feed say it has been stale for an hour.
    const record = { observedAt: Date.UTC(2026, 11, 17, 9, 0) } as FeedSnapshot;
    expect((await clock.collect(frozen, koeln, '240', record)).vehicles[0].vehicle_id).toBe('voi_de_koeln:app-240');
    read.mockRejectedValueOnce(new Error('Voi map HTTP 500'));
    now += FALLBACK_READ_MS;
    expect((await clock.collect(frozen, koeln, '240', record)).vehicles[0].vehicle_id).toBe('voi_de_koeln:app-240');
    expect(clock.counts().find(entry => entry.feed === 'germany:voi_de_koeln')).toMatchObject({ active: true, stops: 1, calls: 2 });
  });

  it('leaves every other feed as it is, Bolt\'s and Lime\'s NRW feeds too', () => {
    const fallback = new NrwVoiFallback(vi.fn(), () => 0, () => undefined);
    const feeds = ['germany:bolt_de_koeln', 'germany:voi_de_berlin', 'germany:voi_de_koeln'].map((id): CollectableScooterFeed =>
      ({ id, source: 'germany' as CollectableScooterFeed['source'], provider: 'voi', coverage: [], host: 'example.org',
        collect: async () => ({ vehicles: [], stale: false }) }));
    const wrapped = withNrwVoiFallback(feeds, REGIONAL_SCOOTER_SYSTEMS, () => undefined, fallback);
    expect(wrapped[0]).toBe(feeds[0]);
    expect(wrapped[1]).toBe(feeds[1]);
    expect(wrapped[2]).not.toBe(feeds[2]);
  });
});
