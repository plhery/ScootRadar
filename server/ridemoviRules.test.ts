import { mkdtemp, readFile, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { haversineM } from '../src/lib/geo';
import { REGIONAL_SCOOTER_SYSTEMS } from '../src/lib/regionalScooterSystems';
import { independentCollectableFeeds } from '../src/lib/scooterFeeds';
import { fetchFeedZones } from '../src/lib/zoneFeeds';
import { RidemoviSweepCheckpoints, withRidemoviAppCollectors } from './ridemoviApp';
import { parseRidemoviRules, RIDEMOVI_ALL_AREAS, RIDEMOVI_RULES_MAX_AGE_MS, RIDEMOVI_RULES_REFRESH_MS, RIDEMOVI_RULES_RETRY_MS, RIDEMOVI_SPOT_UNSEEN_MS,
  RIDEMOVI_SPOTS, RidemoviRulesRead, RidemoviRulesStore } from './ridemoviRules';

const system = REGIONAL_SCOOTER_SYSTEMS.find(s => s.id === 'ridemovi_it_lecce')!;
const [lat, lng] = system.center;
/** A square of [lng, lat] corners around the point, as RideMovi's fences are. */
const square = (north: number, east: number, half: number) => [[-1, -1], [1, -1], [1, 1], [-1, 1], [-1, -1]]
  .map(([x, y]) => [lng + east + x * half, lat + north + y * half]);
// The shape of Lecce's lists on 24 December 2026.
const area = (id: number, rings: number[][][], change = {}) => ({ id, cityId: 97, name: 'Centro', vehicleType: 'ALL', lon: lng, lat, pos: null,
  fence: { type: 'Polygon', coordinates: rings }, disabled: false, tmpLockForbidden: null, ...change });
const place = (id: number, north: number, east: number, change = {}) => ({ id, cityId: 97, name: `Parking ${id}`, vehicleType: 'ALL',
  lon: lng + east, lat: lat + north, fence: { type: 'Polygon', coordinates: [square(north, east, 0.00004)] }, buffer: 10, ...change });
const reply = (lists: Record<string, unknown> = {}) => ({ code: 1000, data: { showNearbyBikes: false, nearbyBikes: [],
  nearbyNoParkingAreas: [], nearbyNoRidingAreas: [], nearbyLowSpeedAreas: [], nearbyParking: [], ...lists } });
const OLD_TOWN = area(1, [square(0, 0, 0.005), square(0, 0, 0.001)]);
const CEMETERY = area(2, [square(0.01, 0.01, 0.001)], { disabled: undefined });

let directory: string, path: string, clock: number;
const store = () => new RidemoviRulesStore({ path, now: () => clock });
beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), 'ridemovi-rules-'));
  path = join(directory, 'ridemovi-rules.json');
  clock = Date.parse('2026-12-24T19:00:00Z');
  vi.spyOn(console, 'log').mockImplementation(() => undefined);
});
afterEach(async () => {
  vi.restoreAllMocks();
  await rm(directory, { recursive: true, force: true });
});
/** A sweep of one reply from the town's middle. */
const swept = async (rules: RidemoviRulesStore, payload: unknown) => {
  const read = (await rules.begin(system.id))!;
  read.add(lat, lng, parseRidemoviRules(payload, lat, lng));
  await rules.finish(system, read);
};

