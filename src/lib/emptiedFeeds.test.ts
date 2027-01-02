import { describe, expect, it } from 'vitest';
import { providersForViewport } from '@/lib/catalogCoverage';
import { providerForFailedSource, providerHealth, providersDownNotice, providersInView } from '@/lib/dataHealth';
import { DEPARTED_AREAS } from '@/lib/departedProviders';
import { EMPTIED_FEEDS, emptiedAmong } from '@/lib/emptiedFeeds';
import { boundsCenter } from '@/lib/geo';
import { REGIONAL_SCOOTER_SYSTEMS, regionalSource, serviceAreas } from '@/lib/regionalScooterSystems';
import { buildCityOverview, querySnapshot, type FeedSnapshot, type MobilitySnapshot } from '@/lib/scooterSnapshots';
import type { ScooterResponse, Vehicle } from '@/lib/types';
import type { VehicleKind } from '@/lib/vehicleKinds';

const now = Date.parse('2027-01-02T12:00:00Z');
const systemOf = (id: string) => REGIONAL_SCOOTER_SYSTEMS.find(system => system.id === id)!;
/** The feed of the catalog's system as the cache holds it, read just now. */
const feed = (id: string, count: number, values: Partial<FeedSnapshot> = {}): FeedSnapshot => {
  const system = systemOf(id);
  const [lat, lng] = boundsCenter(serviceAreas(system)[0].bounds);
  const vehicles = Array.from({ length: count }, (_, index): Vehicle => ({ vehicle_id: `${id}:${index}`, lat, lng, provider: system.provider,
    battery: 80, range_m: null, distance_m: null, deep_link: null }));
  const source = regionalSource(system);
  return { id: `${source}:${id}`, source, provider: system.provider, coverage: serviceAreas(system).map(area => area.bounds), observedAt: now,
    attemptedAt: now, vehicles, stale: false, failed: false, skipped: false, ...values };
};
const snapshot = (feeds: FeedSnapshot[]): MobilitySnapshot => ({ version: 1, updatedAt: now, feeds, overview: buildCityOverview(feeds, now) });
/** A street's view around the middle of the feed's town. */
const streets = (id: string) => {
  const [lat, lng] = boundsCenter(serviceAreas(systemOf(id))[0].bounds);
  return { south: lat - 0.005, west: lng - 0.005, north: lat + 0.005, east: lng + 0.005 };
};
const ask = (feeds: FeedSnapshot[], bounds: ReturnType<typeof streets>, over: { providers?: Set<string>; vehicleKinds?: Set<VehicleKind> } = {}, zoom = 15) =>
  querySnapshot(snapshot(feeds), { bounds, minBattery: 0, ...over }, zoom, now);
/** What the map says of the view's operators without data. */
const said = ({ meta, vehicles, clusters }: ScooterResponse, bounds: ReturnType<typeof streets>) => providersDownNotice(providerHealth({ meta,
  viewportProviders: providersForViewport(bounds), inView: providersInView({ vehicles, clusters, viewport: bounds }) }));
const noData = (name: string) => ({ key: 'dock.down.one', values: { name } });

describe('the feeds whose operator\'s map emptied without a word', () => {
  it('lists each once, of the catalog, with what it listed before, and none whose operator has left', () => {
    expect(new Set(EMPTIED_FEEDS.map(({ id }) => id)).size).toBe(EMPTIED_FEEDS.length);
    for (const { id, listed, since, checked } of EMPTIED_FEEDS) {
      const system = systemOf(id);
      expect(system, id).toBeDefined();
      // The map takes the operator from the feed's id.
      expect(providerForFailedSource(`${regionalSource(system)}:${id}`), id).toBe(system.provider);
      expect(listed).toBeGreaterThan(0);
      expect(since).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(checked >= since).toBe(true);
      expect(DEPARTED_AREAS.map(area => area.id)).not.toContain(id);
    }
  });

  it('names a feed until it lists a tenth of what it did, whatever bikes it lists, its sweep under way counted', () => {
    const listed = new Map([['bird_us_app_austin', 50]]);
    const named = (vehicles: number, sweep?: number, type?: 'ebike') => emptiedAmong([
      { id: 'us:bird_us_app_austin', vehicles: Array.from({ length: vehicles }, () => ({ vehicle_type: type })),
        ...sweep === undefined ? {} : { sweep: { vehicles: Array.from({ length: sweep }, () => ({})) } } },
      { id: 'us:bird_us_app_mesa', vehicles: [] }], listed);
    expect(named(0)).toEqual(['us:bird_us_app_austin']);
    expect(named(4)).toEqual(['us:bird_us_app_austin']);
    expect(named(5)).toEqual([]);
    expect(named(0, 5)).toEqual([]);
    expect(named(40, 0, 'ebike')).toEqual(['us:bird_us_app_austin']);
    expect(emptiedAmong([{ id: 'us:bird_us_app_austin', vehicles: [] }], new Map())).toEqual([]);
  });

  it('has the map say there is no data from Spin in Pullman, where it ran alone, rather than no scooters', () => {
    const pullman = streets('spin_us_app_pullman');
    const empty = ask([feed('spin_us_app_pullman', 0)], pullman);
    expect(empty.meta.failedSources).toEqual(['us:spin_us_app_pullman']);
    // The feed was read: the answer is no less complete for it.
    expect(empty.meta).toMatchObject({ partial: false, stale: false, sources: { us: 'fresh' } });
    expect(said(empty, pullman)).toEqual(noData('Spin'));
    // Back on the map, it goes by itself, in a street without one as well.
    const back = ask([feed('spin_us_app_pullman', 120)], pullman);
    expect(back.meta.failedSources).toEqual([]);
    expect(said(back, pullman)).toBeNull();
    // A tenth of the 159 it listed: 16.
    expect(ask([feed('spin_us_app_pullman', 15)], pullman).meta.failedSources).toEqual(['us:spin_us_app_pullman']);
    expect(ask([feed('spin_us_app_pullman', 16)], pullman).meta.failedSources).toEqual([]);
    const beside = { ...pullman, west: pullman.east + 0.002, east: pullman.east + 0.01 };
    expect(said(ask([feed('spin_us_app_pullman', 120)], beside), beside)).toBeNull();
  });

  it('says so of Bird in Austin beside Lime\'s scooters, and not once a scooter of Bird\'s is in view', () => {
    const austin = streets('bird_us_app_austin');
    const lime = { ...feed('bird_us_app_austin', 3), id: 'us:lime_us_austin', provider: 'lime' };
    lime.vehicles = lime.vehicles.map(vehicle => ({ ...vehicle, provider: 'lime' }));
    const answer = ask([feed('bird_us_app_austin', 0), lime], austin);
    expect(answer.meta.totalVehicles).toBe(3);
    expect(said(answer, austin)).toEqual(noData('Bird'));
    expect(said(ask([feed('bird_us_app_austin', 1), lime], austin), austin)).toBeNull();
  });

  it('leaves out the emptied town beside one of the same operator\'s with data of its own', () => {
    // A street at Akron's east edge, whose box asked for, wider than the screen, reaches into Kent.
    const edge = { south: 41.145, west: -81.416, north: 41.155, east: -81.411 }, box = { ...edge, west: -81.436, east: -81.391 };
    const feeds = [feed('spin_us_app_kent', 0), feed('spin_us_akron', 20)];
    expect(said(ask(feeds, box), edge)).toBeNull();
    const kent = streets('spin_us_app_kent');
    expect(said(ask(feeds, kent), kent)).toEqual(noData('Spin'));
    // With the middle of the box in neither town, Kent's is named.
    const between = { ...box, west: -81.42, east: -81.38 };
    expect(ask(feeds, between).meta.failedSources).toEqual(['us:spin_us_app_kent']);
    // Greenwood Village lies in the box of Meridian's feed: named in its own streets, and not in Meridian's south of it.
    const both = [feed('spin_us_app_greenwood_village', 0), feed('spin_us_meridian', 20)];
    const village = { south: 39.60, west: -104.895, north: 39.61, east: -104.885 }, south = { ...village, south: 39.545, north: 39.575 };
    expect(ask(both, village).meta.failedSources).toEqual(['us:spin_us_app_greenwood_village']);
    expect(ask(both, south).meta.failedSources).toEqual([]);
  });

  it('says nothing of it to a request for bikes, for other operators or for the city totals', () => {
    const pullman = streets('spin_us_app_pullman'), feeds = [feed('spin_us_app_pullman', 0)];
    expect(ask(feeds, pullman, { vehicleKinds: new Set(['bike']) }).meta.failedSources).toEqual([]);
    expect(ask(feeds, pullman, { vehicleKinds: new Set(['scooter', 'bike']) }).meta.failedSources).toEqual(['us:spin_us_app_pullman']);
    expect(ask(feeds, pullman, { providers: new Set(['lime']) }).meta.failedSources).toEqual([]);
    expect(ask(feeds, pullman, {}, 8).meta.failedSources).toEqual([]);
  });
});