describe('RideMovi areas and parking places', () => {
  it('reads each list as what it forbids, with its holes, as [lat, lng]', async () => {
    const rules = store();
    await swept(rules, reply({ nearbyNoParkingAreas: [OLD_TOWN], nearbyNoRidingAreas: [CEMETERY] }));
    const zones = await rules.zones(system.id);
    expect(zones.map(zone => [zone.id, zone.provider, zone.kind, zone.polygons[0].length])).toEqual([
      ['ridemovi_it_lecce:noRide-2', 'ridemovi', 'noRide', 1], ['ridemovi_it_lecce:noParking-1', 'ridemovi', 'noParking', 2]]);
    expect(zones[1].bounds.south).toBeCloseTo(lat - 0.005, 4);
    expect(zones[1].bounds.east).toBeCloseTo(lng + 0.005, 4);
  });

  it('leaves out areas of e-bikes alone, those switched off, the slow ones and shapes it cannot read', async () => {
    const rules = store();
    await swept(rules, reply({
      nearbyNoParkingAreas: [area(3, [square(0, 0, 0.002)], { vehicleType: 'ebike' }), area(4, [square(0, 0, 0.002)], { disabled: true }),
        area(5, [[[lng, lat]]]), { ...area(6, []), fence: null }, null, area(7, [square(0, 0, 0.002)], { vehicleType: 'ebike,escooter' })],
      nearbyLowSpeedAreas: [area(8, [square(0, 0, 0.002)], { speed: null })],
      nearbyParking: [place(1, 0, 0, { vehicleType: 'ebike' }), place(2, 0, 0), place(3, 0, 0, { lat: null })],
    }));
    expect((await rules.zones(system.id)).map(zone => zone.id)).toEqual(['ridemovi_it_lecce:noParking-7']);
    expect((await rules.parking(system.id))!.locations.map(spot => spot.id)).toEqual(['ridemovi_it_lecce:2']);
  });

  it('has the ride end in a place where the street around it is closed for parking, and only there', async () => {
    const rules = store();
    await swept(rules, reply({ nearbyNoParkingAreas: [OLD_TOWN],
      nearbyParking: [place(1, 0.003, 0, { name: 'Loh_unten' }), place(2, 0, 0), place(3, 0.02, 0, { name: null })] }));
    expect(await rules.parking(system.id)).toEqual({ observedAt: clock, until: clock + RIDEMOVI_RULES_MAX_AGE_MS, stale: false, locations: [
      { id: 'ridemovi_it_lecce:1', provider: 'ridemovi', name: 'Loh unten', lat: lat + 0.003, lng, mandatory: true },
      // In a hole of the area.
      { id: 'ridemovi_it_lecce:2', provider: 'ridemovi', name: 'Parking 2', lat, lng, mandatory: false },
      { id: 'ridemovi_it_lecce:3', provider: 'ridemovi', name: 'Lecce', lat: lat + 0.02, lng, mandatory: false }] });
  });

  it('refuses a reply without the lists, but not one that says it has none', () => {
    expect(() => parseRidemoviRules({ code: 1000, data: { nearbyBikes: [] } }, lat, lng)).toThrow('no list of nearbyNoRidingAreas');
    expect(parseRidemoviRules({ code: 1000, data: { showNearbyNoRidingArea: false, showNearbyNoParkingArea: false, showNearbyParking: false } }, lat, lng))
      .toEqual({ areas: [], spots: [], spotsReachM: 2_000 });
  });

  it('takes no list as long as the limit for the whole', () => {
    const cut = reply({ nearbyNoParkingAreas: Array.from({ length: RIDEMOVI_ALL_AREAS }, () => CEMETERY) });
    expect(() => parseRidemoviRules(cut, lat, lng)).toThrow('cut its list of nearbyNoParkingAreas');
  });

  it('drops after two weeks a parking place that no reply reaches', async () => {
    const rules = store(), far = place(3, 0.004, 0);
    const near = Array.from({ length: RIDEMOVI_SPOTS }, (_, i) => place(100 + i, i * 0.00001, 0));
    const spots = async () => (await rules.parking(system.id))!.locations.length;
    await swept(rules, reply({ nearbyParking: [far] }));
    const start = clock;
    while (clock - start < RIDEMOVI_SPOT_UNSEEN_MS - RIDEMOVI_RULES_REFRESH_MS) {
      clock += RIDEMOVI_RULES_REFRESH_MS;
      await swept(rules, reply({ nearbyParking: near }));
      expect(await spots()).toBe(RIDEMOVI_SPOTS + 1);
    }
    clock += RIDEMOVI_RULES_REFRESH_MS;
    await swept(rules, reply({ nearbyParking: near }));
    expect(await spots()).toBe(RIDEMOVI_SPOTS);
  });

  it('asks for every area once within 5 km, and for the parking places at the other points', () => {
    const read = new RidemoviRulesRead();
    expect(read.limit(lat, lng)).toBe(RIDEMOVI_ALL_AREAS);
    expect(read.limit(lat + 0.02, lng)).toBe(RIDEMOVI_SPOTS);
    expect(read.limit(lat + 0.05, lng)).toBe(RIDEMOVI_ALL_AREAS);
    expect(read.limit(lat + 0.07, lng)).toBe(RIDEMOVI_SPOTS);
  });

  it('is due once a day, and keeps what it read through a deploy', async () => {
    const rules = store();
    expect(await rules.begin(system.id)).toBeInstanceOf(RidemoviRulesRead);
    await swept(rules, reply({ nearbyNoRidingAreas: [CEMETERY], nearbyParking: [place(1, 0, 0)] }));
    const deployed = store();
    expect(await deployed.zones(system.id)).toEqual(await rules.zones(system.id));
    expect(await deployed.parking(system.id)).toEqual(await rules.parking(system.id));
    clock += RIDEMOVI_RULES_REFRESH_MS - 1;
    expect(await deployed.begin(system.id)).toBeUndefined();
    clock += 1;
    expect(await deployed.begin(system.id)).toBeDefined();
    expect(await deployed.zones(system.id)).toHaveLength(1);
    // Sweeps that failed for days leave the rules unknown.
    clock += RIDEMOVI_RULES_MAX_AGE_MS;
    await expect(deployed.zones(system.id)).rejects.toThrow('not read yet');
    expect(await deployed.parking(system.id)).toBeUndefined();
    await writeFile(path, '{"towns":{"ridemovi_it_lecce":{"readAt":"yesterday"}');
    expect(await store().begin(system.id)).toBeDefined();
  });

  it('replaces the areas as a whole, and drops a parking place only where a reply would have listed it', async () => {
    const rules = store();
    await swept(rules, reply({ nearbyNoParkingAreas: [OLD_TOWN], nearbyNoRidingAreas: [CEMETERY],
      nearbyParking: [place(1, 0.0001, 0), place(2, 0.0002, 0), place(3, 0.004, 0)] }));
    clock += RIDEMOVI_RULES_REFRESH_MS;
    // Thirty others, the farthest 300 m away: the second is gone, and the third, 440 m away, may still be there.
    const others = Array.from({ length: RIDEMOVI_SPOTS - 1 }, (_, i) => place(100 + i, -(i + 1) * 0.0001, 0));
    await swept(rules, reply({ nearbyNoRidingAreas: [CEMETERY], nearbyParking: [place(1, 0.0001, 0), ...others] }));
    expect((await rules.zones(system.id)).map(zone => zone.kind)).toEqual(['noRide']);
    const spots = (await rules.parking(system.id))!.locations;
    expect(spots.map(spot => spot.id)).not.toContain('ridemovi_it_lecce:2');
    expect(spots).toHaveLength(RIDEMOVI_SPOTS + 1);
    // No longer in a no-parking area.
    expect(spots.at(-1)).toMatchObject({ id: 'ridemovi_it_lecce:3', mandatory: false });
  });

  it('keeps the last areas when a reply of the sweep could not be read', async () => {
    const rules = store();
    await swept(rules, reply({ nearbyNoRidingAreas: [CEMETERY] }));
    clock += RIDEMOVI_RULES_REFRESH_MS;
    const read = (await rules.begin(system.id))!;
    read.add(lat, lng, parseRidemoviRules(reply(), lat, lng));
    read.add(lat, lng, undefined);
    await rules.finish(system, read);
    expect(await rules.zones(system.id)).toHaveLength(1);
    // The next sweeps ask for the vehicles alone, for six hours.
    expect(await rules.begin(system.id)).toBeUndefined();
    clock += RIDEMOVI_RULES_RETRY_MS;
    expect(await rules.begin(system.id)).toBeDefined();
  });

  it('gathers them in a town\'s sweep once a day, for the map\'s zones', async () => {
    const rules = store(), asked: (number | undefined)[] = [];
    const nearest = vi.fn(async (at: number, on: number, areaLimit?: number) => {
      asked.push(areaLimit);
      const map = { completeM: 1_975, scooters: [{ id: '1', lat, lng, battery: 50, range_m: 9_000 }] };
      return areaLimit ? { ...map, rules: parseRidemoviRules(reply(
        areaLimit === RIDEMOVI_ALL_AREAS && haversineM(at, on, lat, lng) < 10_000 ? { nearbyNoRidingAreas: [CEMETERY] } : {}), at, on) } : map;
    });
    const feed = withRidemoviAppCollectors(independentCollectableFeeds(), [system], () => [], { nearest }, new RidemoviSweepCheckpoints({ directory: join(directory, 'sweeps') }), rules)
      .find(feed => feed.id.endsWith(`:${system.id}`))!;
    const zones = () => fetchFeedZones(feed.id, feed.provider, feed.zoneSource!);
    await expect(zones()).rejects.toThrow('not read yet');
    await feed.collect();
    expect(new Set(asked)).toEqual(new Set([RIDEMOVI_ALL_AREAS, RIDEMOVI_SPOTS]));
    expect((await zones()).map(zone => zone.kind)).toEqual(['noRide']);
    expect(JSON.parse(await readFile(path, 'utf8')).towns[system.id].zones).toHaveLength(1);
    // A sweep that failed with the lists leaves the next one without them.
    clock += RIDEMOVI_RULES_REFRESH_MS;
    nearest.mockRejectedValueOnce(new Error('RideMovi request failed or timed out'));
    await expect(feed.collect()).rejects.toThrow('timed out');
    // The rest of the day's sweeps ask for the vehicles alone.
    asked.length = 0;
    await feed.collect();
    expect(new Set(asked)).toEqual(new Set([undefined]));
  });
});
